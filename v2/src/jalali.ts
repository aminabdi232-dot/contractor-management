// Treat stored ISO dates as civil dates. Only "today" depends on a clock and time zone.
const calendar = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", {
  year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC"
});
const tehranClock = new Intl.DateTimeFormat("en-US-u-ca-gregory-nu-latn", {
  year: "numeric", month: "numeric", day: "numeric", timeZone: "Asia/Tehran"
});
const fa = new Intl.NumberFormat("fa-IR",{useGrouping:false});
const dayMs = 86400000;
function partsOf(date:Date, formatter:Intl.DateTimeFormat) {
  const parts=formatter.formatToParts(date);
  const number=(field:string)=> Number(parts.find(p=>p.type===field)?.value);
  return {year:number("year"), month:number("month"), day:number("day")};
}
export function todayInTehran(now=new Date()) {
  const {year,month,day}=partsOf(now,tehranClock);
  return new Date(Date.UTC(year,month-1,day,12));
}
export function isoDate(date:Date) { return date.toISOString().slice(0,10); }
export function parseCivil(value?:string|null) {
  const iso=String(value||"").slice(0,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(iso))return null;
  const date=new Date(iso+"T12:00:00Z");
  return Number.isNaN(date.getTime()) || isoDate(date)!==iso ? null : date;
}
export function jalaliParts(date:Date) { return partsOf(date,calendar); }
export function formatJalaliDate(value?:string|null) {
  if(!value)return "—";
  const date=parseCivil(value);
  if(!date)return String(value);
  const {year,month,day}=jalaliParts(date);
  return [fa.format(year),fa.format(month).padStart(2,"۰"),fa.format(day).padStart(2,"۰")].join("/");
}
export function addDays(date:Date, days:number) {
  return new Date(date.getTime()+days*dayMs);
}
export function monthStart(date:Date) {
  return addDays(date,1-jalaliParts(date).day);
}
export function shiftMonth(date:Date, amount:number) {
  const {year,month,day}=jalaliParts(date);
  const monthIndex=month-1+amount;
  const targetYear=year+Math.floor(monthIndex/12);
  const monthOffset=((monthIndex%12)+12)%12;
  // Locate the vernal equinox using the same calendar as rendering.
  const cursor=new Date(Date.UTC(targetYear+621,2,18,12));
  for(let i=0;i<7;i++){
    const p=jalaliParts(cursor);
    if(p.year===targetYear&&p.month===1&&p.day===1){
      const target=addDays(cursor,31*Math.min(monthOffset,6)+30*Math.max(monthOffset-6,0)+day-1);
      const actual=jalaliParts(target);
      return actual.month===monthOffset+1 ? target : addDays(target,-actual.day);
    }
    cursor.setUTCDate(cursor.getUTCDate()+1);
  }
  throw new RangeError("سال شمسی خارج از محدوده است.");
}

export function calculateContractDuration(start:string,end:string) {
  const first=parseCivil(start),last=parseCivil(end);
  if(!first||!last||last<first)return "";
  const a=jalaliParts(first),b=jalaliParts(last);
  const months=(b.year-a.year)*12+b.month-a.month-(b.day<a.day?1:0);
  // Retain the existing inclusive-day convention for short contracts.
  if(months<2)return fa.format((last.getTime()-first.getTime())/dayMs+1)+" روز";
  const anniversary=shiftMonth(first,months);
  const extraDays=(last.getTime()-anniversary.getTime())/dayMs;
  const years=Math.floor(months/12),remaining=months%12;
  return [years&&fa.format(years)+" سال",remaining&&fa.format(remaining)+" ماه",extraDays&&fa.format(extraDays)+" روز"].filter(Boolean).join(" و ");
}
