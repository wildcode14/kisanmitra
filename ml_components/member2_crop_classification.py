"""KisanMitra Member 2 - Crop-Condition / Crop Classification.

Run from the backend venv so all packages are available:
    cd backend
    venv\\Scripts\\activate
    cd ..\\ml_components
    python member2_crop_classification.py

Outputs: member2_metrics.csv, member2_per_class.csv, crop_classifier.pkl
"""
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import classification_report

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))
from main import (  # noqa: E402
    FEATURES, METRICS, classifier, crop_pred, yc_test,
)

print("Features (input order):", FEATURES)
print("Target: label (22 crop classes)")
print(f"\nAccuracy: {METRICS['classifier']['accuracy']}")
print(f"Macro F1: {METRICS['classifier']['f1_macro']}")
print("\nPer-class precision / recall / F1 (held-out test set):")
report = classification_report(yc_test, crop_pred, output_dict=True,
                               zero_division=0)
per_class = pd.DataFrame(report).T
print(per_class.round(3).to_string())

pd.DataFrame([METRICS["classifier"]]).to_csv("member2_metrics.csv",
                                              index=False)
per_class.to_csv("member2_per_class.csv")
joblib.dump(classifier, "crop_classifier.pkl")

sample = pd.DataFrame([[80, 47, 40, 23.7, 82, 6.4, 236]], columns=FEATURES)
probs = classifier.predict_proba(sample)[0]
top = np.argsort(probs)[::-1][:3]
print("\nTop-3 recommendations:")
classes = classifier.named_steps["model"].classes_
for i in top:
    print(f"  {classes[i]}: {probs[i] * 100:.1f}%")
print("Saved: member2_metrics.csv, member2_per_class.csv, crop_classifier.pkl")
