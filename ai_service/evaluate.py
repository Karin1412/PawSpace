"""Small retrieval regression set; NOT an independent clinical/academic benchmark."""
import argparse
import json
import time
from dataclasses import replace
from pathlib import Path
from rag.config import Settings, ROOT
from rag.knowledge import load_chunks
from rag.retrieval import Retriever

def run(retriever, cases, mode):
    rows = []
    for item in cases:
        start = time.perf_counter()
        hits = retriever.search(item["question"], mode=mode, top_k=3)
        elapsed = (time.perf_counter() - start) * 1000
        retrieved = [h.chunk.document_id for h in hits]
        expected = set(item["expected"])
        recall = len(expected.intersection(retrieved)) / len(expected)
        rank = next((i for i, ident in enumerate(retrieved, 1) if ident in expected), None)
        rows.append({"question": item["question"], "expected": item["expected"],
                     "retrieved": retrieved, "recall_at_3": recall,
                     "reciprocal_rank": 1 / rank if rank else 0, "milliseconds": round(elapsed, 2)})
    n = len(rows)
    return {"mode": mode, "questions": n,
            "recall_at_3": round(sum(r["recall_at_3"] for r in rows) / n, 4),
            "mrr_at_3": round(sum(r["reciprocal_rank"] for r in rows) / n, 4),
            "hit_at_1": round(sum(r["reciprocal_rank"] == 1 for r in rows) / n, 4),
            "mean_ms": round(sum(r["milliseconds"] for r in rows) / n, 2), "details": rows}

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["tfidf", "semantic", "hybrid", "all"], default="tfidf")
    args = parser.parse_args()
    settings = replace(Settings.from_env(), retriever="hybrid" if args.mode == "all" else args.mode)
    engine = Retriever(load_chunks(settings.data_path), settings)
    cases = json.loads((ROOT / "data/evaluation.json").read_text(encoding="utf-8"))
    results = [run(engine, cases, mode) for mode in (["tfidf","semantic","hybrid"] if args.mode == "all" else [args.mode])]
    (ROOT / "evaluation_results.json").write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    for item in results:
        print(json.dumps({k: v for k, v in item.items() if k != "details"}, ensure_ascii=False))
