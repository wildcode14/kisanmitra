"""
KisanMitra - Topic 11 ML Hackathon
Member 1: Crop yield regression
Member 2: Crop-condition / crop recommendation classification
Member 3: Farm-condition clustering (K-Means)
Member 4: Integrated advisory application (this API + React frontend)

Data note: The prototype generates a deterministic agricultural dataset from
documented crop growing-condition profiles (N, P, K, temperature, humidity,
pH, rainfall). Yield is a simulated production indicator for demonstration,
because the crop-recommendation dataset does not contain a yield column.
Replace generate_dataset() with the organiser CSV when supplied; feature order
must stay FEATURES.
"""
from fastapi import FastAPI, UploadFile, File
from PIL import Image
import io, base64
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor, GradientBoostingRegressor
from sklearn.metrics import accuracy_score, f1_score, mean_absolute_error, mean_squared_error, r2_score, silhouette_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

FEATURES = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"]

# crop: N,P,K,temp,humidity,ph,rainfall, base_yield_quintal_per_acre
CROP_PROFILES = {
    "rice": (80,47,40,23.7,82,6.4,236,22), "maize": (78,48,20,22.4,65,6.2,85,18),
    "chickpea": (40,68,80,18.9,17,7.3,80,8), "kidneybeans": (21,68,20,20.1,22,5.7,106,7),
    "pigeonpeas": (21,68,20,27.7,48,5.8,149,7), "mothbeans": (21,48,20,28.2,53,6.8,51,5),
    "mungbean": (21,47,20,28.5,86,6.7,48,6), "blackgram": (40,68,19,30,65,7.1,158,7),
    "lentil": (19,68,19,24.5,65,6.9,46,7), "pomegranate": (19,19,40,22,90,6.4,108,35),
    "banana": (100,82,50,27.4,80,6.0,105,120), "mango": (20,27,30,31.2,50,5.8,95,40),
    "grapes": (23,133,200,23.9,82,6.0,70,60), "watermelon": (99,17,50,25.6,85,6.5,51,80),
    "muskmelon": (100,17,50,28.7,92,6.4,25,55), "apple": (21,134,200,22.6,92,5.9,113,45),
    "orange": (20,17,10,22.8,92,7.0,110,50), "papaya": (50,59,50,33.7,92,6.7,143,90),
    "coconut": (22,17,31,27.4,95,6.0,176,55), "cotton": (118,46,20,24,80,6.9,80,9),
    "jute": (78,47,40,25,80,6.7,175,12), "coffee": (101,29,30,25.5,59,6.8,158,10),
}

def generate_dataset(n_per_crop=140, seed=42):
    rng = np.random.default_rng(seed)
    rows = []
    spreads = np.array([12,12,12,2.2,8,0.35,28], dtype=float)
    for crop, vals in CROP_PROFILES.items():
        centre = np.array(vals[:7], dtype=float)
        base_yield = vals[7]
        for _ in range(n_per_crop):
            x = rng.normal(centre, spreads)
            x = np.array([
                np.clip(x[0],0,160), np.clip(x[1],0,160), np.clip(x[2],0,230),
                np.clip(x[3],8,45), np.clip(x[4],5,100), np.clip(x[5],3.5,9.5),
                np.clip(x[6],10,320)])
            # Simulated yield: best near crop's ideal conditions.
            distance = np.sqrt(np.mean(((x-centre)/spreads)**2))
            nutrient_bonus = min(x[0],120)/120*0.08 + min(x[1],100)/100*0.04
            yield_q = max(1.0, base_yield*(1.08-0.16*distance+nutrient_bonus) + rng.normal(0, base_yield*0.05))
            rows.append({**dict(zip(FEATURES,x)), "label":crop, "yield_quintal_acre":round(float(yield_q),2)})
    return pd.DataFrame(rows).sample(frac=1, random_state=seed).reset_index(drop=True)

DF = generate_dataset()
X = DF[FEATURES]
y_crop = DF["label"]
y_yield = DF["yield_quintal_acre"]

X_train, X_test, yc_train, yc_test, yy_train, yy_test = train_test_split(
    X, y_crop, y_yield, test_size=0.2, random_state=42, stratify=y_crop)

# Member 2 classifier
classifier = Pipeline([("scaler", StandardScaler()),
                       ("model", RandomForestClassifier(n_estimators=260, random_state=42, n_jobs=-1))])
classifier.fit(X_train, yc_train)
crop_pred = classifier.predict(X_test)

