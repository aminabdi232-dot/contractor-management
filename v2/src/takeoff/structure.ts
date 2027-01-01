// Recognize model-space schedules and column elevations in metric detail sheets.
// Use printed dimension overrides and cut lengths, never raw paper lengths.
type Note={x:number;y:number;t:string};
type Dim={x:number;y:number;n:number;horizontal:boolean};
export type Structural={steel:{diameter:number;kg:number}[];total:number;columns:{type:string;count:number;levels:number[];width:number;bars:{count:number;diameter:number;mm:number}[];ties:number;checked:boolean;starter:number;sections:string[]}[];joistZones:number};
const round=(x:number)=>Math.round(x*1000)/1000;
export function structure(entities:Iterable<any>):Structural{
 const notes:Note[]=[],dims:Dim[]=[],segments:{x:number;y:number;length:number}[]=[];
 for(const e of entities){
  if(e.inPaperSpace||e.isInvisible||e.layer?.isOff||e.layer?.isFrozen)continue;
  const kind=e.type||e.objectName;
  if(kind==="TEXT"&&e.insertPoint){
   const t=String(e.value||"").replace(/%%U/ig,"").trim().toUpperCase().replace(/\s+/g," ");
   if(t)notes.push({x:e.insertPoint.x,y:e.insertPoint.y,t});
  }else if(kind==="DIMENSION"&&e.firstPoint&&e.secondPoint){
   const a=e.firstPoint,b=e.secondPoint;
   const raw=String(e.text||"").trim();
   const n=/^\d+$/.test(raw)?Number(raw):Number(String([...(e.block?.entities||[])].find(v=>v.value)?.value||"").split(";").pop());
   if(n>0)dims.push({x:a.x,y:a.y,n,horizontal:Math.abs(a.x-b.x)>Math.abs(a.y-b.y)});
  }else if(kind==="LINE"&&e.startPoint&&e.endPoint){
   const a=e.startPoint,b=e.endPoint;
   if(Math.abs(a.y-b.y)<.01)segments.push({x:(a.x+b.x)/2,y:a.y,length:Math.abs(a.x-b.x)});
  }
 }
 const out:Structural={steel:[],total:0,columns:[],joistZones:notes.filter(n=>/^J\d+$/.test(n.t)).length};
 const header=notes.find(n=>/BAR STEEL SCHED/.test(n.t));
 if(header){
  const below=notes.filter(n=>n.y<header.y&&n.y>header.y-170&&Math.abs(n.x-header.x)<150);
  const weight=below.find(n=>n.t.startsWith("WEIGHT")),profile=below.find(n=>n.t==="PROFILE");
  const total=below.find(n=>/^[\d,]+\s*KG$/.test(n.t));
  if(weight&&profile&&total){
   for(const n of below.filter(n=>n.y<profile.y&&n.y>total.y&&Math.abs(n.x-profile.x)<15&&/^T *\d+$/.test(n.t))){
    const v=below.find(b=>Math.abs(n.y-b.y)<3&&Math.abs(b.x-weight.x)<20&&/^[\d,]+$/.test(b.t));
    if(v)out.steel.push({diameter:+n.t.slice(1),kg:Number(v.t.replaceAll(",",""))});
   }
   if(out.steel.reduce((a,b)=>a+b.kg,0)===parseInt(total.t.replaceAll(",","")))out.total=out.steel.reduce((a,b)=>a+b.kg,0);
   else out.steel=[];
  }
 }
 const layout=notes.find(n=>/COLUMNS? LAYOUT$/.test(n.t));
 if(!layout)return out;
 const plan=notes.filter(n=>n.y>layout.y&&n.y<layout.y+235&&Math.abs(n.x-layout.x)<200&&/^C\d+$/.test(n.t));
 for(const a of notes.filter(n=>/^SEC\. OF COL\. C\d+$/.test(n.t))){
  const type=a.t.split(" ").pop()!,count=plan.filter(n=>n.t===type).length;
  if(!count)continue;
  const local=notes.filter(n=>n.x>a.x-18&&n.x<a.x+100&&n.y>a.y&&n.y<a.y+190);
  const d=dims.filter(n=>n.x>a.x-18&&n.x<a.x+70&&n.y>a.y&&n.y<a.y+180);
  const levels=d.filter(n=>!n.horizontal&&n.n>2000&&n.n<6000).sort((a,b)=>a.y-b.y).map(n=>n.n);
  const width=d.find(n=>n.horizontal&&n.n>=200&&n.n<=800)?.n||0;
  const bars=local.slice().sort((p,q)=>p.y-q.y).filter(n=>/^L= *\d+( *\+ *\d+)*$/.test(n.t)).flatMap(n=>{
   const r=local.find(b=>Math.abs(b.x-n.x)<5&&b.y>n.y&&b.y<n.y+9&&/^\d+ T *\d+$/.test(b.t));
   if(!r)return [];
   const [count,diameter]=r.t.split("T").map(Number);
   return [{count,diameter,mm:n.t.slice(2).split("+").reduce((s,v)=>s+Number(v),0)}];
  });
  const ties=new Set(segments.filter(l=>Math.abs(l.x-a.x-45)<5&&l.y>a.y+20&&l.y<a.y+175&&l.length>17&&l.length<20).map(l=>round(l.y))).size;
  // Link every storey to the referenced transverse section, even when
  // the longitudinal reinforcement changes between levels.
  const refs=local.filter(n=>/^SEC\.-\d+$/.test(n.t)).sort((p,q)=>p.y-q.y);
  const sections=refs.map(r=>r.t.split("-")[1]);
  const checked=width>0&&levels.length>0&&refs.length===levels.length&&bars.length===levels.length&&refs.every(ref=>{
   const id=ref.t.split("-")[1];
   const section=notes.find(n=>n.t==="SECTION "+id+"-"+id);
   if(!section)return false;
   const sizes=dims.filter(d=>d.x>section.x&&d.x<section.x+50&&d.y>section.y&&d.y<section.y+80&&d.n===width);
   const bar=local.find(n=>Math.abs(n.y-ref.y)<10&&/^\d+ T *\d+$/.test(n.t));
   return sizes.some(d=>d.horizontal)&&sizes.some(d=>!d.horizontal)&&!!bar&&notes.some(n=>n.t===bar.t&&n.x>section.x&&n.x<section.x+70&&n.y>section.y&&n.y<section.y+80);
  });
  const starter=local.some(n=>n.t==="DOWELS")?local.filter(n=>n.y<a.y+26&&/^\d{3,4}$/.test(n.t)).reduce((sum,n)=>sum+Number(n.t),0):0;
  out.columns.push({type,count,levels,width,bars,ties,checked,starter,sections});
 }
 return out;
}

