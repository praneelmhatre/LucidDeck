import io, logging, os, shutil, subprocess, tempfile
from pathlib import Path

from fastapi import HTTPException

logger = logging.getLogger(__name__)

_SOFFICE_CANDIDATES = [
    "soffice",
    r"D:\Installed_Soft\LibreOffice\program\soffice.exe",
    r"C:\Program Files\LibreOffice\program\soffice.exe",
    r"C:\Program Files (x86)\LibreOffice\program\soffice.exe",
    "/usr/bin/soffice",
    "/usr/lib/libreoffice/program/soffice",
]

def _find_soffice() -> str | None:
    for candidate in _SOFFICE_CANDIDATES:
        if shutil.which(candidate) or Path(candidate).exists():
            return candidate
    return None

def pptx_to_pdf(pptx_bytes: bytes) -> bytes:
    soffice = _find_soffice()
    if not soffice:
        raise HTTPException(
            status_code=503,
            detail=(
                "LibreOffice is not installed or not found. "
                "Install it from https://www.libreoffice.org/download/ "
                "and ensure 'soffice' is accessible."
            ),
        )

    with tempfile.TemporaryDirectory() as tmpdir:
        pptx_path = Path(tmpdir) / "LucidDeck.pptx"
        pdf_path  = Path(tmpdir) / "LucidDeck.pdf"

        pptx_path.write_bytes(pptx_bytes)

        cmd = [soffice, "--headless", "--convert-to", "pdf", "--outdir", tmpdir, str(pptx_path)]
        logger.info("Running LibreOffice conversion: %s", " ".join(cmd))

        try:
            result = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
        except subprocess.TimeoutExpired:
            raise HTTPException(status_code=500, detail="LibreOffice conversion timed out (>120s)")
        except FileNotFoundError:
            raise HTTPException(status_code=503, detail=f"soffice executable not found at: {soffice}")

        if result.returncode != 0:
            logger.error("LibreOffice stderr: %s", result.stderr)
            raise HTTPException(status_code=500, detail=f"LibreOffice conversion failed: {result.stderr.strip()}")

        if not pdf_path.exists():
            raise HTTPException(status_code=500, detail="LibreOffice ran but PDF output file was not created")

        logger.info("PDF conversion successful (%d bytes)", pdf_path.stat().st_size)
        return pdf_path.read_bytes()
