import io, os, re, sqlite3, uuid
import numpy as np, pandas as pd
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel

DB = os.environ.get("DATABASE_PATH", "datapilot.db"); MAX = 10 * 1024 * 1024
app = FastAPI(title="DataPilot AI")
app.add_middleware(CORSMiddleware, allow_origins=os.environ.get("CORS", "http://localhost:5173").split(","), allow_methods=["*"], allow_headers=["*"])
def con(): return sqlite3.connect(DB)
with con() as c: c.execute("create table if not exists datasets(id text primary key,name text,demo int)")

def load(i, kind="work"):
    try: return pd.read_sql(f'select * from "{kind}_{i}"', con())
    except Exception: raise HTTPException(404, "Dataset not found")
def save(i, df, kind): df.to_sql(f"{kind}_{i}", con(), if_exists="replace", index=False)
def register(name, df, demo=0):
    i = uuid.uuid4().hex[:8]
    save(i, df, "orig"); save(i, df, "work")
    with con() as c: c.execute("insert into datasets values(?,?,?)", (i, name, demo))
    return i
def sample():
    r = np.random.default_rng(7); n = 300
    prods = {"Laptop": 55000, "Phone": 22000, "Tablet": 18000, "Headphones": 3000, "Monitor": 12000}
    p = r.choice(list(prods), n); qty = r.integers(1, 6, n)
    sales = np.array([prods[x] for x in p]) * qty * r.uniform(.9, 1.1, n)
    df = pd.DataFrame({"Order ID": [f"ORD{1000+k}" for k in range(n)],
        "Date": pd.date_range("2025-01-01", periods=n, freq="D").strftime("%Y-%m-%d"),
        "Region": r.choice(["North", "South", "East", "West"], n), "Product": p,
        "Customer": r.choice([f"Customer {k}" for k in range(1, 26)], n), "Quantity": qty,
        "Sales": sales.round(2), "Profit": (sales * r.uniform(.05, .3, n)).round(2)})
    df.loc[r.choice(n, 6, replace=False), "Region"] = None
    return pd.concat([df, df.iloc[:5]], ignore_index=True)  # demo data includes flaws to clean

def find(df, names, numeric=None):
    for c in df.columns:
        if any(n in c.lower() for n in names):
            if numeric is None or pd.api.types.is_numeric_dtype(df[c]) == numeric: return c
def roles(df):
    d = dict(revenue=find(df, ["revenue", "sales", "amount", "total"], True), profit=find(df, ["profit"], True),
             date=find(df, ["date"]), region=find(df, ["region", "state", "city"]), product=find(df, ["product", "item"]),
             customer=find(df, ["customer", "client"]), order=find(df, ["order"]))
    return d
def dates(df, c): return pd.to_datetime(df[c], errors="coerce")
def numlike(s):
    if s.dtype != object: return False
    t = pd.to_numeric(s.dropna().astype(str).str.replace(r"[,₹$\s]", "", regex=True), errors="coerce")
    return len(t) > 0 and t.notna().mean() > .8

def quality(df):
    n, m = len(df), max(len(df.columns), 1)
    dup = int(df.duplicated().sum()); miss = int(df.isna().sum().sum()); empty = [c for c in df if df[c].isna().all()]
    txt = [c for c in df if numlike(df[c])]
    fmt = [c for c in df if df[c].dtype == object and df[c].dropna().astype(str).map(lambda v: v != v.strip()).any()]
    pen = dict(duplicates=40 * dup / max(n, 1), missing=40 * miss / max(n * m, 1), empty_columns=10 * len(empty) / m, numbers_stored_as_text=10 * len(txt) / m)
    score = round(max(0, 100 - sum(pen.values())), 1)
    return dict(rows=n, columns=len(df.columns), duplicates=dup, missing=miss, empty_columns=empty, numeric_as_text=txt, inconsistent_format=fmt,
                score=score, penalties={k: round(v, 2) for k, v in pen.items()},
                formula="score = 100 - 40*(duplicate rows/rows) - 40*(missing cells/all cells) - 10*(empty cols/cols) - 10*(numbers-as-text cols/cols)")

def clean(df, action):
    df = df.copy()
    if action == "remove_duplicates": return df.drop_duplicates()
    if action == "fill_missing":
        for c in df:
            if df[c].isna().any():
                df[c] = df[c].fillna(df[c].median() if pd.api.types.is_numeric_dtype(df[c]) else "Unknown")
        return df
    if action == "standardize_columns":
        df.columns = [re.sub(r"[^0-9a-z]+", "_", c.strip().lower()).strip("_") or f"col_{k}" for k, c in enumerate(df.columns)]; return df
    if action == "convert_types":
        for c in df:
            if df[c].dtype == object:
                df[c] = df[c].map(lambda v: v.strip() if isinstance(v, str) else v)
                if numlike(df[c]): df[c] = pd.to_numeric(df[c].astype(str).str.replace(r"[,₹$\s]", "", regex=True), errors="coerce")
        return df
    raise HTTPException(400, "Unknown action")

