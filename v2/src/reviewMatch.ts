import {normal,unitKey,type Candidate,type Measurement,type PriceRow} from "./priceBooks";
import {isExecutionRow} from "./estimateBook";
import {disciplineHint} from "./measurementRouting";

// Work-family retrieval for paraphrases. A family match alone is provisional.
function terms(value:string){
 return normal(value).replace(/بیشتر از/g,"بیش از").replace(/آ/g,"ا")
 .replace(/اضافه\s*(?:بها|هزینه)|افزایش (?:بها|هزینه)/g,"اضافهبها")
 .replace(/غیر\s*فلزی/g,"غیرفولادی").replace(/فلزی/g,"فولادی")
 .replace(/خاک\s*برداری|گودبرداری|حفاری|خاک\s*های|خاکی/g,"خاک")
 .replace(/انتقال/g,"حمل").replace(/انباشته/g,"توده").replace(/کوبش|متراکم سازی/g,"کوبیدن")
 .replace(/چهارگوش/g,"چهار ضلعی").replace(/بتنی/g,"بتن").replace(/قالب\s*بندی/g,"قالب")
 .replace(/سطح /g,"سطوح ").replace(/بلوک[ی]/g,"بلوک").replace(/اندودکاری/g,"اندود")
 .replace(/غیر\s*مسلح/g,"غیرمسلح").replace(/سانتی متر/g,"سانتیمتر")
 .replace(/(\d)\s*\.\s*(\d)/g,"$1.$2").replace(/متری(?= |$)/g,"متر").replace(/ و | های | ها /g," ").replace(/\s+/g," ").trim();
}
const families:[RegExp,RegExp,string][]=[
 [/تخریب.*بتن.*غیرمسلح/,/تخریب بتن غیرمسلح/,"01"],
 [/تخریب.*بتن.* مسلح/,/تخریب بتن مسلح/,"01"],
 [/تخریب.*بنایی/,/تخریب بنایی/,"01"],
 [/برچیدن.*جداکننده/,/برچیدن دیوار جداکننده/,"01"],
 [/خاک دستی.*خاک|خاک.*ابزار.*حمل/,/کندن زمین.*خاک/,"02"],
 [/حمل.*دستی|دستی.*حمل/,/حمل.*دستی/,"02"],
 [/بارگیری.*خاک|خاک.*بارگیری/,/بارگیری.*خاک/,"03"],
 [/حمل.*خاک|خاک.*حمل/,/حمل.*خاک|خاک.*حمل/,"03"],
 [/شیروانی/,/شیروانی/,"02"],
 [/تراکم|کوبیدن/,/تراکم|کوبیدن/,"02|03"],
 [/پخش.*خاک|تسطیح.*خاک/,/پخش.*تسطیح/,"02"],
 [/کندن.*سنگ/,/کندن.*سنگ/,"02"],
 [/سنگ.*قلوه|قلوه.*سنگ/,/سنگ.*قلوه/,"04"],
 [/قالب/,/قالب/,"05|06"],
 [/سیمان.*عیار|عیار.*سیمان/,/سیمان/,"08"],
 [/پرداخت.*بتن|صاف.*بتن/,/بتن تازه/,"08"],
 [/بتن/,/بتن/,"08"],
 [/قطعات.*فولادی|فولادی.*پروفیل/,/فولادی|قطعات اتصال/,"09|16"],
 [/بلوک/,/بلوک/,"12"],
 [/اجرای اجرکاری|چیدن اجر/,/اجر/,"11"],
 [/عایق.*حرارتی/,/عایق/,"14"],
 [/عایق.*قیر/,/قیر/,"13"],
 [/اندود.*سیمان/,/اندود.*سیمان/,"18"],
 [/حمل.*مصالح/,/حمل.*مصالح/,"28"]
];
type Doc={row:PriceRow;text:string};
const cache=new WeakMap<PriceRow[],Map<string,Doc[]>>();
function docs(pool:PriceRow[],unit:string){
 let index=cache.get(pool);
 if(!index){index=new Map();cache.set(pool,index);
  for(const row of pool)if(row.discipline==="11"&&isExecutionRow(row)){
   const u=unitKey(row.unit);if(!index.has(u))index.set(u,[]);
   index.get(u)!.push({row,text:terms(row.description)});
  }
 }
 return index.get(unit)||[];
}
const kind=(s:string)=>/اضافهبها/.test(s)?"add":/کسر\s*بها/.test(s)?"subtract":"base";
const numbers=(s:string):string[]=>s.match(/\d+(?:\.\d+)?/g)||[];
function compatible(q:string,t:string){
 if(kind(q)!==kind(t)||/تخریب|برچیدن/.test(q)!==/تخریب|برچیدن/.test(t))return false;
 if(/غیرمسلح/.test(q)!==/غیرمسلح/.test(t))return false;
 if(/قالب/.test(q)&&/غیرفولادی/.test(q)&&/ فولادی/.test(t))return false;
 if(/قالب.* فولادی| فولادی.*قالب/.test(q)&&/غیرفولادی|چوبی/.test(t))return false;
 if(/لجن/.test(t)&&!/غیر لجنی/.test(t)&&!/لجن/.test(q))return false;
 if(/ضخامت زیاد/.test(q)&&/کمتر/.test(t))return false;
 if(/قالب/.test(q)&&/ فولادی/.test(q)&&/تخته/.test(t))return false;
 if(/قالب/.test(q)&&/غیرفولادی/.test(q)&&!/تخته|چوب|غیرفولادی/.test(t))return false;
 const lower=q.match(/بیش از\s*(\d+(?:\.\d+)?)/)?.[1];
 if(lower&&t.includes("حداکثر "+lower)&&!t.includes("بیش از "+lower))return false;
 if(/حداکثر/.test(q)&&t.includes("بیش از "+q.split("حداکثر")[1].trim().split(" ")[0]))return false;
 if(/تراکم|کوبیدن/.test(q)&&/سنگ شکسته/.test(q)&&!t.includes("سنگ"))return false;
 const values=numbers(t);
 return numbers(q).every(v=>values.includes(v));
}
export function reviewMatch(input:Measurement,pool:PriceRow[],candidates:Candidate[]){
 const first=candidates[0],unit=unitKey(input.unit),q=terms(input.description);
 if(!unit||!q||input.code&&/^\d{5,6}$/.test(normal(input.code))||first?.confidence==="high"||first?.score>=96||first?.reason.includes("حافظه سامانه"))return candidates;
 const family=families.find(([pattern])=>pattern.test(q));
 if(!family||first&&first.score>=80&&compatible(q,terms(first.row.description)))return candidates;
 const hint=disciplineHint(input);
 if(hint&&hint.discipline!=="11")return candidates;
 const chapters=family[2].split("|");
 const words=[...new Set(q.split(" ").filter(w=>w.length>2&&!/^(تهیه|اجرای|مورد|انجام|مشخص|محل|شرایط|مصالح|عملیات|ویژه|مناسب|براساس|محدوده|استفاده|اجرا|های|شده|اضافهبها)$/.test(w)))];
 const hits:Candidate[]=[];
 for(const {row,text} of docs(pool,unit)){
  if(!chapters.includes(row.code.slice(0,2))||!family[1].test(text)||!compatible(q,text))continue;
  let overlap=words.filter(w=>text.includes(w)).length;
  if(!overlap)continue;
  const prior=candidates.find(c=>c.row.discipline===row.discipline&&c.row.code===row.code);
  const anchors=["ستون","تیر","دیوار","سقف","منحنی","خارجی","ماسه سیمان","ضخامت","دستی","قائم","افقی","سبک","مقاومت","قلوه","توده","گونی","شیروانی","فولادی","شناژ"];
  let weight=0;
  for(const a of anchors)if(q.includes(a))weight+=text.includes(a)?6:-4;
  if(/بتن/.test(q)&&kind(q)==="add"&&/ستون|تیر|سقف|دیوار/.test(q)&&/همراه سقف|جدا از/.test(text))weight+=/سقف/.test(q)===/همراه سقف/.test(text)?18:-18;
  if(/قالب/.test(q)&&/خارجی/.test(q))weight+=/جدار خارجی/.test(text)?25:-12;
  if(/قالب/.test(q)&&/منحنی/.test(q)&&!text.includes("منحنی"))weight-=20;
  if(/قالب/.test(q)&&!q.includes("شیب")&&text.includes("شیب"))weight-=18;
  if(/بلوک/.test(q)&&!q.includes("پرلیت")&&/پرلیت|اتوکلاو/.test(text))weight-=10;
  if(/پخش/.test(q)&&!q.includes("پی")&&text.includes("درون"))weight-=12;
  if(/بتن/.test(q)&&!q.includes("بادبند")&&text.includes("بادبند"))weight-=15;
  const score=Math.max(30,Math.min(94,Math.round(34+32*overlap/Math.max(1,words.length)+weight+(prior?.score||0)*.18)));
  hits.push({row,score,confidence:"review",reason:"تطبیق نوع عملیات و واحد؛ مشخصات و شرایط اجرا کنترل شود"});
 }
 hits.sort((a,b)=>b.score-a.score||a.row.code.localeCompare(b.row.code));
 if(!hits.length)return candidates;
 if(first&&first.score>hits[0].score+12&&compatible(q,terms(first.row.description))&&first.row.discipline!=="11")return candidates;
 const best=hits[0],target=terms(best.row.description);
 const strength=(s:string)=>s.match(/مقاومت (?:فشاری )?مشخصه\s*(\d+(?:\.\d+)?)\s*مگاپاسکال/)?.[1];
 const unique=hits.length===1||best.score-hits[1].score>=12;
 const distinctive=!!strength(q)&&strength(q)===strength(target)&&!/سبک|پیش ساخته|الیاف|پاششی/.test(q)
  ||/تخریب.*بتن.*(?:غیرمسلح| مسلح)/.test(q)&&/تخریب بتن/.test(target)&&!/سقف|دیوار پیش|اسفالت|پل/.test(q)
  ||/برچیدن.*جداکننده/.test(q)&&/چوبی.*شیشه/.test(q)&&/چوبی.*شیشه/.test(target)
  ||/سنگ.*قلوه.*کف/.test(q)&&/کف.*قلوه/.test(target)
  ||/بتن تازه/.test(q)&&/صاف|لیسه/.test(q)&&/لیسه/.test(target);
 if(unique&&distinctive&&numbers(q).length===numbers(target).length&&!/بدون|به جز/.test(q)){
  best.confidence="high";best.reason="تطبیق نوع عملیات، مشخصات شاخص و واحد";
 }
 return [...hits,...candidates.filter(c=>!hits.some(h=>h.row===c.row))].slice(0,8);
}
export function provisional(input:Measurement,c?:Candidate){
 if(!c||c.confidence==="high"||!isExecutionRow(c.row)||!unitKey(input.unit)||unitKey(c.row.unit)!==unitKey(input.unit)||c.score<45||c.score>=96)return false;
 if(/واحد متفاوت|اختلاف مشخصات عددی|مشخصات عددی متفاوت|نوع خاص تجهیز|اندازه نزدیک/.test(c.reason))return false;
 const q=terms(input.description),t=terms(c.row.description);
 if(/شرایط خاص|شرایط اجرایی ویژه|روش های خاص|شرایطی که مصرف|شرایط خاص اجرایی/.test(q))return false;
 if(/بادبند|برشگیر|میکروسیلیس|لجن برداری/.test(t)&&!/بادبند|برشگیر|میکروسیلیس|لجن/.test(q))return false;
 if(/قالب/.test(q)&&/ستون|تیر|دیوار|سقف/.test(q)&&!["ستون","تیر","دیوار","سقف"].some(x=>q.includes(x)&&t.includes(x)))return false;
 return compatible(q,t);
}
