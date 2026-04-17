from fastapi import FastAPI
from backend.routes import transcribe,chunk,summarize_gemini, generate, export,generate_and_export
from fastapi.middleware.cors import CORSMiddleware
from backend.routes import quiz as quiz_routes
from fastapi.staticfiles import StaticFiles
from backend.routes import images as images_routes

app = FastAPI(title="LucidDeck API")



app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(quiz_routes.router)
app.include_router(transcribe.router, prefix="/api")
app.include_router(chunk.router, prefix="/api")
app.include_router(summarize_gemini.router, prefix="/api")
app.include_router(generate.router, prefix="/api")
app.include_router(export.router, prefix="/api")
app.include_router(generate_and_export.router, prefix="/api")
app.include_router(images_routes.router)
app.mount("/generated_images", StaticFiles(directory="generated_images"), name="generated_images")


@app.get("/health")
def health():
    return {"ok": True}
