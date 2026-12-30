import {useState} from "react";
import {supabase} from "./supabase";
import {contractStatuses,contractStatusLabel} from "./contractStatus";
import {formatJalaliDate} from "./jalali";

export function StatusFilter({value,onChange}:{value:string;onChange:(v:string)=>void}){
 return <select aria-label="فیلتر وضعیت قرارداد" value={value} onChange={e=>onChange(e.target.value)}><option value="">همه وضعیت‌ها</option>{contractStatuses.map(s=><option key={s.value} value={s.value}>{s.label}</option>)}</select>;
}
export function ContractStatusControl({row,companyId,canUpdate,onChanged}:{row:Record<string,any>;companyId:string;canUpdate:boolean;onChanged:(row:any)=>void}){
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[history,setHistory]=useState<any[]>([]),[error,setError]=useState(""),[next,setNext]=useState("");
 async function load(){
  const {data,error}=await supabase.from("contract_status_history").select("id,previous_status,new_status,actor_id,changed_at").eq("contract_id",row.id).order("changed_at",{ascending:false}).order("id",{ascending:false});
  if(error)setError(error.message);else setHistory(data||[]);
 }
 async function save(){
  if(!canUpdate||!next||next===row.status)return;
  setBusy(true);setError("");
  try{
   const {data,error}=await supabase.from("contracts").update({status:next}).eq("company_id",companyId).eq("id",row.id).eq("status",row.status).select("*").maybeSingle();
   if(error||!data)throw new Error(error?.message||"وضعیت تغییر کرده است؛ فهرست را تازه‌سازی کنید.");
   onChanged(data);setNext("");await load();
  }catch(e){setError(String(e instanceof Error?e.message:e))}finally{setBusy(false)}
 }
 return <div className="contract-status-control"><button type="button" className="outline-button" onClick={()=>{setOpen(!open);if(!open){setError("");setNext(row.status);void load()}}}>وضعیت و سابقه</button>{open&&<div className="status-history-panel" role="region" aria-label="وضعیت و سابقه قرارداد"><b>{contractStatusLabel(row.status)}</b>{canUpdate&&<><select aria-label="وضعیت جدید" value={next} onChange={e=>setNext(e.target.value)} disabled={busy}>{contractStatuses.map(s=><option key={s.value} value={s.value}>{s.label}</option>)}</select><button type="button" className="primary" disabled={busy||!next||next===row.status} onClick={()=>void save()}>ثبت تغییر</button></>}{error&&<p role="alert">{error}</p>}<ul>{history.map(h=><li key={h.id}>{contractStatusLabel(h.previous_status)} ← {contractStatusLabel(h.new_status)} · {new Date(h.changed_at).toLocaleDateString("fa-IR-u-ca-persian",{timeZone:"Asia/Tehran"})} · {new Date(h.changed_at).toLocaleTimeString("fa-IR",{timeZone:"Asia/Tehran"})}<small>کاربر: {h.actor_id||"سیستم"}</small></li>)}</ul>{!history.length&&!error&&<small>تغییری از زمان فعال‌سازی تاریخچه ثبت نشده است.</small>}</div>}</div>
}
