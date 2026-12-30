import { billIndex, billText } from "./billMath";
import type { BillEntry, ContractEntry } from "./types";
export type Entry = BillEntry | ContractEntry;
export type Section = "contracts" | "billing" | "adjustment";
export type Permission = {can_view:boolean; can_create:boolean; can_update:boolean; can_delete:boolean};
export type Rights = Partial<Record<Section,Permission>>;
export type Saved = {ledger:Section;entry_key:string;payload:Entry;project_id:string|null;revision:number};
export type Change = Saved & {op:"insert"|"update"|"delete"};
export type OfficialContract={id:string;contract_no:string|null;title:string;project_id:string|null};
export type RegisterAPI = {
  load:()=>Promise<{records:Saved[];projects:{id:string;name:string}[];official:OfficialContract[]|null}>;
  save:(changes:Change[])=>Promise<number>;
};
export const isContract=(r:Entry):r is ContractEntry=>"internalNo" in r;
export const ledger=(r:Entry):Section=>isContract(r)?"contracts":r.kind==="work"?"billing":"adjustment";
const contractKey=(s:string)=>billText(s.normalize("NFKC")).replace(/[–—−]/g,"-").replace(/[\u200e\u202a-\u202eـ]/g,"");
const identity=(r:Entry)=>isContract(r)?"c:"+contractKey(r.internalNo):"b:"+billIndex(r);
// Number matches are review hints only. Never modify official or signed contracts.
export function matchOfficial(rows:Entry[],official:OfficialContract[]){
  const numbers=new Map<string,OfficialContract[]>();
  for(const record of official){
    if(!record.contract_no?.trim())continue;
    const k=contractKey(record.contract_no);
    if(!numbers.has(k))numbers.set(k,[]);
    numbers.get(k)!.push(record);
  }
  return rows.filter(isContract).flatMap(row=>{
    const candidates=[...new Set([row.internalNo,row.originalNo].flatMap(n=>numbers.get(contractKey(n))||[]))];
    return candidates.length?[{row,candidates}]:[];
  });
}
export const group=(r:Entry)=>isContract(r)?r.parentId||r.id:billText(r.block);
export const fa=(n:number)=>n.toLocaleString("fa-IR");
const backupFormat="engineering-ledgers-1";
export function backup(rows:Entry[],contracts:boolean,companyName?:string) {
  const section=contracts?"contracts":"bills";
  const blob=new Blob([JSON.stringify({format:backupFormat,section,companyName,rows},null,2)],{type:"application/json"});
  const link=document.createElement("a");
  link.download=section+"-ledger.json";
  link.href=URL.createObjectURL(blob);
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
const finite=(x:unknown)=>typeof x==="number"&&Number.isFinite(x)&&Math.abs(x)<=Number.MAX_SAFE_INTEGER;
const str=(x:unknown)=>typeof x==="string"&&x.length<50000;
function valid(r:any,contracts:boolean) {
  if(!r||typeof r!=="object"||!str(r.id)||!r.id.trim()||r.id.length>256||isContract(r)!==contracts)return false;
  const text=contracts?"project internalNo originalNo subject start end duration employer contractor amountText timeAmendment tenderNo retention priceList adjustmentBase coefficients deductions contractType notes":"block related start end sent notified status paymentDate";
  const numbers=contracts?"amount advance advanceRate":"claimed approved paid materials";
  const extra=contracts?"parentId reserved currency":"kind no cached formulaApproval";
  const keys=new Set((text+" "+numbers+" "+extra+" id warnings source projectName").split(" "));
  if(Object.keys(r).some(x=>!keys.has(x))||text.split(" ").some(k=>!str(r[k]))||
      numbers.split(" ").some(k=>r[k]!==null&&!finite(r[k]))||
      (r.projectName!==undefined&&(!str(r.projectName)||!r.projectName.trim()))||(r.source!==undefined&&!str(r.source))||(r.warnings!==undefined&&(!Array.isArray(r.warnings)||!r.warnings.every(str))))return false;
  if(contracts)return r.internalNo.trim()&&(r.parentId===null||str(r.parentId)&&r.parentId.trim())&&
    typeof r.reserved==="boolean"&&["IRR","USD","IRT","EUR"].includes(r.currency);
  return r.block.trim()&&["work","adjustment"].includes(r.kind)&&Number.isSafeInteger(r.no)&&r.no>0&&r.no<1e9&&
    typeof r.formulaApproval==="boolean"&&(r.cached===undefined||r.cached&&typeof r.cached==="object"&&!Array.isArray(r.cached)&&
    Object.entries(r.cached).every(([k,v])=>["claimedPeriod","approvedPeriod","paidTotal","withoutTotal","withoutPeriod"].includes(k)&&finite(v)));
}
export function checkEntries(rows:Entry[],contracts:boolean) {
  if(!Array.isArray(rows)||rows.some(r=>!valid(r,contracts)))throw new Error("ساختار ردیف‌ها معتبر نیست. شماره‌های ثبت و مقادیر پرونده را بررسی کنید.");
  const ids=new Map(rows.map(r=>[r.id,r]));
  if(ids.size!==rows.length||new Set(rows.map(identity)).size!==rows.length)throw new Error("شماره یا شناسه تکراری است.");
  for(const r of rows)if(isContract(r)&&r.parentId){
    const p=ids.get(r.parentId);
    if(!p||!isContract(p)||p.parentId)throw new Error("قرارداد مادر در دسترس نیست یا با زیرمجموعه مطابقت ندارد.");
  }
}
export function restore(json:string,contracts:boolean,companyName?:string):Entry[]{
  let b;
  try{b=JSON.parse(json)}catch{throw new Error("پرونده پشتیبان قابل خواندن نیست.")}
  if(b?.format!==backupFormat||b.section!==(contracts?"contracts":"bills"))throw new Error("پشتیبان مربوط به این دفتر را انتخاب کنید.");
  if(b.companyName!==undefined&&(!str(b.companyName)||!companyName||billText(companyName)!==billText(b.companyName)))
    throw new Error("نام شرکت در نسخه پشتیبان با شرکت انتخاب‌شده یکسان نیست. پیش از ورود اطلاعات، شرکت را بررسی کنید.");
  checkEntries(b.rows,contracts);
  return b.rows;
}
// Only propose an exact, unique name match. Never guess a company or project identifier.
export function bindByName(rows:Entry[],projects:{id:string;name:string}[],current:Map<string,string|null>){
  const next=new Map(current);
  for(const entry of rows){
    if(!entry.projectName||next.has(group(entry)))continue;
    const matches=projects.filter(p=>billText(p.name)===billText(entry.projectName!));
    if(matches.length===1)next.set(group(entry),matches[0].id);
  }
  return next;
}
// Match by business number even if a manually entered record already has a UUID.
export function additions(old:Entry[],incoming:Entry[],rights:Rights){
  const existing=new Map(old.map(r=>[identity(r),r])),ids=new Map(old.map(r=>[r.id,r]));
  const parents=new Map<string,string>(),rows:Entry[]=[];
  let skipped=0,blocked=0;
  for(let r of [...incoming].sort((a,b)=>Number(isContract(a)&&!!a.parentId)-Number(isContract(b)&&!!b.parentId))){
    const p=rights[ledger(r)];
    if(!p?.can_view||!p.can_create){blocked++;continue}
    const match=existing.get(identity(r));
    if(match){
      if(isContract(r)&&!r.parentId){
        if(!isContract(match)||match.parentId)throw new Error("شماره قرارداد مادر قبلاً برای قرارداد جزء ثبت شده است.");
        parents.set(r.id,match.id);
      }
      skipped++;continue;
    }
    if(ids.has(r.id))throw new Error("شناسه موجود با شماره دیگری ثبت شده است. شماره‌ها را تطبیق دهید.");
    if(isContract(r)&&r.parentId)r={...r,parentId:parents.get(r.parentId)||r.parentId};
    rows.push(r);
  }
  return {rows,skipped,blocked};
}
export function diff(base:Saved[],rows:Entry[],bindings:Map<string,string|null>):Change[]{
  const before=new Map(base.map(r=>[r.entry_key,r]));
  const changes:Change[]=[];
  for(const payload of rows){
    const key=payload.id,old=before.get(key),target=ledger(payload);
    const project_id=bindings.has(group(payload))?bindings.get(group(payload))!:old?.project_id??null;
    const next={payload,ledger:target,entry_key:key,project_id};
    if(!old||old.ledger!==target)changes.push({...next,revision:0,op:"insert"});
    else {
      before.delete(key);
      if(project_id!==old.project_id||JSON.stringify(payload)!==JSON.stringify(old.payload))
        changes.push({...next,revision:old.revision,op:"update"});
    }
  }
  return changes.concat([...before.values()].map(item=>({...item,op:"delete" as const})));
}
export function committed(base:Saved[],changes:Change[]):Saved[]{
  const result=new Map(base.map(item=>[item.ledger+":"+item.entry_key,item]));
  for(const {op,...item} of changes){
    const key=item.ledger+":"+item.entry_key;
    if(op==="delete")result.delete(key);
    else result.set(key,{...item,revision:item.revision+1});
  }
  return [...result.values()];
}
