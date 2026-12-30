import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowRight, BookOpen, ChevronLeft, FileText, FolderOpen, Pencil, Plus, Printer, Search, Trash2 } from "lucide-react";
import type { ContractEntry as Entry, LedgerProps } from "./types";
import { billDate,digits as latin } from "./billMath";
import { contractKey as norm } from "./register";
import "./contracts.css";

const categories: Record<string,string> = {
  EPC:"مهندسی، تأمین و اجرا", PC:"تأمین و اجرا", EP:"مهندسی و تأمین", EC:"مهندسی و اجرا",
  E:"مهندسی", P:"تأمین", C:"اجرا", BOT:"ساخت، بهره‌برداری و واگذاری", "Turn Key":"کلید در دست",
  Security:"امنیت و حفاظت", Maintainance:"تأمین و نگهداری"
};
const describeType=(v:string)=>Object.hasOwn(categories,v)?v+" — "+categories[v]:v;
const units = { IRR:"ریال", IRT:"تومان", USD:"دلار", EUR:"یورو" };
const persian=(s:string)=>s.replace(/[0-9]/g,c=>"۰۱۲۳۴۵۶۷۸۹"[+c]);
const numberFa=new Intl.NumberFormat("fa-IR",{maximumFractionDigits:8});
const fmt=(n:number)=>numberFa.format(n);
const money=(n:number,u:Entry["currency"])=>fmt(n)+" "+units[u];
const amountLabel=(r:Entry)=>r.amountText|| (r.amount==null?"—":money(r.amount,r.currency));
const label=(r:Entry)=>[r.internalNo,r.subject||r.project].filter(Boolean).join("  ·  ");
const percent=(n:number)=>fmt(n*100)+"٪";
function retention(s:string){
  const value=latin(s).replace("٫",".");
  return /^0?\.\d+$/.test(value) && Number(value)<1 ? percent(Number(value)) : persian(s).replace("%","٪");
}
function numeric(s:string){
  const raw=latin(s.trim()).replace("٫",".");
  if(!/^(?:\d+|\d{1,3}(?:[,٬]\d{3})+)(?:\.\d+)?$/.test(raw))return NaN;
  const n=Number(raw.replace(/[,٬]/g,""));
  return n<=Number.MAX_SAFE_INTEGER?n:NaN;
}
function displayNum(s:string){
  const raw=latin(s).replace(/[,٬]/g,"").replace("٫",".");
  if(!/^\d*(\.\d*)?$/.test(raw))return s;
  const [whole,fraction]=raw.split(".");
  return persian(whole.replace(/\B(?=(\d{3})+(?!\d))/g,"٬")+(fraction===undefined?"":"٫"+fraction));
}
function dateKey(input:string){
  const v=latin(input.trim());
  if(!v||v==="-")return 0;
  const normalized=billDate(v);
  return /^1[2345]\d{2}\//.test(normalized)? Number(normalized.replaceAll("/","")) : NaN;
}
function makeRow(companyName:string,parent?:Entry):Entry{
  return {id:crypto.randomUUID(),parentId:parent?.id||null,projectName:parent?.projectName,project:parent?.project||"",internalNo:"",originalNo:"",
    subject:"",start:"",end:"",duration:"",employer:parent?companyName||parent.contractor:"",contractor:parent?"":companyName,currency:"IRR",
    amount:null,amountText:"",timeAmendment:"",tenderNo:"",advance:null,advanceRate:null,retention:"",
    priceList:"",adjustmentBase:"",coefficients:"",deductions:"",contractType:"",notes:"",reserved:false};
}

function CoverBlock({entry:r}:{entry:Entry}){
  const details=[
    ["موضوع",r.subject],["شماره ثبت داخلی",r.internalNo],["شماره اصلی قرارداد",r.originalNo],
    ["کارفرما",r.employer],["پیمانکار",r.contractor],["تاریخ شروع",persian(r.start)],["تاریخ پایان",persian(r.end)],
    ["مدت قرارداد",r.duration],["نوع قرارداد",describeType(r.contractType)],["مبلغ اولیه",amountLabel(r)],
    ["پیش‌پرداخت",[r.advance==null?"":money(r.advance,r.currency),r.advanceRate==null?"":percent(r.advanceRate)].filter(Boolean).join("  ·  ")],
    ["الحاقیه زمانی",r.timeAmendment],["شماره مناقصه",r.tenderNo],["حسن انجام کار",retention(r.retention)],
    ["نوع فهرست",r.priceList],["مبنای تعدیل",r.adjustmentBase],["ضرایب",r.coefficients],
    ["خلاصه کسورات",r.deductions],["توضیحات",r.notes]
  ];
  return <section className="clg-block">
    <h3>{r.parentId?"قرارداد با پیمانکار جزء":"قرارداد اصلی با کارفرما"}{r.reserved?" • شماره رزرو شده":""}</h3>
    <dl>{details.map(([k,v],i)=><div className={i===0?"clg-wide":""} key={k}><dt>{k}</dt><dd><bdi dir={i===1?"ltr":"auto"}>{v||"—"}</bdi></dd></div>)}</dl>
  </section>;
}

