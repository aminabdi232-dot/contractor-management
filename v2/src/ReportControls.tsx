import {usePreferences} from "./workspacePreferences";
import {useLearningOptions,LearningHint,viewChoices,formatChoices} from "./ModuleLearning";
import {useState,type ReactNode} from "react";
import {Download,SlidersHorizontal,ArrowUp,ArrowDown,GripVertical,List as ListIcon,Grid2X2,ChevronDown} from "lucide-react";
import {escapePdfHtml as esc,printTables,printTableStyle,openPdfPrintWindow} from "./pdfExport";
import {professionalWorkbook,reportTotals,reportCell,displayMoney,type ReportColumn,type ReportCell} from "./reportWorkbook";
export type {ReportColumn} from "./reportWorkbook";
export function columnWidth(key:string,widths:Record<string,number>){const width=widths[key]||(/^(title|subject|description)$/.test(key)?260:/^(parent_contract_id|contract_id)$/.test(key)?220:/^(contract_no|internal_no)$/.test(key)?145:0);return width?{minWidth:width,width}:undefined}
export function orderedColumns(columns:ReportColumn[],keys:string[]){
 return keys.map(k=>columns.find(c=>c.key===k)).filter((c):c is ReportColumn=>!!c);
}
export function useReportColumns(key:string,columns:ReportColumn[],defaults:string[],preferences:ReturnType<typeof usePreferences>){
 const [saved,setSaved]=useState<{key:string;values:string[]}|null>(null);
 const [sized,setSized]=useState<{key:string;values:Record<string,number>}|null>(null);
 let persisted:string[]|null=null,widths:Record<string,number>={};
 try{const raw=JSON.parse(preferences.getItem("eng-v2-columns:"+key)||"null");if(Array.isArray(raw))persisted=raw.filter(v=>typeof v==="string");const w=JSON.parse(preferences.getItem("eng-v2-widths:"+key)||"{}");if(w&&typeof w==="object")widths=Object.fromEntries(Object.entries(w).filter(([,v])=>typeof v==="number"&&v>=90&&v<=600)) as Record<string,number>}catch{}
 const current=saved?.key===key?saved.values:persisted||defaults;
 const visible=[...new Set(current.filter(k=>columns.some(c=>c.key===k)))];
 function setVisible(values:string[]){setSaved({key,values});try{preferences.setItem("eng-v2-columns:"+key,JSON.stringify(values))}catch{}}
 function setWidths(values:Record<string,number>){setSized({key,values});try{preferences.setItem("eng-v2-widths:"+key,JSON.stringify(values))}catch{}}
 return {preferenceKey:key,visible:visible.length?visible:defaults,setVisible,widths:sized?.key===key?sized.values:widths,setWidths,reset:()=>{setVisible(defaults);setWidths({})}};
}
function ColumnPicker({columns,selected,onChange,widths,setWidths,required=false}:{columns:ReportColumn[];selected:string[];onChange:(v:string[])=>void;widths?:Record<string,number>;setWidths?:(v:Record<string,number>)=>void;required?:boolean}){
 const [drag,setDrag]=useState("");
 const ordered=[...orderedColumns(columns,selected),...columns.filter(c=>!selected.includes(c.key))];
 const move=(from:string,to:number)=>{const a=selected.filter(k=>k!==from);a.splice(to,0,from);onChange(a)};
 return <div className="column-picker">{ordered.map(c=>{const i=selected.indexOf(c.key),active=i>=0;return <div className="column-picker-row" key={c.key} draggable={active} onDragStart={e=>{setDrag(c.key);e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",c.key)}} onDragEnd={()=>setDrag("")} onDragOver={e=>{if(active&&drag)e.preventDefault()}} onDrop={e=>{e.preventDefault();if(active&&drag&&selected.includes(drag))move(drag,i);setDrag("")}}>
 <GripVertical size={17} className={active?"column-grip":"column-grip disabled"}/><label><input type="checkbox" checked={active} disabled={required&&active&&selected.length===1} onChange={()=>onChange(active?selected.filter(k=>k!==c.key):[...selected,c.key])}/>{c.label}</label>
 {active&&<><button type="button" className="outline-button" disabled={i===0} aria-label={"بالا بردن "+c.label} onClick={()=>move(c.key,i-1)}><ArrowUp size={14}/></button><button type="button" className="outline-button" disabled={i===selected.length-1} aria-label={"پایین بردن "+c.label} onClick={()=>move(c.key,i+1)}><ArrowDown size={14}/></button>{setWidths&&<select aria-label={"عرض "+c.label} value={widths?.[c.key]||0} onChange={e=>{const next={...widths};if(+e.target.value)next[c.key]=+e.target.value;else delete next[c.key];setWidths(next)}}><option value="0">خودکار</option><option value="120">باریک</option><option value="200">متوسط</option><option value="320">عریض</option><option value="480">خیلی عریض</option></select>}</>}
 </div>})}</div>
}
type Props={preferenceKey:string;title:string;companyName:string;columns:ReportColumn[];visible:string[];setVisible:(v:string[])=>void;reset:()=>void;widths?:Record<string,number>;setWidths?:(v:Record<string,number>)=>void;all:any[];filtered:any[];disabled?:boolean};
export function ReportControls({preferenceKey,title,companyName,columns,visible,setVisible,reset,widths,setWidths,all,filtered,disabled}:Props){
 const preferences=usePreferences();
 const exportKey="eng-v2-export:"+preferenceKey;
 const lastExport=()=>{try{return JSON.parse(preferences.getItem(exportKey)||"{}")||{}}catch{return {}}};
 const [mode,setMode]=useState<"columns"|"export"|null>(null),[scope,setScope]=useState("filtered"),[columnMode,setColumnMode]=useState("visible"),[custom,setCustom]=useState<string[]>([]),[selected,setSelected]=useState<string[]>([]),[format,setFormat]=useState("xlsx"),[error,setError]=useState(""),[busy,setBusy]=useState(false),[search,setSearch]=useState("");
 const learnedFormat=useLearningOptions("export-format:"+title,"نوع خروجی "+title,formatChoices,true);
 const learnedColumn=useLearningOptions("first-column:"+title,"اولین ستون "+title,columns.map(c=>({value:c.key,label:c.label})),true);
 const applyColumn=(value:string)=>{const list=[value,...visible.filter(k=>k!==value)];setVisible(list);void learnedColumn.remember(value)};
 const subset=scope==="all"?all:scope==="selected"?all.filter(r=>selected.includes(r.id)):filtered;
 const chosen=columnMode==="all"?columns:orderedColumns(columns,columnMode==="visible"?visible:custom);
 const label=(r:any)=>String(r.title||r.name||r.display_name||r.subject||r.contract_no||r.bill_no||r.document_no||r.description||r.amendment_no||columns[0]?.value(r)||"رکورد");
 async function download(){
  if(!subset.length||!chosen.length)return;
  setBusy(true);setError("");
  try{
   const date=new Intl.DateTimeFormat("fa-IR-u-ca-persian",{dateStyle:"medium",timeZone:"Asia/Tehran"}).format(new Date());
   const totals=reportTotals(subset,chosen);

   if(format==="xlsx"||format==="raw"){
    const bytes=professionalWorkbook({company:companyName,title,date,scope:scope==="all"?"همه رکوردهای مجاز":scope==="selected"?"ردیف‌های انتخابی":"نتیجه فیلتر فعلی",raw:format==="raw",columns:chosen,records:subset});const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));const a=document.createElement("a");a.href=url;a.download=title.replace(/[\\/:*?"<>|]/g,"-")+".xlsx";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
   }else{
    const html='<style>@page reportList{size:A4 landscape;margin:12mm;@bottom-center{content:"صفحه " counter(page) " از " counter(pages);font:10pt "B Nazanin"}}.list-report{page:reportList;font-size:12pt}.list-report h1{font-size:18pt;margin:0;padding:0 0 3mm}.list-report td,.list-report th{padding:3px;overflow-wrap:anywhere;line-height:1.5}.list-report thead{display:table-header-group}.list-report tr{break-inside:avoid}.list-report th{background:#e8eef0}</style><article class="list-report"><h1>'+esc(companyName)+' — '+esc(title)+'</h1><p>'+esc(date)+' · تعداد: '+subset.length+'</p>' +printTableStyle+printTables(chosen.map(c=>c.label),subset.map(r=>chosen.map(c=>String(reportCell(c,r)??""))))+''+totals.map(([k,v])=>'<p>جمع '+esc(k)+': '+esc(displayMoney(v,k.slice(k.lastIndexOf("(")+1,-1)))+'</p>').join("")+'</article>';
    if(!await openPdfPrintWindow(title,html))throw new Error("پنجره چاپ باز نشد؛ اجازه بازشدن پنجره را فعال کنید.");
   }
   preferences.setItem(exportKey,JSON.stringify({format,columnMode,custom}));void learnedFormat.remember(format);setMode(null);
  }catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}
 }
 const toggle=(list:string[],key:string)=>list.includes(key)?list.filter(x=>x!==key):[...list,key];
 return <div className="report-controls"><button type="button" className="outline-button" disabled={disabled} onClick={()=>setMode(mode==="columns"?null:"columns")}><SlidersHorizontal size={16}/> ستون‌ها</button><button type="button" className="outline-button" disabled={disabled} onClick={()=>{setMode(mode==="export"?null:"export");const old=lastExport();setFormat(formatChoices.some(x=>x.value===old.format)?old.format:"xlsx");setColumnMode(["all","custom"].includes(old.columnMode)?old.columnMode:"visible");setCustom(Array.isArray(old.custom)?old.custom.filter((k:string)=>columns.some(c=>c.key===k)):visible);setSelected([]);setError("")}}><Download size={16}/> خروجی Excel / PDF</button>
 {mode&&<section className="report-options" aria-label={mode==="columns"?"شخصی‌سازی ستون‌ها":"تنظیم خروجی"}>
 {mode==="columns"?<><b>ستون‌های قابل نمایش</b><small>ترتیب ستون‌ها را با کشیدن یا دکمه‌های بالا و پایین تغییر دهید.</small><LearningHint first={learnedColumn.first} apply={applyColumn}/><ColumnPicker columns={columns} selected={visible} onChange={v=>{setVisible(v);if(v[0]&&v[0]!==visible[0])void learnedColumn.remember(v[0])}} widths={widths} setWidths={setWidths} required/><button type="button" className="outline-button" onClick={reset}>بازنشانی ستون‌ها</button></>:<>
 <div className="report-config"><label>محدوده<select value={scope} onChange={e=>setScope(e.target.value)}><option value="filtered">نتیجه فیلتر فعلی</option><option value="all">همه رکوردهای مجاز این بخش</option><option value="selected">انتخاب ردیف‌ها</option></select></label><label>ستون‌ها<select value={columnMode} onChange={e=>setColumnMode(e.target.value)}><option value="visible">ستون‌های نمایشی</option><option value="all">همه ستون‌ها</option><option value="custom">انتخاب دلخواه</option></select></label><label>نوع فایل<select value={format} onChange={e=>setFormat(e.target.value)}>{learnedFormat.ranked.map(o=><option key={o.value} value={o.value}>{o.label}{learnedFormat.first?.value===o.value?" — پیشنهاد سامانه":""}</option>)}</select></label></div>
 {scope==="selected"&&<><input aria-label="جستجوی ردیف خروجی" placeholder="جستجوی ردیف..." value={search} onChange={e=>setSearch(e.target.value)}/><button type="button" className="outline-button" onClick={()=>setSelected(filtered.map(r=>r.id))}>انتخاب نتیجه فیلتر</button><div className="report-checks report-rows">{all.filter(r=>label(r).includes(search)).map(r=><label key={r.id}><input type="checkbox" checked={selected.includes(r.id)} onChange={()=>setSelected(toggle(selected,r.id))}/>{label(r)}</label>)}</div></>}
 {columnMode==="custom"&&<ColumnPicker columns={columns} selected={custom} onChange={setCustom}/>}
 <small>{subset.length.toLocaleString("fa-IR")} ردیف · {chosen.length.toLocaleString("fa-IR")} ستون</small><button type="button" className="primary" disabled={busy||disabled||!subset.length||!chosen.length} onClick={()=>void download()}>دریافت خروجی</button>{error&&<p role="alert">{error}</p>}</>}
 <button type="button" className="outline-button" onClick={()=>setMode(null)}>بستن</button></section>}</div>
}

// Single reusable list for specialized workflows; never duplicates their records.
type ListProps={reportKey:string;title:string;companyName:string;columns:ReportColumn[];defaults:string[];all:any[];filtered:any[];actions?:(r:any)=>ReactNode;renderCard?:(r:any,columns:ReportColumn[])=>ReactNode;externalSearch?:boolean;defaultView?:"table"|"cards";empty?:ReactNode};
export function ReportList({reportKey,title,companyName,columns,defaults,all,filtered,actions,renderCard,externalSearch,defaultView="table",empty}:ListProps){
 const preferences=usePreferences();
 const prefs=useReportColumns(reportKey,columns,defaults,preferences);
 const [view,setView]=useState<"table"|"cards">(()=>{try{const s=preferences.getItem("eng-v2-view:"+reportKey);return s==="cards"||s==="table"?s:defaultView}catch{return defaultView}});
 const sortKey="eng-v2-sort:"+reportKey;
 const [filter,setFilter]=useState(""),[sort,setSort]=useState<{key:string;dir:number}|null>(()=>{try{const v=JSON.parse(preferences.getItem(sortKey)||"null");return v&&columns.some(c=>c.key===v.key)?v:null}catch{return null}}),[page,setPage]=useState(1);
 const matching=filtered.filter(r=>!filter||columns.some(c=>String(reportCell(c,r)).toLocaleLowerCase().includes(filter.toLocaleLowerCase())));
 const chosen=orderedColumns(columns,prefs.visible);
 const collator=new Intl.Collator("fa",{numeric:true});
 const sorted=sort?matching.slice().sort((a,b)=>{const c=columns.find(x=>x.key===sort.key);if(!c)return 0;const x=c.raw?.(a),y=c.raw?.(b);return sort.dir*(c.amount&&x!=null&&y!=null&&Number.isFinite(Number(x))&&Number.isFinite(Number(y))?Number(x)-Number(y):collator.compare(String(c.value(a)),String(c.value(b))))}):matching;
 const count=Math.max(1,Math.ceil(sorted.length/40)),p=Math.min(count,page),pageRows=sorted.slice((p-1)*40,p*40);
 const learnedView=useLearningOptions("report-view:"+title,"نوع نمایش "+title,viewChoices,true);
 const changeView=(v:"table"|"cards")=>{setView(v);void learnedView.remember(v);try{preferences.setItem("eng-v2-view:"+reportKey,v)}catch{}};
 return <><div className="toolbar report-toolbar">{!externalSearch&&<div className="searchbox"><input type="search" aria-label="جست‌وجو در فهرست" placeholder="جست‌وجو در فهرست…" value={filter} onChange={e=>{setFilter(e.target.value);setPage(1)}}/></div>}<div className="view-switch"><button type="button" className={view==="table"?"active":""} aria-label="نمایش جدولی" aria-pressed={view==="table"} onClick={()=>changeView("table")}><ListIcon size={17}/></button><button type="button" className={view==="cards"?"active":""} aria-label="نمایش کارتی" aria-pressed={view==="cards"} onClick={()=>changeView("cards")}><Grid2X2 size={17}/></button></div><LearningHint first={learnedView.first} apply={v=>changeView(v as "table"|"cards")}/><ReportControls title={title} companyName={companyName} columns={columns} {...prefs} all={all} filtered={sorted}/></div>
 {sorted.length?<div className="records-content">{view==="table"?<div className="table-card"><div className="table-scroll"><table><thead><tr>{chosen.map(c=><th key={c.key} style={columnWidth(c.key,prefs.widths)} scope="col" aria-sort={sort?.key===c.key?(sort.dir===1?"ascending":"descending"):"none"}><button type="button" className="sort-cell" onClick={()=>{const next={key:c.key,dir:sort?.key===c.key?-sort.dir:1};setSort(next);preferences.setItem(sortKey,JSON.stringify(next));setPage(1)}}>{c.label}{sort?.key===c.key?(sort.dir===1?<ArrowUp size={14}/>:<ArrowDown size={14}/>):<ChevronDown size={13}/>}</button></th>)}{actions&&<th>عملیات</th>}</tr></thead><tbody>{pageRows.map(r=><tr key={r.id}>{chosen.map(c=><td key={c.key} data-field={c.key}><span className={/status/.test(c.key)?"status-pill":undefined} data-state={r[c.key]}>{reportCell(c,r)}</span></td>)}{actions&&<td><div className="row-actions">{actions(r)}</div></td>}</tr>)}</tbody></table></div></div>:<div className="wide-contracts">{pageRows.map(r=>renderCard?<div key={r.id}>{renderCard(r,chosen)}</div>:<article className="record-card wide-contract" key={r.id}><div className="wc-body report-card-fields">{chosen.map(c=><div key={c.key}><small>{c.label}</small><b>{reportCell(c,r)}</b></div>)}</div>{actions&&<div className="wc-side"><div className="wc-actions">{actions(r)}</div></div>}</article>)}</div>}</div>:empty||<div className="empty-state"><b>موردی پیدا نشد.</b></div>}
 <div className="page-bar"><span>{sorted.length.toLocaleString("fa-IR")} مورد</span>{count>1&&<div><button disabled={p===1} onClick={()=>setPage(p-1)}>قبلی</button><span>{p} / {count}</span><button disabled={p===count} onClick={()=>setPage(p+1)}>بعدی</button></div>}</div></>
}
export function simpleColumn(key:string,label:string,transform?:(value:any,row:any)=>ReportCell,amount=false):ReportColumn{
 return {key,label,value:r=>transform?transform(r[key],r):r[key]==null?"—":typeof r[key]==="number"?r[key]:String(r[key]),amount,raw:r=>r[key],currency:r=>r.currency||"IRR"};
}
