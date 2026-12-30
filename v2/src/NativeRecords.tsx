import {contractReference} from "./contractPresentation";
import {type SourcePdf,sourceFacts,displayInteger} from "./sourceFacts";
import {ArrowUpLeft, ListFilter} from "lucide-react";
import {persianCount} from "./workspaceData";
import "./native-records.css";

type Item = Record<string,any>;
type Option={id:string;label:string;contractId?:string;role?:string;projectId?:string;number?:string;currency?:string};
const labelOf=contractReference;
export function relationOptions(tables:Record<string,readonly Item[]>):Record<string,Option[]>{
  const contracts=new Map((tables.contracts||[]).map(x=>[x.id,labelOf(x)]));
  return Object.fromEntries(Object.entries(tables).map(([table,rows])=>[table,rows.map(x=>{
    if(table==="contracts")return {id:x.id,label:labelOf(x),number:x.contract_no||x.internal_no,role:x.contract_role,projectId:x.project_id,currency:x.currency};
    if(table==="progress_bills")return {
      id:x.id,contractId:x.contract_id,
      label:[x.bill_no||"بدون شماره",contracts.get(x.contract_id)].filter(Boolean).join(" · ")
    };
    return {id:x.id,label:x.display_name||x.name||x.title||(x.item_no?x.item_no+" | "+x.description:x.description)||"بدون عنوان"};
  })]));
}

export function ContractFilter({rows,relation,options,value,onChange}:{
  rows:Item[];relation:string;options:Option[];value:string;onChange:(value:string)=>void
}){
  const counts=new Map<string,number>();
  for(const row of rows)counts.set(row[relation],(counts.get(row[relation])||0)+1);
  const items=options.filter(x=>counts.has(x.id)||x.id===value);
  if(!items.length&&!value)return null;
  return <section className="contract-pick" aria-label="فیلتر قرارداد">
    <ListFilter size={19}/><label htmlFor="contract-pick">قرارداد {relation==="parent_contract_id"?"مادر":""}</label>
    <select value={value} onChange={e=>onChange(e.target.value)} id="contract-pick">
      <option value="">همهٔ قراردادها ({persianCount(rows.length)})</option>
      {value&&!items.some(x=>x.id===value)&&<option value={value}>قرارداد انتخاب‌شده</option>}
      {items.map(item=><option key={item.id} value={item.id}>{item.label} ({persianCount(counts.get(item.id)||0)})</option>)}
    </select>
    {value&&<button type="button" onClick={()=>onChange("")}>نمایش همه</button>}
  </section>;
}
export function ParentLinks({allowed,go,subcontract}:{allowed:{id:string}[];go:(id:string)=>void;subcontract:boolean}){
  const choices=[["quantities","متره و برآورد"],["subcontractors","پیمان‌های جزء"],["billing","صورت‌وضعیت‌ها"],["adjustment","تعدیل‌ها"]]
    .filter(([id])=>!subcontract||id==="quantities")
    .filter(([id])=>allowed.some(x=>x.id===id));
  return choices.length?<nav className="contract-links" aria-label="موارد مرتبط با این قرارداد">
    {choices.map(([id,text])=><button type="button" key={id} onClick={()=>go(id)}>{text}<ArrowUpLeft size={16}/></button>)}
  </nav>:null;
}
function SpreadsheetSource({row}:{row:Item}){
  const data=row.contract_data?.sourceExcel||row.import_data;
  if(!data||typeof data!=="object")return null;
  const facts: [string,unknown][] = row.import_data?[
    ["بلوک",data.block],["صورت‌وضعیت مرتبط",data.related],
    ["ادعایی تجمعی",data.claimed],["مبلغ تجمعی ثبت‌شده",data.approved],
    ["پرداخت تجمعی",data.cached?.paidTotal],["دوره بدون پای کار",data.cached?.withoutPeriod],
    ["تجمعی بدون پای کار",data.cached?.withoutTotal],["وضعیت در فایل",data.status]
  ]:[
    ["مدت",data.duration],["شرح مبلغ",data.amountText],["پیش‌پرداخت",data.advance],
    ["حسن انجام کار",data.retention],["نوع قرارداد",data.contractType],["شماره مناقصه",data.tenderNo],
    ["الحاقیه زمانی",data.timeAmendment],["فهرست بها",data.priceList],["مبنای تعدیل",data.adjustmentBase],
    ["ضرایب",data.coefficients],["کسورات",data.deductions],
    ["شماره‌های رزرو",Array.isArray(row.contract_data?.reservedNumbers)?row.contract_data.reservedNumbers.join("، "):""]
  ];
  return <details className="record-source" open={!!row.import_data}>
    <summary>جزئیات فایل اولیه {data.block?" · "+String(data.block):""}</summary>
    <dl>{facts.filter(([,v])=>v!=null&&v!=="").map(([label,v])=>
      <div key={label}><dt>{label}</dt><dd>{typeof v==="number"?persianCount(v):String(v)}</dd></div>)}</dl>
    {data.source&&<small>{String(data.source)}</small>}
  </details>;
}

function DocumentFacts({doc,offer=false}:{doc:SourcePdf;offer?:boolean}){
  const facts=sourceFacts(doc);
  if(!facts.length)return null;
  return <details className="record-source pdf-source" open={offer}>
    <summary>{offer?"مشخصات پیشنهاد قیمت":"مشخصات و شرایط سند قرارداد"}
      {Array.isArray(doc.warnings)&&!!doc.warnings.length&&<span className="source-flag">نیازمند تطبیق</span>}
    </summary>
    <dl>{facts.map(([k,v])=><div key={k} className={k==="موارد نیازمند تطبیق"?"source-warning":""}>
      <dt>{k}</dt><dd><bdi>{v}</bdi></dd></div>)}</dl>
  </details>;
}

export function RecordSource({row}:{row:Item}){
  const doc=row.contract_data?.sourcePdf;
  return <>
    {doc&&<DocumentFacts doc={doc}/>}
    <SpreadsheetSource row={row}/>
  </>;
}

export function PdfOffer({doc}:{doc?:SourcePdf}){
  if(!doc||typeof doc!=="object")return null;
  const items=Array.isArray(doc.items)?doc.items.filter(item=>item&&typeof item.title==="string"):[];
  return <section className="wide pdf-offer" aria-label="پیشنهاد قیمت">
    <strong>مبلغ پیشنهادی شرکت · {displayInteger(doc.amount)} ریال</strong>
    <DocumentFacts doc={doc} offer/>
    {items.length>0&&<div className="offer-lines" tabIndex={0} role="region" aria-label="ریز قیمت‌های پیشنهادی">
      <table><thead><tr>{["شرح ردیف","مقدار","واحد","بهای واحد (ریال)","مبلغ (ریال)"].map(k=><th key={k}>{k}</th>)}</tr></thead>
      <tbody>{items.map((item,index)=><tr key={index}><td>{item.title}</td><td>{displayInteger(item.quantity)}</td>
        <td>{typeof item.unit==="string"?item.unit:""}</td><td>{displayInteger(item.unitPrice)}</td><td>{displayInteger(item.total)}</td></tr>)}</tbody></table>
    </div>}
  </section>;
}
