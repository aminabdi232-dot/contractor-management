import type {Structural} from "./structure";
type Pt=[number,number];
type Label={x:number;y:number;t:string;rot:number};
type Dim={x:number;y:number;n:number;horizontal:boolean;limit?:string};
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
   const pinAxes=lines.filter(l=>l.l==="@pin"&&l.a[0]>sec.x&&l.a[0]<sec.x+50&&l.a[1]>sec.y+10&&l.a[1]<sec.y+70
    &&Math.abs(Math.hypot(l.b[0]-l.a[0],l.b[1]-l.a[1])*10-(c.width-100))<12);
   const pins=new Set(pinAxes.map(l=>[...l.a,...l.b].map(n3).join(","))).size;
   add("ستون",key+" خاموت",diam,sets*c.count,cuts[0]/1000,"دو سر "+end+"، میانی "+middle+"، گام "+pitch+"، فاصله آغاز مفروض ۵۰ میلی‌متر");
   if(pins)add("ستون",key+" سنجاقی",diam,pins*sets*c.count,cuts[1]/1000,pins+" عدد در مقطع "+id+"، "+sets+" تراز در هر ستون");
   else warn("سنجاقی بدون شکل قابل تطبیق "+key);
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
   // A strip boundary sometimes continues on the axis layer. Require
   // both endpoints to join a contour; never include the whole axis grid.
   const touches=(p:Pt)=>edges.some(e=>[e.a,e.b].some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<.04));
   const linked=lines.filter(l=>l.l==="AX"&&l.a[0]>a.x-66&&l.a[0]<a.x+132&&l.a[1]>a.y+8&&l.a[1]<a.y+235&&touches(l.a)&&touches(l.b));
   if(edges.length+linked.length>500){warn("تعداد خطوط مرزی پی بیش از ظرفیت تحلیل است");linked.length=0}
   const runs=strips([...edges,...linked],narrow?[12,8,5,5.8]:[12,5],13.6);
   const plan=at(a,-66,132,8,235);
   // Bridge a broken edge only at a crossing or where a section cut
   // straddles the missing edge and the opposite side remains continuous.
   for(let i=runs.length-1;i>=0;i--){
    const r=runs[i];
    if(r.w<8||Math.abs(r.slope)>.001)continue;
    for(const k of runs.slice(0,i)){
     if(r.v!==k.v||r.w!==k.w||Math.abs(k.slope)>.001||Math.abs(r.p-k.p)>.08)continue;
     const lo=Math.min(r.b,k.b),hi=Math.max(r.a,k.a);
     const side=edges.some(e=>{
      const u=r.v?1:0;
      return Math.abs(e.a[1-u]-e.b[1-u])<.05&&Math.abs(Math.abs(e.a[1-u]-r.p)-r.w/2)<.1
       &&Math.min(e.a[u],e.b[u])<=lo+.1&&Math.max(e.a[u],e.b[u])>=hi-.1;
     });
     const tags=plan.filter(t=>t.t===(r.w===8?"B":"A")&&(r.v?t.y:t.x)>lo&&(r.v?t.y:t.x)<hi).map(t=>(r.v?t.x:t.y)-r.p);
     const bracket=tags.some(d=>d<-4&&d>-13)&&tags.some(d=>d>4&&d<13);
     const cross=runs.some(s=>s.v!==r.v&&s.w>=8&&s.a-r.w<=r.p&&s.b+r.w>=r.p&&pos(s,r.p)>=lo&&pos(s,r.p)<=hi);
     if((hi-lo<=(side?2:1.5)*r.w&&cross)||(side&&bracket)){
      if(side&&hi-lo>1.5*r.w)warn("پیوستگی نوار پی از خط بیرونی و نشانه مقطع یا تقاطع استنباط شد");
      k.a=Math.min(k.a,r.a);k.b=Math.max(k.b,r.b);runs.splice(i,1);break;
     }
    }
   }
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
    const specs=dt.filter(n=>/^T *\d+ *@ *\d+$/.test(n.t));
    // The two U bars are explicitly leadered. The remaining callout
    // (L=CONT.) specifies the longitudinal bars on both faces.
    const transverse=specs.flatMap(t=>{
     const lead=lines.find(l=>l.l==="@leader"&&l.b[0]>=t.x&&l.b[0]-t.x<27&&Math.abs(l.b[1]-t.y)<2.2);
     return lead?[{spec:t,y:lead.a[1]}]:[];
    }).sort((a,b)=>a.y-b.y);
    const cont=specs.find(t=>!transverse.some(x=>x.spec===t));
    if(!cont||transverse.length!==2||transverse[0].y===transverse[1].y){warn("راهنمای شبکه پی "+key);continue}
    const [main,p]=nums(cont);
    const clear=dt.filter(n=>/^\d+$/.test(n.t)).map(n=>+n.t).find(n=>Math.abs(n-r.w*100+150)<1);
    if(!clear||!p){warn("عرض پی "+key);continue}
    const dots=lines.filter(l=>l.l==="@dot"&&l.a[0]>ref.x-14&&l.a[0]<ref.x+60&&l.a[1]>ref.y+20&&l.a[1]<ref.y+58);
    const counts=transverse.map(t=>new Set(dots.filter(l=>Math.abs(l.a[1]-t.y)<3).map(l=>n3(l.a[0]))).size);
    const drawn=counts[0]===counts[1]&&counts[0]>1;
    const perFace=drawn?counts[0]:ceil(clear/p)+1;
    if(!drawn||perFace!==ceil(clear/p)+1)warn("کنترل تعداد طولی در "+ref.t+" • "+perFace+" عدد در هر وجه، گام نوشته‌شده "+p+" میلی‌متر");
    const hooks=dt.filter(n=>n.t==="300").length>=2?.6:0;
    add("پی",key+" طولی",main,2*perFace,len+hooks,"دو شبکه، "+(drawn?"شمارش مقطع":"محاسبه با گام")+"، طول محور به محور و خم انتها");
    for(const [j,t] of transverse.entries()){
     const [dia,q]=nums(t.spec);
     add("پی",key+" عرضی "+(j?"بالا":"پایین"),dia,ceil(len*1000/q)+1,clear/1000+hooks,ref.t+" • گام "+q+"، بدون کسر تقاطع‌ها");
    }
   }
   for(const n of plan.filter(n=>/^ADD \d/.test(n.t))){
    const len=plan.find(v=>near(v,n.x,n.y)<8&&/^L=\d+$/.test(v.t));
    const ns=nums(n),d=ns.pop();
    if(len&&d)add("پی","تقویتی "+n.t,d,ns.reduce((a,b)=>a*b,1),nums(len)[0]/1000,"یادداشت پلان");
   }
   if(!runs.length)warn("نوار پی تشخیص داده نشد")
  }else warn("مقطع یا مرز پی نامشخص است")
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
  // The annotation layer also contains outlines. Trace a horizontal
  // callout and its inclined leg to the actual beam or shaft first.
  const annotation=edges.filter(l=>l.l==="TEXT");
  const leader=(n:Label):Pt|undefined=>{
   if(Math.abs(Math.sin(n.rot))>.1)return;
   const bar=annotation.find(({a,b})=>Math.abs(a[1]-b[1])<.05&&Math.abs(a[1]-n.y)<2&&Math.abs(Math.min(a[0],b[0])-n.x)<1&&Math.abs(a[0]-b[0])<22);
   if(!bar)return;
   for(const {a,b} of annotation){
    if(Math.abs(a[1]-b[1])<.6||Math.abs(a[0]-b[0])<.6||Math.hypot(a[0]-b[0],a[1]-b[1])>18)continue;
    for(const v of [bar.a,bar.b]){
     if(Math.hypot(v[0]-a[0],v[1]-a[1])<.1)return b;
     if(Math.hypot(v[0]-b[0],v[1]-b[1])<.1)return a;
    }
   }
  };
  const inside=(r:Run,p:Pt)=>{
   const v=r.v?p[1]:p[0];
   return v>r.a+.1&&v<r.b-.1&&dist(r,...p)<r.w/2+.1;
  };
  const voids=labels.filter(n=>n.t==="VOID").map(leader).filter((v):v is Pt=>!!v);
  const pointers=beamNotes.flatMap(label=>{const p=leader(label);return p?[{label,p}]:[]});
  const beams=runs.filter(r=>r.w>2&&!voids.some(p=>inside(r,p)));
  const columns=cols.filter(c=>inPlan(...c));
  const spans=beams.flatMap(r=>{
   // At a T junction the incoming secondary doesn't interrupt a
   // continuous primary span without a support. Conversely a column
   // in the middle of a run always starts a new span.
   const cx=crosses(r,beams,2.6);
   const supports=columns.filter(p=>dist(r,...p)<2.6).map(p=>p[r.v?1:0]);
   const snap=(x:number)=>supports.find(t=>Math.abs(t-x)<2.6)??cx.find(t=>Math.abs(t-x)<=2.6)??x;
   const through=cx.filter(t=>beams.some(k=>k.v!==r.v&&k.a+2.6<pos(r,t)&&k.b-2.6>pos(r,t)&&Math.abs(pos(k,pos(r,t))-t)<.1));
   const pts=[snap(r.a),...[...supports,...through].filter(t=>t>r.a+2.6&&t<r.b-2.6).sort((a,b)=>a-b),snap(r.b)];
   return pts.slice(1).map((b,i)=>({...r,a:pts[i],b})).filter(s=>size(s)>3);
  });
  const collinear=(r:Run,k:Run)=>r.v===k.v&&Math.abs(k.slope-r.slope)<.01&&Math.abs(pos(k,mid(r))-pos(r,mid(r)))<.15;
  const beamLabels=spans.map(r=>{
   const pointer=pointers.find(t=>inside(r,t.p));
   if(pointer)return pointer.label;
   const score=(n:Label)=>dist(r,n.x,n.y)+.16*Math.abs(mid(r)-(r.v?n.y:n.x));
   const label=beamNotes.filter(n=>!pointers.some(t=>t.label===n)&&(Math.abs(Math.sin(n.rot))>.7)===r.v).sort((a,b)=>score(a)-score(b))[0];
   if(label&&score(label)<=18)return label;
  });
  const assigned=spans.flatMap((r,i)=>{
   // A short projection beyond the outer column can share its beam callout.
   const adjacent=size(r)<15?spans.findIndex((k,j)=>beamLabels[j]&&k.w===r.w&&collinear(r,k)&&
    (Math.abs(k.a-r.b)<.15||Math.abs(k.b-r.a)<.15)):-1;
   const label=beamLabels[i]||beamLabels[adjacent];
   const name=label?.t.match(/B\d+/)?.[0],t=types.find(t=>t.name===name);
   if(!label||!t){warn("دهانه بدون برچسب طبقه "+level+" / "+(i+1));return []}
   matched.add(label);
   const source=beamLabels[i]?"":"، فرض تداوم مقطع تیر مجاور";
   const key=level+" / "+t.name+" / "+(i+1),len=size(r)/10;
   const ends=[r.a,r.b].filter(x=>!spans.some(k=>k!==r&&collinear(k,r)&&
    (x===r.a?Math.abs(k.b-x):Math.abs(k.a-x))<.5)).length;
   const rule=typical.find(v=>v.t.includes(t.name))||typical.find(v=>v.middle===(t.depth<=350?150:180))||typical[0];
   const anchorage=ends*16*t.d/1000;
   add("تیر",key+" سراسری",t.d,t.top+t.bottom,len+anchorage,"دهانه "+n3(len)+"، مهاری انتها 16d × "+ends+source);
   if(t.extra)add("تیر",key+" تقویتی",t.d,t.extra,(len<3?len:2*Math.max(1,len/3))+anchorage,"دو سر، یک سوم دهانه یا پیوسته زیر ۳ متر، خم 16d × "+ends+source);
   // Use the measured transverse support width, not the beam's web width.
   const widths=[r.a,r.b].map(x=>{
    const y=pos(r,x),p:Pt=r.v?[y,x]:[x,y];
    const support=beams.filter(k=>k.v!==r.v&&dist(k,...p)<2.6).sort((a,b)=>dist(a,...p)-dist(b,...p))[0];
    return support?support.w*Math.hypot(1,support.slope)*Math.hypot(1,r.slope)/(1-r.slope*support.slope):r.w;
   });
   const clear=Math.max(.05,len-sum(widths)/20);
   if(t.pitch||rule?.end&&rule?.middle){
    const count=t.pitch?ceil(clear*1000/t.pitch)+1:clear*1000<=18*rule.end?ceil(clear*1000/rule.end)+1:18+ceil((clear*1000-16*rule.end)/rule.middle)-1;
    add("تیر",key+" خاموت",t.dia,count,t.cut/1000,"گام "+(t.pitch||rule.end+" / "+rule.middle)+"، دهانه خالص تقریبی "+n3(clear)+source)
   }else warn("گام خاموت "+key);
   return [{r,depth:t.depth}];
  });
  const missing=beamNotes.length-matched.size;
  if(missing)warn("برچسب تیر بدون اتصال مستقل در طبقه "+level+" × "+missing);
  joints.push(columns.length);
  for(const [x,y] of columns){
   const depth=Math.max(0,...assigned.filter(({r})=>dist(r,x,y)<3.3).map(t=>t.depth));
   if(!depth)warn("اتصال نامشخص در طبقه "+level);
   depths.push(depth)
  }
  // Cantilevers: a pair of section markers identifies the perimeter
  // line, not every unlabelled projection on the same facade.
  const measured=new Set<Line>();
  for(const m of labels.filter(n=>/^[CDE]$/.test(n.t))){
   const v=Math.abs(Math.sin(m.rot))<.1;
   const axis=v?0:1,along=v?1:0;
   const start=v?m.x:m.y,station=v?m.y:m.x;
   const end=labels.find(t=>t.t===m.t&&Math.abs(t.rot-m.rot)<.1&&Math.abs((v?t.y:t.x)-station)<1.5
    &&(v?t.x:t.y)>start+8&&(v?t.x:t.y)<start+26);
   if(!end)continue;
   const key=level+" / "+m.t+"-"+m.t;
   const section=notes.find(t=>t.t==="SECTION "+m.t+"-"+m.t);
   const spec=section&&at(section,-10,65,10,52).find(t=>/^T *\d+ AT *\d+$/.test(t.t));
   const limit=(name:string)=>section&&dims.find(d=>d.limit===name&&d.x>section.x-120&&d.x<section.x+30&&d.y>section.y&&d.y<section.y+85)?.n;
   const anchor=limit("MIN"),max=limit("MAX");
   if(!anchor||!max||!spec){warn("کنسول بدون جزئیات کامل "+key);continue}
   const stop=v?end.x:end.y;
   const edge=annotation.filter(({a,b})=>Math.abs(a[axis]-b[axis])<.1&&a[axis]>=start-1&&a[axis]<=stop+1
    &&Math.min(a[along],b[along])<=station&&Math.max(a[along],b[along])>=station)
    .sort((a,b)=>Math.abs(b.a[along]-b.b[along])-Math.abs(a.a[along]-a.b[along]))[0];
   if(!edge){warn("لبه نامشخص کنسول "+key);continue}
   if(measured.has(edge))continue;
   const gap=(r:Run)=>Math.abs(pos(r,station)-edge.a[axis])-r.w/2;
   const stem=beams.filter(r=>r.v===v&&r.a<=station&&r.b>=station&&Math.abs(r.slope)<.001)
    .sort((a,b)=>gap(a)-gap(b))[0];
   if(!stem||gap(stem)<.5||gap(stem)*100>max+5){warn("کنترل پیش‌آمدگی کنسول "+key);continue}
   const [dia,pitch]=nums(spec);
   const length=Math.abs(edge.a[along]-edge.b[along])/10;
   const projection=Math.round(gap(stem)*100);
   const cut=(anchor+projection+stem.w*100)/1000;
   measured.add(edge);
   add("سقف","کنسول "+key+" / "+measured.size,dia,ceil(length*1000/pitch)+1,cut,"لبه "+n3(length)+" متر، گام "+pitch+"، پیش‌آمدگی "+projection+"، عرض تیر "+stem.w*100+" و حداقل مهار "+anchor+" میلی‌متر، بدون خم");
  }
  // The side faces of each supporting beam bound the panel, not its centre line.
  // Project sloping beam widths onto the joist axis before subtracting them.
  function clearBounds(v:boolean,x:number,y:number){
   const u=v?x:y,t=v?y:x;
   let lo=-Infinity,hi=Infinity;
   for(const r of beams){
    if(r.v!==v||t<r.a-2.2||t>r.b+2.2)continue;
    const p=pos(r,t),half=.5*r.w*Math.hypot(1,r.slope);
    if(p<u)lo=Math.max(lo,p+half);
    else hi=Math.min(hi,p-half);
   }
   return [lo,hi];
  }
  const detail=notes.find(n=>n.t==="DETAILS OF JOIST");
  const data=detail?at(detail,-10,120,45,95):[];
  const singlePitch=data.find(n=>/^\d{3}$/.test(n.t));
  const support=data.find(n=>/^\d+ *O *\d+ *@ *\d+/.test(n.t));
  const mesh=data.find(n=>/^O *\d+ AT *\d+ *CM/.test(n.t));
  const cuts=data.filter(n=>/^L= *\d+$/.test(n.t)).sort((a,b)=>a.x-b.x);
  const bays=new Set<string>();
  for(const [i,j] of labels.filter(n=>/^J\d+$/.test(n.t)).entries()){
   const key=level+" / "+j.t+" / "+(i+1);
   const a=notes.find(n=>n.t.includes("JOIST SECTION ("+j.t+")"));
   if(!a||!singlePitch){warn("مقطع یا گام تیرچه "+key);continue}
   const dt=at(a,0,54,10,96).filter(n=>/^\d+ *O *\d+$/.test(n.t)).sort((a,b)=>a.y-b.y);
   if(dt.length!==2){warn("میلگرد تیرچه "+key);continue}
   const mult=at(a,65,135,10,90).some(n=>n.t===dt[0].t)&&at(a,65,135,10,90).some(n=>n.t===dt[1].t)?2:1;
   const sectionWidth=dims.find(d=>d.horizontal&&d.x>a.x&&d.x<a.x+100&&d.y>a.y&&d.y<a.y+30&&d.n>=80&&d.n<=200)?.n;
   if(mult===2&&!sectionWidth){warn("عرض پاشنه تیرچه دوبل "+key);continue}
   // For two adjacent stems keep the clear infill width, not the single-stem pitch.
   const pitch=Number(singlePitch.t)+(mult-1)*(sectionWidth||0);
   if(mult===2)warn("گام فرضی تیرچه دوبل "+pitch+" میلی‌متر با ثابت گرفتن عرض بلوک، نیازمند تأیید");
   const vertical=Math.abs(Math.sin(j.rot))<.7;
   const origin:Pt=[j.x+2.5*Math.cos(j.rot),j.y+2.5*Math.sin(j.rot)];
   const [lo,hi]=clearBounds(vertical,...origin);
   const width=Math.round((hi-lo)*100)/1000;
   const count=ceil(width*1000/pitch);
   if(count<1||count>50){warn("مرز تیرچه "+key);continue}
   const signature=[lo,hi,...clearBounds(!vertical,...origin)].map(n3).join("/");
   if(bays.has(signature)){warn("برچسب تکراری ناحیه "+key);continue}
   bays.add(signature);
   const spans:number[]=[];
   for(let n=0;n<count;n++){
    const w=lo+(n+.5)*(hi-lo)/count;
    const [a,b]=clearBounds(!vertical,vertical?w:origin[0],vertical?origin[1]:w);
    if(b>a&&b-a<=85)spans.push((b-a)/10);
   }
   if(!spans.length){warn("تیرچه فاقد طول "+key);continue}
   if(spans.length!==count)warn("مرز ناقص "+key);
   zones++;
   const clear=sum(spans)/spans.length,len=clear+.2;
   const [nBot,dBot]=nums(dt[0]),[nTop,dTop]=nums(dt[1]);
   if((j.t==="J1"&&len>5)||(j.t==="J2"&&(len<5||len>6))||(j.t==="J3"&&(len<6||len>7)))warn("طول نامتناسب با تیپ "+key);
   const qty=spans.length*mult;
   const basis="عرض خالص "+width+" متر، گام "+pitch+" میلی‌متر"+(mult===2?" دوبل فرضی":"")+"، دهانه متوسط "+n3(clear)+" متر با دو نشیمن فرضی ۱۰ سانتی‌متری";
   add("تیرچه",key+" پایین",dBot,nBot*qty,len,basis);
   add("تیرچه",key+" بالا",dTop,nTop*qty,len,basis);
   const web=at(a,0,55,40,90).find(n=>/OR/.test(n.t)&&/O\d/.test(n.t));
   if(web){
    const [n,d]=nums(web);
    add("تیرچه",key+" زیگزاگ",d,n*qty,len*Math.SQRT2,"گزینه اول از "+web.t+"، زاویه مفروض ۴۵ درجه");
   }else warn("زیگزاگ "+key);
   if(support&&cuts.length>=2){
    const [n,d,p]=nums(support);
    const local=data.find(n=>/^\d+ *O *\d+ IF L/.test(n.t)&&n.t.includes(len>6?">":"<"))||data.find(n=>/^\d+ *O *\d+$/.test(n.t));
    if(local){
     const [k,diam]=nums(local);
     add("سقف",key+" در محل تیرچه",diam,2*k*qty,nums(cuts[0])[0]/1000,"فرض دو سر تیرچه، "+local.t);
    }else warn("تکیه‌گاه تیرچه "+key);
    add("سقف",key+" توزیعی تکیه‌گاه",d,n*ceil(width*1000/p),nums(cuts[1])[0]/1000,"فرض یک ردیف در عرض خالص با گام مستقل "+p+" میلی‌متر");
   }else warn("مقطع تکیه‌گاه "+key);
   if(mesh){
    const [d,cm]=nums(mesh);
    add("سقف",key+" حرارتی",d,1,(ceil(clear*100/cm)+1)*width+(ceil(width*100/cm)+1)*clear,"دو جهت در سطح خالص ناحیه، گام "+cm+" سانتی‌متر، بدون کسر بازشوهای موضعی");
   }else warn("شبکه حرارتی "+key);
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
