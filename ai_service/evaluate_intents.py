"""Development evaluation, not an independent evaluation corpus."""
import json
import time
import csv
from collections import Counter
from pathlib import Path
from sklearn.metrics import accuracy_score, f1_score, confusion_matrix, precision_score, recall_score, classification_report
from intent_engine import IntentEngine, clean

ROOT=Path(__file__).resolve().parent
if __name__=="__main__":
    engine=IntentEngine()
    cases=json.loads((ROOT/"intent_data/evaluation.json").read_text(encoding="utf-8"))
    training={clean(p) for row in engine.intents.values() for p in row["phrases"]}
    assert not any(clean(c["question"]) in training for c in cases),"Evaluation overlaps training"
    rows=[]
    for case in cases:
        start=time.perf_counter()
        p=engine.predict(case["question"])
        rows.append({**case,**p,"response_intent":engine.answer(case["question"])["intent"],"ms":round((time.perf_counter()-start)*1000,2)})
    labels=sorted(engine.intents)
    expected=[row["expected"] for row in rows]
    predicted=[row["intent"] for row in rows]
    nonfallback=[row for row in rows if row["intent"]!="fallback"]
    results={
        "questions":len(rows),"training_phrases":len(engine.labels),"intents":len(labels),
        "accuracy":round(accuracy_score(expected,predicted),4),
        "macro_f1":round(f1_score(expected,predicted,average="macro",zero_division=0),4),
        "macro_precision":round(precision_score(expected,predicted,average="macro",zero_division=0),4),
        "macro_recall":round(recall_score(expected,predicted,average="macro",zero_division=0),4),
        "response_accuracy":round(accuracy_score(expected,[r["response_intent"] for r in rows]),4),
        "legacy_54_accuracy":round(accuracy_score(expected[:54],predicted[:54]),4),
        "classification_report":classification_report(expected,predicted,labels=labels,output_dict=True,zero_division=0),
        "fallback_count":predicted.count("fallback"),
        "incorrect_nonfallback":sum(row["expected"]!=row["intent"] for row in nonfallback),
        "mean_ms":round(sum(row["ms"] for row in rows)/len(rows),2),
        "labels":labels,"confusion_matrix":confusion_matrix(expected,predicted,labels=labels).tolist(),
        "details":rows,
    }
    (ROOT/"intent_eval_results.json").write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding="utf-8")
    with (ROOT/"intent_confusion_matrix.csv").open("w",encoding="utf-8-sig",newline="") as f:
        writer=csv.writer(f);writer.writerow(["expected / predicted",*labels])
        writer.writerows([label,*values] for label,values in zip(labels,results["confusion_matrix"]))
    print(json.dumps({k:v for k,v in results.items() if k not in ("labels","confusion_matrix","details","classification_report")},ensure_ascii=False,indent=2))
