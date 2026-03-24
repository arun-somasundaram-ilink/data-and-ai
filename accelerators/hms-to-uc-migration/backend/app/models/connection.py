from typing import Optional
from pydantic import BaseModel, Field


class HMSConnectionRequest(BaseModel):
    host: str = Field(
        ...,
        description="Databricks workspace hostname (e.g. adb-1234567890.12.azuredatabricks.net)"
    )
    warehouse_id: str = Field(
        ...,
        description="SQL warehouse ID to use for executing HMS queries"
    )
    token: str = Field(
        ...,
        description="Databricks personal access token with access to Hive Metastore"
    )


class UCConnectionRequest(BaseModel):
    workspace_url: str = Field(
        ...,
        description="Unity Catalog workspace URL (e.g. https://adb-9876543210.12.azuredatabricks.net)"
    )
    token: str = Field(
        ...,
        description="Databricks personal access token with Unity Catalog access"
    )


class ConnectionTestResponse(BaseModel):
    success: bool = Field(..., description="Whether the connection test succeeded")
    message: str = Field(..., description="Human-readable result message")
    session_token: Optional[str] = Field(
        default=None,
        description="Optional session token for subsequent requests"
    )
