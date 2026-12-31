import type {TenderConfiguration} from "./tenderSettings";
// Company-specific transaction guide, integrated into the tender record.
// No national statutory thresholds are assumed: an authorized user must verify
// the applicable internal regulation and approved limits for each governed case.
export type Regime="regulated"|"free"|"legacy";
export type Thresholds={basis:string;small:string;medium:string;major:string};
export type PolicyMethod="invoice"|"contract"|"quotes"|"few-quotes"|"public"|"limited"|"waiver"|"exempt";
export type PolicyTask={id:string;label:string;fileHint?:string;responsible?:string};
export type PolicyStep={id:string;title:string;description:string;tasks:PolicyTask[]};
export type TenderPolicy={
 version:1;mode:"regulated"|"free";thresholds:Thresholds;confirmed:boolean;method:PolicyMethod|"";configuration?:TenderConfiguration;
 evaluation:"one"|"two";work_type:string;exception_reason:string;justification:string;contract_needed:boolean;
 requesting_unit:string;request_reference:string;estimate_reference:string;budget_reference:string;request_approval:string;
 notice_date:string;exclusion_reason:string;evidence:Record<string,{reference:string;completed_at:string;completed_by:string}>;
};
export const methodLabels:Record<PolicyMethod,string>={
 invoice:"خرید با فاکتور",contract:"خرید یا خدمت با قرارداد",quotes:"سه استعلام کتبی یا بیشتر","few-quotes":"کمتر از سه استعلام",public:"مناقصه عمومی",limited:"مناقصه محدود",waiver:"ترک تشریفات",exempt:"عدم الزام به مناقصه"
};
export const transactionLabels:Record<string,string>={small:"کوچک",medium:"متوسط",major:"عمده",large:"کلان"};
export const workTypes:Record<string,string>={"construction-domestic":"پیمانکاری داخلی","goods-domestic":"خرید داخلی","construction-international":"پیمانکاری بین‌المللی","goods-international":"خرید بین‌المللی"};
export const exceptionReasons:Record<string,string>={exclusive:"انحصار با مستندات لازم",government:"طرف معامله دستگاه یا شرکت دولتی",regulated:"کالا یا خدمت دارای نرخ قانونی",repair:"تعمیرات و تجهیزات مرتبط با تداوم تولید",consulting:"خدمات مشاوره/کارشناسی در حدود شرایط مصوب",other:"سایر موارد خاص آیین‌نامه"};
export const blankThresholds:Thresholds={basis:"",small:"",medium:"",major:""};
export const formerThresholds:Thresholds={basis:"جدول سال ۱۴۰۴ - راهنمای قبلی (نیازمند تأیید)",small:"2100000000",medium:"21000000000",major:"58000000000"};
export const blankPolicy=(mode:"regulated"|"free"):TenderPolicy=>({version:1,mode,thresholds:{...blankThresholds},confirmed:false,method:"",evaluation:"one",work_type:"",exception_reason:"",justification:"",contract_needed:false,requesting_unit:"",request_reference:"",estimate_reference:"",budget_reference:"",request_approval:"",notice_date:"",exclusion_reason:"",evidence:{}});
export const policyFor=(row:any):TenderPolicy|null=>{
 const p=row?.workflow_data?.transaction_policy;
 if(p?.version===1&&(p.mode==="regulated"||p.mode==="free"))return {...blankPolicy(p.mode),...p,thresholds:{...blankThresholds,...p.thresholds},evidence:p.evidence||{}};
 return null;
};
export const regimeFor=(row:any):Regime=>policyFor(row)?.mode||"legacy";
export const regimeLabel=(regime:Regime)=>regime==="regulated"?"مطابق آیین‌نامه معاملات":regime==="free"?"خارج از مسیر آیین‌نامه داخلی":"سوابق قبلی / تعیین نشده";
export function digits(s:unknown){return String(s??"").replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[٬,،\s]/g,"")}
function positiveInteger(s:unknown){const n=digits(s);return /^\d+$/.test(n)&&Number.isSafeInteger(Number(n))&&Number(n)>0?Number(n):0;}
export function validThresholds(t:Thresholds){
 const a=positiveInteger(t.small),b=positiveInteger(t.medium),c=positiveInteger(t.major);
 return !!t.basis.trim()&&a>0&&b>a&&c>b;
}
export function classify(amount:unknown,t:Thresholds){
 const n=positiveInteger(amount);if(!n||!validThresholds(t))return "";
 return n<=positiveInteger(t.small)?"small":n<=positiveInteger(t.medium)?"medium":n<=positiveInteger(t.major)?"major":"large";
}
export function allowedMethods(c:string):PolicyMethod[]{
 return c==="small"?["invoice","contract"]:c==="medium"?["quotes","few-quotes"]:c==="major"||c==="large"?["public","limited","waiver","exempt"]:[];
}
export function recommendedMethod(category:string):PolicyMethod|""{return allowedMethods(category)[0]||"";}
export function tenderTypeFor(p:TenderPolicy):string{
 return p.method==="public"?(p.evaluation==="two"?"public_two_stage":"public_single_stage"):p.method==="limited"?"limited":p.method==="quotes"||p.method==="few-quotes"?"price_inquiry":p.method==="waiver"?"negotiated":"other";
}
export function authorityFor(c:string,m:string){
 return m==="waiver"||m==="exempt"?"هیئت‌مدیره (مجوز اختصاصی پیش از انجام معامله)":c==="small"?"واحد متقاضی، مسئول مافوق و مدیر مالی":c==="medium"?"مدیرعامل پس از تأییدهای فنی، مالی و حقوقی":c==="major"?"کمیسیون معاملات":c==="large"?"هیئت‌مدیره پس از گزارش کمیسیون معاملات":"";
}
export function minimumDays(work:string){return ({"construction-domestic":5,"goods-domestic":3,"construction-international":20,"goods-international":10} as Record<string,number>)[work]||0;}
export function policyErrors(p:TenderPolicy,base:Record<string,string>,mode:"issuing"|"participating"){
 if(p.mode==="free")return !base.tender_type?["نوع مناقصه"]:[];
 const errs:string[]=[];
 if(!validThresholds(p.thresholds)||!p.confirmed)errs.push("مرجع و سه نصاب مصوب و تأیید آنها");
 const c=classify(base.estimated_amount,p.thresholds);if(!c)errs.push("مبلغ برآورد صحیح (ریال)");
 if(!base.scope_summary?.trim())errs.push("شرح نیاز و محدوده");
 if(!p.requesting_unit.trim())errs.push(mode==="participating"?"واحد مسئول پیشنهاد":"واحد درخواست‌کننده");
 if(!p.request_reference.trim())errs.push(mode==="participating"?"شماره یا مدرک دعوت/آگهی":"شماره درخواست");
 if(!p.estimate_reference.trim())errs.push("مبنای متره / برآورد یا مستند قیمت");
 if(!p.budget_reference.trim())errs.push(mode==="participating"?"مستند بررسی منابع و امکان شرکت":"مستند تأمین اعتبار");
 if(!p.request_approval.trim())errs.push(mode==="participating"?"تأیید مسئول شرکت در مناقصه":"تأیید مقام واحد متقاضی");
 if(!allowedMethods(c).includes(p.method as PolicyMethod))errs.push("روش مجاز متناسب با نصاب");
 if(["limited","few-quotes","waiver","exempt"].includes(p.method)&&!p.justification.trim())errs.push("دلیل و مستند انتخاب روش خاص");
 if(p.method==="exempt"&&!exceptionReasons[p.exception_reason])errs.push("مورد عدم الزام");
 if(["public","limited"].includes(p.method)){
  if(!minimumDays(p.work_type))errs.push("نوع کار و داخلی/بین‌المللی بودن");
  if(!p.notice_date||!base.submission_deadline)errs.push("تاریخ فراخوان/دعوت و پایان مهلت پیشنهاد");
  else{
   const count=(Date.parse(base.submission_deadline+"T00:00:00Z")-Date.parse(p.notice_date+"T00:00:00Z"))/86400000;
   if(!Number.isFinite(count)||count<minimumDays(p.work_type))errs.push("فاصله مهلت دریافت پیشنهاد طبق راهنمای شرکت ("+minimumDays(p.work_type)+" روز)");
  }
 }
 return errs;
}
const task=(id:string,label:string,responsible:string,fileHint?:string):PolicyTask=>({id:"policy_"+id,label,responsible,fileHint});
const step=(id:string,title:string,description:string,tasks:PolicyTask[]):PolicyStep=>({id:"policy_"+id,title,description,tasks});
const t=task;
export function issuingPolicySteps(p:TenderPolicy,amount:unknown):PolicyStep[]{
 const c=classify(amount,p.thresholds),m=p.method;
 if(!allowedMethods(c).includes(m as PolicyMethod))return [];
 const hasContract=m==="contract"||p.contract_needed||["public","limited","waiver","exempt"].includes(m);
 const close=step("contract",hasContract?"انعقاد، ابلاغ و بایگانی":"تحویل و بایگانی","اسناد نهایی و نتیجه معامله ثبت شود.",[
  ...(hasContract?[t("performance","تضمین انجام تعهدات یا مستند عدم لزوم آن","حقوقی و مالی","ضمانت‌نامه"),t("contract_review","تأیید متن قرارداد توسط حوزه‌های مرتبط","حقوقی، مالی و فنی","نسخه تأییدشده"),t("contract_sign","امضا توسط صاحبان امضای مجاز و ابلاغ","مدیرعامل و امضاداران مجاز","قرارداد و ابلاغ")]:[t("delivery","تحویل کالا/خدمت و اسناد هزینه و پرداخت","واحد متقاضی و مالی","رسید و فاکتور")]),
  t("archive","بایگانی مستندات و ثبت نتیجه","واحد مسئول","پرونده نهایی")
 ]);
 if(m==="invoice"||m==="contract")return [
  step("purchase","تحقیق قیمت و خرید","قیمت مناسب، کیفیت و مدارک خرید باید قابل بررسی باشد.",[t("market","تحقیق قیمت و کیفیت و دلیل انتخاب","متصدی امر و مسئول مافوق","استعلام یا گزارش بازار"),t("invoice","فاکتور یا مستند معامله با مشخصات طرف","متصدی امر","فاکتور")]),
  step("decision","تأیید اسناد هزینه","نام، سمت، تاریخ و تأیید انجام معامله به کمترین بهای ممکن ثبت شود.",[t("expense_approval","تأیید متصدی، مافوق و مدیر مالی","متصدی امر، مسئول مافوق، مدیر مالی","اسناد هزینه امضاشده")]),close];
 if(m==="quotes"||m==="few-quotes")return [
  ...(m==="few-quotes"?[step("approval","مجوز تعداد کمتر استعلام","پیش از ادامه، علت و مجوز مدیرعامل ثبت شود.",[t("less_quotes","گزارش کتبی علت کمبود استعلام و تأیید مدیرعامل","مدیرعامل","مجوز کتبی")])]:[]),
  step("quotes","استعلام و مقایسه","پیشنهادهای هم‌مبنا را ثبت و مقایسه کن.",[t("quotes_received",m==="quotes"?"حداقل سه استعلام کتبی":"استعلام‌های موجود طبق مجوز","متصدی امر","استعلام‌ها"),t("comparison","جدول مقایسه قیمت، کیفیت و دلیل انتخاب","واحد متقاضی","جدول مقایسه")]),
  step("decision","گردش تأیید و تصویب","تأییدهای لازم قبل از معامله ثبت شود.",[t("internal_review","تأیید مسئول مافوق، واحد درخواست‌کننده، فنی، مالی و حقوقی","مسئولان مربوط","گردش تأیید"),t("ceo","تصویب نهایی مدیرعامل","مدیرعامل","مجوز/مصوبه")]),close];
 if(m==="public"||m==="limited")return [
  step("approval","مجوز برگزاری","درخواست تأییدشده، برآورد، زمان‌بندی و تضمین به دبیرخانه و کمیسیون ارائه شود.",[t("method_approval","مجوز روش برگزاری و شرایط","کمیسیون معاملات","مصوبه"),...(m==="limited"?[t("invitees","تأیید علت محدود کردن و فهرست دعوت‌شوندگان واجد صلاحیت","کمیسیون و واحد تخصصی","گزارش و فهرست")]:[])]),
  step("documents","اسناد و انتشار","همه شرکت‌کنندگان باید اسناد یکسان دریافت کنند.",[t("docs","شرح کار، شرایط پرداخت، معیارها، تضمین و پیش‌نویس قرارداد","واحد متقاضی، دبیرخانه و حقوقی","مجموعه اسناد"),t("publish",m==="public"?"انتشار فراخوان عمومی طبق ضابطه مصوب":"ارسال دعوت‌نامه یکسان به واجدان صلاحیت","دبیرخانه","آگهی/دعوت‌نامه")]),
  step("receipt","دریافت و حفاظت پیشنهادها","پاکت‌های الف (تضمین)، ب (فنی و قراردادی) و ج (قیمت) و رسید تحویل ثبت شود.",[t("receipt","ثبت تعداد، زمان، وضعیت پاکت‌ها و رسید","دبیرخانه کمیسیون","گزارش دریافت"),t("guarantees","کنترل اعتبار و مبلغ تضمین‌ها و کامل بودن مدارک","کمیسیون","گزارش تضمین")]),
  step("evaluation","ارزیابی پیشنهادها",p.evaluation==="two"?"ارزیابی فنی قبل از گشایش قیمت الزامی است؛ پاکت قیمت فاقد صلاحیت باز نمی‌شود.":"مدارک و قیمت پیشنهادهای قابل قبول در جلسه بررسی می‌شود.",[
   ...(p.evaluation==="two"?[t("technical","ارزیابی فنی و امتیازدهی، اعلام نتیجه قبل از بازگشایی قیمت","کمیته فنی و بازرگانی","گزارش فنی")]:[]),
   t("prices","گشایش قیمت واجدان شرایط و مقایسه مالی","کمیسیون معاملات","صورت‌جلسه و جدول مقایسه")
  ]),
  step("decision","تصویب نتیجه","تصویب برنده مستند شود.",[t("commission","صورت‌جلسه کمیسیون شامل دعوت، حضور، نصاب، رأی و تصمیم","کمیسیون معاملات","صورت‌جلسه امضاشده"),...(c==="large"?[t("board","تصویب نهایی هیئت‌مدیره بعد از گزارش کمیسیون","هیئت‌مدیره","مصوبه")]:[]),t("award","ابلاغ نتیجه در مدت اعتبار پیشنهاد","مرجع تصویب و دبیرخانه","ابلاغ نتیجه")]),close];
 return [
  step("justification",m==="waiver"?"گزارش ترک تشریفات":"پرونده عدم الزام","انتخاب عنوان به تنهایی مجوز نیست؛ دلیل، انطباق با آیین‌نامه و مستندات ثبت شود.",[t("exception_report",m==="waiver"?"گزارش علت ناممکن بودن مناقصه، وضعیت بازار و صرفه شرکت":"فرم مورد خاص و مستند احراز انطباق","واحد متقاضی، حقوقی و دبیرخانه","گزارش و فرم")]),
  step("approval","مجوز قبلی هیئت‌مدیره","تا ثبت مجوز، مراحل انجام معامله بسته است.",[t("board_preapproval","مصوبه اختصاصی هیئت‌مدیره؛ ترک تشریفات قابل تفویض نیست","هیئت‌مدیره","مصوبه کتبی")]),
  step("evaluation","انجام معامله در حدود مجوز","قیمت، شرایط و ترتیب تصویب‌شده معامله مستند شود.",[t("approved_method","اجرای روش مصوب و مستند قیمت و شرایط","کمیسیون و واحد مسئول","گزارش معامله")]),
  step("decision","ثبت نتیجه و انتخاب","تأیید مرجع مجاز و تصمیم نهایی ثبت شود.",[t("final_selection","تصمیم مستند مرجع تصویب","مرجع تصویب","مصوبه/ابلاغ نتیجه")]),close
 ];
}
export function allComplete(steps:PolicyStep[],checklist:Record<string,boolean>){return steps.every(s=>s.tasks.every(t=>checklist[t.id]===true));}
export function stageUnlocked(steps:PolicyStep[],idx:number,checklist:Record<string,boolean>){return allComplete(steps.slice(0,idx),checklist);}
export function taskUnlocked(steps:PolicyStep[],idx:number,taskIndex:number,checklist:Record<string,boolean>){return stageUnlocked(steps,idx,checklist)&&steps[idx].tasks.slice(0,taskIndex).every(x=>checklist[x.id]===true);}
export function statusAllowed(status:string,role:"issuing"|"participating",steps:PolicyStep[],checklist:Record<string,boolean>){
 if(["draft","preparing","cancelled","terminated"].includes(status))return true;
 const before=(id:string)=>{const idx=steps.findIndex(s=>s.id===id);return idx>=0&&allComplete(steps.slice(0,idx),checklist);};
 if(role==="participating"){
  if(status==="submitted")return steps.flatMap(s=>s.tasks).filter(x=>x.id!=="result").every(x=>checklist[x.id]===true);
  return allComplete(steps,checklist);
 }
 if(status==="receiving_offers")return before("policy_receipt")||before("policy_quotes");
 if(status==="evaluation")return before("policy_evaluation")||before("policy_decision");
 if(status==="awarded")return before("policy_contract");
 return allComplete(steps,checklist);
}
