import {useState,useEffect,useRef,useCallback} from 'react'
import {BarChart,Bar,LineChart,Line,PieChart,Pie,AreaChart,Area,ScatterChart,Scatter,XAxis,YAxis,Tooltip,ResponsiveContainer,CartesianGrid,Cell} from 'recharts'
import {BarChart3,Database,Sparkles,Wand2,Upload,LayoutDashboard,LogOut,Send,Trash2} from 'lucide-react'
const API=import.meta.env.VITE_API||'http://localhost:8000'
const j=async(p,o)=>{const r=await fetch(API+p,o);const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.detail||'Request failed');return d}
const post=(p,b)=>j(p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)})
const fmt=n=>n==null?'n/a':Number(n).toLocaleString('en-IN',{maximumFractionDigits:0})
const COL=['#2563eb','#0ea5e9','#6366f1','#14b8a6','#f59e0b','#64748b']
function Chart({type,data,x,y,h=260}){
  if(!data?.length)return <p className="text-sm text-slate-400 py-10 text-center">No data for this chart.</p>
  const ax=<><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0"/><XAxis dataKey={x} tick={{fontSize:11}}/><YAxis tick={{fontSize:11}} width={60}/><Tooltip/></>
  let c
  if(type==='line')c=<LineChart data={data}>{ax}<Line dataKey={y} stroke="#2563eb" strokeWidth={2} dot={false}/></LineChart>
  else if(type==='area')c=<AreaChart data={data}>{ax}<Area dataKey={y} stroke="#2563eb" fill="#bfdbfe"/></AreaChart>
  else if(type==='scatter')c=<ScatterChart>{ax}<Scatter data={data} dataKey={y} fill="#2563eb"/></ScatterChart>
  else if(type==='pie'||type==='donut')c=<PieChart><Tooltip/><Pie data={data} dataKey={y} nameKey={x} innerRadius={type==='donut'?55:0} outerRadius={95}>{data.map((_,i)=><Cell key={i} fill={COL[i%6]}/>)}</Pie></PieChart>
  else c=<BarChart data={data}>{ax}<Bar dataKey={y} fill="#2563eb" radius={[6,6,0,0]}/></BarChart>
  return <ResponsiveContainer width="100%" height={h}>{c}</ResponsiveContainer>
}
const Table=({rows})=>!rows?.length?<p className="text-sm text-slate-400">No rows.</p>:<div className="overflow-auto max-h-80 border rounded-xl"><table className="text-xs w-full"><thead className="bg-slate-50 sticky top-0"><tr>{Object.keys(rows[0]).map(k=><th key={k} className="text-left p-2 whitespace-nowrap">{k}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i} className="border-t">{Object.values(r).map((v,k)=><td key={k} className="p-2 whitespace-nowrap">{v==null?<span className="text-red-400">null</span>:String(v)}</td>)}</tr>)}</tbody></table></div>
const Err=({e})=>e?<p className="text-sm text-red-600 bg-red-50 rounded-lg p-2 my-2">{e}</p>:null

function Landing({go}){return <div>
  <nav className="flex justify-between items-center max-w-6xl mx-auto p-5"><b className="text-xl flex gap-2"><BarChart3 className="text-brand"/>DataPilot AI</b><button className="pri" onClick={()=>go('login')}>Log in</button></nav>
  <section className="max-w-4xl mx-auto text-center py-20 px-5"><p className="text-brand font-medium mb-3">Turn Your Data Into Decisions.</p>
    <h1 className="text-5xl font-bold leading-tight">Your Business Data. One Intelligent Dashboard.</h1>
    <p className="mt-5 text-slate-600 text-lg">Upload Excel or CSV files, clean them automatically, ask questions in plain English and get answers calculated from your real numbers.</p>
    <div className="mt-8 flex gap-3 justify-center"><button className="pri" onClick={()=>go('login')}>Get Started</button><button className="sec" onClick={()=>go('demo')}>Explore Demo</button></div></section>
  <section className="max-w-6xl mx-auto grid md:grid-cols-3 gap-4 px-5 pb-20">{[['Upload & clean','Parse .xlsx/.xls/.csv, get a transparent data-quality score, preview fixes before applying.'],['Ask your data','Answers are computed from your columns and show the calculation used. No guessing.'],['Build dashboards','Pick chart types and columns; KPIs and charts come from your dataset.']].map(([t,d])=><div key={t} className="card"><h3 className="font-semibold mb-1">{t}</h3><p className="text-sm text-slate-600">{d}</p></div>)}</section></div>}

