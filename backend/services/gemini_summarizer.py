"""
Gemini-based summarizer for LucidDeck.
- pip install google-generativeai python-dotenv
- Set GEMINI_API_KEY in your .env at the API project root.
"""

from __future__ import annotations
import os, time, json, logging
from typing import Dict, List
from dotenv import load_dotenv
import google.generativeai as genai
from google.generativeai.types import HarmCategory, HarmBlockThreshold
from google.api_core.exceptions import ResourceExhausted

logger = logging.getLogger(__name__)

load_dotenv()
_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
if not _API_KEY:
    raise RuntimeError("GEMINI_API_KEY not set. Add it to a .env in the API project root or export it in your service.")

genai.configure(api_key=_API_KEY)

MODEL_NAME = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

GENERATION_CONFIG = {
    "temperature": 0.6,
    "top_p": 0.9,
    "top_k": 32,
    "max_output_tokens": 1024,
    "response_mime_type": "application/json",
}

SAFETY = {
    HarmCategory.HARM_CATEGORY_HATE_SPEECH: HarmBlockThreshold.BLOCK_NONE,
    HarmCategory.HARM_CATEGORY_HARASSMENT: HarmBlockThreshold.BLOCK_NONE,
    HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT: HarmBlockThreshold.BLOCK_NONE,
}

PROMPT = """You will summarize a transcript chunk into one presentation slide.

Return STRICT JSON with this schema:
{
  "title": "concise paraphrase, 4-10 words, do NOT copy exact phrasing from the transcript",
  "bullets": [
    "5-7 bullets, 6-14 words each",
    "Each bullet must be a self-contained insight — not a sentence fragment",
    "Bullets must flow logically (e.g., problem → cause → solution, or context → finding → implication)",
    "No markdown, no colons at line start, no emojis"
  ]
}

Rules:
- Respond in the same language as the transcript chunk. If the transcript is in Spanish, write the title and bullets in Spanish. If English, write in English.
- If the chunk is noise or has no clear facts, synthesize a neutral topic from what *is* clear.
- Do NOT include code fences, markdown, or extra keys.
- Keep bullets factual and informative; avoid filler like "in conclusion" or "it is important to note".
- Use sentence case for title, no trailing period.
- Minimum 3 bullets; maximum 7.

TRANSCRIPT CHUNK:
\"\"\"{TEXT}\"\"\""""

class GeminiQuotaExceeded(Exception):
    """Raised when Gemini rate/quotas are exceeded."""

_model = genai.GenerativeModel(MODEL_NAME)

def _parse_json(text: str) -> Dict:
    text = (text or "").strip()
    # Some SDK versions may wrap JSON in whitespace/newlines
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        # Try to extract the first JSON object if the model ever leaks preface
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end != -1 and end > start:
            return json.loads(text[start:end+1])
        raise

def summarize_with_gemini(text: str) -> Dict[str, object]:
    """
    Summarize a chunk into {"title": str, "bullets": [str, ...]}.
    Raises:
      - GeminiQuotaExceeded on 429/quotas
      - RuntimeError on empty/unusable output (so caller can fall back)
    """
    text = (text or "").strip()
    if not text:
        raise RuntimeError("Empty transcript chunk")

    prompt = PROMPT.replace("{TEXT}", text)
    last_err = None

    for attempt in range(3):
        try:
            resp = _model.generate_content(
                prompt,
                generation_config=GENERATION_CONFIG,
                safety_settings=SAFETY,
            )

            # In JSON mode, resp.text is JSON
            data = _parse_json(getattr(resp, "text", "") or "")
            title = (data.get("title") or "").strip()
            bullets = [b.strip() for b in (data.get("bullets") or []) if isinstance(b, str) and b.strip()]

            if not title or len(bullets) < 3:
                raise RuntimeError("Gemini returned empty or weak content")

            return {"title": title, "bullets": bullets}

        except ResourceExhausted as e:
            raise GeminiQuotaExceeded(str(e)) from e
        except GeminiQuotaExceeded:
            raise
        except json.JSONDecodeError as e:
            raw = getattr(resp, "text", "")[:200] if "resp" in dir() else ""
            logger.warning("Gemini attempt %d JSON parse error: %s | raw: %r", attempt + 1, e, raw)
            last_err = e
            time.sleep(0.6 * (2 ** attempt))
        except Exception as e:
            last_err = e
            logger.warning("Gemini attempt %d failed: %s", attempt + 1, e)
            time.sleep(0.6 * (2 ** attempt))

    # All retries failed
    raise RuntimeError(f"Gemini summarization failed: {last_err}")


# """
# Gemini-based summarizer for LucidDeck.
# - Requires: pip install google-generativeai python-dotenv
# - Set GEMINI_API_KEY in your .env at project root.
# """

# import os
# from typing import Dict, List
# from dotenv import load_dotenv
# import google.generativeai as genai
# import time

# # --- Config ---
# MODEL_NAME = "gemini-1.5-flash"

# PROMPT_TEMPLATE = """Summarize the text below for a presentation slide.
# Output exactly 1 short Title line and exactly 5 concise bullet points.
# Bullets must be factual, <=16 words, and cover all major ideas.

# Text:
# {TEXT}

# Output format:
# Title: <short title>
# - Bullet 1
# - Bullet 2
# - Bullet 3
# - Bullet 4
# - Bullet 5
# """

# # --- Setup ---
# load_dotenv()
# _API_KEY = os.getenv("GEMINI_API_KEY", "")

# if not _API_KEY:
#     raise RuntimeError("GEMINI_API_KEY not set. Add it to a .env file at project root.")

# genai.configure(api_key=_API_KEY)
# _model = genai.GenerativeModel(MODEL_NAME)



# # at top
# class GeminiQuotaExceeded(Exception):
#     pass

# def summarize_with_gemini(text: str) -> dict:
#     if not text.strip():
#         return {"title": "", "bullets": []}
#     prompt = PROMPT_TEMPLATE.replace("{TEXT}", text.strip())
#     for attempt in range(3):
#         try:
#             resp = _model.generate_content(prompt)
#             content = (resp.text or "").strip()
#             title, bullets = "", []
#             for line in content.splitlines():
#                 line = line.strip()
#                 if line.lower().startswith("title:"):
#                     title = line.split(":", 1)[1].strip()
#                 elif line.startswith("-"):
#                     bullets.append(line.lstrip("-• ").strip())
#             return {"title": title, "bullets": bullets}
#         except Exception as e:
#             # Heuristic: detect quota/credit/billing errors from SDK messages
#             msg = str(e).lower()
#             if any(k in msg for k in ("quota", "exceed", "billing", "payment", "insufficient", "resourceexhausted", "429")):
#                 raise GeminiQuotaExceeded("Gemini quota/credits exhausted") from e
#             time.sleep(0.8 * (attempt + 1))
#     return {"title": "", "bullets": []}

