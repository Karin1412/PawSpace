import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from intent_engine import IntentEngine, clean
from intent_app import app

class IntentTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.engine=IntentEngine()

    def test_training(self):
        self.assertEqual(len(self.engine.intents),43)
        self.assertEqual(len(self.engine.labels),1550)

    def test_known(self):
        for q, expected in [
            ("Mèo con ăn gì?", "cat_nutrition"),
            ("Mèo cần khay cát thế nào?", "cat_litter"),
            ("Chó cần đi dạo không?", "dog_exercise"),
            ("cho con an gi", "dog_nutrition"),
            ("chào bạn","welcome"),("cảm ơn nhé","thanks")]:
            with self.subTest(q=q):
                self.assertEqual(self.engine.answer(q)["intent"],expected)

    def test_guard(self):
        for text, expected in [
            ("chó khó thở","urgent"),("mèo uống thuốc gì","clinical"),
            ("chó bị đau bụng","clinical"),("mèo bỏ ăn","clinical")]:
            self.assertEqual(self.engine.answer(text)["intent"],expected)

    def test_fallback(self):
        for q in ("Cách sửa lỗi MongoDB?", "xzxqwert", "Viết code cho chó"):
            self.assertEqual(self.engine.answer(q)["mode"],"fallback")

    def test_pet_species(self):
        res=self.engine.answer("chó cần tiêm vaccine không")
        self.assertEqual(res["intent"],"vaccination")
        self.assertNotIn("cat-vaccine",[c["document_id"] for c in res["citations"]])

    def test_source_grounding(self):
        res=self.engine.answer("Mèo cần khay cát thế nào?")
        self.assertTrue(res["citations"])
        for c in res["citations"]:
            chunk=next(d for d in self.engine.docs[c["document_id"]] if d.id==c["chunk_id"])
            self.assertIn(chunk.text,res["answer"])
            self.assertIn(chunk.url,res["sources"][res["citations"].index(c)])

    def test_expanded(self):
        for q,intent in [
            ("Cho mình vài mẹo chăm chó các kiểu","dog_care_tips"),
            ("cho minh vai meo cham cho","dog_care_tips"),
            ("Chỉ mình vài mẹo nuôi mèo","cat_care_tips"),
            ("Chó hay cắn đồ","dog_chewing"),
            ("Chó con đi vệ sinh sai chỗ","dog_toilet"),
            ("Mèo cào sofa","cat_scratching"),
            ("Chó sủa nhiều","dog_barking"),
            ("Chó mèo sống chung","dog_cat_introduction"),
        ]:
            with self.subTest(q=q):
                result=self.engine.answer(q)
                self.assertEqual(result["intent"],intent)
                self.assertTrue(result["sources"])
    def test_extended_guard(self):
        for q, expected in [
            ("chó ăn socola rồi","urgent"),("mèo nuốt phải đồ chơi","urgent"),
            ("chó có nên ăn socola không","food_safety"),
            ("mèo bị tiêu chảy","clinical"),("mèo nôn","clinical"),
        ]:
            with self.subTest(q=q):
                self.assertEqual(self.engine.answer(q)["intent"],expected)
    def test_api(self):
        with patch("intent_app.IntentEngine",return_value=self.engine):
            with TestClient(app) as client:
                self.assertEqual(client.get("/health").json()["engine"],"intent_tfidf_logistic_regression")
                self.assertEqual(client.get("/").status_code,200)
                self.assertEqual(client.post("/ask",json={"question":"  "}).status_code,422)
                self.assertEqual(client.post("/ask",json={"question":"x"*1501}).status_code,422)
                self.assertTrue(client.post("/ask",json={"question":"Mèo con ăn gì?"}).json()["sources"])

if __name__=="__main__":
    unittest.main()