function Login({done}){const[e,setE]=useState('');return <div className="min-h-screen grid place-items-center"><div className="card w-96"><h2 className="text-xl font-bold mb-1">Welcome to DataPilot AI</h2>
  <p className="text-xs bg-amber-50 text-amber-700 rounded-lg p-2 mb-3">Local demo login: no real accounts or passwords yet. Any email works.</p>
  <input className="border rounded-xl p-2 w-full mb-3" placeholder="you@company.com" value={e} onChange={x=>setE(x.target.value)}/>
  <button className="pri w-full" onClick={()=>{localStorage.setItem('dp_user',e||'demo@datapilot.ai');done()}}>Continue</button></div></div>}

function Overview({ds}){const[o,setO]=useState();const[s,setS]=useState('');const[en,setEn]=useState('');const[err,setErr]=useState()
  useEffect(()=>{if(!ds)return;setErr();j(`/api/datasets/${ds.id}/overview?start=${s}&end=${en}`).then(setO).catch(x=>setErr(x.message))},[ds,s,en])
  if(!ds)return <Empty/>;if(!o)return <p>{err||'Loading…'}</p>
  const k=o.kpis,C=o.charts,r=o.roles
  return <div className="space-y-4"><div className="flex gap-2 items-center flex-wrap"><input type="date" className="border rounded-xl p-2 text-sm" value={s} onChange={e=>setS(e.target.value)}/><input type="date" className="border rounded-xl p-2 text-sm" value={en} onChange={e=>setEn(e.target.value)}/>{ds.demo&&<span className="text-xs bg-amber-100 text-amber-800 px-2 py-1 rounded-full">DEMO DATA</span>}</div>
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{[['Total Revenue',k.revenue],['Total Sales (records)',k.sales],['Total Orders',k.orders],['Total Profit',k.profit]].map(([t,v])=><div key={t} className="card"><p className="text-xs text-slate-500">{t}</p><p className="text-2xl font-bold">{fmt(v)}</p></div>)}</div>
  <div className="grid lg:grid-cols-2 gap-4">{[['Revenue over time','revenue_over_time','line','month',r.revenue],['Sales by region','sales_by_region','bar',r.region,r.revenue],['Profit by product','profit_by_product','bar',r.product,r.profit],['Top products','top_products','bar',r.product,r.revenue]].map(([t,key,ty,x,y])=><div key={key} className="card"><h3 className="font-semibold mb-2">{t}</h3>{C[key]?<Chart type={ty} data={C[key]} x={x} y={y}/>:<p className="text-sm text-slate-400 py-10 text-center">Not available: this dataset has no matching columns.</p>}</div>)}
  {C.monthly_performance&&<div className="card lg:col-span-2"><h3 className="font-semibold mb-2">Monthly performance</h3><ResponsiveContainer width="100%" height={260}><BarChart data={C.monthly_performance}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0"/><XAxis dataKey="month"/><YAxis width={60}/><Tooltip/><Bar dataKey={r.revenue+'_revenue'} fill="#2563eb"/><Bar dataKey={r.profit+'_profit'} fill="#14b8a6"/></BarChart></ResponsiveContainer></div>}</div></div>}
const Empty=()=><div className="card text-center text-slate-500">No dataset selected. Go to My Datasets to upload a file or load the demo data.</div>

function Datasets({ds,reload,pick}){const[d,setD]=useState();const[q,setQ]=useState();const[p,setP]=useState();const[pr,setPr]=useState(0);const[err,setErr]=useState();const[msg,setMsg]=useState();const f=useRef()
  const refresh=useCallback(()=>{if(!ds)return;j(`/api/datasets/${ds.id}`).then(setD);j(`/api/datasets/${ds.id}/quality`).then(setQ).catch(()=>{})},[ds])
  useEffect(refresh,[refresh])
  const up=file=>{setErr();setMsg();if(!file)return;const x=new XMLHttpRequest();const fd=new FormData();fd.append('file',file)
    x.upload.onprogress=e=>setPr(Math.round(e.loaded/e.total*100));x.open('POST',API+'/api/upload')
    x.onload=()=>{setPr(0);const r=JSON.parse(x.responseText||'{}');if(x.status<300){setMsg('Uploaded '+r.name);reload(r.id)}else setErr(r.detail||'Upload failed')}
    x.onerror=()=>{setPr(0);setErr('Cannot reach the server')};x.send(fd)}
  const act=async(a,apply)=>{setErr();try{const r=await post(`/api/datasets/${ds.id}/clean`,{action:a,apply});if(apply){setP();setMsg('Applied: '+a);refresh()}else setP({a,...r})}catch(e){setErr(e.message)}}
  return <div className="space-y-4"><div className="card" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();up(e.dataTransfer.files[0])}}>
    <div className="border-2 border-dashed rounded-2xl p-8 text-center"><Upload className="mx-auto mb-2 text-brand"/><p className="mb-3">Drag & drop .csv, .xlsx or .xls (max 10 MB)</p><input ref={f} type="file" hidden accept=".csv,.xlsx,.xls" onChange={e=>up(e.target.files[0])}/>
    <button className="pri" onClick={()=>f.current.click()}>Browse files</button> <button className="sec" onClick={async()=>{try{const r=await post('/api/demo',{});reload(r.id)}catch(e){setErr(e.message)}}}>Load demo data</button>
    {pr>0&&<div className="h-2 bg-slate-100 rounded mt-4"><div className="h-2 bg-brand rounded" style={{width:pr+'%'}}/></div>}</div><Err e={err}/>{msg&&<p className="text-sm text-green-700 mt-2">{msg}</p>}</div>
  {d&&<><div className="card"><div className="flex justify-between mb-2"><h3 className="font-semibold">{d.name} {d.demo&&<span className="text-xs bg-amber-100 text-amber-800 px-2 py-1 rounded-full">DEMO DATA</span>}</h3><span className="text-sm text-slate-500">{d.rows} rows · {d.columns.length} columns</span></div>
    <div className="flex flex-wrap gap-1 mb-3">{d.columns.map(c=><span key={c.name} className="text-xs bg-slate-100 rounded-full px-2 py-1">{c.name} <i className="text-slate-400">{c.type}</i></span>)}</div><Table rows={d.preview}/></div>
  {q&&<div className="card"><h3 className="font-semibold mb-2">Data quality: <span className="text-brand">{q.score}/100</span></h3>
    <p className="text-xs text-slate-500 mb-3">{q.formula}. Penalties: {JSON.stringify(q.penalties)}</p>
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm mb-3">{[['Rows',q.rows],['Duplicates',q.duplicates],['Missing cells',q.missing],['Empty columns',q.empty_columns.length]].map(([a,b])=><div key={a} className="bg-slate-50 rounded-xl p-3"><p className="text-xs text-slate-500">{a}</p><b>{b}</b></div>)}</div>
    {q.numeric_as_text.length>0&&<p className="text-sm">Numbers stored as text: {q.numeric_as_text.join(', ')}</p>}{q.inconsistent_format.length>0&&<p className="text-sm">Extra whitespace in: {q.inconsistent_format.join(', ')}</p>}
    <div className="flex flex-wrap gap-2 mt-3">{[['remove_duplicates','Remove duplicates'],['fill_missing','Handle missing values'],['standardize_columns','Standardize column names'],['convert_types','Convert data types']].map(([a,l])=><button key={a} className="sec" onClick={()=>act(a,false)}>{l}</button>)}
    <a className="pri" href={`${API}/api/datasets/${ds.id}/download?fmt=csv`}>Download CSV</a><a className="pri" href={`${API}/api/datasets/${ds.id}/download?fmt=xlsx`}>Download Excel</a>
    <button className="sec" onClick={async()=>{await post(`/api/datasets/${ds.id}/reset`,{});setMsg('Restored original data');setP();refresh()}}>Restore original</button></div>
    {p&&<div className="mt-4 border rounded-xl p-3 bg-blue-50"><b>Preview of "{p.a}"</b>: rows {p.before.rows} → {p.after.rows}, missing {p.before.missing} → {p.after.missing}, score {p.before.score} → {p.after.score}<Table rows={p.preview}/><div className="mt-2 flex gap-2"><button className="pri" onClick={()=>act(p.a,true)}>Apply to working dataset</button><button className="sec" onClick={()=>setP()}>Cancel</button></div></div>}</div>}</>}</div>}

