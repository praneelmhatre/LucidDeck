import io, logging
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from backend.routes.export import ExportRequest
from backend.services.pptx_builder import build_pptx
from backend.services.pdf_converter import pptx_to_pdf

logger = logging.getLogger(__name__)
router = APIRouter()

@router.post(
    "/export-pdf",
    response_class=StreamingResponse,
    responses={200: {"content": {"application/pdf": {}}, "description": "Generated PDF file"}},
)
def export_pdf(req: ExportRequest):
    try:
        pptx_bytes = build_pptx(
            slides=[s.dict() for s in req.slides],
            template_key=req.template,
            include_cover=req.include_cover,
            include_closing=req.include_closing,
        )
        pdf_bytes = pptx_to_pdf(pptx_bytes)
        logger.info("export-pdf: %d bytes", len(pdf_bytes))
        return StreamingResponse(
            io.BytesIO(pdf_bytes),
            media_type="application/pdf",
            headers={"Content-Disposition": 'attachment; filename="LucidDeck.pdf"'},
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("export-pdf failed")
        raise HTTPException(status_code=500, detail=str(e))
