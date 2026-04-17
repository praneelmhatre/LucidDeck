# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

### Backend

```bash
# Activate virtualenv (Windows)
venv\Scripts\activate

# Start dev server (run from project root)
uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000

# Freeze dependencies
pip freeze > requirements.txt
```

> The backend **must** be launched from the project root (not from inside `backend/`) because all imports use the `backend.` package prefix (e.g. `from backend.services.whisper_runner import ...`).

### Frontend

```bash
cd luciddeck-ui
npm install       # first time
npm run dev       # dev server on :5173
npm run build     # production build → luciddeck-ui/dist/
npm run lint      # ESLint
npm run preview   # preview the production build
```

### Environment

Root `.env` (backend):
```
GEMINI_API_KEY=...
```

`luciddeck-ui/.env` (frontend):
```
VITE_SERVER_URL=http://localhost:8000
VITE_DEFAULT_TEMPLATE=blue_doodle_project_presentation
```

---

## Architecture

### Request pipeline

The main user flow: **audio file → transcript → chunks → slides → .pptx download**

```
Frontend (React)
  └─ api.js  ──POST /api/generate-and-export──►  backend/routes/generate_and_export.py
                                                      │
                                          whisper_runner.py  (Whisper transcription)
                                                      │
                                          transcript_chunker.py  (4 sentences/chunk via NLTK)
                                                      │
                                          multi_summarizer.py  (Gemini → T5 fallback)
                                                      │
                                          pptx_builder.py  (python-pptx)
                                                      │
                                        ◄── returns .pptx bytes ──
```

Alternatively the frontend can call `/api/generate-deck` (returns `List[Slide]` JSON) and then separately call `/api/export-pptx` — this is used when the user wants to preview/edit slides before exporting.

The `X-Used-Summarizer` response header tells the frontend whether Gemini or T5 was used.

### Summarizer fallback

`multi_summarizer.py` wraps both summarizers. It calls Gemini first; on `GeminiQuotaExceeded` (or any Gemini error, including empty/weak output), it silently falls back to `t5_summarizer.py` (FLAN-T5). The Slide schema is `{title: str, bullets: List[str]}`.

### PPTX builder

`pptx_builder.py` mutates an existing `.pptx` template in-place rather than building from scratch:
- Existing template slides are overwritten with slide data (respecting cover/closing flags).
- Extra template slides are deleted (except the last, which is preserved as a closing slide candidate).
- If there are more data slides than template slides, new slides are appended using a discovered `_content_layout`.
- Placeholder detection uses a 3-pass heuristic (idx → type → text hints → size/position) to handle varied template structures.
- Template keys are derived from filenames: `"Blue Doodle Project Presentation.pptx"` → `"blue_doodle_project_presentation"`. Drop a new `.pptx` into `backend/templates/` to add a template.

### Frontend structure

All API calls go through `luciddeck-ui/src/api.js`. The single-page app lives in `App.jsx` and manages all state (upload, slides, quiz, export options). UI components are shadcn/ui primitives in `src/components/ui/`. Two custom components worth noting: `Waveform.jsx` (WaveSurfer.js audio preview) and `Flashcards.jsx` (quiz UI).

### Image generation (optional)

`backend/services/image_generator.py` generates per-slide images using either local Stable Diffusion (`diffusers`) or Replicate. Results are cached in `generated_images/` keyed by SHA-1 of the prompt. Served as static files at `/generated_images/<filename>`. Controlled entirely by env vars (`LUCIDDECK_IMAGE_ENGINE`, etc.).

### Quiz generation

`backend/services/quiz_generator.py` uses NLTK to produce three question types from slide text: cloze (fill-in-the-blank by masking nouns/verbs), MCQ (distractors via WordNet), and true/false. Called via `POST /api/quiz/generate` with `{text, n_items, modes}`.
