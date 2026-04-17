from fastapi import APIRouter, UploadFile, File, HTTPException, Response
from typing import List, Dict
from backend.services.whisper_runner import transcribe_audio
from backend.services.transcript_chunker import chunk_transcript
from backend.services.multi_summarizer import summarize_with_fallback
from backend.models.slide import Slide

router = APIRouter()

@router.post("/generate-deck", response_model=List[Slide])
async def generate_deck(
    file: UploadFile = File(...),
    lang: str | None = None,
    response: Response = None,
):
    try:
        text = await transcribe_audio(file, lang)
        if not text:
            raise HTTPException(status_code=400, detail="Transcription returned empty text.")
        chunks = chunk_transcript(text)

        slides: List[Dict] = []
        used = None
        for ch in chunks:
            s, m = summarize_with_fallback(ch)
            used = used or m  # capture first used model
            if s.get("title") or s.get("bullets"):
                slides.append(s)

        if response is not None:
            response.headers["X-Used-Summarizer"] = used or "gemini"

        return slides
#        return {"slides": slides, "usedModel": used or "gemini"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


