from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from app.models.assets import DiscoveryResult
from app.services.hms_discovery import discover_all_assets

router = APIRouter(prefix="/api/v1/discovery", tags=["discovery"])


class DiscoveryRequest(BaseModel):
    host: str
    warehouse_id: str
    token: str


@router.post("/scan", response_model=DiscoveryResult)
async def scan_hms_assets(request: DiscoveryRequest):
    """Scan the Hive Metastore and return all discovered databases, tables, views, and functions."""
    try:
        result = discover_all_assets(request.host, request.token, request.warehouse_id)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
