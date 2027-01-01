import {useState} from "react";
import {professionalWorkbook} from "../reportWorkbook";
import {unitKey,type EstimateLine} from "../priceBooks";
const labels=["ردیف","ردیف فهرست پیشنهادی","شرح","واحد","مقدار"];
export function Quantities({lines,company,title,transfer,disabled}:{disabled?:boolean;lines:EstimateLine[],company:string,title:string,transfer:()=>void}){
 const [page,setPage]=useState(0);
 const rows=lines.filter(l=>!l.addonOf).map((l,i)=>{
  const suggestion=l.selected||l.candidates[0]?.row;
  return [i+1,suggestion&&unitKey(suggestion.unit)===unitKey(l.unit)?suggestion.code:"",l.description,l.unit,Number(l.quantity)];
 });
 const start=Math.min(page,Math.max(0,Math.floor((rows.length-1)/20)))*20;
 function download(){
  const bytes=professionalWorkbook({company,title,date:new Intl.DateTimeFormat("fa-IR").format(new Date()),scope:"متره از نقشه",note:"کد پیشنهادی نیاز به بررسی دارد. خانه خالی یعنی ردیف متناسب پیدا نشد.",columns:labels.map((label,j)=>({label,key:"q"+j,value:r=>r[j]})),records:rows});
  const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
  const a=document.createElement("a");a.href=url;a.download="متره نقشه.xlsx";a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
 }
 return <section className="estimate-card takeoff quantity-result"><h2>خروجی متره • {rows.length} ردیف</h2>
 <div className="estimate-actions"><button className="primary" onClick={download}>خروجی اکسل</button><button className="outline-button" disabled={disabled} onClick={transfer}>انتقال به برآورد</button></div>
 <div className="table-scroll"><table><thead><tr>{labels.map(l=><th key={l}>{l}</th>)}</tr></thead><tbody>{rows.slice(start,start+20).map(r=><tr key={r[0]}>{r.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table></div>
 {rows.length>20&&<div className="estimate-actions"><button disabled={!start} onClick={()=>setPage(start/20-1)}>قبلی</button>{start+1} تا {Math.min(start+20,rows.length)}<button disabled={start+20>=rows.length} onClick={()=>setPage(start/20+1)}>بعدی</button></div>}</section>
}
