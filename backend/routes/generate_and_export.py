from fastapi import APIRouter, UploadFile, File, HTTPException, Form, Response
from fastapi.responses import StreamingResponse
from typing import Optional, List, Dict
import io

from backend.services.whisper_runner import transcribe_audio
from backend.services.transcript_chunker import chunk_transcript
from backend.services.multi_summarizer import summarize_with_fallback
from backend.services.pptx_builder import build_pptx

router = APIRouter()

@router.post(
    "/generate-and-export",
    response_class=StreamingResponse,
    responses={200: {"content": {"application/vnd.openxmlformats-officedocument.presentationml.presentation": {}},
                     "description": "Generated PowerPoint file from uploaded audio"}}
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
        text = await transcribe_audio(file, lang)
        if not text:
            raise HTTPException(status_code=400, detail="Transcription returned empty text.")

        chunks: List[str] = chunk_transcript(text)

        slides: List[Dict] = []
        used = None
        for ch in chunks:
            s, m = summarize_with_fallback(ch)
            used = used or m
            if s.get("title") or s.get("bullets"):
                slides.append(s)

        blob = build_pptx(
            slides=slides,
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
        raise HTTPException(status_code=500, detail=str(e))

# # backend/routes/generate_and_export.py
# from fastapi import APIRouter, UploadFile, File, HTTPException, Form
# from fastapi.responses import StreamingResponse
# from typing import Optional, List, Dict
# import io

# from backend.services.whisper_runner import transcribe_audio
# from backend.services.transcript_chunker import chunk_transcript
# from backend.services.gemini_summarizer import summarize_with_gemini,GeminiQuotaExceeded
# from backend.services.pptx_builder import build_pptx

# router = APIRouter()

# @router.post(
#     "/generate-and-export",
#     response_class=StreamingResponse,
#     responses={
#         200: {
#             "content": {
#                 "application/vnd.openxmlformats-officedocument.presentationml.presentation": {}
#             },
#             "description": "Generated PowerPoint file from uploaded audio",
#         }
#     },
# )
# async def generate_and_export(
#     file: UploadFile = File(...),
#     template: str = Form(...),                 # <-- required, placed before defaults
#     lang: Optional[str] = Form(None),
#     include_cover: bool = Form(True),
#     include_closing: bool = Form(False),
# ):
#     try:
#         # 1) Transcribe
#         text = await transcribe_audio(file, lang)
#         if not text:
#             raise HTTPException(status_code=400, detail="Transcription returned empty text.")

#         # 2) Chunk
#         chunks: List[str] = chunk_transcript(text)

#         # 3) Summarize
#         slides: List[Dict] = [summarize_with_gemini(ch) for ch in chunks]
#         slides = [s for s in slides if s.get("title") or s.get("bullets")]

#         # 4) Build PPTX
#         blob = build_pptx(
#             slides=slides,
#             template_key=template,
#             include_cover=include_cover,
#             include_closing=include_closing,
#         )

#         return StreamingResponse(
#             io.BytesIO(blob),
#             media_type="application/vnd.openxmlformats-officedocument.presentationml.presentation",
#             headers={"Content-Disposition": 'attachment; filename="LucidDeck.pptx"'},
#         )
#     except GeminiQuotaExceeded as e:
#         raise HTTPException(status_code=402, detail=str(e))
#     except HTTPException:
#         raise
#     except Exception as e:
#         raise HTTPException(status_code=500, detail=str(e))







# # backend/routes/generate_and_export.py
# from fastapi import APIRouter, UploadFile, File, HTTPException
# from fastapi.responses import StreamingResponse
# from typing import Optional, List, Dict
# import io

# from backend.services.whisper_runner import transcribe_audio  # your async version
# from backend.services.transcript_chunker import chunk_transcript
# from backend.services.gemini_summarizer import summarize_with_gemini
# from backend.services.pptx_builder import build_pptx

# router = APIRouter()

# @router.post(
#     "/generate-and-export",
#     response_class=StreamingResponse,
#     responses={
#         200: {
#             "content": {
#                 "application/vnd.openxmlformats-officedocument.presentationml.presentation": {}
#             },
#             "description": "Generated PowerPoint file from uploaded audio",
#         }
#     },
# )
# async def generate_and_export(
#     file: UploadFile = File(...),
#     lang: Optional[str] = None,
#     template: str,  # default
#     include_cover: bool = True,
#     include_closing: bool = False,
# ):
#     try:
#         # 1) Transcribe
#         text = await transcribe_audio(file, lang)
#         if not text:
#             raise HTTPException(status_code=400, detail="Transcription returned empty text.")

#         # 2) Chunk
#         chunks: List[str] = chunk_transcript(text)

#         # 3) Summarize each chunk
#         slides: List[Dict] = [summarize_with_gemini(ch) for ch in chunks]
#         slides = [s for s in slides if s.get("title") or s.get("bullets")]

#         # 4) PPTX
#         blob = build_pptx(
#             slides=slides,
#             template_key=template,
#             include_cover=include_cover,
#             include_closing=include_closing,
#         )

#         return StreamingResponse(
#             io.BytesIO(blob),
#             media_type="application/vnd.openxmlformats-officedocument.presentationml.presentation",
#             headers={"Content-Disposition": 'attachment; filename="LucidDeck.pptx"'},
#         )
#     except HTTPException:
#         raise
#     except Exception as e:
#         raise HTTPException(status_code=500, detail=str(e))






































# from fastapi import APIRouter, UploadFile, File, HTTPException
# from fastapi.responses import StreamingResponse
# from typing import List, Dict, Optional
# import io

# from backend.services.whisper_runner import transcribe_audio  # async version
# from backend.services.transcript_chunker import chunk_transcript
# from backend.services.gemini_summarizer import summarize_with_gemini
# from backend.services.pptx_builder import build_pptx

# router = APIRouter()

# @router.post(
#     "/generate-and-export",
#     response_class=StreamingResponse,
#     responses={
#         200: {
#             "content": {
#                 "application/vnd.openxmlformats-officedocument.presentationml.presentation": {}
#             },
#             "description": "Generated PowerPoint file from uploaded audio",
#         }
#     },
# )
# async def generate_and_export(
#     file: UploadFile = File(...),
#     lang: Optional[str] = None,
#     theme: str = "light",
# ):
#     try:
#         # 1) Transcribe (async)
#         text = await transcribe_audio(file, lang)
#         if not text:
#             raise HTTPException(status_code=400, detail="Transcription returned empty text.")

#         # 2) Chunk
#         chunks: List[str] = chunk_transcript(text)

#         # 3) Summarize via Gemini
#         slides: List[Dict] = [summarize_with_gemini(ch) for ch in chunks]
#         slides = [s for s in slides if s["title"] or s["bullets"]]

#         # 4) Build PPTX
#         blob = build_pptx(slides, theme=theme)

#         return StreamingResponse(
#             io.BytesIO(blob),
#             media_type="application/vnd.openxmlformats-officedocument.presentationml.presentation",
#             headers={"Content-Disposition": 'attachment; filename="LucidDeck.pptx"'},
#         )
#     except HTTPException:
#         raise
#     except Exception as e:
#         raise HTTPException(status_code=500, detail=str(e))




