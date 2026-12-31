import {amount, directRate, numberText, unitKey, type EstimateLine, type PriceRow} from "./priceBooks";
import names from "./estimateChapters.json";
import regionData from "./estimateRegions.json";

export type Region=[string,string,string,string,string,string,string,string,string,number];
export const regions=regionData as Region[];
const chapterNames=names as Record<string,Record<string,string>>;
export const chapterTitle=(discipline:string,chapter:string)=>chapterNames[discipline]?.[chapter]||"فصل "+chapter;
export const chap=(r:PriceRow)=>r.code.slice(0,2);
export const isExecutionRow=(r:PriceRow)=>directRate(r)&&!/(مصالح\s*پای\s*کار|تجهیز\s*و\s*برچیدن)/.test(chapterTitle(r.discipline,chap(r)))&&chap(r)!=="99";
export const eligible=(l:EstimateLine)=>!!l.selected&&isExecutionRow(l.selected)&&unitKey(l.unit)===unitKey(l.selected.unit)&&amount(l.quantity,l.selected.price)!==null;

const SCALE=1_000_000_000n;
function fixed(v:unknown, maxWhole=22):bigint|null{
 const s=numberText(v);if(!new RegExp("^\\d{1,"+maxWhole+"}(?:\\.\\d{1,9})?$").test(s))return null;
 const [i,d=""]=s.split(".");return BigInt(i)*SCALE+BigInt(d.padEnd(9,"0"));
}
export const decimalText=(n:bigint)=>{const s=(n%SCALE).toString().padStart(9,"0").replace(/0+$/,"");return (n/SCALE).toString()+(s?"."+s:"")};
export const validFactor=(v:unknown)=>{const n=fixed(v,5);return n!==null&&n>0n};
export const validNonnegative=(v:unknown)=>fixed(v)!==null;
export const wholeAmount=(v:unknown)=>{const n=fixed(v);return n===null?null:(n+SCALE/2n)/SCALE};
function round(n:bigint,d:bigint){return n<0n?-((-n+d/2n)/d):(n+d/2n)/d}
export function multiply(n:bigint,...factors:string[]):bigint|null{
 let p=n,d=1n;for(const f of factors){const x=fixed(f,5);if(x===null||x<=0n)return null;p*=x;d*=SCALE;}return round(p,d);
}
export function percentage(n:bigint,value:string){const f=fixed(value,5);return f===null||f>100n*SCALE?null:round(n*f,100n*SCALE)}
// 1404 Abnieh annex 2: ground and first basement unweighted; each further floor weighted by distance.
export function floorFactor(ground:string,firstBasement:string,upper:string[],lower:string[]):string|null{
 const vals=[ground,firstBasement,...upper,...lower].map(x=>fixed(x||"0"));
 if(vals.some(x=>x===null))return null;
 const total=vals.reduce<bigint>((s,x)=>s+(x||0n),0n);if(total<=0n)return null;
 const weighted=[upper,lower].reduce((s,arr)=>s+arr.reduce((t,x,i)=>t+(fixed(x||"0")||0n)*BigInt(i+1),0n),0n);
 const four=10000n+round(weighted*100n,total);
 return (four/10000n).toString()+"."+(four%10000n).toString().padStart(4,"0");
}

