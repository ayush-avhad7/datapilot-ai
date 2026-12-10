# DataPilot AI (MVP) — Turn Your Data Into Decisions.

React + Vite + Tailwind frontend, FastAPI + Pandas + OpenPyXL backend, SQLite storage.

## Run locally
```
cd backend && pip install -r requirements.txt && uvicorn main:app --port 8000
cd frontend && cp .env.example .env && npm install && npm run dev   # http://localhost:5173
```
Open the site, click **Explore Demo** (loads clearly labelled DEMO data) or upload `sample_sales.csv`.

## Working now
Landing page; local demo login (no real accounts); .csv/.xlsx/.xls upload with validation (type, 10 MB, empty/invalid files), progress bar, preview, column types;
data-quality report with transparent score; cleaning (remove duplicates, fill missing, standardize names, convert types) with preview before apply, original always kept, restore button;
CSV/Excel download; overview KPIs and charts computed from the dataset with date filters; AI Data Analyst answering only from dataset values and showing columns + calculation;
dashboard builder (bar, line, area, pie, donut, scatter, KPI; axes, rename, remove, save to browser).

## Not built yet (honest list)
Real authentication (signup, passwords, forgot password, profile), report generator and PDF export, Settings pages, LLM-backed analyst (demo mode is rule-based; API key must stay server-side),
dashboards saved server-side, pricing/FAQ/use-case sections on the landing page, MySQL support, automated tests.

## Deploy
Backend: any Python host (`uvicorn main:app --host 0.0.0.0`), set `CORS` to your frontend URL and `DATABASE_PATH` to a persistent disk.
Frontend: `npm run build`, host `dist/` on Vercel/Netlify with `VITE_API` set to the backend URL. Before real customers: add auth, per-user data isolation, HTTPS.
