"""KisanMitra Member 1 - Crop Yield Prediction (regression).

Run from the backend venv so all packages are available:
    cd backend
    venv\\Scripts\\activate
    cd ..\\ml_components
    python member1_yield_regression.py

Outputs: member1_metrics.csv, yield_model.pkl
Honest note: yield is a simulated production indicator (the crop
recommendation data has no yield column). Say this openly to judges.
"""
import sys
from pathlib import Path

import joblib
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))
from main import FEATURES, METRICS, regressor  # noqa: E402

print("Features (input order):", FEATURES)
print("Target: yield_quintal_acre (simulated indicator)")
print("\nModel comparison (20% held-out test set):")
rows = []
for name, m in METRICS["regressor"]["comparison"].items():
    print(f"  {name}: MAE={m['mae']}  RMSE={m['rmse']}  R2={m['r2']}")
    rows.append({"model": name, **m})
print("Best model:", METRICS["regressor"]["model"],
      "- lowest error / highest R2 on unseen test data.")

pd.DataFrame(rows).to_csv("member1_metrics.csv", index=False)
joblib.dump(regressor, "yield_model.pkl")

sample = pd.DataFrame([[80, 47, 40, 23.7, 82, 6.4, 236]], columns=FEATURES)
print("\nSample prediction (quintal/acre):",
      round(float(regressor.predict(sample)[0]), 2))
print("Saved: member1_metrics.csv, yield_model.pkl")
