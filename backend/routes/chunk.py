from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Literal
from backend.services.transcript_chunker import chunk_transcript

router = APIRouter()

class ChunkRequest(BaseModel):
    transcript: str
    method: Literal["sentence", "char"] = "sentence"
    sentences_per_chunk: int = Field(default=4, ge=1, le=20)
    chars_per_chunk: int = Field(default=500, ge=50, le=5000)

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
