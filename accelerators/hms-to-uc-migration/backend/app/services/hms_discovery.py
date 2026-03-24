import logging
from app.models.assets import (
    HMSDatabase, HMSTable, HMSView, HMSFunction,
    DiscoveryResult, TableType, TableFormat
)
from app.utils.databricks_client import get_workspace_client, execute_sql

logger = logging.getLogger(__name__)


def discover_all_assets(host: str, token: str, warehouse_id: str) -> DiscoveryResult:
    """Discover all HMS assets: databases, tables, views, functions."""
    client = get_workspace_client(host, token)

    # 1. Get all databases
    databases = []
    try:
        rows = execute_sql(client, warehouse_id, "SHOW DATABASES IN hive_metastore")
        for row in rows:
            db_name = row[0] if row else None
            if db_name:
                databases.append(db_name)
    except Exception as e:
        logger.error(f"Failed to list databases: {e}")
        rows = execute_sql(client, warehouse_id, "SHOW SCHEMAS IN hive_metastore")
        for row in rows:
            db_name = row[0] if row else None
            if db_name and db_name != "information_schema":
                databases.append(db_name)

    all_tables = []
    all_views = []
    all_functions = []
    hms_databases = []

    for db_name in databases:
        if db_name in ("information_schema", "sys"):
            continue

        tables_in_db = []
        views_in_db = []
        functions_in_db = []

        # Get tables
        try:
            table_rows = execute_sql(
                client, warehouse_id,
                f"SHOW TABLES IN hive_metastore.`{db_name}`",
                catalog="hive_metastore", schema=db_name
            )
            for row in table_rows:
                # row format: [database, tableName, isTemporary]
                if len(row) >= 2:
                    table_name = row[1]
                    is_temp = row[2] if len(row) > 2 else False
                    if not is_temp and table_name:
                        # Describe table to get type/format/location
                        table = _describe_table(client, warehouse_id, db_name, table_name)
                        if table:
                            if table.table_type == TableType.VIEW:
                                view = HMSView(database=db_name, name=table_name)
                                views_in_db.append(view)
                            else:
                                tables_in_db.append(table)
        except Exception as e:
            logger.warning(f"Failed to list tables in {db_name}: {e}")

        # Get views explicitly
        try:
            view_rows = execute_sql(
                client, warehouse_id,
                f"SHOW VIEWS IN hive_metastore.`{db_name}`",
                catalog="hive_metastore", schema=db_name
            )
            for row in view_rows:
                if len(row) >= 2:
                    view_name = row[1]
                    if view_name and not any(v.name == view_name for v in views_in_db):
                        views_in_db.append(HMSView(database=db_name, name=view_name))
        except Exception as e:
            logger.debug(f"SHOW VIEWS not supported or failed for {db_name}: {e}")

        # Get functions
        try:
            func_rows = execute_sql(
                client, warehouse_id,
                f"SHOW FUNCTIONS IN hive_metastore.`{db_name}`",
                catalog="hive_metastore", schema=db_name
            )
            for row in func_rows:
                if row and row[0]:
                    func_name = row[0].split(".")[-1]  # strip catalog.schema prefix
                    functions_in_db.append(HMSFunction(database=db_name, name=func_name))
        except Exception as e:
            logger.debug(f"No functions in {db_name}: {e}")

        all_tables.extend(tables_in_db)
        all_views.extend(views_in_db)
        all_functions.extend(functions_in_db)

        hms_databases.append(HMSDatabase(
            name=db_name,
            table_count=len(tables_in_db),
            view_count=len(views_in_db),
            function_count=len(functions_in_db)
        ))

    return DiscoveryResult(
        databases=hms_databases,
        tables=all_tables,
        views=all_views,
        functions=all_functions
    )


def _describe_table(client, warehouse_id: str, db_name: str, table_name: str) -> HMSTable | None:
    """Describe a single table to get its type, format, and location."""
    try:
        rows = execute_sql(
            client, warehouse_id,
            f"DESCRIBE TABLE EXTENDED hive_metastore.`{db_name}`.`{table_name}`",
            catalog="hive_metastore", schema=db_name
        )

        props = {}
        for row in rows:
            if len(row) >= 2 and row[0]:
                props[row[0].strip()] = row[1].strip() if row[1] else ""

        # Determine table type
        table_type_str = props.get("Type", props.get("Table Type", "MANAGED")).upper()
        if "VIEW" in table_type_str:
            return HMSTable(
                database=db_name, name=table_name,
                table_type=TableType.VIEW,
                data_format=TableFormat.DELTA
            )

        table_type = TableType.EXTERNAL if "EXTERNAL" in table_type_str else TableType.MANAGED

        # Determine format
        provider = props.get("Provider", props.get("InputFormat", "")).upper()
        if "DELTA" in provider:
            data_format = TableFormat.DELTA
        elif "PARQUET" in provider:
            data_format = TableFormat.PARQUET
        elif "ORC" in provider:
            data_format = TableFormat.ORC
        elif "CSV" in provider or "TEXT" in provider:
            data_format = TableFormat.CSV
        elif "JSON" in provider:
            data_format = TableFormat.JSON
        elif "AVRO" in provider:
            data_format = TableFormat.AVRO
        else:
            data_format = TableFormat.OTHER

        location = props.get("Location", None)

        # Get partition info — scan through props for partition columns section
        partition_cols = []
        in_partition_section = False
        for row in rows:
            if len(row) >= 1 and row[0]:
                col_name = row[0].strip()
                if col_name == "# Partition Information":
                    in_partition_section = True
                    continue
                if col_name.startswith("#") and in_partition_section:
                    # Next section header — stop
                    if col_name != "# col_name":
                        in_partition_section = False
                    continue
                if in_partition_section and col_name and not col_name.startswith("#"):
                    partition_cols.append(col_name)

        return HMSTable(
            database=db_name,
            name=table_name,
            table_type=table_type,
            data_format=data_format,
            location=location if location else None,
            is_partitioned=len(partition_cols) > 0,
            partition_columns=partition_cols
        )
    except Exception as e:
        logger.warning(f"Could not describe {db_name}.{table_name}: {e}")
        return None


def get_view_ddl(client, warehouse_id: str, db_name: str, view_name: str) -> str | None:
    """Get DDL for a view."""
    try:
        rows = execute_sql(
            client, warehouse_id,
            f"SHOW CREATE TABLE hive_metastore.`{db_name}`.`{view_name}`",
            catalog="hive_metastore", schema=db_name
        )
        if rows and rows[0]:
            return rows[0][0]
    except Exception as e:
        logger.warning(f"Could not get DDL for view {db_name}.{view_name}: {e}")
    return None


def get_function_ddl(client, warehouse_id: str, db_name: str, func_name: str) -> str | None:
    """Get DDL for a function."""
    try:
        rows = execute_sql(
            client, warehouse_id,
            f"SHOW CREATE FUNCTION hive_metastore.`{db_name}`.`{func_name}`",
            catalog="hive_metastore", schema=db_name
        )
        if rows and rows[0]:
            return rows[0][0]
    except Exception as e:
        logger.warning(f"Could not get DDL for function {db_name}.{func_name}: {e}")
    return None
