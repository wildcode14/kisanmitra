"""KisanMitra Member 3 (Abhishek) - Farm/Condition Clustering.

Run from the backend venv so all packages are available:
    cd backend
    venv\\Scripts\\activate
    cd ..\\ml_components
    python member3_clustering.py

Outputs: member3_k_selection.csv, member3_cluster_profiles.csv,
         kmeans_model.pkl, scaler.pkl
Note: label is used ONLY to interpret clusters, never for training.
"""
import sys
from pathlib import Path

import joblib
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))
from main import (  # noqa: E402
    CLUSTER_PROFILES, FEATURES, METRICS, cluster_scaler, kmeans,
)

print("Features (input order):", FEATURES)
print("Method: StandardScaler + K-Means (scaling is compulsory -")
print("K-Means uses distance, so rainfall would dominate pH otherwise).")
print("\nk selection (elbow inertia + silhouette):")
k_table = pd.DataFrame(METRICS["clustering"]["k_selection"])
print(k_table.to_string(index=False))
print(f"\nSelected k = {METRICS['clustering']['k']} "
      f"(best silhouette among k>=4 for usable farm profiles), "
      f"silhouette = {METRICS['clustering']['silhouette']}")

print("\nCluster profiles (averages in original units):")
profiles = pd.DataFrame([
    {"cluster": p["cluster"], "name": p["name"], "count": p["count"],
     **p["averages"],
     "top_crops": ", ".join(c["crop"] for c in p["top_crops"])}
    for p in CLUSTER_PROFILES
])
print(profiles.to_string(index=False))

k_table.to_csv("member3_k_selection.csv", index=False)
profiles.to_csv("member3_cluster_profiles.csv", index=False)
joblib.dump(kmeans, "kmeans_model.pkl")
joblib.dump(cluster_scaler, "scaler.pkl")

sample = pd.DataFrame([[80, 47, 40, 23.7, 82, 6.4, 236]], columns=FEATURES)
cid = int(kmeans.predict(cluster_scaler.transform(sample))[0])
name = next(p["name"] for p in CLUSTER_PROFILES if p["cluster"] == cid)
print(f"\nSample farm -> cluster {cid}: {name}")
print("Saved: member3_k_selection.csv, member3_cluster_profiles.csv,")
print("       kmeans_model.pkl, scaler.pkl")