export function structuralRows(result:Structural){
 const rows:{description:string;unit:string;quantity:number;source:string}[]=[];
 const add=(description:string,unit:string,q:number,source:string)=>{if(q>0)rows.push({description,unit,quantity:round(q),source})};
 for(const s of result.steel)add("میلگرد قطر "+s.diameter+" • جدول کل نقشه","کیلوگرم",s.kg,"جدول طراح، شامل ستون‌ها");
 for(const c of result.columns){
  const label="ستون "+c.type;
  add(label,"عدد",c.count,"پلان ستون‌گذاری");
  if(!c.checked)continue;
  const length=c.levels.reduce((s,h)=>s+h,0)*c.count/1000,w=c.width/1000;
  const basis=c.count+" × ("+c.levels.join(" + ")+") / 1000 × "+w;
  add("حجم ناخالص بتن "+label,"مترمکعب",length*w*w,basis+" × "+w);
  add("سطح چهار وجه "+label+" پیش از کسورات","مترمربع",length*w*4,basis+" × 4");
  for(const [i,b] of c.bars.entries()){
   add("میلگرد طولی "+label+" قطر "+b.diameter+"، مقطع "+c.sections[i],"متر",c.count*b.count*b.mm/1000,c.count+" × "+b.count+" × "+b.mm+" / 1000");
   if(!i&&c.starter)add("ریشه "+label+" قطر "+b.diameter,"متر",c.count*b.count*c.starter/1000,c.count+" × "+b.count+" × "+c.starter+" / 1000");
  }
 }
 return rows;
}
