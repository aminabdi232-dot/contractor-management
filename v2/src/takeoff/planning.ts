import type {EstimateLine} from "../priceBooks";
import {numberText} from "../priceBooks";
import {addDays,isoDate,parseCivil} from "../jalali";
export type Activity={id:string,name:string,unit:string,qty:number,rate:number,crew:number,team:string,steps:string,tools:string,check:string,materials:string};
const work=[
 [/خاکبرداری|خاک برداری|گودبرداری|حفاری|کندن زمین/,"عملیات خاکی","کنترل حدود و تراز، بررسی تأسیسات مدفون و تأیید طرح پایدارسازی، برداشت مرحله‌ای و تحویل بستر","نقشه‌بردار، اپراتور و اکیپ خاکی","ترازیاب، ماشین برداشت و حمل","کنترل تراز و تأیید بستر پیش از پوشاندن"],
 [/بتن مگر/,"بتن مگر","تحویل بستر، کنترل ضخامت و تراز، اجرا و عمل‌آوری طبق مشخصات مصوب","اکیپ بتن","ترازیاب و تجهیزات بتن","ثبت ضخامت، تراز و مشخصات بتن"],
 [/میلگرد|آرماتور/,"آرماتوربندی","بازبینی لیست برش، آماده‌سازی، نصب و کنترل پیش از بتن‌ریزی","آرماتوربند","برش و خم، ابزار اندازه‌گیری","تطبیق گواهی مصالح، قطر، وصله و پوشش با نقشه مصوب"],
 [/قالب/,"قالب‌بندی","بازبینی طرح قالب و مهاربندی، مونتاژ و تحویل پیش از بتن‌ریزی","قالب‌بند","سامانه قالب و ابزار کنترل هندسی","تأیید پایداری، ابعاد و شاقولی طبق طرح"],
 [/بتن/,"بتن‌ریزی","تأیید قالب، آرماتور و قطعات مدفون، بتن‌ریزی، تراکم و عمل‌آوری طبق طرح مصوب","اکیپ بتن","پمپ و تجهیزات تراکم","کنترل طرح اختلاط، نمونه‌گیری و ثبت نتایج مقاومت"],
 [/لوله|شیرآلات|کانال|تهویه/,"تأسیسات مکانیکی","هماهنگی مسیر و بازشوها، نصب تکیه‌گاه و تجهیزات، بازرسی و آزمون پیش از پوشش","نصاب مکانیک","ابزار اتصال و آزمون","کنترل مسیر، اتصالات و آزمون عملکرد طبق دستورالعمل تأییدشده"],
 [/کابل|سیم |برق|چراغ|پریز/,"تأسیسات برقی","تطبیق مسیرها، تأیید بی‌برقی و مجوز کار، نصب و شناسه‌گذاری، آزمون و تحویل به مسئول مجاز","اکیپ برق مجاز","ابزار عایق و تجهیزات اندازه‌گیری","ثبت آزمون پیوستگی، عایق و حفاظت طبق طرح مصوب"],
 [/دیوار|بلوک|بنایی|آجر/,"دیوارچینی","پیاده‌سازی محور و بازشوها، هماهنگی مهارها و تأسیسات، اجرا و تحویل","اکیپ بنایی","تراز و ابزار بنایی","کنترل ابعاد، شاقولی و مهار مطابق جزئیات"],
 [/کاشی|سرامیک|رنگ|گچ|کف|سنگ/,"نازک‌کاری","تأیید زیرکار و نمونه، اجرا، پاک‌سازی و حفاظت سطح","اکیپ نازک‌کاری","ابزار اجرا و تراز","کنترل سطح، بندها و تطابق با نمونه"],
 [/آسفالت|روسازی|ساب بیس/,"روسازی","تأیید لایه زیرین و طرح اختلاط، پخش، تراکم و تحویل قطعه","اکیپ راه‌سازی","ماشین‌آلات پخش و تراکم","ثبت ضخامت، تراز و نتایج آزمایش تراکم"],
 [/.*/,"سایر عملیات","تکمیل جزئیات اجرا توسط دفتر فنی و تأیید پیش‌نیازها پیش از شروع","تعیین توسط کاربر","طبق روش مصوب پروژه","تعریف نقاط توقف و معیار پذیرش توسط ناظر"]
] as const;
export function activities(lines:EstimateLine[]){
 const groups=new Map<string,Activity & {order:number}>();
 for(const l of lines){
  if(!l.accepted||!l.selected||l.addonOf)continue;
  const label=l.description+" "+l.selected.description;
  const order=work.findIndex(x=>x[0].test(label.replace(/‌/g," ")));
  const [,title,steps,team,tools,check]=work[order];
  const id=[l.selected.discipline,l.selected.code,l.unit,l.description].join("|");
  const a=groups.get(id)||{id,name:title+" — "+l.description,unit:l.unit,qty:0,rate:0,crew:1,team,steps,tools,check,materials:l.selected.description,order};
  a.qty+=Number(numberText(l.quantity));groups.set(id,a);
 }
 return [...groups.values()].sort((a,b)=>a.order-b.order);
}
export function method(list:Activity[],title:string,full:boolean,reference:string){
 return [title,full?"روش اجرای تفصیلی • پیش‌نویس برای بازبینی":"روش اجرای پیشنهادی مناقصه","مبنای کار — "+reference,
 "پیش از شروع، آخرین نقشه‌های مصوب، مجوزها و شرایط محل با ناظر کنترل شود. این پیش‌نویس مجوز اجرا نیست.",
 ...list.map((a,i)=>[(i+1)+" ـ "+a.name+" ("+Number(a.qty.toFixed(5))+" "+a.unit+")",a.steps,
 ...(full?["شرح و مشخصات ردیف — "+a.materials,"عوامل و تجهیزات — "+a.team+"، "+a.tools,"کنترل کیفیت — "+a.check,"ظرفیت روزانه — "+(a.rate>0?a.rate+" "+a.unit+" × "+a.crew+" اکیپ":"نیازمند تعیین راندمان")]:[])].join("\n")),
 ...(full?["ایمنی و محیط زیست — ارزیابی خطر هر فعالیت، کنترل دسترسی، تأیید تجهیزات و مجوزهای کار با مسئول ایمنی پروژه انجام و مستند شود. در صورت مغایرت، فعالیت مرتبط تا تعیین تکلیف متوقف شود.","تحویل — تکمیل سوابق آزمایش و بازرسی، صورت‌جلسات، نقشه‌های چون‌ساخت، رفع نواقص و اخذ تأیید ناظر."]:[])].join("\n\n");
}
export function schedule(list:Activity[],start:string,target:number,friday:boolean){
 let d=parseCivil(start);if(!d||!Number.isInteger(target)||target<1||target>36500||!list.length)throw Error("شروع و مدت معتبر وارد کنید.");
 const finish=addDays(d,target-1);
 const days=list.map(a=>Math.ceil(a.qty/(a.rate*a.crew)));
 if(days.some((n,i)=>!(n>0&&n<=36500)||!Number.isInteger(list[i].crew)||list[i].crew<=0||list[i].rate<=0)||days.reduce((a,b)=>a+b,0)>36500)throw Error("راندمان روزانه مثبت و تعداد صحیح اکیپ را برای همه فعالیت‌ها مشخص کنید.");
 const tasks=list.map((a,i)=>{
  if(friday&&d!.getUTCDay()===5)d=addDays(d!,1);
  const from=isoDate(d!);
  for(let n=1;n<days[i];n++){d=addDays(d!,1);if(friday&&d.getUTCDay()===5)d=addDays(d,1)}
  const to=isoDate(d!);d=addDays(d!,1);return {...a,days:days[i],from,to};
 });
 return {tasks,finish:isoDate(finish),late:tasks[tasks.length-1].to>isoDate(finish),friday};
}
export const escapeXml=(t:string)=>t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
export function projectXml(plan:ReturnType<typeof schedule>,title:string){
 const t=plan.tasks;
 const week=Array.from({length:7},(_,i)=>{const off=plan.friday&&i===5;return '<WeekDay><DayType>'+(i+1)+'</DayType><DayWorking>'+(off?'0':'1')+'</DayWorking>'+(off?'':'<WorkingTimes><WorkingTime><FromTime>08:00:00</FromTime><ToTime>16:00:00</ToTime></WorkingTime></WorkingTimes>')+'</WeekDay>'}).join("");
 const tasks=t.map((a,i)=>'<Task><UID>'+(i+1)+'</UID><ID>'+(i+1)+'</ID><Name>'+escapeXml(a.name)+'</Name><Type>1</Type><IsNull>0</IsNull><OutlineNumber>'+(i+1)+'</OutlineNumber><OutlineLevel>1</OutlineLevel><Start>'+a.from+'T08:00:00</Start><Finish>'+a.to+'T16:00:00</Finish><Duration>PT'+a.days*8+'H0M0S</Duration><DurationFormat>7</DurationFormat><Notes>'+escapeXml([a.qty,a.unit,a.crew+" اکیپ",a.team,a.steps].join(" • "))+'</Notes>'+(i===t.length-1?'<Deadline>'+plan.finish+'T16:00:00</Deadline>':'')+(i?'<PredecessorLink><PredecessorUID>'+i+'</PredecessorUID><Type>1</Type><LinkLag>0</LinkLag><LagFormat>7</LagFormat></PredecessorLink>':'')+'</Task>').join("");
 return '<?xml version="1.0" encoding="UTF-8"?><Project xmlns="http://schemas.microsoft.com/project"><SaveVersion>14</SaveVersion><Name>'+escapeXml(title)+'</Name><ScheduleFromStart>1</ScheduleFromStart><StartDate>'+t[0].from+'T08:00:00</StartDate><CalendarUID>1</CalendarUID><DefaultStartTime>08:00:00</DefaultStartTime><DefaultFinishTime>16:00:00</DefaultFinishTime><MinutesPerDay>480</MinutesPerDay><MinutesPerWeek>'+(plan.friday?2880:3360)+'</MinutesPerWeek><Calendars><Calendar><UID>1</UID><Name>Project Calendar</Name><IsBaseCalendar>1</IsBaseCalendar><BaseCalendarUID>-1</BaseCalendarUID><WeekDays>'+week+'</WeekDays></Calendar></Calendars><Tasks>'+tasks+'</Tasks></Project>';
}
