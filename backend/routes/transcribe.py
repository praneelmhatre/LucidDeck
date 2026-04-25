# backend/routes/transcribe.py
from fastapi import APIRouter, UploadFile, File, HTTPException
from backend.services.whisper_runner import transcribe_audio

router = APIRouter()

_MAX_UPLOAD_BYTES = 200 * 1024 * 1024  # 200 MB
_ALLOWED_TYPES = {
    "audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav",
    "audio/ogg", "audio/mp4", "audio/webm", "audio/flac",
    "video/mp4", "video/webm", "application/octet-stream",
}

def _validate_upload(file: UploadFile):
    if file.content_type and file.content_type not in _ALLOWED_TYPES:
        raise HTTPException(400, f"Unsupported file type: {file.content_type}")

@router.post("/transcribe")
async def transcribe(file: UploadFile = File(...)):
    _validate_upload(file)
    transcript = await transcribe_audio(file)
    return {"transcript": transcript}

# from fastapi import APIRouter, UploadFile, File
# from backend.services.whisper_runner import transcribe_audio

# router = APIRouter()

# @router.post("/transcribe")
# async def transcribe(file: UploadFile = File(...)):
#     transcript = transcribe_audio(file)
#     return {"transcript": transcript}
