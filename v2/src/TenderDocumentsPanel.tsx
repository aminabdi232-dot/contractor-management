import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Download, FileText, Plus, Save } from "lucide-react";
import { supabase } from "./supabase";
import { PersianDatePicker, formatJalaliDate } from "./PersianDatePicker";
import { getBNazaninFontDataUrl, openPdfPrintWindow } from "./pdfExport";
import {policyFor,authorityFor,classify,methodLabels,type Regime} from "./tenderPolicy";

type Props = {
  regime?:Regime;
  companyId: string;
  companyName: string;
  tender: Record<string, any>;
  base: Record<string, any>;
  canUpdate: boolean;
  canManageDefaults: boolean;
  notify: (message: string) => void;
  busy: boolean;
  onSave: (workflowData: Record<string, any>) => Promise<void>;
};

type Member = { name: string; title: string; voting: boolean; present: boolean };
type Doc = { id: string; title: string; content: string; updated_at?: string };

const DEFAULT_COMMISSION: Member[] = [
  {name:"",title:"مدیرعامل / رئیس کمیسیون",voting:true,present:false},
  {name:"",title:"معاون فنی و اجرایی",voting:true,present:false},
  {name:"",title:"مدیر مالی",voting:true,present:false},
  {name:"",title:"مسئول حقوقی و امور قراردادها",voting:true,present:false},
  {name:"",title:"عضو هیئت‌مدیره منتخب هیئت‌مدیره",voting:true,present:false}
];
const DEFAULT_TECHNICAL = [
  "نماینده واحد فنی و اجرایی",
  "نماینده واحد مالی و اداری",
  "نماینده واحد پشتیبانی و بازرگانی",
  "نماینده حقوقی و امور قراردادها",
  "نماینده منتخب مدیرعامل"
];
const DEFAULT_THRESHOLDS = {basis:"جدول نصاب معاملات سال ۱۴۰۴، مطابق فایل راهنما (صرفاً مقدار اولیه؛ نیازمند تطبیق با آخرین مصوبه)",small:2100000000,medium:21000000000,major:58000000000};
const METHOD_LABELS:Record<string,string> = {
  public_single_stage:"مناقصه عمومی تک‌مرحله‌ای",
  public_two_stage:"مناقصه عمومی دو‌مرحله‌ای",
  limited:"مناقصه محدود",
  price_inquiry:"استعلام قیمت",
  negotiated:"ترک تشریفات",
  other:"سایر"
};
const faNum=(n:number)=>new Intl.NumberFormat("fa-IR").format(n);
const parseAmount=(v:any)=>Number(String(v??"").replace(/[٬,،\s]/g,"").replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d))))||0;
const esc=(v:any)=>String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const toLines=(s:string)=>String(s||"").split(/\r?\n/).map(x=>x.trim()).filter(Boolean);

