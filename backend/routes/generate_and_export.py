import io, logging
from fastapi import APIRouter, UploadFile, File, HTTPException, Form, Response
from fastapi.responses import StreamingResponse
from typing import Optional, List

from backend.services.whisper_runner import transcribe_audio
from backend.services.transcript_chunker import chunk_transcript
from backend.services.multi_summarizer import summarize_with_fallback
from backend.services.pptx_builder import build_pptx
from backend.models.slide import Slide
from backend.routes.transcribe import _validate_upload

logger = logging.getLogger(__name__)
router = APIRouter()

@router.post(
    "/generate-and-export",
    response_class=StreamingResponse,
    responses={200: {
        "content": {"application/vnd.openxmlformats-officedocument.presentationml.presentation": {}},
        "description": "Generated PowerPoint file from uploaded audio",
    }},
)
async def generate_and_export(
    file: UploadFile = File(...),
    template: str = Form(...),
    lang: Optional[str] = Form(None),
    include_cover: bool = Form(True),
    include_closing: bool = Form(False),
    response: Response = None,
):
    try:
        _validate_upload(file)

        text = await transcribe_audio(file, lang)
        if not text:
            raise HTTPException(status_code=400, detail="Transcription returned empty text.")

        chunks: List[str] = chunk_transcript(text)
        logger.info("generate-and-export: %d chunks from transcript", len(chunks))

        slides: List[Slide] = []
        used = None
        for ch in chunks:
            s, m = summarize_with_fallback(ch)
            used = used or m
            if s.get("title") or s.get("bullets"):
                slides.append(Slide(**s))

        logger.info("generate-and-export: %d slides built (model=%s)", len(slides), used)

        blob = build_pptx(
            slides=[s.model_dump() for s in slides],
            template_key=template,
            include_cover=include_cover,
            include_closing=include_closing,
        )

        headers = {
            "Content-Disposition": 'attachment; filename="LucidDeck.pptx"',
            "X-Used-Summarizer": used or "gemini",
        }
        return StreamingResponse(
            io.BytesIO(blob),
            media_type="application/vnd.openxmlformats-officedocument.presentationml.presentation",
            headers=headers,
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("generate-and-export failed")
        raise HTTPException(status_code=500, detail=str(e))
