import {supabase,typedDb} from "./supabase";
import {contractYear} from "./contractRules";

export async function fetchBuilder(companyId:string){
 return Promise.all([
  typedDb.from("companies").select("id,name,legal_name,national_id,registration_no,economic_code,address").eq("id",companyId).maybeSingle(),
  typedDb.from("entities").select("id,display_name,entity_type,national_id,registration_no,economic_code,address").eq("company_id",companyId).order("display_name"),
  typedDb.from("projects").select("id,name").eq("company_id",companyId).order("name"),
  typedDb.from("contracts").select("id,contract_no,internal_no,title,project_id").eq("company_id",companyId).eq("contract_role","upstream").order("contract_no"),
  typedDb.from("contracts").select("id,contract_no,internal_no,title,status,contract_amount,contract_data,generated_contract_text,start_date,end_date,counterparty_entity_id,parent_contract_id,project_id,created_at,updated_at,sign_date,currency,description").eq("company_id",companyId).eq("contract_role","downstream").order("created_at",{ascending:false})
 ]);
}
export async function nextSubcontract(companyId:string,parentId:string,parentNo?:string|null){
 const args={p_company_id:companyId,p_parent_contract_id:parentId};
 const current=await typedDb.rpc("next_subcontract_no",{...args,p_year:contractYear(parentNo)});
 // Some older installations used two arguments. Never retry a network failure.
 return current.error?.code==="PGRST202"?await supabase.rpc("next_subcontract_no",args):current;
}
export async function persistContract(companyId:string,id:string|null,updated:string|undefined,values:Record<string,unknown>){
 const table=supabase.from("contracts");
 const payload={...values,company_id:companyId};
 const request=id?table.update(payload).eq("id",id).eq("company_id",companyId):table.insert(payload);
 if(id&&updated)request.eq("updated_at",updated);
 return request.select("*").single();
}
export const deleteDraftRecord=(companyId:string,id:string)=>typedDb.from("contracts").delete().eq("id",id).eq("company_id",companyId).eq("status","draft").select("id").single();
export function addCounterparty(companyId:string,entity:{entity_type:string;display_name:string;mobile:string;national_id:string}){
 return typedDb.from("entities").insert({company_id:companyId,entity_type:entity.entity_type,display_name:entity.display_name.trim(),mobile:entity.mobile.trim()||null,national_id:entity.national_id.trim()||null}).select("id,display_name").single();
}

// Shared company-level defaults, independent from persisted contract records.
import {validTemplateClauses,type TemplateClause} from "./contractLegalTemplates";
export type CompanyTemplate={contract_type:string;clauses:TemplateClause[]|null;revision:number;updated_at:string};
export async function fetchCompanyTemplates(companyId:string):Promise<CompanyTemplate[]>{
 const {data,error}=await supabase.from("company_contract_templates").select("contract_type,clauses,revision,updated_at").eq("company_id",companyId);
 if(error)throw new Error(error.message);
 if((data||[]).some(r=>r.clauses!==null&&!validTemplateClauses(r.clauses)))throw new Error("ساختار الگوی ذخیره‌شده معتبر نیست.");
 return (data||[]) as CompanyTemplate[];
}
export async function saveCompanyTemplate(companyId:string,type:string,clauses:TemplateClause[]|null,revision?:number):Promise<CompanyTemplate>{
 if(clauses!==null&&!validTemplateClauses(clauses))throw new Error("عنوان و متن مواد را تکمیل کنید؛ الگو باید دست‌کم یک ماده فعال داشته باشد.");
 const table=supabase.from("company_contract_templates");
 const request=revision===undefined?table.insert({company_id:companyId,contract_type:type,clauses}):table.update({clauses}).eq("company_id",companyId).eq("contract_type",type).eq("revision",revision);
 const {data,error}=await request.select("contract_type,clauses,revision,updated_at").single();
 if(error||!data)throw new Error(error?.code==="PGRST116"||error?.code==="23505"?"نسخه الگو یا دسترسی تغییر کرده است؛ پیش از ذخیره دوباره صفحه را تازه کنید.":error?.message||"ذخیره الگو ناموفق بود.");
 return data as CompanyTemplate;
}
