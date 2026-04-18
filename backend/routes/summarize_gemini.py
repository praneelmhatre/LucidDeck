# backend/routes/summarize_gemini.py
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Dict
from backend.services.gemini_summarizer import summarize_with_gemini,GeminiQuotaExceeded

router = APIRouter()

class SummarizeRequest(BaseModel):
    chunks: List[str]

class Slide(BaseModel):
    title: str
    bullets: List[str]

class SummarizeResponse(BaseModel):
    slides: List[Slide]

@router.post("/summarize", response_model=SummarizeResponse)
def summarize_route(req: SummarizeRequest):
    try:
        slides: List[Dict] = []
        for chunk in req.chunks:
            slides.append(summarize_with_gemini(chunk))
        return {"slides": slides}
    except GeminiQuotaExceeded as e:
        raise HTTPException(status_code=402, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
