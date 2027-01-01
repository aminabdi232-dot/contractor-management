import {structure} from "./structure";
import {readDwg} from "./dwgReader";
import DxfParser from "dxf-parser";
import {geometry,ifc} from "./cad";
self.onmessage=({data:{bytes,name}})=>{
 try{
 if(/\.dwg$/i.test(name)){
  self.postMessage({progress:"در حال بازکردن داده‌های DWG و خواندن اجزای نقشه…"});
  const doc=readDwg(bytes);
  const entities=Array.from(doc.modelSpace?.entities||[]);
  self.postMessage({progress:"در حال پردازش هندسه و جزئیات سازه…"});
  const sheet=geometry(entities,name,doc.header?.insUnits||0);
  try{
   const report=structure(entities);
   if(report.columns.length||report.survey?.items.length||report.joistZones){sheet.structure=report;sheet.trade="سازه";}
  }catch{sheet.notice+=" • تحلیل جزئیات سازه انجام نشد."}
  self.postMessage(sheet);
 }else{
 const text=new TextDecoder().decode(bytes);
 if(/\.ifc$/i.test(name))self.postMessage(ifc(text,name));
 else {const doc=new DxfParser().parseSync(text);if(!doc)throw Error("DXF نامعتبر است.");
 self.postMessage(geometry(doc.entities,name,Number(doc.header?.$INSUNITS)))}
 }
 }catch(e){self.postMessage({error:String((e as Error).message||e)})}
};
