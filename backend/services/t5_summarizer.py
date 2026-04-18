# backend/services/t5_summarizer.py
from __future__ import annotations
from typing import Dict, List
from functools import lru_cache
import re

from transformers import AutoTokenizer, AutoModelForSeq2SeqLM
import torch

MODEL_NAME = "google/flan-t5-base"   # good balance; switch to "t5-small" if RAM is tight

@lru_cache()
def _load():
    tok = AutoTokenizer.from_pretrained(MODEL_NAME)
    mdl = AutoModelForSeq2SeqLM.from_pretrained(MODEL_NAME)
    mdl.eval()
    return tok, mdl

def _compact(s: str) -> str:
    return re.sub(r"\s+", " ", (s or "")).strip()

def summarize_with_t5(text: str) -> Dict[str, List[str] | str]:
    text = _compact(text)
    if not text:
        return {"title": "", "bullets": []}

    tok, mdl = _load()

    prompt = (
        "Summarize for a presentation slide.\n"
        "Output exactly 1 short Title line and exactly 5 concise bullets (≤16 words each).\n\n"
        f"Text:\n{text}\n\n"
        "Format:\nTitle: <short title>\n"
        "- bullet 1\n- bullet 2\n- bullet 3\n- bullet 4\n- bullet 5"
    )

    inputs = tok(prompt, return_tensors="pt", truncation=True, max_length=1024)
    with torch.no_grad():
        out = mdl.generate(
            **inputs,
            max_new_tokens=200,
            num_beams=4,
            length_penalty=0.8,
            no_repeat_ngram_size=3,
            early_stopping=True,
        )
    decoded = tok.decode(out[0], skip_special_tokens=True)

    title, bullets = "", []
    for line in decoded.splitlines():
        line = line.strip()
        if not line:
            continue
        if line.lower().startswith("title:"):
            title = line.split(":", 1)[1].strip()
        elif line.startswith("-"):
            bullets.append(line.lstrip("-• ").strip())

    # Heuristics if parsing failed
    if not title and decoded:
        title = _compact(" ".join(decoded.replace("\n", " ").split()[:10]))
    if len(bullets) < 5:
        # derive from input sentences
        sents = re.split(r"(?<=[.!?])\s+", text)
        for s in sents:
            s = _compact(s)
            if s:
                bullets.append(s[:120])
            if len(bullets) >= 5:
                break

    bullets = bullets[:5]
    while len(bullets) < 5:
        bullets.append("")

    return {"title": title, "bullets": bullets}


# from transformers import pipeline

# # Load the summarization pipeline (only once)
# summarizer = pipeline("summarization", model="t5-base", tokenizer="t5-base")

# def summarize_chunk(text: str) -> dict:
#     """
#     Summarize a chunk of transcript into a slide title and bullet points.
#     """
#     # Prompt format for T5
#     #prompt = f"summarize: {text.strip()}"
#     prompt = (
#         f"You are an AI assistant helping generate slide content.\n\n"
#         f"Instruction: Read the following text and output:\n"
#         f"Title: <a short and specific slide title>\n"
#         f"Bullets:\n"
#         f"- Point 1\n- Point 2\n- Point 3 (if relevant)\n\n"
#         f"Text:\n{text.strip()}"
#     )



#     #summary = summarizer(prompt, max_length=80, min_length=20, do_sample=False)[0]["summary_text"]
#     #summary = summarizer(prompt, max_length=200, min_length=30, do_sample=False)[0]["summary_text"]
#     summary = summarizer(prompt, max_new_tokens=120)[0]["summary_text"]



#     # Extract title + bullets
#     sentences = summary.strip().split(". ")
#     title = sentences[0].strip()
#     bullets = [s.strip() for s in sentences[1:] if s.strip()]

#     return {
#         "title": title,
#         "bullets": bullets
#     }
