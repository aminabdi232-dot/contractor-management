import { useMemo } from "react";
import { supabase } from "../supabase";
import { LedgerWorkspace } from "./LedgerWorkspace";
import type { OfficialContract, RegisterAPI, Rights, Saved, Section } from "./register";

type Props={companyId:string;companyName:string;section:Section;rights:Rights;notify:(msg:string)=>void;onBack:()=>void;onDirty:(value:boolean)=>void};
export default function SiteLedger(props:Props){
  const {companyId,section,rights}=props;
  const api=useMemo<RegisterAPI>(()=>({
    async load(){
      const keys:Section[]=section==="contracts"?["contracts"]:["billing","adjustment"];
      const enabled=keys.filter(k=>rights[k]?.can_view);
      if(!enabled.includes(section))throw new Error("دسترسی به این دفتر فعال نیست.");
      const records:Saved[]=[];
      for(let offset=0;;){
        const {data,error}=await supabase.from("company_indicators").select("ledger,entry_key,payload,revision,project_id")
          .eq("company_id",companyId).in("ledger",enabled).order("ledger").order("entry_key").range(offset,offset+499);
        if(error||!data)throw new Error("دریافت دفتر امکان‌پذیر نیست. نصب جدول اندیکاتورها و دسترسی شرکت را بررسی کنید.");
        if(!data.length)break;
        records.push(...data);offset+=data.length;
        if(data.length<500)break;
      }
      const {data:projects,error}=await supabase.from("projects").select("id,name").eq("company_id",companyId).order("name");
      if(error)throw new Error("فهرست پروژه‌های مجاز دریافت نشد.");
      let official:OfficialContract[]|null=[];
      if(section==="contracts"){
        for(let offset=0;;offset+=500){
          const {data,error}=await supabase.from("contracts").select("id,contract_no,title,project_id")
            .eq("company_id",companyId).order("id").range(offset,offset+499);
          if(error||!data){official=null;break}
          official.push(...data);
          if(data.length<500)break;
        }
      }
      return {records,projects:projects||[],official};
    },
    async save(changes){
      const {data,error}=await supabase.rpc("save_indicator_changes",{p_company_id:companyId,p_changes:changes});
      if(error)throw new Error(error.code==="23505"?"شماره تکراری است. رکوردهای دفتر را دوباره بررسی کنید.":
        error.code==="42501"?"دسترسی ثبت کافی نیست. اتصال به پروژه مجاز را بررسی کنید.":
        error.code==="P0001"?"نسخه رکورد یا دسترسی تغییر کرده است. پشتیبان بگیرید و دفتر را دوباره باز کنید.":
        "ذخیره تأیید نشد. اتصال و آخرین نسخه دفتر را بررسی کنید.");
      return data;
    }
  }),[companyId,section,rights]);
  return <LedgerWorkspace {...props} api={api}/>;
}
