# backend/progress.py
from __future__ import annotations
import asyncio, json, time, uuid
from typing import AsyncIterator, Dict, List, Optional

class ProgressBus:
    def __init__(self):
        self._queues: Dict[str, "asyncio.Queue[dict]"] = {}

    def new_job(self) -> str:
        job_id = uuid.uuid4().hex
        self._queues[job_id] = asyncio.Queue()
        return job_id

    async def publish(self, job_id: str, phase: str, pct: float, detail: Optional[str] = None):
        if job_id not in self._queues:
            return
        evt = {
            "jobId": job_id,
            "phase": phase,
            "pct": max(0, min(100, int(pct))),
            "detail": detail or "",
            "ts": int(time.time() * 1000),
        }
        await self._queues[job_id].put(evt)

    async def complete(self, job_id: str):
        await self.publish(job_id, "done", 100, "Completed")
        # keep the queue for a few seconds so clients can flush

    async def stream(self, job_id: str) -> AsyncIterator[str]:
        q = self._queues.get(job_id)
        if not q:
            # yield a single not-found event so client can bail
            yield f"event: error\ndata: {json.dumps({'error':'unknown job'})}\n\n"
            return
        # initial hello
        yield f"event: hello\ndata: {json.dumps({'jobId': job_id})}\n\n"
        while True:
            evt = await q.get()
            yield f"data: {json.dumps(evt)}\n\n"

BUS = ProgressBus()
