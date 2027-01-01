export type Point=[number,number];
export type Shape={points:Point[],closed:boolean,layer:string,source?:string,value?:number,unit?:string};
export type Sheet={structure?:import("./structure").Structural;id:string,name:string,width:number,height:number,scale:number,shapes:Shape[],image?:string,notice:string,trade:string};
export type Mark={id:string,sheet:string,shape:Shape,description:string,unit:string,base:number,factor:number,times:number,deduct:number,trade:string,zone:string};
export const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const length=(p:Point[])=>p.slice(1).reduce((sum,b,i)=>sum+distance(p[i],b),0);
export const area=(p:Point[])=>Math.abs(p.reduce((sum,[x,y],i)=>{const b=p[(i+1)%p.length];return sum+x*b[1]-y*b[0]},0))/2;
export const quantity=(m:Mark)=>Number(((m.base*m.factor-m.deduct)*m.times).toFixed(6));
export const units:Record<string,number>={1:.0254,2:.3048,4:.001,5:.01,6:1,7:1000,14:.1};
export function measure(shape:Shape,scale:number,kind:string){
 const p=shape.points;
 if(shape.value!=null)return shape.value;
 if(kind==="عدد")return 1;
 if(!(scale>0))throw Error("ابتدا مقیاس را با دو نقطه و فاصله واقعی تعیین کنید.");
 if(shape.source&&kind!=="متر")return Number(shape.source)*scale*scale;
 if(kind==="متر")return (length(p)+(shape.closed&&p.length>2?distance(p[0],p[p.length-1]):0))*scale;
 if(!shape.closed||p.length<3)throw Error("برای مساحت یا حجم یک محدوده بسته انتخاب کنید.");
 return area(p)*scale*scale;
}
export function normalizeCad(shapes:Shape[],name:string,unit:number,skip:number):Sheet{
 if(!shapes.length)throw Error("هندسه دوبعدی قابل برداشت پیدا نشد. خروجی PDF یا DXF را امتحان کنید.");
 let x=Infinity,y=Infinity,X=-Infinity,Y=-Infinity;
 for(const s of shapes)for(const [a,b] of s.points){x=Math.min(x,a);y=Math.min(y,b);X=Math.max(X,a);Y=Math.max(Y,b)}
 const pad=Math.max(X-x,Y-y,1)*.025;
 if(!Number.isFinite(pad))throw Error("مختصات نقشه نامعتبر است.");
 return {id:crypto.randomUUID(),name,width:X-x+2*pad,height:Y-y+2*pad,scale:units[unit]||0,trade:"معماری",notice:"برداشت دوبعدی فضای مدل • "+skip+" عنصر پشتیبانی‌نشده یا حذف‌شده • بلوک‌ها فقط شمارش می‌شوند.",shapes:shapes.map(s=>({...s,points:s.points.map(([a,b])=>[a-x+pad,Y-b+pad])}))};
}
// Connected white regions enclosed by dark pixels. Open regions at the page
// boundary are discarded. Keep pixel areas, not bounding box areas.
export function regions(data:Uint8ClampedArray,w:number,h:number,threshold=172){
 const n=w*h,seen=new Uint8Array(n),q=new Int32Array(n),found:Shape[]=[];
 for(let i=0;i<n;i++)seen[i]=+(data[4*i]*.3+data[4*i+1]*.59+data[4*i+2]*.11<threshold);
 for(let i=0;i<n;i++){
  if(seen[i])continue;
  let l=w,r=0,t=h,b=0,end=1;q[0]=i;seen[i]=1;
  for(let k=0;k<end;k++){const a=q[k],x=a%w,y=Math.floor(a/w);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
   if(x&&!seen[a-1]){q[end++]=a-1;seen[a-1]=1}
   if(x<w-1&&!seen[a+1]){q[end++]=a+1;seen[a+1]=1}
   if(y&&!seen[a-w]){q[end++]=a-w;seen[a-w]=1}
   if(y<h-1&&!seen[a+w]){q[end++]=a+w;seen[a+w]=1}
  }
  if(l&&t&&r<w-1&&b<h-1&&end>Math.max(100,n*.00035)&&end<n*.86&&end/((r-l+1)*(b-t+1))>.92)
   found.push({points:[[l,t],[r+1,t],[r+1,b+1],[l,b+1]],layer:"محدوده بسته",closed:true,source:String(end)});
 }
 return found.sort((a,b)=>Number(b.source)-Number(a.source)).slice(0,500);
}
export function conflicts(marks:Mark[]){
 const out:{key:string,text:string,ids:string[]}[]=[];
 const groups=new Map<string,Mark[]>();
 for(const m of marks){
  const k=m.zone.trim();if(k){const a=groups.get(k)||[];a.push(m);groups.set(k,a)}
  if(!Number.isFinite(quantity(m))||quantity(m)<=0||m.times<=0||m.factor<=0||m.base<=0||m.deduct<0||!m.description.trim())out.push({key:m.id,text:"مقدار یا شرح نامعتبر",ids:[m.id]});
 }
 const seen=new Map<string,string>();
 for(const m of marks){const k=JSON.stringify([m.sheet,m.shape.points,m.unit,m.description]);const id=seen.get(k);if(id)out.push({key:id+m.id,text:"برداشت تکراری محتمل",ids:[id,m.id]});seen.set(k,m.id)}
 for(const [zone,list] of groups)for(const m of list){
  const a=list.find(v=>v.unit===m.unit);if(!a||a===m)continue;
  if(Math.abs(a.base-m.base)>Math.max(.001,a.base*.01))out.push({key:a.id+m.id+zone,text:zone+" • اختلاف بیش از ۱٪ در اندازه مبنا بین "+a.trade+" و "+m.trade,ids:[a.id,m.id]});
 }
 return out;
}
