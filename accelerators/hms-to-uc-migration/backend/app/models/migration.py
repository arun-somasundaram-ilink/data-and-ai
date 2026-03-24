from datetime import datetime
from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


class MigrationStrategy(str, Enum):
    SYNC = "SYNC"
    CLONE = "CLONE"
    CTAS = "CTAS"
    CONVERT_AND_SYNC = "CONVERT_AND_SYNC"
    VIEW_RECREATE = "VIEW_RECREATE"
    FUNCTION_RECREATE = "FUNCTION_RECREATE"


class MigrationStatus(str, Enum):
    PENDING = "PENDING"
    RUNNING = "RUNNING"
    SUCCEEDED = "SUCCEEDED"
    FAILED = "FAILED"
    SKIPPED = "SKIPPED"
    DRY_RUN = "DRY_RUN"


class SourceTargetMapping(BaseModel):
    source_database: str = Field(..., description="Source HMS database name")
    source_table: str = Field(..., description="Source HMS table name")
    target_catalog: str = Field(..., description="Target UC catalog name")
    target_schema: str = Field(..., description="Target UC schema name")
    target_table: str = Field(..., description="Target UC table name")
    strategy: MigrationStrategy = Field(..., description="Migration strategy to use for this asset")
    issues: list[str] = Field(default_factory=list, description="List of issues or warnings for this mapping")


class MigrationOptions(BaseModel):
    dry_run: bool = Field(
        default=False,
        description="Generate SQL without executing — useful for previewing the migration plan"
    )
    auto_convert_to_delta: bool = Field(
        default=True,
        description="Automatically convert non-Delta external tables to Delta before syncing"
    )
    prefer_clone_for_managed: bool = Field(
        default=True,
        description="Use DEEP CLONE for managed Delta tables instead of CTAS for better efficiency"
    )
    create_missing_schemas: bool = Field(
        default=True,
        description="Automatically create target UC schemas that do not yet exist"
    )


class MigrationStep(BaseModel):
    id: str = Field(..., description="Unique step identifier (UUID)")
    asset_type: str = Field(..., description="Asset type: 'table', 'view', or 'function'")
    source: str = Field(..., description="Fully-qualified source asset name (hive_metastore.db.asset)")
    target: str = Field(..., description="Fully-qualified target asset name (catalog.schema.asset)")
    strategy: MigrationStrategy = Field(..., description="Migration strategy applied to this step")
    status: MigrationStatus = Field(default=MigrationStatus.PENDING, description="Current status of this step")
    message: Optional[str] = Field(default=None, description="Human-readable status message or error detail")
    sql: Optional[str] = Field(default=None, description="SQL statement(s) generated for this step")
    started_at: Optional[datetime] = Field(default=None, description="Timestamp when the step started")
    completed_at: Optional[datetime] = Field(default=None, description="Timestamp when the step completed")


class MigrationJob(BaseModel):
    job_id: str = Field(..., description="Unique job identifier (UUID)")
    status: MigrationStatus = Field(..., description="Overall job status")
    total: int = Field(..., description="Total number of migration steps")
    completed: int = Field(..., description="Number of completed steps (succeeded + dry_run + skipped)")
    failed: int = Field(..., description="Number of failed steps")
    steps: list[MigrationStep] = Field(default_factory=list, description="All individual migration steps")
    created_at: datetime = Field(..., description="Timestamp when the job was created")
    dry_run: bool = Field(..., description="Whether this job was executed in dry-run mode")


class MigrationRequest(BaseModel):
    hms_host: str = Field(..., description="HMS source workspace hostname")
    hms_warehouse_id: str = Field(..., description="SQL warehouse ID for HMS queries")
    hms_token: str = Field(..., description="Personal access token for HMS workspace")
    uc_workspace_url: str = Field(..., description="Unity Catalog target workspace URL")
    uc_token: str = Field(..., description="Personal access token for UC workspace")
    target_catalog: str = Field(..., description="Target UC catalog to migrate assets into")
    selected_databases: list[str] = Field(
        ...,
        description="List of HMS database names to include in migration"
    )
    database_schema_mapping: dict[str, str] = Field(
        ...,
        description="Mapping from source HMS database name to target UC schema name"
    )
    options: MigrationOptions = Field(
        default_factory=MigrationOptions,
        description="Migration execution options"
    )


class MappingPreviewRequest(BaseModel):
    hms_host: str = Field(..., description="HMS source workspace hostname")
    hms_warehouse_id: str = Field(..., description="SQL warehouse ID for HMS queries")
    hms_token: str = Field(..., description="Personal access token for HMS workspace")
    uc_workspace_url: str = Field(..., description="Unity Catalog target workspace URL")
    uc_token: str = Field(..., description="Personal access token for UC workspace")
    selected_assets: list[dict] = Field(
        ...,
        description="List of assets to preview, each with 'database' and 'table' keys"
    )
    target_catalog: str = Field(..., description="Target UC catalog name")
    database_schema_mapping: dict[str, str] = Field(
        ...,
        description="Mapping from source HMS database name to target UC schema name"
    )
