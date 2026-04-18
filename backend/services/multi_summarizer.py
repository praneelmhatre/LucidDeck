# backend/services/multi_summarizer.py
from typing import Dict
from backend.services.gemini_summarizer import (
    summarize_with_gemini,
    GeminiQuotaExceeded,
)
from backend.services.t5_summarizer import summarize_with_t5

class SummarizerError(Exception):
    pass

def _is_empty(slide: Dict) -> bool:
    if not slide:
        return True
    title = (slide.get("title") or "").strip()
    bullets = [b.strip() for b in (slide.get("bullets") or []) if b and b.strip()]
    return (not title) or (len(bullets) < 2)  # treat as failure if too empty


def summarize_with_fallback(text: str) -> tuple[Dict, str]:
    """
    Try Gemini first; on quota or other Gemini failures, fall back to T5.
    Returns: (slide_dict, used_model) where used_model in {"gemini", "t5"}.
    """
    try:
        slide = summarize_with_gemini(text)
        if _is_empty(slide):
            # force fallback if Gemini gave nothing parseable
            raise RuntimeError("Gemini returned empty/weak content")
        return slide, "gemini"
    except GeminiQuotaExceeded:
        slide = summarize_with_t5(text)
        print("Gemini quota exceeded; fell back to T5.")
        return slide, "t5"
    except Exception:
        # Any other Gemini failure -> fallback to T5 as well
        slide = summarize_with_t5(text)
        print("Gemini failed; fell back to T5.")
        return slide, "t5"
