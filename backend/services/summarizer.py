from transformers import pipeline
import os, re

os.environ["WANDB_DISABLED"] = "true"

# Use T5 (swap to your fine-tuned dir when ready)
MODEL_PATH = "t5-base"
gen = pipeline("text2text-generation", model=MODEL_PATH, tokenizer=MODEL_PATH)

def _sentences(text: str):
    # simple sentence split (avoid extra deps)
    parts = re.split(r'(?<=[.!?])\s+', text.strip())
    return [p.strip() for p in parts if p.strip()]

def _shorten(s: str, max_words=16):
    words = s.split()
    return " ".join(words[:max_words]) + ("…" if len(words) > max_words else "")

def _fallback_title(text: str) -> str:
    # heuristic: look for "X vs Y" phrase or build a concise topic
    m = re.search(r'(?i)(machine learning).*?(deep learning).*?(neural networks)', text)
    if m:
        return "Machine Learning vs Deep Learning"
    # else take first sentence’s first few words
    sents = _sentences(text)
    return _shorten(sents[0]) if sents else "Overview"

def _fallback_bullets(text: str, need: int, already=None):
    already = set(already or [])
    out = []
    for s in _sentences(text):
        s_clean = _shorten(s)
        if s_clean and s_clean not in already:
            out.append(s_clean)
        if len(out) >= need:
            break
    return out

def summarize_chunk(text: str) -> dict:
    if not text or not text.strip():
        return {"title": "", "bullets": []}

    prompt = (
        "summarize: Summarize the text below for a presentation slide.\n"
        "Start your answer EXACTLY with 'Title:' on the first line, then EXACTLY 5 lines starting with '- '.\n"
        "Keep bullets factual, under 16 words, and cover all main ideas.\n\n"
        f"{text.strip()}\n\n"
        "Output format:\n"
        "Title: <short title>\n"
        "- Bullet 1\n"
        "- Bullet 2\n"
        "- Bullet 3\n"
        "- Bullet 4\n"
        "- Bullet 5"
    )

    out = gen(
        prompt,
        max_new_tokens=240,
        num_beams=5,
        no_repeat_ngram_size=3,
        length_penalty=0.9,
        early_stopping=True
    )[0]["generated_text"]

    # --- Parse structured output ---
    title = ""
    bullets = []
    for raw in out.splitlines():
        line = raw.strip()
        if not line:
            continue
        if line.lower().startswith("title:"):
            title = line.split(":", 1)[1].strip()
            continue
        if line.startswith("-"):
            # normalize bullet; drop leading markers; cap words
            b = re.sub(r"^[-•]\s*", "", line).strip()
            bullets.append(_shorten(b))

    # --- Fallbacks if the model misbehaves ---
    if not title:
        title = _fallback_title(text)

    # Clean bullets: remove empty/dupes, limit to 5
    seen = set()
    cleaned = []
    for b in bullets:
        b = b.strip()
        if b and b not in seen:
            seen.add(b)
            cleaned.append(b)
    bullets = cleaned[:5]

    if len(bullets) < 5:
        need = 5 - len(bullets)
        bullets += _fallback_bullets(text, need, already=seen)
        bullets = bullets[:5]

    return {"title": title, "bullets": bullets}






#### Better Version





# from transformers import pipeline
# from pathlib import Path
# import os
# import re

# # Optional: disable W&B noise
# os.environ["WANDB_DISABLED"] = "true"

# # Point to your fine-tuned model dir when ready; for now use t5-base
# MODEL_PATH = "t5-base"   # or Path(__file__).resolve().parent.parent / "luciddeck-t5"

# # T5 works best with text2text-generation (not the generic "summarization" pipeline)
# gen = pipeline("text2text-generation", model=str(MODEL_PATH), tokenizer=str(MODEL_PATH))

# def _extract_lines(text: str):
#     """Return non-empty, stripped lines."""
#     return [ln.strip() for ln in text.splitlines() if ln.strip()]

# def _fallback_bullets(source_text: str, need: int):
#     """
#     Very simple fallback: take first sentences (split by punctuation)
#     if the model gave fewer than required bullets.
#     """
#     # crude sentence split to avoid extra deps
#     parts = re.split(r'(?<=[.!?])\s+', source_text.strip())
#     bullets = []
#     for p in parts:
#         p = p.strip()
#         if p and len(p) > 4:
#             bullets.append(p)
#         if len(bullets) >= need:
#             break
#     return bullets

# def summarize_chunk(text: str) -> dict:
#     """
#     Summarize a transcript chunk into a slide title and exactly 5 bullet points.
#     """
#     if not text or not text.strip():
#         return {"title": "", "bullets": []}

