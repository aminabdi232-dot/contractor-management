import {useRef} from "react";
import {Check,Palette,X} from "lucide-react";
import {palettes} from "./moduleTheme";

export function ThemePicker({current,select}:{current:string;select:(id:string)=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  return <>
    <button className="theme-open" aria-haspopup="dialog" onClick={()=>dialog.current?.showModal()}>
      <Palette size={17}/>انتخاب تم
    </button>
    <dialog ref={dialog} className="theme-picker" aria-labelledby="theme-title"
      onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close()}}>
      <div>
        <header><h2 id="theme-title">رنگ‌بندی سامانه</h2>
          <button type="button" aria-label="بستن" onClick={()=>dialog.current?.close()}><X size={20}/></button>
        </header>
        <p>رنگ کارت‌ها و پس‌زمینه را در «سفارشی‌سازی» برای هر تم جدا تنظیم کنید.</p>
        {palettes.map((palette,i)=><button className="palette-row" key={palette.id}
          aria-pressed={palette.id===current} onClick={()=>{select(palette.id);dialog.current?.close()}}>
          <span className="palette-sample" aria-hidden="true">
            {palette.columns.map(([ink,paper])=><i key={ink} style={{background:paper,color:ink}}/>)}
          </span>
          <span>{palette.title}{i===0&&<small>پیشنهادی</small>}</span>
          {palette.id===current&&<Check size={18}/>}
        </button>)}
      </div>
    </dialog>
  </>;
}
