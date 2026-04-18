# backend/routes/progress_routes.py
from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from backend.services.progress import BUS

router = APIRouter(prefix="/api")

@router.post("/job")
async def create_job():
    job_id = BUS.new_job()
    return {"jobId": job_id}

@router.get("/progress/{job_id}")
async def sse_progress(job_id: str):
    async def event_gen():
        async for chunk in BUS.stream(job_id):
            yield chunk
    return StreamingResponse(event_gen(), media_type="text/event-stream")
