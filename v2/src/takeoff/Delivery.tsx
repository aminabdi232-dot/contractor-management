import {useState} from "react";
import {activities,method,projectXml,schedule,escapeXml,type Activity} from "./planning";
import {buildTextDocx,saveDocx} from "../docxExport";
import {printReport} from "../platform/documents";
import {formatJalaliDate,isoDate,todayInTehran} from "../jalali";
import type {EstimateLine} from "../priceBooks";
import {zipSync,strToU8} from "fflate";
export type DeliveryState={start:string,days:number,friday:boolean,ref:string,short?:string,full?:string,list:Activity[],signature:string};
export const initialDelivery=():DeliveryState=>({start:isoDate(todayInTehran()),days:30,friday:true,ref:"",list:[],signature:""});
const converter=`param()
$ErrorActionPreference = 'Stop'
$xml = Join-Path $PSScriptRoot 'schedule.xml'
$mpp = Join-Path $PSScriptRoot 'schedule.mpp'
if(Test-Path $mpp){throw 'schedule.mpp already exists. Move it before converting.'}
$app = New-Object -ComObject MSProject.Application
$app.Visible = $true
if(!$app.FileOpenEx($xml, $false, 0, [Type]::Missing, [Type]::Missing, [Type]::Missing, [Type]::Missing, [Type]::Missing, [Type]::Missing, 'MSProject.XML')){throw 'Import cancelled'}
if(!$app.FileSaveAs($mpp,0)){throw 'Save cancelled'}`;
function download(blob:Blob,name:string){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
export function Delivery({lines,title,data,change,sources}:{lines:EstimateLine[],title:string,data:DeliveryState,change:(d:DeliveryState)=>void,sources:string}){
 const [full,setFull]=useState(true),[error,setError]=useState("");
 const rows=activities(lines),signature=JSON.stringify(rows.map(r=>[r.id,r.qty,r.materials]));
 const current=signature===data.signature;
 const list=current?data.list:rows;
 const ref=[sources,data.ref||"مرجع فنی و مشخصات مصوب پروژه را تکمیل کنید."].filter(Boolean).join(" • ");
 const key=full?"full":"short";
 const draft=method(list,title,full,ref),body=current?data[key]??draft:draft;
 const update=(patch:Partial<DeliveryState>)=>change({...(current?data:{...data,short:undefined,full:undefined}),signature,list,...patch});
 const edit=(i:number,patch:Partial<Activity>)=>update({list:list.map((a,j)=>i===j?{...a,...patch}:a)});
 let plan:ReturnType<typeof schedule>|undefined,warning="";
 try{plan=schedule(list,data.start,data.days,data.friday)}catch(e){warning=(e as Error).message}
 function output(zip:boolean){
  if(!plan)return;
  const xml=projectXml(plan,title);
  if(!zip)download(new Blob([xml],{type:"application/xml"}),"schedule.xml");
  else download(new Blob([new Uint8Array(zipSync({"schedule.xml":strToU8(xml),"convert.ps1":strToU8(converter)}))],{type:"application/zip"}),"MSProject-conversion.zip");
 }
 return <section className="estimate-card plan-delivery"><h2>روش اجرا و زمان‌بندی</h2>
 {!list.length?<p>ابتدا ردیف‌های اصلی برآورد را تأیید کنید.</p>:<>
 <p>مبنای برنامه، ردیف‌های تأییدشده بدون اضافه‌بها است. {lines.filter(l=>!l.accepted&&!l.addonOf).length} ردیف تأیید نشده است. ترتیب پیش‌فرض را با روش کارگاه تطبیق دهید.</p>
 {!current&&data.signature&&<p className="estimate-warning">متره تغییر کرده است. برنامه از نو محاسبه شد. با ویرایش یا ذخیره تنظیمات جدید، نسخه قبلی روش اجرا جایگزین می‌شود.</p>}
 <label>مشخصات فنی، استانداردها و محدودیت‌های پروژه<textarea value={data.ref} onChange={e=>update({ref:e.target.value})}/></label>
 <div className="table-scroll"><table><thead><tr>{["ترتیب","فعالیت و مقدار","مراحل روش اجرا","راندمان هر اکیپ در روز","تعداد اکیپ","مدت کاری"].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>
 {list.map((a,i)=><tr key={a.id}><td>{[-1,1].map(n=><button className="outline-button" disabled={!list[i+n]} key={n} onClick={()=>{const l=[...list];l[i]=l[i+n];l[i+n]=a;update({list:l})}}>{n===1?"↓":"↑"}</button>)}</td>
 <td>{a.name}<br/>{a.qty.toLocaleString("fa-IR")} {a.unit}</td><td><textarea aria-label="مراحل فعالیت" value={a.steps} onChange={e=>edit(i,{steps:e.target.value})}/></td>
 <td><input aria-label="راندمان روزانه" type="number" step="any" min="0" value={a.rate||""} onChange={e=>edit(i,{rate:Number(e.target.value)})}/></td>
 <td><input aria-label="تعداد اکیپ" type="number" min="1" value={a.crew||""} onChange={e=>edit(i,{crew:Number(e.target.value)})}/></td><td>{plan?.tasks[i]?.days??"—"}</td></tr>)}</tbody></table></div>
 <div className="estimate-actions"><button className={full?"primary":"outline-button"} onClick={()=>setFull(true)}>روش جامع</button><button className={!full?"primary":"outline-button"} onClick={()=>setFull(false)}>نسخه مناقصه</button>
 <button className="outline-button" onClick={()=>{if(confirm("متن این نسخه بر اساس فعالیت‌ها از نو ساخته شود؟"))update({[key]:undefined})}}>بازسازی متن</button></div>
 {current&&data[key]!==undefined&&<small>نسخه ویرایش‌شده ثابت است. برای اعمال تغییرات فعالیت‌ها در متن، بازسازی را بزنید.</small>}
 <textarea aria-label="متن روش اجرا" rows={10} value={body} onChange={e=>update({[key]:e.target.value})}/>
 <div className="estimate-actions"><button className="outline-button" onClick={()=>void saveDocx(buildTextDocx("روش اجرا",body),"روش اجرا").catch(()=>setError("ذخیره Word ناموفق بود"))}>Word</button>
 <button className="outline-button" onClick={()=>void printReport(async()=>'<html dir="rtl" lang="fa"><meta charset="utf-8"><style>body{white-space:pre-wrap;font:14pt/2 Tahoma;margin:2cm}</style><body>'+escapeXml(body)+'</body></html>').then(ok=>{if(!ok)setError("اجازه باز شدن پنجره چاپ را بدهید.")})}>چاپ / ذخیره PDF</button></div>
 <div className="estimate-form"><label>تاریخ شروع • {formatJalaliDate(data.start)}<input type="date" value={data.start} onChange={e=>update({start:e.target.value})}/></label>
 <label>مدت قرارداد (روز تقویمی)<input type="number" min="1" value={data.days||""} onChange={e=>update({days:Number(e.target.value)})}/></label></div>
 <label className="estimate-inline-label"><input type="checkbox" checked={data.friday} onChange={e=>update({friday:e.target.checked})}/>جمعه تعطیل باشد</label>
 <small>هر روز کاری ۸ ساعت، فعالیت‌ها به ترتیب جدول و با رابطه پایان به شروع هستند. تغییر متن آزاد، ترتیب یا راندمان را تغییر نمی‌دهد.</small>
 {plan?<><strong className={plan.late?"estimate-warning":""}>پایان محاسباتی {formatJalaliDate(plan.tasks.at(-1)!.to)} • مهلت {formatJalaliDate(plan.finish)} • {plan.late?"نیازمند بازنگری ظرفیت یا مدت":"در محدوده مدت"}</strong>
 {plan.tasks.map(t=><div key={t.id}>{t.name} ‌| {formatJalaliDate(t.from)} تا {formatJalaliDate(t.to)}</div>)}
 <div className="estimate-actions"><button className="primary" onClick={()=>output(false)}>دانلود XML پروژه</button><button className="outline-button" onClick={()=>output(true)}>بسته تبدیل به MPP در ویندوز</button></div>
 <small>ساخت MPP به Microsoft Project نصب‌شده نیاز دارد. XML را در Project باز کنید و با Save As ذخیره کنید یا پس از بررسی فایل تبدیل، آن را در کنار XML از پوشه استخراج‌شده اجرا کنید.</small></>:<small>{warning}</small>}
 {error&&<p role="alert">{error}</p>}</>}
 </section>
}
