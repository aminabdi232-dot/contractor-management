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
const {readDwg,setDwgBitPosition}=await load("dwgReader");
const read=readDwg(new Uint8Array(binary).buffer);assert(Math.abs(length(geometry(read.modelSpace.entities,"dwg",6).shapes[0].points)-5)<1e-8);
// DWG pages can expand well past the signed 32-bit bit-address limit.
for(const byte of [0,2**28-1,2**28,2**29,604270873]){
 for(const shift of [0,3,7]){
  const mock={stream:{length:604270874},position:0,bitShift:0,advanceByte(){this.position++}};
  setDwgBitPosition.call(mock,byte*8+shift);
  assert.equal(mock.position,byte+(shift>0?1:0));assert.equal(mock.bitShift,shift);
 }
}
for(const invalid of [-1,Infinity,604270874*8+1,1.5])assert.throws(()=>setDwgBitPosition.call({stream:{length:604270874}},invalid));
console.log("PASS DWG bit positions across 256 MiB, 512 MiB, and invalid boundaries");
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
assert.deepEqual(structure(steel),structure([]));
const incomplete=structure([label(0,0,"COLUMNS LAYOUT"),label(5,25,"C8"),label(0,-300,"SEC. OF COL. C8")]);
assert.equal(structuralRows(incomplete).length,1);
assert.equal(incomplete.columns[0].checked,false);
console.log("PASS schedule independence and missing section guard");
const {combine}=await load("independent");
const base={columns:[{count:2,width:350,levels:[4000],checked:true}],survey:{items:[],joints:[]}};
const planDoc={columns:[],survey:{items:[],joints:[2],depths:[400,350]}};
assert.equal(combine(base,planDoc).net,10.15);
assert.equal(combine(planDoc,base).deduction,1.05);
assert.equal(combine(base).net,null);
assert.throws(()=>combine(base,base));
assert.throws(()=>combine({...base,survey:planDoc.survey},planDoc));
{
 const {survey}=await load("independent");
 const note=(x,y,t,rot=0)=>({x,y,t,rot});
 const edge=(a,b,l="4")=>({a,b,l});
 const details=[
  note(0,0,"FRAMING PLAN AT ELEV. +3"),note(1,3,"SC.1:100"),
  note(300,0,"BEAM B-1"),note(325,65,"2 T 20"),note(325,55,"1 T 20"),
  note(325,10,"3 T 20"),note(325,40,"T 10@120"),note(325,35,"L=1200")
 ];
 const run=(more,edges,cols=[])=>survey({columns:[]},[...details,...more],[{x:301,y:60,horizontal:false,n:400}],edges,cols);
 const beam=[edge([20,28],[90,28]),edge([20,32],[90,32])];
 const r=run([note(48,24,"BEAM B1")],beam);
 assert.deepEqual(r.items.map(i=>[i.dia,i.count,i.cut]),[[20,5,7.64],[20,1,5.307],[10,56,1.2]]);
 const proj=run([note(50,24,"BEAM B1")],beam,[[28,30]]);
 assert.deepEqual(proj.items.filter(i=>i.label.includes("سراسری")).map(i=>i.cut),[1.12,6.52]);
 const shaft=[edge([20,17],[20,24],"TEXT"),edge([24,17],[24,24],"TEXT"),
  edge([8,22],[17,22],"TEXT"),edge([17,22],[22,20],"TEXT")];
 assert.deepEqual(run([note(8,23,"VOID")],shaft).warnings,[]);
 const viaLeader=run([note(8,23,"BEAM B1")],shaft);
 assert.equal(viaLeader.items[0].cut,1.34);
 assert.deepEqual(viaLeader.warnings,[]);
 console.log("PASS beam returns, column supports, voids and leader callouts");
}
{const {survey}=await load("independent");
const doc={columns:[],joistZones:1},tag=(x,y,t)=>({x,y,rot:0,t}),note=tag(32,36,'J3');
const notes=[tag(0,0,'FRAMING PLAN AT ELEV +3.62'),tag(0,-3,'SC.1:100'),note,tag(500,0,'DETAILS OF JOIST'),tag(510,65,'500'),tag(520,85,'1 O 10 @ 500'),tag(535,65,'O 6 AT 25CM.'),tag(520,64,'L=2000'),tag(535,64,'L=2000'),tag(530,80,'1 O 14 IF L>6M'),tag(500,-300,'JOIST SECTION (J3) 6<L<7M'),tag(520,-280,'3 O 12'),tag(520,-230,'1 O 12'),tag(580,-280,'3 O 12'),tag(580,-230,'1 O 12'),tag(520,-234,'2O6 OR 1O 10')];
const dims=[{x:520,y:-280,n:120,horizontal:true}];
const es=[8,12,79,83].flatMap(k=>[{a:[8,k+20],b:[83,k+20],l:"4"},{a:[k,28],b:[k,103],l:"4"}]);
const run=(n,d)=>survey(doc,n,d,es,[]);
const normal=run(notes,dims),dup=run([...notes,note],dims),missing=run(notes,[]);
const take=(type,name)=>normal.items.find(i=>i.part===type&&i.label.includes(name));
assert.equal(normal.zones,1);
assert.equal(take("تیرچه","بالا").count,22);
assert.equal(take("تیرچه","بالا").cut,6.9);
assert.equal(take("سقف","توزیعی").count,14);
assert.deepEqual(normal.items,dup.items);
assert.equal(missing.zones,0);
console.log('PASS synthetic double joist pitch + independent distribution + duplicate + missing width guards')
}
{
 const {weightAudit}=await load("weightAudit");
 const items=[{part:"پی",dia:12,kg:105},{part:"تیرچه",dia:12,kg:1},{part:"ستون",dia:22,kg:44}];
 const rows=weightAudit(items,{d12:"۱۰۰",d22:"٠",medium:"۱۰۶٫۰",total:"150"});
 assert.equal(rows[0].error,6);
 assert.equal(rows[1].error,null);
 assert.equal(rows.at(-3).error,0);
 assert.equal(rows.at(-1).kg,150);
 assert.equal(weightAudit(items.slice(0,1),{d12:"100"})[0].verdict,"نیازمند بررسی");
 assert.equal(weightAudit(items,{})[0].kg,rows[0].kg);
 assert.equal(weightAudit(items,{})[0].error,null);
}
{
 const {survey}=await load("independent");
 const tag=(x,y,t)=>({x,y,t,rot:0});
 const line=(l,a,b)=>({l,a,b});
 const points=[tag(0,0,"FOUNDATION PLAN"),tag(300,0,"TIE BEAM SECTION"),tag(200,0,"SECTION A-A"),
   tag(205,60,"T 18 @ 250"),tag(235,60,"T 18 @ 250"),tag(230,71,"T 12 @ 250"),
   tag(210,55,"1050"),tag(206,54,"300"),tag(220,54,"300")];
 const plan=[line("4",[0,20],[60,20]),line("4",[0,32],[60,32]),
   line("@leader",[202,30],[221,59]),line("@leader",[226,46],[250,70]),
   ...[30,46].flatMap(y=>[0,12,24,36,48].map(x=>line("@dot",[200+x,y],[201+x,y])))];
 const run=(p,l)=>survey({columns:[]},p,[],l,[]).items;
 const items=run(points,plan);
 assert.deepEqual(items.map(i=>[i.dia,i.count]),[[18,10],[18,25],[12,25]]);
 assert.deepEqual(run([...points].reverse(),plan),items);
 assert.equal(run(points,plan.filter(e=>e.l!=="@leader")).length,0);
 const section=[tag(0,0,"SEC. OF COL. C1"),tag(68,33,"AT 150"),tag(68,55,"AT 300"),
  tag(69,60,"5 T 10"),tag(70,58,"3 T 10"),tag(70,120,"2 T 10"),tag(200,0,"SECTION 1-1"),
  tag(246,42,"L=1200"),tag(246,22,"L=450")];
 const doc={columns:[{type:"C1",width:350,checked:true,count:1,levels:[4020],sections:["1"],bars:[{diameter:18,count:12,mm:4820}]}]};
 const pins=[line("@pin",[224,32],[224,56.5]),line("@pin",[216,38],[240.5,38])];
 const joint=survey(doc,section,[],pins,[]);
 assert.equal(joint.items.length,3);
 assert.equal(joint.items[2].count,joint.items[1].count*2);
 assert.equal(survey(doc,section,[],[],[]).items.length,2);
 console.log("PASS leader-linked top and bottom mats, section counts and drawn cross-ties");
}
{
 const {pricingRows,structuralCandidates}=await load("pricingRows");
 const result={items:[{part:"پی",dia:16,kg:12.34},{part:"پی",dia:16,kg:3.21},{part:"تیر",dia:16,kg:5}],net:2.5,gross:8,deduction:5.5};
 const rows=pricingRows(result);
 assert.deepEqual(rows.map(x=>x.quantity),["15.55","5","2.5"]);
 assert.equal(pricingRows({...result,net:null}).length,2);
 const catalog=["070101","070102","070202","070203"].map(code=>({code,unit:"کیلوگرم",discipline:"11"}));
 const line=structuralCandidates({...rows[0],accepted:false,candidates:[]},catalog);
 assert.deepEqual(line.candidates.map(c=>c.row.code),["070102","070202"]);
 assert.equal(line.accepted,false);
 assert.equal(line.selected,undefined);
 assert.equal(structuralCandidates(line,[]).selected,undefined);
 console.log("PASS structural transfer groups quantities, excludes totals and uses only applicable price bands");
}
