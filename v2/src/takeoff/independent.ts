import type {Structural} from "./structure";
type Pt=[number,number];
type Label={x:number;y:number;t:string;rot:number};
type Dim={x:number;y:number;n:number;horizontal:boolean};
type Line={a:Pt;b:Pt;l:string};
type Run={v:boolean;p:number;a:number;b:number;w:number;slope:number};
export type Item={part:string;label:string;dia:number;count:number;cut:number;kg:number;basis:string};
export type Survey={items:Item[];warnings:string[];joints:number[];depths:number[];zones:number};
const sum=(xs:number[])=>xs.reduce((a,b)=>a+b,0);
const ceil=(n:number)=>Math.ceil(n-1e-6);
const mid=(r:Run)=>(r.a+r.b)/2;
const size=(r:Run)=>(r.b-r.a)*Math.hypot(1,r.slope);
const pos=(r:Run,t:number)=>r.p+r.slope*t;
const dist=(r:Run,x:number,y:number)=>Math.hypot(Math.max(0,r.a-(r.v?y:x),(r.v?y:x)-r.b),(r.v?x:y)-pos(r,r.v?y:x));

const near=(n:Label,x:number,y:number)=>Math.hypot(n.x-x,n.y-y);
const n3=(a:number)=>Number(a.toFixed(3));
// Pair parallel boundaries. Resolve overlapping collinear fragments once.
function strips(lines:Line[],widths:number[],gap:number){
 const edges:Run[]=[];
 for(const {a,b} of lines){
  const dx=b[0]-a[0],dy=b[1]-a[1],v=Math.abs(dy)>Math.abs(dx);
  const i=v?1:0,j=1-i,slope=(b[j]-a[j])/(b[i]-a[i]);
  if(Math.abs(b[i]-a[i])<1.5||Math.abs(slope)>.8)continue;
  const edge={v,a:Math.min(a[i],b[i]),b:Math.max(a[i],b[i]),w:0,p:a[j]-slope*a[i],slope};
  for(let i=edges.length-1;i>=0;i--){
   const k=edges[i];
   if(k.v===v&&Math.abs(k.slope-slope)<.0001&&Math.abs(k.p-edge.p)<.05&&Math.max(edge.a,k.a)-Math.min(edge.b,k.b)<.1){
    edge.a=Math.min(k.a,edge.a);edge.b=Math.max(k.b,edge.b);edges.splice(i,1);
   }
  }
  edges.push(edge);
 }
 const runs:Run[]=[];
 for(const e of edges)for(const f of edges){
  if(e.v!==f.v||Math.abs(e.slope-f.slope)>.018)continue;
  const a=Math.max(e.a,f.a),b=Math.min(e.b,f.b);
  if(b-a<2)continue;
  const angled=Math.abs(e.slope)>.01;
  const width=(pos(e,(a+b)/2)-pos(f,(a+b)/2))/Math.hypot(1,e.slope);
  const w=widths.find(w=>Math.abs(width-w)<(angled?.48:.09));
  if(!w)continue;
  const r={...e,w,a,b,p:(e.p+f.p)/2,slope:(e.slope+f.slope)/2};
  for(let i=runs.length-1;i>=0;i--){
   const k=runs[i];
   if(k.v===r.v&&k.w===w&&Math.abs(k.slope-r.slope)<.002&&Math.abs(pos(k,a)-pos(r,a))<.1&&Math.max(k.a,r.a)-Math.min(k.b,r.b)<=gap){
    r.a=Math.min(r.a,k.a);r.b=Math.max(r.b,k.b);runs.splice(i,1)
   }
  }
  runs.push(r)
 }
 return runs.filter(r=>size(r)>(gap>8?3:5)&&!runs.some(k=>k!==r&&k.v===r.v&&k.w<r.w&&Math.abs(pos(k,mid(r))-pos(r,mid(r)))<r.w*.42&&Math.min(r.b,k.b)-Math.max(r.a,k.a)>size(r)*.75));
}
function crosses(r:Run,all:Run[],tolerance:number){
 return all.flatMap(k=>{
  if(k.v===r.v)return [];
  const t=(k.p+k.slope*r.p)/(1-k.slope*r.slope),u=pos(r,t);
  return t>=r.a-tolerance&&t<=r.b+tolerance&&u>=k.a-tolerance&&u<=k.b+tolerance?[t]:[];
 }).sort((a,b)=>a-b)
}
export function survey(doc:Structural,notes:Label[],dims:Dim[],lines:Line[],cols:Pt[]):Survey{
 const items:Item[]=[],warnings:string[]=[],joints:number[]=[],depths:number[]=[];
 let zones=0;
 const warn=(s:string)=>{if(!warnings.includes(s))warnings.push(s)};
 const add=(part:string,label:string,dia:number,count:number,cut:number,basis:string)=>{
  if(!Number.isFinite(count*cut*dia)||!(count>0&&cut>0&&dia>0)){warn("مقدار ناقص "+label);return}
  items.push({part,label,dia,count,cut:n3(cut),kg:n3(count*cut*dia*dia/162),basis});
 };
 const at=(a:Label,left:number,right:number,lo:number,hi:number)=>notes.filter(n=>n.x>=a.x+left&&n.x<=a.x+right&&n.y>=a.y+lo&&n.y<=a.y+hi);
 const nums=(a:Label)=>a.t.match(/\d+/g)?.map(Number)||[];
 for(const c of doc.columns){
  const a=notes.find(n=>n.t.endsWith("COL. "+c.type));
  if(!a||!c.checked){warn("مقطع نامشخص "+c.type);continue}
  const detail=at(a,62,102,0,185);
  const spacing=detail.filter(n=>/^AT *\d+/.test(n.t)).map(n=>nums(n)[0]);
  const pitch=Math.max(...spacing),dense=Math.min(...spacing);
  const ends=detail.find(n=>/^5 T/.test(n.t)),inside=detail.find(n=>/^2 T/.test(n.t)),base=detail.find(n=>/^3 T/.test(n.t));
  for(const [i,b] of c.bars.entries()){
   const key=c.type+" / "+(i+1),id=c.sections[i];
   add("ستون",key+" طولی",b.diameter,b.count*c.count,b.mm/1000,"طول برش درج شده");
   if(!i&&c.starter)add("ستون",key+" ریشه",b.diameter,b.count*c.count,c.starter/1000,"دو ساق ریشه");
   const sec=notes.find(n=>n.t==="SECTION "+id+"-"+id);
   if(!sec||!ends||!inside||!base||!(pitch>dense&&dense>0)){warn("خاموت "+key);continue}
   const cuts=at(sec,32,72,5,78).filter(n=>/^L=\d+$/.test(n.t)).map(n=>nums(n)[0]).sort((a,b)=>b-a);
   if(cuts.length!==2){warn("طول بست "+key);continue}
   const end=nums(ends)[0],diam=nums(ends)[1];
   const middle=Math.max(0,ceil((c.levels[i]-c.width-2*(50+(end-1)*dense))/pitch)-1);
   const sets=2*end+middle+nums(inside)[0]+(i?0:nums(base)[0]);
   const pins=Math.max(0,(b.count-4)/2);
   add("ستون",key+" خاموت",diam,sets*c.count,cuts[0]/1000,"دو سر "+end+"، میانی "+middle+"، گام "+pitch+"، فاصله آغاز مفروض ۵۰ میلی‌متر");
   add("ستون",key+" سنجاقی",diam,pins*sets*c.count,cuts[1]/1000,pins+" عدد فرضی در هر تراز بر اساس تعداد میلگرد پیرامونی");
  }
 }
 const foundation=notes.find(n=>n.t==="FOUNDATION PLAN");
 const model=lines.filter(l=>["4","TEXT"].includes(l.l));
 if(foundation){
  const a=foundation;
  const section=notes.find(n=>n.t==="SECTION A-A"),tie=notes.find(n=>n.t.includes("TIE BEAM SECTION"));
  const edges=model.filter(l=>l.l==="4"&&l.a[0]>a.x-66&&l.a[0]<a.x+132&&l.a[1]>a.y+8&&l.a[1]<a.y+235);
  if(section&&tie&&edges.length<500){
   const details=at(tie,26,80,0,80);
   const longitudinal=details.find(n=>/^\d+ T \d+/.test(n.t)),hoop=details.find(n=>/^T *\d+ *@/.test(n.t)),cut=details.find(n=>/^L=\d+/.test(n.t));
   const narrow=notes.some(n=>n.t==="SECTION B-B");
   const runs=strips(edges,narrow?[12,8,5,5.8]:[12,5],13.6);
   for(const [i,r] of runs.entries()){
    const midpoints=crosses(r,runs,6.2);
    const start=midpoints.find(x=>Math.abs(x-r.a)<=6.2)??r.a;
    const stop=midpoints.slice().reverse().find(x=>Math.abs(x-r.b)<=6.2)??r.b;
    const len=(stop-start)*Math.hypot(1,r.slope)/10;
    if(len<=0)continue;
    const key=(r.v?"V":"H")+(i+1);
    if(r.w<=5.8&&longitudinal&&hoop&&cut){
     const [n,d]=nums(longitudinal),[dia,p]=nums(hoop);
     add("پی",key+" شناژ",d,n,len,"محور به محور");
     add("پی",key+" خاموت شناژ",dia,ceil(len*1000/p)+1,nums(cut)[0]/1000,"گام "+p);
     continue
    }
    const ref=r.w===8?notes.find(n=>n.t==="SECTION B-B"):section;
    if(!ref||r.w<=5.8){warn("مقطع پی "+key);continue}
    const dt=at(ref,-14,75,10,89);
    const specs=dt.filter(n=>/^T *\d+ *@ *\d+$/.test(n.t)).sort((a,b)=>nums(b)[0]-nums(a)[0]);
    if(specs.length<2){warn("شبکه "+key);continue}
    const [main,p]=nums(specs[0]),[cross,q]=nums(specs[specs.length-1]);
    const clear=dt.filter(n=>/^\d+$/.test(n.t)).map(n=>+n.t).find(n=>Math.abs(n-r.w*100+150)<1);
    if(!clear){warn("عرض پی "+key);continue}
    const hooks=dt.filter(n=>n.t==="300").length>=2?.6:0;
    add("پی",key+" طولی",main,2*(ceil(clear/p)+1),len+hooks,"دو شبکه، عرض مؤثر "+clear+"، خم دو انتها");
    add("پی",key+" عرضی",cross,2*(ceil(len*1000/q)+1),clear/1000+hooks,"دو شبکه با گام "+q+"، بدون کسر تقاطع‌ها");
   }
   const plan=at(a,-66,132,8,235);
   for(const n of plan.filter(n=>/^ADD \d/.test(n.t))){
    const len=plan.find(v=>near(v,n.x,n.y)<8&&/^L=\d+$/.test(v.t));
    const ns=nums(n),d=ns.pop();
    if(len&&d)add("پی","تقویتی "+n.t,d,ns.reduce((a,b)=>a*b,1),nums(len)[0]/1000,"یادداشت پلان");
   }
   if(!runs.length)warn("نوار پی تشخیص داده نشد")
  }
 }
 const plans=notes.filter(n=>n.t.startsWith("FRAMING PLAN AT ELEV")).sort((a,b)=>a.x-b.x);
 const types=notes.filter(n=>/^(TYPICAL )?BEAM B-\d+$/.test(n.t)).flatMap(a=>{
  const dt=at(a,20,69,3,83),name="B"+nums(a)[0];
  const bars=dt.filter(n=>/^\d+ T *\d+$/.test(n.t)).sort((a,b)=>b.y-a.y);
  const cut=dt.find(n=>/^L=\d+$/.test(n.t)),spec=dt.find(n=>/^T *\d+/.test(n.t));
  const depth=dims.find(d=>!d.horizontal&&Math.abs(d.x-a.x)<24&&d.y>a.y&&d.y<a.y+81&&d.n>=200&&d.n<=600)?.n;
  if(!cut||!spec||!depth||bars.length<2){warn("مقطع تیر "+name);return []}
  const [top,d]=nums(bars[0]),bottom=nums(bars[bars.length-1])[0],extra=bars.length>2?nums(bars[1])[0]:0;
  const [dia,pitch]=nums(spec);
  return [{name,top,bottom,d,extra,cut:nums(cut)[0],dia,pitch,depth}];
 });
 const typical=notes.filter(n=>n.t.startsWith("TYPICAL REINFORCEMENT OF BEAM")).map(n=>{
  const dt=at(n,-65,200,10,60),end=dt.find(n=>/^AT\d+CM/.test(n.t)),middle=dt.find(n=>/^O 10 AT \d+CM/.test(n.t));
  return {t:n.t,end:end?nums(end)[0]*10:0,middle:middle?nums(middle)[1]*10:0}
 });
 for(const [idx,a] of plans.entries()){
  const inPlan=(x:number,y:number)=>x>a.x-25&&x<a.x+185&&y>a.y+8&&y<a.y+221;
  const level=idx+1,labels=notes.filter(n=>inPlan(n.x,n.y));
  const edges=model.filter(l=>inPlan(...l.a)&&inPlan(...l.b));
  if(edges.length>600||!notes.some(n=>near(n,a.x,a.y)<12&&/1:100$/.test(n.t))){warn("مقیاس پلان "+level);continue}
  const runs=strips(edges,[4,3.5,3,2.5,2],4.15);
  const beamNotes=labels.filter(n=>/^(BEAM )?B\d+/.test(n.t));
  const matched=new Set<Label>();
  const beams=runs.filter(r=>r.w>2);
  const spans=beams.flatMap(r=>{
   const cx=crosses(r,beams,2.25);
   const pts=[cx.find(t=>Math.abs(t-r.a)<=2.25)??r.a,...cx.filter(t=>t>r.a+2.25&&t<r.b-2.25),cx.slice().reverse().find(t=>Math.abs(t-r.b)<=2.25)??r.b];
   return pts.slice(1).map((b,i)=>({...r,a:pts[i],b})).filter(s=>size(s)>3);
  });
  const assigned=spans.flatMap((r,i)=>{
   const score=(n:Label)=>dist(r,n.x,n.y)+.16*Math.abs(mid(r)-(r.v?n.y:n.x));
   const label=beamNotes.filter(n=>(Math.abs(Math.sin(n.rot))>.7)===r.v).sort((a,b)=>score(a)-score(b))[0];
   const name=label?.t.match(/B\d+/)?.[0],t=types.find(t=>t.name===name);
   if(!label||!t||score(label)>18){warn("دهانه بدون برچسب طبقه "+level+" / "+(i+1));return []}
   matched.add(label);
   const key=level+" / "+t.name+" / "+(i+1),len=size(r)/10;
   const ends=[r.a,r.b].filter(x=>!beams.some(k=>k!==r&&k.v===r.v&&Math.abs(pos(k,x)-pos(r,x))<.12&&k.a<x-2&&k.b>x+2)).length;
   add("تیر",key+" سراسری",t.d,t.top+t.bottom,len+ends*16*t.d/1000,"دهانه "+n3(len)+"، مهاری انتها 16d");
   if(t.extra)add("تیر",key+" تقویتی",t.d,t.extra,len<3?len:2*Math.max(1,len/3),"دو سر، یک سوم دهانه یا پیوسته زیر ۳ متر");
   const rule=typical.find(v=>v.t.includes(t.name))||typical.find(v=>v.middle===(t.depth<=350?150:180))||typical[0];
   const clear=Math.max(.05,len-r.w/10);
   if(t.pitch||rule?.end&&rule?.middle){
    const count=t.pitch?ceil(clear*1000/t.pitch)+1:clear*1000<=18*rule.end?ceil(clear*1000/rule.end)+1:18+ceil((clear*1000-16*rule.end)/rule.middle)-1;
    add("تیر",key+" خاموت",t.dia,count,t.cut/1000,"گام "+(t.pitch||rule.end+" / "+rule.middle)+"، عرض تکیه‌گاه مفروض برابر عرض تیر")
   }else warn("گام خاموت "+key);
   return [{r,depth:t.depth}];
  });
  const missing=beamNotes.length-matched.size;
  if(missing)warn("برچسب تیر بدون اتصال مستقل در طبقه "+level+" × "+missing);
  const columns=cols.filter(c=>inPlan(...c));
  joints.push(columns.length);
  for(const [x,y] of columns){
   const depth=Math.max(0,...assigned.filter(({r})=>dist(r,x,y)<3.3).map(t=>t.depth));
   if(!depth)warn("اتصال نامشخص در طبقه "+level);
   depths.push(depth)
  }
  for(const [i,j] of labels.filter(n=>/^J\d+$/.test(n.t)).entries()){
   const key=level+" / "+j.t+" / "+(i+1);
   const a=notes.find(n=>n.t.includes("JOIST SECTION ("+j.t+")"));
   if(!a){warn("مقطع تیرچه "+key);continue}
   const dt=at(a,0,54,10,96).filter(n=>/^\d+ *O *\d+$/.test(n.t)).sort((a,b)=>a.y-b.y);
   const vertical=Math.abs(Math.sin(j.rot))<.7;
   const origin:Pt=[j.x+2.5*Math.cos(j.rot),j.y+2.5*Math.sin(j.rot)];
   function limits(v:boolean,x:number,y:number){
    const u=v?x:y,t=v?y:x;
    const bounds=beams.filter(r=>r.v===v&&r.a-2.2<=t&&r.b+2.2>=t).map(r=>pos(r,t));
    return [Math.max(...bounds.filter(b=>b<u)),Math.min(...bounds.filter(b=>b>u))]
   }
   const [lo,hi]=limits(vertical,...origin);
   const count=ceil((hi-lo-3.5)/5);
   if(count<1||count>50||dt.length!==2){warn("مرز تیرچه "+key);continue}
   const lengths:number[]=[];
   for(let n=0;n<count;n++){
    const w=lo+(n+.5)*(hi-lo)/count;
    const [a,b]=limits(!vertical,vertical?w:origin[0],vertical?origin[1]:w);
    if(b-a>3.5&&b-a<=85)lengths.push((b-a-1.5)/10)
   }
   if(!lengths.length){warn("تیرچه فاقد طول "+key);continue}
   if(lengths.length!==count)warn("مرز ناقص "+key);
   zones++;
   const len=sum(lengths)/lengths.length;
   const [nBot,dBot]=nums(dt[0]),[nTop,dTop]=nums(dt[1]);
   if((j.t==="J1"&&len>5)||(j.t==="J2"&&(len<5||len>6))||(j.t==="J3"&&(len<6||len>7)))warn("طول نامتناسب با تیپ "+key);
   const mult=/J3/.test(j.t)&&at(a,65,135,10,90).some(n=>n.t===dt[0].t)?2:1;
   const qty=lengths.length*mult;
   const basis="محور ۵۰ سانتی‌متر، طول متوسط با دو نشیمن ۱۰ سانتی‌متری"+(mult===2?"، دوبل":"");
   add("تیرچه",key+" پایین",dBot,nBot*qty,len,basis);
   add("تیرچه",key+" بالا",dTop,nTop*qty,len,basis);
   const web=at(a,0,55,40,90).find(n=>/OR/.test(n.t)&&/O\d/.test(n.t));
   if(web){
    const [n,d]=nums(web);
    add("تیرچه",key+" زیگزاگ",d,n*qty,len*Math.hypot(.2,.2)/.2,"گزینه اول، گام افقی و ارتفاع مؤثر فرضی ۲۰ سانتی‌متر")
   }else warn("زیگزاگ "+key);
   add("سقف",key+" منفی",10,qty,2,"یک میلگرد به ازای هر تیرچه");
   add("سقف",key+" ادکا",len>6?14:10,2*qty,2,"دو انتها، طول تقریبی مطابق دیتیل");
   const width=(hi-lo-3.5)/10;
   add("سقف",key+" حرارتی",6,1,(ceil(len/.25)+1)*width+(ceil(width/.25)+1)*len,"شبکه دوطرفه با گام ۲۵ سانتی‌متر");
  }
  for(const [i,r] of runs.filter(r=>r.w===2).entries())add("سقف","کلاف عرضی "+level+" / "+(i+1),10,2,size(r)/10,"دو میلگرد طولی");
 }
 return {items,warnings,joints,depths,zones}
}

