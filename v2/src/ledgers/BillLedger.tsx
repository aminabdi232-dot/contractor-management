import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Check, ChevronDown, ChevronUp, ClipboardList, Pencil, Plus, Printer, Search, Trash2, X } from "lucide-react";
import type { BillEntry, LedgerProps } from "./types";
import { billDate, billIndex, billText, calculateBills, digits, safeAmount, type BillKind, type BillResult } from "./billMath";
import "./bills.css";

type Props=LedgerProps<BillEntry> & {
  initialKind?:BillKind;
  allowedKinds?:BillKind[];
  permissions?:Partial<Record<BillKind,Pick<LedgerProps<BillEntry>,"canCreate"|"canUpdate"|"canDelete">>>;
};
const kinds:BillKind[]=["work","adjustment"];
const formatter=new Intl.NumberFormat("fa-IR",{maximumFractionDigits:8});
const money=(n:number|null)=>n==null?"—":safeAmount(n)==null?"خارج از محدودهٔ دقیق":formatter.format(n);
const fa=(s:string|number)=>String(s).replace(/[0-9]/g,x=>"۰۱۲۳۴۵۶۷۸۹"[+x]);
const title=(k:BillKind)=>k==="work"?"کارکرد":"تعدیل";
const label=(r:BillEntry)=> (r.kind==="work"?"صورت‌وضعیت ":"تعدیل ")+fa(r.no);
const date=(v:string)=>v?fa(v):"—";
const unique=(items:string[])=>[...new Set(items.filter(Boolean))];
function blank(block:string,kind:BillKind,no:number):BillEntry {
  return {id:"",block,kind,no,related:"",start:"",end:"",sent:"",notified:"",claimed:null,approved:null,formulaApproval:false,status:"پیش‌نویس",paymentDate:"",paid:null,materials:null};
}
type MoneyKey="claimed"|"approved"|"paid"|"materials";
type DateKey="start"|"end"|"sent"|"notified"|"paymentDate";
const dates:Record<DateKey,string>={start:"از تاریخ",end:"تا تاریخ",sent:"تاریخ ارسال",notified:"تاریخ ابلاغ",paymentDate:"تاریخ پرداخت"};
const amounts:Record<MoneyKey,string>={claimed:"ادعایی تجمعی",approved:"تأییدی تجمعی",paid:"خالص پرداخت دوره",materials:"مصالح پای‌کار تأییدی"};
function Editor({initial,blocks,statuses,rows,save,close}:{
  initial:BillEntry; blocks:string[];statuses:string[];rows:BillEntry[];save:(r:BillEntry)=>void;close:()=>void;
}) {
  const [draft,setDraft]=useState(initial);
  const [values,setValues]=useState<Record<MoneyKey,string>>({claimed:String(initial.claimed??""),approved:String(initial.approved??""),paid:String(initial.paid??""),materials:String(initial.materials??"")});
  const [error,setError]=useState("");
  const [dirty,setDirty]=useState(false);
  const [statusVerified,verifyStatus]=useState(false);
  const patch=(p:Partial<BillEntry>)=>{setDraft(v=>({...v,...p}));setError("");};
  const cancel=()=>{if(!dirty||window.confirm("تغییرات ثبت‌نشده این فرم کنار گذاشته شود؟"))close();};
  function submit() {
    const item={...draft,block:draft.block.trim(),related:draft.related.trim(),status:draft.status.trim()};
    if(!billText(item.block) || !Number.isSafeInteger(item.no)||item.no<1||item.no>=1e9) return setError("نام بلوک و شماره صحیح و مثبت حداکثر ۹ رقمی را وارد کنید.");
    if(rows.some(r=>r.id!==item.id && billIndex(r)===billIndex(item))) return setError("این شماره در همین بلوک و نوع قبلاً ثبت شده است.");
    for(const k of Object.keys(dates) as DateKey[]){
      if(item[k].trim()&&!billDate(item[k]))return setError(dates[k]+" معتبر نیست. تاریخ شمسی را مانند ۱۴۰۵/۰۱/۰۱ وارد کنید.");
      item[k]=billDate(item[k]);
    }
    if(item.start && item.end && item.start>item.end) return setError("تاریخ پایان دوره نباید قبل از شروع آن باشد.");
    for(const k of Object.keys(amounts) as MoneyKey[]) {
      const v=values[k];
      if(v && (!/^-?\d+$/.test(v) || !Number.isSafeInteger(Number(v)))) return setError(amounts[k]+" را به صورت عدد صحیح ریالی و حداکثر در محدوده مجاز وارد کنید.");
      item[k]=v?Number(v):null;
    }
    if(item.approved==null) item.formulaApproval=false;
    item.warnings=initial.warnings?.filter(s=>!((statusVerified||item.status!==initial.status)&&s.startsWith("وضعیت از فرمول")) &&
      !(s.startsWith("تاریخ ")&&s.includes("با فایل اصلی تطبیق دهید")));
    save({...item,id:item.id||crypto.randomUUID()});
  }
  function dateInput(k:DateKey){
    return <label key={k}>{dates[k]}<input dir="ltr" value={fa(draft[k])} placeholder="۱۴۰۵/۰۱/۰۱" onChange={e=>patch({[k]:digits(e.target.value)})}/></label>;
  }
  function amountInput(k:MoneyKey){
    return <label key={k}>{amounts[k]}<input dir="ltr" inputMode="text" value={fa(values[k].replace(/\B(?=(\d{3})+(?!\d))/g,"٬"))} placeholder="ثبت نشده" onChange={e=>{
      const v=digits(e.target.value).replace(/[٬,\s\u200e\u200f]/g,"").replace(/−/g,"-");
      setValues(prev=>({...prev,[k]:v}));setError("");
    }}/></label>;
  }
  return <form className="blg-editor" onChange={()=>setDirty(true)} onSubmit={e=>{e.preventDefault();submit();}}>
    <div className="blg-flex"><strong>{initial.id?"ویرایش":"ثبت"} {title(initial.kind)}</strong><button type="button" className="blg-icon" onClick={cancel} aria-label="بستن فرم"><X size={17}/></button></div>
    <div className="blg-fields">
      <label>بلوک<input autoFocus list="blg-blocks" placeholder="نام یا کد بلوک" value={draft.block} onChange={e=>patch({block:e.target.value})}/><datalist id="blg-blocks">{blocks.map(b=><option key={b} value={b}/>)}</datalist></label>
      <label>شماره {title(draft.kind)}<input inputMode="numeric" value={draft.no?fa(draft.no):""} onChange={e=>{const s=digits(e.target.value);if(/^\d{0,9}$/.test(s))patch({no:Number(s)});}}/></label>
      {draft.kind==="work"?<>{dateInput("start")}{dateInput("end")}</>:<label>شماره کارکرد مرتبط<input value={fa(draft.related)} placeholder="یک شماره یا بازه" onChange={e=>patch({related:digits(e.target.value)})}/></label>}
      {dateInput("sent")}{dateInput("notified")}
      <label>آخرین وضعیت<input list="blg-statuses" value={draft.status} onChange={e=>patch({status:e.target.value})}/><datalist id="blg-statuses">{unique([...statuses,"پیش‌نویس","ارسال شده","در حال بررسی","تأیید کارفرما","برگشت برای اصلاح"]).map(s=><option key={s} value={s}/>)}</datalist></label>
      {dateInput("paymentDate")}
    </div>
    <p>مبالغ به ریال وارد شوند. برای مبلغ نامشخص فیلد را خالی بگذارید. مبلغ دوره از تفاضل دو مبلغ تجمعی محاسبه می‌شود.</p>
    <div className="blg-fields">{amountInput("claimed")}{amountInput("approved")}{draft.kind==="work"&&amountInput("materials")}{amountInput("paid")}</div>
    {initial.formulaApproval&&<label className="blg-confirm"><input type="checkbox" checked={!draft.formulaApproval} onChange={e=>patch({formulaApproval:!e.target.checked})}/> مبلغ تأییدیِ فرمولی را با سند ابلاغ تطبیق داده‌ام.</label>}
    {initial.warnings?.some(s=>s.startsWith("وضعیت از فرمول"))&&draft.status===initial.status&&<label className="blg-confirm"><input type="checkbox" checked={statusVerified} onChange={e=>verifyStatus(e.target.checked)}/> وضعیت برگرفته از فرمول را با سند ابلاغ تطبیق داده‌ام.</label>}
    {error&&<div role="alert" className="blg-error">{error}</div>}
    <div className="blg-buttons"><button className="blg-btn blg-primary" type="submit"><Check size={16}/>ثبت در فهرست</button><button type="button" className="blg-btn" onClick={cancel}>انصراف</button></div>
  </form>;
}

