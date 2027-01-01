import {buildSync} from "esbuild";
import assert from "node:assert/strict";
import {CadDocument,DwgWriter,DwgReader,Line,XYZ} from "@node-projects/acad-ts";
import DxfParser from "dxf-parser";
async function load(file){
 const r=buildSync({entryPoints:["src/takeoff/"+file+".ts"],bundle:true,format:"esm",platform:"node",write:false});
 return import("data:text/javascript;base64,"+Buffer.from(r.outputFiles[0].text).toString("base64"));
}
const {geometry,ifc}=await load("cad"),{length,area,measure,quantity,regions,conflicts}=await load("geometry"),{activities,schedule,method,projectXml}=await load("planning");
for(let i=1;i<=10;i++){
 const w=3*i,h=4*i;
 const dxf=['0','SECTION','2','ENTITIES','0','LINE','8','PIPE','10','0','20','0','11',w,'21',h,'0','ENDSEC','0','EOF'].join('\n');
 const doc=new DxfParser().parseSync(dxf);
 const sheet=geometry(doc.entities,"test",6);
 assert(Math.abs(measure(sheet.shapes[0],sheet.scale,"متر")-5*i)<1e-8);
 const s={closed:true,points:[[0,0],[w,0],[w,h],[0,h]]};
 assert.equal(area(s.points),w*h);
 assert.equal(measure(s,1,"متر"),2*(w+h));
 assert.equal(measure(s,.5,"مترمربع"),w*h/4);
 const img=new Uint8ClampedArray(200*200*4).fill(255);
 for(let y=10;y<=10+h+10;y++)for(let x=10;x<=10+w+10;x++)if(y===10||x===10||x===20+w||y===20+h)img.fill(0,(y*200+x)*4,(y*200+x)*4+3);
 const [region]=regions(img,200,200);assert.equal(measure(region,1,"مترمربع"),(w+9)*(h+9));
 console.log("PASS drawing",i,"DXF length, scaled area, perimeter and synthetic scan");
}
const doc=new CadDocument();doc.header.insUnits=6;doc.modelSpace.entities.add(new Line(new XYZ(1,1,0),new XYZ(4,5,0)));
const binary=DwgWriter.writeToBuffer(doc);
const read=DwgReader.readFromStream(new Uint8Array(binary).buffer);assert(Math.abs(length(geometry(read.modelSpace.entities,"dwg",6).shapes[0].points)-5)<1e-8);
const model=ifc("ISO-10303-21;#1=IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.);#2=IFCUNITASSIGNMENT((#1));#3=IFCQUANTITYLENGTH('Length',$,$,3450.,$);","model");
assert.equal(model.shapes[0].value,3.45);
const m={base:50,factor:.2,times:2,deduct:1,shape:{points:[[0,1],[1,1]]},description:"بتن",unit:"مترمکعب",zone:"A",sheet:"a",id:"a"};
assert.equal(quantity(m),18);assert.equal(conflicts([m,{...m,id:"b",sheet:"b",base:57}]).length,1);
assert.throws(()=>measure(m.shape,0,"متر"));
const rows=activities([{...m,accepted:true,selected:{code:"12345",discipline:"11",description:"بتن"},quantity:"18"}]);assert.equal(rows.length,1);
const a={...rows[0],rate:9};assert.ok(method([a],"test",true,"X").includes("کیفیت"));
const plan=schedule([a,a],"2027-01-07",4,true);assert.equal(plan.tasks[0].to,"2027-01-09");assert.equal(plan.tasks[1].to,"2027-01-11");assert(plan.late);
assert.throws(()=>schedule(rows,"2027-01-07",4,true));
assert(projectXml(plan,"A & B").includes("A &amp; B"));assert(projectXml(plan,"X").includes("<PredecessorUID>1"));
console.log("PASS DWG roundtrip, IFC SI, quantity, conflict, scale, method, calendar and Project XML");
const {structure,structuralRows}=await load("structure");
const label=(x,y,value)=>({type:"TEXT",insertPoint:{x,y},value});
const steel=[label(0,0,"BAR STEEL SCHEDULE"),label(15,-20,"PROFILE"),label(50,-20,"WEIGHT"),label(15,-40,"T 12"),label(50,-40,"125"),label(50,-70,"125 KG")];
assert.equal(structure(steel).total,125);
assert.equal(structure([...steel.slice(0,-1),label(50,-70,"200 KG")]).steel.length,0);
const incomplete=structure([label(0,0,"COLUMNS LAYOUT"),label(5,25,"C8"),label(0,-300,"SEC. OF COL. C8")]);
assert.equal(structuralRows(incomplete).length,1);
assert.equal(incomplete.columns[0].checked,false);
console.log("PASS structural schedule reconciliation and missing section guard");
