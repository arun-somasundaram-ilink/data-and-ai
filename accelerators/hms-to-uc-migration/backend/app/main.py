from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import connection, discovery, uc_target, migration

app = FastAPI(
    title="HMS to Unity Catalog Migration Factory",
    description="Migrate Databricks Hive Metastore assets to Unity Catalog",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(connection.router)
app.include_router(discovery.router)
app.include_router(uc_target.router)
app.include_router(migration.router)


@app.get("/health")
async def health():
    """Health check endpoint."""
    return {"status": "ok", "service": "HMS to UC Migration Factory"}
