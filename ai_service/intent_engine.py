"""Local Vietnamese intent classifier; no LLM, API key, or external requests."""
from pathlib import Path
import json
import re
from sklearn.pipeline import FeatureUnion
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.preprocessing import normalize as unit_norm
from sklearn.linear_model import LogisticRegression
from threadpoolctl import threadpool_limits
from rag.knowledge import normalize, load_chunks
from rag.answer import classify, in_scope, DISCLAIMER, CLINICAL, URGENT

ROOT = Path(__file__).resolve().parent
UNCERTAIN = ("Mình chưa có câu trả lời đủ phù hợp. Bạn có thể nói rõ đang nuôi chó hay mèo và muốn hỏi về dinh dưỡng, vệ sinh, huấn luyện, hành vi hoặc vui chơi không?")
SMALLTALK = {
    "welcome":"Xin chào! Mình là Paw AI. Bạn muốn tìm hiểu về cách chăm sóc chó hay mèo?",
    "thanks":"Rất vui vì thông tin hữu ích. Bạn có thể hỏi thêm về chăm sóc thú cưng.",
}

def clean(text):
    return re.sub(r"[^a-z0-9]+", " ", normalize(text)).strip()

def species(question):
    # Remove the Vietnamese word "mẹo" (tip), not "mèo" (cat).
    text = clean(re.sub(r"\bmẹo\b", "", question, flags=re.I))
    text = re.sub(r"\bmeo (?=(?:cham|nuoi|cham soc|day|tap) (?:cho|cun|meo|pet|thu cung)\b)", "", text)
    cat = bool(re.search(r"\b(meo|cat|kitten)\b", text)) or "khay cat" in text
    # Unaccented "cho" also means "give/for"; use context, avoid treating
    # every question containing "cho mèo" as a dog question.
    dog = bool(re.search(r"\b(cun|dog|puppy)\b", text) or
               re.search(r"\bchó\b", question.casefold()) or
               re.search(r"\b(cho va meo|cho meo song chung|hai loai cho meo|nuoi cho roi nuoi them meo)\b", text))
    if not cat and not dog:
        dog = bool(re.search(r"\b(nuoi|cham|day|tap|huan luyen|dat|tat|long|rang|bat|dung|dan|dat|chuong|giam|giu|choi|goi|cach cham soc) cho\b", text)
                   or re.search(r"\bcho (con|nho|nha|cua|bi|can|an|uong|di|sua|can do|gam|keo|so|hay|thich|khong|o|ngu|moi|chay|meo|lon|trong|te|ia|nhai|pha|lam|gap|choi|co|nen|tro|no|the|thi)\b", text))
    if cat and dog:
        return "all"
    if cat:
        return "cat"
    if dog:
        return "dog"
    return "unspecified"

def pet_scope(question):
    return species(question) != "unspecified" or in_scope(question)

def vet_guard(question):
    if not pet_scope(question):
        return None
    category = classify(question)
    if category:
        return category
    text = clean(question)
    if re.search(r"\b(an|nuot|uong) (?:nham |phai |mat )?(?:socola|so co la|chocolate|thuoc|pin|vat la|do choi|chat doc)\b", text):
        if not re.search(r"\b(co nen|co duoc|duoc khong|nen cho|khong nen|can tranh)\b", text):
            return "urgent"
    if re.search(r"\b(socola|so co la|chocolate|qua nho|nho kho|xylitol|thuoc cua nguoi)\b", text):
        return "food_safety"
    if re.search(r"\b(soc nhiet|bi nghet|bi sac|nuot (?:phai |mat )?(?:vat la|do choi|pin|thuoc)|an nham|an phai chat doc|khong tieu duoc)\b",text):
        return "urgent"
    if re.search(r"\b(bo an|khong an|non mua|non lien tuc|tieu chay|sot cao|dau bung|"
                 r"met moi|bi benh|ra mau|nuot phai|bi thuong|vet thuong|non|ho lien tuc|"
                 r"thuoc chua|dieu tri|lieu dung|khang sinh|bi dau|khong dung khay|"
                 r"uong nuoc dot nhien|uong nhieu bat thuong|sut can|giam can bat thuong)\b", text):
        return "clinical"
    return None