def rows(df, k=50): return df.head(k).replace({np.nan: None}).to_dict("records")
def info(i):
    with con() as c: r = c.execute("select name,demo from datasets where id=?", (i,)).fetchone()
    if not r: raise HTTPException(404, "Dataset not found")
    df = load(i)
    return dict(id=i, name=r[0], demo=bool(r[1]), rows=len(df), columns=[dict(name=c, type=str(t)) for c, t in df.dtypes.items()])

@app.get("/api/datasets")
def datasets():
    with con() as c: ids = [r[0] for r in c.execute("select id from datasets")]
    return [info(i) for i in ids]
@app.post("/api/demo")
def demo(): return info(register("Sample Sales Data (DEMO)", sample(), 1))
@app.post("/api/upload")
async def upload(file: UploadFile = File(...)):
    ext = (file.filename or "").lower().rsplit(".", 1)[-1]
    if ext not in ("csv", "xlsx", "xls"): raise HTTPException(400, "Only .csv, .xlsx and .xls files are supported")
    raw = await file.read()
    if len(raw) > MAX: raise HTTPException(413, "File exceeds the 10 MB limit")
    if not raw: raise HTTPException(400, "File is empty")
    try:  # data is only parsed as data, never executed
        df = pd.read_csv(io.BytesIO(raw)) if ext == "csv" else pd.read_excel(io.BytesIO(raw))
    except Exception: raise HTTPException(400, "Could not parse this file; check that it is a valid table")
    if df.empty or len(df.columns) == 0: raise HTTPException(400, "The file has no data rows")
    return info(register(file.filename, df))
@app.get("/api/datasets/{i}")
def get(i: str): return dict(**info(i), preview=rows(load(i)), original_preview=rows(load(i, "orig"), 5))
@app.get("/api/datasets/{i}/quality")
def q(i: str): return quality(load(i))
class Clean(BaseModel): action: str; apply: bool = False
@app.post("/api/datasets/{i}/clean")
def do_clean(i: str, b: Clean):
    before = load(i); after = clean(before, b.action)
    out = dict(before=quality(before), after=quality(after), preview=rows(after, 8), applied=b.apply)
    if b.apply: save(i, after, "work")
    return out