# Member 1 regressor comparison
regressors = {
    "Random Forest": RandomForestRegressor(n_estimators=260, random_state=42, n_jobs=-1),
    "Gradient Boosting": GradientBoostingRegressor(random_state=42),
}
reg_results = {}
trained_regs = {}
for name, model in regressors.items():
    pipe = Pipeline([("scaler", StandardScaler()), ("model", model)])
    pipe.fit(X_train, yy_train)
    pred = pipe.predict(X_test)
    trained_regs[name] = pipe
    reg_results[name] = {
        "mae": round(float(mean_absolute_error(yy_test,pred)),3),
        "rmse": round(float(np.sqrt(mean_squared_error(yy_test,pred))),3),
        "r2": round(float(r2_score(yy_test,pred)),3),
    }
best_reg_name = max(reg_results, key=lambda k: reg_results[k]["r2"])
regressor = trained_regs[best_reg_name]

# Member 3 clustering
cluster_scaler = StandardScaler()
X_scaled = cluster_scaler.fit_transform(X)
k_results = []
for k in range(2,9):
    km = KMeans(n_clusters=k, random_state=42, n_init=10)
    labels = km.fit_predict(X_scaled)
    k_results.append({"k":k,"inertia":round(float(km.inertia_),1),
                      "silhouette":round(float(silhouette_score(X_scaled,labels)),3)})
# Practical farm profiles need granularity; choose best silhouette among k>=4
# while still reporting full k=2..8 elbow/silhouette table for transparency.
best_k = max([r for r in k_results if r["k"]>=4], key=lambda r:r["silhouette"])["k"]
kmeans = KMeans(n_clusters=best_k, random_state=42, n_init=10)
DF["cluster"] = kmeans.fit_predict(X_scaled)
cluster_silhouette = float(silhouette_score(X_scaled, DF["cluster"]))

def profile_name(row):
    tags=[]
    if row.rainfall >= 150: tags.append("High Rainfall")
    elif row.rainfall <= 70: tags.append("Dry / Low Rainfall")
    else: tags.append("Moderate Rainfall")
    if row.humidity >= 80: tags.append("Humid")
    elif row.humidity <= 40: tags.append("Low Humidity")
    if row.N >= 75: tags.append("Nitrogen Rich")
    if row.K >= 70: tags.append("Potassium Rich")
    if row.ph < 6.2: tags.append("Acidic Soil")
    elif row.ph > 7.1: tags.append("Alkaline Soil")
    else: tags.append("Balanced pH")
    return " · ".join(tags[:3])

CLUSTER_PROFILES=[]
for cid, group in DF.groupby("cluster"):
    means = group[FEATURES].mean()
    top_crops = group["label"].value_counts(normalize=True).head(4)
    CLUSTER_PROFILES.append({
        "cluster": int(cid), "name": profile_name(means), "count": int(len(group)),
        "averages": {f: round(float(means[f]),2) for f in FEATURES},
        "top_crops": [{"crop":c,"share":round(float(s*100),1)} for c,s in top_crops.items()],
        "avg_yield": round(float(group["yield_quintal_acre"].mean()),2),
    })

METRICS = {
    "dataset_rows": int(len(DF)), "crops": int(DF.label.nunique()),
    "classifier": {"model":"Random Forest","accuracy":round(float(accuracy_score(yc_test,crop_pred)),3),
                   "f1_macro":round(float(f1_score(yc_test,crop_pred,average="macro")),3)},
    "regressor": {"model":best_reg_name, **reg_results[best_reg_name], "comparison":reg_results},
    "clustering": {"model":"K-Means","k":int(best_k),"silhouette":round(cluster_silhouette,3),"k_selection":k_results},
}

app = FastAPI(title="KisanMitra ML API")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

class FarmInput(BaseModel):
    N: float = Field(ge=0, le=200); P: float = Field(ge=0, le=200); K: float = Field(ge=0, le=260)
    temperature: float = Field(ge=0, le=50); humidity: float = Field(ge=0, le=100)
    ph: float = Field(ge=3, le=10); rainfall: float = Field(ge=0, le=400)
    crop: str = "rice"; area_acres: float = Field(default=1, gt=0, le=1000)

@app.get("/")
def root(): return {"status":"ok","project":"KisanMitra","topic":11}

@app.get("/api/metrics")
def metrics(): return METRICS

@app.get("/api/clusters")
def clusters(): return {"profiles":CLUSTER_PROFILES}