class IntentEngine:
    def __init__(self, data_path=ROOT/"intent_data"/"intents.json",
                 knowledge_path=ROOT/"data"/"knowledge.json",
                 min_confidence=.25, min_similarity=.24, min_margin=.07):
        rows = json.loads(data_path.read_text(encoding="utf-8"))
        self.intents = {row["id"]: row for row in rows}
        if len(self.intents) != len(rows):
            raise ValueError("Duplicate intent IDs")
        self.docs = {}
        for chunk in load_chunks(knowledge_path):
            self.docs.setdefault(chunk.document_id, []).append(chunk)
        texts, labels, seen = [], [], {}
        for row in rows:
            for doc in row["documents"]:
                if doc not in self.docs:
                    raise ValueError(f"Unknown knowledge document: {doc}")
            for phrase in row["phrases"]:
                phrase = clean(phrase)
                if not phrase or phrase in seen:
                    raise ValueError(f"Duplicate or empty training phrase: {phrase}")
                seen[phrase] = row["id"]
                texts.append(phrase)
                labels.append(row["id"])
        self.vectorizer = FeatureUnion([
            ("char",TfidfVectorizer(analyzer="char_wb",ngram_range=(2,5),sublinear_tf=True)),
            ("word",TfidfVectorizer(ngram_range=(1,2),token_pattern=r"(?u)\b\w+\b",sublinear_tf=True))
        ])
        self.matrix = unit_norm(self.vectorizer.fit_transform(texts))
        self.labels = labels
        self.classifier = LogisticRegression(C=35, max_iter=1000, random_state=42)
        with threadpool_limits(limits=2):
            self.classifier.fit(self.matrix, labels)
        self.min_confidence = min_confidence
        self.min_similarity = min_similarity
        self.min_margin = min_margin

    def predict(self, question):
        q = clean(question)
        if re.search(r"\b(viet code|lap trinh|giai toan|sua loi|mongodb|javascript|css|viet bai van|viet bai hat|tao bai hat)\b", q):
            return {"intent":"fallback","confidence":0.0,"similarity":0.0,"margin":0.0}
        vector = unit_norm(self.vectorizer.transform([q]))
        probabilities = self.classifier.predict_proba(vector)[0]
        animal = species(question)
        def compatible(label):
            if label in {"welcome","thanks","fallback"}:
                return True
            if label == "dog_cat_introduction":
                return animal == "all"
            types = {self.docs[d][0].species for d in self.intents[label]["documents"]}
            if animal in {"all", "unspecified"}:
                return "all" in types
            return bool(types & {animal,"all"})
        top = [i for i in probabilities.argsort()[::-1] if compatible(str(self.classifier.classes_[i]))]
        intent = str(self.classifier.classes_[top[0]])
        confidence = float(probabilities[top[0]])
        margin = confidence - float(probabilities[top[1]])
        similarities = (self.matrix @ vector.T).toarray().ravel()
        similarity = max(float(score) for label,score in zip(self.labels,similarities) if label==intent)
        if confidence < self.min_confidence or similarity < self.min_similarity or margin < self.min_margin:
            intent = "fallback"
        # Explicit pet-related cues are required for substantive pet responses.
        # Greetings and thanks are recognized without a pet mention.
        if intent not in {"welcome","thanks","fallback"} and not pet_scope(question):
            intent = "fallback"
        return {"intent":intent,"confidence":round(confidence,4),
                "similarity":round(similarity,4),"margin":round(margin,4)}

    def _render(self, ids, question):
        chunks = []
        animal = species(question)
        for doc_id in ids:
            for chunk in self.docs[doc_id]:
                if chunk.species not in {"all", animal} and animal != "all":
                    continue
                # Without a specific species, use only species-neutral docs if available.
                if animal=="all" and any(self.docs[d][0].species=="all" for d in ids) and chunk.species!="all":
                    continue
                chunks.append(chunk)
        refs = [{"id":f"S{i}","document_id":c.document_id,"chunk_id":c.id,
                 "title":c.title,"publisher":c.publisher,"url":c.url}
                for i,c in enumerate(chunks,1)]
        body = "\n\n".join(f"[S{i}] {c.text}" for i,c in enumerate(chunks,1))
        return body, refs

    def answer(self, question):
        guard = vet_guard(question)
        if guard:
            document = {"urgent":"emergency","food_safety":"food-safety"}.get(guard,"vet-consult")
            body, refs = self._render([document], question)
            if guard == "food_safety":
                return self._result(body+"\n\n"+DISCLAIMER, guard, None, refs, "safety")
            return self._result(URGENT if guard=="urgent" else CLINICAL, guard, None, refs, "safety")
        prediction = self.predict(question)
        intent = prediction["intent"]
        if intent in SMALLTALK:
            return self._result(SMALLTALK[intent], intent, prediction, [], "intent")
        if intent=="fallback":
            return self._result(UNCERTAIN, intent, prediction, [], "fallback")
        body, refs = self._render(self.intents[intent]["documents"], question)
        if not body:
            return self._result(UNCERTAIN, "fallback", prediction, [], "fallback")
        return self._result(body+"\n\n"+DISCLAIMER, intent, prediction, refs, "intent")

    @staticmethod
    def _result(body,intent,prediction,refs,mode):
        return {"answer":body,"sources":[f"{r['publisher']} – {r['title']} ({r['url']})" for r in refs],
                "citations":refs,"mode":mode,"intent":intent,"confidence":prediction["confidence"] if prediction else None,
                "similarity":prediction["similarity"] if prediction else None}
