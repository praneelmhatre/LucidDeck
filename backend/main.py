import os, asyncio, logging
from fastapi import FastAPI, Request
from backend.routes import transcribe, chunk, summarize_gemini, generate, export, generate_and_export, export_pdf as export_pdf_routes
from fastapi.middleware.cors import CORSMiddleware
from backend.routes import quiz as quiz_routes
from fastapi.staticfiles import StaticFiles
from backend.routes import images as images_routes

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(name)s %(levelname)s %(message)s",
)
logger = logging.getLogger(__name__)

app = FastAPI(title="LucidDeck API")

_CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def _log_requests(request: Request, call_next):
    import time
    t0 = time.perf_counter()
    response = await call_next(request)
    ms = round((time.perf_counter() - t0) * 1000)
    logger.info("%s %s → %d (%dms)", request.method, request.url.path, response.status_code, ms)
    return response

@app.on_event("startup")
async def _warmup():
    from backend.services.whisper_runner import _load_model
    asyncio.get_event_loop().run_in_executor(None, _load_model)
    logger.info("Whisper model warm-up started in background")

app.include_router(quiz_routes.router)
app.include_router(transcribe.router, prefix="/api")
app.include_router(chunk.router, prefix="/api")
app.include_router(summarize_gemini.router, prefix="/api")
app.include_router(generate.router, prefix="/api")
app.include_router(export.router, prefix="/api")
app.include_router(export_pdf_routes.router, prefix="/api")
app.include_router(generate_and_export.router, prefix="/api")
app.include_router(images_routes.router)
app.mount("/generated_images", StaticFiles(directory="generated_images"), name="generated_images")


@app.get("/health")
def health():
    return {"ok": True}
