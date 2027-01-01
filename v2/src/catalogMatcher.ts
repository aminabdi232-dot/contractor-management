// Local, version-independent catalog retrieval. No network, API keys or trained user data.
// Preserve technical distinctions; do not hard-filter by a guessed discipline/chapter.
import {normal,unitKey,digits,type Candidate,type Measurement,type PriceRow} from "./priceBooks";
import {matchingRule,semanticFit} from "./matchSemantics";
import {disciplineHint} from "./measurementRouting";

const stop=new Set("از به با و یا در برای که این آن هر مورد مربوط شامل شده شود است ها های یک بر حسب لازم کامل صورت استفاده ان به همراه به‌همراه".split(" "));
const soft=new Set("تهیه اجرا اجرای اجرایی نصب ساخت تامین تأمین مصالح وسایل انجام عملیات کار بکار کارگذاری کارگذاشتن".split(" "));
const aliases:[RegExp,string][]=[
 [/خراب\s*کردن/g,"تخریب"],[/طاق ضربی/g,"سقف اجری"],[/کندن اسفالت/g,"تخریب اسفالت"],[/اسفالت قدیم/g,"اسفالت"],[/سیمانکاری/g,"اندود سیمانی"],[/سیم بندی/g,"سیم پیچی"],
 [/\b(?:dn)\s*(?=\d)/g,"قطر نامی "],[/\b(?:od)\s*(?=\d)/g,"قطر خارجی "],
 [/\bpp\b/g,"پلیپروپیلن"],[/\bpex\b/g,"پلیاتیلن مشبک"],[/\bpe\b/g,"پلیاتیلن"],
 [/\bc\s*(\d+)\b/g,"مقاومت فشاری مشخصه $1 مگاپاسکال"],[/\bbar\b/g,"بار"],
 [/\bl\s*s\b/g,"لیتر ثانیه"],[/لیتر در ثانیه|لیتر بر ثانیه/g,"لیتر ثانیه"],
 [/\b(\d+)\s*mp\b/g,"$1 مگاپیکسل"],[/کاندوئیت|کاندوییت|کاندویت/g,"لوله"],
 [/لوله برق/g,"لوله"],[/لوله اهنی/g,"لوله فولادی"],[/درز\s*دار/g,"درزدار"],[/درز جوشی|جوشی گالوانیزه/g,"درزدار گالوانیزه"],
 [/گیت ولو|شیر کشویی/g,"شیرفلکه کشویی"],[/شیر کف فلزی/g,"شیرفلکه کف فلزی"],[/فلنجی/g,"فلنج دار"],
 [/سایز بیرون/g,"قطر خارجی"],[/ضخامت جدار/g,"ضخامت"],[/جدار(?=\s*\d)/g,"ضخامت"],
 [/سانت(?= |$)/g,"سانتیمتر"],[/رگلاژ/g,"تسطیح"],[/کمپکت/g,"تراکم"],[/بالای(?=\s*\d)/g,"بیش از"],[/الی/g,"تا"],
 [/بلوک لیکا/g,"بلوک سبک دانه رس منبسط شده"],[/پیش\s*جوش|اماده جوشی/g,"مش جوشی"],[/سنگدانه/g,"شن ماسه"],
 [/\b(\d+)\s*x\s*(\d+(?:\.\d+)?)\b/g,"$1 $2"],
 [/(?:یک|1) و (?:یک|1) دوم|(?:یک|1) و نیم/g,"1.5"],[/یک دوم|نیم(?=\s*اینچ)/g,"0.5"],[/یک و یک چهارم/g,"1.25"],
 [/یک(?=\s*(?:اینچ|میلیمتر|سانتیمتر|میل(?: |$)))/g,"1"],[/سه(?=\s*اینچ)/g,"3"],[/شش(?=\s*اینچ)/g,"6"],[/ده(?=\s*اینچ)/g,"10"],
 [/صفر/g,"0"],[/قیرپاشی/g,"اندود قیر"],[/میل(?= |$)/g,"میلیمتر"],[/میلگرد نمره/g,"میلگرد قطر"],

 [/مانیسمان/g,"فولادی بدون درز"],[/درز\s*جوش/g,"درزدار"],[/بتن\s*گازی|بلوک aac|بلوک هبلکس/g,"بتن سبک اتوکلاو شده"],[/شاتکریت/g,"بتن پاششی"],
 [/گچ\s*خاک/g,"گچ و خاک"],[/پوسته\s*کنی/g,"برچیدن"],[/توپکا/g,"رویه"],[/بیندر/g,"استر"],[/ردمیکس/g,"اسفالت سرد مخلوط در محل"],
 [/پ[ .]*ی[ .]*و[ .]*ی[ .]*س[ .]*ی/g,"pvc"],
 [/\bmm\b/g,"میلیمتر"],[/\bcm\b/g,"سانتیمتر"],[/\bkg\b/g,"کیلوگرم"],[/\bm2\b/g,"مترمربع"],[/\bm3\b/g,"مترمکعب"],
 [/ماکزیمم|ماکسیمم/g,"حداکثر"],[/مینیمم/g,"حداقل"],
 [/قالب\s*گیری/g,"قالببندی"],[/باز\s*کردن|جمع\s*اوری(?=\s+(?:لوله|کفپوش|تجهیزات))/g,"برچیدن"],
 [/رزوه\s*ای/g,"دنده ای"],[/سایز\s*اسمی/g,"قطر نامی"],[/قطر بیرونی/g,"قطر خارجی"],
 [/رده مقاومت|مقاومت مشخصه/g,"مقاومت فشاری مشخصه"],[/توان موتور/g,"قدرت موتور"],
 [/سطوح\s*قائم|سطح\s*قائم/g,"دیوار"],[/سطوح\s*افقی|سطح\s*افقی/g,"کف"],
 [/فرش کف|کف\s*پوش/g,"کفپوش"],[/سرامیکی/g,"سرامیک"],[/سنگی/g,"سنگ"],
 [/اندودکاری/g,"اندود"],[/رنگ\s*کاری/g,"رنگامیزی"],[/عایق\s*کاری/g,"عایق"],
 [/الکترو\s*پمپ/g,"الکتروپمپ"],[/پمپ سیرکولاتور|الکتروپمپ روی خط/g,"پمپ سیرکولاتور"],
 [/اشکارساز/g,"دتکتور"],[/شیر\s*فلکه/g,"شیرفلکه"],
 [/روکش ترمو\s*پلاستیک/g,"روکش ترموپلاستیک"],[/کوبیدن/g,"تراکم"],
 [/سیم\s*کشی/g,"سیم"],[/بتن\s*ریزی/g,"بتن"],[/بتنی/g,"بتن"],
 [/اب\s*پاشی/g,"ابپاشی"],[/بریدن میلگردها/g,"برش میلگرد"],

 [/پ[یي]\s*و[یي]\s*س[یي]|\bpvc\b/g,"pvc"],
 [/پلی\s*اتیلن/g,"پلیاتیلن"],[/پلی\s*پروپیلن/g,"پلیپروپیلن"],
 [/سانتی\s*متر/g,"سانتیمتر"],[/میلی\s*متر/g,"میلیمتر"],[/کیلو\s*گرم/g,"کیلوگرم"],
 [/متر\s*مربع/g,"مترمربع"],[/متر\s*مکعب/g,"مترمکعب"],[/متر\s*طول/g,"مترطول"],
 [/قالب\s*بندی/g,"قالببندی"],[/خاک\s*برداری|کندن زمین/g,"خاکبرداری"],[/خاک\s*ریزی/g,"خاکریزی"],
 [/آرماتور\s*بندی|ارماتور\s*بندی|بریدن خم کردن و کار گذاشتن میلگرد/g,"میلگرد"],
 [/فن\s*کویل/g,"فنکویل"],[/کابل\s*کشی/g,"کابل"],[/لوله\s*(?:کشی|گذاری)/g,"لوله"],
 [/فونداسیون|پی ها|پیهای/g,"پی"],[/مدار\s*بسته/g,"مداربسته"],[/دیوار\s*چینی/g,"بنایی"],
 [/شیب\s*بندی/g,"شیببندی"],[/کف\s*سازی/g,"کفسازی"],[/رنگ\s*آمیزی|رنگ\s*امیزی/g,"رنگامیزی"],
 [/بصورت/g,"به صورت"],[/بطور/g,"به طور"],[/\bled\b/g,"led"],
 [/حداکثر/g,"حداکثر"],[/حداقل/g,"حداقل"],
];
function canonical(v:string){
 let s=normal(v).replace(/(\d)(mm|cm|kg|bar|mp)\b/g,"$1 $2").replace(/آ|أ|إ/g,"ا").replace(/ؤ/g,"و").replace(/ئ/g,"ی");
 for(const [a,b] of aliases)s=s.replace(a,b);
 // Standard incidental operations included in the task, not variant dimensions.
 if(/تخریب بتن مسلح/.test(s))s=s.replace(/به انضمام برش میلگرد(?:ها)?|همراه برش میلگرد(?:ها)?/g," ");
 if(/برچیدن.*(?:کفپوش|کاشی) سرامیک/.test(s))s=s.replace(/کفپوش سرامیک/g,"کاشی سرامیک").replace(/و تراشیدن چسباننده مربوط در صورت لزوم/g," ");
 if(/سفیدکاری/.test(s))s=s.replace(/و پرداخت نهایی ان با گچ کشته/g," ");
 return s.replace(/غیر\s*مسلح/g,"غیرمسلح").replace(/\.(?!\d)|(?<!\d)\./g," ").replace(/\s+/g," ").trim();
}
function stem(t:string){
 if(t.length>4)t=t.replace(/(?:هایشان|هایی|های|ها)$/,"");
 return t;
}
function tokens(s:string){return s.split(" ").map(stem).filter(t=>t&&!stop.has(t)&&!soft.has(t));}
function grams(s:string){const a=new Set<string>();for(const t of s.split(" ")){const p="^"+t+"$";for(let i=0;i+2<p.length;i++)a.add(p.slice(i,i+3));}return a;}
function pairs(t:string[]){return new Set(t.slice(1).map((v,i)=>t[i]+" "+v))}
function numSet(s:string){return new Set((digits(s).replace(/٫/g,".").match(/\d+(?:\.\d+)?/g)||[]).map(x=>String(Number(x))))}
function polarity(s:string){
 const set=new Set<string>();
 for(const m of s.matchAll(/(?:غیر از|غیر|بدون|فاقد|به جز)\s*([\p{L}]+)(?:\s+و\s+([\p{L}]+))?/gu)){set.add(m[1]);if(m[2]&&!soft.has(m[2])&&!stop.has(m[2]))set.add(m[2])}
 return set;
}
const removal=(s:string)=>/(?:^| )(?:تخریب|برچیدن|تراشیدن|کندن|بازکردن)(?: |$)/.test(s)&&!/(?:کندن زمین|خاکبرداری)/.test(s);
const purchase=(s:string)=>/^(?:خرید|تهیه صرف|فقط تهیه|فقط خرید)(?: |$)/.test(s);
const addKind=(s:string)=>/^\s*(اضافه\s*بها|کسر\s*بها)/.test(s)?s.startsWith("کسر")?"deduct":"addon":"base";
type Feature={text:string;tokens:string[];set:Set<string>;pairs:Set<string>;grams:Set<string>;nums:Set<string>;neg:Set<string>;kind:string};
function features(s:string):Feature {const text=canonical(s),ts=tokens(text);return {text,tokens:ts,set:new Set(ts),pairs:pairs(ts),grams:grams(ts.join(" ")),nums:numSet(text),neg:polarity(text),kind:addKind(text)}}
type RowDoc={row:PriceRow;f:Feature;w:number};
type UnitIndex={docs:RowDoc[];idf:Map<string,number>;post:Map<string,number[]>};
function buildIndex(rows:PriceRow[]){
 const groups=new Map<string,RowDoc[]>();
 for(const row of rows){const u=unitKey(row.unit);if(!u||!row.description)continue;const list=groups.get(u)||[];list.push({row,f:features(row.description),w:0});groups.set(u,list);}
 const byUnit=new Map<string,UnitIndex>();
 for(const [u,docs] of groups){const post=new Map<string,number[]>();docs.forEach((d,i)=>{for(const t of d.f.set){const p=post.get(t)||[];p.push(i);post.set(t,p)}});
 const idf=new Map([...post].map(([t,p])=>[t,1+Math.log((docs.length+1)/(p.length+1))]));
 for(const d of docs)d.w=[...d.f.set].reduce((s,t)=>s+(idf.get(t)||1),0);
 byUnit.set(u,{docs,idf,post});}
 return byUnit;
}
const cache=new WeakMap<PriceRow[],Map<string,UnitIndex>>();
function index(rows:PriceRow[]){let v=cache.get(rows);if(!v){v=buildIndex(rows);cache.set(rows,v)}return v;}
const intersection=(a:Set<string>,b:Set<string>)=>{let n=0;for(const x of a)if(b.has(x))n++;return n};
function dice(a:Set<string>,b:Set<string>){return 2*intersection(a,b)/Math.max(1,a.size+b.size)}
function subset(a:Set<string>,b:Set<string>){return [...a].every(x=>b.has(x))}
function jaccard(a:Set<string>,b:Set<string>){const i=intersection(a,b);return i/Math.max(1,a.size+b.size-i)}
type Ranked={row:PriceRow;rank:number;recall:number;precision:number;order:number;char:number;nums:boolean;extraNums:boolean;neg:boolean;exact:boolean;equiv:boolean;coverage:number};
export type MatchEvidence={rank:number;margin:number;recall:number;precision:number;order:number;char:number;numericExact:boolean;extraNumbers:boolean;negationExact:boolean;equivalent:boolean;exact:boolean;terms:number};
export function rankLocal(input:Measurement,rows:PriceRow[]):{candidate:Candidate;evidence:MatchEvidence}[]{
 const q=features(input.description),idx=index(rows).get(unitKey(input.unit));
 if(!idx||!q.set.size)return [];
 const qw=[...q.set].reduce((s,t)=>s+(idx.idf.get(t)||Math.log(idx.docs.length+1)+1),0);
 const hits=new Map<number,number>();
 for(const t of q.set){const w=idx.idf.get(t)||1;for(const i of idx.post.get(t)||[])hits.set(i,(hits.get(i)||0)+w)}
 // The shortlist is global within the selected unit, never fixed to a chapter.
 const shortlist=[...hits].sort((a,b)=>b[1]/Math.sqrt(idx.docs[b[0]].w||1)-a[1]/Math.sqrt(idx.docs[a[0]].w||1)).slice(0,120);
 const query=normal(input.description),rule=matchingRule(query),hint=disciplineHint(input);
 const ranked:Ranked[]=[];
 for(const [i,iw] of shortlist){
  const d=idx.docs[i],f=d.f;if(q.kind!==f.kind)continue;
  if(q.kind==="base"&&removal(q.text)!==removal(f.text))continue;
  if(purchase(q.text)&&/نصب|اجرا/.test(f.text))continue;
  const recall=iw/Math.max(1,qw),precision=iw/Math.max(1,d.w),order=dice(q.pairs,f.pairs),char=dice(q.grams,f.grams);
  const eq=q.tokens.join(" ")===f.tokens.join(" "),exact=normal(input.description)===normal(d.row.description);
  const nums=subset(q.nums,f.nums),extraNums=!subset(f.nums,q.nums),neg=subset(q.neg,f.neg)&&subset(f.neg,q.neg);
  const target=normal(d.row.description),semantic=semanticFit(rule,target,d.row,query);
  if(/بتن/.test(query)&&/بتن/.test(target)){
   const qa=/غیر\s*مسلح/.test(query),ra=/غیر\s*مسلح/.test(target);
   if(/مسلح/.test(query)&&/مسلح/.test(target)&&qa!==ra)continue;
  }
  if(semantic===-1&&q.set.size<=4&&recall<.75)continue;
  if(/کابل/.test(query)){
   if(/مسی|مس/.test(query)&&/کابل نوری|فیبر نوری|آلومینیوم|الومینیوم/.test(target))continue;
   if(q.set.size<=6&&!/شیلد|زره/.test(query)&&/شیلد|زره/.test(target))continue;
  }
  // Negative modifiers and numeric differences must not be promoted as strong matches.
  let rank=.46*recall+.29*precision+.19*char+.06*order;
  // A work-category hint helps rank short labels, but cannot override explicit specifications.
  if(q.set.size<=7&&hint&&d.row.discipline===hint.discipline&&hint.chapters.includes(d.row.code.slice(0,2)))rank+=.055;
  if(semantic===-1&&q.set.size<=7)rank-=.07;
  // "لوله برق" is a conduit, not a plumbing pipe. Size may need PG/DN confirmation.
  if(q.set.size<=9&&/لوله.*برق|برق.*لوله/.test(query)&&d.row.discipline!=="13")rank-=.35;
  if(q.set.size<=7&&/عایق/.test(query)&&!/عایق/.test(f.text))rank-=.2;
  // Unspecified blocks get conventional cement-block suggestions first, not certainty.
  if(q.set.size<=7&&/بلوک/.test(query)&&!/سیمانی|سبک|بتن|پرلیت|رس|اتوکلاو|هبلکس|لیکا/.test(query)&&/بلوک سیمانی توخالی/.test(target)&&!/سبک/.test(target))rank+=.16;
  if(q.set.size<=7&&/عایق/.test(query)&&/نگهداری عایق/.test(f.text))rank-=.17;
  if(/اندود|سفیدکاری|سرامیک|کاشی/.test(q.text)&&/دیوار/.test(q.text)&&/زیر سقف|کف/.test(f.text)&&!/دیوار/.test(f.text))rank-=.20;
  if(/اندود|سفیدکاری|سرامیک|کاشی/.test(q.text)&&/زیر سقف/.test(q.text)&&/دیوار/.test(f.text)&&!/زیر سقف/.test(f.text))rank-=.20;
  if(semantic!==null&&semantic>0)rank+=.018;
  if(!nums)rank-=.24*(1-intersection(q.nums,f.nums)/Math.max(1,q.nums.size));
  if(extraNums)rank-=.025;
  if(!neg)rank-=.065;
  if(eq&&nums&&!extraNums&&neg)rank=Math.max(rank,.995);
  if(exact)rank=1.02;
  if(recall<.24||rank<.27)continue;
  ranked.push({row:d.row,rank,recall,precision,order,char,nums,extraNums,neg,exact,equiv:eq,coverage:jaccard(q.nums,f.nums)});
 }
 ranked.sort((a,b)=>b.rank-a.rank||a.row.discipline.localeCompare(b.row.discipline)||a.row.code.localeCompare(b.row.code));
 return ranked.slice(0,8).map((r,i)=>{
  const margin=r.rank-(ranked[i+1]?.rank||0),evidence={rank:r.rank,margin,recall:r.recall,precision:r.precision,order:r.order,char:r.char,numericExact:r.nums&&!r.extraNums,extraNumbers:r.extraNums,negationExact:r.neg,equivalent:r.equiv,exact:r.exact,terms:q.set.size};
  // High confidence is a selective decision, not the lexical similarity percentage.
  // Conservative multi-signal gate tested on paired catalog and field shorthand fixtures.
  // Require matching numeric and negative terms; reject missing material/type variants.
  const ambiguous=(/بلوک/.test(q.text)&&!/سیمانی|سبک|بتن|پرلیت|رس|اتوکلاو|هبلکس|لیکا/.test(q.text))||(/کابل/.test(q.text)&&/مسی|مس/.test(q.text)&&!/nyy|nymhy|nycy|nayy|ترموپلاستیک|شیلد|زره|زمینی|هوایی/.test(q.text));
  const strong=i===0&&(r.exact&&margin>0||!ambiguous&&evidence.numericExact&&r.neg&&q.set.size>=3&&(
   r.rank>=.83&&margin>=.075&&r.recall>=.82&&r.precision>=.67||
   q.nums.size>0&&r.rank>=.80&&margin>=.10&&r.recall>=.65&&r.precision>=.85||
   q.nums.size>0&&r.rank>=.76&&margin>=.17&&r.recall>=.80&&r.precision>=.68||
   q.nums.size>0&&r.rank>=.78&&margin>=.22&&r.recall>=.73&&r.precision>=.80||
   r.rank>=.89&&r.recall>=.86&&r.precision>=.86&&margin>=.04&&r.char>=.82
  ));
  // Do not interpret work labels without variant/dimensions as a definite official row.
  // Very short labels remain review candidates except a near-exact canonical equivalence.

  const score=Math.max(30,Math.min(95,Math.round(r.rank*100)));
  return {candidate:{row:r.row,score,confidence:strong?"high":"review",reason:(strong?"تطبیق با اطمینان بالا؛ شرح، مشخصات و واحد":"تطبیق چندمعیاره شرح، واژگان تخصصی و واحد")+(!r.nums?"؛ اختلاف مشخصات عددی":r.extraNums?"؛ مشخصات تکمیلی نیازمند کنترل":"")},evidence}
 });
}
