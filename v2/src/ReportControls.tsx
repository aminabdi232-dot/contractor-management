import {useState} from "react";
import {Download,SlidersHorizontal} from "lucide-react";
import {escapePdfHtml as esc,openPdfPrintWindow} from "./pdfExport";
import {workbook,reportTotals,type ReportColumn,type ReportCell} from "./reportWorkbook";
export type {ReportColumn} from "./reportWorkbook";
export function useReportColumns(key:string,columns:ReportColumn[],defaults:string[]){
 const [saved,setSaved]=useState<{key:string;values:string[]}|null>(null);
 let persisted:string[]|null=null;
 try{const raw=JSON.parse(localStorage.getItem("eng-v2-columns:"+key)||"null");if(Array.isArray(raw))persisted=raw.filter(v=>typeof v==="string")}catch{}
 const current=saved?.key===key?saved.values:persisted||defaults;
 const visible=current.filter(k=>columns.some(c=>c.key===k));
 function setVisible(values:string[]){setSaved({key,values});try{localStorage.setItem("eng-v2-columns:"+key,JSON.stringify(values))}catch{}}
 return {visible:visible.length?visible:defaults,setVisible,reset:()=>setVisible(defaults)};
}
type Props={title:string;companyName:string;columns:ReportColumn[];visible:string[];setVisible:(v:string[])=>void;reset:()=>void;all:any[];filtered:any[];disabled?:boolean};
export function ReportControls({title,companyName,columns,visible,setVisible,reset,all,filtered,disabled}:Props){
 const [mode,setMode]=useState<"columns"|"export"|null>(null),[scope,setScope]=useState("filtered"),[columnMode,setColumnMode]=useState("visible"),[custom,setCustom]=useState<string[]>([]),[selected,setSelected]=useState<string[]>([]),[format,setFormat]=useState("xlsx"),[error,setError]=useState(""),[busy,setBusy]=useState(false),[search,setSearch]=useState("");
 const subset=scope==="all"?all:scope==="selected"?all.filter(r=>selected.includes(r.id)):filtered;
 const chosen=columnMode==="all"?columns:(columnMode==="visible"?visible:custom).map(k=>columns.find(c=>c.key===k)).filter((c):c is ReportColumn=>!!c);
 const label=(r:any)=>String(r.title||r.name||r.display_name||r.subject||r.contract_no||r.bill_no||r.document_no||r.description||r.amendment_no||columns[0]?.value(r)||"رکورد");
 async function download(){
  if(!subset.length||!chosen.length)return;
  setBusy(true);setError("");
  try{
   const date=new Intl.DateTimeFormat("fa-IR-u-ca-persian",{dateStyle:"medium",timeZone:"Asia/Tehran"}).format(new Date());
   const totals=reportTotals(subset,chosen);
   const data:ReportCell[][]=[[companyName],[title],["تاریخ",date],["تعداد",subset.length],chosen.map(c=>c.label),...subset.map(r=>chosen.map(c=>c.value(r))),...totals.map(([k,v])=>["جمع "+k,v])];
   if(format==="xlsx"){
    const bytes=workbook(data);const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));const a=document.createElement("a");a.href=url;a.download=title.replace(/[\\/:*?"<>|]/g,"-")+".xlsx";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
   }else{
    const html='<style>@page reportList{size:A4 landscape;margin:12mm;@bottom-center{content:"صفحه " counter(page) " از " counter(pages);font:10pt "B Nazanin"}}.list-report{page:reportList;font-size:12pt}.list-report h1{font-size:18pt;margin:0;padding:0 0 3mm}.list-report td,.list-report th{padding:3px;overflow-wrap:anywhere;line-height:1.5}.list-report thead{display:table-header-group}.list-report tr{break-inside:avoid}.list-report th{background:#e8eef0}</style><article class="list-report"><h1>'+esc(companyName)+' — '+esc(title)+'</h1><p>'+esc(date)+' · تعداد: '+subset.length+'</p><table><thead><tr>'+chosen.map(c=>'<th>'+esc(c.label)+'</th>').join("")+'</tr></thead><tbody>'+subset.map(r=>'<tr>'+chosen.map(c=>'<td>'+esc(c.value(r))+'</td>').join("")+'</tr>').join("")+'</tbody></table>'+totals.map(([k,v])=>'<p>جمع '+esc(k)+': '+esc(v)+'</p>').join("")+'</article>';
    if(!await openPdfPrintWindow(title,html))throw new Error("پنجره چاپ باز نشد؛ اجازه بازشدن پنجره را فعال کنید.");
   }
   setMode(null);
  }catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}
 }
 const move=(list:string[],key:string,delta:number)=>{const next=[...list],i=next.indexOf(key),j=i+delta;if(i>=0&&j>=0&&j<next.length){[next[i],next[j]]=[next[j],next[i]];setVisible(next)}};
 const toggle=(list:string[],key:string)=>list.includes(key)?list.filter(x=>x!==key):[...list,key];
 return <div className="report-controls"><button type="button" className="outline-button" disabled={disabled} onClick={()=>setMode(mode==="columns"?null:"columns")}><SlidersHorizontal size={16}/> ستون‌ها</button><button type="button" className="outline-button" disabled={disabled} onClick={()=>{setMode(mode==="export"?null:"export");setCustom(visible);setSelected([]);setError("")}}><Download size={16}/> خروجی Excel / PDF</button>
 {mode&&<section className="report-options" aria-label={mode==="columns"?"شخصی‌سازی ستون‌ها":"تنظیم خروجی"}>
 {mode==="columns"?<><b>ستون‌های قابل نمایش</b><div className="report-checks">{[...visible,...columns.map(c=>c.key).filter(k=>!visible.includes(k))].map(k=>{const c=columns.find(x=>x.key===k)!;const i=visible.indexOf(k);return <div key={k} style={{display:"flex",alignItems:"center",gap:6}}><label><input type="checkbox" checked={i>=0} disabled={visible.length===1&&i>=0} onChange={()=>setVisible(toggle(visible,k))}/>{c.label}</label>{i>=0&&<><button type="button" aria-label={"جلو بردن "+c.label} disabled={i===0} onClick={()=>move(visible,k,-1)}>↑</button><button type="button" aria-label={"عقب بردن "+c.label} disabled={i===visible.length-1} onClick={()=>move(visible,k,1)}>↓</button></>}</div>})}</div><button type="button" className="outline-button" onClick={reset}>بازنشانی ستون‌ها</button></>:<>
 <div className="report-config"><label>محدوده<select value={scope} onChange={e=>setScope(e.target.value)}><option value="filtered">نتیجه فیلتر فعلی</option><option value="all">همه رکوردهای مجاز این بخش</option><option value="selected">انتخاب ردیف‌ها</option></select></label><label>ستون‌ها<select value={columnMode} onChange={e=>setColumnMode(e.target.value)}><option value="visible">ستون‌های نمایشی</option><option value="all">همه ستون‌ها</option><option value="custom">انتخاب دلخواه</option></select></label><label>نوع فایل<select value={format} onChange={e=>setFormat(e.target.value)}><option value="xlsx">Excel (.xlsx)</option><option value="pdf">PDF (چاپ و ذخیره)</option></select></label></div>
 {scope==="selected"&&<><input aria-label="جستجوی ردیف خروجی" placeholder="جستجوی ردیف..." value={search} onChange={e=>setSearch(e.target.value)}/><button type="button" className="outline-button" onClick={()=>setSelected(filtered.map(r=>r.id))}>انتخاب نتیجه فیلتر</button><div className="report-checks report-rows">{all.filter(r=>label(r).includes(search)).map(r=><label key={r.id}><input type="checkbox" checked={selected.includes(r.id)} onChange={()=>setSelected(toggle(selected,r.id))}/>{label(r)}</label>)}</div></>}
 {columnMode==="custom"&&<div className="report-checks">{columns.map(c=><label key={c.key}><input type="checkbox" checked={custom.includes(c.key)} onChange={()=>setCustom(toggle(custom,c.key))}/>{c.label}</label>)}</div>}
 <small>{subset.length.toLocaleString("fa-IR")} ردیف · {chosen.length.toLocaleString("fa-IR")} ستون</small><button type="button" className="primary" disabled={busy||disabled||!subset.length||!chosen.length} onClick={()=>void download()}>دریافت خروجی</button>{error&&<p role="alert">{error}</p>}</>}
 <button type="button" className="outline-button" onClick={()=>setMode(null)}>بستن</button></section>}</div>
}

