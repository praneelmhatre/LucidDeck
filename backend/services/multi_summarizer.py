# backend/services/multi_summarizer.py
import logging
from typing import Dict
from backend.services.gemini_summarizer import (
    summarize_with_gemini,
    GeminiQuotaExceeded,
)
from backend.services.t5_summarizer import summarize_with_t5

logger = logging.getLogger(__name__)

class SummarizerError(Exception):
    pass

def _is_empty(slide: Dict) -> bool:
    if not slide:
        return True
    title = (slide.get("title") or "").strip()
    bullets = [b.strip() for b in (slide.get("bullets") or []) if b and b.strip()]
    return (not title) or (len(bullets) < 2)


def summarize_with_fallback(text: str) -> tuple[Dict, str]:
    """
    Try Gemini first; on quota or other Gemini failures, fall back to T5.
    Returns: (slide_dict, used_model) where used_model in {"gemini", "t5"}.
    """
    try:
        slide = summarize_with_gemini(text)
        if _is_empty(slide):
            raise RuntimeError("Gemini returned empty/weak content")
        return slide, "gemini"
    except GeminiQuotaExceeded:
        logger.warning("Gemini quota exceeded — falling back to T5")
        slide = summarize_with_t5(text)
        return slide, "t5"
    except Exception as e:
        logger.warning("Gemini failed (%s) — falling back to T5", e)
        slide = summarize_with_t5(text)
        return slide, "t5"
