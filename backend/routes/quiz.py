# backend/routes/quiz.py
from fastapi import APIRouter, Body
from pydantic import BaseModel, Field
from typing import List, Literal, Optional
from backend.services.quiz_generator import generate_quiz

router = APIRouter(prefix="/api/quiz", tags=["quiz"])

class QuizRequest(BaseModel):
    text: str
    n_items: int = Field(default=12, ge=1, le=50)
    modes: Optional[List[Literal["cloze","mcq","tf"]]] = None

@router.post("/generate")
async def quiz_generate(req: QuizRequest):
    items = generate_quiz(req.text, n_items=req.n_items, modes=req.modes or ["cloze","mcq","tf"])
    return {"count": len(items), "items": items}
