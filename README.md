# KisanMitra — Agricultural Intelligence Platform

Crop advisory, yield forecast, leaf disease screening, climate simulation and farm risk planning.

## Run backend
Open extracted `kisanmitra` folder in VS Code. Terminal 1:
```
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
Wait for Application startup complete. Keep open.

## Run frontend
Terminal 2 (+ button):
```
cd frontend
npm install
npm run dev
```
Open http://localhost:5173

## ML components
- Yield forecast: Random Forest vs Gradient Boosting regression, MAE/RMSE/R2.
- Crop match: Random Forest classifier, accuracy/F1, top-3 recommendations.
- Farm profiles: StandardScaler + K-Means, k selected by silhouette, cluster profiles.
- Dashboard: React application integrating all APIs.

## Honest data note
Prototype data is generated from crop growing-condition profiles. Yield is a simulated indicator because crop-recommendation data has no yield column. Replace with organiser dataset for final judging if supplied. Advisory only; confirm with soil testing and agriculture experts.

## New high-tech features
- Leaf Doctor: camera capture/upload leaf picture, colour-segmentation disease screening, health score, lesion %, severity, action, voice advice.
- Climate Digital Twin: simulate heatwave, drought, flood and 2035 climate shift on same farm.
- Farm Risk Radar: drought/waterlogging/disease/nutrient/heat risk + 7-day action plan.

## Languages
Farmer-first language switcher in priority order: Kannada, Hindi, English. Voice advice follows selected language where browser voice is available.

## Team collaboration
Repository owner adds teammates in GitHub: Settings -> Collaborators -> Add people -> enter GitHub username/email.
Teammates clone:
```
git clone https://github.com/wildcode14/kisanmitra.git
cd kisanmitra
```
Create branch for work:
```
git checkout -b feature/member-work
git add .
git commit -m "Describe change"
git push -u origin feature/member-work
```
Then open Pull Request on GitHub.
