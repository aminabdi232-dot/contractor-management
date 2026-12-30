import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import {addDays, formatJalaliDate, isoDate, jalaliParts, monthStart, parseCivil, shiftMonth, todayInTehran} from "./jalali";
import "./persian-calendar.css";
export {formatJalaliDate} from "./jalali";

const weekDaysFa = ["شنبه","یکشنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنجشنبه","جمعه"];
const monthNames = ["فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور","مهر","آبان","آذر","دی","بهمن","اسفند"];
const numberFa = new Intl.NumberFormat("fa-IR",{useGrouping:false});
type View = "days"|"months"|"years";
const weekday=(d:Date)=>(d.getUTCDay()+1)%7;

export function PersianDatePicker({ value, onChange }: { value:string; onChange:(value:string)=>void }) {
  const id=useId();
  const field=useRef<HTMLInputElement>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const activeCell=useRef<HTMLButtonElement>(null);
  const [cursor,setCursor]=useState<Date|null>(null);
  const [view,setView]=useState<View>("days");
  const open=cursor!==null;
  const launch=()=>{setCursor(parseCivil(value)??todayInTehran());setView("days");};
  const close=()=>{dialog.current?.close();setCursor(null);field.current?.focus({preventScroll:true});};
  const choose=(date:Date)=>{onChange(isoDate(date));close();};

  useLayoutEffect(()=>{
    const node=dialog.current;
    if(!node||!open)return;
    // The calendar is mounted under body, outside the active workspace.
    if(field.current) node.style.setProperty("--accent",getComputedStyle(field.current).getPropertyValue("--accent"));
    node.showModal();
    return ()=>node.close();
  },[open]);
  useLayoutEffect(()=>{activeCell.current?.focus();},[cursor,view]);

  function handleKeys(event:KeyboardEvent<HTMLDialogElement>) {
    if(!cursor)return;
    if(event.key==="Escape"){event.preventDefault();event.stopPropagation();close();return;}
    if(event.target!==activeCell.current)return;
    const offsets:Record<string,number>={ArrowLeft:1,ArrowRight:-1,ArrowUp:view==="days"?-7:-3,ArrowDown:view==="days"?7:3};
    if(event.key==="PageUp"||event.key==="PageDown"){
      event.preventDefault();
      const step=view==="years"?144:view==="months"||event.shiftKey?12:1;
      setCursor(shiftMonth(cursor,event.key==="PageUp"?-step:step));
    }else if(Object.hasOwn(offsets,event.key)){
      event.preventDefault();
      const n=offsets[event.key];
      setCursor(view==="days"?addDays(cursor,n):shiftMonth(cursor,view==="years"?n*12:n));
    }
  }

  function contents(date:Date){
    const {year,month}=jalaliParts(date);
    const start=monthStart(date);
    const yearStart=Math.floor(year/12)*12;
    const today=isoDate(todayInTehran());
    const selected=value?.slice(0,10);
    const step=view==="days"?1:view==="months"?12:144;
    const flip=(delta:number)=>setCursor(shiftMonth(date,delta*step));
    return <>
      <div className="calendar-head">
        <button type="button" onClick={()=>flip(-1)} aria-label="قبلی"><ChevronRight size={18}/></button>
        <div className="calendar-head-selectors" aria-live="polite">
          <button type="button" aria-pressed={view==="months"} onClick={()=>setView(view==="months"?"days":"months")}>{monthNames[month-1]}</button>
          <button type="button" aria-pressed={view==="years"} onClick={()=>setView(view==="years"?"days":"years")}>{numberFa.format(year)}</button>
        </div>
        <button type="button" onClick={()=>flip(1)} aria-label="بعدی"><ChevronLeft size={18}/></button>
      </div>
      {view==="days"&&<div className="calendar-grid">
        {weekDaysFa.map(name=><span className="calendar-weekday" key={name} title={name}>{name[0]}</span>)}
        {Array.from({length:42},(_,i)=>{
          const day=addDays(start,i-weekday(start)),iso=isoDate(day);
          const p=jalaliParts(day), current=date.getTime()===day.getTime();
          return <button type="button" key={iso} ref={current?activeCell:null} tabIndex={current?0:-1}
            aria-label={weekDaysFa[weekday(day)]+" "+formatJalaliDate(iso)} aria-current={iso===today?"date":undefined} aria-pressed={selected===iso}
            className={`calendar-day ${p.month!==month?"outside":""} ${selected===iso?"chosen":""}`}
            onClick={()=>choose(day)}>{numberFa.format(p.day)}</button>;
        })}
      </div>}
      {view!=="days"&&<div className={"calendar-choice-grid "+view}>
        {Array.from({length:12},(_,i)=>{
          const years=view==="years";
          const offset=years?(yearStart+i-year)*12:i+1-month;
          return <button key={i} type="button" ref={!offset?activeCell:null} tabIndex={offset?-1:0}
            className={!offset?"chosen":""} aria-pressed={!offset}
            onClick={()=>{setCursor(shiftMonth(date,offset));setView(years?"months":"days");}}>
            {years?numberFa.format(yearStart+i):monthNames[i]}
          </button>;
        })}
      </div>}
      <div className="calendar-foot">
        <button type="button" onClick={()=>choose(todayInTehran())}>امروز</button>
        <button type="button" onClick={close}>بستن</button>
      </div>
    </>;
  }
  return <div className="persian-date-wrap">
    <div className="persian-date-input">
      <input type="text" readOnly ref={field} value={value?formatJalaliDate(value):""} placeholder="انتخاب تاریخ شمسی"
        aria-haspopup="dialog" aria-expanded={open} aria-controls={open?id:undefined} onClick={launch}
        onKeyDown={e=>{if(["Enter"," ","ArrowDown"].includes(e.key)){e.preventDefault();launch();}}}/>
      <button type="button" aria-label="باز کردن تقویم" aria-haspopup="dialog" onClick={launch}><CalendarDays size={18}/></button>
      {value&&<button type="button" className="date-clear" aria-label="پاک کردن تاریخ" onClick={()=>{onChange("");field.current?.focus();}}><X size={16}/></button>}
    </div>
    {cursor&&createPortal(<dialog className="persian-calendar calendar-popup" dir="rtl" id={id} ref={dialog} aria-label="انتخاب تاریخ شمسی"
      onKeyDown={handleKeys} onCancel={e=>{e.preventDefault();close();}}
      onClick={event=>{
        if(event.currentTarget!==event.target)return;
        const box=event.currentTarget.getBoundingClientRect();
        if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)close();
      }}>{contents(cursor)}</dialog>,document.body)}
  </div>;
}
