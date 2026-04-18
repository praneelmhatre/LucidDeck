import os, tempfile, asyncio
from functools import lru_cache
from fastapi import UploadFile
import whisper  # pip install openai-whisper (needs ffmpeg)

@lru_cache()
def _load_model():
    return whisper.load_model("base")

async def transcribe_audio(file: UploadFile, lang: str | None = None) -> str:
    ext = os.path.splitext(file.filename or "")[-1] or ".wav"
    with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
        content = await file.read()           # <-- async read
        tmp.write(content)
        tmp_path = tmp.name

    model = _load_model()

    def _run_sync():
        return model.transcribe(tmp_path, language=lang) if lang else model.transcribe(tmp_path)

    try:
        result = await asyncio.to_thread(_run_sync)   # <-- offload blocking call
        return (result.get("text") or "").strip()
    finally:
        try: os.remove(tmp_path)
        except OSError: pass



# # backend/services/whisper_runner.py
# import whisper
# import tempfile

# # Load the model once globally
# model = whisper.load_model("base")

# def transcribe_audio(uploaded_file):
#     # Save the uploaded file to a temporary file
#     with tempfile.NamedTemporaryFile(delete=False, suffix=".ogg") as tmp:
#         tmp.write(uploaded_file.read())
#         tmp_path = tmp.name

#     result = model.transcribe(tmp_path)
#     return result["text"]


# import tempfile, os
# from fastapi import UploadFile
# import whisper  # or your wrapper

# _model = whisper.load_model("base")  # cache model

# def transcribe_audio(file: UploadFile, lang: str | None = None) -> str:
#     # save UploadFile to a temp path
#     with tempfile.NamedTemporaryFile(delete=False, suffix=os.path.splitext(file.filename)[-1]) as tmp:
#         tmp.write(file.file.read())
#         tmp_path = tmp.name

#     try:
#         # whisper params: language is optional; set if provided
#         result = _model.transcribe(tmp_path, language=lang) if lang else _model.transcribe(tmp_path)
#         return result.get("text", "").strip()
#     finally:
#         try:
#             os.remove(tmp_path)
#         except OSError:
#             pass