export type Funding="public"|"private";
export type Award="tender"|"exception";
export type Factors={overhead:string;region:string;floor:string;difficulty:string;other:string};
export const factorKeys=["overhead","region","floor","difficulty","other"] as const;
export const factorLabels:Record<keyof Factors,string>={overhead:"بالاسری",region:"منطقه‌ای",floor:"طبقات",difficulty:"سختی اجرا",other:"ضریب خاص / قراردادی"};
export type Rule={rates?:[string,string,string,string];equipmentCap?:number;regionGroup?:number;floor?:boolean;difficulty?:boolean;source:string};
const normalRates:[string,string,string,string]=["1.30","1.20","1.41","1.30"];
const smallRates:[string,string,string,string]=["1.15","1.10","1.15","1.10"];
const standard=(source:string,cap?:number,regionGroup?:number,extra:Partial<Rule>={}):Rule=>({rates:normalRates,equipmentCap:cap,regionGroup,source,...extra});
export const rules:Record<string,Rule>={
 "11":standard("ابنیه ۱۴۰۴، دستورالعمل کاربرد ۲-۷ و پیوست‌های ۲ تا ۵",4,0,{floor:true}),
 "12":standard("تأسیسات مکانیکی ۱۴۰۴، دستورالعمل کاربرد ۲-۷",4,1,{floor:true}),
 "13":standard("تأسیسات برقی ۱۴۰۴، دستورالعمل کاربرد ۲-۷",4,2,{floor:true}),
 "16":standard("جدول الف رسته ساختمان (ابنیه ۱۴۰۴)",4),
 "21":standard("راه ۱۴۰۴، دستورالعمل کاربرد ۲-۷ و جدول الف",4,3),
 "22":standard("راهداری ۱۴۰۴، جدول الف",4,3),
 "23":{rates:smallRates,equipmentCap:2,source:"راه ۱۴۰۴، جدول الف — نگهداری روسازی و ابنیه خطوط"},
 "24":standard("راه ۱۴۰۴، جدول الف — کارهای دریایی و ساحلی",6),
 "27":standard("راه ۱۴۰۴، جدول الف — علائم الکتریکی",4),
 "31":standard("خطوط انتقال آب ۱۴۰۴، دستورالعمل کاربرد ۲-۷",4,4,{difficulty:true}),
 "32":standard("شبکه توزیع آب ۱۴۰۴، دستورالعمل کاربرد ۲-۷",4,4),
 "33":standard("جدول الف رسته آب — چاه",0,5),
 "34":standard("جدول الف رسته آب — آبیاری و زهکشی",5,5),
 "35":standard("سدسازی ۱۴۰۴، دستورالعمل کاربرد ۲-۷",5,5),
 "37":standard("جدول الف رسته آب — شبکه فاضلاب",4,4,{difficulty:true}),
 "38":standard("انتقال آب روستایی ۱۴۰۴، دستورالعمل کاربرد ۲-۷",4,4,{difficulty:true}),
 "39":standard("جدول الف رسته آب — قنات",3,5),
 "41":standard("جدول الف آبیاری تحت فشار ۱۴۰۴",5,5),
 "42":standard("جدول الف ۱۴۰۴ — آبخیزداری و منابع طبیعی",4,5),
 "85":standard("توزیع نیروی برق ۱۴۰۴، بند ۲-۷ و پیوست‌های ۲ و ۳؛ منطقه‌ای دستی",15),
 "101":standard("جدول الف رسته مدیریت شهری (نوار حفاری ۱۴۰۴)",4),
 "102":{rates:["","","1.15","1.10"],equipmentCap:0,source:"جدول الف رسته مدیریت شهری — پسماند؛ طرح عمرانی مقدار درج نشده"},
 "103":{rates:["1","1","1","1"],equipmentCap:0,regionGroup:4,source:"نوار حفاری ۱۴۰۴؛ ضریب بالاسری و تجهیز جداگانه ندارد"},
 "211":standard("جدول الف رسته مهندسی آب — PDF ۲۱۸؛ حدود تجهیز طبق پیوست همان رشته"),
 "214":standard("جدول الف رسته مهندسی آب — PDF ۲۱۸؛ حدود تجهیز طبق پیوست همان رشته"),
 "215":standard("جدول الف رسته مهندسی آب — PDF ۲۱۸؛ حدود تجهیز طبق پیوست همان رشته"),
 "218":standard("بهره‌برداری شبکه فاضلاب ۱۴۰۴، دستورالعمل کاربرد؛ تجهیز و تحویل طبق پیوست ۲")
};
export function ruleFor(code:string):Rule{return rules[code]||{source:"ضرایب ویژه رشته باید از دستورالعمل ابلاغی کنترل و دستی وارد شوند."}}
export function defaultFactors(code:string,funding:Funding,award:Award,region:Region|undefined,buildingFloor:string):Factors{
 const r=ruleFor(code),i=(funding==="private"?2:0)+(award==="exception"?1:0);
 return {overhead:r.rates?.[i]||"",region:r.regionGroup!==undefined&&region?region[3+r.regionGroup] as string:"1",floor:r.floor?buildingFloor:"1",difficulty:"1",other:"1"};
}
export type FactorOverrides=Record<string,Partial<Factors>>;
export type Equipment={mode:"amount"|"percent";value:string;note:string};
export type EstimateSettings={funding:Funding;award:Award;powerSupply:"integrated"|"purchase";regionIndex:number;buildingFloor:string;overrides:FactorOverrides;chapterOverrides:FactorOverrides;equipment:Record<string,Equipment>;confirmed:boolean};
export const initialSettings=():EstimateSettings=>({funding:"public",award:"tender",powerSupply:"integrated",regionIndex:-1,buildingFloor:"1",overrides:{},chapterOverrides:{},equipment:{},confirmed:false});
export function disciplineFactors(code:string,s:EstimateSettings):Factors{return {...defaultFactors(code,s.funding,s.award,regions[s.regionIndex],s.buildingFloor),...s.overrides[code]}}
// Purchase rows and installation in the same chapter must be separated before multiplication.
function coefficientClass(r:PriceRow):"work"|"purchase"|"purchase-region"|"no-region"{
 const n=Number(chap(r));
 if(r.discipline==="85"&&n>=1&&n<=27)return "purchase";
 if(r.discipline==="31"&&n>=15&&n<=18||r.discipline==="32"&&n>=12&&n<=14)return "purchase";
 if(r.discipline==="13"&&n>=34&&n<=38&&r.code.slice(2,4)!=="09")return "purchase";
 if(r.discipline==="21"&&n===22)return "purchase";
 if(r.discipline==="21"&&(["131601","131603"].includes(r.code)||(n===18&&/^تهیه (صفحه )?تابلو/.test(r.description))))return "purchase-region";
 if(r.discipline==="22"&&((n===11&&r.code.slice(2,4)==="09")||(n===18&&r.code.slice(2,4)==="10")))return "purchase-region";
 if(r.discipline==="22"&&(r.code.startsWith("2406")||/نگهداری جاری (?:و اضطراری )?راه/.test(r.description)))return "no-region";
 return "work";
}
export type SummaryRow={id:string;discipline:string;code:string;chapter:string;description:string;unit:string;quantity:string;price:string;total:string;lines:EstimateLine[];accepted:boolean;kind:"work"|"purchase"|"purchase-region"|"no-region"};
export function summarize(lines:EstimateLine[]):SummaryRow[]{
 const m=new Map<string,{row:PriceRow;lines:EstimateLine[];q:bigint}>();
 for(const l of lines){if(!eligible(l))continue;const row=l.selected!,key=row.discipline+":"+row.code+":"+unitKey(row.unit)+":"+row.price;
 const g=m.get(key)||{row,lines:[],q:0n};g.lines.push(l);g.q+=fixed(l.quantity)||0n;m.set(key,g)}
 return Array.from(m,([id,{row,lines,q}])=>{const quantity=decimalText(q);return {id,discipline:row.discipline,code:row.code,chapter:chap(row),description:row.description,unit:row.unit,quantity,price:row.price!,total:(amount(quantity,row.price)??0n).toString(),lines,accepted:lines.every(l=>l.accepted),kind:coefficientClass(row)}}).sort((a,b)=>a.discipline.localeCompare(b.discipline,undefined,{numeric:true})||a.code.localeCompare(b.code));
}
export type ChapterRow={id:string;discipline:string;chapter:string;title:string;kind:SummaryRow["kind"];base:bigint;factors:Factors;total:bigint|null};
export type DisciplineRow={id:string;direct:bigint;withCoefficients:bigint|null;equipment:bigint|null;total:bigint|null;cap:number|undefined;overCap:boolean;note:string};
export function buildEstimate(rows:SummaryRow[],s:EstimateSettings){
 const m=new Map<string,ChapterRow>();
 for(const r of rows){const id=r.discipline+":"+r.chapter+":"+r.kind;
  const normal=disciplineFactors(r.discipline,s);
  const special=r.kind==="purchase"?{...normal,overhead:r.discipline==="85"&&s.powerSupply==="purchase"?"1":"1.14",region:"1",floor:"1",difficulty:"1"}:r.kind==="purchase-region"?{...normal,overhead:"1.14"}:r.kind==="no-region"?{...normal,region:"1"}:normal;
  const factors={...special,...s.chapterOverrides[id]};
  const g=m.get(id)||{id,discipline:r.discipline,chapter:r.chapter,title:chapterTitle(r.discipline,r.chapter),kind:r.kind,base:0n,factors,total:null};
  g.base+=BigInt(r.total);m.set(id,g)
 }
 const chapters=Array.from(m.values()).map(r=>({...r,total:multiply(r.base,...factorKeys.map(k=>r.factors[k]))}));
 const disciplines:DisciplineRow[]=Array.from(new Set(chapters.map(r=>r.discipline))).map(id=>{
  const items=chapters.filter(r=>r.discipline===id),direct=items.reduce((n,r)=>n+r.base,0n),withCoefficients=items.some(r=>r.total===null)?null:items.reduce((n,r)=>n+(r.total||0n),0n);
  const eq=s.equipment[id]||{mode:"amount",value:"0",note:""},cap=ruleFor(id).equipmentCap;
  const capBasis=id==="85"?items.filter(r=>["41","42"].includes(r.chapter)):items;
  const basis=capBasis.some(r=>r.total===null)?null:capBasis.reduce((n,r)=>n+(r.total||0n),0n);
  const equipment=eq.mode==="amount"?wholeAmount(eq.value):basis===null?null:percentage(basis,eq.value);
  const limit=cap===undefined||basis===null?null:percentage(basis,String(cap));
  const overCap=equipment!==null&&limit!==null&&equipment>limit;
  return {id,direct,withCoefficients,equipment,total:withCoefficients===null||equipment===null?null:withCoefficients+equipment,cap,overCap,note:eq.note}
 });
 const sum=(key:"direct"|"withCoefficients"|"equipment"|"total")=>disciplines.some(r=>r[key]===null)?null:disciplines.reduce((n,r)=>n+(r[key]||0n),0n);
 return {chapters,disciplines,direct:sum("direct"),withCoefficients:sum("withCoefficients"),equipment:sum("equipment"),total:sum("total")};
}
