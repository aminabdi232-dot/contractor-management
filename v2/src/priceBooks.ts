import {gunzipSync,unzipSync,strFromU8} from "fflate";
import {matchingRule,semanticFit} from "./matchSemantics";
export type PriceRow={code:string;description:string;unit:string;price:string|null;page:number|null;sheetRow:number|null;discipline:string;priceSource?:"manual"|"starred";priceBasis?:string};
export type PriceBook={code:string;name:string;file?:string;sha256?:string;count?:number;priced?:number;issues?:number;pages?:number;crossChecked?:number;pdfFile?:string;pdfKind?:"official"|"catalog";xlsxFile?:string;sourceType?:"xlsx"|"pdf";status:"available"|"missing"};
export type Measurement={id:string;code:string;description:string;unit:string;quantity:string;rate?:string};
export type Candidate={row:PriceRow;score:number;reason:string;confidence?:"high"|"review"};
export type EstimateLine=Measurement&{selected?:PriceRow;matchOrigin?:"provisional"|"exact"|"suggested"|"manual";accepted:boolean;candidates:Candidate[];addonOf?:string;addonSource?:string};
export const digits=(s:unknown)=>String(s??"").replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)-(c>="۰"?1776:1632)));
export const normal=(s:unknown)=>digits(s).replace(/٫/g,".").toLowerCase().replace(/[يك]/g,c=>c==="ي"?"ی":"ک").replace(/[\u200c\u200d\u200e\u200f]/g," ").replace(/[ًٌٍَُِّْـ]/g,"").replace(/[^\p{L}\p{N}.]+/gu," ").trim();
export const numberText=(s:unknown)=>digits(s).replace(/[٬,\s]/g,"").replace("٫",".").trim();
export function unitKey(s:unknown){const v=normal(String(s??"").replace(/[²³]/g,c=>c==="²"?"2":"3")).replace(/\s/g,"");const aliases:Record<string,string>={"m2":"مترمربع","م2":"مترمربع","متر2":"مترمربع","مترمربع":"مترمربع","مربع":"مترمربع","m3":"مترمکعب","م3":"مترمکعب","متر3":"مترمکعب","مترمکعب":"مترمکعب","m":"متر","مترطول":"متر","مترطولی":"متر","متر":"متر","kg":"کیلوگرم","کیلو":"کیلوگرم","کیلوگرم":"کیلوگرم","t":"تن","ton":"تن","طن":"تن","عدد":"عدد","دستگاه":"عدد","pcs":"عدد","pc":"عدد","قطعه":"عدد"};return aliases[v]||v}
const codeKey=(s:unknown)=>digits(s).replace(/[\s\-]/g,"");
export const directRate=(r:PriceRow)=>r.price!==null&&!/^(درصد|%|percent|percentage)$/.test(unitKey(r.unit))&&!/%|درصد/.test(r.unit);
export const matchesCode=(a:unknown,b:unknown)=>{const x=codeKey(a),y=codeKey(b);return /^\d{5,6}$/.test(x)&&/^\d{5,6}$/.test(y)&& (x===y||x.replace(/^0+/,"")===y.replace(/^0+/,""))};
const omit=new Set("از به با و یا در برای تا که این آن هر مورد انجام تهیه اجرای مربوط شامل شده شود است ها های نوع یک بر حسب عملیات کار لازم کامل صورت نصب ساخت تامین تأمین استفاده".split(" "));
function lexical(s:unknown){
 return normal(s).replace(/أ|إ|آ/g,"ا").replace(/پی[.\s]*وی[.\s]*سی|pvc/g,"pvc").replace(/(فونداسیون|پی ها|پیهای)/g,"پی").replace(/بتن\s*ریزی/g,"بتن").replace(/کف\s*سازی/g,"کفسازی").replace(/شیب\s*بندی/g,"شیببندی").replace(/سنگ\s*کاری|سنگی/g,"سنگ").replace(/قرنیز/g,"قرنیز").replace(/شیرالات|شیرآلات/g,"شیر").replace(/سه\s*سیمه/g,"3 سیمه").replace(/چهار\s*سیمه/g,"4 سیمه").replace(/پنج\s*سیمه/g,"5 سیمه").replace(/ارماتور\s*بندی/g,"میلگرد").replace(/خاک\s*برداری/g,"کندن زمین خاک").replace(/خاک\s*ریزی/g,"خاکریزی").replace(/کف\s*پوش/g,"کفپوش").replace(/قالب\s*بندی/g,"قالببندی").replace(/فن\s*کویل/g,"فنکویل").replace(/الکترو\s*پمپ|سیرکولاتور/g,"پمپ").replace(/مدار\s*بسته/g,"مداربسته").replace(/کابل\s*کشی/g,"کابل").replace(/لوله\s*(کشی|گذاری)/g,"لوله").replace(/دیوار\s*چینی/g,"دیوارچینی").replace(/کاشی\s*کاری/g,"کاشی").replace(/سرامیکی/g,"سرامیک").replace(/گالوانیزه/g,"گالوانیزه").replace(/عایق\s*کاری/g,"عایق").replace(/رنگ\s*امیزی/g,"رنگ").replace(/برق\s*رسانی/g,"برقرسانی").replace(/دیوارچینی/g,"بنایی").replace(/کفپوش|فرش کف/g,"کف").replace(/اشکارساز/g,"دتکتور").replace(/نعل\s*درگاه/g,"نعلدرگاه").replace(/فاضلابی/g,"فاضلاب").replace(/بتنی/g,"بتن").replace(/تابلوی/g,"تابلو").replace(/سیمانی/g,"سیمان").replace(/پلیمری|پلی\s*اتیلن|پلی\s*پروپیلن/g,"پلیمر").replace(/افقی|کف/g,"افقی").replace(/قائم|دیوار(?:ی)?/g,"قائم");
}
const terms=(s:unknown)=>lexical(s).split(/\s+/).map(t=>t.replace(/(های|ها)$/,"")).filter(t=>t.length>1&&!omit.has(t));
const specs=(s:unknown)=>new Set(digits(s).replace(/٫/g,".").match(/\d+(?:\.\d+)?/g)||[]);
const addonKind=(s:unknown)=>/^(اضافه\s*بها|کسر\s*بها)/.test(normal(s));
const comparisonText=(s:unknown)=>normal(s).replace(/پی[.\s]*وی[.\s]*سی/g,"pvc");
const pair=(v:unknown)=>{const m=digits(v).replace(/٫/g,".").match(/(\d+(?:\.\d+)?)\s*[×xX*]\s*(\d+(?:\.\d+)?)/);return m?[Number(m[1]),Number(m[2])].sort((a,b)=>a-b).join("x"):""};
function inputSpecs(description:string){
 let n=specs(description);
 const inches=digits(description).replace(/٫/g,".").replace(/(\d)\s*½/g,"$1.5").replace(/(\d)\s*¼/g,"$1.25").match(/(\d+(?:\.\d+)?)\s*اینچ/);
 if(inches&&/لوله|شیر/.test(normal(description))){const dn:Record<string,string>={"0.5":"15","0.75":"20","1":"25","1.25":"32","1.5":"40","2":"50","2.5":"65","3":"80","4":"100","5":"125","6":"150","8":"200","10":"250","12":"300"};const value=dn[inches[1]];if(value)n=new Set([value]);}
 return n;
}
export function suggest(input:Measurement,rows:PriceRow[],differentUnits=false):Candidate[]{
 const tokens=terms(input.description),tSet=new Set(tokens),nums=inputSpecs(input.description),u=unitKey(input.unit),addon=addonKind(input.description),query=comparisonText(input.description),rule=matchingRule(query),qPair=pair(input.description),cable=/کابل/.test(query)&&!(/سینی/.test(query)),electricConduit=/لوله.*برق|برق.*لوله/.test(query);
 return rows.flatMap(row=>{
   const otherUnit=u!==unitKey(row.unit);if(!u||!unitKey(row.unit)||otherUnit!==differentUnits||!directRate(row))return [];
   const exact=matchesCode(input.code,row.code),text=comparisonText(row.description);
   if(!exact&&addonKind(row.description)!==addon)return [];
   if(exact)return [{row,score:60+(otherUnit?0:40),reason:otherUnit?"واحد متفاوت؛ مقدار معادل لازم است":"شماره ردیف و واحد یکسان"}];
   const rt=terms(row.description),rSet=new Set(rt),rNums=specs(row.description),fit=semanticFit(rule,text,row,query);
   const overlap=[...tSet].filter(t=>rSet.has(t)).length;
   const same=normal(input.description)===normal(row.description)||lexical(input.description)===lexical(row.description);
   if(same)return [{row,score:otherUnit?60:96,reason:otherUnit?"واحد متفاوت؛ مقدار معادل لازم است":"شرح و واحد یکسان"}];
   if(fit===-1||(otherUnit&&fit===null))return [];
   const rPair=pair(row.description);
   let conflict=[...nums].some(n=>!rNums.has(n)),nearSize=false,dimensionBonus=0;
   if(cable&&qPair){if(rPair!==qPair)conflict=true;else{conflict=false;dimensionBonus=18}}
   if(electricConduit&&nums.size===1){const pg=text.match(/pg\s*(\d+(?:\.\d+)?)/i),dia=Number([...nums][0]);if(pg){const distance=Math.abs(Number(pg[1])-dia);if(distance<=Math.max(2,dia*.18)){conflict=false;nearSize=distance>0;dimensionBonus=Math.max(0,15-Math.round(distance*3))}}}
   const incompatible=/(مسی|مس)/.test(query)&&/کابل نوری|آلومینیوم|الومینیوم/.test(text)||/pvc/.test(query)&&!/pvc/.test(text)||/میلگرد/.test(query)&&/بولت|مهار/.test(text);
   if(conflict||incompatible)return [];
   const specialized=/(شیلد|شیلدار|زره|زره دار)/.test(text)&&!/(شیلد|شیلدار|زره)/.test(query);
   const technical=/(کابل|لوله|میلگرد|قالب|فن|پمپ|شیر|چراغ|دوربین|دیوار|سرامیک|عایق|بتن)/.test(query);
   const missing=technical&&[...rNums].some(n=>!nums.has(n))&&!qPair;
   // The semantic match establishes the task category; description coverage ranks variants.
   const coverage=Math.round(100*(.85*overlap/Math.max(tSet.size,1)+.15*overlap/Math.max(rSet.size,1)));
   let base=fit===null?coverage:fit+Math.round(coverage*.40)+dimensionBonus;
   if(nums.size&&[...nums].every(n=>rNums.has(n)))base+=8;

   if(/قطر.*بالاتر|قطر.*بزرگتر/.test(query)&&/قطر تا (?:[1-9]|10) میلی/.test(text))base-=9;
   if(/قطر.*پایین/.test(query)&&/قطر تا (?:[1-9]|10) میلی/.test(text))base+=5;
   if(fit===null&&(!overlap||base<32))return [];
   if(base<32)return [];
   return [{row,score:otherUnit?Math.min(60,base):Math.max(32,Math.min(94,base)-(specialized?12:0)),reason:otherUnit?"واحد متفاوت؛ مقدار معادل لازم است":nearSize?"اندازه نزدیک در سری PG؛ اندازه واقعی باید کنترل شود":specialized?"ابعاد نزدیک؛ نوع شیلد یا زره باید کنترل شود":missing?"تطبیق نوع کار؛ مشخصات فنی باید کنترل شود":fit!==null?"تطبیق نوع کار، شرح و واحد":"شباهت شرح و واحد"}];
 }).sort((a,b)=>b.score-a.score||a.row.code.localeCompare(b.row.code)||a.row.discipline.localeCompare(b.row.discipline)).slice(0,8);
}
// Only a unique, strong match becomes the default; ambiguous/incomplete descriptions stay for manual review.
export function defaultCandidate(candidates:Candidate[]){const [first,second]=candidates;if(!first)return undefined;if(first.confidence)return first.confidence==="high"?first.row:undefined;if(first.score===100&&second?.score!==100)return first.row;if(first.reason==="شرح و واحد یکسان"&&second?.reason!=="شرح و واحد یکسان")return first.row;return first.score>=70&&(!second||first.score-second.score>=12)?first.row:undefined}
// Choose the leading plausible proposal as an unapproved draft; do not auto-select contradictory or very weak matches.
export function draftCandidate(candidates:Candidate[]){if(candidates[0]?.reason.includes("واحد متفاوت")||candidates[0]?.confidence==="review")return undefined;const strong=defaultCandidate(candidates);if(strong)return strong;const first=candidates[0];return first&&(first.score>=32||(candidates.length===1&&first.row.code==="990000"))&&!/مشخصات عددی متفاوت|نوع خاص تجهیز/.test(first.reason)?first.row:undefined}
// Fixed-point multiplication and rounding to the last rial; no binary floating point in totals.
function fraction(s:unknown){const t=numberText(s);if(!/^-?\d{1,22}(?:\.\d{1,9})?$/.test(t))return null;const neg=t.startsWith("-"),[a,b=""]=t.replace("-","").split(".");return {n:BigInt(a+b)*(neg?-1n:1n),d:10n**BigInt(b.length)}}
export function amount(quantity:unknown,rate:unknown):bigint|null{const q=fraction(quantity),p=fraction(rate);if(!q||!p||q.n<=0n)return null;const n=q.n*p.n,d=q.d*p.d,abs=n<0n?-n:n;return ((abs+d/2n)/d)*(n<0n?-1n:1n)}
export const sourceRef=(r:PriceRow)=>r.priceSource==="starred"?"ردیف ستاره‌دار؛ آنالیز/مبنای اختصاصی: "+(r.priceBasis||"ثبت کاربر"):r.priceSource==="manual"?"نرخ دستی؛ "+(r.priceBasis||"ثبت کاربر"):r.page?"PDF، صفحه "+r.page:r.sheetRow?"اکسل، سطر "+r.sheetRow:"—";
export const money=(n:unknown)=>{if(n==null||n==="")return "فاقد نرخ پایه";const t=numberText(n);if(!/^-?\d+(\.\d+)?$/.test(t))return t;const [a,b]=t.split(".");return BigInt(a).toLocaleString("fa-IR")+(b?"٫"+b.replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[+d]):"")};
export function localPriceDocument(book:PriceBook,kind:"pdf"|"xlsx"):string|null{
 const code=book.code;
 if(!/^\d{2,3}$/.test(code))return null;
 const file=kind==="pdf"?book.pdfFile:book.xlsxFile;
 if(!file)return null;
 const expected=kind==="xlsx"?code+".xlsx":book.pdfKind==="official"?code+".pdf":book.pdfKind==="catalog"?code+"-catalog.pdf":"";
 if(file!==expected)return null;
 return import.meta.env.BASE_URL+"price-books/1404/documents/"+file;
}
export async function getBooks():Promise<PriceBook[]>{const r=await fetch(import.meta.env.BASE_URL+"price-books/1404/index.json");if(!r.ok)throw Error("دریافت فهرست رشته‌ها ناموفق بود.");const data=await r.json();if(!Array.isArray(data))throw Error("ساختار فهرست رشته‌ها معتبر نیست.");return data}
export async function getBook(book:PriceBook):Promise<PriceRow[]>{if(book.status!=="available"||!book.file)throw Error("داده این رشته هنوز دریافت نشده است.");const r=await fetch(import.meta.env.BASE_URL+"price-books/1404/"+book.file);if(!r.ok)throw Error("دریافت ردیف‌های رشته ناموفق بود.");const raw=await r.text();const decoded=strFromU8(gunzipSync(Uint8Array.from(atob(raw.trim()),c=>c.charCodeAt(0))));const rows=JSON.parse(decoded);if(!Array.isArray(rows)||rows.length!==book.count)throw Error("تعداد ردیف‌ها با نسخه بانک مطابقت ندارد.");return rows.map(([code,description,unit,price,page,sheetRow]:[string,string,string,string|null,number|null,number|null])=>({code,description,unit,price,page,sheetRow,discipline:book.code}))}
export const newMeasurement=():Measurement=>({id:crypto.randomUUID(),code:"",description:"",unit:"",quantity:"",rate:""});
export function parseDelimited(text:string):string[][]{
 const clean=text.replace(/^\uFEFF/,""),sep=clean.includes("\t")?"\t":clean.split(/\r?\n/)[0].includes(";")?";":",";
 const result:string[][]=[];let row:string[]=[],v="",quoted=false;
 for(let i=0;i<clean.length;i++){const c=clean[i];if(c==='"'){if(quoted&&clean[i+1]==='"'){v+='"';i++}else quoted=!quoted}else if(c===sep&&!quoted){row.push(v);v=""}else if((c==="\n"||c==="\r")&&!quoted){if(c==="\r"&&clean[i+1]==="\n")i++;row.push(v);result.push(row);row=[];v=""}else v+=c}
 if(quoted)throw Error("علامت نقل‌قول فایل CSV بسته نشده است.");row.push(v);result.push(row);return result;
}
export function measurementRows(grid:string[][]):Measurement[]{
 const headers={description:["شرح","شرح کار","شرح عملیات","شرح ردیف","شرح آیتم","description","item description"],unit:["واحد","واحد اندازه گیری","واحد سنجش","unit"],quantity:["مقدار","مقدار کل","مقدار متره","مقدار کار","تعداد","حجم","quantity","qty"],rate:["بهای واحد","قیمت واحد","نرخ واحد","unit price","rate"],code:["شماره ردیف","ردیف فهرست پیشنهادی","کد ردیف","ردیف فهرست بها","کد","item code","code","شماره آیتم"]};
 let header=-1;let cols:Record<string,number>={};
 for(let i=0;i<Math.min(grid.length,35);i++){const vals=Array.from(grid[i],normal);const c=Object.fromEntries(Object.entries(headers).map(([k,v])=>[k,vals.findIndex(x=>v.some(y=>normal(y)===x))]));if(c.description>=0&&c.unit>=0&&c.quantity>=0){header=i;cols=c;break}}
 if(header<0)throw Error("ستون‌های شرح، واحد و مقدار پیدا نشدند؛ از عنوان‌های «شرح»، «واحد» و «مقدار» استفاده کنید.");
 const body=grid.slice(header+1);
 const cell=(r:string[],i:number)=>String(r[i]??"").trim();
 // Formatting/export tools often append an all-zero placeholder row. Never discard real zero-quantity measurements.
 const empty=(v:string)=>!v||/^0+(?:\.0+)?$/.test(numberText(v));
 const actual=body.filter(r=>![cols.description,cols.unit,cols.quantity,cols.code,cols.rate].every(i=>empty(cell(r,i))));
 // Ignore footer text only when the code column is the sole populated field.
 // Keep numeric and mixed item codes as well as all zero-quantity work rows.
 while(actual.length>1){
  const tail=actual[actual.length-1];
  if(!cell(tail,cols.code)||/\d/.test(digits(cell(tail,cols.code)))||[cols.description,cols.unit,cols.quantity,cols.rate].some(i=>cell(tail,i)))break;
  actual.pop();
 }
 const codes=actual.map(r=>numberText(cell(r,cols.code)));
 const serial=codes.length>1&&codes.every((v,i)=>/^\d+$/.test(v)&&Number(v)===i+Number(codes[0])&&v.length<5);
 const rows=actual.map(r=>({...newMeasurement(),code:serial?"":cell(r,cols.code),description:cell(r,cols.description),unit:cell(r,cols.unit),quantity:numberText(cell(r,cols.quantity)),rate:numberText(cell(r,cols.rate))})).filter(r=>r.description||r.code||r.unit||r.quantity);
 if(!rows.length)throw Error("ردیف متره‌ای پیدا نشد.");if(rows.length>1000)throw Error("حداکثر ۱۰۰۰ ردیف در هر برآورد قابل بررسی است.");return rows;
}
// Excel numeric cells have at most 15 significant decimal digits. Normalize
// binary-double XML tails (e.g. 641.4400000000001) and exponent notation on
// numeric cells only; textual values retain their exact precision.
export function excelNumericText(v:string){
 if(!/^[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(v))return v;
 const n=Number(v);if(!Number.isFinite(n)||n===0)return n===0?"0":v;
 const [m,exp="0"]=Math.abs(n).toPrecision(15).split("e"),[a,b=""]=m.split("."),digits=a+b,at=a.length+Number(exp);
 if(at>308||at< -308)return v;
 const result=(at<=0?"0."+"0".repeat(-at)+digits:at>=digits.length?digits+"0".repeat(at-digits.length):digits.slice(0,at)+"."+digits.slice(at)).replace(/(\.\d*?)0+$/,"$1").replace(/\.$/,"");
 return (n<0?"-":"")+result;
}
function parseXml(data:Uint8Array){const x=new DOMParser().parseFromString(strFromU8(data),"application/xml");if(x.querySelector("parsererror"))throw Error("فایل اکسل معتبر نیست.");return x}
export async function readMeasurement(file:File){if(file.size>12*1024*1024)throw Error("حجم فایل باید کمتر از ۱۲ مگابایت باشد.");if(/\.(csv|tsv|txt)$/i.test(file.name))return measurementRows(parseDelimited(await file.text()));if(!/\.xlsx$/i.test(file.name))throw Error("فرمت مجاز XLSX، CSV و TSV است.");
 const zip=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:f=>f.originalSize<=25*1024*1024&&(/^xl\/worksheets\/sheet\d+\.xml$/.test(f.name)||f.name==="xl/sharedStrings.xml")});
 const shared=zip["xl/sharedStrings.xml"]?Array.from(parseXml(zip["xl/sharedStrings.xml"]).getElementsByTagNameNS("*","si"),n=>Array.from(n.getElementsByTagNameNS("*","t"),t=>t.textContent||"").join("")):[];
 let err:unknown;for(const name of Object.keys(zip).filter(k=>/^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}))){try{
 const grid=Array.from(parseXml(zip[name]).getElementsByTagNameNS("*","row"),r=>{const row:string[]=[];for(const c of Array.from(r.getElementsByTagNameNS("*","c"))){const ref=c.getAttribute("r")||"",chars=ref.match(/^[A-Z]+/)?.[0]||"A";const col=[...chars].reduce((a,v)=>a*26+v.charCodeAt(0)-64,0)-1;if(col>199)continue;const t=c.getAttribute("t"),v=c.getElementsByTagNameNS("*","v")[0]?.textContent||"";row[col]=t==="s"?shared[Number(v)]||"":t==="inlineStr"?Array.from(c.getElementsByTagNameNS("*","t"),x=>x.textContent||"").join(""):t==="n"||t===null?excelNumericText(v):v}return row});return measurementRows(grid)
 }catch(e){err=e}}
 throw err||Error("کاربرگ دارای متره پیدا نشد.");
}
