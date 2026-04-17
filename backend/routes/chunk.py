from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from backend.services.transcript_chunker import chunk_transcript

router = APIRouter()

class ChunkRequest(BaseModel):
    transcript: str
    method: str = "sentence"  # "sentence" or "char"
    sentences_per_chunk: int = 4
    chars_per_chunk: int = 500

class ChunkResponse(BaseModel):
    chunks: list[str]

@router.post("/chunk", response_model=ChunkResponse)
def chunk_route(data: ChunkRequest):
    try:
        chunks = chunk_transcript(
            transcript=data.transcript,
            method=data.method,
            sentences_per_chunk=data.sentences_per_chunk,
            chars_per_chunk=data.chars_per_chunk
        )
        return {"chunks": chunks}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
