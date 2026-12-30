import {collectPages} from "../workspaceData";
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
      const [records,projects,official]=await Promise.all([
        collectPages<Saved>((from,to)=>supabase.from("company_indicators")
          .select("ledger,entry_key,payload,revision,project_id",from===0?{count:"exact"}:{})
          .eq("company_id",companyId).in("ledger",enabled).order("ledger").order("entry_key").range(from,to))
          .catch(()=>{throw new Error("دریافت دفتر انجام نشد. اتصال و دسترسی شرکت را بررسی کنید.")}),
        collectPages<{id:string;name:string}>((from,to)=>supabase.from("projects")
          .select("id,name",from===0?{count:"exact"}:{}).eq("company_id",companyId)
          .order("name").order("id").range(from,to))
          .catch(()=>{throw new Error("فهرست پروژه‌های مجاز دریافت نشد.")}),
        section==="contracts"?collectPages<OfficialContract>((from,to)=>supabase.from("contracts")
          .select("id,contract_no,title,project_id",from===0?{count:"exact"}:{})
          .eq("company_id",companyId).order("id").range(from,to)).catch(()=>null):[]
      ]);
      return {records,projects,official};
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
