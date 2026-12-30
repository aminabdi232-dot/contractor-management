import { useState,useRef,useEffect,useMemo } from "react";
import { ArrowRight, Download, FileSpreadsheet, Save, Link2 } from "lucide-react";
import { ContractLedger } from "./ContractLedger";
import { BillLedger } from "./BillLedger";
import type { ContractEntry,BillEntry } from "./types";
import { additions,backup,bindByName,checkEntries,committed,diff,fa,group,isContract,ledger,restore,
  matchOfficial,type OfficialContract,type Section,type Entry,type RegisterAPI,type Rights,type Saved } from "./register";
import "./workspace.css";

type Props={section:Section;companyName?:string;rights:Rights;initial?:Entry[];api?:RegisterAPI;
  notify:(msg:string)=>void;onBack?:()=>void;onDirty?:(dirty:boolean)=>void};
type Preview=ReturnType<typeof additions>&{file:string;warnings:string[];replace?:Entry[]};
const errorText=(e:unknown)=>e instanceof Error?e.message:"عملیات تکمیل نشد.";
function projectBindings(records:Saved[]){
  const map=new Map<string,string|null>();
  for(const record of records){
    const g=group(record.payload);
    if(map.has(g)&&map.get(g)!==record.project_id)throw new Error("ردیف‌های یک گروه به پروژه‌های مختلف متصل‌اند. تطبیق پروژه‌ها لازم است.");
    map.set(g,record.project_id);
  }
  return map;
}
export function LedgerWorkspace({section,rights,companyName,api,initial,notify,onBack,onDirty}:Props){
  const contracts=section==="contracts";
  const [rows,update]=useState<Entry[]>(initial||[]);
  const [original,setOriginal]=useState<Entry[]>(initial||[]);
  const [editing,setEditing]=useState(false);
  const [official,setOfficial]=useState<OfficialContract[]|null>(null);
  const [base,setBase]=useState<Saved[]>([]);
  const [bindings,bind]=useState(new Map<string,string|null>());
  const [projects,setProjects]=useState<{id:string;name:string}[]>([]);
  const [ready,setReady]=useState(!api);
  const [retry,setRetry]=useState(0);
  const [busy,setBusy]=useState(false);
  const [problem,setProblem]=useState("");
  const [preview,setPreview]=useState<Preview|null>(null);
  const input=useRef<HTMLInputElement>(null);
  const allowed=useMemo(()=>{
    const list:BillEntry["kind"][]=[];
    if(rights.billing?.can_view)list.push("work");
    if(rights.adjustment?.can_view)list.push("adjustment");
    return list;
  },[rights.billing?.can_view,rights.adjustment?.can_view]);
  const permissions=(key:Section)=>({canCreate:!!rights[key]?.can_create,canUpdate:!!rights[key]?.can_update,canDelete:!!rights[key]?.can_delete});
  const canImport=contracts?permissions(section).canCreate:allowed.some(k=>permissions(k==="work"?"billing":"adjustment").canCreate);
  useEffect(()=>{
    if(!api)return;
    let active=true;
    setReady(false);setProblem("");setPreview(null);
    api.load().then(({records,projects,official})=>{
      if(!active)return;
      const data=records.map(r=>r.payload);
      checkEntries(data,contracts);
      if(records.some(r=>r.entry_key!==r.payload.id||ledger(r.payload)!==r.ledger))throw new Error("شناسه‌های دفتر ناسازگارند.");
      bind(projectBindings(records));setBase(records);update(data);setProjects(projects);setOfficial(official);setReady(true);
    }).catch(e=>{if(active)setProblem(errorText(e))});
    return ()=>{active=false};
  },[api,contracts,retry]);
  const changes=useMemo(()=>api?diff(base,rows,bindings):[],[api,base,rows,bindings]);
  const matches=useMemo(()=>matchOfficial(rows,official||[]),[rows,official]);
  const dirty=editing||(api?changes.length>0:JSON.stringify(original)!==JSON.stringify(rows));
  useEffect(()=>{
    onDirty?.(dirty);
    if(!dirty)return;
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=""};
    window.addEventListener("beforeunload",warn);
    return ()=>{onDirty?.(false);window.removeEventListener("beforeunload",warn)};
  },[dirty,onDirty]);
  const groups=new Map<string,string>();
  for(const r of rows)if(!isContract(r)||!r.parentId)groups.set(group(r),(r.projectName?r.projectName+" · ":"")+(isContract(r)?r.internalNo+" · "+r.project:"بلوک "+r.block));
  const lockedGroups=new Set(base.filter(x=>!permissions(x.ledger).canUpdate).map(x=>group(x.payload)));
  const projectNames=new Map(projects.map(p=>[p.id,p.name]));
  const unbound=[...groups.keys()].filter(k=>!bindings.get(k)).length;
  const missingProject=changes.some(c=>c.op!=="delete"&&c.payload.projectName&&!c.project_id);
  function importRows(incoming:Entry[]){
    if(edit([...rows,...incoming])&&api)bind(bindByName(incoming,projects,bindings));
  }
  function edit(next:Entry[]){
    try{checkEntries(next,contracts)}catch(e){setProblem(errorText(e));return false}
    setPreview(null);setProblem("");update(next);return true;
  }
  function revert(){
    if(!api||busy||editing||preview||!changes.length)return;
    if(!confirm("همه تغییرات ذخیره‌نشده این دفتر کنار گذاشته شود؟ سوابق ثبت‌شده در شرکت تغییری نمی‌کنند."))return;
    update(base.map(x=>x.payload));bind(projectBindings(base));setProblem("");
    notify("دفتر به آخرین وضعیت ذخیره‌شده بازگشت.");
  }
  async function workbook(file:File){
    const [{readWorkbook},{parseContracts,parseBills},buffer]=await Promise.all([
      import("./readWorkbook"),import("./parseLedgers"),file.arrayBuffer()
    ]);
    return (contracts?parseContracts:parseBills)(readWorkbook(new Uint8Array(buffer)));
  }
  async function inspect(file:File){
    setBusy(true);setProblem("");setPreview(null);
    try{
      if(file.size>10*1024*1024)throw new Error("حداکثر حجم مجاز ۱۰ مگابایت است.");
      const json=/\.json$/i.test(file.name);
      const parsed=json?{rows:restore(await file.text(),contracts,companyName),warnings:[]}:
        await workbook(file);
      checkEntries(parsed.rows,contracts);
      const result=additions(rows,parsed.rows,rights);
      checkEntries([...rows,...result.rows],contracts);
      setPreview({...result,file:file.name,warnings:parsed.warnings,replace:!api&&json?parsed.rows:undefined});
    }catch(e){setProblem(errorText(e))}
    finally{setBusy(false)}
  }
  async function save(){
    if(!api||!changes.length||busy||missingProject)return;
    if(changes.length>2000){setProblem("در هر مرحله حداکثر ۲٬۰۰۰ تغییر قابل ثبت است. تغییرات را در چند بخش وارد کنید.");return}
    const count=(op:string)=>fa(changes.filter(x=>x.op===op).length);
    if(!confirm("ذخیره در شرکت «"+companyName+"»؟\n"+count("insert")+" افزودن، "+count("update")+" ویرایش، "+count("delete")+" حذف"+
      (changes.some(x=>x.op!=="delete"&&!x.project_id)?"\nبرخی ردیف‌ها به پروژه متصل نیستند و با دسترسی شرکت ذخیره می‌شوند.":"")))return;
    setBusy(true);setProblem("");
    try{
      checkEntries(rows,contracts);
      const next=committed(base,changes);
      const map=projectBindings(next);
      if(await api.save(changes)!==changes.length)throw new Error("تعداد تغییرات ثبت‌شده تأیید نشد. دفتر را دوباره بررسی کنید.");
      setBase(next);bind(map);notify(fa(changes.length)+" تغییر در دفتر شرکت ذخیره شد.");
    }catch(e){setProblem(errorText(e))}
    finally{setBusy(false)}
  }
  return <section className="lg-workspace" dir="rtl" aria-busy={busy||(!ready&&!problem)} aria-label={contracts?"دفتر قراردادها":"دفتر صورت‌وضعیت و تعدیل"}>
    <div className="lg-no-print">
      <header className="lg-toolbar">
        {onBack&&<button type="button" className="lg-btn" onClick={onBack} disabled={busy}><ArrowRight size={16}/>بازگشت</button>}
        <div className="lg-title"><h2>{contracts?"دفتر شماره قراردادها":"دفتر صورت‌وضعیت و تعدیل"}</h2>
          {api&&<span>{companyName} · {ready?(editing?"فرم در حال ویرایش":dirty?fa(changes.length)+" تغییر ذخیره‌نشده":"دفتر شرکت"):"اتصال به دفتر"}</span>}
          {!api&&<span>{editing?"ابتدا فرم را ثبت کنید.":dirty?"تغییرات را با دریافت پشتیبان نگه دارید.":"اطلاعات فایل‌های شما"}</span>}
        </div>
        {ready&&<div className="lg-menu">
          <input type="file" ref={input} hidden accept=".xlsx,.json" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void inspect(f)}}/>
          {canImport&&<button className="lg-btn" disabled={busy||editing} onClick={()=>input.current?.click()}><FileSpreadsheet size={16}/>ورود اکسل یا پشتیبان</button>}
          <button className="lg-btn" disabled={busy||editing||(!rows.length&&!!api)} onClick={()=>{backup(rows,contracts,companyName);if(!api)setOriginal(rows);notify("دریافت پشتیبان JSON این دفتر آغاز شد.")}}><Download size={16}/>دریافت پشتیبان</button>
          {api&&<button className="lg-btn lg-main lg-save" onClick={save} disabled={!changes.length||busy||!!preview||editing||missingProject}><Save size={16}/>ذخیره در شرکت</button>}
        </div>}
      </header>
      {ready&&api&&changes.length>0&&<div className="lg-pending">
        <details>
          <summary>مرور {fa(changes.length)} تغییر ذخیره‌نشده</summary>
          <ol>{changes.map(c=><li key={c.ledger+c.entry_key}>
            <strong>{{insert:"افزودن",update:"ویرایش",delete:"حذف"}[c.op]}</strong>
            <bdi>{isContract(c.payload)?c.payload.internalNo:"بلوک "+c.payload.block+" · "+(c.payload.kind==="work"?"کارکرد ":"تعدیل ")+fa(c.payload.no)}</bdi>
            <span>{c.project_id?projectNames.get(c.project_id)||"پروژه ثبت‌شده":"بدون اتصال به پروژه"}</span>
          </li>)}</ol>
        </details>
        <button type="button" className="lg-btn" disabled={busy||editing||!!preview} onClick={revert}>لغو تغییرات</button>
      </div>}
      {!ready&&!problem&&<div role="status" className="lg-message">در حال دریافت اطلاعات دفتر…</div>}
      {busy&&<div role="status" className="lg-message">در حال پردازش…</div>}
      {problem&&<div role="alert" className="lg-message lg-error">{problem} {!ready&&<button className="lg-btn" onClick={()=>setRetry(x=>x+1)}>تلاش دوباره</button>}</div>}
      {preview&&<div className="lg-message lg-preview" role="region" aria-label="بررسی ورود اطلاعات">
        <b>{preview.file}</b>
        <div>{fa(preview.rows.length)} ردیف جدید · {fa(preview.skipped)} تکراری · {fa(preview.blocked)} خارج از دسترسی</div>
        {preview.skipped>0&&<div>ردیف‌های دارای شمارهٔ قبلی بدون تغییر می‌مانند.</div>}
        {!!preview.conflicts.length&&<details className="lg-conflicts">
          <summary>{fa(preview.conflicts.length)} شمارهٔ تکراری با اطلاعات متفاوت</summary>
          <p>این ردیف‌ها اضافه نمی‌شوند. برای اصلاح آن‌ها، ردیف ثبت‌شده را در دفتر ویرایش کنید.</p>
          <ul>{preview.conflicts.map(n=><li key={n}><bdi>{n}</bdi></li>)}</ul>
        </details>}
        {preview.warnings.length>0&&<details><summary>موارد نیازمند بررسی</summary><ul>{preview.warnings.map((w,i)=><li key={i}>{w}</li>)}</ul></details>}
        <div className="lg-menu">
          {!!preview.rows.length&&<button className="lg-btn lg-main lg-apply" onClick={()=>importRows(preview.rows)}>افزودن به دفتر</button>}
          {preview.replace&&<button className="lg-btn" onClick={()=>{if(confirm("تمام اطلاعات این دفتر در پیش‌نمایش با نسخه پشتیبان جایگزین شود؟")){edit(preview.replace!);setOriginal(preview.replace!)}}}>بازیابی کل این دفتر</button>}
          <button className="lg-btn" onClick={()=>setPreview(null)}>بستن</button>
        </div>
      </div>}
      {ready&&api&&contracts&&rows.length>0&&<details className="lg-project lg-matches">
        <summary>تطبیق شماره با قراردادهای قابل مشاهده در سامانه · {official?fa(matches.length)+" ردیف هم‌شماره":"اطلاعات در دسترس نیست"}</summary>
        <p>این تطبیق بر اساس شماره داخلی یا اصلی است. ذخیره در دفتر هیچ تغییری در قراردادهای قبلی شرکت ایجاد نمی‌کند.</p>
        <ul>{matches.map(({row,candidates})=><li key={row.id}><bdi>{row.internalNo}</bdi> · {candidates.map(c=>
          <span key={c.id}><bdi>{c.contract_no}</bdi> — {c.title} {c.project_id&&projectNames.get(c.project_id)||""}</span>)}</li>)}</ul>
      </details>}
      {missingProject&&<div className="lg-message">پروژه‌ای با نام مشخص در فایل وجود دارد. پیش از ذخیره، اتصال گروه‌ها را به پروژهٔ مجاز بررسی و تکمیل کنید.</div>}
      {ready&&api&&groups.size>0&&<details className="lg-project" open={missingProject||undefined}>
        <summary><Link2 size={16}/> اتصال به پروژه‌های شرکت · {fa(unbound)} گروه بدون اتصال</summary>
        <div>{[...groups.entries()].map(([key,title])=><label key={key}>{title}
          <select value={bindings.get(key)||""} disabled={busy||editing||!!preview||lockedGroups.has(key)}
            onChange={e=>bind(new Map(bindings).set(key,e.target.value||null))}>
            <option value="">بدون اتصال به پروژه</option>
            {bindings.get(key)&&!projectNames.has(bindings.get(key)!)&&<option value={bindings.get(key)!}>پروژه ثبت‌شده</option>}
            {projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
          </select></label>)}</div>
      </details>}
    </div>
    {ready&&companyName&&<div className="lg-print-only">{companyName}</div>}
    {ready&&<div ref={el=>el?.toggleAttribute("inert",busy||!!preview)}>
      {contracts?<ContractLedger companyName={companyName} rows={rows as ContractEntry[]} onChange={edit} onEditing={setEditing} notify={notify} {...permissions(section)}/>:
        <BillLedger rows={rows as BillEntry[]} onChange={edit} onEditing={setEditing} notify={notify} {...permissions(section)}
          initialKind={section==="billing"?"work":"adjustment"} allowedKinds={allowed}
          permissions={{work:permissions("billing"),adjustment:permissions("adjustment")}}/>}
    </div>}
  </section>;
}
