# backend/routes/images.py
from __future__ import annotations
from fastapi import APIRouter
from pydantic import BaseModel
from typing import List, Optional

from backend.services.image_generator import generate_image, IMAGES_DIR

router = APIRouter(prefix="/api/images", tags=["images"])

class GenReq(BaseModel):
    title: str
    bullets: Optional[List[str]] = None
    style: Optional[str] = None

@router.post("/generate")
async def image_generate(req: GenReq):
    info = generate_image(req.title, req.bullets or [], req.style)
    # Serve via /generated_images/<filename>
    url = f"/generated_images/{info['filename']}"
    return {"filename": info["filename"], "url": url, "cached": info.get("cached", False)}
