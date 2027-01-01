import {structure} from "./structure";
import {DwgReader} from "@node-projects/acad-ts";
import DxfParser from "dxf-parser";
import {geometry,ifc} from "./cad";
self.onmessage=({data:{bytes,name}})=>{
 try{
 if(/\.dwg$/i.test(name)){
  const doc=DwgReader.readFromStream(bytes);
  const entities=Array.from(doc.modelSpace?.entities||[]);
  const sheet=geometry(entities,name,doc.header?.insUnits||0);
  try{
   const report=structure(entities);
   if(report.columns.length||report.survey?.items.length||report.joistZones)sheet.structure=report;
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
