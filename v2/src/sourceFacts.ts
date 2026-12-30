import {persianCount} from "./workspaceData";

// Imported records can also carry the original spreadsheet. Keep both sources distinct.
export type SourcePdf = {
  filename?:string; date?:string; subject?:string; number?:string; duration?:string;
  owner?:string; terms?:string[]; warnings?:string[]; sources?:string;
  amount?:number; items?:Array<{title:string;quantity:number;unit:string;unitPrice:number;total:number}>;
};
export function sourceFacts(doc?:SourcePdf):[string,string][]{
  if(!doc||typeof doc!=="object")return [];
  const text=(v:unknown)=>typeof v==="string"?v.trim():"";
  const lines=(v:unknown)=>Array.isArray(v)?v.map(text).filter(Boolean).join("\n"):"";
  const facts:[string,string][]=[
    ["شماره روی سند",text(doc.number)],["تاریخ سند",text(doc.date)],
    ["موضوع",text(doc.subject)],["مالک پروژه در پیشنهاد",text(doc.owner)],
    ["مدت و مبنای شروع",text(doc.duration)],
    ["شرایط سند",lines(doc.terms)],["موارد نیازمند تطبیق",lines(doc.warnings)],
    ["منبع سند",[text(doc.filename),text(doc.sources)].filter(Boolean).join(" · ")]
  ];
  return facts.filter(([,v])=>v!=="");
}
export function displayInteger(v:unknown){
  return typeof v==="number"&&Number.isSafeInteger(v)?persianCount(v):"—";
}
