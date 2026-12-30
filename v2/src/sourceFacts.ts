import {persianCount} from "./workspaceData";

// Imported records can also carry the original spreadsheet. Keep both sources distinct.
export type SourcePdf = {
  filename?:string; date?:string; subject?:string; number?:string; duration?:string;
  owner?:string; terms?:string[]; warnings?:string[]; sources?:string;
  participants?:Array<{name:string;role:string;representatives?:Array<{name:string;title?:string}>}>;
  breakdown?:Array<{title:string;percent:number}>;
  pricing?:{lineCount:number;subtotal:number;coefficient:number;contractTotal:number};
  moreTerms?:string[];
  amount?:number; items?:Array<{title:string;quantity:number;unit:string;unitPrice:number;total:number}>;
};
export function sourceFacts(doc?:SourcePdf):[string,string][]{
  if(!doc||typeof doc!=="object")return [];
  const text=(v:unknown)=>typeof v==="string"?v.trim():"";
  const lines=(v:unknown)=>Array.isArray(v)?v.map(text).filter(Boolean).join("\n"):"";
  const participants=Array.isArray(doc.participants)?doc.participants.map(p=>{
    const people=Array.isArray(p?.representatives)?p.representatives.map(r=>
      [text(r?.name),text(r?.title)].filter(Boolean).join("، ")).filter(Boolean):[];
    return [text(p?.role),text(p?.name),people.join(" / ")].filter(Boolean).join(" · ");
  }):[];
  const breakdown=Array.isArray(doc.breakdown)?doc.breakdown.map(b=>
    text(b?.title)&&Number.isFinite(b?.percent)?text(b.title)+" · "+b.percent.toLocaleString("fa-IR")+"٪":""):[];
  const pricing=doc.pricing;
  const rate=pricing&&Number.isFinite(pricing.coefficient)&&pricing.coefficient!==1
    ?" با ضریب بالاسری "+pricing.coefficient.toLocaleString("fa-IR"):"";
  const facts:[string,string][]=[
    ["شماره روی سند",text(doc.number)],["تاریخ سند",text(doc.date)],
    ["موضوع",text(doc.subject)],["مالک پروژه در پیشنهاد",text(doc.owner)],
    ["طرفین و نمایندگان مندرج در سند",lines(participants)],
    ["مدت و مبنای شروع",text(doc.duration)],
    ["مبالغ پیوست در زمان ثبت",pricing&&Number.isSafeInteger(pricing.lineCount)?
      displayInteger(pricing.lineCount)+" ردیف به جمع "+displayInteger(pricing.subtotal)+" ریال"+rate+"\nمبلغ قرارداد "+displayInteger(pricing.contractTotal)+" ریال":""],
    ["ساختار شکست کار",lines(breakdown)],
    ["شرایط سند",lines([lines(doc.terms),lines(doc.moreTerms)])],["موارد نیازمند تطبیق",lines(doc.warnings)],
    ["منبع سند",[text(doc.filename),text(doc.sources)].filter(Boolean).join(" · ")]
  ];
  return facts.filter(([,v])=>v!=="");
}
export function displayInteger(v:unknown){
  return typeof v==="number"&&Number.isSafeInteger(v)?persianCount(v):"—";
}
