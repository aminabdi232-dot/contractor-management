// Local, version-independent catalog retrieval. No network, API keys or trained user data.
// Preserve technical distinctions; do not hard-filter by a guessed discipline/chapter.
import {normal,unitKey,digits,type Candidate,type Measurement,type PriceRow} from "./priceBooks";
import {matchingRule,semanticFit} from "./matchSemantics";

const stop=new Set("از به با و یا در برای که این آن هر مورد مربوط شامل شده شود است ها های یک بر حسب لازم کامل صورت استفاده ان به همراه به‌همراه".split(" "));
const soft=new Set("تهیه اجرا اجرای اجرایی نصب ساخت تامین تأمین مصالح وسایل انجام عملیات کار بکار کارگذاری کارگذاشتن".split(" "));
const aliases:[RegExp,string][]=[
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
 let s=normal(v).replace(/آ|أ|إ/g,"ا").replace(/ؤ/g,"و").replace(/ئ/g,"ی");
 for(const [a,b] of aliases)s=s.replace(a,b);
 return s.replace(/غیر\s*مسلح/g,"غیرمسلح").replace(/\.(?!\d)|(?<!\d)\./g," ").replace(/\s+/g," ").trim();
}
function stem(t:string){
 if(t.length>5)t=t.replace(/(?:هایشان|هایی|های|ها)$/,"");
 return t;
}
function tokens(s:string){return s.split(" ").map(stem).filter(t=>t&&!stop.has(t)&&!soft.has(t));}
function grams(s:string){const a=new Set<string>();for(const t of s.split(" ")){const p="^"+t+"$";for(let i=0;i+2<p.length;i++)a.add(p.slice(i,i+3));}return a;}
function pairs(t:string[]){return new Set(t.slice(1).map((v,i)=>t[i]+" "+v))}
function numSet(s:string){return new Set((digits(s).replace(/٫/g,".").match(/\d+(?:\.\d+)?/g)||[]).map(x=>String(Number(x))))}
function polarity(s:string){
 const set=new Set<string>();
 for(const m of s.matchAll(/(?:غیر از|غیر|بدون|فاقد|به جز)\s*([\p{L}]+(?:\s+(?:و\s+)?[\p{L}]+)?)/gu))set.add(m[0]);
 return set;
}
const addKind=(s:string)=>/^\s*(اضافه\s*بها|کسر\s*بها)/.test(s)?s.startsWith("کسر")?"deduct":"addon":"base";
type Feature={text:string;tokens:string[];set:Set<string>;pairs:Set<string>;grams:Set<string>;nums:Set<string>;neg:Set<string>;kind:string};
function features(s:string):Feature {const text=canonical(s),ts=tokens(text);return {text,tokens:ts,set:new Set(ts),pairs:pairs(ts),grams:grams(ts.join(" ")),nums:numSet(s),neg:polarity(text),kind:addKind(text)}}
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
 const query=normal(input.description),rule=matchingRule(query);
 const ranked:Ranked[]=[];
 for(const [i,iw] of shortlist){
  const d=idx.docs[i],f=d.f;if(q.kind!==f.kind)continue;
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
  let rank=.38*recall+.25*precision+.21*char+.16*order;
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
  // Calibration on separate catalog-derived samples: rank >= .85, margin >= .08,
  // matching numeric/negative terms and at least three informative terms.
  const strong=i===0&&r.rank>=.85&&margin>=.08&&evidence.numericExact&&r.neg&&q.set.size>=3;
  const score=Math.max(30,Math.min(95,Math.round(r.rank*100)));
  return {candidate:{row:r.row,score,confidence:strong?"high":"review",reason:(strong?"تطبیق با اطمینان بالا؛ شرح، مشخصات و واحد":"تطبیق چندمعیاره شرح، واژگان تخصصی و واحد")+(!r.nums?"؛ اختلاف مشخصات عددی":r.extraNums?"؛ مشخصات تکمیلی نیازمند کنترل":"")},evidence}
 });
}
