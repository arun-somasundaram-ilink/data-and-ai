import json
import asyncio
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from app.models.migration import MigrationRequest
from app.services.migration_engine import run_migration, get_job

router = APIRouter(prefix="/api/v1/migration", tags=["migration"])


@router.post("/run")
async def start_migration(request: MigrationRequest):
    """
    Start a migration job and stream progress events as Server-Sent Events (SSE).

    Each event is a JSON-encoded dict with a 'type' field:
    - phase: migration phase announcement
    - start: job created with job_id and total count
    - step_start: individual asset migration beginning
    - step_done: individual asset migration result
    - info / warning: informational messages
    - complete: final summary with counts
    - error: unrecoverable error
    - done: stream end sentinel
    """

    async def event_generator():
        try:
            async for event in run_migration(request):
                yield f"data: {json.dumps(event)}\n\n"
                await asyncio.sleep(0)
        except Exception as e:
            yield f"data: {json.dumps({'type': 'error', 'message': str(e)})}\n\n"
        finally:
            yield 'data: {"type": "done"}\n\n'

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        }
    )


@router.get("/{job_id}/status")
async def get_migration_status(job_id: str):
    """Retrieve the current state of a migration job by its ID."""
    job = get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job
