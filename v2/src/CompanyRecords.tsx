import {useEffect,useState,type FormEvent} from "react";
import {addNote,loadCompanyRecords} from "./companyRepository";
const titles:Record<string,string>={app_profiles:"مشخصات حساب",company_projects:"پروندهٔ پروژه",app_settings:"تنظیمات ظاهری",module_catalog:"دسته‌بندی",company_employees:"پرسنل",payroll_entries:"حقوق و دستمزد",financial_entries:"سوابق مالی",module_records:"سوابق واحدها"};
const fields:Record<string,string>={full_name:"نام و نام خانوادگی",name:"نام",client_name:"کارفرما",phone:"تلفن",contract_amount:"مبلغ قرارداد",employment_status:"وضعیت همکاری",employee_no:"شمارهٔ پرسنلی",job_title:"سمت",hire_date:"تاریخ استخدام",start_date:"شروع",end_date:"پایان",code:"کد",module:"واحد",node_type:"نوع",status:"وضعیت",notes:"توضیحات",period_year:"سال",period_month:"ماه",base_amount:"حقوق پایه",overtime_amount:"اضافه‌کار",bonuses:"پاداش",deductions:"کسورات",setting_value:"مقدار",setting_key:"تنظیم",is_admin:"مدیر",is_active:"فعال",sort_order:"ترتیب",created_at:"زمان ثبت",updated_at:"آخرین تغییر"};
const modules=["مالی","حقوق و دستمزد","پروژه‌ها","اسناد","خدمات","امور فنی","معاملات","دسته‌بندی"];
const show=(v:unknown):string=>typeof v==="boolean"?(v?"بله":"خیر"):typeof v==="number"?v.toLocaleString("fa-IR",{maximumFractionDigits:8}):typeof v==="object"?JSON.stringify(v):String(v);
type Data=Awaited<ReturnType<typeof loadCompanyRecords>>;
export function CompanyRecords({companyId}:{companyId:string}){
 const [records,setRecords]=useState<Data>(),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
 useEffect(()=>{
   let active=true;
   loadCompanyRecords(companyId).then(r=>{if(active)setRecords(r)}).catch(e=>{if(active)setMessage(e.message)});
   return ()=>{active=false};
 },[companyId,revision]);
 async function submit(event:FormEvent<HTMLFormElement>){
   event.preventDefault();
   const form=event.currentTarget;if(busy)return;
   setMessage("");setBusy(true);
   try{await addNote(companyId,new FormData(form));form.reset();setRevision(n=>n+1);setMessage("یادداشت ثبت شد.");}
   catch(e){setMessage((e as Error).message)}finally{setBusy(false)}
 }
 const project=(id:string|null)=>records?.projects.find(p=>p.id===id)?.name;
 return <section className="records-panel">
   <div className="records-head"><h2>دفتر و سوابق شرکت</h2><button className="outline-button" type="button" onClick={()=>{setMessage("");setRevision(n=>n+1)}}>به‌روزرسانی</button></div>
   {message&&<p role="status">{message}</p>}
   {!records&&!message&&<p>در حال دریافت سوابق…</p>}
   {records&&<>
    {records.history.length>0&&<><h3>سوابق انتقال‌یافته</h3>
      {records.history.map(r=>{
        const values=Object.entries((r.original||{}) as Record<string,unknown>).filter(([key,v])=>v!==null&&key!=="id"&&!key.endsWith("_id")&&key!=="created_by"&&key!=="updated_by");
        const label=values.find(([k])=>k==="name"||k==="full_name");
        return <details key={r.source_table+r.source_id}><summary>{[titles[r.source_table]||r.source_table,project(r.project_id),label?.[1]].filter(Boolean).join(" · ")}</summary>
          <dl>{values.map(([k,v])=><div key={k}><dt>{fields[k]||k}</dt><dd dir="auto">{show(v)}</dd></div>)}</dl></details>;
      })}
    </>}
    <details><summary>ثبت یادداشت جدید</summary>
      <form className="record-fields" onSubmit={submit}>
       <label>واحد<select name="module">{modules.map(m=><option key={m}>{m}</option>)}</select></label>
       <label>پروژه<select name="project"><option value="">عمومی</option>{records.projects.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>
       <label>عنوان<input name="title" required maxLength={200}/></label>
       <label>شماره یا دوره<input name="reference"/></label><label>مبلغ به ریال<input name="amount" inputMode="numeric"/></label>
       <label>مسئول<input name="responsible"/></label><label>وضعیت<input name="status"/></label>
       <label>توضیحات<textarea name="details"/></label>
       <button className="primary" disabled={busy}>{busy?"در حال ثبت…":"ثبت یادداشت"}</button>
      </form>
    </details>
    {records.journal.length>0&&<h3>آخرین یادداشت‌ها</h3>}
    {records.journal.map(note=><details key={note.id}><summary>{note.module} · {note.title}</summary>
     <p>{[project(note.project_id),note.reference_no,note.amount==null?null:show(note.amount)+" ریال",note.status,note.responsible,new Date(note.created_at).toLocaleDateString("fa-IR")].filter(Boolean).join(" · ")}</p><p>{note.details}</p></details>)}
   </>}
 </section>
}