function makeDocs(data:any):Doc[] {
  const b=data.base||{};
  const committee=data.committee||{};
  const members:Member[]=committee.members||DEFAULT_COMMISSION;
  const present=members.filter(m=>m.present);
  const amount=parseAmount(b.estimated_amount);
  const amountText=amount?faNum(amount)+" ریال":"طبق برآورد مصوب";
  const method=METHOD_LABELS[b.tender_type]||"روش معامله مطابق پرونده";
  const date=b.submission_deadline?formatJalaliDate(b.submission_deadline):"................";
  const delivery=b.documents_delivery_deadline?formatJalaliDate(b.documents_delivery_deadline):"................";
  const company=data.companyName||"شرکت برگزارکننده";
  const project=b.project_name||"................";
  const title=b.title||"موضوع مناقصه";
  const no=b.tender_no||"................";
  const scope=b.scope_summary||"شرح کار و محدوده خدمات مطابق نقشه‌ها، مشخصات فنی و فهرست مقادیر پیوست اسناد مناقصه است.";
  const className=committee.transaction_class_label||"نیازمند تعیین طبقه معامله";
  const authority=committee.authority||"مرجع تصویب باید بر اساس آخرین نصاب و اختیارات معتبر شرکت تعیین شود.";
  const memberText=members.map((m,i)=>(i+1).toLocaleString("fa-IR")+". "+(m.name?m.name+"، ":"")+m.title+(m.voting?"، دارای حق رأی":"، بدون حق رأی")+(m.present?"، حاضر":"، غایب")).join("\n");
  const presentText=present.map(m=>(m.name?m.name+"، ":"")+m.title).join("؛ ")||"اعضای حاضر در جلسه ثبت نشده‌اند.";
  const secretary=committee.secretary||"................";
  const invitations=committee.all_members_invited===true?"دعوت از همه اعضای کمیسیون انجام شده است":committee.all_members_invited===false?"دعوت از همه اعضا انجام نشده است":"وضعیت دعوت همه اعضا ثبت نشده است";
  const voteCounts="موافق: "+(committee.yes_votes||"....")+"، مخالف: "+(committee.no_votes||"....")+"، ممتنع: "+(committee.abstain_votes||"....");
  const agenda=committee.agenda||"بررسی گزارش ارزیابی پیشنهادها و اتخاذ تصمیم در خصوص نتیجه مناقصه";
  const meetingDate=committee.meeting_date?formatJalaliDate(committee.meeting_date):"................";
  const meetingNo=committee.meeting_no||"................";
  const decision=committee.decision||"تصمیم نهایی کمیسیون در این قسمت درج شود.";
  const winner=committee.winner||"................";
  const winnerPrice=committee.winner_price?faNum(parseAmount(committee.winner_price))+" ریال":"................";
  const vote=committee.vote_result||"................";
  const thresholdNote=committee.thresholds?.basis||DEFAULT_THRESHOLDS.basis;
  const approvalReference=committee.approval_reference||"................";
  const methodJustification=committee.method_justification||"مطابق ضوابط و مستندات مصوب شرکت";
  const offerCount=committee.offer_count?faNum(parseAmount(committee.offer_count)):"ثبت نشده";
  const openingDate=committee.opening_date?formatJalaliDate(committee.opening_date):"................";
  const evaluationMethod=committee.evaluation_method||"مطابق اسناد مناقصه";
  const common="شماره مناقصه: "+no+"\nعنوان: "+title+"\nکارفرما / دستگاه برگزارکننده: "+company+"\nپروژه: "+project+"\nروش انجام: "+method+"\nطبقه معامله: "+className+"\nبرآورد اولیه: "+amountText+"\nمرجع تصویب: "+authority+"\nمستند مجوز: "+approvalReference+"\nتوجیه روش انجام: "+methodJustification+"\nروش ارزیابی: "+evaluationMethod+"\nتعداد پیشنهادهای دریافتی: "+offerCount+"\nتاریخ بازگشایی: "+openingDate;
  return [
    {id:"approval",title:"درخواست تصویب برگزاری و روش معامله",content:"درخواست تصویب برگزاری مناقصه و روش انجام معامله\n\n"+common+"\n\nشرح درخواست و ضرورت انجام معامله:\n................................................................\n\nمبنای انتخاب روش معامله و دلایل آن:\n"+methodJustification+"\n\nمستندات پیوست: برآورد اولیه، شرح خدمات، مشخصات فنی، فهرست مقادیر، برنامه زمانی و مدارک پشتیبان.\n\nمرجع تصویب پیشنهادی: "+authority+"\n\nتصمیم مرجع ذی‌صلاح و شروط تصویب در این قسمت درج شود.\n\nامضاهای واحد متقاضی، فنی، مالی، حقوقی و مقام مجاز مطابق گردش تأیید شرکت."},
    {id:"notice",title:"آگهی / اطلاعیه برگزاری مناقصه",content:
      "آگهی برگزاری مناقصه\n\n"+company+" در نظر دارد اجرای موضوع زیر را از طریق "+method+" به پیمانکار واجد شرایط واگذار نماید.\n\n"+common+"\n\nموضوع و محدوده کار:\n"+scope+"\n\nمهلت دریافت اسناد: "+delivery+"\nآخرین مهلت تحویل پیشنهادها: "+date+"\n\nمتقاضیان باید اسناد مناقصه را مطالعه و پیشنهاد خود را مطابق شرایط مندرج در اسناد، در مهلت مقرر ارائه کنند. حق پذیرش یا رد پیشنهادها و سایر شرایط مطابق اسناد مناقصه و مقررات حاکم محفوظ است.\n\nمهر و امضای مقام مجاز شرکت برگزارکننده"},
    {id:"instructions",title:"دستورالعمل شرکت در مناقصه",content:
      "دستورالعمل شرکت در مناقصه\n\n"+common+"\n\n۱. پیشنهاددهنده باید مدارک ثبتی، صلاحیت حرفه‌ای، سوابق مرتبط و مدارک درخواستی را مطابق اسناد ارائه کند.\n۲. پیشنهاد فنی و مالی باید مطابق فرم‌ها و جداول پیوست تهیه شود.\n۳. مبلغ پیشنهادی باید روشن، خوانا، بدون ابهام و با تعیین واحد پولی باشد.\n۴. تضمین شرکت در مناقصه، در صورت الزام، باید با مبلغ، نوع و مدت اعتبار مندرج در اسناد ارائه شود.\n۵. هرگونه اصلاح یا توضیح باید به‌صورت رسمی و در مهلت تعیین‌شده به همه دریافت‌کنندگان اسناد اعلام شود.\n۶. پیشنهادهای خارج از مهلت یا فاقد شرایط اساسی، مطابق اسناد و مقررات بررسی خواهند شد.\n۷. مهلت دریافت اسناد: "+delivery+"\n۸. آخرین مهلت تحویل پیشنهاد: "+date+"\n\nاین دستورالعمل باید پیش از انتشار با شرایط اختصاصی و آخرین مقررات شرکت تطبیق داده شود."},
    {id:"scope",title:"شرح کار و الزامات فنی",content:
      "شرح کار و الزامات فنی مناقصه\n\n"+common+"\n\nشرح محدوده کار:\n"+scope+"\n\nمدارک مرجع شامل نقشه‌ها، مشخصات فنی، فهرست مقادیر، برنامه زمان‌بندی و دستورالعمل‌های ایمنی و کنترل کیفیت است که به‌عنوان پیوست اسناد مناقصه ارائه می‌شود.\n\nپیمانکار باید پیش از ارائه پیشنهاد از محل، شرایط اجرایی، محدودیت‌های دسترسی، تأمین مصالح، منابع انسانی، ماشین‌آلات و الزامات HSE آگاهی کافی کسب کند.\n\nموارد اختصاصی، مقادیر، استانداردها و معیارهای پذیرش باید توسط واحد فنی تکمیل و به این سند پیوست شود."},
    {id:"price",title:"فرم پیشنهاد قیمت",content:
      "فرم پیشنهاد قیمت\n\n"+common+"\n\nاینجانب / این شرکت ........................................ پس از مطالعه کامل اسناد مناقصه و بازدید از محل، پیشنهاد اجرای موضوع مناقصه را با مبلغ کل ........................................ ریال (به حروف: ........................................) ارائه می‌نمایم.\n\nمدت اعتبار پیشنهاد: ........................................\nمدت اجرای پیشنهادی: ........................................\nمبلغ تضمین شرکت در مناقصه: ........................................\nشماره و تاریخ ضمانت‌نامه: ........................................\n\nاینجانب تأیید می‌کنم که مفاد اسناد را مطالعه کرده و پیشنهاد حاضر مطابق شرایط اعلام‌شده تهیه شده است.\n\nنام شرکت پیشنهاددهنده: ........................................\nنام و سمت امضاکننده مجاز: ........................................\nمهر و امضا: ........................................    تاریخ: ........................................"},
    {id:"opening",title:"صورت‌جلسه دریافت و بازگشایی پیشنهادها",content:
      "صورت‌جلسه دریافت و بازگشایی پیشنهادها\n\n"+common+"\n\nجلسه در تاریخ "+openingDate+" ساعت ................ در محل ................ با حضور اعضای مجاز تشکیل شد.\n\nدستور جلسه: دریافت، ثبت و بازگشایی پیشنهادهای مناقصه مطابق شرایط اعلام‌شده.\n\nتعداد پیشنهادهای دریافت‌شده: "+offerCount+"\nوضعیت ظاهری پاکت‌ها و پلمب: ................................................................\nموارد نقص یا توضیحات: ................................................................\n\nنتیجه اقدامات جلسه:\n................................................................\n\nامضای اعضای حاضر:\n"+presentText+"\n\nتوضیح: مشخصات پیشنهاددهندگان و جزئیات پیشنهادها باید در پیوست محرمانه مربوط ثبت شود."},
    {id:"technical-evaluation",title:"گزارش ارزیابی فنی و بازرگانی",content:
      "گزارش ارزیابی فنی و بازرگانی\n\n"+common+"\n\nروش ارزیابی مصوب: "+evaluationMethod+"\n\nمعیارهای ارزیابی و وزن هر معیار باید پیش از بررسی پیشنهادها در اسناد مناقصه تعیین شده باشد."+(b.tender_type==="public_two_stage"?"\n\nدر مناقصه دو‌مرحله‌ای، ارزیابی فنی باید پیش از گشایش پاکت قیمت انجام شود و پاکت قیمت پیشنهادهای فاقد صلاحیت فنی باز نشود.":"")+"\n\nاعضای کمیته فنی و بازرگانی:\n"+toLines((committee.technical_members||DEFAULT_TECHNICAL).join("\n")).map((m,i)=>(i+1).toLocaleString("fa-IR")+". "+m).join("\n")+"\n\nجدول ارزیابی پیشنهادها:\nردیف | کد پیشنهاد | معیارهای ارزیابی | امتیاز | توضیحات\n۱ | ................ | ................ | ................ | ................\n۲ | ................ | ................ | ................ | ................\n\nجمع‌بندی و پیشنهاد کمیته:\n................................................................\n\nامضا و تاریخ اعضای کمیته فنی و بازرگانی"},
    {id:"financial-evaluation",title:"گزارش مقایسه و ارزیابی مالی",content:
      "گزارش مقایسه و ارزیابی مالی پیشنهادها\n\n"+common+"\n\nمبنای ارزیابی: شرایط مالی و روش محاسبه مندرج در اسناد مناقصه.\n\nردیف | کد پیشنهاد | مبلغ پیشنهادی (ریال) | کسورات / اصلاحات | مبلغ قابل مقایسه | توضیحات\n۱ | ................ | ................ | ................ | ................ | ................\n۲ | ................ | ................ | ................ | ................ | ................\n\nنتیجه بررسی و کنترل محاسبات:\n................................................................\n\nپیشنهاد واحد بررسی‌کننده برای طرح در کمیسیون معاملات:\n................................................................\n\nنام و امضای تهیه‌کننده و تأییدکنندگان"},
    {id:"commission",title:"صورت‌جلسه کمیسیون معاملات",content:
      "صورت‌جلسه کمیسیون معاملات\n\nشماره جلسه: "+meetingNo+"\nتاریخ جلسه: "+meetingDate+"\nمحل تشکیل: "+(committee.location||"................")+"\n\n"+common+"\nطبقه معامله: "+className+"\nمرجع تصویب پیشنهادی: "+authority+"\nشماره / مستند مجوز: "+approvalReference+"\nتوجیه روش معامله: "+methodJustification+"\nمبنای نصاب مالی: "+thresholdNote+"\n\nدستور جلسه:\n"+agenda+"\n\nاعضای کمیسیون:\n"+memberText+"\n\nحاضرین:\n"+presentText+"\n\nتعداد اعضای دارای حق رأی: "+members.filter(m=>m.voting).length.toLocaleString("fa-IR")+"\nتعداد اعضای حاضر دارای حق رأی: "+present.filter(m=>m.voting).length.toLocaleString("fa-IR")+"\nوضعیت نصاب: "+(committee.quorum_met?"نصاب جلسه برقرار است":"نصاب جلسه احراز نشده یا اطلاعات حضور تکمیل نیست")+"\n\nگزارش و مذاکرات:\n"+(committee.discussion||"................................................................")+"\n\nنتیجه رأی‌گیری:\n"+vote+"\n\nمصوبه / تصمیم کمیسیون:\n"+decision+"\n\nنام و امضای اعضای حاضر:\n"+presentText},
    {id:"resolution",title:committee.transaction_class==="large"?"گزارش پیشنهاد به هیئت‌مدیره":"مصوبه انتخاب پیمانکار / نتیجه مناقصه",content:
      (committee.transaction_class==="large"?"گزارش و پیشنهاد کمیسیون معاملات برای طرح در هیئت‌مدیره":"مصوبه کمیسیون معاملات / مرجع تصویب")+"\n\n"+common+"\n\nبا توجه به گزارش ارزیابی فنی و مالی و مستندات ارائه‌شده، موضوع در مرجع ذی‌صلاح مطرح و تصمیم زیر اتخاذ شد:\n\nمرجع تصویب: "+authority+"\nبرنده پیشنهادی: "+winner+"\nمبلغ پیشنهادی: "+winnerPrice+"\nنتیجه رأی‌گیری: "+vote+"\n"+voteCounts+"\n\nمتن مصوبه / پیشنهاد:\n"+decision+"\n\nاین سند پس از تأیید و امضای مرجع دارای اختیار و طی تشریفات ابلاغ، مبنای اقدامات بعدی خواهد بود.\n\nرئیس جلسه: ............................\nاعضای حاضر: ............................\nدبیر جلسه: "+secretary+"\nتاریخ: "+meetingDate},
    ...(b.tender_type==="limited"?[{id:"limited-justification",title:"گزارش توجیهی محدود بودن مناقصه",content:"گزارش توجیهی روش مناقصه محدود\n\n"+common+"\n\nدلایل فنی، اجرایی و اقتصادی محدود کردن رقابت:\n................................................................\n\nمبنای احراز صلاحیت اشخاص واجد شرایط:\n................................................................\n\nمرجع بررسی و تأیید علت محدودیت: کمیسیون معاملات\n\nنتیجه بررسی و پیشنهاد:\n................................................................\n\nاین گزارش باید پیش از دعوت، مستند و به تأیید مرجع ذی‌صلاح برسد."}]:[]),
    ...(b.tender_type==="negotiated"?[{id:"waiver-justification",title:"گزارش توجیهی ترک تشریفات مناقصه",content:"گزارش توجیهی درخواست ترک تشریفات مناقصه\n\n"+common+"\n\nشرح ضرورت و علت عدم امکان برگزاری مناقصه:\n................................................................\n\nبررسی وضعیت بازار، اشخاص واجد صلاحیت و مبانی قیمت‌گذاری:\n................................................................\n\nصرفه و صلاح شرکت و منابع تأمین اعتبار:\n................................................................\n\nپیشنهاد واحد متقاضی و مستندات پشتیبان:\n................................................................\n\nمرجع تصمیم‌گیر: هیئت‌مدیره؛ تصویب اختصاصی ترک تشریفات باید پیش از انجام معامله اخذ شود و قابل تفویض نیست."}]:[]),
    ...(committee.transaction_class==="large"?[{id:"board-cover",title:"گزارش ارجاع پرونده به هیئت‌مدیره",content:"گزارش ارجاع پرونده مناقصه به هیئت‌مدیره\n\n"+common+"\n\nطبقه معامله: کلان\nپیشنهاد کمیسیون معاملات:\n"+decision+"\n\nبرنده پیشنهادی: "+winner+"\nمبلغ پیشنهادی: "+winnerPrice+"\n\nتصمیم هیئت‌مدیره:\n................................................................\n\nشماره و تاریخ مصوبه: ........................................"}]:[])
  ];
}

