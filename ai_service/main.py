from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel, Field, field_validator
from rag.config import Settings
from rag.knowledge import load_chunks
from rag.retrieval import Retriever
from rag.answer import answer_question

class Question(BaseModel):
    question: str = Field(min_length=1, max_length=1500)

    @field_validator("question")
    @classmethod
    def not_blank(cls, value):
        if not value.strip():
            raise ValueError("Question cannot be blank")
        return value.strip()

@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = Settings.from_env()
    app.state.settings = settings
    app.state.retriever = Retriever(load_chunks(settings.data_path), settings)
    yield

app = FastAPI(title="PawSpace AI – RAG Lab", version="1.0.0", lifespan=lifespan)

@app.get("/health")
def health(request: Request):
    settings = request.app.state.settings
    return {"ok": True, "retriever": settings.retriever,
            "chunks": len(request.app.state.retriever.chunks), "llm_configured": settings.llm_enabled}

@app.post("/retrieve")
def retrieve(body: Question, request: Request, mode: str | None = None):
    """Development-only endpoint to examine retrieval independently from generation."""
    try:
        hits = request.app.state.retriever.search(body.question, mode=mode)
    except ValueError as e:
        raise HTTPException(400, str(e)) from e
    return {"hits": [{"id": h.chunk.id, "document_id": h.chunk.document_id,
                      "title": h.chunk.title, "text": h.chunk.text, "url": h.chunk.url,
                      "score": round(h.score, 4), "lexical": round(h.lexical, 4),
                      "semantic": round(h.semantic, 4) if h.semantic is not None else None} for h in hits]}

@app.post("/ask")
def ask(body: Question, request: Request):
    return answer_question(body.question, request.app.state.retriever, request.app.state.settings)
