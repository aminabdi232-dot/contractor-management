import {useState} from "react";
import {Check,RotateCcw} from "lucide-react";
import {columnThemes,type Paint,type paletteFor} from "./moduleTheme";

type Props={
 palette:ReturnType<typeof paletteFor>;
 modules:{id:string;title:string}[];
 paint:(id:string)=>Paint|undefined;
 save:(id:string,value?:Paint)=>void;
};
const swatches=["#006560","#c49b43","#116880","#5c5583","#9b515b","#577743"];
export function PaintPanel({palette,modules,paint,save}:Props){
 const [target,select]=useState("background");
 const [draft,setDraft]=useState<Paint>();
 const background=target==="background";
 const name=modules.find(m=>m.id===target)?.title;
 const current=paint(target);
 const original=columnThemes(palette,1,[],[]).style(target) as Record<string,string>;
 const value=draft??current??{color:background?palette.paper:original["--pigment"],strength:background?100:50};
 const preview=columnThemes(palette,1,[],[],id=>id===target?value:paint(id)).shell(background?undefined:target);
 return <section className="paint-panel" aria-label="رنگ‌های شخصی">
  <div className="paint-controls">
   <b>رنگ‌های شخصی · {palette.title}</b>
   <label>انتخاب بخش
    <select aria-label="انتخاب بخش برای تغییر رنگ" value={target} onChange={e=>{select(e.target.value);setDraft(undefined)}}>
     <option value="background">پس‌زمینه کل سامانه</option>
     {modules.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}
    </select>
   </label>
   <div className="paint-swatches">
    {swatches.map(c=><button type="button" key={c} aria-label={"رنگ "+c} aria-pressed={value.color===c} style={{background:c}} onClick={()=>setDraft({...value,color:c})}/>)}
    <label>دلخواه<input type="color" aria-label="رنگ دلخواه" value={value.color} onChange={e=>setDraft({...value,color:e.target.value})}/></label>
   </div>
   <label>شدت رنگ<input type="range" min="0" max="100" dir="ltr" value={value.strength} aria-label="شدت رنگ" onChange={e=>setDraft({...value,strength:Number(e.target.value)})}/><output>{value.strength.toLocaleString("fa-IR")}٪</output></label>
   <div className="paint-actions">
    <button type="button" disabled={!draft} onClick={()=>{save(target,value);setDraft(undefined)}}><Check size={17}/>ذخیره رنگ</button>
    <button type="button" disabled={!current&&!draft} onClick={()=>{save(target);setDraft(undefined)}}><RotateCcw size={15}/>رنگ پیش‌فرض</button>
   </div>
  </div>
  <div className="paint-preview" style={preview}>
   {background?<b>پیش‌نمایش پس‌زمینه</b>:<div><b>{name}</b><span>تب فعال</span><span>تب دیگر</span><div>پیش‌نمایش شیت</div></div>}
  </div>
 </section>
}