function Details({result:b}:{result:BillResult}) {
  const r=b.row;
  const cells=[
    ["ارسال",date(r.sent)],["ابلاغ",date(r.notified)],["تاریخ پرداخت",date(r.paymentDate)],
    ["خالص پرداخت دوره",money(r.paid)],["پرداخت‌های ثبت‌شده تا این ردیف",money(b.paidTotal)],
    ["مبدأ ثبت",r.source||"ورود دستی"],["مبنای مبلغ تأییدی",r.approved==null?"ثبت نشده":r.formulaApproval?"فرمول فایل":b.confirmed?"مبلغ و ابلاغ ثبت شده":"نیازمند بررسی"],
    ...(r.kind==="work"?[["پای‌کار تأییدی",money(r.materials)],["تجمعی بدون پای‌کار",money(b.withoutTotal)],["دوره بدون پای‌کار",money(b.withoutPeriod)]]:[["کارکرد مرتبط",fa(r.related||"—")]])
  ];
  return <div className="blg-details"><dl>{cells.map(([k,v])=><div key={k}><dt>{k}</dt><dd><bdi>{v}</bdi></dd></div>)}</dl>
    {!!b.issues.length&&<ul>{b.issues.map(x=><li key={x}>{x}</li>)}</ul>}
  </div>;
}