@app.get("/api/crops")
def crops(): return {"crops":sorted(CROP_PROFILES.keys())}

@app.post("/api/predict")
def predict(data: FarmInput):
    x = pd.DataFrame([[data.N,data.P,data.K,data.temperature,data.humidity,data.ph,data.rainfall]], columns=FEATURES)
    probs = classifier.predict_proba(x)[0]
    classes = classifier.classes_
    top_idx = np.argsort(probs)[::-1][:3]
    recommendations=[{"crop":str(classes[i]),"confidence":round(float(probs[i]*100),1)} for i in top_idx]
    yield_per_acre = float(regressor.predict(x)[0])
    cluster_id = int(kmeans.predict(cluster_scaler.transform(x))[0])
    profile = next(p for p in CLUSTER_PROFILES if p["cluster"]==cluster_id)
    # Suitability of selected crop vs its ideal profile
    ideal = np.array(CROP_PROFILES.get(data.crop, CROP_PROFILES["rice"])[:7],dtype=float)
    spreads = np.array([12,12,12,2.2,8,0.35,28],dtype=float)
    dist = float(np.sqrt(np.mean(((x.values[0]-ideal)/spreads)**2)))
    suitability = int(max(5,min(99,round(100-22*dist))))
    advice=[]
    if data.ph < 5.5: advice.append("Soil is acidic — consider lime only after soil-test confirmation.")
    elif data.ph > 7.8: advice.append("Soil is alkaline — organic matter and gypsum may need expert review.")
    else: advice.append("pH is in a workable range for many crops.")
    if data.N < 40: advice.append("Nitrogen looks low — legumes, compost or measured fertiliser can help.")
    if data.rainfall < 60: advice.append("Rainfall is low — plan irrigation / mulching and drought-tolerant options.")
    elif data.rainfall > 200: advice.append("Rainfall is high — ensure drainage to avoid waterlogging.")
    if data.humidity > 85: advice.append("High humidity increases fungal disease risk — monitor leaves closely.")
    return {
        "recommended_crops":recommendations,
        "selected_crop":data.crop, "suitability_score":suitability,
        "yield_quintal_per_acre":round(yield_per_acre,2),
        "total_yield_quintal":round(yield_per_acre*data.area_acres,2),
        "area_acres":data.area_acres,
        "cluster":profile, "advice":advice,
        "disclaimer":"Prototype advisory only. Yield is a simulated indicator; confirm with local soil testing and agriculture experts."
    }


# ---------- High-tech feature 1: Leaf picture disease screening ----------
@app.post("/api/disease-analyze")
async def disease_analyze(file: UploadFile = File(...)):
    """Prototype leaf-image screening using colour segmentation.
    This is image analysis, not a clinically/agriculturally validated diagnosis.
    It estimates green/yellow/brown/orange pixel shares inside the leaf region.
    """
    raw = await file.read()
    try:
        img = Image.open(io.BytesIO(raw)).convert("RGB")
    except Exception:
        return {"error":"Invalid image file"}
    img.thumbnail((640,640))
    arr = np.asarray(img).astype(int)
    r,g,b = arr[:,:,0], arr[:,:,1], arr[:,:,2]
    # Leaf-ish pixels: not near-white background and saturation/colour present
    leaf = ~((r>225)&(g>225)&(b>225)) & ((np.max(arr,axis=2)-np.min(arr,axis=2))>18)
    if leaf.sum() < 500:
        leaf = np.ones(r.shape,dtype=bool)
    total = int(leaf.sum())
    green = leaf & (g>r+25) & (g>b+8) & (g>55)
    yellow = leaf & (r>130) & (g>120) & (b<120) & (np.abs(r-g)<75)
    brown = leaf & (r>65) & (r<185) & (g>35) & (g<125) & (b<95) & (r>g+18)
    orange = leaf & (r>150) & (g>70) & (g<165) & (b<90) & (r>g+45)
    dark_spot = leaf & (r<95) & (g<110) & (b<85) & ~green
    shares = {k:round(float(v.sum()/total*100),1) for k,v in
              {"green":green,"yellow":yellow,"brown":brown,"orange_rust":orange,"dark_spots":dark_spot}.items()}
    lesion = min(100.0, shares["brown"]+shares["dark_spots"]+shares["orange_rust"]*0.8)
    health = int(max(5,min(99,round(55 + shares["green"]*0.45 - lesion*1.1 - shares["yellow"]*0.3))))
    if shares["orange_rust"] >= 8:
        condition="Rust-like orange pustules"; confidence=72
        action="Isolate sample leaves, avoid overhead watering, consult agriculture officer for fungicide advice."
    elif lesion >= 18:
        condition="Leaf spot / blight-like lesions"; confidence=74
        action="Remove heavily infected leaves, improve spacing/airflow, get expert confirmation before spraying."
    elif shares["yellow"] >= 28:
        condition="Yellowing — nutrient / water stress pattern"; confidence=68
        action="Check nitrogen, drainage and irrigation. Confirm with soil test before fertiliser."
    elif health >= 78:
        condition="Healthy-looking leaf"; confidence=80
        action="Continue monitoring. Capture same leaf after 3 days to compare change."
    else:
        condition="Mild stress pattern"; confidence=61
        action="Monitor closely, capture clearer close-up in daylight and compare after 48 hours."
    severity = "High" if lesion>=25 or health<45 else "Moderate" if lesion>=10 or health<70 else "Low"
    return {"condition":condition,"confidence":confidence,"health_score":health,
            "severity":severity,"lesion_percent":round(float(lesion),1),
            "colour_shares":shares,"recommended_action":action,
            "disclaimer":"Image screening prototype only — not a confirmed disease diagnosis. Expert/lab confirmation required."}