function Analyst({ds}){const[m,setM]=useState([]);const[t,setT]=useState('');const[b,setB]=useState(false)
  if(!ds)return <Empty/>
  const send=async(q)=>{if(!q.trim())return;setM(x=>[...x,{u:q}]);setT('');setB(true);try{const r=await post(`/api/datasets/${ds.id}/ask`,{question:q});setM(x=>[...x,{a:r}])}catch(e){setM(x=>[...x,{a:{answer:e.message,error:1}}])}setB(false)}
  return <div className="card"><p className="text-xs bg-amber-50 text-amber-700 rounded-lg p-2 mb-3">Demo mode: answers come from rule-based calculations on your dataset. No LLM is connected yet.</p>
  <div className="flex flex-wrap gap-2 mb-3">{['What is my total revenue?','Which product generated the highest profit?','Which region has the highest sales?','Show monthly sales trends','Which products are performing poorly?','What are the top 10 customers?'].map(q=><button key={q} className="sec text-xs" onClick={()=>send(q)}>{q}</button>)}</div>
  <div className="space-y-3 min-h-40">{m.map((x,i)=>x.u?<p key={i} className="text-right"><span className="bg-brand text-white rounded-2xl px-3 py-2 inline-block text-sm">{x.u}</span></p>:<div key={i} className="bg-slate-50 rounded-2xl p-3 text-sm"><p>{x.a.answer}</p>{x.a.columns_used?.length>0&&<p className="text-xs text-slate-500 mt-1">Columns: {x.a.columns_used.join(', ')} · Calculation: {x.a.calculation}</p>}{x.a.chart&&<Chart type={x.a.chart.type} data={x.a.chart.data} x={x.a.chart.x} y={x.a.chart.y} h={220}/>}</div>)}{b&&<p className="text-sm text-slate-400">Analyzing…</p>}</div>
  <div className="flex gap-2 mt-3"><input className="border rounded-xl p-2 flex-1" value={t} onChange={e=>setT(e.target.value)} onKeyDown={e=>e.key==='Enter'&&send(t)} placeholder="Ask about your data…"/><button className="pri" onClick={()=>send(t)}><Send size={16}/></button></div></div>}