export function BillLedger(props:Props){
  const {rows,onChange,notify,allowedKinds=kinds}=props;
  const [choice,choose]=useState<BillKind>(props.initialKind||"work");
  const kind=allowedKinds.includes(choice)?choice:allowedKinds[0];
  const access=props.permissions?.[kind]??props;
  const [selected,setSelected]=useState("");
  const [search,setSearch]=useState("");
  const [status,setStatus]=useState("");
  const [filter,setFilter]=useState("");
  const [current,expand]=useState("");
  const [editor,setEditor]=useState<BillEntry|null>(null);
  useEffect(()=>{props.onEditing?.(!!editor)},[editor,props.onEditing]);
  const available=useMemo(()=>rows.filter(r=>allowedKinds.includes(r.kind)),[rows,allowedKinds]);
  const blocks=useMemo(()=>[...new Map(available.map(r=>[billText(r.block),r.block])).values()],[available]);
  const block=blocks.find(b=>billText(b)===billText(selected))||blocks[0]||"";
  const subset=available.filter(r=>billText(r.block)===billText(block));
  const projectName=subset.find(r=>r.projectName)?.projectName;
  const series=useMemo(()=>calculateBills(available.filter(r=>r.kind===kind && billText(r.block)===billText(block))),[available,block,kind]);
  const statuses=unique(series.map(b=>b.row.status));
  const term=billText(search).replace(/[٬,]/g,"");
  const visible=series.filter(b=>{
    const r=b.row;
    if(status&&status!==r.status)return false;
    if(filter==="pending"&&b.confirmed)return false;
    if(filter==="review"&&!b.issues.length)return false;
    if(filter==="paid"&&!(r.paid!=null&&r.paid!==0))return false;
    if(filter==="missing"&&r.paid!=null)return false;
    if(filter==="notice"&&billDate(r.notified))return false;
    return !term||[label(r),r.no,r.related,r.start,r.end,r.sent,r.notified,r.paymentDate,r.status,r.source,r.claimed,r.approved,r.paid,r.materials].some(v=>v!=null&&billText(String(v)).includes(term));
  });
  const reset=()=>{setStatus("");setFilter("");setSearch("");expand("");};
  const latest=visible.at(-1),confirmed=visible.filter(x=>x.confirmed).at(-1);
  const payments=visible.filter(x=>x.row.paid!=null);
  const summary=[
    ["آخرین ادعای تجمعی",money(latest?.row.claimed??null),latest?label(latest.row):"بدون ردیف"],
    ["آخرین تأییدی مستند",money(confirmed?.row.approved??null),confirmed?label(confirmed.row):"مبلغ مستقل و ابلاغ لازم است"],
    ["جمع خالص پرداخت ثبت‌شده",money(payments.length?payments.reduce((sum,b)=>safeAmount(sum+b.row.paid!)??NaN,0):null),fa(payments.length)+" ردیف دارای مبلغ"],
    kind==="work"?["تأییدی بدون پای‌کار",money(confirmed?.withoutTotal??null),confirmed?"پای‌کار "+money(confirmed.row.materials):"بدون مبلغ مستند"]:
      ["تعدیل بدون ابلاغ",fa(visible.filter(b=>!billDate(b.row.notified)).length),"از "+fa(visible.length)+" ردیف نمایش‌داده‌شده"]
  ];
  const open=(row:BillEntry)=>{setEditor(row);expand("");};
  const save=(item:BillEntry)=>{
    if(!editor||editor.kind!==kind||!(editor.id?access.canUpdate:access.canCreate))return;
    if(editor.id&&!rows.includes(editor)){notify("فهرست تغییر کرده است. ویرایش را دوباره باز کنید.");return;}
    item.projectName=available.find(r=>billText(r.block)===billText(item.block)&&r.projectName)?.projectName;
    if(onChange(editor.id?rows.map(r=>r.id===item.id?item:r):[...rows,item])===false)return;
    setSelected(item.block);reset();setEditor(null);expand(item.id);
  };
  const remove=(r:BillEntry)=>{
    if(!access.canDelete || r.kind!==kind) return;
    if(window.confirm("«"+label(r)+"» از بلوک «"+r.block+"» حذف شود؟ مبالغ دوره‌های مرتبط دوباره محاسبه می‌شوند.")){
      onChange(rows.filter(x=>x.id!==r.id));expand("");
    }
  };
  if(!kind)return <div className="blg-empty">دسترسی به این دفتر فعال نیست.</div>;
  const editing=editor && editor.kind===kind && (editor.id?access.canUpdate:access.canCreate);
  return <section className="blg-root" dir="rtl" aria-label="صورت‌وضعیت‌ها و تعدیل‌ها">
    {projectName&&<div className="blg-project-name">{projectName}</div>}
    <div className="blg-print">گزارش {title(kind)} · بلوک <bdi>{block}</bdi> · {fa(visible.length)} ردیف · مبالغ به ریال</div>
    <div className="blg-flex blg-controls">
      <div className="blg-buttons">
        <label className="blg-block">بلوک<select aria-label="انتخاب بلوک" disabled={!!editing||!blocks.length} value={block} onChange={e=>{setSelected(e.target.value);reset();}}>
          {!blocks.length&&<option value="">هنوز ثبت نشده</option>}{blocks.map(b=><option key={b}>{b}</option>)}
        </select></label>
        <div className="blg-tabs">{allowedKinds.map(k=><button type="button" key={k} aria-pressed={kind===k} disabled={!!editing} onClick={()=>{choose(k);reset();}}>{title(k)} <span>{fa(subset.filter(r=>r.kind===k).length)}</span></button>)}</div>
      </div>
      <div className="blg-buttons">
        <button type="button" className="blg-btn" disabled={!visible.length||!!editing} onClick={()=>window.print()}><Printer size={16}/>چاپ گزارش</button>
        {access.canCreate&&<button type="button" className="blg-btn blg-primary" disabled={!!editing} onClick={()=>open(blank(block,kind,(series.at(-1)?.row.no||0)+1))}><Plus size={17}/>{title(kind)} جدید</button>}
      </div>
    </div>
    {editing&&editor&&<Editor initial={editor} blocks={blocks} statuses={statuses} rows={available} save={save} close={()=>setEditor(null)}/>}
    <div className="blg-summary">{summary.map(([key,v,sub])=><div key={key}><span>{key}</span><strong><bdi dir="ltr">{v}</bdi></strong><small>{sub}</small></div>)}</div>
    <div className="blg-flex blg-filters">
      <div className="blg-buttons">
        <label className="blg-search"><Search size={16}/><input aria-label="جست‌وجو در صورت‌وضعیت‌ها" placeholder="شماره، تاریخ یا مبلغ…" value={search} onChange={e=>setSearch(e.target.value)}/></label>
        <select aria-label="وضعیت" value={status} onChange={e=>setStatus(e.target.value)}><option value="">همه وضعیت‌ها</option>{statuses.map(s=><option key={s}>{s}</option>)}</select>
        <select aria-label="فیلتر بررسی" value={filter} onChange={e=>setFilter(e.target.value)}>
          <option value="">همه ردیف‌ها</option><option value="review">نیازمند بررسی ({fa(series.filter(b=>b.issues.length).length)})</option>
          <option value="pending">بدون تأیید مستند ({fa(series.filter(b=>!b.confirmed).length)})</option>
          <option value="notice">بدون تاریخ ابلاغ</option><option value="paid">دارای پرداخت</option><option value="missing">بدون مبلغ پرداخت</option>
        </select>
        {(status||search||filter)&&<button type="button" className="blg-icon" aria-label="پاک کردن فیلترها" onClick={reset}><X size={16}/></button>}
      </div>
      <small role="status">{fa(visible.length)} از {fa(series.length)} ردیف · مبالغ به ریال</small>
    </div>
    {visible.length?<div className="blg-list" role="region" aria-label="جدول مبالغ" tabIndex={0}><table aria-label={"فهرست "+title(kind)+" بلوک "+block}>
      <thead><tr><th scope="col">شماره و وضعیت</th><th scope="col">{kind==="work"?"دوره کارکرد":"کارکرد مرتبط"}</th><th scope="col">ارسال / ابلاغ</th><th scope="col">ادعایی<small>تجمعی / دوره</small></th><th scope="col">تأییدی<small>تجمعی / دوره</small></th>
        {kind==="work"&&<th scope="col">بدون پای‌کار<small>تجمعی / دوره</small></th>}<th scope="col">خالص پرداخت<small>مبلغ / تاریخ</small></th><th className="blg-actions" scope="col">عملیات</th></tr></thead>
      {visible.map(b=>{
        const r=b.row,opened=r.id===current;
        const toggle=()=>expand(opened?"":r.id);
        return <tbody key={r.id}>
          <tr data-open={opened}>
            <td><button type="button" className="blg-link" onClick={toggle} aria-expanded={opened}>{label(r)} {opened?<ChevronUp size={14}/>:<ChevronDown size={14}/>}</button>
              <small className={b.confirmed?"blg-good":""}>{r.status||"وضعیت ثبت نشده"}</small>
              {!!b.issues.length&&<button type="button" className="blg-warn" aria-expanded={opened} title={b.issues.join(" · ")} onClick={toggle}><AlertCircle size={12}/>{fa(b.issues.length)} مورد بررسی</button>}</td>
            <td data-label={kind==="work"?"دورهٔ کارکرد":"کارکرد مرتبط"}>{kind==="work"?<><bdi dir="ltr">{date(r.start)}</bdi><small dir="ltr">{date(r.end)}</small></>:fa(r.related||"—")}</td>
            <td data-label="ارسال / ابلاغ"><bdi dir="ltr">{date(r.sent)}</bdi><small dir="ltr">{date(r.notified)}</small></td>
            <td data-label="ادعایی تجمعی / دوره"><bdi dir="ltr">{money(r.claimed)}</bdi><small dir="ltr">{money(b.claimedPeriod)}</small></td>
            <td data-label="تأییدی تجمعی / دوره"><bdi dir="ltr">{money(r.approved)}{!b.confirmed&&r.approved!=null?" *":""}</bdi><small dir="ltr">{money(b.approvedPeriod)}{!b.periodConfirmed&&b.approvedPeriod!=null?" *":""}</small></td>
            {kind==="work"&&<td data-label="بدون پای‌کار / دوره"><bdi dir="ltr">{money(b.withoutTotal)}{!b.confirmed&&b.withoutTotal!=null?" *":""}</bdi><small dir="ltr">{money(b.withoutPeriod)}{!b.periodConfirmed&&b.withoutPeriod!=null?" *":""}</small><small>پای‌کار {money(r.materials)}</small></td>}
            <td data-label="خالص پرداخت / تاریخ"><bdi dir="ltr">{money(r.paid)}</bdi><small dir="ltr">{date(r.paymentDate)}</small></td>
            <td className="blg-actions"><div className="blg-buttons">
              <button type="button" className="blg-icon" aria-label={"مشاهده "+label(r)} title="مشاهده جزئیات" aria-expanded={opened} onClick={toggle}><ClipboardList size={16}/></button>
              {access.canUpdate&&<button type="button" className="blg-icon" disabled={!!editing} aria-label={"ویرایش "+label(r)} title="ویرایش" onClick={()=>{open(r);document.querySelector(".blg-root")?.scrollIntoView({block:"start"});}}><Pencil size={15}/></button>}
              {access.canDelete&&<button type="button" className="blg-icon blg-danger" disabled={!!editing} aria-label={"حذف "+label(r)} title="حذف" onClick={()=>remove(r)}><Trash2 size={15}/></button>}
            </div></td>
          </tr>
          {opened&&<tr><td colSpan={kind==="work"?8:7}><Details result={b}/></td></tr>}
        </tbody>;
      })}
    </table></div>:<div className="blg-empty"><ClipboardList size={24}/>{series.length?"ردیفی با این فیلترها پیدا نشد.":"هنوز ردیفی برای این بخش ثبت نشده است."}</div>}
    <div className="blg-note">خلاصه مربوط به ردیف‌های نمایان است. محاسبه دوره با ردیف قبلی همان بلوک و نوع انجام می‌شود. «—» یعنی داده کافی نیست. مبالغ ستاره‌دار نیاز به بررسی دارند و در خلاصه تأییدی منظور نشده‌اند.</div>
  </section>;
}
