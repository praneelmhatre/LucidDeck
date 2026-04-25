# backend/routes/summarize_gemini.py
import asyncio, logging
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List
from backend.services.gemini_summarizer import summarize_with_gemini, GeminiQuotaExceeded
from backend.models.slide import Slide

logger = logging.getLogger(__name__)
router = APIRouter()

class SummarizeRequest(BaseModel):
    chunks: List[str]

class SummarizeResponse(BaseModel):
    slides: List[Slide]

@router.post("/summarize", response_model=SummarizeResponse)
async def summarize_route(req: SummarizeRequest):
    try:
        tasks = [asyncio.to_thread(summarize_with_gemini, ch) for ch in req.chunks]
        results = await asyncio.gather(*tasks, return_exceptions=True)
        slides: List[Slide] = []
        for r in results:
            if isinstance(r, GeminiQuotaExceeded):
                raise r
            if isinstance(r, Exception):
                logger.warning("Chunk summarization failed: %s", r)
                continue
            if r.get("title") or r.get("bullets"):
                slides.append(Slide(**r))
        logger.info("summarize: %d/%d chunks succeeded", len(slides), len(req.chunks))
        return {"slides": slides}
    except GeminiQuotaExceeded as e:
        raise HTTPException(status_code=402, detail=str(e))
    except Exception as e:
        logger.exception("summarize route failed")
        raise HTTPException(status_code=500, detail=str(e))