// Specialized workflow panels can render their authorized records as a configurable
// companion list without changing the existing editors or signed-document controls.
export function ReportList({reportKey,title,companyName,columns,defaults,all,filtered}:{reportKey:string;title:string;companyName:string;columns:ReportColumn[];defaults:string[];all:any[];filtered:any[]}){
 const prefs=useReportColumns(reportKey,columns,defaults);
 const [show,setShow]=useState(false),[filter,setFilter]=useState("");
 const matching=filtered.filter(r=>!filter||columns.some(c=>String(c.value(r)).toLocaleLowerCase().includes(filter.toLocaleLowerCase())));
 const chosen=prefs.visible.map(k=>columns.find(c=>c.key===k)).filter((c):c is ReportColumn=>!!c);
 return <><input type="search" aria-label="فیلتر گزارش" placeholder="فیلتر گزارش بر اساس اطلاعات ردیف" value={filter} onChange={e=>setFilter(e.target.value)}/><ReportControls title={title} companyName={companyName} columns={columns} {...prefs} all={all} filtered={matching}/><button type="button" className="outline-button" onClick={()=>setShow(v=>!v)}>{show?"بستن جدول":"نمایش جدول شخصی‌سازی‌شده"}</button>{show&&<div className="table-scroll"><table><thead><tr>{chosen.map(c=><th key={c.key}>{c.label}</th>)}</tr></thead><tbody>{matching.map(r=><tr key={r.id}>{chosen.map(c=><td key={c.key}>{c.value(r)}</td>)}</tr>)}</tbody></table></div>}</>
}
export function simpleColumn(key:string,label:string,transform?:(value:any,row:any)=>ReportCell,amount=false):ReportColumn{
 return {key,label,value:r=>transform?transform(r[key],r):r[key]==null?"—":typeof r[key]==="number"?r[key]:String(r[key]),amount,raw:r=>r[key],currency:r=>r.currency||"IRR"};
}
