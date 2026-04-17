# LucidDeck

An AI-powered presentation generator that converts audio recordings into professional PowerPoint slides. Upload a lecture, meeting, or podcast — LucidDeck transcribes it, summarizes it into structured slide content, and exports a ready-to-use `.pptx` file.

---

## Features

- **Audio Transcription** — Powered by OpenAI Whisper; supports MP3, WAV, M4A, OGG with optional language selection
- **AI Summarization** — Uses Google Gemini (primary) with automatic fallback to FLAN-T5 if quota is exceeded
- **PowerPoint Export** — Multiple built-in templates (Black & White, Blue Doodle, Green Nature) with optional cover/closing slides
- **Quiz Generation** — Auto-generates fill-in-the-blank, multiple-choice, and true/false questions from slide content
- **Slide Image Generation** — Optional AI-generated images per slide via Stable Diffusion (local or Replicate API)
- **Waveform Preview** — Audio visualization via WaveSurfer.js before processing

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, Vite 7, Tailwind CSS 4, shadcn/ui, Framer Motion |
| Backend | FastAPI 0.116, Uvicorn, Python 3 |
| Transcription | OpenAI Whisper |
| Summarization | Google Gemini API / FLAN-T5 (fallback) |
| Presentation | python-pptx |
| Image Generation | Diffusers (Stable Diffusion 2.1) or Replicate |
| Quiz | NLTK-based custom generator |

---

## Project Structure

```
LucidDeck/
├── backend/
│   ├── main.py                    # FastAPI app and route registration
│   ├── routes/                    # API endpoint handlers
│   │   ├── transcribe.py
│   │   ├── generate.py
│   │   ├── generate_and_export.py
│   │   ├── export.py
│   │   ├── quiz.py
│   │   ├── images.py
│   │   ├── chunk.py
│   │   └── summarize_gemini.py
│   ├── services/                  # Business logic
│   │   ├── whisper_runner.py
│   │   ├── transcript_chunker.py
│   │   ├── gemini_summarizer.py
│   │   ├── t5_summarizer.py
│   │   ├── multi_summarizer.py
│   │   ├── pptx_builder.py
│   │   ├── image_generator.py
│   │   └── quiz_generator.py
│   ├── models/
│   │   └── slide.py               # Pydantic Slide schema
│   ├── templates/                 # .pptx template files
│   │   ├── black_white.pptx
│   │   ├── blue_doodle.pptx
│   │   └── green_nature.pptx
│   └── requirements.txt
├── luciddeck-ui/                  # React frontend
│   ├── src/
│   │   ├── App.jsx
│   │   ├── api.js
│   │   └── components/ui/
│   ├── package.json
│   ├── vite.config.js
│   └── tailwind.config.js
├── .env                           # Backend environment variables
└── generated_images/              # Cached AI-generated slide images
```

---

## Prerequisites

- Python 3.10+
- Node.js 18+
- A [Google Gemini API key](https://aistudio.google.com/app/apikey) (free tier available)
- FFmpeg (required by Whisper for audio decoding)

---

## Setup

### 1. Clone and create a virtual environment

```bash
git clone <repo-url>
cd LucidDeck
python -m venv venv
# Windows
venv\Scripts\activate
# macOS/Linux
source venv/bin/activate
```

### 2. Install Python dependencies

```bash
pip install -r requirements.txt
```

> Note: `torch` and `transformers` are large packages. Expect a longer install time on first run.

### 3. Configure environment variables

Create a `.env` file in the project root:

```env
GEMINI_API_KEY=your_gemini_api_key_here
```

### 4. Install frontend dependencies

```bash
cd luciddeck-ui
npm install
```

### 5. Configure the frontend

The `luciddeck-ui/.env` file should already contain:

```env
VITE_SERVER_URL=http://localhost:8000
VITE_DEFAULT_TEMPLATE=blue_doodle_project_presentation
```

---

## Running the App

### Backend (port 8000)

From the project root with the virtual environment active:

```bash
uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend (port 5173)

```bash
cd luciddeck-ui
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## API Overview

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Health check |
| `POST` | `/api/transcribe` | Transcribe an audio file |
| `POST` | `/api/chunk` | Split transcript into slide chunks |
| `POST` | `/api/summarize` | Summarize chunks into slides (Gemini) |
| `POST` | `/api/generate-deck` | Full pipeline: transcribe → chunk → summarize |
| `POST` | `/api/export-pptx` | Export slide data to `.pptx` |
| `POST` | `/api/generate-and-export` | One-shot: audio in, `.pptx` out |
| `GET` | `/api/templates` | List available PowerPoint templates |
| `POST` | `/api/images/generate` | Generate AI images for slides |
| `POST` | `/api/quiz/generate` | Generate quiz items from slides |

---

## Image Generation (Optional)

Slide image generation is disabled by default. Configure via environment variables:

```env
LUCIDDECK_IMAGE_ENGINE=diffusers        # or "replicate"
LUCIDDECK_SD_MODEL=stabilityai/stable-diffusion-2-1
LUCIDDECK_SD_GUIDANCE=7.0
LUCIDDECK_SD_STEPS=25
LUCIDDECK_SD_WIDTH=768
LUCIDDECK_SD_HEIGHT=512
REPLICATE_API_TOKEN=your_token          # only needed for "replicate" engine
```

Generated images are cached in `generated_images/` using SHA-1 hashes of the prompt.

---

## Building for Production

```bash
cd luciddeck-ui
npm run build
# Static files output to luciddeck-ui/dist/
```

Run the backend without `--reload`:

```bash
uvicorn backend.main:app --host 0.0.0.0 --port 8000
```

---

## License

This project is for educational use.
