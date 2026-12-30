import {zipSync,strToU8} from "fflate";
export type ReportCell=string|number;
export const xml=(s:unknown)=>String(s??"").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
export function workbook(rows:ReportCell[][]){
 const cells=rows.map((r,i)=>'<row r="'+(i+1)+'">'+r.map(v=>typeof v==="number"&&Number.isFinite(v)?'<c><v>'+v+'</v></c>':'<c t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>').join("")+'</row>').join("");
 const header='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 return zipSync(Object.fromEntries(Object.entries({
 "[Content_Types].xml":'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
 "_rels/.rels":'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
 "xl/workbook.xml":'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="گزارش" sheetId="1" r:id="rId1"/></sheets></workbook>',
 "xl/_rels/workbook.xml.rels":'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
 "xl/worksheets/sheet1.xml":'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews><sheetData>'+cells+'</sheetData></worksheet>'
 }).map(([name,value])=>[name,strToU8(header+value)])));
}
export type ReportColumn={key:string;label:string;value:(row:any)=>ReportCell;amount?:boolean;raw?:(row:any)=>unknown;currency?:(row:any)=>string};
export function reportTotals(rows:any[],columns:ReportColumn[]){
 const totals=new Map<string,bigint>();
 for(const c of columns.filter(c=>c.amount))for(const r of rows){
   const value=String(c.raw?.(r)??"");
   const m=/^(-?)(\d+)(?:\.(\d{1,2})0*)?$/.exec(value);
   if(!m)continue;
   const key=c.label+" ("+(c.currency?.(r)||r.currency||"IRR")+")";
   const n=(BigInt(m[2])*100n+BigInt((m[3]||"").padEnd(2,"0")))*(m[1]?-1n:1n);
   totals.set(key,(totals.get(key)||0n)+n);
 }
 return [...totals].map(([key,n])=>[key,(n<0n?"-":"")+( (n<0n?-n:n)/100n).toString()+"."+((n<0n?-n:n)%100n).toString().padStart(2,"0")]);
}