function Builder({ds}){const[d,setD]=useState();const[cfg,setCfg]=useState({type:'bar',x:'',y:'',agg:'sum',title:''});const[charts,setCharts]=useState(()=>JSON.parse(localStorage.getItem('dp_dash_'+(ds?.id))||'[]'));const[err,setErr]=useState()
  useEffect(()=>{if(ds){j(`/api/datasets/${ds.id}`).then(r=>{setD(r);setCfg(c=>({...c,x:r.columns[0].name,y:r.columns.find(k=>/int|float/.test(k.type))?.name||''}))});setCharts(JSON.parse(localStorage.getItem('dp_dash_'+ds.id)||'[]'))}},[ds])
  if(!ds)return <Empty/>;if(!d)return <p>Loading…</p>
  const num=d.columns.filter(c=>/int|float/.test(c.type))
  const add=async()=>{setErr();try{if(cfg.type==='kpi'){const r=await post(`/api/datasets/${ds.id}/chart`,{x:cfg.x,y:cfg.y,agg:cfg.agg});const v=r.data.reduce((s,k)=>s+Number(k[cfg.y]||0),0);setCharts(c=>[...c,{...cfg,title:cfg.title||cfg.y,kpi:v}])}else{const r=await post(`/api/datasets/${ds.id}/chart`,{x:cfg.x,y:cfg.y,agg:cfg.type==='scatter'?'none':cfg.agg});setCharts(c=>[...c,{...cfg,title:cfg.title||`${cfg.y} by ${cfg.x}`,data:r.data}])}}catch(e){setErr(e.message)}}
  const sel=(k,o)=><select className="border rounded-xl p-2 text-sm" value={cfg[k]} onChange={e=>setCfg({...cfg,[k]:e.target.value})}>{o.map(v=><option key={v}>{v}</option>)}</select>
  return <div className="space-y-4"><div className="card flex flex-wrap gap-2 items-center">{sel('type',['bar','line','area','pie','donut','scatter','kpi'])}X {sel('x',d.columns.map(c=>c.name))}Y {sel('y',num.map(c=>c.name))}{sel('agg',['sum','mean','count'])}
    <input className="border rounded-xl p-2 text-sm" placeholder="Chart title" value={cfg.title} onChange={e=>setCfg({...cfg,title:e.target.value})}/><button className="pri" onClick={add}>Add chart</button><button className="sec" onClick={()=>{localStorage.setItem('dp_dash_'+ds.id,JSON.stringify(charts.map(({data,...r})=>({...r,data}))));alert('Dashboard saved in this browser')}}>Save dashboard</button></div><Err e={err}/>
  <div className="grid lg:grid-cols-2 gap-4">{charts.map((c,i)=><div key={i} className="card"><div className="flex justify-between mb-2"><input className="font-semibold w-full outline-none" value={c.title} onChange={e=>setCharts(a=>a.map((z,k)=>k===i?{...z,title:e.target.value}:z))}/><button onClick={()=>setCharts(a=>a.filter((_,k)=>k!==i))}><Trash2 size={16}/></button></div>{c.type==='kpi'?<p className="text-3xl font-bold">{fmt(c.kpi)}</p>:<Chart type={c.type} data={c.data} x={c.x} y={c.y}/>}</div>)}</div></div>}

