from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field, field_validator
from intent_engine import IntentEngine

class Question(BaseModel):
    question: str = Field(min_length=1,max_length=1500)
    @field_validator("question")
    @classmethod
    def check_question(cls, value):
        if not value.strip():
            raise ValueError("Question cannot be blank")
        return value.strip()

@asynccontextmanager
async def lifespan(app):
    app.state.engine=IntentEngine()
    yield

app=FastAPI(title="Paw AI – Intent Lab",version="3.7.0",lifespan=lifespan)

@app.get("/health")
def health(request:Request):
    engine=request.app.state.engine
    return {"ok":True,"engine":"intent_tfidf_logistic_regression",
            "intents":len(engine.intents),"training_phrases":len(engine.labels),"llm_configured":False,"version":"3.7.0"}

@app.post("/ask")
def ask(body:Question,request:Request):
    return request.app.state.engine.answer(body.question)

@app.get("/",response_class=HTMLResponse,include_in_schema=False)
def demo():
    return (Path(__file__).resolve().parent/"intent_ui"/"index.html").read_text(encoding="utf-8")
