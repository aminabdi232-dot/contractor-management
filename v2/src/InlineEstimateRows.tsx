import {useMemo,useState,useEffect} from "react";
import {EstimateTable} from "./EstimateTable";
import {chapterTitle,isEstimateRow} from "./estimateBook";
import {amount,matchesCode,money,normal,unitKey,type EstimateLine,type PriceBook,type PriceRow} from "./priceBooks";
import {rowHint} from "./EstimateRowEditor";

type Draft={book:string;chapter:string;code:string;query:string;quantity:string};
type Props={lines:EstimateLine[];visible:EstimateLine[];books:PriceBook[];disciplines:string[];pool:PriceRow[];companyId:string;
 loadCatalog:(code:string)=>Promise<PriceRow[]>;onChoose:(id:string,row:PriceRow,quantity?:string)=>void;
 onStar:(id:string)=>void;onRemove:(id:string)=>void};
export function InlineEditor({line,index,disciplines,books,pool,loadCatalog,onChoose,onCancel}:Pick<Props,"disciplines"|"books"|"pool"|"loadCatalog"|"onChoose">&{line:EstimateLine;index:number;onCancel:()=>void}){

 const [extra,setExtra]=useState<Record<string,PriceRow[]>>({});
 const [errors,setErrors]=useState<Record<string,string>>({});
 async function load(book:string){
  if(!book||extra[book]||pool.some(r=>r.discipline===book))return;
  setErrors(old=>({...old,[book]:""}));
  try{const data=await loadCatalog(book);setExtra(old=>({...old,[book]:data}))}
  catch{setErrors(old=>({...old,[book]:"فهرست دریافت نشد"}))}
 }
 const catalogs=useMemo(()=>{
  const map=new Map<string,PriceRow[]>();
  for(const row of pool){
   if(!isEstimateRow(row))continue;
   if(!map.has(row.discipline))map.set(row.discipline,[]);
   map.get(row.discipline)!.push(row);
  }
  for(const [book,rows] of Object.entries(extra))map.set(book,rows.filter(isEstimateRow));
  return map;
 },[pool,extra]);

  const hint=rowHint(line,disciplines);
  const book=line.selected?.discipline||(hint&&disciplines.includes(hint.discipline)?hint.discipline:disciplines[0]||"");
  const [draft,setDraft]=useState<Draft>({book,chapter:line.selected?.code.slice(0,2)||"",code:"",query:"",quantity:""});
  useEffect(()=>{void load(draft.book)},[draft.book]);
  const patch=(change:Partial<Draft>)=>setDraft(old=>({...old,...change}));
  const rows=catalogs.get(draft.book)||[];
  const chapters=[...new Set(rows.map(r=>r.code.slice(0,2)))].sort();
  const q=normal(draft.query);
  const choices=rows.filter(r=>(!draft.chapter||r.code.startsWith(draft.chapter))&&(!q||matchesCode(q,r.code)||r.code.includes(q)||normal(r.description).includes(q)));
  const exact=q?choices.filter(r=>matchesCode(q,r.code)):[];
  const chosen=draft.code?choices.find(r=>r.code===draft.code):exact.length===1?exact[0]:undefined;
  const convert=chosen&&unitKey(chosen.unit)!==unitKey(line.unit);
  const alternatives=line.candidates.filter(({row})=>isEstimateRow(row)&&!(line.selected?.code===row.code&&line.selected.discipline===row.discipline));
  function apply(row:PriceRow){
   if(convert&&!confirm("واحد و مقدار این ردیف تغییر کند؟"))return;
   onChoose(line.id,row,convert?draft.quantity:undefined);
   onCancel();
  }
  const fields={
   discipline:<><select aria-label={"رشته ردیف "+index} value={draft.book} onChange={e=>{const book=e.target.value;patch({book,chapter:"",query:"",code:"",quantity:""})}}>
   <option value="">انتخاب رشته</option>{books.filter(b=>b.status==="available").map(b=><option key={b.code} value={b.code}>{b.name}</option>)}</select>
   {errors[draft.book]&&<button onClick={()=>void load(draft.book)}>{errors[draft.book]}، تلاش مجدد</button>}</>,
   chapter:<><select aria-label={"فصل ردیف "+index} value={draft.chapter} disabled={!rows.length} onChange={e=>patch({chapter:e.target.value,code:"",query:"",quantity:""})}><option value="">همه فصل‌ها</option>{chapters.map(c=><option key={c} value={c}>{c} ـ {chapterTitle(draft.book,c)}</option>)}</select>
   {hint?.discipline===draft.book&&hint.chapters.length>0&&<small>پیشنهاد فصل {hint.chapters.join("، ")}</small>}</>,
   item:<><input aria-label={"جست‌وجوی آیتم ردیف "+index} value={draft.query} placeholder="شماره آیتم یا شرح" onChange={e=>patch({query:e.target.value,quantity:"",code:""})}/>
   <select aria-label={"آیتم ردیف "+index} value={chosen?.code||""} disabled={!choices.length} onChange={e=>patch({code:e.target.value,quantity:""})}><option value="">{choices.length?"انتخاب آیتم":"نتیجه‌ای نیست"}</option>{choices.slice(0,120).map(r=><option key={r.code} value={r.code}>{r.code} ـ {r.description} ({r.unit})</option>)}{chosen&&!choices.slice(0,120).includes(chosen)&&<option value={chosen.code}>{chosen.code}</option>}</select>
   {chosen?<small>{chosen.description} · {chosen.unit} · {chosen.price===null?"بدون قیمت":money(chosen.price)+" ریال"}</small>:choices.length>120&&<small>۱۲۰ مورد اول نمایش داده شده. برای محدود کردن نتایج، فصل یا شرح را وارد کنید.</small>}
   {convert&&<label>مقدار معادل ({chosen.unit})<input inputMode="decimal" value={draft.quantity} onChange={e=>patch({quantity:e.target.value})}/></label>}</>,
   action:<button className="primary" disabled={!chosen||!!convert&&amount(draft.quantity,"1")===null} onClick={()=>{if(chosen)apply(chosen)}}>اعمال ردیف</button>
  };
 return <div className="estimate-inline-editor" onKeyDown={e=>{if(e.key==="Escape")onCancel()}}>
  <strong>اصلاح ردیف {index.toLocaleString("fa-IR")} · {line.description} · {money(line.quantity)} {line.unit} {line.selected&&<b dir="ltr">{line.selected.code}</b>}</strong>
  {!!alternatives.length&&<section className="estimate-alternatives" aria-label="پیشنهادهای فهرست بها">
   {alternatives.map(({row})=><button type="button" key={row.discipline+":"+row.code} aria-pressed={chosen?.code===row.code&&chosen.discipline===row.discipline}
    onClick={()=>patch({book:row.discipline,chapter:row.code.slice(0,2),code:row.code,query:"",quantity:""})}>
    <b>{books.find(b=>b.code===row.discipline)?.name} · {row.code}</b> {row.description} · {row.unit} · {row.price===null?"بدون قیمت":money(row.price)+" ریال"}
   </button>)}
  </section>}
  <div>رشته{fields.discipline}</div><div>فصل{fields.chapter}</div><div>شماره آیتم یا شرح{fields.item}</div>
  <footer>{fields.action}<button type="button" className="outline-button" onClick={onCancel}>انصراف</button></footer>
 </div>
}
export function InlineEstimateRows({lines,visible,books,disciplines,pool,companyId,loadCatalog,onChoose,onStar,onRemove}:Props){
 const [editing,setEditing]=useState<string|null>(null);
 const labels=["ردیف","شرح متره","واحد","مقدار","عملیات"];
 return <div className="table-card"><EstimateTable storageKey={companyId+":unmatched-compact"} className="estimate-review-table inline-estimate" labels={labels} widths={[60,400,90,100,170]} required={[0,4]}>
 <thead><tr>{labels.map(label=><th key={label}>{label}</th>)}</tr></thead>
 <tbody>{visible.map(line=>{
  const index=lines.findIndex(l=>l.id===line.id)+1;
  if(editing===line.id)return <tr key={line.id} data-editing="true"><td><InlineEditor {...{line,index,disciplines,books,pool,loadCatalog,onChoose}} onCancel={()=>setEditing(null)}/></td></tr>;
  return <tr key={line.id}><td>{index.toLocaleString("fa-IR")}</td><td>{line.description}{line.code&&<small>{line.code}</small>}</td><td>{line.unit||"—"}</td><td>{money(line.quantity)}</td>

   <td><div className="estimate-row-actions"><button className="outline-button" onClick={()=>setEditing(line.id)}>اصلاح</button>
   <button className="outline-button" onClick={()=>onStar(line.id)}>تبدیل به قیمت جدید</button>
   <button className="outline-button estimate-delete-row" onClick={()=>onRemove(line.id)}>حذف از برآورد</button></div></td></tr>
 })}</tbody></EstimateTable></div>
}
