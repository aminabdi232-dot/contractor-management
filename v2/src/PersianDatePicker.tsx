import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

const jalaliFormatter = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", { year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC" });
const jalaliDisplay = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "UTC" });
const weekDaysFa = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

function dateAtUtc(value: Date) { return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate(), 12)); }
function isoDate(value: Date) { return value.toISOString().slice(0, 10); }
function jalaliParts(value: Date) {
  const parts = jalaliFormatter.formatToParts(dateAtUtc(value));
  return { year: Number(parts.find(p => p.type === "year")?.value), month: Number(parts.find(p => p.type === "month")?.value), day: Number(parts.find(p => p.type === "day")?.value) };
}
function findJalaliMonthStart(year: number, month: number) {
  const cursor = new Date(Date.UTC(year + 621, 0, 1, 12));
  for (let i = 0; i < 430; i++) {
    const p = jalaliParts(cursor);
    if (p.year === year && p.month === month && p.day === 1) return new Date(cursor);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return new Date(Date.UTC(year + 621, 2, 20, 12));
}

export function formatJalaliDate(value: string | null | undefined) {
  if (!value) return "—";
  const datePart = String(value).slice(0, 10);
  const date = new Date(datePart + "T12:00:00Z");
  if (Number.isNaN(date.getTime())) return String(value);
  const parts = jalaliDisplay.formatToParts(date);
  const part = (type: string) => parts.find(p => p.type === type)?.value || "00";
  return `${part("year")}/${part("month").padStart(2, "0")}/${part("day").padStart(2, "0")}`;
}

export function PersianDatePicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const initial = value ? new Date(value + "T12:00:00Z") : new Date();
  const [visibleDate, setVisibleDate] = useState(dateAtUtc(initial));
  const [opened, setOpened] = useState(false);
  const [view, setView] = useState<"days"|"months"|"years">("days");
  const parts = jalaliParts(visibleDate);
  const monthStart = findJalaliMonthStart(parts.year, parts.month);
  const offset = (monthStart.getUTCDay() + 1) % 7;
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(monthStart); d.setUTCDate(d.getUTCDate() + i - offset); return d;
  });
  const selected = value ? new Date(value + "T12:00:00Z") : null;
  const monthNames = Array.from({length:12},(_,i)=>new Intl.DateTimeFormat("fa-IR-u-ca-persian",{month:"long",timeZone:"UTC"}).format(findJalaliMonthStart(parts.year,i+1)));
  const yearRangeStart = Math.floor(parts.year / 12) * 12;
  const yearChoices = Array.from({length:12},(_,i)=>yearRangeStart+i);
  const shiftMonth = (amount: number) => {
    const d = new Date(monthStart); d.setUTCDate(d.getUTCDate() + (amount < 0 ? -1 : 35)); setVisibleDate(d);
  };
  const chooseYear = (year:number) => { setVisibleDate(findJalaliMonthStart(year,parts.month)); setView("months"); };
  const chooseMonth = (month:number) => { setVisibleDate(findJalaliMonthStart(parts.year,month)); setView("days"); };
  return <div className="persian-date-wrap">
    <div className="persian-date-input">
      <input type="text" readOnly value={value ? formatJalaliDate(value) : ""} placeholder="انتخاب تاریخ شمسی" onClick={() => setOpened(v => !v)} />
      <button type="button" aria-label="باز کردن تقویم" onClick={() => setOpened(v => !v)}><CalendarDays size={18}/></button>
      {value && <button type="button" className="date-clear" aria-label="پاک کردن تاریخ" onClick={() => onChange("")}>×</button>}
    </div>
    {opened && <div className="persian-calendar" dir="rtl">
      <div className="calendar-head">
        <button type="button" onClick={() => view==="years"?setVisibleDate(findJalaliMonthStart(yearRangeStart-12,parts.month)):view==="months"?setVisibleDate(findJalaliMonthStart(parts.year-1,parts.month)):shiftMonth(-1)} aria-label="قبلی"><ChevronRight size={18}/></button>
        <div className="calendar-head-selectors">
          <button type="button" className={view==="months"?"active":""} onClick={()=>setView(view==="months"?"days":"months")}>{monthNames[parts.month-1]}</button>
          <button type="button" className={view==="years"?"active":""} onClick={()=>setView(view==="years"?"days":"years")}>{new Intl.NumberFormat("fa-IR").format(parts.year)}</button>
        </div>
        <button type="button" onClick={() => view==="years"?setVisibleDate(findJalaliMonthStart(yearRangeStart+12,parts.month)):view==="months"?setVisibleDate(findJalaliMonthStart(parts.year+1,parts.month)):shiftMonth(1)} aria-label="بعدی"><ChevronLeft size={18}/></button>
      </div>
      {view==="days"&&<div className="calendar-grid">{weekDaysFa.map((d,i)=><span className="calendar-weekday" key={i}>{d}</span>)}{cells.map((d,i)=>{const p=jalaliParts(d);const same=p.year===parts.year&&p.month===parts.month;const active=!!selected&&isoDate(d)===isoDate(selected);return <button type="button" key={i} className={`calendar-day ${same?"":"outside"} ${active?"chosen":""}`} onClick={()=>{onChange(isoDate(d));setVisibleDate(d);setOpened(false);setView("days");}}>{new Intl.NumberFormat("fa-IR").format(p.day)}</button>})}</div>}
      {view==="months"&&<div className="calendar-choice-grid months">{monthNames.map((name,i)=><button type="button" key={i} className={parts.month===i+1?"chosen":""} onClick={()=>chooseMonth(i+1)}>{name}</button>)}</div>}
      {view==="years"&&<div className="calendar-choice-grid years">{yearChoices.map(year=><button type="button" key={year} className={parts.year===year?"chosen":""} onClick={()=>chooseYear(year)}>{new Intl.NumberFormat("fa-IR",{useGrouping:false}).format(year)}</button>)}</div>}
      <div className="calendar-foot"><button type="button" onClick={()=>{const today=dateAtUtc(new Date());onChange(isoDate(today));setVisibleDate(today);setOpened(false);setView("days");}}>امروز</button><button type="button" onClick={()=>setOpened(false)}>بستن</button></div>
    </div>}
  </div>;
}
