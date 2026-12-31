import {blankThresholds,digits,validThresholds,type Thresholds,type TenderPolicy} from "./tenderPolicy";
export type Signatory={name:string;title:string;authority:string};
export type CommissionMember={name:string;title:string;voting:boolean;present?:boolean};
export type BoardMember={name:string;title:string};
export type TenderConfiguration={
 revision:string;regulation_text:string;signatories:Signatory[];commission_members:CommissionMember[];
 technical_members:string[];board_members:BoardMember[];quorum_rule:string;
};
export type TenderSettings=TenderConfiguration&{thresholds:Thresholds;confirmed:boolean};
const str=(x:unknown)=>typeof x==="string"?x:"";
const list=(x:unknown)=>Array.isArray(x)?x:[];
export const DEFAULT_QUORUM="رسمیت جلسه: اکثریت اعضای دارای حق رأی؛ دعوت از همه اعضا الزامی است.";
export function normalizeSettings(raw:any,revision=""):TenderSettings{
 const t=raw?.thresholds||{};
 return {revision:revision||str(raw?.regulation_revision),regulation_text:str(raw?.regulation_text),
  thresholds:{...blankThresholds,basis:str(t.basis),small:digits(t.small),medium:digits(t.medium),major:digits(t.major)},confirmed:raw?.transaction_policy_confirmed===true,
  signatories:list(raw?.signatories).map(x=>({name:str(x?.name),title:str(x?.title),authority:str(x?.authority)})),
  commission_members:list(raw?.commission_members).map(x=>({name:str(x?.name),title:str(x?.title),voting:x?.voting!==false,present:false})),
  technical_members:list(raw?.technical_members).map(str),board_members:list(raw?.board_members).map(x=>({name:str(x?.name),title:str(x?.title)})),
  quorum_rule:str(raw?.quorum_rule)||DEFAULT_QUORUM};
}
export function settingsReady(s:TenderSettings){return s.confirmed&&validThresholds(s.thresholds);}
export function configurationSnapshot(s:TenderSettings):TenderConfiguration{
 return {revision:s.revision,regulation_text:s.regulation_text,signatories:s.signatories,commission_members:s.commission_members.map(m=>({...m,present:false})),technical_members:s.technical_members,board_members:s.board_members,quorum_rule:s.quorum_rule};
}
export function fillCompanyPolicy(p:TenderPolicy,s:TenderSettings):TenderPolicy{
 if(!settingsReady(s))return p;
 return {...p,thresholds:{...s.thresholds},confirmed:true,configuration:configurationSnapshot(s)};
}
export function serializeSettings(s:TenderSettings,previous:any,revision:string){
 return {...previous,thresholds:{basis:s.thresholds.basis.trim(),small:s.thresholds.small?Number(digits(s.thresholds.small)):"",medium:s.thresholds.medium?Number(digits(s.thresholds.medium)):"",major:s.thresholds.major?Number(digits(s.thresholds.major)):""},
 transaction_policy_confirmed:s.confirmed,regulation_revision:revision,regulation_text:s.regulation_text,
 signatories:s.signatories.filter(m=>m.name.trim()||m.title.trim()||m.authority.trim()),
 commission_members:s.commission_members.filter(m=>m.name.trim()||m.title.trim()).map(m=>({...m,present:false})),
 technical_members:s.technical_members.filter(x=>x.trim()),board_members:s.board_members.filter(m=>m.name.trim()||m.title.trim()),quorum_rule:s.quorum_rule};
}
export function signerSummary(config?:TenderConfiguration){return config?.signatories.filter(m=>m.name||m.title).map(m=>[m.name,m.title,m.authority].filter(Boolean).join(" — ")).join("؛ ")||"";}
