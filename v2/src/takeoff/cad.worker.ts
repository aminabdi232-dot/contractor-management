import {DwgReader} from "@node-projects/acad-ts";
import DxfParser from "dxf-parser";
import {geometry,ifc} from "./cad";
self.onmessage=({data:{bytes,name}})=>{
 try{
 if(/\.dwg$/i.test(name)){
  const doc=DwgReader.readFromStream(bytes);
  self.postMessage(geometry(doc.modelSpace?.entities||[],name,doc.header?.insUnits||0));
 }else{
 const text=new TextDecoder().decode(bytes);
 if(/\.ifc$/i.test(name))self.postMessage(ifc(text,name));
 else {const doc=new DxfParser().parseSync(text);if(!doc)throw Error("DXF نامعتبر است.");
 self.postMessage(geometry(doc.entities,name,Number(doc.header?.$INSUNITS)))}
 }
 }catch(e){self.postMessage({error:String((e as Error).message||e)})}
};
