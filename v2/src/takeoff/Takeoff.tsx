import {StructureReview} from "./StructureReview";
import {useEffect,useState,useMemo,useRef} from "react";
import {distance,measure,quantity,conflicts,type Mark,type Point,type Sheet,type Shape} from "./geometry";
import {loadSheet} from "./loadSheet";
import {fingerprint,recordFeedback,readRankings} from "../suggestionMemory";
import {normal,numberText,type Measurement} from "../priceBooks";
import type {DeliveryState} from "./Delivery";
import "./takeoff.css";
export type Drawing={changed?:boolean,sheets:Sheet[],marks:Mark[],ignored:string[],delivery?:DeliveryState};
export const initialDrawing=():Drawing=>({sheets:[],marks:[],ignored:[]});
const options=[
 ["floor","کف‌سازی","مترمربع",/floor|tile|کف|سرامیک/],["wall","دیوارچینی","متر",/wall|دیوار/],["concrete","بتن‌ریزی","مترمکعب",/concrete|slab|بتن|foundation/],
 ["pipe","لوله‌کشی","متر",/pipe|لوله/],["cable","کابل‌کشی","متر",/cable|wire|کابل/],["light","چراغ","عدد",/light|چراغ/],["earth","خاکبرداری","مترمکعب",/excav|خاکبرداری/],["door","درب","عدد",/door|درب/]
] as const;
const context=(s:Shape)=>fingerprint(["takeoff-v1",normal(s.layer.replace(/#\d+$/,"")),s.closed?"closed":s.points.length===1?"point":"open",s.unit||""]);
const num=(n:number)=>Number(n.toFixed(6));
const trades=["معماری","سازه","برق","مکانیک","راه و خاکی"];
const types=["متر","مترمربع","مترمکعب","عدد"];
export function Takeoff({data,change,company,canLearn,allowSend,send,busy,transfer}:{transfer?:(rows:Measurement[],source:string)=>void;data:Drawing,change:(d:Drawing)=>void,company:string,canLearn:boolean,allowSend:()=>boolean,send:(m:Measurement[])=>void,busy:boolean}){
 const {sheets,marks,ignored}=data;
 const [format,setFormat]=useState("");
 const formats=[[".pdf","PDF یا PDF اسکن‌شده"],[".dwg","DWG"],[".dxf","DXF"],[".ifc","IFC"],[".png,.jpg,.jpeg,.webp","تصویر اسکن‌شده"]];
 const [current,select]=useState(""),[page,setPage]=useState(1),[mode,tool]=useState("pick"),[pts,draw]=useState<Point[]>([]),[shape,pick]=useState<Shape>(),[known,setKnown]=useState(""),[unit,setUnit]=useState("متر"),[text,describe]=useState(""),[factor,setFactor]=useState("1"),[zone,setZone]=useState(""),[zoom,setZoom]=useState(1),[status,message]=useState(""),[loading,wait]=useState(false),[active,focus]=useState(""),[offset,setOffset]=useState(0),[filter,search]=useState(""),[limit,setLimit]=useState(0),[learned,hint]=useState("");
 const [progress,setProgress]=useState("");const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>pending.current?.abort(),[]);
 const sheet=sheets.find(s=>s.id===current)||sheets[0],issues=conflicts(marks),start=Math.min(offset,Math.max(0,Math.floor((marks.length-1)/20)*20));
 const update=(patch:Partial<Drawing>)=>change({...data,...patch});
 const editSheet=(patch:Partial<Sheet>)=>update({sheets:sheets.map(s=>s===sheet?{...s,...patch}:s)});
 const edit=(id:string,patch:Partial<Mark>)=>update({marks:marks.map(m=>m.id===id?{...m,...patch}:m),ignored:ignored.filter(k=>!k.includes(id))});
 function reset(id:string){select(id);pick(undefined);draw([]);tool("pick");focus("");search("");setLimit(0);setZoom(1);message("");hint("")}
 async function upload(f:File){
  if(!format.split(",").some(ext=>f.name.toLowerCase().endsWith(ext))){message("نوع فایل با انتخاب شما مطابقت ندارد.");return}
  const controller=new AbortController();pending.current=controller;wait(true);message("");setProgress("در حال خواندن فایل…");try{const result=await loadSheet(f,page,setProgress,controller.signal);if(controller.signal.aborted)return;if(sheets.some(s=>s.name===result.name)&&!confirm("این نام قبلاً وارد شده است. شیت دیگری با همین نام اضافه شود؟"))return;
  update({sheets:[...sheets,result]});reset(result.id);
  }catch(e){message(String((e as Error).message))}finally{pending.current=null;wait(false);setProgress("")}
 }
 const choose=(s:Shape)=>{pick(s);focus("");draw([]);tool("pick");hint("");message("");
 const match=options.find(o=>o[3].test(s.layer.toLowerCase()));
 setUnit(s.unit||match?.[2]||(s.points.length===1?"عدد":s.closed?"مترمربع":"متر"));describe(match?.[1]||(/^(0|محدوده بسته|برداشت دستی)$/.test(s.layer)?"":s.layer));setFactor("1")};
 useEffect(()=>{let live=true;if(shape&&!active)void context(shape).then(async k=>{
 const ranks=(await readRankings(company,"quantities",[k])).get(k);
 if(!live||!ranks)return;
 const best=options.map(o=>({o,v:ranks.get("option:plan_"+o[0])||0})).sort((a,b)=>b.v-a.v)[0];
 if(best?.v)hint(best.o[0]);
 }).catch(()=>{});return()=>{live=false}},[shape,company,active]);
 function show(m:Mark){reset(m.sheet);pick(m.shape);focus(m.id);setOffset(Math.floor(marks.indexOf(m)/20)*20)}
 function calibrate(){const value=Number(numberText(known)),d=pts.length===2?distance(pts[0],pts[1]):0;
 if(!(value>0&&Number.isFinite(value)&&d>0)){message("دو نقطه متفاوت و فاصله واقعی مثبت لازم است.");return}
 calibrateTo(value/d)}
 function calibrateTo(scale:number){if(marks.some(m=>m.sheet===sheet.id)){message("برای تغییر مقیاس، ابتدا برداشت‌های این شیت را حذف کنید یا شیت تازه‌ای وارد کنید.");return}editSheet({scale});draw([]);tool("pick");message("مقیاس ثبت شد.")}
 function add(group=false){
  if(!sheet||!shape)return;
  try{
   const targets=group?sheet.shapes.filter(s=>s.layer===shape.layer&&s.closed===shape.closed&&(s.points.length===1)===(shape.points.length===1)): [shape];
   if(!text.trim()||!targets.length||targets.length+marks.length>1000)throw Error("شرح را وارد کنید. سقف هر متره ۱۰۰۰ برداشت است.");
   if(group&&!confirm("تعداد "+targets.length+" شکل هم‌گروه با این شرح برداشت شود؟"))return;
   const added=targets.map(s=>({id:crypto.randomUUID(),sheet:sheet.id,trade:sheet.trade,zone,shape:s,description:text.trim(),unit:s.unit||unit,base:num(measure(s,sheet.scale,s.unit||unit)),factor:Number(numberText(factor)),times:1,deduct:0}));
   if(added.some(m=>!(quantity(m)>0&&Number.isFinite(quantity(m)))))throw Error("ابعاد و نسبت تبدیل را کنترل کنید.");
   update({marks:[...marks,...added]});setOffset(Math.floor(marks.length/20)*20);message(added.length+" برداشت اضافه شد.");pick(undefined);focus("");hint("");
  }catch(e){message((e as Error).message)}
 }
 async function submit(){
  if(!marks.length||issues.some(i=>i.ids.length===1||!ignored.includes(i.key))){message("ابتدا مقادیر را اصلاح و مغایرت‌ها را تعیین تکلیف کنید.");return}
  if(!allowSend())return;
  wait(true);
  try{
   if(canLearn){
    const events=await Promise.all(marks.map(async m=>{
     const opt=options.find(o=>normal(m.description).includes(normal(o[1])));
     return {event:"plan:"+m.id,context:await context(m.shape),contextLabel:"برداشت نقشه • "+m.shape.layer.slice(0,160),choice:opt?"option:plan_"+opt[0]:null,choiceLabel:opt?.[1],options:options.map(o=>({key:"option:plan_"+o[0],label:o[1]}))}
    }));
    try{await recordFeedback(company,"quantities",events)}catch{alert("ثبت نوع برداشت در حافظه مرکزی انجام نشد. برای تلاش مجدد، برداشت را دوباره تأیید کنید.")}
   }
   send(marks.map(m=>({id:m.id,description:m.description,unit:m.unit,quantity:String(quantity(m)),code:""})));
  }finally{wait(false)}
 }
 const shapes=sheet?.shapes.filter(s=>s.layer.toLowerCase().includes(filter.toLowerCase()))||[];
 const best=options.find(o=>o[0]===learned);
 const detected=useMemo(()=>{
  if(!sheet)return [];
  const used=new Set(marks.filter(m=>m.sheet===sheet.id).map(m=>JSON.stringify(m.shape)));
  return sheet.shapes.flatMap(s=>{
   if(used.has(JSON.stringify(s)))return [];
   const opt=options.find(o=>o[3].test(s.layer.toLowerCase()));
   const u=s.unit||(s.points.length===1?"عدد":s.closed?"مترمربع":"متر");
   if(!s.value&&u!=="عدد"&&!sheet.scale)return [];
   const base=num(measure(s,sheet.scale,u));
   if(!Number.isFinite(base)||base<=0)return [];
   const label=opt?.[1]||(/^(0|محدوده بسته)$/.test(s.layer)?(s.closed?"سطح بسته":"خط"):s.layer);
   return [{sheet:sheet.id,trade:sheet.trade,zone:"",shape:s,description:label,unit:u,base,factor:1,times:1,deduct:0}];
  })
 },[marks,sheet]);
 function addDetected(){
  const batch=detected.slice(0,1000-marks.length);
  update({marks:[...marks,...batch.map(m=>({...m,id:crypto.randomUUID()}))]});
  setOffset(Math.floor(marks.length/20)*20);message("پیش‌نویس افزوده شد. خطوط کمکی، مرزها و سطوح تکراری را قبل از تأیید بررسی کنید.");
 }
 return <section className="estimate-card takeoff"><h2>برداشت از نقشه</h2>
 {loading&&<div className="estimate-actions"><p role="status">{progress||"در حال پردازش…"}</p>{pending.current&&/\.(dwg|dxf|ifc)$/i.test(format)&&<button type="button" className="outline-button" onClick={()=>pending.current?.abort()}>لغو پردازش</button>}</div>}
 <fieldset disabled={busy||loading} style={{border:0,padding:0,minWidth:0,margin:0}}>
 <div className="estimate-form"><label>نوع ورودی<select value={format} onChange={e=>{setFormat(e.target.value);setPage(1);message("")}}><option value="">انتخاب نوع نقشه</option>{formats.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
 {format===".pdf"&&<label>شماره صفحه PDF<input type="number" min="1" value={page} onChange={e=>setPage(+e.target.value)}/></label>}
 {format&&<label>افزودن شیت یا مدل<input type="file" accept={format} onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void upload(f)}}/></label>}</div>
 <small>برای Revit خروجی IFC با مقادیر پایه یا DWG بگیرید. پردازش روی دستگاه انجام می‌شود. در صورت ذخیره متره، تصویر شیت و برداشت‌ها در پرونده شرکت ذخیره می‌شوند.</small>
 {status&&<p role="status" className="estimate-warning">{status}</p>}
 {sheet?.structure&&<StructureReview key={sheet.id} sheet={sheet} sheets={sheets} transfer={transfer}/>}
 <details key={sheet?.id} open={!sheet?.structure}><summary hidden={!sheet?.structure}>مدیریت شیت‌ها و برداشت دستی پیشرفته</summary>
 {sheet&&<>
 <div className="estimate-form"><label>شیت<select value={sheet.id} onChange={e=>reset(e.target.value)}>{sheets.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
 <label>رشته شیت<select value={sheet.trade} disabled={marks.some(m=>m.sheet===sheet.id)} onChange={e=>editSheet({trade:e.target.value})}>{trades.map(t=><option key={t}>{t}</option>)}</select></label></div>
 <div className="estimate-actions"><small>{sheet.notice}</small><button className="outline-button" disabled={marks.some(m=>m.sheet===sheet.id)} onClick={()=>{if(confirm("شیت بدون برداشت حذف شود؟")){update({sheets:sheets.filter(s=>s!==sheet)});reset("")}}}>حذف شیت</button></div>

 <section className="estimate-card"><strong>تشخیص اولیه • {sheet.shapes.length} مورد</strong>
 {!sheet.scale&&<p>برای محاسبه طول و مساحت، ابتدا مقیاس را با دو نقطه و فاصله معلوم ثبت کنید.</p>}
 {!!detected.length&&<><small>پیش‌نویس هندسی است. خطوط کمکی و کادر نقشه ممکن است جزو کار نباشند.</small>
 <div className="estimate-actions">{detected.slice(0,4).map((m,i)=><button key={i} className="outline-button" onClick={()=>choose(m.shape)}>{m.description} • {m.base} {m.unit}</button>)}</div>
 <button className="primary" disabled={marks.length>=1000} onClick={addDetected}>افزودن {Math.min(1000-marks.length,detected.length)} مورد به پیش‌نویس متره</button></>}</section>
 {sheet.width!==1||sheet.height!==1?<><div className="estimate-actions">
 {["pick","scale","line","area","count"].map((t,i)=><button key={t} className={mode===t?"primary":"outline-button"} onClick={()=>{tool(t);pick(undefined);focus("");draw([]);message("")}}>{["انتخاب","تعیین مقیاس","طول","مساحت","تعداد"][i]}</button>)}
 <button className="outline-button" onClick={()=>setZoom(Math.min(8,zoom+1))}>＋</button><button className="outline-button" onClick={()=>setZoom(Math.max(1,zoom-1))}>−</button>
 <small>{sheet.scale?sheet.scale.toPrecision(5)+" متر در واحد ترسیم":"مقیاس نامشخص"}</small>
 {!sheet.image&&<select aria-label="واحد ترسیم" value={sheet.scale} onChange={e=>calibrateTo(+e.target.value)}><option value={sheet.scale}>واحد ترسیم</option><option value="1">متر</option><option value=".01">سانتی‌متر</option><option value=".001">میلی‌متر</option></select>}</div>
 {mode==="scale"&&<label>دو نقطه را روی نقشه بزنید و فاصله واقعی را به متر وارد کنید<input inputMode="decimal" value={known} onChange={e=>setKnown(e.target.value)}/><button className="primary" onClick={calibrate}>ثبت مقیاس</button></label>}
 <div className="plan-scroll" dir="ltr"><svg style={{width:zoom*100+"%"}} viewBox={[0,0,sheet.width,sheet.height].join(" ")} onClick={e=>{
  if(mode==="pick")return;
  const svg=e.currentTarget,p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const loc=p.matrixTransform(svg.getScreenCTM()!.inverse()),v:Point=[loc.x,loc.y];
  if(mode==="count")choose({points:[v],closed:false,layer:"برداشت دستی"});else draw(old=>[...mode==="scale"&&old.length>=2?[]:old,v]);
 }}>
 {sheet.image&&<image href={sheet.image} width={sheet.width} height={sheet.height}/>}
 {sheet.shapes.map((s,i)=><g key={i} onClick={()=>mode==="pick"&&choose(s)}>{s.points.length===1?<circle cx={s.points[0][0]} cy={s.points[0][1]} r={sheet.width*.004} fill="#32556c"/>:<polyline points={[...s.points,...s.closed?[s.points[0]]:[]].join(" ")} fill={s.closed?"#4389bc13":"none"} stroke={sheet.image?"#1b85af99":"#405b70"} strokeWidth={1.5} vectorEffect="non-scaling-stroke"/>}</g>)}
 {marks.filter(m=>m.sheet===sheet.id).map(m=><polyline key={m.id} points={m.shape.points.join(" ")} fill={m.shape.closed?"#18846628":"none"} stroke="#188466" strokeWidth="2" vectorEffect="non-scaling-stroke" pointerEvents="none"/>)}
 {[...(shape?[shape]:[]),{points:pts,closed:mode==="area"}].map((s,i)=><g key={i} pointerEvents="none"><polyline points={[...s.points,...s.closed&&s.points.length?[s.points[0]]:[]].join(" ")} fill={s.closed?"#f9912340":"none"} stroke="#dc4f13" strokeWidth="3" vectorEffect="non-scaling-stroke"/>{s.points.slice(0,50).map(([x,y],j)=><circle key={j} cx={x} cy={y} r={sheet.width*.004/zoom} fill="#dd5517"/>)}</g>)}
 </svg></div>
 {mode!=="pick"&&<div className="estimate-actions"><button className="outline-button" onClick={()=>draw(pts.slice(0,-1))}>حذف نقطه آخر</button>{(mode==="line"||mode==="area")&&<button className="primary" disabled={pts.length<(mode==="line"?2:3)} onClick={()=>{choose({points:pts,closed:mode==="area",layer:"برداشت دستی"});setUnit(mode==="line"?"متر":"مترمربع")}}>پایان ترسیم</button>}</div>}</>:null}
 <div className="estimate-form"><label>جست‌وجوی لایه یا مشخصه<input value={filter} onChange={e=>{search(e.target.value);setLimit(0)}}/></label><label>شکل‌ها و مقادیر شناسایی‌شده ({shapes.length})<select value={shapes.indexOf(shape!)} onChange={e=>{if(+e.target.value>=0)choose(shapes[+e.target.value])}}><option value="-1">انتخاب شکل</option>{shapes.slice(limit,limit+200).map((s,i)=><option key={i} value={limit+i}>{limit+i+1} • {s.layer} {s.value??""} {s.unit||""}</option>)}</select></label></div>
 {shapes.length>200&&<div className="estimate-actions"><button disabled={!limit} onClick={()=>setLimit(limit-200)}>قبلی</button><button disabled={limit+200>=shapes.length} onClick={()=>setLimit(limit+200)}>بعدی</button></div>}
 {shape&&active&&<strong>محل برداشت انتخاب‌شده • {shape.layer}</strong>}
 {shape&&!active&&<>
 {best&&<button className="outline-button" onClick={()=>{describe(best[1]);if(!shape.unit)setUnit(best[2])}}>پیشنهاد حافظه مرکزی • {best[1]}</button>}
 <div className="estimate-form"><label>شرح عملیات<input value={text} onChange={e=>describe(e.target.value)} placeholder="مثلاً کابل مسی ۳×۲٫۵"/></label>
 <label>واحد<select disabled={!!shape.unit} value={unit} onChange={e=>setUnit(e.target.value)}>{[...new Set([...types,unit])].map(u=><option key={u}>{u}</option>)}</select></label>
 <label>{unit==="مترمکعب"&&!shape.value?"عمق یا ضخامت به متر":"ضخامت یا نسبت تبدیل واحد"}<input inputMode="decimal" value={factor} onChange={e=>setFactor(e.target.value)}/></label>
 <label>شناسه مشترک برای مقایسه شیت‌ها<input value={zone} onChange={e=>setZone(e.target.value)} placeholder="مثلاً محور A طبقه ۲"/></label></div>
 <div className="estimate-actions"><button className="primary" onClick={()=>add()}>ثبت برداشت</button>{sheet.shapes.includes(shape)&&<button className="outline-button" onClick={()=>add(true)}>برداشت گروهی شکل‌های مشابه این لایه</button>}</div>
 </>}
 </>}
 {!!marks.length&&<><h3>ریز متره نقشه • {marks.length} ردیف</h3><small>مقدار = (اندازه مبنا × نسبت تبدیل یا ضخامت − کسورات) × تکرار. شناسه مشترک را برای اندازه‌های هم‌معنا وارد کنید.</small>
 <div className="table-scroll"><table><thead><tr>{["محل","شرح","شناسه مشترک","مبنا","نسبت تبدیل","کسورات","تکرار","مقدار",""].map((x,i)=><th key={i}>{x}</th>)}</tr></thead><tbody>
 {marks.slice(start,start+20).map((m,i)=><tr key={m.id} className={active===m.id?"plan-selected":""}><td><button className="outline-button" onClick={()=>show(m)}>{start+i+1} • {m.trade}</button></td>
 {(["description","zone","base","factor","deduct","times"] as const).map(k=><td key={k}><input aria-label={k} type={typeof m[k]==="number"?"number":"text"} step="any" value={m[k]} onChange={e=>edit(m.id,{[k]:typeof m[k]==="number"?+e.target.value:e.target.value})}/></td>)}
 <td>{quantity(m)} {m.unit}</td><td><button className="outline-button" onClick={()=>{update({marks:marks.filter(x=>x!==m)});focus("");pick(undefined)}}>حذف</button></td></tr>)}</tbody></table></div>
 <div className="estimate-actions"><button className="outline-button" disabled={!start} onClick={()=>setOffset(start-20)}>قبلی</button><button className="outline-button" disabled={start+20>=marks.length} onClick={()=>setOffset(start+20)}>بعدی</button></div>
 <details open={issues.length>0}><summary>کنترل تکرار و اختلاف ابعاد متناظر • {issues.length}</summary>
 {issues.map(i=><div key={i.key} className="estimate-actions"><span>{i.text}</span>{i.ids.map(id=><button className="outline-button" key={id} onClick={()=>show(marks.find(m=>m.id===id)!)}>ردیف {marks.findIndex(m=>m.id===id)+1}</button>)}{i.ids.length>1&&<button className="outline-button" onClick={()=>update({ignored:ignored.includes(i.key)?ignored.filter(k=>k!==i.key):[...ignored,i.key]})}>{ignored.includes(i.key)?"بررسی مجدد":"نادیده گرفتن موقت"}</button>}</div>)}</details>
 <button className="primary" onClick={()=>void submit()}>تأیید برداشت‌ها و تطبیق با فهارس منتخب</button></>}
 </details></fieldset></section>
}