// Match the number of column heads at each elevation before allowing a join.
export function compatible(base:Structural,plan:Structural){
 const levels=plan.survey?.joints||[];
 return !!base.columns.length&&levels.length===Math.max(...base.columns.map(c=>c.levels.length))&&levels.every((n,i)=>n===sum(base.columns.map(c=>c.levels.length>i?c.count:0)));
}
export function combine(primary:Structural,other?:Structural){
 const base=primary.columns.length?primary:other;
 const plan=primary.survey?.joints.length?primary:other;
 if(other&&(primary.columns.length&&primary.survey?.joints.length||!base||!plan||!compatible(base,plan)))throw Error("شیت ناسازگار");
 const warnings=[...new Set([primary,other].flatMap(doc=>doc?.survey?.warnings||[]))];
 const items=[...(base?.survey?.items||[]).filter(i=>["ستون","پی"].includes(i.part)),
 ...(plan?.survey?.items||[]).filter(i=>!["ستون","پی"].includes(i.part))];
 for(const part of ["ستون","پی","تیر","تیرچه","سقف"])if(!items.some(i=>i.part===part))warnings.push("برداشت نشد • "+part);
 const cols=base?.columns||[],depths=plan?.survey?.depths||[];
 const gross=cols.length&&cols.every(c=>c.checked)?n3(sum(cols.map(c=>c.count*sum(c.levels)*4*c.width/1e6))):null;
 const valid=base&&plan&&compatible(base,plan)&&cols.every(c=>c.width===cols[0].width)
  &&depths.length===sum(cols.map(c=>c.count*c.levels.length))&&depths.every(d=>d>0);
 const deduction=valid&&gross!==null?n3(sum(depths)*4*cols[0].width/1e6):null;
 const net=gross!==null&&deduction!==null&&gross>deduction?n3(gross-deduction):null;
 if(net===null)warnings.push("کسورات ستون نیاز به تطبیق مقاطع و اتصالات دارد");
 return {base,items,warnings,gross,deduction,net,kg:n3(sum(items.map(i=>i.kg))),depths};
}
