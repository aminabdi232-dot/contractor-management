import type { BillEntry } from "./types";

export type BillKind = BillEntry["kind"];
export const digits = (s:string) => s.replace(/[۰-۹]/g,c=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(c))).replace(/[٠-٩]/g,c=>String("٠١٢٣٤٥٦٧٨٩".indexOf(c)));
export const billText = (s:string) => digits(s).replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/أ|إ/g,"ا").replace(/[\s\u200c\u200f]+/g,"").toLowerCase();
export const billIndex = (r:Pick<BillEntry,"block"|"kind"|"no">) => JSON.stringify([billText(r.block),r.kind,r.no]);
export function billDate(s:string) {
  const match=digits(s.trim()).match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/);
  if (!match) return "";
  const [y,m,d]=match.slice(1).map(Number);
  if (!y || !m || !d || m>12 || d>(m<=6?31:30)) return "";
  if (m===12 && d===30) {
    // The Persian calendar has either 29 or 30 days in Esfand.
    const fmt=new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn",{year:"numeric",month:"numeric",day:"numeric",timeZone:"UTC"});
    if (![18,19,20,21,22].some(i=>fmt.format(Date.UTC(y+622,2,i)).split(" ")[0]==="12/30/"+y)) return "";
  }
  return [String(y).padStart(4,"0"),String(m).padStart(2,"0"),String(d).padStart(2,"0")].join("/");
}

// Do not display rounded rial amounts when aggregating individually valid entries.
export function safeAmount(n:number){
  return Number.isFinite(n)&&Math.abs(n)<=Number.MAX_SAFE_INTEGER?n:null;
}
const difference=(a:number|null,b:number|null) => a==null||b==null?null:safeAmount(a-b);
export function isConfirmed(row:BillEntry) {
  const status=billText(row.status);
  return row.approved!=null && !row.formulaApproval && !row.warnings?.some(s=>s.startsWith("وضعیت از فرمول")) && !!billDate(row.notified) &&
    /^(تایید|تصویب)/.test(status) && !/(نشد|نکرد|نگرفت|نرسید|نیست|ردشد|درانتظار|لغو|نامعتبر|باطل|مردود|نشود)/.test(status);
}
export type BillResult = {
  row:BillEntry; issues:string[]; claimedPeriod:number|null; approvedPeriod:number|null;
  confirmed:boolean; periodConfirmed:boolean; paidTotal:number|null; withoutTotal:number|null; withoutPeriod:number|null;
};

// Work and adjustments have independent running totals. Filter only after computing the complete series.
export function calculateBills(input:BillEntry[]):BillResult[] {
  const series=new Map<string,BillEntry[]>();
  const counts=new Map<string,number>();
  for (const row of input) {
    const key=JSON.stringify([billText(row.block),row.kind]);
    if (!series.has(key)) series.set(key,[]);
    series.get(key)!.push(row);
    counts.set(billIndex(row),(counts.get(billIndex(row))||0)+1);
  }
  const output:BillResult[]=[];
  for (const group of series.values()) {
    let previous:BillResult|undefined;
    let paidTotal:number|null=null,overflow=false;
    for (const row of group.sort((a,b)=>a.no-b.no)) {
      const issues=[...(row.warnings||[])];
      const unique=counts.get(billIndex(row))===1;
      const first=unique && row.no===1;
      const prev:BillResult|undefined=unique && previous && previous.row.no+1===row.no &&
        counts.get(billIndex(previous.row))===1 ? previous : undefined;
      if (!unique) issues.push("شماره تکراری در این بلوک و نوع");
      else if (!first && !prev) issues.push("ردیف پیشین برای محاسبه دوره مشخص نیست");
      const claimedPeriod=difference(row.claimed,first?0:prev?.row.claimed??null);
      const approvedPeriod=difference(row.approved,first?0:prev?.row.approved??null);
      const withoutTotal=row.kind==="work"?difference(row.approved,row.materials):null;
      const withoutPeriod=difference(withoutTotal,first?0:prev?.withoutTotal??null);
      if (row.paid!=null&&!overflow) {
        paidTotal=safeAmount((paidTotal??0)+row.paid);
        overflow=paidTotal===null;
      }
      if(overflow)issues.push("جمع پرداخت‌ها از محدودهٔ محاسبهٔ دقیق خارج است.");
      const confirmed=isConfirmed(row);
      const periodConfirmed=confirmed && (first || !!prev?.confirmed);
      if (row.claimed==null) issues.push("مبلغ ادعایی وارد نشده است.");
      if (row.approved==null) issues.push("مبلغ تأییدی وارد نشده است.");
      if (row.formulaApproval) issues.push(!row.notified ? "مبلغ تأییدی فرمولی است و تاریخ ابلاغ ندارد." : "مبلغ تأییدی از فرمول فایل آمده و نیازمند بررسی است.");
      else if (row.approved!=null && !billDate(row.notified)) issues.push("تاریخ ابلاغ معتبر ثبت نشده است.");
      if (billDate(row.sent) && billDate(row.notified) && billDate(row.notified)<billDate(row.sent))
        issues.push("تاریخ ابلاغ پیش از تاریخ ارسال است.");
      if (row.approved!=null && row.claimed!=null && row.approved>row.claimed)
        issues.push("مبلغ تجمعی تأییدی از ادعایی بیشتر است.");
      if (row.kind==="work" && prev && billDate(row.start) && billDate(row.start)<=billDate(prev.row.end))
        issues.push("دوره با صورت‌وضعیت قبل هم‌پوشانی دارد");
      if (row.kind==="work" && billDate(row.end) && billDate(row.start)>billDate(row.end))
        issues.push("پایان دوره پیش از شروع آن است");
      if (row.paid!=null && row.paid!==0 && !billDate(row.paymentDate)) issues.push("تاریخ پرداخت ثبت نشده است");
      const calculated={claimedPeriod,approvedPeriod,paidTotal,withoutTotal,withoutPeriod};
      const titles={claimedPeriod:"ادعایی دوره",approvedPeriod:"تأییدی دوره",paidTotal:"پرداخت تجمعی",withoutTotal:"تجمعی بدون پای‌کار",withoutPeriod:"دوره بدون پای‌کار"};
      for (const k of Object.keys(calculated) as (keyof typeof calculated)[]) {
        const original=row.cached?.[k];
        if (original!=null && original!==calculated[k]) issues.push("تفاوت با فایل اولیه در "+titles[k]);
      }
      previous={row,...calculated,issues:[...new Set(issues)],confirmed,periodConfirmed};
      output.push(previous);
    }
  }
  return output;
}
