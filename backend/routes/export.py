# backend/routes/export.py
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import List
import io

from backend.models.slide import Slide
from backend.services.pptx_builder import build_pptx, list_templates

router = APIRouter()

class ExportRequest(BaseModel):
    slides: List[Slide]
    template: str            # e.g., "modern_minimal" | "corporate_clean" | "blue_doodle"
    include_cover: bool = True
    include_closing: bool = False

@router.get("/templates")
def templates():
    """List available bundled templates."""
    return list_templates()

@router.post(
    "/export-pptx",
    response_class=StreamingResponse,
    responses={
        200: {
            "content": {
                "application/vnd.openxmlformats-officedocument.presentationml.presentation": {}
            },
            "description": "Generated PowerPoint file",
        }
    },
)
def export_pptx(req: ExportRequest):
    try:
        blob = build_pptx(
            slides=[s.dict() for s in req.slides],
            template_key=req.template,
            include_cover=req.include_cover,
            include_closing=req.include_closing,
        )
        return StreamingResponse(
            io.BytesIO(blob),
            media_type="application/vnd.openxmlformats-officedocument.presentationml.presentation",
            headers={"Content-Disposition": 'attachment; filename="LucidDeck.pptx"'},
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))



















#from fastapi import APIRouter, HTTPException
# from fastapi.responses import StreamingResponse
# from pydantic import BaseModel
# from typing import List
# from backend.services.pptx_builder import build_pptx
# from backend.models.slide import Slide
# import io

# router = APIRouter()

# class ExportRequest(BaseModel):
#     slides: List[Slide]
#     theme: str = "light"

# @router.post("/export-pptx")
# def export_pptx(req: ExportRequest):
#     try:
#         blob = build_pptx([s.dict() for s in req.slides], theme=req.theme)
#         return StreamingResponse(
#             io.BytesIO(blob),
#             media_type="application/vnd.openxmlformats-officedocument.presentationml.presentation",
#             headers={"Content-Disposition": 'attachment; filename="LucidDeck.pptx"'}
#         )
#     except Exception as e:
#         raise HTTPException(status_code=500, detail=str(e))