# ---------- High-tech feature 2: Climate Digital Twin simulator ----------
class SimulateInput(FarmInput):
    scenario: str = "heatwave"

@app.post("/api/simulate")
def simulate(data: SimulateInput):
    scenarios={
      "heatwave":{"temperature":5,"humidity":-12,"rainfall":-35,"label":"Heatwave +5°C"},
      "drought":{"temperature":3,"humidity":-18,"rainfall":-70,"label":"Drought / low rainfall"},
      "flood":{"temperature":-1,"humidity":18,"rainfall":130,"label":"Heavy rain / flood risk"},
      "future2035":{"temperature":2.5,"humidity":-6,"rainfall":-20,"label":"2035 climate shift"},
    }
    delta=scenarios.get(data.scenario,scenarios["heatwave"])
    base=predict(data)
    changed=data.model_copy(update={
        "temperature":min(50,max(0,data.temperature+delta["temperature"])),
        "humidity":min(100,max(0,data.humidity+delta["humidity"])),
        "rainfall":min(400,max(0,data.rainfall+delta["rainfall"])),
    })
    future=predict(changed)
    return {"scenario":delta["label"],"changed_inputs":{"temperature":changed.temperature,"humidity":changed.humidity,"rainfall":changed.rainfall},
            "base":base,"future":future,
            "yield_change_percent":round((future["yield_quintal_per_acre"]-base["yield_quintal_per_acre"])/max(base["yield_quintal_per_acre"],0.1)*100,1),
            "suitability_change":future["suitability_score"]-base["suitability_score"]}

# ---------- High-tech feature 3: Farm Risk Radar + 7-day action plan ----------
@app.post("/api/risk-radar")
def risk_radar(data: FarmInput):
    result=predict(data)
    drought=int(max(0,min(100,90-data.rainfall*0.55+(data.temperature-28)*4)))
    waterlog=int(max(0,min(100,(data.rainfall-150)*0.55+(data.humidity-75)*1.2)))
    disease=int(max(0,min(100,(data.humidity-55)*1.7+(data.temperature-24)*2)))
    nutrient=int(max(0,min(100,100-(min(data.N,100)+min(data.P,80)+min(data.K,80))/2.6*1.5)))
    heat=int(max(0,min(100,(data.temperature-26)*11)))
    risks={"Drought":drought,"Waterlogging":waterlog,"Disease pressure":disease,"Nutrient imbalance":nutrient,"Heat stress":heat}
    top=max(risks,key=risks.get)
    plan=[
      f"Day 1: Inspect field for {top.lower()} signs and photograph affected leaves.",
      "Day 2: Check soil moisture at 10 cm depth in 3 spots; adjust irrigation.",
      "Day 3: Capture leaf close-ups again and compare disease screening score.",
      "Day 4: Remove weeds/infected leaves and improve airflow/drainage.",
      "Day 5: Soil-test based nutrient correction only; avoid blind fertiliser.",
      "Day 6: Review weather forecast and prepare irrigation/drainage.",
      "Day 7: Re-run KisanMitra advisory and compare yield/risk change.",
    ]
    return {"risks":risks,"top_risk":top,"overall_risk":int(round(np.mean(list(risks.values())))),
            "action_plan_7_day":plan,"base_result":result}
