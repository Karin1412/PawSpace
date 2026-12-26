from dataclasses import dataclass
import hashlib
import json
import re
import threading
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from .knowledge import Chunk, normalize

@dataclass(frozen=True)
class Hit:
    chunk: Chunk
    score: float
    lexical: float
    semantic: float | None

class Retriever:
    def __init__(self, chunks, settings):
        self.chunks = chunks
        self.settings = settings
        self.vectorizer = TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 4), sublinear_tf=True)
        self.matrix = self.vectorizer.fit_transform([normalize(c.searchable) for c in chunks])
        self.encoder = None
        self.index = None
        self.lock = threading.Lock()
        if settings.retriever != "tfidf":
            self._load_semantic()

    def _load_semantic(self):
        try:
            import faiss
            from sentence_transformers import SentenceTransformer
        except ImportError as e:
            raise RuntimeError("Install requirements-semantic.txt before enabling semantic/hybrid") from e
        self.encoder = SentenceTransformer(self.settings.model, device="cpu", trust_remote_code=False)
        self.encoder.max_seq_length = min(self.encoder.max_seq_length, 128)
        # Store exact vectors, not executable pickle objects.
        fingerprint = hashlib.sha256(json.dumps(
            [self.settings.model, self.encoder.max_seq_length, *[c.searchable for c in self.chunks]],
            ensure_ascii=False
        ).encode()).hexdigest()
        self.settings.cache_dir.mkdir(exist_ok=True, parents=True)
        path = self.settings.cache_dir / f"{fingerprint}.npy"
        vectors = None
        if path.exists():
            try:
                candidate = np.load(path, allow_pickle=False)
                get_dimension = getattr(self.encoder, "get_embedding_dimension", None)
                if get_dimension is None:
                    get_dimension = self.encoder.get_sentence_embedding_dimension
                if candidate.shape == (len(self.chunks), get_dimension()) and np.isfinite(candidate).all():
                    vectors = candidate
            except (ValueError, OSError):
                pass
        if vectors is None:
            vectors = self.encoder.encode(
                [f"{c.title}. {c.text}" for c in self.chunks],
                batch_size=8, normalize_embeddings=True, convert_to_numpy=True
            )
            temp = path.with_suffix(".tmp")
            with temp.open("wb") as out:
                np.save(out, vectors, allow_pickle=False)
            temp.replace(path)
        vectors = np.ascontiguousarray(vectors, dtype=np.float32)
        self.index = faiss.IndexFlatIP(vectors.shape[1])
        self.index.add(vectors)

    def search(self, question, mode=None, top_k=None):
        mode = mode or self.settings.retriever
        if mode not in {"tfidf", "semantic", "hybrid"}:
            raise ValueError("Invalid search mode")
        if mode != "tfidf" and self.index is None:
            raise ValueError("Semantic embedding is not enabled")
        query = normalize(question)
        lexical = (self.matrix @ self.vectorizer.transform([query]).T).toarray().ravel()
        semantic = None
        if mode != "tfidf":
            with self.lock:
                vector = self.encoder.encode([question], normalize_embeddings=True, convert_to_numpy=True)
                distances, indices = self.index.search(np.ascontiguousarray(vector, dtype=np.float32), len(self.chunks))
            semantic = np.zeros(len(self.chunks), dtype=np.float32)
            semantic[indices[0]] = distances[0]
        tokens = set(query.split())
        dog = bool(tokens & {"cun", "dog", "puppy"}) or bool(re.search(r"\b(cho con|cho nha|cho cua|nuoi cho|cho can|cho bi|cho an|cho di|cho su|cho meo|cho va meo)\b", query)) or bool(re.search(r"\bchó\b", question.casefold()))
        cat = bool(tokens & {"meo", "cat", "kitten"})
        # "cho" is also a preposition in Vietnamese. Use explicit cat mention first.
        if cat and not ("dog" in tokens or "cun" in tokens or "puppy" in tokens or re.search(r"\bchó\b", question.casefold()) or "cho va meo" in query):
            dog = False
        hits = []
        for i, chunk in enumerate(self.chunks):
            if (dog and not cat and chunk.species == "cat") or (cat and not dog and chunk.species == "dog"):
                continue
            lex = float(lexical[i])
            sem = float(semantic[i]) if semantic is not None else None
            lexical_ok = lex >= self.settings.lexical_min
            semantic_ok = sem is not None and sem >= self.settings.semantic_min
            if mode == "tfidf" and not lexical_ok:
                continue
            if mode == "semantic" and not semantic_ok:
                continue
            if mode == "hybrid" and not (lexical_ok or semantic_ok):
                continue
            score = lex if mode == "tfidf" else sem if mode == "semantic" else .45 * lex + .55 * max(0, sem)
            hits.append(Hit(chunk, score, lex, sem))
        hits.sort(key=lambda hit: (-hit.score, hit.chunk.id))
        if hits:
            hits = [hit for hit in hits if hit.score >= hits[0].score * .65]
        # Do not waste context on overlapping chunks of the same document.
        result, seen = [], set()
        for hit in hits:
            if hit.chunk.document_id not in seen:
                result.append(hit)
                seen.add(hit.chunk.document_id)
            if len(result) >= (top_k or self.settings.top_k):
                break
        return result