// Optional documents for a selected non-tender or free path. Do not present
// company commission/board authorizations as mandatory in an unregulated case.
function makeSimpleDocs(base:any,companyName:string,route:string):Doc[]{
 const common="شرکت: "+companyName+"\nموضوع: "+(base.title||"—")+"\nشماره: "+(base.tender_no||"—")+"\nروش: "+route+"\nشرح درخواست: "+(base.scope_summary||"—");
 return [
  {id:"request",title:"درخواست و شرح کار",content:common+"\n\nمشخصات، مقدار و کیفیت مورد انتظار:\n................................\nزمان و محل تحویل: ................................"},
  {id:"offers",title:"فرم پیشنهاد و مقایسه",content:common+"\n\nارائه‌دهنده | مبلغ (ریال) | مدت و شرایط | توضیحات\n................ | ................ | ................ | ................\n\nمستند قیمت و کیفیت: ................................"},
  {id:"decision",title:"ثبت نتیجه و تأیید",content:common+"\n\nطرف منتخب و مبلغ: ................................\nدلیل انتخاب و مدارک: ................................\nمرجع یا شخص دارای اختیار، شماره و تاریخ تأیید: ................................\nامضا: ................................"}
 ];
}

export function TenderDocumentsPanel({regime="legacy",companyId,companyName,tender,base,canUpdate,canManageDefaults,notify,busy,onSave}:Props){
  const stored=tender.workflow_data||{};
  const governedPolicy=regime==="regulated"?policyFor(tender):null;
  const simple=regime==="free"||!!governedPolicy&&!["public","limited","waiver","exempt"].includes(governedPolicy.method);
  const policyThresholds=governedPolicy?{basis:governedPolicy.thresholds.basis,small:Number(governedPolicy.thresholds.small),medium:Number(governedPolicy.thresholds.medium),major:Number(governedPolicy.thresholds.major)}:null;
  const routeLabel=governedPolicy?.method?methodLabels[governedPolicy.method]:(METHOD_LABELS[base.tender_type]||"توافقی").replace("ترک تشریفات","مذاکره مستقیم");

  const [committee,setCommittee]=useState<any>(()=>{
    const saved=stored.committee_record||{};
    return {
      meeting_no:"",meeting_date:"",location:"",secretary:"بالاترین مقام واحد فنی و اجرایی",all_members_invited:null,
      approval_reference:"",method_justification:"",offer_count:"",opening_date:"",evaluation_method:"دو مرحله‌ای، در صورت نیاز به ارزیابی فنی مستقل",
      yes_votes:"",no_votes:"",abstain_votes:"",
      agenda:"بررسی گزارش ارزیابی پیشنهادها و اتخاذ تصمیم در خصوص نتیجه مناقصه",
      discussion:"",decision:"",winner:"",winner_price:"",vote_result:"",
      quorum_rule:"رسمیت جلسه: اکثریت اعضای دارای حق رأی؛ تصویب: اکثریت نسبی آرای مأخوذه؛ دعوت از همه اعضا الزامی است.",authority:"",authority_manual:false,
      ...saved,
      thresholds:policyThresholds||{...DEFAULT_THRESHOLDS,...(saved.thresholds||{})},
      members:Array.isArray(saved.members)?saved.members:DEFAULT_COMMISSION,
      technical_members:Array.isArray(saved.technical_members)?saved.technical_members:DEFAULT_TECHNICAL
    };
  });
  const [docs,setDocs]=useState<Doc[]>(()=>Array.isArray(stored.generated_documents)?stored.generated_documents:[]);
  const [activeDoc,setActiveDoc]=useState(()=>docs[0]?.id||"");
  const [saving,setSaving]=useState(false);
  const [fontReady,setFontReady]=useState(false);
  const [companyDefaults,setCompanyDefaults]=useState<any>({thresholds:DEFAULT_THRESHOLDS,commission_members:DEFAULT_COMMISSION,technical_members:DEFAULT_TECHNICAL,board_members:[],quorum_rule:"رسمیت جلسه: اکثریت اعضای دارای حق رأی؛ دعوت از همه اعضا الزامی است."});
  const [defaultsLoaded,setDefaultsLoaded]=useState(false);
  const [defaultsError,setDefaultsError]=useState(false);
  const canUseCommittee=simple||defaultsLoaded||!!stored.committee_record;
  const [useCompanyDefaults,setUseCompanyDefaults]=useState(stored.committee_record?.use_company_defaults!==false);

  const amount=parseAmount(base.estimated_amount);
  const thresholds=committee.thresholds||DEFAULT_THRESHOLDS;
  const category=useMemo(()=>{
    if(!amount)return "";
    if(amount<=Number(thresholds.small))return "small";
    if(amount<=Number(thresholds.medium))return "medium";
    if(amount<=Number(thresholds.major))return "major";
    return "large";
  },[amount,thresholds.small,thresholds.medium,thresholds.major]);
  const categoryLabels:Record<string,string>={small:"کوچک",medium:"متوسط",major:"عمده",large:"کلان"};
  const authority=governedPolicy?authorityFor(classify(base.estimated_amount,governedPolicy.thresholds),governedPolicy.method):base.tender_type==="negotiated"?"هیئت‌مدیره؛ تصویب اختصاصی ترک تشریفات و غیرقابل تفویض":base.tender_type==="limited"?"مرجع تصویب بر اساس نصاب معامله؛ تأیید کمیسیون برای توجیه محدودیت دعوت نیز لازم است":category==="small"?"گردش تأییدهای مقرر برای معاملات کوچک":category==="medium"?"مدیرعامل، پس از تکمیل تأییدهای مقرر":category==="major"?"کمیسیون معاملات":category==="large"?"هیئت‌مدیره، پس از گزارش و پیشنهاد کمیسیون معاملات":"پس از تعیین نصاب و طبقه معامله مشخص می‌شود";
  const votingMembers=(committee.members||[]).filter((m:Member)=>m.voting);
  const presentVoting=votingMembers.filter((m:Member)=>m.present).length;
  const quorumMet=votingMembers.length>0&&presentVoting>votingMembers.length/2&&committee.all_members_invited===true;

  useEffect(()=>{
    if(simple){setDefaultsLoaded(true);return;}
    let alive=true;
    (async()=>{
      const {data,error}=await supabase.from("company_tender_settings").select("settings").eq("company_id",companyId).maybeSingle();
      if(!alive)return;
      if(error){setDefaultsError(true);notify("دریافت تنظیمات پیش‌فرض معاملات ناموفق بود: "+error.message);return;}
      const d=data?.settings||{};
      const defaults={thresholds:{...DEFAULT_THRESHOLDS,...(d.thresholds||{})},commission_members:Array.isArray(d.commission_members)?d.commission_members:DEFAULT_COMMISSION,technical_members:Array.isArray(d.technical_members)?d.technical_members:DEFAULT_TECHNICAL,board_members:Array.isArray(d.board_members)?d.board_members:[],quorum_rule:d.quorum_rule||"رسمیت جلسه: اکثریت اعضای دارای حق رأی؛ دعوت از همه اعضا الزامی است."};
      setCompanyDefaults(defaults);
      // A saved meeting is a snapshot, including its actual attendance and thresholds.
      // Updating company defaults must never rewrite that history.
      if(!stored.committee_record)setCommittee((v:any)=>({...v,thresholds:policyThresholds||defaults.thresholds,members:defaults.commission_members,technical_members:defaults.technical_members,quorum_rule:defaults.quorum_rule}));
      setDefaultsLoaded(true);
    })();
    return()=>{alive=false;};
  },[companyId,tender.id]);
  const saveCompanyDefaults=async()=>{
    setSaving(true);
    try{const previous=await supabase.from("company_tender_settings").select("settings").eq("company_id",companyId).maybeSingle();if(previous.error)throw previous.error;const old=previous.data?.settings||{};const sameThresholds=JSON.stringify(old.thresholds)===JSON.stringify(companyDefaults.thresholds);const {error}=await supabase.from("company_tender_settings").upsert({company_id:companyId,settings:{...old,...companyDefaults,transaction_policy_confirmed:sameThresholds&&old.transaction_policy_confirmed===true},updated_at:new Date().toISOString()},{onConflict:"company_id"});if(error)throw error;notify("تنظیمات پیش‌فرض شرکت ذخیره شد.");}
    catch(error:any){notify("ذخیره تنظیمات پیش‌فرض ناموفق بود: "+(error.message||"خطای نامشخص"));}
    finally{setSaving(false);}
  };

  useEffect(()=>{
    let alive=true;
    void getBNazaninFontDataUrl().then(()=>{if(alive)setFontReady(true);}).catch((error:any)=>notify("بارگذاری فونت داخلی B Nazanin ناموفق بود: "+(error.message||"خطای نامشخص")));
    return()=>{alive=false;};
  },[]);

  const saveState=async(nextCommittee=committee,nextDocs=docs)=>{
    if(busy||saving)return;
    if(!canUpdate){notify("دسترسی ویرایش این پرونده را نداری.");return;}
    setSaving(true);
    try{
      const workflowData=simple?{...(tender.workflow_data||{}),generated_documents:nextDocs}:{...(tender.workflow_data||{}),committee_record:{...nextCommittee,use_company_defaults:useCompanyDefaults,transaction_class:category,transaction_class_label:categoryLabels[category]||"",authority:governedPolicy?authority:nextCommittee.authority_manual?nextCommittee.authority:null,authority_manual:!governedPolicy&&!!nextCommittee.authority_manual,quorum_met:quorumMet,quorum_rule:nextCommittee.quorum_rule||"رسمیت جلسه: اکثریت اعضای دارای حق رأی؛ تصویب: اکثریت نسبی آرای مأخوذه؛ دعوت از همه اعضا الزامی است."},generated_documents:nextDocs};
      await onSave(workflowData);
      notify(simple?"اسناد پرونده ذخیره شد.":"اطلاعات کمیسیون و اسناد پرونده ذخیره شد.");
    }catch(error:any){notify("ذخیره اطلاعات اسناد ناموفق بود: "+(error.message||"خطای نامشخص"));}
    finally{setSaving(false);}
  };

  const updateCommittee=(key:string,value:any)=>setCommittee((v:any)=>({...v,[key]:value}));
  const updateMember=(index:number,key:string,value:any)=>setCommittee((v:any)=>({...v,members:v.members.map((m:Member,i:number)=>i===index?{...m,[key]:value}:m)}));
  const addMember=()=>setCommittee((v:any)=>({...v,members:[...v.members,{name:"",title:"عضو کمیسیون",voting:true,present:false}]}));
  const generateDocs=async()=>{
    if(!canUpdate||busy||saving)return;
    if(!canUseCommittee){notify("تنظیمات پیش‌فرض هنوز بارگذاری نشده است.");return;}
    if(!base.title?.trim()){notify("ابتدا عنوان مناقصه را در اطلاعات پایه تکمیل کن.");return;}
    if(docs.length&&!window.confirm("بازسازی، متن فعلی همهٔ پیش‌نویس‌ها را جایگزین می‌کند. ادامه می‌دهید؟"))return;
    const generated=simple?makeSimpleDocs(base,companyName,routeLabel):makeDocs({base:{...base,project_name:tender.project_name},companyName,committee:{...committee,transaction_class:category,transaction_class_label:categoryLabels[category]||"",authority:governedPolicy?authority:committee.authority_manual?committee.authority:authority,quorum_met:quorumMet}});
    setDocs(generated);setActiveDoc(generated[0]?.id||"");
    await saveState(committee,generated);
  };
  const updateDoc=(id:string,content:string)=>setDocs(v=>v.map(d=>d.id===id?{...d,content,updated_at:new Date().toISOString()}:d));
  const saveAll=()=>void saveState(committee,docs);

  const printDocuments=async(selectedDocs:Doc[])=>{
    const pages=selectedDocs.map(d=>"<article class='page'><h1>"+esc(d.title)+"</h1><div class='body'>"+esc(d.content).replace(/\r?\n/g,"<br>")+"</div><footer>"+esc(companyName)+" · "+esc(base.tender_no||"بدون شماره")+" · "+esc(formatJalaliDate(new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Tehran"})))+"</footer></article>").join("");
    try{
      const opened=await openPdfPrintWindow("اسناد مناقصه",pages);
      if(!opened)notify("مرورگر پنجره خروجی PDF را مسدود کرد. اجازه بازشدن پنجره جدید را فعال کن.");
    }catch(error:any){notify("ساخت خروجی PDF ناموفق بود: "+(error.message||"خطای نامشخص"));}
  };

  if(!defaultsLoaded&&!defaultsError)return <div className="td-empty">در حال دریافت تنظیمات شرکت...</div>;
  if(defaultsError&&!stored.committee_record)return <div className="td-empty" role="alert">تنظیمات شرکت دریافت نشد. برای جلوگیری از ثبت مشخصات اشتباه دوباره به این زبانه وارد شوید.</div>;
  return <div className="tender-documents-panel" dir="rtl">
    {!simple&&<>{!governedPolicy&&(defaultsError?<div role="alert">تنظیمات شرکت دریافت نشد. اطلاعات ذخیره‌شدهٔ جلسه نمایش داده می‌شود.</div>:<section className="td-card">
      <div className="td-card-head"><div><b>تنظیمات پیش‌فرض معاملات شرکت</b></div><span className="td-chip">{defaultsLoaded?"بارگذاری شد":"در حال دریافت..."}</span></div>
      <div className="td-grid">
        <label>حداکثر معامله کوچک (ریال)<input value={faNum(Number(companyDefaults.thresholds.small)||0)} onChange={e=>setCompanyDefaults((v:any)=>({...v,thresholds:{...v.thresholds,small:parseAmount(e.target.value)}}))}/></label>
        <label>حداکثر معامله متوسط (ریال)<input value={faNum(Number(companyDefaults.thresholds.medium)||0)} onChange={e=>setCompanyDefaults((v:any)=>({...v,thresholds:{...v.thresholds,medium:parseAmount(e.target.value)}}))}/></label>
        <label>حداکثر معامله عمده (ریال)<input value={faNum(Number(companyDefaults.thresholds.major)||0)} onChange={e=>setCompanyDefaults((v:any)=>({...v,thresholds:{...v.thresholds,major:parseAmount(e.target.value)}}))}/></label>
      </div>
      <label className="td-wide">مبنای نصاب و سال مصوبه<input value={companyDefaults.thresholds.basis||""} onChange={e=>setCompanyDefaults((v:any)=>({...v,thresholds:{...v.thresholds,basis:e.target.value}}))}/></label>
      <label className="td-wide">اعضای کمیسیون معاملات (هر خط: نام | سمت | حق رأی true/false)<textarea rows={5} value={(companyDefaults.commission_members||[]).map((m:any)=>[m.name,m.title,m.voting?"true":"false"].join(" | ")).join("\n")} onChange={e=>setCompanyDefaults((v:any)=>({...v,commission_members:e.target.value.split(/\r?\n/).filter(Boolean).map((line:string)=>{const [name="",title="عضو کمیسیون",voting="true"]=line.split("|").map(x=>x.trim());return {name,title,voting:voting.toLowerCase()!=="false",present:false};})}))}/></label>
      <label className="td-wide">اعضای هیئت‌مدیره (هر خط: نام | سمت)<textarea rows={3} value={(companyDefaults.board_members||[]).map((m:any)=>[m.name,m.title].join(" | ")).join("\n")} onChange={e=>setCompanyDefaults((v:any)=>({...v,board_members:e.target.value.split(/\r?\n/).filter(Boolean).map((line:string)=>{const [name="",title="عضو هیئت‌مدیره"]=line.split("|").map(x=>x.trim());return {name,title};})}))}/></label>
      <label className="td-wide">اعضای کمیته فنی و بازرگانی<textarea rows={4} value={(companyDefaults.technical_members||[]).join("\n")} onChange={e=>setCompanyDefaults((v:any)=>({...v,technical_members:toLines(e.target.value)}))}/></label>
      <label className="td-wide">قاعده نصاب و رأی‌گیری<input value={companyDefaults.quorum_rule||""} onChange={e=>setCompanyDefaults((v:any)=>({...v,quorum_rule:e.target.value}))}/></label>
      <div className="td-actions"><button className="primary" type="button" disabled={!canManageDefaults||saving||busy||!defaultsLoaded} onClick={saveCompanyDefaults}><Save size={15}/> ذخیره تنظیمات پیش‌فرض شرکت</button></div>
    </section>)}
    <section className="td-card">
      <div className="td-card-head"><div><b>اطلاعات این مناقصه</b></div></div>
      <label className="td-wide"><input type="checkbox" checked={useCompanyDefaults} disabled={!defaultsLoaded} onChange={e=>{const on=e.target.checked;if(on&&!window.confirm("اعضا، حضور و غیاب و حدود معامله با تنظیمات پیش‌فرض شرکت جایگزین شوند؟"))return;setUseCompanyDefaults(on);if(on)setCommittee((v:any)=>({...v,thresholds:policyThresholds||companyDefaults.thresholds,members:companyDefaults.commission_members,technical_members:companyDefaults.technical_members,quorum_rule:companyDefaults.quorum_rule}));}}/> استفاده از تنظیمات پیش‌فرض شرکت</label>
    </section>
    <section className="td-card">
      <div className="td-card-head"><div><b>طبقه‌بندی معامله و مرجع تصویب</b></div><span className="td-chip">{category?categoryLabels[category]:"نیازمند برآورد"}</span></div>
      <label className="td-wide">مبنای نصاب مالی<input value={thresholds.basis||""} disabled={!!governedPolicy||useCompanyDefaults} onChange={e=>updateCommittee("thresholds",{...thresholds,basis:e.target.value})}/></label>
      <div className="td-grid">
        <label>حداکثر معامله کوچک (ریال)<input inputMode="numeric" value={faNum(Number(thresholds.small)||0)} disabled={!!governedPolicy||useCompanyDefaults} onChange={e=>updateCommittee("thresholds",{...thresholds,small:parseAmount(e.target.value)})}/></label>
        <label>حداکثر معامله متوسط (ریال)<input inputMode="numeric" value={faNum(Number(thresholds.medium)||0)} disabled={!!governedPolicy||useCompanyDefaults} onChange={e=>updateCommittee("thresholds",{...thresholds,medium:parseAmount(e.target.value)})}/></label>
        <label>حداکثر معامله عمده (ریال)<input inputMode="numeric" value={faNum(Number(thresholds.major)||0)} disabled={!!governedPolicy||useCompanyDefaults} onChange={e=>updateCommittee("thresholds",{...thresholds,major:parseAmount(e.target.value)})}/></label>
      </div>
      <div className="td-authority"><b>برآورد پرونده:</b> {amount?faNum(amount)+" ریال":"ثبت نشده"} <span>مرجع تصویب پیشنهادی بر اساس این نصاب: {committee.authority||authority}</span></div>
      <label className="td-wide">مرجع تصویب / گردش تأیید نهایی<input value={governedPolicy?authority:committee.authority_manual?committee.authority:authority} readOnly={!!governedPolicy} onChange={e=>setCommittee((v:any)=>({...v,authority:e.target.value,authority_manual:true}))}/></label>
    </section>

    <section className="td-card">
      <div className="td-card-head"><div><b>ترکیب کمیسیون معاملات</b></div><button type="button" className="outline-button" disabled={!canUpdate||useCompanyDefaults} onClick={addMember}><Plus size={14}/> افزودن عضو</button></div>
      <div className="td-members">{(committee.members||[]).map((m:Member,i:number)=><div className="td-member" key={i}>
        <input aria-label="نام عضو" placeholder="نام و نام خانوادگی" value={m.name} disabled={useCompanyDefaults} onChange={e=>updateMember(i,"name",e.target.value)}/>
        <input aria-label="سمت عضو" placeholder="سمت" value={m.title} disabled={useCompanyDefaults} onChange={e=>updateMember(i,"title",e.target.value)}/>
        <label><input type="checkbox" checked={!!m.voting} disabled={useCompanyDefaults} onChange={e=>updateMember(i,"voting",e.target.checked)}/> حق رأی</label>
        <label><input type="checkbox" checked={!!m.present} onChange={e=>updateMember(i,"present",e.target.checked)}/> حاضر</label>
      </div>)}</div>
      <div className="td-quorum"><b>کنترل نصاب جلسه:</b> {presentVoting} از {votingMembers.length} عضو دارای حق رأی حاضر هستند. <strong className={quorumMet?"ok":"warn"}>{quorumMet?"نصاب اکثریت برقرار است":"نصاب اکثریت برقرار نیست"}</strong></div>
      <label className="td-wide">قاعده نصاب و رأی‌گیری<input value={committee.quorum_rule||""} disabled={useCompanyDefaults} onChange={e=>updateCommittee("quorum_rule",e.target.value)}/></label>
      <div className="td-grid">
        <label>شماره جلسه<input value={committee.meeting_no||""} onChange={e=>updateCommittee("meeting_no",e.target.value)}/></label>
        <label>تاریخ جلسه<PersianDatePicker value={committee.meeting_date||""} onChange={v=>updateCommittee("meeting_date",v)}/></label>
        <label>محل تشکیل جلسه<input value={committee.location||""} onChange={e=>updateCommittee("location",e.target.value)}/></label>
      </div>
      <div className="td-grid"><label>دبیر جلسه<input value={committee.secretary||""} onChange={e=>updateCommittee("secretary",e.target.value)}/></label><label>وضعیت دعوت اعضا<select value={committee.all_members_invited===true?"yes":committee.all_members_invited===false?"no":"unknown"} onChange={e=>updateCommittee("all_members_invited",e.target.value==="unknown"?null:e.target.value==="yes")}><option value="unknown">ثبت نشده</option><option value="yes">همه اعضا دعوت شده‌اند</option><option value="no">همه اعضا دعوت نشده‌اند</option></select></label></div>
      <label className="td-wide">دستور جلسه<textarea rows={2} value={committee.agenda||""} onChange={e=>updateCommittee("agenda",e.target.value)}/></label>
      <label className="td-wide">مذاکرات و توضیحات جلسه<textarea rows={3} value={committee.discussion||""} onChange={e=>updateCommittee("discussion",e.target.value)}/></label>
      <div className="td-grid">
        <label>شماره / مستند مجوز مرجع تصویب<input value={committee.approval_reference||""} onChange={e=>updateCommittee("approval_reference",e.target.value)}/></label>
        <label>تعداد پیشنهادهای دریافتی<input inputMode="numeric" value={committee.offer_count||""} onChange={e=>updateCommittee("offer_count",e.target.value.replace(/[^0-9۰-۹]/g,""))}/></label>
        <label>تاریخ بازگشایی پاکت‌ها<PersianDatePicker value={committee.opening_date||""} onChange={v=>updateCommittee("opening_date",v)}/></label>
      </div>
      <label className="td-wide">روش ارزیابی پیشنهادها<select value={committee.evaluation_method||"دو مرحله‌ای، در صورت نیاز به ارزیابی فنی مستقل"} onChange={e=>updateCommittee("evaluation_method",e.target.value)}><option>تک‌مرحله‌ای</option><option>دو مرحله‌ای، در صورت نیاز به ارزیابی فنی مستقل</option><option>ارزیابی فنی و بازرگانی سپس ارزیابی مالی</option><option>مطابق روش مندرج در اسناد مناقصه</option></select></label>
      <label className="td-wide">توجیه روش انجام معامله / دلایل انتخاب روش<textarea rows={3} value={committee.method_justification||""} onChange={e=>updateCommittee("method_justification",e.target.value)}/></label>
      <div className="td-grid">
        <label>آرای موافق<input inputMode="numeric" value={committee.yes_votes||""} onChange={e=>updateCommittee("yes_votes",e.target.value.replace(/[^0-9۰-۹]/g,""))}/></label><label>آرای مخالف<input inputMode="numeric" value={committee.no_votes||""} onChange={e=>updateCommittee("no_votes",e.target.value.replace(/[^0-9۰-۹]/g,""))}/></label><label>آرای ممتنع<input inputMode="numeric" value={committee.abstain_votes||""} onChange={e=>updateCommittee("abstain_votes",e.target.value.replace(/[^0-9۰-۹]/g,""))}/></label>
        <label>نتیجه رأی‌گیری<input value={committee.vote_result||""} onChange={e=>updateCommittee("vote_result",e.target.value)} placeholder="خلاصه نتیجه رأی‌گیری"/></label>
        <label>پیمانکار منتخب / برنده<input value={committee.winner||""} onChange={e=>updateCommittee("winner",e.target.value)}/></label>
        <label>مبلغ پیشنهاد برنده (ریال)<input inputMode="numeric" value={committee.winner_price?faNum(parseAmount(committee.winner_price)):""} onChange={e=>updateCommittee("winner_price",String(parseAmount(e.target.value)))} /></label>
      </div>
      <label className="td-wide">متن مصوبه و تصمیم نهایی<textarea rows={4} value={committee.decision||""} onChange={e=>updateCommittee("decision",e.target.value)}/></label>
      <div className="td-technical"><b>ترکیب کمیته فنی و بازرگانی</b><textarea rows={5} value={(committee.technical_members||DEFAULT_TECHNICAL).join("\n")} disabled={useCompanyDefaults} onChange={e=>updateCommittee("technical_members",toLines(e.target.value))}/></div>
      <div className="td-actions"><button className="primary" type="button" disabled={!canUpdate||busy||saving||!canUseCommittee} onClick={saveAll}><Save size={15}/>{saving?"در حال ذخیره...":"ذخیره اطلاعات کمیسیون"}</button></div>
    </section>


    </>}
    <section className="td-card">
      <div className="td-card-head"><div><b>{simple?"اسناد اختیاری معامله":"تولید خودکار اسناد مناقصه"}</b></div><button className="primary" type="button" disabled={!canUpdate||busy||saving||!canUseCommittee} onClick={generateDocs}><FileText size={15}/> {docs.length?"بازسازی پیش‌نویس‌ها":"ساخت پیش‌نویس اسناد"}</button></div>
      {docs.length===0?<div className="td-empty">{simple?"هنوز سندی ساخته نشده است؛ می‌توانی اسناد این روش را بسازی و ویرایش کنی.":"هنوز پیش‌نویسی ساخته نشده است. ابتدا اطلاعات پایه و کمیسیون را ذخیره و سپس اسناد را تولید کن."}</div>:<>
        <div className="td-doc-layout">
          <div className="td-doc-list">{docs.map(d=><button type="button" key={d.id} className={activeDoc===d.id?"active":""} onClick={()=>setActiveDoc(d.id)}><FileText size={15}/>{d.title}</button>)}</div>
          <div className="td-doc-editor">{docs.filter(d=>d.id===activeDoc).map(d=><div key={d.id}><div className="td-doc-title"><b>{d.title}</b><button type="button" className="outline-button" onClick={()=>void printDocuments([d])} disabled={!fontReady}><Download size={14}/> PDF همین سند</button></div><textarea rows={22} value={d.content} onChange={e=>updateDoc(d.id,e.target.value)}/></div>)}</div>
        </div>
        <div className="td-actions"><button className="primary" type="button" onClick={saveAll} disabled={!canUpdate||busy||saving||!canUseCommittee}><Save size={15}/> ذخیره متن اسناد</button><button type="button" className="outline-button" onClick={()=>void printDocuments(docs)} disabled={!fontReady}><Download size={15}/> خروجی PDF همه اسناد</button></div>
      </>}
    </section>
  </div>;
}
