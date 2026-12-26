from dataclasses import dataclass
from pathlib import Path
import os
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

@dataclass(frozen=True)
class Settings:
    retriever: str = "tfidf"
    model: str = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
    top_k: int = 3
    lexical_min: float = 0.14
    semantic_min: float = 0.48
    llm_backend: str = "api"
    local_strategy: str = "extractive"
    local_model: str = "Qwen/Qwen2.5-0.5B-Instruct"
    local_max_tokens: int = 96
    local_max_seconds: float = 35
    llm_url: str = ""
    llm_model: str = ""
    llm_key: str = ""
    llm_timeout: float = 35
    data_path: Path = ROOT / "data" / "knowledge.json"
    cache_dir: Path = ROOT / ".cache"

    @classmethod
    def from_env(cls):
        settings = cls(
            retriever=os.getenv("RETRIEVER", "tfidf").strip().lower(),
            model=os.getenv("EMBEDDING_MODEL", cls.model),
            top_k=int(os.getenv("TOP_K", "3")),
            lexical_min=float(os.getenv("LEXICAL_MIN_SCORE", ".14")),
            semantic_min=float(os.getenv("SEMANTIC_MIN_SCORE", ".48")),
            llm_backend=os.getenv("LLM_BACKEND", "api").strip().lower(),
            local_strategy=os.getenv("LLM_LOCAL_STRATEGY", "extractive").strip().lower(),
            local_model=os.getenv("LLM_LOCAL_MODEL", cls.local_model).strip(),
            local_max_tokens=int(os.getenv("LLM_LOCAL_MAX_TOKENS", "96")),
            local_max_seconds=float(os.getenv("LLM_LOCAL_MAX_SECONDS", "35")),
            llm_url=os.getenv("LLM_URL", "").strip(),
            llm_model=os.getenv("LLM_MODEL", "").strip(),
            llm_key=os.getenv("LLM_API_KEY", "").strip(),
            llm_timeout=float(os.getenv("LLM_TIMEOUT", "35")),
        )
        if settings.retriever not in {"tfidf", "semantic", "hybrid"}:
            raise ValueError("RETRIEVER: tfidf, semantic, or hybrid")
        if not 1 <= settings.top_k <= 5:
            raise ValueError("TOP_K must be between 1 and 5")
        if not 0 <= settings.lexical_min <= 1 or not 0 <= settings.semantic_min <= 1:
            raise ValueError("Similarity thresholds must be between 0 and 1")
        if not 0 < settings.llm_timeout <= 45:
            raise ValueError("LLM_TIMEOUT must be between 0 and 45 seconds")
        if settings.local_strategy not in {"extractive", "experimental"}:
            raise ValueError("LLM_LOCAL_STRATEGY: extractive or experimental")
        if settings.llm_backend not in {"api", "local", "none"}:
            raise ValueError("LLM_BACKEND: api, local, or none")
        if not 16 <= settings.local_max_tokens <= 160 or not 5 <= settings.local_max_seconds <= 45:
            raise ValueError("Local generation limits: 16–160 tokens, 5–45 seconds")
        if settings.llm_backend == "local" and settings.local_model != cls.local_model:
            raise ValueError("This CPU prototype supports Qwen/Qwen2.5-0.5B-Instruct")
        if settings.llm_backend == "api" and any((settings.llm_url, settings.llm_model, settings.llm_key)):
            if not all((settings.llm_url, settings.llm_model, settings.llm_key)):
                raise ValueError("Configure all three LLM_URL, LLM_MODEL, LLM_API_KEY, or leave all empty")
            if not settings.llm_url.startswith("https://"):
                raise ValueError("LLM_URL must use HTTPS")
        return settings

    @property
    def llm_enabled(self):
        return self.llm_backend == "local" or (self.llm_backend == "api" and bool(self.llm_url and self.llm_model and self.llm_key))
