import asyncio
import logging
import re
from datetime import datetime, timezone
from typing import AsyncGenerator
from uuid import uuid4

from app.models.assets import TableType, TableFormat
from app.models.migration import (
    MigrationJob, MigrationStep, MigrationStatus, MigrationStrategy,
    MigrationRequest, MigrationOptions, SourceTargetMapping
)
from app.utils.databricks_client import get_workspace_client, execute_sql
from app.services.hms_discovery import get_view_ddl, get_function_ddl

logger = logging.getLogger(__name__)

# In-memory job store (replace with SQLite for production)
_jobs: dict[str, MigrationJob] = {}


def get_job(job_id: str) -> MigrationJob | None:
    return _jobs.get(job_id)


def determine_strategy(
    table_type: str,  # "MANAGED" | "EXTERNAL"
    data_format: str,  # "DELTA" | "PARQUET" | etc.
    options: MigrationOptions
) -> MigrationStrategy:
    """Determine the best migration strategy for a table."""
    if table_type == "EXTERNAL":
        if data_format == "DELTA":
            return MigrationStrategy.SYNC
        elif options.auto_convert_to_delta:
            return MigrationStrategy.CONVERT_AND_SYNC
        else:
            # Will fail if not delta, but user chose not to convert
            return MigrationStrategy.SYNC
    else:  # MANAGED
        if data_format == "DELTA" and options.prefer_clone_for_managed:
            return MigrationStrategy.CLONE
        else:
            return MigrationStrategy.CTAS


def build_migration_sql(
    strategy: MigrationStrategy,
    source_catalog: str,
    source_schema: str,
    source_table: str,
    target_catalog: str,
    target_schema: str,
    target_table: str
) -> list[str]:
    """Return list of SQL statements to execute for this strategy."""
    src = f"hive_metastore.`{source_schema}`.`{source_table}`"
    tgt = f"`{target_catalog}`.`{target_schema}`.`{target_table}`"

    if strategy == MigrationStrategy.SYNC:
        return [f"SYNC {src} TO {tgt}"]

    elif strategy == MigrationStrategy.CONVERT_AND_SYNC:
        return [
            f"CONVERT TO DELTA {src}",
            f"SYNC {src} TO {tgt}"
        ]

    elif strategy == MigrationStrategy.CLONE:
        return [f"CREATE OR REPLACE TABLE {tgt} DEEP CLONE {src}"]

    elif strategy == MigrationStrategy.CTAS:
        return [f"CREATE TABLE IF NOT EXISTS {tgt} AS SELECT * FROM {src}"]

    return []


def rewrite_view_ddl(
    ddl: str,
    source_schema: str,
    target_catalog: str,
    target_schema: str,
    view_name: str
) -> str:
    """Rewrite HMS three-part names in view DDL to UC three-part names."""
    # Replace CREATE VIEW reference
    ddl = re.sub(
        rf'CREATE\s+(OR\s+REPLACE\s+)?VIEW\s+`?hive_metastore`?\.`?{re.escape(source_schema)}`?\.`?{re.escape(view_name)}`?',
        f'CREATE OR REPLACE VIEW `{target_catalog}`.`{target_schema}`.`{view_name}`',
        ddl, flags=re.IGNORECASE
    )
    # Replace all hive_metastore.source_schema references in the body
    ddl = re.sub(
        rf'`?hive_metastore`?\.`?{re.escape(source_schema)}`?\.',
        f'`{target_catalog}`.`{target_schema}`.',
        ddl, flags=re.IGNORECASE
    )
    return ddl


