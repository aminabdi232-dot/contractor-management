import type { Sheet, ContractEntry, BillEntry, ParseResult } from "./types";
import { billDate, billIndex, billText, calculateBills, digits } from "./billMath";

type Row = Sheet["rows"][number];
const cell = (r:Row|undefined,c:string|undefined) => (c && r?.[c]!=null ? String(r[c]).trim() : "");
const key = (v:string) => billText(v).replace(/[\u200e\u202a-\u202eـ]/g,"");
const empty = (s:string) => !s || /^[-–—]+$/.test(s);
const source = (s:Sheet,n:number) => s.name+"، ردیف "+n.toLocaleString("fa-IR");
const hasFormula = (s:Sheet,addr:string) => Object.prototype.hasOwnProperty.call(s.formulas,addr);
function numbers(s:Sheet) {
  return Object.keys(s.rows).map(Number).filter(n=>Number.isSafeInteger(n)&&n>0).sort((a,b)=>a-b);
}
function locate(r:Row, pattern:RegExp) {
  return Object.keys(r).find(c=>pattern.test(key(cell(r,c))));
}
function valueOf(text:string):number|null {
  if(empty(text))return null;
  const normalized=digits(text).replace(/[،٬]/g,",").replace(/٫/g,".").replace(/−/g,"-");
  if(!/^[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(normalized))return null;
  const n=Number(normalized.replace(/,/g,""));
  return Number.isFinite(n)&&Math.abs(n)<=Number.MAX_SAFE_INTEGER?n:null;
}
function date(text:string,warnings:string[],name:string) {
  if(empty(text))return "";
  const d=billDate(text);
  if(d&&/^1[2345]\d\d\//.test(d))return d;
  warnings.push("تاریخ "+name+" را با فایل اصلی تطبیق دهید.");
  return text;
}
function summarize(issues:string[][]):string[] {
  const count=new Map<string,number>();
  for (const list of issues)for(const issue of new Set(list))count.set(issue,(count.get(issue)||0)+1);
  return Array.from(count,([message,n])=>n.toLocaleString("fa-IR")+" مورد — "+message);
}
const contractLabels={
  internalNo:/^شمارهثبتداخلی$/, originalNo:/^شماره(اصلی)?قرارداد$/, subject:/^موضوع(قرارداد)?$/,
  start:/^تاریخ(شروع)?$/,end:/^تاریخپایان$/,duration:/^مدتقرارداد$/,employer:/^کارفرما$/,
  contractor:/^پیمانکار$/,amount:/^مبلغ/,timeAmendment:/^شمارهالحاقیهزمانی$/,tenderNo:/^شمارهمناقصه$/,
  advance:/^پیشپرداخت$/,retention:/^حسنانجامکار$/,priceList:/^نوعفهرست$/,adjustmentBase:/^مبنایتعدیل$/,
  coefficients:/^ضرائ?ب$|^ضرایب$/,deductions:/^خلاصهکسورات$/,contractType:/^نوعقرارداد$/,notes:/^توضیحات$/
};
type ContractField=keyof typeof contractLabels;
type ContractColumns=Partial<Record<ContractField,string>>;
function contractColumns(r:Row):ContractColumns {
  const cols:ContractColumns={};
  for(const name of Object.keys(contractLabels) as ContractField[]){
    const c=locate(r,contractLabels[name]);
    if(c)cols[name]=c;
  }
  return cols;
}
function currency(label:string):ContractEntry["currency"] {
  const s=key(label);
  if(/ریال|irr/.test(s))return "IRR";
  if(/دلار|usd/.test(s))return "USD";
  if(/تومان|irt/.test(s))return "IRT";
  if(/یورو|eur/.test(s))return "EUR";
  throw new Error("واحد پول در سرستون مبلغ قرارداد مشخص نیست. واحد پول را پیش از ورود فایل تعیین کنید.");
}
function retention(s:string):string {
  const n=valueOf(s);
  if(n!==null&&n>=0&&n<=1)return String(Number((100*n).toFixed(8)))+"%";
  return s;
}
function advanceRate(formula:string,base:string):number|null {
  // Read only a literal multiplier. Never evaluate formulas from the workbook.
  const factors=formula.replace(/[\s=$]/g,"").toUpperCase().split("*");
  if(factors.length!==2||!factors.includes(base))return null;
  const raw=factors[factors[0]===base?1:0];
  const n=valueOf(raw.replace(/%$/,""));
  if(n===null)return null;
  const rate=raw.endsWith("%")?n/100:n;
  return rate>=0&&rate<=1 ? rate : null;
}

export function parseContracts(sheets:Sheet[]):ParseResult<ContractEntry> {
  const result:ContractEntry[]=[];
  const codes=new Map<string,string>(),seen=new Set<string>();
  for(const sheet of sheets.filter(s=>key(s.name)==="source")){
    for(const row of Object.values(sheet.rows)){
      const code=cell(row,"B");
      if(code&&cell(row,"C")){
        codes.set(key(code),code);
        codes.set(key(cell(row,"C")),code);
      }
    }
  }
  for(const sheet of sheets){
    const indices=numbers(sheet);
    // Data sections repeat the header. A later header may use another currency
    // and may omit captions for columns whose original positions are retained.
    const headers=indices.filter(n=>locate(sheet.rows[n],contractLabels.internalNo)&&locate(sheet.rows[n],contractLabels.subject));
    if(!headers.length)continue;
    let parent:ContractEntry|undefined;
    let cols:ContractColumns={};
    for(let section=0;section<headers.length;section++){
      const header=sheet.rows[headers[section]];
      const local=contractColumns(header);
      if(!local.amount||!local.contractor||!local.employer)throw new Error(source(sheet,headers[section])+" — ستون مبلغ یا طرفین قرارداد پیدا نشد.");
      const unit=currency(cell(header,local.amount));
      const prev=cols;
      cols={...local};
      for(const field of Object.keys(prev) as ContractField[]){
        const c=prev[field];
        if(!cols[field]&&c&&!cell(header,c)&&!Object.values(cols).includes(c))cols[field]=c;
      }
      for(const n of indices){
        if(n<=headers[section]||n>=(headers[section+1]??Infinity))continue;
        const row=sheet.rows[n],get=(field:ContractField)=>cell(row,cols[field]);
        const internalNo=get("internalNo"),subject=get("subject"),originalNo=get("originalNo");
        const raw=get("amount"), warnings:string[]=[];
        // Numbered template lines only contain the serial number in column A.
        if(!internalNo&&!subject&&!originalNo&&empty(raw)&&!get("contractor"))continue;
        if(empty(internalNo))throw new Error(source(sheet,n)+" — شماره ثبت داخلی قرارداد را وارد کنید.");
        if(section>0&&!parent)throw new Error(source(sheet,n)+" — قرارداد مادر این ردیف در همان برگه یافت نشد.");
        if(section===0&&parent)throw new Error(source(sheet,n)+" — بیش از یک قرارداد مادر در یک بخش قرار دارد.");
        const reserved=!!parent&&!!internalNo&&!subject&&!originalNo&&!get("contractor")&&empty(raw);
        if(reserved)warnings.push("شماره رزرو شده است و در جمع مبلغ قراردادها منظور نمی‌شود.");
        else if(!subject)warnings.push("موضوع قرارداد خالی است.");
        const amount=valueOf(raw),advance=valueOf(get("advance"));
        if(amount===null&&!empty(raw))warnings.push("مبلغ به‌صورت متن حفظ شد و در جمع عددی وارد نشد.");
        if(amount===null&&empty(raw)&&!reserved)warnings.push("مبلغ قرارداد وارد نشده است.");
        if(advance===null&&!empty(get("advance")))throw new Error(source(sheet,n)+" — مبلغ پیش‌پرداخت عدد معتبر نیست.");
        let rate:number|null=null;
        if(cols.advance&&hasFormula(sheet,cols.advance+n)){
          rate=advanceRate(sheet.formulas[cols.advance+n],local.amount+n);
          if(rate===null)warnings.push("فرمول پیش‌پرداخت را با مبلغ فایل تطبیق دهید.");
          else if(amount!==null&&advance!==null&&Math.abs(amount*rate-advance)>0.5)warnings.push("پیش‌پرداخت با درصد درج‌شده هم‌خوان نیست.");
          if(advance===null)warnings.push("نتیجه فرمول پیش‌پرداخت در فایل ذخیره نشده است.");
        }
        const start=date(get("start"),warnings,"شروع"),end=date(get("end"),warnings,"پایان");
        if(billDate(start)&&billDate(end)&&start>end)warnings.push("تاریخ پایان پیش از شروع قرارداد است.");
        const rawType=get("contractType"),contractType=codes.get(key(rawType))||rawType;
        if(codes.size&&rawType&&!codes.has(key(rawType)))warnings.push("نوع قرارداد در فهرست کدهای فایل یافت نشد.");
        const id="contract:"+key(internalNo);
        if(id.length>256)throw new Error(source(sheet,n)+" — شماره ثبت داخلی بیش از حد طولانی است.");
        if(seen.has(id))throw new Error(source(sheet,n)+" — شماره ثبت داخلی تکراری است. شماره‌ها را پیش از ورود فایل بررسی کنید.");
        seen.add(id);
        const notes=get("notes");
        if(/ابلاغنشده?|خارجشد|لغوشد/.test(key(notes)))warnings.push("توضیحات قرارداد درباره ابلاغ یا خروج از کار را بررسی کنید.");
        const entry:ContractEntry={
          id,parentId:parent?.id??null,project:parent?.project||subject||sheet.name,
          internalNo,originalNo,subject,start,end,duration:get("duration"),employer:get("employer"),contractor:get("contractor"),
          currency:unit,amount,amountText:amount===null?raw:"",advance,advanceRate:rate,retention:retention(get("retention")),
          timeAmendment:get("timeAmendment"),tenderNo:get("tenderNo"),priceList:get("priceList"),adjustmentBase:get("adjustmentBase"),
          coefficients:get("coefficients"),deductions:get("deductions"),contractType,notes,reserved,source:source(sheet,n),warnings
        };
        if(!parent)parent=entry;
        result.push(entry);
      }
    }
  }
  if(!result.length)throw new Error("قراردادی در این فایل پیدا نشد. فایل اندیکاتور قراردادها با ستون‌های «شماره ثبت داخلی» و «موضوع» را انتخاب کنید.");
  return {rows:result,warnings:summarize(result.map(x=>x.warnings||[]))};
}

function blockName(sheet:Sheet,header:number):string {
  // A single tab may contain several projects. Read the heading of the
  // current table, never infer a block from its order in the workbook.
  for(let i=header-1;i>=Math.max(1,header-4);i--){
    const caption=digits(cell(sheet.rows[i],"B")).replace(/[\u200c\u200e\u200f]/g," ");
    const m=caption.match(/بلوک\s*[:：]?\s*([A-Za-z]+[- ]?\d+|\d+|[A-Za-z]+|[\u0621-\u06CC]+)/);
    if(m)return m[1].replace(/\s/g,"").toUpperCase();
  }
  throw new Error(source(sheet,header)+" — نام بلوک را در عنوان بالای جدول مشخص کنید.");
}
export function parseBills(sheets:Sheet[]):ParseResult<BillEntry> {
  const result:BillEntry[]=[],seen=new Set<string>();
  for(const sheet of sheets){
    const indices=numbers(sheet);
    const headers=indices.filter(n=>key(cell(sheet.rows[n],"B"))==="ردیف"&&
      /^شماره(صورتوضعیت|تعدیل)/.test(key(cell(sheet.rows[n],"C"))));
    for(let i=0;i<headers.length;i++){
      const h=headers[i],r=sheet.rows[h],block=blockName(sheet,h);
      const kind=key(cell(r,"C")).includes("تعدیل")?"adjustment":"work";
      if(!key(cell(r,"G")).includes("مبلغتجمعی")||!key(cell(r,"H")).includes("مبلغدوره")||
        !key(cell(r,"F")).includes("ارسال")||!key(cell(sheet.rows[h+1],"K")).includes("خالصپرداختی")){
        throw new Error(source(sheet,h)+" — ترتیب ستون‌های تاریخ ارسال، مبلغ تجمعی، دوره یا مبلغ خالص پرداختی با الگو سازگار نیست.");
      }
      if(currency(cell(r,"G"))!=="IRR"||currency(cell(r,"H"))!=="IRR"||currency(cell(sheet.rows[h+1],"K"))!=="IRR"){
        throw new Error("واحد پول جدول صورت‌وضعیت باید ریال باشد.");
      }
      const stop=headers[i+1]??Infinity;
      for(const n of indices){
        if(n<h+2||n>=stop)continue;
        const row=sheet.rows[n],seq=digits(cell(row,"B"));
        if(!/^\d+$/.test(seq)){
          if(/^صورتوضعیت|^تعدیل/.test(key(cell(row,"C"))))throw new Error(source(sheet,n)+" — شماره ردیف عدد معتبر نیست.");
          continue;
        }
        const no=Number(seq);
        if(!Number.isSafeInteger(no)||no<=0||no>=1e9)throw new Error(source(sheet,n)+" — شماره صورت‌وضعیت معتبر نیست.");
        const below=sheet.rows[n+1];
        // Merged identification cells only appear on the upper row. Never
        // consume the following numbered claim as the approval of this claim.
        const paired=n+1<stop&&!!below&&!cell(below,"B")&&!cell(below,"C");
        const lower=paired?below:undefined;
        const top=(c:string)=>cell(row,c),bottom=(c:string)=>cell(lower,c);
        if(!["D","E","F","G","J","K","O"].some(c=>!empty(top(c)))&&!bottom("F")&&!bottom("G"))continue;
        const warnings:string[]=[];
        function numeric(c:string,second=false):number|null{
          if(second&&!lower)return null;
          const address=c+(second?n+1:n);
          const raw=second?bottom(c):top(c);
          if(empty(raw)){
            if(hasFormula(sheet,address))warnings.push("نتیجه یک فرمول در فایل ذخیره نشده است.");
            return null;
          }
          const value=valueOf(raw);
          if(value===null)throw new Error("مبلغ خانه "+address+" در برگه «"+sheet.name+"» عدد معتبر نیست.");
          return value;
        }
        const formulaApproval=paired&&hasFormula(sheet,"G"+(n+1));
        const start=kind==="work"?date(top("D"),warnings,"شروع دوره"):"";
        const end=kind==="work"?date(top("E"),warnings,"پایان دوره"):"";
        const sent=date(top("F"),warnings,"ارسال"),notified=date(bottom("F"),warnings,"ابلاغ");
        const paymentDate=date(top("J"),warnings,"پرداخت"),claimed=numeric("G"),approved=numeric("G",true);
        if(hasFormula(sheet,"I"+n))warnings.push("وضعیت از فرمول فایل آمده و نیازمند بررسی است.");
        const id="bill:"+billIndex({block,kind,no});
        if(seen.has(id))throw new Error(source(sheet,n)+" — شماره در همین بلوک و نوع صورت‌وضعیت تکراری است.");
        seen.add(id);
        const cached:NonNullable<BillEntry["cached"]>={};
        const keep=(name:keyof typeof cached,value:number|null)=>{if(value!==null)cached[name]=value;};
        keep("claimedPeriod",numeric("H"));keep("approvedPeriod",numeric("H",true));keep("paidTotal",numeric("N"));
        if(kind==="work"){
          keep("withoutTotal",numeric("P"));keep("withoutPeriod",numeric("Q"));
        }
        result.push({id,block,kind,no,start,end,sent,notified,claimed,approved,formulaApproval,
          related:kind==="adjustment"?top("D"):"",status:top("I"),paymentDate,paid:numeric("K"),
          materials:kind==="work"?numeric("O"):null,source:source(sheet,n),warnings,cached});
      }
    }
  }
  if(!result.length)throw new Error("صورت‌وضعیتی در این فایل پیدا نشد. فایل اندیکاتور صورت‌وضعیت را با جدول‌های کارکرد یا تعدیل انتخاب کنید.");
  const calculations=calculateBills(result);
  return {rows:result,warnings:summarize(calculations.map(x=>x.issues))};
}
