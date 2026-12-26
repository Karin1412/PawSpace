import unittest
import tempfile
from pathlib import Path
from types import SimpleNamespace
import numpy as np
from dataclasses import replace
from unittest.mock import patch
from fastapi.testclient import TestClient
from rag.config import Settings
from rag.knowledge import load_chunks, split_text, normalize
from rag.retrieval import Retriever
from rag.answer import answer_question, call_model, citations
from main import app
import httpx

class RagTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.config = Settings()
        cls.chunks = load_chunks(cls.config.data_path)
        cls.engine = Retriever(cls.chunks, cls.config)

    def test_chunks(self):
        self.assertEqual(len(set(c.id for c in self.chunks)), len(self.chunks))
        self.assertGreater(len(self.chunks), 15)
        self.assertEqual(list(split_text("a b c d e", 3, 1)), ["a b c", "c d e"])
        self.assertEqual(normalize("ĐỒ ĂN"), "do an")

    def test_retrieve(self):
        for q, expected in [("mèo cần khay cát nào", "cat-litter"),
                            ("cho con an gi", "dog-food"), ("đánh răng thú cưng", "dentistry")]:
            with self.subTest(q=q):
                self.assertIn(expected, [h.chunk.document_id for h in self.engine.search(q)])

    def test_no_key(self):
        result = answer_question("mèo con ăn gì?", self.engine, self.config)
        self.assertEqual(result["mode"], "retrieval_only")
        self.assertTrue(result["sources"])
        self.assertIn("[S1]", result["answer"])
        self.assertTrue(all(c["url"].startswith("https://") for c in result["citations"]))

    def test_out_of_scope(self):
        for q in ["Cách sửa lỗi MongoDB?", "Tôi muốn viết code React", "Có nên mua cổ phiếu?"]:
            self.assertEqual(answer_question(q, self.engine, self.config)["mode"], "out_of_scope")

    def test_urgent_or_clinical_bypasses_llm(self):
        config = replace(self.config, llm_key="fake", llm_url="https://example.invalid", llm_model="fake")
        def must_not_call(*args):
            raise AssertionError("LLM should not be called")
        for question, mode in [("Chó khó thở", "urgent"), ("Mèo uống thuốc gì?", "clinical")]:
            self.assertEqual(answer_question(question, self.engine, config, must_not_call)["mode"], mode)

    def test_llm_success_adapter(self):
        config = replace(self.config, llm_key="fake", llm_url="https://example.invalid", llm_model="fake")
        hits = self.engine.search("mèo con ăn gì?")
        with patch("rag.answer.httpx.Client") as client:
            response = client.return_value.__enter__.return_value.post.return_value
            response.json.return_value = {"choices":[{"message":{"content":"Chọn thức ăn theo lứa tuổi [S1]."}}]}
            result = answer_question("mèo con ăn gì?", self.engine, config)
            self.assertEqual(result["mode"], "rag")
            self.assertIn("[S1]", result["answer"])
            response.json.return_value = {"choices":[{"message":{"content":"Bịa nguồn [S99]."}}]}
            self.assertEqual(answer_question("mèo con ăn gì?", self.engine, config)["mode"], "retrieval_only")

    def test_llm_timeout(self):
        config = replace(self.config, llm_key="fake", llm_url="https://example.invalid", llm_model="fake")
        def fail(*args):
            raise httpx.ReadTimeout("private provider error")
        result = answer_question("mèo con ăn gì?", self.engine, config, fail)
        self.assertEqual(result["mode"], "retrieval_only")
        self.assertNotIn("private provider error", str(result))

    def test_semantic_pipeline_with_test_doubles(self):
        # Tests vector/index orchestration and cache only, not actual transformer quality.
        class Encoder:
            max_seq_length = 128
            def __init__(self, *args, **kwargs): pass
            def get_sentence_embedding_dimension(self): return 2
            def encode(self, texts, **kwargs):
                vectors = []
                for text in texts:
                    lower = text.lower()
                    vectors.append([1., 0.] if "mèo" in lower else [0., 1.])
                return np.array(vectors, dtype=np.float32)
        class Index:
            def __init__(self, dimension): self.dimension = dimension
            def add(self, vectors): self.vectors = vectors
            def search(self, vector, k):
                sim = vector @ self.vectors.T
                idx = np.argsort(-sim, axis=1)[:, :k]
                return np.take_along_axis(sim, idx, axis=1), idx
        with tempfile.TemporaryDirectory() as tmp:
            config = replace(self.config, retriever="hybrid", cache_dir=Path(tmp))
            modules = {"faiss": SimpleNamespace(IndexFlatIP=Index),
                       "sentence_transformers": SimpleNamespace(SentenceTransformer=Encoder)}
            with patch.dict("sys.modules", modules):
                first = Retriever(self.chunks, config)
                self.assertTrue(first.search("mèo con ăn gì?", mode="hybrid"))
                self.assertTrue(first.search("mèo con ăn gì?", mode="semantic"))
                self.assertEqual(len(list(Path(tmp).glob("*.npy"))), 1)
                second = Retriever(self.chunks, config)
                self.assertEqual(first.search("mèo con ăn gì?")[0].chunk.id,
                                 second.search("mèo con ăn gì?")[0].chunk.id)

    def test_api(self):
        with patch("rag.config.Settings.from_env", return_value=self.config):
            with TestClient(app) as client:
                self.assertEqual(client.get("/health").status_code, 200)
                self.assertFalse(client.get("/health").json()["llm_configured"])
                self.assertEqual(client.post("/ask", json={"question":"   "}).status_code, 422)
                self.assertEqual(client.post("/ask", json={"question":"x"*1501}).status_code, 422)
                response = client.post("/ask", json={"question":"Mèo con ăn gì?"})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()["mode"], "retrieval_only")
                self.assertEqual(client.post("/retrieve?mode=semantic", json={"question":"Mèo"}).status_code, 400)
                self.assertTrue(client.post("/retrieve", json={"question":"Mèo con ăn gì?"}).json()["hits"])

if __name__ == "__main__":
    unittest.main()
