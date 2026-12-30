import {typedDb} from "./supabase";

export async function loadCompanyRecords(companyId:string){
  const [history,journal,projects]=await Promise.all([
    typedDb.from("company_history").select("source_table,source_id,project_id,employee_id,original").eq("company_id",companyId).order("source_table"),
    typedDb.from("company_journal").select("*").eq("company_id",companyId).order("created_at",{ascending:false}).limit(100),
    typedDb.from("projects").select("id,name").eq("company_id",companyId).order("name")
  ]);
  if(history.error||journal.error||projects.error)throw new Error("دریافت سوابق شرکت انجام نشد. دوباره تلاش کنید.");
  return {history:history.data,journal:journal.data,projects:projects.data};
}
export async function addNote(companyId:string,form:FormData){
  const value=(key:string)=>String(form.get(key)||"").trim();
  const raw=value("amount").replace(/[٬,\s]/g,"").replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  if(!value("title"))throw new Error("عنوان را وارد کنید.");
  if(raw&&(!/^\d+$/.test(raw)||!Number.isSafeInteger(Number(raw))))throw new Error("مبلغ ریالی معتبر وارد کنید.");
  const {error}=await typedDb.from("company_journal").insert({
    company_id:companyId,project_id:value("project")||null,title:value("title"),module:value("module"),
    amount:raw?Number(raw):null,reference_no:value("reference")||null,details:value("details")||null,
    responsible:value("responsible")||null,status:value("status")||null
  });
  if(error)throw new Error("ثبت یادداشت تأیید نشد. پیش از تلاش دوباره، فهرست را به‌روز کنید.");
}
export async function retirementRequests(userId:string){
 const {data,error}=await typedDb.from("company_retirement_requests").select("company_id,review_after");
 if(error)throw error;
 return Object.fromEntries(data.map(row=>[row.company_id,row.review_after]));
}
export async function setRetirement(companyId:string,userId:string,cancel:boolean){
 const table=typedDb.from("company_retirement_requests");
 const request=cancel?table.delete().eq("company_id",companyId):table.insert({company_id:companyId,requested_by:userId});
 const {error}=await request.select("company_id").single();
 if(error)throw error;
}