type EditorProps = {initial:Entry;rows:Entry[];onCancel:()=>void;onApply:(next:Entry)=>void};
function Editor({initial,rows,onApply,onCancel}:EditorProps){
  const [r,setRow]=useState(initial);
  const [error,setError]=useState("");
  const [textMode,setTextMode]=useState(!!initial.amountText);
  const [amount,setAmount]=useState(String(initial.amount??""));
  const [advance,setAdvance]=useState(String(initial.advance??""));
  const [rate,setRate]=useState(initial.advanceRate==null?"":String(+((initial.advanceRate*100).toFixed(8))));
  const [byRate,setByRate]=useState(initial.advanceRate!=null);
  const [dirty,setDirty]=useState(false);
  const rateNum=numeric(rate);
  const numericAmount=textMode||!amount.trim()?null:numeric(amount);
  const computed=numericAmount!=null&&isFinite(numericAmount)&&isFinite(rateNum)&&rateNum<=100
    ?Math.round(numericAmount*rateNum)/100:null;
  const parents=rows.filter(x=>!x.parentId);
  function put<K extends keyof Entry>(k:K,v:Entry[K]){setRow(old=>({...old,[k]:v}));}
  const field=(k:keyof Entry,title:string,placeholder="",wide=false)=>
    <label key={k} className={wide?"clg-wide":""}>{title}
      <input value={String(r[k]??"")} dir={["internalNo","start","end"].includes(k)?"ltr":"auto"}
        placeholder={placeholder} onChange={e=>put(k,e.target.value)} />
    </label>;
  function submit(e:FormEvent){
    e.preventDefault();
    const code=r.internalNo.trim(), original=r.originalNo.trim();
    const others=rows.filter(x=>x.id!==r.id);
    if(!norm(code))return setError("شماره ثبت داخلی را وارد کنید.");
    if(others.some(x=>norm(x.internalNo)===norm(code)))return setError("این شماره ثبت داخلی قبلاً استفاده شده است.");
    if(norm(original)&&norm(initial.originalNo)!==norm(original)&&others.some(x=>norm(x.originalNo)===norm(original)))return setError("شماره اصلی قرارداد تکراری است.");
    const parent=parents.find(x=>x.id===r.parentId);
    if(r.parentId&&!parent)return setError("قرارداد اصلی قابل دسترسی نیست.");
    if(!parent&&!r.project.trim())return setError("نام پروژه را وارد کنید.");
    if(!r.reserved&&!r.subject.trim())return setError("موضوع را وارد کنید یا فقط شماره را رزرو کنید.");
    const start=dateKey(r.start),end=dateKey(r.end);
    if((!isFinite(start)||!isFinite(end))&&(initial.start!==r.start||initial.end!==r.end))
      return setError("تاریخ شمسی را مانند ۱۴۰۵/۰۱/۰۱ وارد کنید.");
    if(start&&end&&end<start&&(initial.start!==r.start||initial.end!==r.end))return setError("تاریخ پایان نمی‌تواند پیش از تاریخ شروع باشد.");
    if(numericAmount!=null&&!isFinite(numericAmount))return setError("مبلغ معتبر وارد کنید یا حالت مبلغ متنی را انتخاب کنید.");
    if(textMode&&!r.amountText.trim())return setError("توضیح مبلغ را وارد کنید یا به حالت عددی برگردید.");
    if(byRate&&computed==null)return setError("برای محاسبه، مبلغ عددی و درصدی بین صفر و صد لازم است.");
    if(!byRate&&advance.trim()&&!isFinite(numeric(advance)))return setError("مبلغ پیش‌پرداخت معتبر نیست.");
    if(byRate&&initial.advanceRate!=null&&initial.advance!=null&&initial.advance!==computed&&initial.amount===numericAmount&&
       !window.confirm("مبلغ پیش‌پرداخت ثبت‌شده با محاسبه درصدی متفاوت است. مبلغ محاسبه‌شده جایگزین شود؟"))return;
    onApply({...r,internalNo:code,originalNo:original,subject:r.subject.trim(),projectName:parent?parent.projectName:r.projectName,project:parent?.project||r.project.trim(),
      start:billDate(r.start)||r.start.trim(),end:billDate(r.end)||r.end.trim(),
      amount:numericAmount,amountText:textMode?r.amountText.trim():"",advanceRate:byRate?rateNum/100:null,
      advance:byRate?computed:advance.trim()?numeric(advance):null});
  }
  return <form className="clg-editor" onSubmit={submit} onChange={()=>{setDirty(true);setError("");}}>
    <div className="clg-editor-head"><h3>{rows.some(x=>x.id===r.id)?"ویرایش":"ثبت"} {r.parentId?"قرارداد با پیمانکار جزء":"قرارداد اصلی با کارفرما"}</h3>
      <label className="clg-check"><input type="checkbox" checked={r.reserved} onChange={e=>put("reserved",e.target.checked)}/>رزرو شماره</label>
    </div>
    <fieldset><legend>مشخصات قرارداد</legend>
      {r.parentId?<label className="clg-wide">پروژه و قرارداد اصلی<select value={r.parentId} onChange={e=>put("parentId",e.target.value)}>
        {parents.map(x=><option key={x.id} value={x.id}>{x.project} • {x.internalNo}</option>)}</select></label>
        :field("project","نام پروژه","",true)}
      {field("internalNo","شماره ثبت داخلی")}{field("originalNo","شماره اصلی قرارداد")}
      {field("subject","موضوع قرارداد","",true)}
      {field("employer",r.parentId?"کارفرما (شرکت شما)":"کارفرمای اصلی")}{field("contractor",r.parentId?"پیمانکار جزء":"پیمانکار (شرکت شما)")}
      {field("start","تاریخ شروع","۱۴۰۵/۰۱/۰۱")}{field("end","تاریخ پایان","۱۴۰۵/۱۲/۲۹")}
      {field("duration","مدت قرارداد","تعداد روز یا ماه")}
      <label>نوع قرارداد<input list="clg-types" dir="auto" value={r.contractType} placeholder="انتخاب یا درج نوع جدید" onChange={e=>put("contractType",e.target.value)} />
        <datalist id="clg-types">{Object.entries(categories).map(([v,t])=><option key={v} value={v}>{t}</option>)}</datalist></label>
      {field("timeAmendment","شماره الحاقیه زمانی")}{field("tenderNo","شماره مناقصه")}
    </fieldset>
    <fieldset><legend>مبالغ و شرایط مالی</legend>
      <label>واحد پول<select value={r.currency} onChange={e=>put("currency",e.target.value as Entry["currency"])}>
        {Object.entries(units).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
      <label>شیوه ثبت مبلغ<select value={textMode?"text":"number"} onChange={e=>{setTextMode(e.target.value==="text");if(e.target.value==="text")setByRate(false);}}>
        <option value="number">عدد</option><option value="text">متن یا نرخ واحد</option></select></label>
      {textMode?field("amountText","شرح مبلغ و واحد","",true):<label className="clg-wide">مبلغ اولیه ({units[r.currency]})<input dir="ltr" inputMode="decimal" value={displayNum(amount)} onChange={e=>setAmount(e.target.value)}/></label>}
      <label>شیوه پیش‌پرداخت<select value={byRate?"rate":"value"} onChange={e=>setByRate(e.target.value==="rate")}>
        <option value="value">مبلغ ثابت</option><option value="rate" disabled={textMode}>درصد مبلغ اولیه</option></select></label>
      {byRate?<label>درصد پیش‌پرداخت<input dir="ltr" inputMode="decimal" value={displayNum(rate)} onChange={e=>setRate(e.target.value)} /></label>
        :<label>پیش‌پرداخت ({units[r.currency]})<input dir="ltr" inputMode="decimal" value={displayNum(advance)} onChange={e=>setAdvance(e.target.value)}/></label>}
      {byRate&&<output className="clg-wide">پیش‌پرداخت محاسبه‌شده‌  <b>{computed==null?"—":money(computed,r.currency)}</b></output>}
      {field("retention","حسن انجام کار")}{field("priceList","نوع فهرست")}{field("adjustmentBase","مبنای تعدیل")}{field("coefficients","ضرایب")}
      {field("deductions","خلاصه کسورات","",true)}
      <label className="clg-wide">توضیحات<textarea rows={2} value={r.notes} onChange={e=>put("notes",e.target.value)}/></label>
    </fieldset>
    {error&&<div role="alert" className="clg-error">{error}</div>}
    <div className="clg-actions"><button type="submit" className="clg-btn clg-primary">اعمال در دفتر</button>
      <button type="button" className="clg-btn" onClick={()=>{if(!dirty||window.confirm("از تغییرات ثبت‌نشده این فرم صرف‌نظر شود؟"))onCancel();}}>انصراف</button>
    </div>
  </form>;
}

export function ContractLedger({rows,onChange,canCreate,canUpdate,canDelete,notify,onEditing,companyName=""}:LedgerProps<Entry>&{companyName?:string}){
  const [query,setQuery]=useState(""), [project,setProject]=useState(""), [kind,setKind]=useState("");
  const [focusId,setFocus]=useState("");
  const [editor,setEditor]=useState<{entry:Entry;previous?:Entry}|null>(null);
  useEffect(()=>{onEditing?.(!!editor)},[editor,onEditing]);
  const root=useRef<HTMLElement>(null);
  const parents=useMemo(()=>rows.filter(r=>!r.parentId),[rows]);
  const lookup=useMemo(()=>new Map(rows.map(r=>[r.id,r])),[rows]);
  const projectNames=[...new Set(parents.map(r=>r.projectName).filter((v):v is string=>!!v))];
  const projectId=lookup.has(project)||projectNames.some(n=>project==="group:"+n)?project:"";
  const grouped=useMemo(()=>{
    const map=new Map<string,Entry[]>();
    for(const r of rows){
      const id=r.parentId||r.id;
      if(!map.has(id))map.set(id,[]);
      if(r.parentId)map.get(id)!.push(r);else map.get(id)!.unshift(r);
    }
    const term=norm(query);
    return [...map.entries()].filter(([id])=>!projectId||id===projectId||projectId==="group:"+lookup.get(id)?.projectName).map(([id,entries])=>{
      const matches=entries.filter(r=>{
        if(kind==="parent"&&(r.parentId||r.reserved)||kind==="child"&&(!r.parentId||r.reserved)||kind==="reserve"&&!r.reserved||kind==="issued"&&r.reserved)return false;
        return !term||norm([r.projectName,r.project,r.internalNo,r.originalNo,r.subject,r.contractor,r.employer,r.contractType,r.timeAmendment,r.tenderNo,describeType(r.contractType)].join(" ")).includes(term);
      });
      return {id,matches};
    }).filter(g=>g.matches.length);
  },[rows,lookup,projectId,query,kind]);
  const count=grouped.reduce((n,g)=>n+g.matches.length,0);
  const focus=lookup.get(focusId),parent=focus?.parentId?lookup.get(focus.parentId):focus;
  const descendants=useMemo(()=>{
    const map=new Map<string,Entry[]>();
    for(const row of rows)if(row.parentId){
      if(!map.has(row.parentId))map.set(row.parentId,[]);
      map.get(row.parentId)!.push(row);
    }
    return map;
  },[rows]);
  const childrenOf=(id:string)=>descendants.get(id)??[];
  const children=parent?childrenOf(parent.id):[];
  const sums=useMemo(()=>{
    const totals=new Map<string,number>();
    for(const group of grouped)for(const r of group.matches){
      if(r.reserved||r.amount==null||r.amountText)continue;
      const key=(r.parentId?"جزء":"اصلی")+" • "+units[r.currency];
      totals.set(key,(totals.get(key)||0)+r.amount);
    }
    return [...totals.entries()];
  },[grouped]);
  const card=(id:string)=>{setFocus(id);requestAnimationFrame(()=>root.current?.scrollIntoView({block:"start"}));};
  function showEditor(entry:Entry,previous?:Entry){
    if(previous?!canUpdate:!canCreate)return;
    setEditor({entry,previous});
    requestAnimationFrame(()=>root.current?.scrollIntoView({block:"start"}));
  }
  function apply(next:Entry){
    if(!editor||(editor.previous?!canUpdate:!canCreate))return;
    if(lookup.get(next.id)!==editor.previous){notify("فهرست تغییر کرده است. فرم را دوباره باز کنید.");return;}
    const updated=editor.previous?rows.map(r=>r.id===next.id?next:
      r.parentId===next.id&&next.project!==editor.previous?.project?{...r,project:next.project}:r):[...rows,next];
    if(onChange(updated)===false)return;
    setEditor(null);setKind("");setQuery("");setProject(next.parentId||next.id);card(next.id);
    notify("تغییر به فهرست دفتر اضافه شد.");
  }
  function remove(r:Entry){
    if(!canDelete)return;
    if(rows.some(x=>x.parentId===r.id)){notify("قرارداد اصلی دارای قرارداد جزء است. ابتدا تکلیف قراردادهای جزء را مشخص کنید.");return;}
    if(!window.confirm("ردیف «"+label(r)+"» از دفتر شماره قراردادها حذف شود؟"))return;
    if(onChange(rows.filter(x=>x.id!==r.id))===false)return;
    if(focusId===r.id)card("");if(project===r.id)setProject("");
    notify("ردیف از فهرست دفتر حذف شد.");
  }
  function actions(r:Entry,cover=false){
    return <div className="clg-actions">
      {!cover&&<button type="button" className="clg-btn clg-review" onClick={()=>card(r.id)} aria-label={"مشاهده روکش "+r.internalNo} title="مشاهده روکش"><FileText size={15}/>روکش</button>}
      {canUpdate&&<button type="button" className="clg-btn" title="ویرایش" aria-label={"ویرایش "+r.internalNo} onClick={()=>showEditor(r,r)}><Pencil size={15}/>{cover?"ویرایش":null}</button>}
      {canDelete&&<button type="button" className="clg-btn clg-delete" title="حذف" aria-label={"حذف "+r.internalNo} onClick={()=>remove(r)}><Trash2 size={15}/>{cover?"حذف":null}</button>}
    </div>;
  }
  return <section className="clg-root" ref={root} dir="rtl">
    {editor?<Editor initial={editor.entry} rows={rows} onCancel={()=>setEditor(null)} onApply={apply}/>
      :focus?<><div className="clg-tools">
        <button type="button" className="clg-btn" onClick={()=>card("")}><ArrowRight size={16}/>فهرست</button>
        <select aria-label="قرارداد اصلی روکش" value={parent?.id||""} onChange={e=>card(e.target.value)}>
          {!parent&&<option value="">قرارداد اصلی نامشخص</option>}
          {parents.map(p=><option key={p.id} value={p.id}>{p.project} • {p.internalNo}</option>)}
        </select>
        {parent&&<select aria-label="قرارداد جزء روکش" value={focus.parentId?focus.id:""} onChange={e=>card(e.target.value||parent.id)}>
          <option value="">فقط قرارداد اصلی</option>{children.map(r=><option key={r.id} value={r.id}>{label(r)}</option>)}
        </select>}
        <button type="button" className="clg-btn clg-primary" onClick={()=>window.print()}><Printer size={16}/>چاپ روکش</button>
      </div>
      {focus.warnings?.length?<div className="clg-origin" role="note">نکات فایل ورودی • {focus.warnings.join(" • ")}</div>:null}
      <div className="clg-cover">
        <div className="clg-cover-head"><FileText size={26}/><div><h2>خلاصه قراردادهای پروژه</h2><p>{parent?.projectName&&<>{parent.projectName} · </>}{parent?.project||focus.project}</p></div></div>
        {parent&&<CoverBlock entry={parent}/>}
        {focus.parentId&&<CoverBlock entry={focus}/>}
      </div>
      <div className="clg-foot">{actions(focus,true)}
        {canCreate&&parent&&<button type="button" className="clg-btn" onClick={()=>showEditor(makeRow(companyName,parent))}><Plus size={16}/>ثبت قرارداد جزء</button>}
      </div></>:<>
      <div className="clg-tools">
        <label className="clg-search"><Search size={17}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)}
          aria-label="جست‌وجوی قرارداد" placeholder="شماره، موضوع یا طرف قرارداد"/></label>
        <select aria-label="انتخاب پروژه" value={projectId} onChange={e=>setProject(e.target.value)}>
          <option value="">همه پروژه‌ها</option>{projectNames.map(n=><option key={n} value={"group:"+n}>{n} • همه قراردادها</option>)}{parents.map(p=><option key={p.id} value={p.id}>{p.project} • {p.internalNo}</option>)}
        </select>
        <select aria-label="فیلتر قرارداد" value={kind} onChange={e=>setKind(e.target.value)}>
          <option value="">همه ردیف‌ها</option><option value="parent">اصلی با کارفرما</option><option value="child">با پیمانکار جزء</option>
          <option value="issued">ثبت‌شده</option><option value="reserve">شماره‌های رزرو</option>
        </select>
        {canCreate&&<button type="button" className="clg-btn clg-primary" onClick={()=>showEditor(makeRow(companyName))}><Plus size={16}/>قرارداد اصلی</button>}
      </div>
      {!!rows.length&&<div className="clg-roles" role="group" aria-label="نقش شرکت در قراردادها">
        {([["parent","قرارداد اصلی با کارفرما",rows.filter(r=>!r.parentId&&!r.reserved).length],
          ["child","قرارداد با پیمانکار جزء",rows.filter(r=>r.parentId&&!r.reserved).length],
          ["reserve","شماره رزرو",rows.filter(r=>r.reserved).length]] as const).map(([v,t,n])=>
          <button type="button" key={v} aria-pressed={kind===v} onClick={()=>setKind(kind===v?"":v)}>{t}<b>{fmt(n)}</b></button>)}
      </div>}
      {!!rows.length&&<div className="clg-count" role="status"><span>{fmt(count)} ردیف از {fmt(rows.length)} ردیف</span>
        {(projectId||kind||query)&&<button type="button" onClick={()=>{setKind("");setProject("");setQuery("");}}>پاک کردن فیلترها</button>}</div>}
      {!!sums.length&&<div className="clg-totals"><span>جمع مبالغ عددی نمایش‌داده‌شده، بدون رزرو</span>
        {sums.map(([name,total])=><div key={name}>{name} <b>{Number.isSafeInteger(Math.trunc(total))?fmt(total):"بیش از حد محاسبه دقیق"}</b></div>)}</div>}
      {!count&&<div className="clg-empty"><BookOpen size={31}/><b>{rows.length?"قراردادی با این مشخصات پیدا نشد.":"هنوز شماره‌ای ثبت نشده است."}</b>
        {!rows.length&&canCreate&&<span>برای شروع، فایل اکسل را وارد یا قرارداد اصلی را ثبت کنید.</span>}</div>}
      {grouped.map(({id,matches})=>{
        const head=lookup.get(id);
        return <article className="clg-group" key={id}>
          <div className="clg-group-head"><FolderOpen size={18}/><b>{head?.projectName&&<>{head.projectName} · </>}{head?.project||head?.subject||"پروژه بدون عنوان"}<small>قرارداد اصلی <bdi>{head?.internalNo}</bdi> · {fmt(childrenOf(id).filter(r=>!r.reserved).length)} قرارداد جزء</small></b>
            {canCreate&&head&&<button type="button" className="clg-btn" onClick={()=>showEditor(makeRow(companyName,head))}><Plus size={15}/>قرارداد جزء</button>}</div>
          <div className="clg-grid clg-heading"><span>ثبت داخلی / شماره اصلی</span><span>موضوع و طرف قرارداد</span><span>مبلغ اولیه</span><span>عملیات</span></div>
          {matches.map(r=><div key={r.id} className={"clg-grid clg-entry"+(!r.parentId?" clg-mother":"")}>
            <div><button type="button" className="clg-code" onClick={()=>card(r.id)}>{r.parentId?<ChevronLeft size={14}/>:null}<bdi dir="ltr">{r.internalNo||"بدون شماره"}</bdi></button>
              <small><bdi>{r.originalNo||"—"}</bdi></small></div>
            <div><div className="clg-topic">{!r.parentId&&<span className="clg-tag">اصلی</span>}{r.reserved&&<span className="clg-tag clg-reserved">رزرو</span>}
              {r.subject||(!r.reserved?"بدون موضوع":"")}</div><small>{r.reserved?"در انتظار تکمیل":r.parentId?"پیمانکار جزء · "+(r.contractor||"—"):"کارفرما · "+(r.employer||"—")}{r.contractType&&<> • <bdi>{describeType(r.contractType)}</bdi></>}</small></div>
            <div className="clg-amount"><bdi>{amountLabel(r)}</bdi>{r.start&&<small>شروع {persian(r.start)}</small>}</div>
            {actions(r)}
          </div>)}
        </article>;
      })}
    </>}
  </section>;
}
