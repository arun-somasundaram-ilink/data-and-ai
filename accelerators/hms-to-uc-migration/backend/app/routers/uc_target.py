from typing import Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from app.utils.databricks_client import get_workspace_client

router = APIRouter(prefix="/api/v1/uc", tags=["unity-catalog"])


class UCCredentials(BaseModel):
    workspace_url: str
    token: str


class UCCatalogCreate(BaseModel):
    workspace_url: str
    token: str
    catalog_name: str
    comment: Optional[str] = None


@router.post("/catalogs/list")
async def list_catalogs(creds: UCCredentials):
    """List all Unity Catalog catalogs accessible with the provided credentials."""
    try:
        client = get_workspace_client(creds.workspace_url, creds.token)
        catalogs = [{"name": c.name, "comment": c.comment} for c in client.catalogs.list()]
        return {"catalogs": catalogs}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/catalogs/create")
async def create_catalog(request: UCCatalogCreate):
    """Create a new Unity Catalog catalog. Returns success if it already exists."""
    try:
        client = get_workspace_client(request.workspace_url, request.token)
        catalog = client.catalogs.create(name=request.catalog_name, comment=request.comment)
        return {"success": True, "catalog": {"name": catalog.name}}
    except Exception as e:
        if "already exists" in str(e).lower():
            return {"success": True, "message": "Catalog already exists"}
        raise HTTPException(status_code=500, detail=str(e))