#     # Strong, explicit instruction + T5 prefix
#     prompt = (
#         "summarize: Read the text below and create a slide summary with exactly 1 short title "
#         "and 5 concise bullet points. Keep bullets factual and cover all major ideas.\n\n"
#         f"{text.strip()}\n\n"
#         "Output format:\n"
#         "Title: <short title>\n"
#         "- Bullet point 1\n"
#         "- Bullet point 2\n"
#         "- Bullet point 3\n"
#         "- Bullet point 4\n"
#         "- Bullet point 5"
#     )

#     # Generation settings to improve coverage and reduce repetition
#     out = gen(
#         prompt,
#         max_new_tokens=220,
#         num_beams=5,
#         no_repeat_ngram_size=3,
#         length_penalty=0.9,
#         early_stopping=True
#     )[0]["generated_text"]

#     # Parse
#     title = ""
#     bullets = []
#     for line in _extract_lines(out):
#         low = line.lower()
#         if low.startswith("title:"):
#             title = line.split(":", 1)[1].strip()
#         elif line.startswith("-"):
#             bullets.append(line.lstrip("-• ").strip())

#     # Fallbacks: if model didn’t follow format perfectly
#     if not title:
#         # try first non-bullet line as title
#         for line in _extract_lines(out):
#             if not line.startswith("-"):
#                 title = line
#                 break

#     # Ensure exactly 5 bullets
#     if len(bullets) < 5:
#         needed = 5 - len(bullets)
#         bullets += _fallback_bullets(text, needed)
#     bullets = bullets[:5]

#     return {"title": title, "bullets": bullets}


# from transformers import pipeline
# import os

# # Optional: Disable W&B logging
# os.environ["WANDB_DISABLED"] = "true"

# # Load your fine-tuned T5 model or t5-base
# MODEL_PATH = "./luciddeck-t5"  # Change to "t5-base" if not yet fine-tuned
# summarizer = pipeline("summarization", model="t5-base", tokenizer="t5-base")

# def summarize_chunk(text: str) -> dict:
#     """
#     Summarize a transcript chunk into a slide title and bullet points
#     using a prompt-based format suitable for LucidDeck slides.
#     """

#     if not text.strip():
#         return {"title": "", "bullets": []}

#     # Prompt to encourage structured output
#     prompt = (
#         "Summarize this paragraph into a slide title and 4–6 bullet points:\n\n"
#         f"{text.strip()}\n\n"
#         "Output Format:\n"
#         "Title: <short title>\n"
#         "- Bullet point 1\n- Bullet point 2\n..."
#     )

#     # Generate the output
#     output = summarizer(prompt, max_new_tokens=150)[0]["generated_text"]

#     # Process the structured output
#     lines = [line.strip() for line in output.split("\n") if line.strip()]
#     title = ""
#     bullets = []

#     for line in lines:
#         if line.lower().startswith("title:"):
#             title = line.split(":", 1)[1].strip()
#         elif line.startswith("-"):
#             bullets.append(line.lstrip("-• ").strip())
#         elif title == "":
#             title = line  # fallback in case no title was explicitly given

#     return {
#         "title": title,
#         "bullets": bullets
#     }


# from transformers import pipeline

# # Load the BART summarizer
# #summarizer = pipeline("summarization", model="facebook/bart-large-cnn")
# summarizer = pipeline("summarization", model="t5-base", tokenizer="t5-base")

# def summarize_chunk(text: str) -> dict:
#     """
#     Summarizes a transcript chunk into a slide title and bullet points using BART.
#     """
#     # Basic cleanup
#    # prompt = text.strip().replace("\n", " ")
#     # prompt = (
#     #     "Summarize this text for a presentation slide.\n"
#     #     "Include a short title and 3–5 key bullet points:\n\n"
#     #     f"{text.strip()}"
#     # )
#     prompt = (
#         "Read the text below and create a slide summary with exactly 1 short title and 5 concise bullet points. "
#         "Keep the bullets factual, not verbose, and cover all major ideas.\n\n"
#         f"{text.strip()}\n\n"
#         "Output format:\n"
#         "Title: <short title>\n"
#         "- Bullet point 1\n"
#         "- Bullet point 2\n"
#         "- Bullet point 3\n"
#         "- Bullet point 4\n"
#         "- Bullet point 5"
#     )



#     # Generate summary
#     summary = summarizer(prompt, max_new_tokens=150)[0]["summary_text"]

#     # Split into title and bullets
#     sentences = summary.split(". ")
#     title = sentences[0].strip()
#     bullets = [s.strip() for s in sentences[1:] if s.strip()]

#     return {
#         "title": title,
#         "bullets": bullets
#     }