@app.post("/api/datasets/{i}/reset")
def reset(i: str): save(i, load(i, "orig"), "work"); return {"ok": True}
@app.get("/api/datasets/{i}/download")
def download(i: str, fmt: str = "csv"):
    df = load(i)
    if fmt == "xlsx":
        b = io.BytesIO(); df.to_excel(b, index=False); return Response(b.getvalue(), media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", headers={"Content-Disposition": "attachment; filename=cleaned.xlsx"})
    return Response(df.to_csv(index=False), media_type="text/csv", headers={"Content-Disposition": "attachment; filename=cleaned.csv"})

def grp(df, g, v, agg="sum"): return df.groupby(g, dropna=True)[v].agg(agg).reset_index()
def monthly(df, r, v):
    d = df.assign(_m=dates(df, r["date"]).dt.to_period("M").astype(str)); d = d[d._m != "NaT"]
    return grp(d, "_m", v).rename(columns={"_m": "month"})
@app.get("/api/datasets/{i}/overview")
def overview(i: str, start: str = None, end: str = None):
    df = load(i); r = roles(df)
    if r["date"] and (start or end):
        d = dates(df, r["date"])
        if start: df = df[d >= start]
        if end: df = df[d <= end]
    rev, pr = r["revenue"], r["profit"]
    out = dict(roles=r, rows=len(df), kpis=dict(
        revenue=float(df[rev].sum()) if rev else None, profit=float(df[pr].sum()) if pr else None,
        orders=int(df[r["order"]].nunique()) if r["order"] else len(df), sales=int(df[rev].count()) if rev else None), charts={})
    if rev and r["date"]: out["charts"]["revenue_over_time"] = monthly(df, r, rev).to_dict("records")
    if rev and pr and r["date"]: out["charts"]["monthly_performance"] = monthly(df, r, rev).merge(monthly(df, r, pr), on="month", suffixes=("_revenue", "_profit")).to_dict("records")
    if rev and r["region"]: out["charts"]["sales_by_region"] = grp(df, r["region"], rev).to_dict("records")
    if pr and r["product"]: out["charts"]["profit_by_product"] = grp(df, r["product"], pr).to_dict("records")
    if rev and r["product"]: out["charts"]["top_products"] = grp(df, r["product"], rev).nlargest(5, rev).to_dict("records")
    return out

class Chart(BaseModel): x: str; y: str | None = None; agg: str = "sum"
@app.post("/api/datasets/{i}/chart")
def chart(i: str, b: Chart):
    df = load(i)
    if b.x not in df or (b.y and b.y not in df): raise HTTPException(400, "Unknown column")
    if b.agg == "none": return dict(data=rows(df[[b.x, b.y]].dropna(), 500))
    if b.agg not in ("sum", "mean", "count"): raise HTTPException(400, "Bad aggregation")
    if b.agg != "count" and not (b.y and pd.api.types.is_numeric_dtype(df[b.y])): raise HTTPException(400, "Y must be a numeric column")
    g = df.groupby(b.x, dropna=True)[b.y or b.x].agg(b.agg).reset_index(name=b.y or "count")
    return dict(data=g.head(200).to_dict("records"))

class Ask(BaseModel): question: str
@app.post("/api/datasets/{i}/ask")
def ask(i: str, b: Ask):
    df = load(i); r = roles(df); t = b.question.lower(); rev, pr = r["revenue"], r["profit"]
    def no(need): return dict(answer=f"I can't answer that: this dataset has no {need} column. Available columns: {', '.join(df.columns)}.", columns_used=[], calculation="none", chart=None)
    def bar(g, v, n=10, asc=False):
        s = grp(df, g, v).sort_values(v, ascending=asc).head(n); return s
    m = re.search(r"top\s*(\d+)", t); n = int(m.group(1)) if m else 5
    if "customer" in t:
        if not (r["customer"] and rev): return no("customer or revenue")
        s = bar(r["customer"], rev, n); return dict(answer=f"Top {len(s)} customers by {rev}: " + ", ".join(f"{a} ({b:,.0f})" for a, b in zip(s.iloc[:, 0], s.iloc[:, 1])) + ".", columns_used=[r["customer"], rev], calculation=f"sum of {rev} per {r['customer']}, top {n}", chart=dict(type="bar", x=r["customer"], y=rev, data=s.to_dict("records")))
    if any(w in t for w in ["poor", "worst", "lowest", "underperform"]):
        if not (r["product"] and rev): return no("product or revenue")
        s = bar(r["product"], rev, 3, True); return dict(answer="Lowest-performing products by revenue: " + ", ".join(f"{a} ({b:,.0f})" for a, b in zip(s.iloc[:, 0], s.iloc[:, 1])) + ".", columns_used=[r["product"], rev], calculation=f"sum of {rev} per {r['product']}, 3 lowest", chart=dict(type="bar", x=r["product"], y=rev, data=s.to_dict("records")))
    if "profit" in t and ("product" in t or "highest" in t or "most" in t):
        if not (r["product"] and pr): return no("product or profit")
        s = bar(r["product"], pr, 5); return dict(answer=f"{s.iloc[0,0]} generated the highest profit: {s.iloc[0,1]:,.0f}.", columns_used=[r["product"], pr], calculation=f"sum of {pr} per {r['product']}", chart=dict(type="bar", x=r["product"], y=pr, data=s.to_dict("records")))
    if "region" in t:
        if not (r["region"] and rev): return no("region or revenue")
        s = bar(r["region"], rev, 10); return dict(answer=f"{s.iloc[0,0]} has the highest {rev}: {s.iloc[0,1]:,.0f}.", columns_used=[r["region"], rev], calculation=f"sum of {rev} per {r['region']}", chart=dict(type="bar", x=r["region"], y=rev, data=s.to_dict("records")))
    if any(w in t for w in ["trend", "monthly", "over time"]):
        if not (r["date"] and rev): return no("date or revenue")
        s = monthly(df, r, rev); return dict(answer=f"Monthly {rev}: highest in {s.loc[s[rev].idxmax(),'month']} ({s[rev].max():,.0f}), lowest in {s.loc[s[rev].idxmin(),'month']} ({s[rev].min():,.0f}).", columns_used=[r["date"], rev], calculation=f"sum of {rev} per calendar month", chart=dict(type="line", x="month", y=rev, data=s.to_dict("records")))
    if any(w in t for w in ["revenue", "sales", "total"]):
        if not rev: return no("revenue or sales")
        return dict(answer=f"Total {rev} is {df[rev].sum():,.2f} across {df[rev].count()} records.", columns_used=[rev], calculation=f"sum of {rev}", chart=None)
    return dict(answer="I can answer questions about total revenue, profit by product, sales by region, monthly trends, poor performers and top customers. I won't guess beyond what the data contains.", columns_used=[], calculation="none", chart=None)
