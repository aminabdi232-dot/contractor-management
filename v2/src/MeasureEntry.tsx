import {useState} from "react";
import {checkMeasurements} from "./measurementCheck";
import {newMeasurement,type Measurement} from "./priceBooks";
import {professionalWorkbook} from "./reportWorkbook";
import {PageBar,PAGE_SIZE} from "./EstimateReview";

function sample(){
 const columns=["شرح","واحد","مقدار","شماره ردیف"].map((label,i)=>({label,key:"col"+i,value:(r:string[])=>r[i]}));
 const bytes=professionalWorkbook({company:"",title:"متره",scope:"",date:"",raw:true,columns,records:[["","","",""]]});
 const a=document.createElement("a");
 a.href=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
 a.download="نمونه متره.xlsx";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}

type Props={source:string;excel:boolean;rows:Measurement[];busy:boolean;ready:boolean;change:(rows:Measurement[])=>void;upload:(f:File)=>void;review:()=>void;records:()=>void};
export function MeasureEntry({source,excel,rows,busy,ready,change,upload,review,records}:Props){
 const [page,setPage]=useState(1);
 const current=Math.min(page,Math.ceil(rows.length/PAGE_SIZE)||1),start=(current-1)*PAGE_SIZE;
 const checks=checkMeasurements(rows),invalid=checks.filter(c=>c.issues.length),duplicates=checks.filter(c=>c.duplicate);
 const labels=["شماره ردیف فهرست","شرح","واحد","مقدار"];
 const populated=rows.some(r=>r.quantity||r.code||r.description||r.unit);
 return <fieldset className="estimate-card takeoff measure-entry" disabled={busy}>
 <h2>{excel?"بارگذاری اکسل متره":"ورود دستی متره"}</h2>
 {!excel&&<button className="outline-button" onClick={records}>مشاهده ردیف‌های قبلی قراردادها</button>}
 <details open={excel||undefined}><summary>ورود از فایل اکسل</summary>
 <p>در اولین کاربرگ، شرح، واحد و مقدار را وارد کنید. شماره ردیف فهرست اختیاری است. حداکثر ۱۰۰۰ ردیف و ۱۲ مگابایت.</p>
 <div className="estimate-actions"><button className="outline-button" onClick={sample}>دانلود نمونه اکسل</button>
 <label>انتخاب فایل متره<input type="file" accept=".xlsx" onChange={e=>{
 const file=e.target.files?.[0];e.target.value="";
 if(file&&(!populated||confirm("ردیف‌های فعلی با فایل جدید جایگزین شوند؟"))){setPage(1);upload(file)}
 }}/></label></div></details>
 {(!excel||source||populated)&&<>
 <strong role="status">{source} • {rows.length} ردیف • {invalid.length} نیازمند اصلاح • {duplicates.length} تکراری احتمالی</strong>
 <div className="estimate-actions">
 {invalid.length>0&&<button onClick={()=>setPage(Math.floor(checks.indexOf(invalid[0])/PAGE_SIZE)+1)}>اولین خطا</button>}
 {duplicates.length>0&&<small>تکرار ممکن است مربوط به محل‌های متفاوت باشد. هیچ ردیفی خودکار حذف نمی‌شود.</small>}</div>
 <div className="table-scroll"><table><thead><tr><th>ردیف</th>{labels.map(l=><th key={l}>{l}</th>)}<th>حذف</th><th>بررسی</th></tr></thead><tbody>
 {rows.slice(start,start+PAGE_SIZE).map((r,i)=>{
 const n=start+i,c=checks[n];
 return <tr key={r.id}><td>{n+1}</td>{(["code","description","unit","quantity"] as const).map((k,j)=><td key={k}>
 <input aria-label={labels[j]+" "+(n+1)} value={r[k]} inputMode={k==="quantity"?"decimal":"text"} onChange={e=>change(rows.map((x,index)=>index===n?{...x,[k]:e.target.value}:x))}/>
 </td>)}<td><button onClick={()=>change(rows.length===1?[newMeasurement()]:rows.filter((_,index)=>index!==n))}>حذف</button></td>
 <td aria-invalid={!!c.issues.length}>{c.issues.join("، ")||(c.duplicate?"مشابه ردیف "+c.duplicate:"کامل")}</td></tr>})}
 </tbody></table></div><PageBar count={rows.length} page={current} onChange={setPage}/>
 <div className="estimate-actions"><button className="outline-button" disabled={rows.length>=1000} onClick={()=>{change([...rows,newMeasurement()]);setPage(Math.ceil((rows.length+1)/PAGE_SIZE))}}>ردیف جدید</button>
 <button className="primary" disabled={!ready||!!invalid.length||!rows.length} onClick={review}>بررسی و تطبیق متره</button></div></>}
 </fieldset>
}
