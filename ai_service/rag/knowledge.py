from dataclasses import dataclass
from pathlib import Path
import json
import re
import unicodedata

@dataclass(frozen=True)
class Chunk:
    id: str
    document_id: str
    title: str
    species: str
    category: str
    text: str
    keywords: str
    publisher: str
    url: str

    @property
    def searchable(self):
        return f"{self.title} {self.species} {self.category} {self.keywords} {self.text}"

def normalize(text):
    text = unicodedata.normalize("NFD", text.casefold()).replace("đ", "d")
    text = "".join(c for c in text if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", text).strip()

def split_text(text, limit=75, overlap=12):
    words = text.split()
    if not 0 <= overlap < limit:
        raise ValueError("Invalid chunk size")
    for start in range(0, len(words), limit - overlap):
        end = min(start + limit, len(words))
        yield " ".join(words[start:end])
        if end == len(words):
            break

def load_chunks(path: Path):
    documents = json.loads(path.read_text(encoding="utf-8"))
    chunks = []
    seen = set()
    for doc in documents:
        ident = doc["id"]
        if ident in seen or not doc["text"].strip() or not doc["url"].startswith("https://"):
            raise ValueError("Duplicate or invalid knowledge document")
        seen.add(ident)
        for i, passage in enumerate(split_text(doc["text"])):
            chunks.append(Chunk(
                id=f"{ident}:{i+1}", document_id=ident, title=doc["title"],
                species=doc["species"], category=doc["category"], text=passage,
                keywords=doc["keywords"], publisher=doc["publisher"], url=doc["url"]
            ))
    if not chunks:
        raise ValueError("Knowledge base is empty")
    return chunks
