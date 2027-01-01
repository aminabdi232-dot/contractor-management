import {structuralRows} from "./structure";
import type {Sheet} from "./geometry";
import {professionalWorkbook} from "../reportWorkbook";
export function StructureReview({sheet,sheets}:{sheet:Sheet;sheets:Sheet[]}){
 const report=sheet.structure!;
 const rows=structuralRows(report);
 const repeat=sheets.some(s=>s.id!==sheet.id&&s.structure&&report.columns.length&&JSON.stringify(s.structure.columns)===JSON.stringify(report.columns));
 const labels=["شرح","واحد","مقدار","مبنای برداشت"];
 function download(){
  const bytes=professionalWorkbook({title:"کنترل اولیه ستون‌ها و جدول فولاد",company:sheet.name,scope:"همین شیت",date:new Intl.DateTimeFormat("fa-IR").format(new Date()),note:"مقادیر ناخالص‌اند. جدول طراح شامل ستون‌هاست. طول‌ها را به آن اضافه نکنید.",columns:labels.map((label,i)=>({key:"s"+i,label,value:r=>r[i]})),records:rows.map(r=>[r.description,r.unit,r.quantity,r.source])});
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));a.download="کنترل سازه "+sheet.name+".xlsx";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
 }
 return <details className="estimate-card" open><summary>کنترل آزمایشی سازه • {report.columns.reduce((n,c)=>n+c.count,0)} محل ستون • {report.joistZones} برچسب ناحیه تیرچه</summary>
 {repeat&&<strong role="alert">جزئیات ستون مشابه شیت دیگر است. مقادیر تکراری را جمع نکنید.</strong>}
 <p>فقط برای نقشه‌های هم‌قالب با ابعاد درج‌شده به میلی‌متر. اعداد پیش از کسورات و مخصوص همین شیت‌اند. برچسب ناحیه تعداد تیرچه نیست.</p>
 {report.columns.some(c=>!c.checked)&&<p>برای تیپ‌های بدون مقطع منطبق فقط تعداد محل‌ها نمایش داده می‌شود.</p>}
 <p>{report.total?"جمع جدول طراح "+report.total+" کیلوگرم است و میلگرد ستون را هم شامل می‌شود.":"جدول کامل وزن میلگرد قابل تأیید نیست."}</p>
 {!!rows.length&&<><button className="outline-button" onClick={download}>اکسل کنترل سازه</button>
 <div className="table-scroll"><table><thead><tr>{labels.map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}><td>{r.description}</td><td>{r.unit}</td><td>{r.quantity}</td><td dir="auto">{r.source}</td></tr>)}</tbody></table></div></>}
 </details>
}
