import {equipmentInput,focusCatalog,disciplineHint} from "./measurementRouting";
import {amount, directRate, numberText, unitKey, normal, digits, suggest, matchesCode, type Measurement, type EstimateLine, type PriceRow} from "./priceBooks";
import {rankLocal} from "./catalogMatcher";
import names from "./estimateChapters.json";
import regionData from "./estimateRegions.json";

export type Region=[string,string,string,string,string,string,string,string,string,number];
export const regions=regionData as Region[];
const placeKey=(v:unknown)=>normal(v).replace(/آ/g,"ا").replace(/\s+/g,"");
function editDistance(a:string,b:string){let prev=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(prev[j]+1,next[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=next}return prev[b.length]}
export function findRegion(query:string,province=""){
 const q=placeKey(query),tokens=normal(query).replace(/آ/g,"ا").split(/\s+/).filter(Boolean);if(q.length<2)return undefined;
 const scored=regions.map((r,i)=>{const names=r.slice(0,3).map(placeKey),joined=names.join("");let score=names.includes(q)?100:joined===q?99:tokens.length>1&&tokens.every(t=>joined.includes(t))?98:names.some(n=>n.includes(q))?85:joined.includes(q)?80:Math.max(...names.map(n=>Math.round(70*(1-editDistance(q,n)/Math.max(q.length,n.length)))));
 return {i,score:score+(r[0]===province?1:0)} }).sort((a,b)=>b.score-a.score||a.i-b.i);
 return scored[0]?.score>=46?scored[0]:undefined;
}

const chapterNames=names as Record<string,Record<string,string>>;
export const chapterTitle=(discipline:string,chapter:string)=>chapterNames[discipline]?.[chapter]||"فصل "+chapter;
export const chap=(r:PriceRow)=>r.code.slice(0,2);
export const isExecutionRow=(r:PriceRow)=>directRate(r)&&!/(مصالح\s*پای\s*کار|تجهیز\s*و\s*برچیدن)/.test(chapterTitle(r.discipline,chap(r)))&&chap(r)!=="99";
export const isEquipmentRow=(r:PriceRow)=>chap(r)==="99"||/تجهیز\s*و\s*برچیدن\s*کارگاه/.test(chapterTitle(r.discipline,chap(r)));
export const isEstimateRow=(r:PriceRow)=>isExecutionRow(r)||isEquipmentRow(r)||r.price===null&&!!r.unit&&!/%|درصد/.test(r.unit)&&!/(مصالح\s*پای\s*کار)/.test(chapterTitle(r.discipline,chap(r)));
export const equipmentPrice=(r:PriceRow,rate:unknown):PriceRow=>({...r,price:validNonnegative(rate)&&String(rate).trim()!==""?numberText(rate):null});
// Identification and cost readiness are distinct: an identified mobilization row
// stays in detail while waiting for a user-supplied rate.
export const hasMatch=(l:EstimateLine)=>!!l.selected&&isEstimateRow(l.selected)&&unitKey(l.unit)===unitKey(l.selected.unit);
export const eligible=(l:EstimateLine)=>!!l.selected&&(isExecutionRow(l.selected)||isEquipmentRow(l.selected)&&validNonnegative(l.selected.price))&&unitKey(l.unit)===unitKey(l.selected.unit)&&amount(l.quantity,l.selected.price)!==null;

export type EstimateLineGroup="definite"|"suggested"|"unpriced"|"none";
export const reviewCandidates=(line:EstimateLine)=>line.selected?[]:line.candidates.filter(c=>c.score>=30&&!/مشخصات عددی متفاوت|نوع خاص تجهیز/.test(c.reason)).slice(0,2);
export function matchOrigin(row:PriceRow|undefined,candidates:EstimateLine["candidates"]):EstimateLine["matchOrigin"]{
 if(!row)return undefined;
 const exact=candidates.filter(c=>c.score>=96||c.confidence==="high");
 return exact.length===1&&exact[0].row.discipline===row.discipline&&exact[0].row.code===row.code?"exact":"suggested";
}
// Groups are mutually exclusive; matching, choosing and financial approval are separate decisions.
export function lineGroup(line:EstimateLine):EstimateLineGroup{
 const row=line.selected;
 if(row&&unitKey(line.unit)===unitKey(row.unit)){
  if(row.price==null||row.price.trim()===""||amount("1",row.price)===null)return "unpriced";
  if(eligible(line)){
   const original=line.matchOrigin||(line.candidates.some(c=>c.row.discipline===row.discipline&&c.row.code===row.code)?matchOrigin(row,line.candidates):"manual");
   return line.accepted||original==="provisional"||original==="exact"||original==="manual"?"definite":"suggested";
  }
 }
 return row||reviewCandidates(line).length?"suggested":"none";
}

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
export type Equipment={mode:"amount"|"percent";value:string;note:string;useRows?:boolean};
export type EstimateSettings={funding:Funding;award:Award;powerSupply:"integrated"|"purchase";regionIndex:number;buildingFloor:string;overrides:FactorOverrides;chapterOverrides:FactorOverrides;equipment:Record<string,Equipment>;confirmed:boolean};
export const initialSettings=():EstimateSettings=>({funding:"public",award:"tender",powerSupply:"integrated",regionIndex:-1,buildingFloor:"1",overrides:{},chapterOverrides:{},equipment:{},confirmed:false});
export function disciplineFactors(code:string,s:EstimateSettings):Factors{return {...defaultFactors(code,s.funding,s.award,regions[s.regionIndex],s.buildingFloor),...s.overrides[code]}}
// Purchase rows and installation in the same chapter must be separated before multiplication.
export function coefficientClass(r:PriceRow):"work"|"purchase"|"purchase-region"|"no-region"|"equipment"{
 if(isEquipmentRow(r))return "equipment";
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
// Same rule function drives the factor setup and the calculation engine.
export function chapterFactors(discipline:string,chapter:string,kind:SummaryRow["kind"],s:EstimateSettings):Factors{
 const normal=disciplineFactors(discipline,s);
 const special=kind==="purchase"?{...normal,overhead:discipline==="85"&&s.powerSupply==="purchase"?"1":"1.14",region:"1",floor:"1",difficulty:"1"}:kind==="purchase-region"?{...normal,overhead:"1.14"}:kind==="no-region"?{...normal,region:"1"}:normal;
 return {...special,...s.chapterOverrides[discipline+":"+chapter+":"+kind]};
}
export function specialChapters(disciplines:string[]){
 const groups:{id:string;discipline:string;chapter:string;kind:SummaryRow["kind"]}[]=[];
 const add=(d:string,chapter:string,kind:SummaryRow["kind"])=>{if(disciplines.includes(d))groups.push({id:d+":"+chapter+":"+kind,discipline:d,chapter,kind})};
 const range=(d:string,a:number,b:number)=>{for(let n=a;n<=b;n++)add(d,String(n).padStart(2,"0"),"purchase")};
 range("85",1,27);range("31",15,18);range("32",12,14);range("13",34,38);range("21",22,22);
 add("21","13","purchase-region");add("21","18","purchase-region");
 add("22","11","purchase-region");add("22","18","purchase-region");add("22","24","no-region");
 return groups;
}
export type SummaryRow={id:string;discipline:string;code:string;chapter:string;description:string;unit:string;quantity:string;price:string;total:string;lines:EstimateLine[];accepted:boolean;kind:"work"|"purchase"|"purchase-region"|"no-region"|"equipment"};
export function summarize(lines:EstimateLine[]):SummaryRow[]{
 const m=new Map<string,{row:PriceRow;lines:EstimateLine[];q:bigint}>();
 for(const l of lines){if(!eligible(l))continue;const row=l.selected!,key=row.discipline+":"+row.code+":"+unitKey(row.unit)+":"+row.price;
 const g=m.get(key)||{row,lines:[],q:0n};g.lines.push(l);g.q+=fixed(l.quantity)||0n;m.set(key,g)}
 return Array.from(m,([id,{row,lines,q}])=>{const quantity=decimalText(q);return {id,discipline:row.discipline,code:row.code,chapter:chap(row),description:row.description,unit:row.unit,quantity,price:row.price!,total:(amount(quantity,row.price)??0n).toString(),lines,accepted:lines.every(l=>l.accepted),kind:coefficientClass(row)}}).sort((a,b)=>a.discipline.localeCompare(b.discipline,undefined,{numeric:true})||a.code.localeCompare(b.code));
}
export type ChapterRow={id:string;discipline:string;chapter:string;title:string;kind:SummaryRow["kind"];base:bigint;factors:Factors;total:bigint|null};
export type DisciplineRow={id:string;direct:bigint;withCoefficients:bigint|null;equipment:bigint|null;total:bigint|null;cap:number|undefined;overCap:boolean;note:string;fromRows:boolean};
export function buildEstimate(rows:SummaryRow[],s:EstimateSettings){
 const m=new Map<string,ChapterRow>();
 for(const r of rows){if(r.kind==="equipment")continue;const id=r.discipline+":"+r.chapter+":"+r.kind;
  const factors=chapterFactors(r.discipline,r.chapter,r.kind,s);
  const g=m.get(id)||{id,discipline:r.discipline,chapter:r.chapter,title:chapterTitle(r.discipline,r.chapter),kind:r.kind,base:0n,factors,total:null};
  g.base+=BigInt(r.total);m.set(id,g)
 }
 const chapters=Array.from(m.values()).map(r=>({...r,total:multiply(r.base,...factorKeys.map(k=>r.factors[k]))}));
 const disciplines:DisciplineRow[]=Array.from(new Set(rows.map(r=>r.discipline))).map(id=>{
  const items=chapters.filter(r=>r.discipline===id),direct=items.reduce((n,r)=>n+r.base,0n),withCoefficients=items.some(r=>r.total===null)?null:items.reduce((n,r)=>n+(r.total||0n),0n);
  const eq=s.equipment[id]||{mode:"amount",value:"0",note:""},cap=ruleFor(id).equipmentCap;
  const capBasis=id==="85"?items.filter(r=>["41","42"].includes(r.chapter)):items;
  const basis=capBasis.some(r=>r.total===null)?null:capBasis.reduce((n,r)=>n+(r.total||0n),0n);
  const equipmentRows=rows.filter(r=>r.discipline===id&&r.kind==="equipment");
  const fromRows=equipmentRows.length>0&&eq.useRows!==false;
  const equipment=fromRows?equipmentRows.reduce((n,r)=>n+BigInt(r.total),0n):eq.mode==="amount"?wholeAmount(eq.value):basis===null?null:percentage(basis,eq.value);
  const limit=cap===undefined||basis===null?null:percentage(basis,String(cap));
  const overCap=equipment!==null&&limit!==null&&equipment>limit;
  return {id,direct,withCoefficients,equipment,total:withCoefficients===null||equipment===null?null:withCoefficients+equipment,cap,overCap,note:eq.note,fromRows}
 });
 const sum=(key:"direct"|"withCoefficients"|"equipment"|"total")=>disciplines.some(r=>r[key]===null)?null:disciplines.reduce((n,r)=>n+(r[key]||0n),0n);
 return {chapters,disciplines,direct:sum("direct"),withCoefficients:sum("withCoefficients"),equipment:sum("equipment"),total:sum("total")};
}


// Match mobilization separately: an unpriced catalog row is never given an invented price.
const matchPools=new WeakMap<PriceRow[],{direct:PriceRow[];equipment:PriceRow[]}>();
export function measurementCandidates(input:Measurement,pool:PriceRow[],disciplines:string[]){
 const eq=equipmentInput(input);
 let prepared=matchPools.get(pool);if(!prepared){prepared={direct:pool.filter(isExecutionRow),equipment:pool.filter(isEquipmentRow)};matchPools.set(pool,prepared)}
 const {direct,equipment}=prepared;
 if(!eq){const exact=input.code?suggest(input,direct.filter(r=>matchesCode(input.code,r.code))).filter(c=>c.score===100):[];if(exact.length>1){const hint=disciplineHint(input),sameDiscipline=exact.filter(c=>c.row.discipline===hint?.discipline);if(sameDiscipline.length===1)return sameDiscipline}if(exact.length)return exact;if(input.code){const missing=pool.filter(r=>r.price===null&&r.unit&&unitKey(r.unit)===unitKey(input.unit)&&matchesCode(input.code,r.code)&&!isEquipmentRow(r)&&!/(مصالح\s*پای\s*کار)/.test(chapterTitle(r.discipline,chap(r)))&&!/%|درصد/.test(r.unit));if(missing.length===1)return [{row:missing[0],score:100,reason:"شماره ردیف و واحد یکسان؛ فاقد نرخ پایه"}];const wrongUnit=suggest(input,direct.filter(r=>matchesCode(input.code,r.code)),true);if(wrongUnit.length)return wrongUnit}const local=rankLocal(input,direct);
 if(local.length&&local[0].evidence.rank>=.40)return local.map(x=>x.candidate);
 const scoped=focusCatalog(input,direct,disciplines),first=suggest(input,scoped);if(first.length&&first[0].score>=48)return first.map(c=>({...c,confidence:"review" as const}));
 const hint=disciplineHint(input),broader=hint&&disciplines.includes(hint.discipline)?direct.filter(r=>r.discipline===hint.discipline):direct;
 const other=suggest(input,broader,true);if(other.length)return other;
 // A work label may describe an activity measured by a separate base and supplement.
 // Never approve the supplement automatically in lieu of the base item.
 if(/قرنیز/.test(normal(input.description))&&/سنگ/.test(normal(input.description))){
   const related=broader.filter(r=>/^اضافه\s*بها/.test(normal(r.description))&&/قرنیز/.test(normal(r.description))&&/سنگ/.test(normal(r.description))&&unitKey(r.unit)===unitKey(input.unit));
   if(related.length)return related.slice(0,2).map(row=>({row,score:50,confidence:"review" as const,reason:"ردیف مرتبطِ اضافه‌بها؛ ردیف پایه سنگ باید جداگانه کنترل شود"}));
 }
 return []}
 const equipmentPool=equipment.map(r=>({...r,price:"0"}));
 const same=suggest(input,equipmentPool);
 const other=!same.length?suggest(input,equipmentPool,true):[];
 const candidates=(same.length?same:other).map(c=>({...c,row:equipmentPrice(c.row,input.rate),...(same.length?{}:{confidence:"review" as const})}));
 const generic=disciplines.map(d=>({row:equipmentPrice({discipline:d,code:"990000",description:"هزینه تجهیز و برچیدن کارگاه - برآورد اختصاصی",unit:input.unit,price:null,page:null,sheetRow:null},input.rate),score:30,reason:"مبلغ اختصاصی؛ نیازمند نرخ مصوب کاربر"}));
 return candidates.length?candidates.filter((c,i,a)=>a.findIndex(x=>x.row.code===c.row.code&&normal(x.row.description)===normal(c.row.description))===i):[...generic];
}
export type AddonProposal={id:string;base:EstimateLine;row:PriceRow;percent:boolean;reason:string;unit:string;rate:string;quantity:string};
const extra=(r:PriceRow)=>/^اضافه\s*بها/.test(normal(r.description));
function referenced(code:string,description:string){
 const t=digits(description),numbers=[...t.matchAll(/(?<!\d)\d{6}(?!\d)/g)].map(x=>x[0]);
 if(numbers.includes(code))return true;
 for(const m of t.matchAll(/(\d{6})\s*(?:تا|الی)\s*(\d{6})/g))if(code>=m[1]&&code<=m[2])return true;
 return false;
}
function chapterRelated(base:PriceRow,add:PriceRow){
 const t=normal(add.description),name=normal(chapterTitle(base.discipline,chap(base)));
 const title=name.replace(/^فصل\s+\S+\s*/, "").trim();
 if(title.length>=5&&/ردیف\s*(?:های|ها)?\s*فصل/.test(t)&&t.includes(title))return true;
 if(base.discipline==="11"&&add.code==="270402")return /آسفالت/.test(name);
 if(base.discipline==="21"&&add.code==="050801")return /فولادی.*میل\s*گرد/.test(name);
 if(base.discipline==="21"&&add.code==="050802")return /بتن.*درجا/.test(name);
 if(base.discipline==="31"&&/^110(?:10[123]|401|80[12])$/.test(add.code))return /لوله\s*گذاری|حوضچه/.test(name);
 return false;
}
export function proposeAddons(lines:EstimateLine[],pool:PriceRow[]):AddonProposal[]{
 const extras=pool.filter(r=>extra(r)&&r.price!==null&&!isEquipmentRow(r));
 const existing=new Set(lines.filter(l=>!l.addonOf).map(l=>l.selected?.discipline+":"+l.selected?.code));
 const result:AddonProposal[]=[];
 for(const base of lines){const b=base.selected;if(!b||!isExecutionRow(b)||extra(b)||base.addonOf)continue;
  for(const r of extras){if(r.discipline!==b.discipline||r.code===b.code||existing.has(r.discipline+":"+r.code))continue;
   const percent=!directRate(r),exact=referenced(b.code,r.description),chapter=chapterRelated(b,r);
   if(!exact&&!chapter)continue;
   const id=base.id+":"+r.discipline+":"+r.code;
   if(lines.some(l=>l.addonOf===base.id&&l.selected?.code===r.code))continue;
   const rate=percent?percentageRate(b.price!,r.price!):r.price!;
   if(rate===null)continue;
   result.push({id,base,row:r,percent,reason:exact?"ارجاع صریح به ردیف پایه":"ارجاع به فصل / الزامات فصل",unit:percent?b.unit:r.unit,rate,quantity:percent?base.quantity:""});
  }
 }
 return result;
}
function percentageRate(price:string,pct:string):string|null{
 const a=fixed(price),b=fixed(pct);if(a===null||b===null||b>100n*SCALE)return null;
 return decimalText(round(a*b,100n*SCALE));
}
export function addonLine(p:AddonProposal,quantity:string):EstimateLine|null{
 if(amount(quantity,p.rate)===null)return null;
 if(p.percent&&(fixed(quantity)||0n)>(fixed(p.base.quantity)||0n))return null;
 const selected={...p.row,unit:p.unit,price:p.rate,description:p.row.description+(p.percent?" — "+p.row.price+"٪ از بهای واحد ردیف "+p.base.selected!.code:"")};
 // A percent item uses the referenced base unit and a derived rate; the source remains the original percentage row.
 return {id:"extra-"+p.id,code:p.row.code,description:"اضافه‌بها برای ردیف "+p.base.selected!.code+" — "+p.base.description,unit:p.unit,quantity,selected,matchOrigin:"manual",accepted:false,candidates:[],addonOf:p.base.id,addonSource:p.reason+"؛ "+(p.percent?p.row.price+" درصد":"نرخ واحد فهرست")};
}

// New prices are explicitly user-defined, not published catalog rates.
// Preserve the original measurement description and stable row identity.
export function customPriceRow(line:EstimateLine,discipline:string,chapter:string,price="0",description=line.description,basis="قیمت جدید ثبت‌شده توسط کاربر"):PriceRow|null{
 if(!discipline||!/^\d{2}$/.test(chapter)||!validNonnegative(price)||!description.trim()||!line.unit.trim()||!basis.trim())return null;
 const code=chapter+"*"+line.id.replace(/[^a-zA-Z0-9]/g,"");
 const row:PriceRow={discipline,code,description:description.trim(),unit:line.unit,price:numberText(price),page:null,sheetRow:null,priceSource:"starred",priceBasis:basis.trim()};
 return isEstimateRow(row)?row:null;
}
export function applyCustomPrice(line:EstimateLine,row:PriceRow):EstimateLine{
 if(row.priceSource!=="starred"||!validNonnegative(row.price)||!isEstimateRow(row)||unitKey(line.unit)!==unitKey(row.unit)||line.addonOf)return line;
 return {...line,selected:row,rate:row.price!,matchOrigin:"manual",accepted:false,candidates:[]};
}
export function addonAtBaseQuantity(p:AddonProposal):EstimateLine|null{
 if(unitKey(p.unit)!==unitKey(p.base.unit))return null;
 return addonLine(p,p.base.quantity);
}
export function syncAddonQuantity(line:EstimateLine,base:EstimateLine|undefined,approve=false):EstimateLine{
 if(!line.addonOf||!base||line.addonOf!==base.id||unitKey(line.unit)!==unitKey(base.unit))return line;
 const updated={...line,quantity:base.quantity,accepted:false};return {...updated,accepted:approve&&eligible(updated)};
}
