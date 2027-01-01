import {useState} from "react";
import {structuralRows} from "./structure";
import {combine,compatible} from "./independent";
import type {Sheet} from "./geometry";
import {professionalWorkbook} from "../reportWorkbook";
export function StructureReview({sheet,sheets}:{sheet:Sheet;sheets:Sheet[]}){
 const report=sheet.structure!;
 const [id,select]=useState("");
 const choices=sheets.filter(s=>s.id!==sheet.id&&s.structure&&
  (report.columns.length?!report.survey?.joints.length&&compatible(report,s.structure):compatible(s.structure,report)));
 const other=choices.find(s=>s.id===id);
 const {items,warnings,gross,deduction,net,kg,base,depths}=combine(report,other?.structure);
 const labels=["عضو","شرح","قطر (میلی‌متر)","تعداد","طول برش (متر)","وزن (کیلوگرم)","مبنای برداشت","مقدار","واحد"];
 const note="آزمایشی • پلان ۱:۱۰۰ • کنترل سنجاقی، مهار، گام و زیگزاگ لازم است. وصله و پرت منظور نشده‌اند.";
 const rows:(number|string)[][]=items.map(i=>[i.part,i.label,i.dia,i.count,i.cut,i.kg,i.basis,"",""]);
 function line(title:string,num:number|null,basis:string,unit="مترمربع"){
  if(num!==null)rows.push(["خلاصه",title,"","","","",basis,num,unit]);
 }
 line("وزن برداشت‌شده",kg,"جمع وزن جزئیات با رابطه قطر به توان دو تقسیم بر ۱۶۲","کیلوگرم");
 for(const d of [...new Set(items.map(i=>i.dia))].sort((a,b)=>a-b))
  line("قطر "+d,+items.filter(i=>i.dia===d).reduce((t,i)=>t+i.kg,0).toFixed(3),"تفکیک وزن","کیلوگرم");
 line("قالب ستون ناخالص",gross,"چهار وجه");
 line("کسر اتصال",deduction,"عمیق‌ترین تیر متصل در هر تراز، چهار وجه • عمق‌ها به میلی‌متر "+depths.join("، "));
 line("قالب ستون خالص",net,"ناخالص منهای اتصال");
 for(const r of base?structuralRows(base):[])rows.push(["کنترل ستون",r.description,"","","","",r.source,r.quantity,r.unit]);
 for(const w of warnings)rows.push(["بازبینی",w,"","","","","","",""]);
 function download(){
  const bytes=professionalWorkbook({title:"متره آزمایشی سازه از پلان و مقاطع",company:sheet.name,scope:other?.name||"همین شیت",date:new Intl.DateTimeFormat("fa-IR").format(new Date()),note,columns:labels.map((label,i)=>({key:"s"+i,label,value:r=>r[i]})),records:rows});
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));a.download="کنترل سازه "+sheet.name+".xlsx";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
 }
 return <details className="estimate-card" open><summary>کنترل آزمایشی سازه • {sheet.name}</summary>
 <p>{note}</p>
 {!!choices.length&&<label>شیت مکمل همین ساختمان<select aria-label="شیت مکمل سازه" value={other?.id||""} onChange={e=>select(e.target.value)}><option value="">فقط شیت جاری</option>{choices.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
 <p>وزن برداشت‌شده {kg} کیلوگرم • قالب ستون ناخالص {gross??"—"}، کسر اتصال {deduction??"—"}، خالص {net??"—"} مترمربع</p>
 {warnings.map(w=><div role="alert" key={w}>{w}</div>)}
 <button className="outline-button" onClick={download}>اکسل کنترل سازه</button>
 <div className="table-scroll"><table><thead><tr>{labels.map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j} dir="auto">{v}</td>)}</tr>)}</tbody></table></div>
 </details>
}