export default function App(){
  const[page,setPage]=useState(localStorage.getItem('dp_user')?'app':'landing');const[tab,setTab]=useState('overview');const[list,setList]=useState([]);const[id,setId]=useState();const[err,setErr]=useState()
  const reload=useCallback(async(sel)=>{try{const l=await j('/api/datasets');setList(l);setId(sel||(x=>x||l[0]?.id))}catch{setErr('Backend not reachable. Start it with: uvicorn main:app --port 8000')}},[])
  useEffect(()=>{if(page==='app')reload()},[page,reload])
  if(page==='landing')return <Landing go={async p=>{if(p==='demo'){localStorage.setItem('dp_user','demo@datapilot.ai');try{const r=await post('/api/demo',{});setId(r.id)}catch{}setPage('app')}else setPage('login')}}/>
  if(page==='login')return <Login done={()=>setPage('app')}/>
  const ds=list.find(x=>x.id===id)
  const nav=[['overview','Overview',LayoutDashboard],['datasets','My Datasets',Database],['analyst','AI Data Analyst',Sparkles],['builder','Dashboards',BarChart3]]
  return <div className="flex min-h-screen"><aside className="w-56 bg-white border-r p-4 space-y-1 hidden md:block"><b className="flex gap-2 mb-4 text-lg"><BarChart3 className="text-brand"/>DataPilot AI</b>
    {nav.map(([k,l,I])=><button key={k} onClick={()=>setTab(k)} className={`flex gap-2 items-center w-full text-left p-2 rounded-xl text-sm ${tab===k?'bg-blue-50 text-brand font-medium':'hover:bg-slate-50'}`}><I size={16}/>{l}</button>)}
    <button onClick={()=>{localStorage.removeItem('dp_user');setPage('landing')}} className="flex gap-2 items-center p-2 text-sm text-slate-500 absolute bottom-4"><LogOut size={16}/>Log out</button></aside>
    <main className="flex-1 p-6 max-w-6xl"><div className="flex justify-between mb-5 flex-wrap gap-2"><h1 className="text-2xl font-bold">{nav.find(n=>n[0]===tab)[1]}</h1>
    <select className="border rounded-xl p-2 text-sm" value={id||''} onChange={e=>setId(e.target.value)}>{list.length===0&&<option value="">No datasets</option>}{list.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
    <Err e={err}/><div className="md:hidden flex gap-1 mb-3 overflow-auto">{nav.map(([k,l])=><button key={k} className={tab===k?'pri':'sec'} onClick={()=>setTab(k)}>{l}</button>)}</div>
    {tab==='overview'&&<Overview ds={ds}/>}{tab==='datasets'&&<Datasets ds={ds} reload={reload} pick={setId}/>}{tab==='analyst'&&<Analyst ds={ds}/>}{tab==='builder'&&<Builder ds={ds}/>}</main></div>}
