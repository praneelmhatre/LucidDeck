# backend/services/image_generator.py
from __future__ import annotations
import os, re, hashlib, time, threading, logging
from pathlib import Path
from typing import Optional

from fastapi import HTTPException

logger = logging.getLogger(__name__)

# ---- Config ----
IMAGES_DIR = Path(os.getenv("LUCIDDECK_IMAGES_DIR", "generated_images")).resolve()
ENGINE = os.getenv("LUCIDDECK_IMAGE_ENGINE", "diffusers")  # "diffusers" | "replicate"
MODEL_ID = os.getenv("LUCIDDECK_SD_MODEL", "stabilityai/stable-diffusion-2-1")
GUIDANCE = float(os.getenv("LUCIDDECK_SD_GUIDANCE", "7.0"))
STEPS = int(os.getenv("LUCIDDECK_SD_STEPS", "25"))
WIDTH = int(os.getenv("LUCIDDECK_SD_WIDTH", "768"))
HEIGHT = int(os.getenv("LUCIDDECK_SD_HEIGHT", "512"))

IMAGES_DIR.mkdir(parents=True, exist_ok=True)

# Lazy globals for diffusers
_pipe = None
_pipe_lock = threading.Lock()

def _slug(s: str) -> str:
    s = re.sub(r"\s+", "-", s.strip().lower())
    s = re.sub(r"[^a-z0-9\-]+", "", s)
    return s[:80] or "image"

def _hash(s: str) -> str:
    return hashlib.sha1(s.encode("utf-8")).hexdigest()[:16]

def _prompt_from(title: str, bullets: list[str] | None, style: Optional[str]) -> str:
    core = title.strip()
    if bullets:
        core += ". " + ". ".join(bullets[:3])
    style_tag = f". Style: {style}" if style else ". Minimal, professional, presentation illustration"
    return f"{core}{style_tag}"

def _cache_path(title: str, bullets: list[str] | None, style: Optional[str]) -> Path:
    prompt = _prompt_from(title, bullets, style)
    fn = f"{_slug(title)}-{_hash(prompt)}.png"
    return IMAGES_DIR / fn

def _ensure_diffusers():
    global _pipe
    with _pipe_lock:
        if _pipe is not None:
            return _pipe
        try:
            import torch
            from diffusers import StableDiffusionPipeline
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Diffusers not available: {e}")
        device = "cuda" if torch.cuda.is_available() else "cpu"
        logger.info("Loading Stable Diffusion pipeline on %s…", device)
        _pipe = StableDiffusionPipeline.from_pretrained(MODEL_ID, safety_checker=None)
        _pipe = _pipe.to(device)
        try:
            _pipe.enable_attention_slicing()
        except Exception:
            pass
        logger.info("Stable Diffusion pipeline ready")
        return _pipe

def _generate_with_diffusers(prompt: str, out_path: Path):
    pipe = _ensure_diffusers()
    with _pipe_lock:
        image = pipe(
            prompt=prompt,
            num_inference_steps=STEPS,
            guidance_scale=GUIDANCE,
            height=HEIGHT,
            width=WIDTH,
        ).images[0]
    image.save(out_path)

def _generate_with_replicate(prompt: str, out_path: Path):
    # Optional online path. Requires REPLICATE_API_TOKEN in env.
    try:
        import replicate, requests
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Replicate not available: {e}")
    model = os.getenv("LUCIDDECK_REPLICATE_MODEL", "stability-ai/sdxl")
    output = replicate.run(f"{model}:latest", input={"prompt": prompt})
    # output can be a list of URLs
    url = output[-1] if isinstance(output, list) else output
    r = requests.get(url, timeout=60)
    r.raise_for_status()
    with open(out_path, "wb") as f:
        f.write(r.content)

def generate_image(title: str, bullets: list[str] | None = None, style: Optional[str] = None) -> dict:
    if not title or not title.strip():
        raise HTTPException(status_code=400, detail="Title is required")
    out_path = _cache_path(title, bullets, style)
    if out_path.exists():
        return {"cached": True, "filename": out_path.name, "path": str(out_path)}
    prompt = _prompt_from(title, bullets, style)
    started = time.time()
    if ENGINE == "replicate":
        _generate_with_replicate(prompt, out_path)
    else:
        _generate_with_diffusers(prompt, out_path)
    return {
        "cached": False,
        "filename": out_path.name,
        "path": str(out_path),
        "elapsed_sec": round(time.time() - started, 2),
    }
