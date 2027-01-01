import {normalizeCad,type Shape,type Point,type Sheet} from "./geometry";
export function geometry(entities:Iterable<any>,name:string,unit:number){
 const shapes:Shape[]=[];let skip=0,count=0;
 for(const e of entities){
  if(e.inPaperSpace||e.visible===false||e.layer?.isOff||e.layer?.isFrozen){skip++;continue}
  const type=String(e.type||e.objectName).toUpperCase(),layer=String(e.layer?.name||e.layer||"0");
  const point=(v:any):Point=>[+v.x,+v.y];
  let points:Point[]=[],closed=false;
  if(type==="LINE")points=(e.vertices||[e.startPoint,e.endPoint]).map(point);
  else if(type==="POLYLINE"||type==="LWPOLYLINE"){
   const verts=Array.from<any>(e.vertices||[]);
   if(verts.some(v=>v.bulge)){skip++;continue}
   points=verts.map(v=>point(v.location||v));closed=!!(e.shape||e.isClosed);
  }else if(type==="CIRCLE"||type==="ARC"){
   closed=type==="CIRCLE";const a=closed?0:e.startAngle;let b=closed?2*Math.PI:e.endAngle;if(b<a)b+=2*Math.PI;
   for(let i=0;i<=128;i++){const t=a+(b-a)*i/128;points.push([e.center.x+e.radius*Math.cos(t),e.center.y+e.radius*Math.sin(t)])}
  }else if(type==="INSERT"||type==="POINT"){points=[point(e.position||e.insertPoint||e.location)]}
  else {skip++;continue}
  if(!points.length||points.some(p=>!p.every(Number.isFinite))){skip++;continue}
  count+=points.length;if(count>250000||shapes.length>=20000)throw Error("نقشه را به شیت‌های کوچک‌تر تقسیم کنید.");
  shapes.push({layer:type==="INSERT"?layer+" "+(e.name||e.block?.name||""):layer,points,closed});
 }
 return normalizeCad(shapes,name,unit,skip);
}
export function ifc(text:string,name:string):Sheet{
 if(!text.includes("ISO-10303-21")||!text.includes("IFC"))throw Error("فایل IFC معتبر نیست.");
 const shapes:Shape[]=[];
 const unit:Record<string,string>={LENGTH:"متر",AREA:"مترمربع",VOLUME:"مترمکعب",COUNT:"عدد",WEIGHT:"کیلوگرم"};
 const dims:Record<string,string>={LENGTH:"METRE",AREA:"SQUARE_METRE",VOLUME:"CUBIC_METRE",WEIGHT:"GRAM"};
 const refs=new Map([...text.matchAll(/#(\d+)\s*=\s*IFCSIUNIT\(([^;]*)\);/gi)].map(m=>[m[1],m[2].replace(/\s/g,"")]));
 const assignment=text.match(/IFCUNITASSIGNMENT\s*\(\(([^;]+)\)\)/i)?.[1]||"";
 const available=[...assignment.matchAll(/#(\d+)/g)].map(m=>refs.get(m[1])||"");
 for(const m of text.matchAll(/#(\d+)\s*=\s*IFCQUANTITY(LENGTH|AREA|VOLUME|COUNT|WEIGHT)\s*\(\s*'([^']*)'\s*,\s*(?:\$|'[^']*')\s*,\s*(\$|#\d+)\s*,\s*([\d.E+\-]+)\s*[,)]/gi)){
  const key=m[2].toUpperCase(),spec=m[4]==="$"?available.find(s=>s.includes("."+dims[key]+".")):refs.get(m[4].slice(1));
  if(key!=="COUNT"&&(!spec||!spec.endsWith("."+dims[key]+".")))continue;
  const prefix=spec?.split(",")[2]||"$",scale:Record<string,number>={"$":1,".MILLI.":.001,".CENTI.":.01,".KILO.":1000};
  const value=Number(m[5])*(scale[prefix]**(key==="AREA"?2:key==="VOLUME"?3:1))/(key==="WEIGHT"?1000:1);
  if(value>0&&Number.isFinite(value))shapes.push({layer:m[3]+" #"+m[1],closed:false,points:[],value,unit:unit[key]});
 }
 if(!shapes.length||shapes.length>20000)throw Error("مقادیر استاندارد IFC و واحدهای SI پروژه را در خروجی فعال کنید یا فایل را تفکیک کنید.");
 return {name,id:crypto.randomUUID(),width:1,height:1,scale:1,shapes,trade:"سازه",notice:"مقادیر ثبت‌شده IFC با شناسه منبع، بدون نمایش سه‌بعدی. مقادیر خالص و ناخالص را هم‌زمان انتخاب نکنید."};
}