async def run_migration(request: MigrationRequest) -> AsyncGenerator[dict, None]:
    """
    Main migration coroutine. Yields progress events as dicts for SSE streaming.
    Creates UC schemas, migrates tables, views, and functions.
    """
    job_id = str(uuid4())

    hms_client = get_workspace_client(request.hms_host, request.hms_token)
    uc_client = get_workspace_client(request.uc_workspace_url, request.uc_token)

    # Collect all steps
    steps = []

    # Phase 1: Gather assets to migrate
    yield {"type": "phase", "phase": "discovery", "message": "Scanning selected HMS assets...", "job_id": job_id}
    await asyncio.sleep(0.1)

    from app.services.hms_discovery import _describe_table

    # Filter assets for selected databases
    all_tables = []
    all_views = []
    all_functions = []

    for db in request.selected_databases:
        target_schema = request.database_schema_mapping.get(db, db)

        # Tables
        try:
            table_rows = execute_sql(
                hms_client, request.hms_warehouse_id,
                f"SHOW TABLES IN hive_metastore.`{db}`",
                catalog="hive_metastore", schema=db
            )
            for row in table_rows:
                if len(row) >= 2 and row[1]:
                    t = _describe_table(hms_client, request.hms_warehouse_id, db, row[1])
                    if t and t.table_type != TableType.VIEW:
                        strategy = determine_strategy(
                            t.table_type.value, t.data_format.value, request.options
                        )
                        step = MigrationStep(
                            id=str(uuid4()),
                            asset_type="table",
                            source=f"hive_metastore.{db}.{t.name}",
                            target=f"{request.target_catalog}.{target_schema}.{t.name}",
                            strategy=strategy,
                            status=MigrationStatus.PENDING
                        )
                        all_tables.append((db, t, target_schema, step))
                        steps.append(step)
        except Exception as e:
            logger.warning(f"Table scan failed for {db}: {e}")

        # Views
        try:
            view_rows = execute_sql(
                hms_client, request.hms_warehouse_id,
                f"SHOW VIEWS IN hive_metastore.`{db}`",
                catalog="hive_metastore", schema=db
            )
            for row in view_rows:
                if len(row) >= 2 and row[1]:
                    view_name = row[1]
                    step = MigrationStep(
                        id=str(uuid4()),
                        asset_type="view",
                        source=f"hive_metastore.{db}.{view_name}",
                        target=f"{request.target_catalog}.{target_schema}.{view_name}",
                        strategy=MigrationStrategy.VIEW_RECREATE,
                        status=MigrationStatus.PENDING
                    )
                    all_views.append((db, view_name, target_schema, step))
                    steps.append(step)
        except Exception as e:
            logger.debug(f"View scan failed for {db}: {e}")

        # Functions
        try:
            func_rows = execute_sql(
                hms_client, request.hms_warehouse_id,
                f"SHOW FUNCTIONS IN hive_metastore.`{db}`",
                catalog="hive_metastore", schema=db
            )
            for row in func_rows:
                if row and row[0]:
                    func_name = row[0].split(".")[-1]
                    step = MigrationStep(
                        id=str(uuid4()),
                        asset_type="function",
                        source=f"hive_metastore.{db}.{func_name}",
                        target=f"{request.target_catalog}.{target_schema}.{func_name}",
                        strategy=MigrationStrategy.FUNCTION_RECREATE,
                        status=MigrationStatus.PENDING
                    )
                    all_functions.append((db, func_name, target_schema, step))
                    steps.append(step)
        except Exception as e:
            logger.debug(f"Function scan failed for {db}: {e}")

    total = len(steps)
    job = MigrationJob(
        job_id=job_id,
        status=MigrationStatus.RUNNING,
        total=total,
        completed=0,
        failed=0,
        steps=steps,
        created_at=datetime.now(timezone.utc),
        dry_run=request.options.dry_run
    )
    _jobs[job_id] = job

    yield {"type": "start", "job_id": job_id, "total": total, "dry_run": request.options.dry_run}
    await asyncio.sleep(0.1)

    # Phase 2: Create UC schemas
    yield {"type": "phase", "phase": "provisioning", "message": "Creating Unity Catalog schemas..."}

    if request.options.create_missing_schemas and not request.options.dry_run:
        for db in request.selected_databases:
            target_schema = request.database_schema_mapping.get(db, db)
            try:
                uc_client.schemas.create(
                    name=target_schema,
                    catalog_name=request.target_catalog,
                    comment=f"Migrated from hive_metastore.{db}"
                )
                yield {"type": "info", "message": f"Created schema {request.target_catalog}.{target_schema}"}
            except Exception as e:
                if "already exists" in str(e).lower():
                    yield {
                        "type": "info",
                        "message": f"Schema {request.target_catalog}.{target_schema} already exists, skipping"
                    }
                else:
                    yield {"type": "warning", "message": f"Could not create schema {target_schema}: {e}"}
        await asyncio.sleep(0.1)

    # Phase 3: Migrate tables
    yield {"type": "phase", "phase": "tables", "message": f"Migrating {len(all_tables)} tables..."}

    for db, table, target_schema, step in all_tables:
        step.status = MigrationStatus.RUNNING
        step.started_at = datetime.now(timezone.utc)

        sql_statements = build_migration_sql(
            step.strategy, "hive_metastore", db, table.name,
            request.target_catalog, target_schema, table.name
        )
        step.sql = " ; ".join(sql_statements)

        yield {
            "type": "step_start",
            "step_id": step.id,
            "asset": step.source,
            "target": step.target,
            "strategy": step.strategy.value,
            "sql": step.sql,
            "dry_run": request.options.dry_run
        }

        if request.options.dry_run:
            step.status = MigrationStatus.DRY_RUN
            step.message = "Dry run - SQL generated but not executed"
            job.completed += 1
        else:
            try:
                for sql in sql_statements:
                    execute_sql(
                        hms_client, request.hms_warehouse_id, sql,
                        catalog="hive_metastore", schema=db
                    )
                step.status = MigrationStatus.SUCCEEDED
                step.message = "Successfully migrated"
                job.completed += 1
            except Exception as e:
                step.status = MigrationStatus.FAILED
                step.message = str(e)
                job.failed += 1
                logger.error(f"Migration failed for {step.source}: {e}")

        step.completed_at = datetime.now(timezone.utc)

        yield {
            "type": "step_done",
            "step_id": step.id,
            "status": step.status.value,
            "message": step.message,
            "completed": job.completed,
            "failed": job.failed,
            "total": total
        }
        await asyncio.sleep(0.05)

    # Phase 4: Migrate views
    yield {"type": "phase", "phase": "views", "message": f"Migrating {len(all_views)} views..."}

    for db, view_name, target_schema, step in all_views:
        step.status = MigrationStatus.RUNNING
        step.started_at = datetime.now(timezone.utc)

        ddl = get_view_ddl(hms_client, request.hms_warehouse_id, db, view_name)
        if ddl:
            new_ddl = rewrite_view_ddl(ddl, db, request.target_catalog, target_schema, view_name)
            step.sql = new_ddl

            yield {
                "type": "step_start",
                "step_id": step.id,
                "asset": step.source,
                "target": step.target,
                "strategy": "VIEW_RECREATE",
                "sql": new_ddl,
                "dry_run": request.options.dry_run
            }

            if request.options.dry_run:
                step.status = MigrationStatus.DRY_RUN
                step.message = "Dry run - DDL generated but not executed"
                job.completed += 1
            else:
                try:
                    execute_sql(
                        uc_client, request.hms_warehouse_id, new_ddl,
                        catalog=request.target_catalog, schema=target_schema
                    )
                    step.status = MigrationStatus.SUCCEEDED
                    step.message = "View recreated successfully"
                    job.completed += 1
                except Exception as e:
                    step.status = MigrationStatus.FAILED
                    step.message = str(e)
                    job.failed += 1
        else:
            step.status = MigrationStatus.SKIPPED
            step.message = "Could not retrieve view DDL"
            job.completed += 1

        step.completed_at = datetime.now(timezone.utc)
        yield {
            "type": "step_done",
            "step_id": step.id,
            "status": step.status.value,
            "message": step.message,
            "completed": job.completed,
            "failed": job.failed,
            "total": total
        }
        await asyncio.sleep(0.05)

    # Phase 5: Migrate functions
    yield {"type": "phase", "phase": "functions", "message": f"Migrating {len(all_functions)} functions..."}

    for db, func_name, target_schema, step in all_functions:
        step.status = MigrationStatus.RUNNING
        step.started_at = datetime.now(timezone.utc)

        ddl = get_function_ddl(hms_client, request.hms_warehouse_id, db, func_name)
        if ddl:
            # Rewrite catalog references in function DDL
            new_ddl = ddl.replace(
                f"hive_metastore.{db}.",
                f"{request.target_catalog}.{target_schema}."
            )
            new_ddl = re.sub(
                rf'CREATE\s+(OR\s+REPLACE\s+)?FUNCTION\s+`?hive_metastore`?\.`?{re.escape(db)}`?\.`?{re.escape(func_name)}`?',
                f'CREATE OR REPLACE FUNCTION `{request.target_catalog}`.`{target_schema}`.`{func_name}`',
                new_ddl, flags=re.IGNORECASE
            )
            step.sql = new_ddl

            yield {
                "type": "step_start",
                "step_id": step.id,
                "asset": step.source,
                "target": step.target,
                "strategy": "FUNCTION_RECREATE",
                "sql": new_ddl,
                "dry_run": request.options.dry_run
            }

            if request.options.dry_run:
                step.status = MigrationStatus.DRY_RUN
                step.message = "Dry run - DDL generated but not executed"
                job.completed += 1
            else:
                try:
                    execute_sql(
                        uc_client, request.hms_warehouse_id, new_ddl,
                        catalog=request.target_catalog, schema=target_schema
                    )
                    step.status = MigrationStatus.SUCCEEDED
                    step.message = "Function recreated"
                    job.completed += 1
                except Exception as e:
                    step.status = MigrationStatus.FAILED
                    step.message = str(e)
                    job.failed += 1
        else:
            step.status = MigrationStatus.SKIPPED
            step.message = "Could not retrieve function DDL"
            job.completed += 1

        step.completed_at = datetime.now(timezone.utc)
        yield {
            "type": "step_done",
            "step_id": step.id,
            "status": step.status.value,
            "message": step.message,
            "completed": job.completed,
            "failed": job.failed,
            "total": total
        }
        await asyncio.sleep(0.05)

    # Complete
    job.status = MigrationStatus.SUCCEEDED if job.failed == 0 else MigrationStatus.FAILED

    yield {
        "type": "complete",
        "job_id": job_id,
        "status": job.status.value,
        "completed": job.completed,
        "failed": job.failed,
        "total": total,
        "message": (
            f"Migration {'completed' if job.failed == 0 else 'completed with errors'}. "
            f"{job.completed} succeeded, {job.failed} failed."
        )
    }
