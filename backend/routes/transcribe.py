# backend/routes/transcribe.py
from fastapi import APIRouter, UploadFile, File
from backend.services.whisper_runner import transcribe_audio

router = APIRouter()

@router.post("/transcribe")
async def transcribe(file: UploadFile = File(...)):
    transcript = await transcribe_audio(file)   # <-- await
    return {"transcript": transcript}

# from fastapi import APIRouter, UploadFile, File
# from backend.services.whisper_runner import transcribe_audio

# router = APIRouter()

# @router.post("/transcribe")
# async def transcribe(file: UploadFile = File(...)):
#     transcript = transcribe_audio(file)
#     return {"transcript": transcript}
