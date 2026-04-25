import logging
from fastapi import APIRouter, UploadFile, File, HTTPException, Response
from typing import List
from backend.services.whisper_runner import transcribe_audio
from backend.services.transcript_chunker import chunk_transcript
from backend.services.multi_summarizer import summarize_with_fallback
from backend.models.slide import Slide
from backend.routes.transcribe import _validate_upload

logger = logging.getLogger(__name__)
router = APIRouter()

@router.post("/generate-deck", response_model=List[Slide])
async def generate_deck(
    file: UploadFile = File(...),
    lang: str | None = None,
    response: Response = None,
):
    try:
        _validate_upload(file)
        text = await transcribe_audio(file, lang)
        if not text:
            raise HTTPException(status_code=400, detail="Transcription returned empty text.")
        chunks = chunk_transcript(text)
        logger.info("generate-deck: %d chunks from transcript", len(chunks))

        slides: List[Slide] = []
        used = None
        for ch in chunks:
            s, m = summarize_with_fallback(ch)
            used = used or m
            if s.get("title") or s.get("bullets"):
                slides.append(Slide(**s))

        if response is not None:
            response.headers["X-Used-Summarizer"] = used or "gemini"

        logger.info("generate-deck: %d slides built (model=%s)", len(slides), used)
        return slides
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("generate-deck failed")
        raise HTTPException(status_code=500, detail=str(e))


