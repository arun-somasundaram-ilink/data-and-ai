from fastapi import APIRouter
from app.models.connection import HMSConnectionRequest, UCConnectionRequest, ConnectionTestResponse
from app.utils.databricks_client import get_workspace_client, execute_sql

router = APIRouter(prefix="/api/v1/connection", tags=["connection"])


@router.post("/hms/test", response_model=ConnectionTestResponse)
async def test_hms_connection(request: HMSConnectionRequest):
    """Test connectivity to a Databricks workspace Hive Metastore via SQL warehouse."""
    try:
        client = get_workspace_client(request.host, request.token)
        rows = execute_sql(client, request.warehouse_id, "SELECT 1", catalog="hive_metastore")
        return ConnectionTestResponse(
            success=True,
            message="Connected to Hive Metastore successfully"
        )
    except Exception as e:
        return ConnectionTestResponse(
            success=False,
            message=f"Connection failed: {str(e)}"
        )


@router.post("/uc/test", response_model=ConnectionTestResponse)
async def test_uc_connection(request: UCConnectionRequest):
    """Test connectivity to a Unity Catalog-enabled Databricks workspace."""
    try:
        client = get_workspace_client(request.workspace_url, request.token)
        catalogs = list(client.catalogs.list())
        return ConnectionTestResponse(
            success=True,
            message=f"Connected to Unity Catalog. Found {len(catalogs)} catalog(s)."
        )
    except Exception as e:
        return ConnectionTestResponse(
            success=False,
            message=f"Connection failed: {str(e)}"
        )
