import {pricingRows} from "./pricingRows";
import type {Measurement} from "../priceBooks";
import {useState} from "react";
import {structuralRows} from "./structure";
import {combine,compatible} from "./independent";
import {weightAudit,parts} from "./weightAudit";
import type {Sheet} from "./geometry";
import {professionalWorkbook} from "../reportWorkbook";
export function StructureReview({sheet,sheets,transfer}:{sheet:Sheet;sheets:Sheet[];transfer?:(rows:Measurement[],source:string)=>void}){
 const report=sheet.structure!;
 const [id,select]=useState("");
 const [refs,setRefs]=useState<Record<string,string>>({});
 const choices=sheets.filter(s=>s.id!==sheet.id&&s.structure&&
  (report.columns.length?!report.survey?.joints.length&&compatible(report,s.structure):compatible(s.structure,report)));
 const other=choices.find(s=>s.id===id);
 const result=combine(report,other?.structure);
 const {items,warnings,gross,deduction,net,kg,base,depths}=result;
 const bill=pricingRows(result);
 const audit=weightAudit(items,refs);
 const labels=["عضو","شرح","قطر (میلی‌متر)","تعداد","طول برش (متر)","وزن (کیلوگرم)","مبنای برداشت","مقدار","واحد"];
 const note="پلان ۱:۱۰۰ • مبنای کنترل، همه اجزای برداشت‌شده • بدون پرت و وصله • مرجع دستی فقط برای مقایسه، اختلاف مثبت یعنی اضافه‌برداشت";
 const rows:(number|string)[][]=[];
 const withoutJoists=(row:typeof audit[number])=>Number((row.kg-row.weights[parts.indexOf("تیرچه")]).toFixed(3));
 for(const entry of audit){
  const {label,kg,reference,error,verdict}=entry;
  const basis="جمع برداشت بر حسب کیلوگرم";
  rows.push(["مقایسه",label,"","","","",basis,kg,"کیلوگرم",reference??"",error??"",verdict,...entry.weights,withoutJoists(entry)]);
 }
 const outputLabels=[...labels,"مرجع (کیلوگرم)","اختلاف (درصد)","کنترل ۵٪",...parts.map(p=>p+" (کیلوگرم)"),"بدون تیرچه (کیلوگرم)"];
 const details=items.map(i=>[i.part,i.label,i.dia,i.count,i.cut,i.kg,i.basis,"",""]);
 function line(title:string,num:number|null,basis:string,unit="مترمربع"){
  if(num!==null)rows.push(["خلاصه",title,"","","","",basis,num,unit]);
 }
 line("وزن برداشت‌شده",kg,"جمع وزن جزئیات با رابطه قطر به توان دو تقسیم بر ۱۶۲","کیلوگرم");

 line("قالب ستون ناخالص",gross,"چهار وجه");
 line("کسر اتصال",deduction,"عمیق‌ترین تیر متصل در هر تراز، چهار وجه • عمق‌ها به میلی‌متر "+depths.join("، "));
 line("قالب ستون خالص",net,"ناخالص منهای اتصال");
 for(const r of base?structuralRows(base):[])rows.push(["کنترل ستون",r.description,"","","","",r.source,r.quantity,r.unit]);
 for(const w of warnings)rows.push(["بازبینی",w,"","","","","","",""]);
 function download(){
  const bytes=professionalWorkbook({title:"متره سازه از پلان و مقاطع",company:sheet.name,scope:other?.name||"همین شیت",date:new Intl.DateTimeFormat("fa-IR").format(new Date()),note,columns:outputLabels.map((label,i)=>({key:"s"+i,label,value:r=>r[i]??""})),records:[...rows,...details]});
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));a.download="متره سازه "+sheet.name+".xlsx";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
 }
 return <section className="estimate-card">
 <b>{sheet.name}</b>
 <div className="estimate-actions">
 <button type="button" className="primary" onClick={download}>خروجی اکسل</button>
 <button type="button" className="outline-button" disabled={!transfer||!bill.length} onClick={()=>transfer?.(bill,[sheet.name,other?.name].filter(Boolean).join("، "))}>انتقال به برآورد</button>
 </div>
 {!transfer&&<small>برای انتقال، دسترسی ایجاد برآورد لازم است.</small>}
 {!bill.length&&<p role="alert">مقدار قابل انتقال شناسایی نشد. برداشت دستی را بررسی کنید.</p>}
 {!!warnings.length&&<p className="estimate-warning">متره ناقص است. {warnings.length.toLocaleString("fa-IR")} مورد نیاز به بررسی دارد. فقط مقادیر محاسبه‌شده منتقل می‌شوند.</p>}
 <details><summary>جزئیات متره سازه و مغایرت‌ها</summary>
 <p>{note}</p>
 {!!choices.length&&<label>شیت مکمل همین ساختمان<select aria-label="شیت مکمل سازه" value={other?.id||""} onChange={e=>{select(e.target.value);setRefs({})}}><option value="">فقط شیت جاری</option>{choices.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
 <p>وزن برداشت‌شده {kg} کیلوگرم • قالب ستون ناخالص {gross??"—"}، کسر اتصال {deduction??"—"}، خالص {net??"—"} مترمربع</p>
 {warnings.map(w=><div role="alert" key={w}>{w}</div>)}
 <h4>تفکیک وزن و کنترل اختلاف (کیلوگرم)</h4>
 <p>اختلاف با احتساب همه اجزای برداشت‌شده محاسبه می‌شود. ستون بدون تیرچه فقط برای بررسی دامنه کار است. وزن مرجع را برای همان دامنه کار وارد کنید. بازه‌های قطر، جمع ردیف‌های بالا هستند. مرجع‌ها با تغییر شیت پاک می‌شوند.</p>
 <div className="table-scroll"><table aria-label="کنترل وزن میلگرد"><thead><tr>{["قطر (میلی‌متر)",...parts,"جمع","بدون تیرچه","مرجع","اختلاف","کنترل ۵٪"].map(t=><th key={t}>{t}</th>)}</tr></thead>
 <tbody>{audit.map(e=><tr key={e.id}><th>{e.label}</th>{e.weights.map((n,j)=><td key={j}>{n}</td>)}<td><b>{e.kg}</b></td><td>{withoutJoists(e)}</td>
 <td><input aria-label={"مرجع "+e.label} style={{width:"7em"}} inputMode="decimal" placeholder="کیلوگرم" value={refs[e.id]||""} onChange={ev=>setRefs({...refs,[e.id]:ev.target.value})}/></td>
 <td dir="ltr">{e.error===null?"—":e.error+"%"}</td><td>{e.verdict}</td></tr>)}</tbody></table></div>

 <details><summary>ریز برداشت و کسورات</summary><div className="table-scroll"><table><thead><tr>{labels.map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{[...rows.slice(audit.length),...details].map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j} dir="auto">{v}</td>)}</tr>)}</tbody></table></div></details>
 </details></section>
}
