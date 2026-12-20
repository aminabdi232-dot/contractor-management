import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Download, FileText, Plus, Save, Upload } from "lucide-react";
import { supabase } from "./supabase";
import { PersianDatePicker, formatJalaliDate } from "./PersianDatePicker";

type Props = {
  companyId: string;
  companyName: string;
  tender: Record<string, any>;
  base: Record<string, any>;
  canUpdate: boolean;
  notify: (message: string) => void;
  onSaved: (workflowData: Record<string, any>) => void;
};

type Member = { name: string; title: string; voting: boolean; present: boolean };
type Doc = { id: string; title: string; content: string; updated_at?: string };

const DEFAULT_COMMISSION: Member[] = [
  {name:"مدیرعامل",title:"رئیس کمیسیون",voting:true,present:false},
  {name:"معاون فنی و اجرایی",title:"عضو کمیسیون",voting:true,present:false},
  {name:"مدیر مالی",title:"عضو کمیسیون",voting:true,present:false},
  {name:"مسئول حقوقی و امور قراردادها",title:"عضو کمیسیون",voting:true,present:false},
  {name:"عضو هیئت‌مدیره منتخب هیئت‌مدیره",title:"عضو کمیسیون",voting:true,present:false}
];
const DEFAULT_TECHNICAL = [
  "نماینده واحد فنی و اجرایی",
  "نماینده واحد مالی و اداری",
  "نماینده واحد پشتیبانی و بازرگانی",
  "نماینده حقوقی و امور قراردادها",
  "نماینده منتخب مدیرعامل"
];
const DEFAULT_THRESHOLDS = {basis:"جدول نصاب معاملات سال ۱۴۰۴، مطابق فایل راهنما (نیازمند به‌روزرسانی)",small:2100000000,medium:21000000000,major:58000000000};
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
  const memberText=members.map((m,i)=>(i+1).toLocaleString("fa-IR")+". "+m.name+"، "+m.title+(m.voting?"، دارای حق رأی":"، بدون حق رأی")).join("\n");
  const presentText=present.map(m=>m.name+" ("+m.title+")").join("، ")||"اعضای حاضر در جلسه ثبت نشده‌اند.";
  const agenda=committee.agenda||"بررسی گزارش ارزیابی پیشنهادها و اتخاذ تصمیم در خصوص نتیجه مناقصه";
  const meetingDate=committee.meeting_date?formatJalaliDate(committee.meeting_date):"................";
  const meetingNo=committee.meeting_no||"................";
  const decision=committee.decision||"تصمیم نهایی کمیسیون در این قسمت درج شود.";
  const winner=committee.winner||"................";
  const winnerPrice=committee.winner_price?faNum(parseAmount(committee.winner_price))+" ریال":"................";
  const vote=committee.vote_result||"................";
  const thresholdNote=committee.thresholds?.basis||DEFAULT_THRESHOLDS.basis;
  const common="شماره مناقصه: "+no+"\nعنوان: "+title+"\nکارفرما / دستگاه برگزارکننده: "+company+"\nپروژه: "+project+"\nروش انجام: "+method+"\nبرآورد اولیه: "+amountText;
  return [
    {id:"notice",title:"آگهی / اطلاعیه برگزاری مناقصه",content:
      "آگهی برگزاری مناقصه\n\n"+company+" در نظر دارد اجرای موضوع زیر را از طریق "+method+" به پیمانکار واجد شرایط واگذار نماید.\n\n"+common+"\n\nموضوع و محدوده کار:\n"+scope+"\n\nمهلت دریافت اسناد: "+delivery+"\nآخرین مهلت تحویل پیشنهادها: "+date+"\n\nمتقاضیان باید اسناد مناقصه را مطالعه و پیشنهاد خود را مطابق شرایط مندرج در اسناد، در مهلت مقرر ارائه کنند. حق پذیرش یا رد پیشنهادها و سایر شرایط مطابق اسناد مناقصه و مقررات حاکم محفوظ است.\n\nمهر و امضای مقام مجاز شرکت برگزارکننده"},
    {id:"instructions",title:"دستورالعمل شرکت در مناقصه",content:
      "دستورالعمل شرکت در مناقصه\n\n"+common+"\n\n۱. پیشنهاددهنده باید مدارک ثبتی، صلاحیت حرفه‌ای، سوابق مرتبط و مدارک درخواستی را مطابق اسناد ارائه کند.\n۲. پیشنهاد فنی و مالی باید مطابق فرم‌ها و جداول پیوست تهیه شود.\n۳. مبلغ پیشنهادی باید روشن، خوانا، بدون ابهام و با تعیین واحد پولی باشد.\n۴. تضمین شرکت در مناقصه، در صورت الزام، باید با مبلغ، نوع و مدت اعتبار مندرج در اسناد ارائه شود.\n۵. هرگونه اصلاح یا توضیح باید به‌صورت رسمی و در مهلت تعیین‌شده به همه دریافت‌کنندگان اسناد اعلام شود.\n۶. پیشنهادهای خارج از مهلت یا فاقد شرایط اساسی، مطابق اسناد و مقررات بررسی خواهند شد.\n۷. مهلت دریافت اسناد: "+delivery+"\n۸. آخرین مهلت تحویل پیشنهاد: "+date+"\n\nاین دستورالعمل باید پیش از انتشار با شرایط اختصاصی و آخرین مقررات شرکت تطبیق داده شود."},
    {id:"scope",title:"شرح کار و الزامات فنی",content:
      "شرح کار و الزامات فنی مناقصه\n\n"+common+"\n\nشرح محدوده کار:\n"+scope+"\n\nمدارک مرجع شامل نقشه‌ها، مشخصات فنی، فهرست مقادیر، برنامه زمان‌بندی و دستورالعمل‌های ایمنی و کنترل کیفیت است که به‌عنوان پیوست اسناد مناقصه ارائه می‌شود.\n\nپیمانکار باید پیش از ارائه پیشنهاد از محل، شرایط اجرایی، محدودیت‌های دسترسی، تأمین مصالح، منابع انسانی، ماشین‌آلات و الزامات HSE آگاهی کافی کسب کند.\n\nموارد اختصاصی، مقادیر، استانداردها و معیارهای پذیرش باید توسط واحد فنی تکمیل و به این سند پیوست شود."},
    {id:"price",title:"فرم پیشنهاد قیمت",content:
      "فرم پیشنهاد قیمت\n\n"+common+"\n\nاینجانب / این شرکت ........................................ پس از مطالعه کامل اسناد مناقصه و بازدید از محل، پیشنهاد اجرای موضوع مناقصه را با مبلغ کل ........................................ ریال (به حروف: ........................................) ارائه می‌نمایم.\n\nمدت اعتبار پیشنهاد: ........................................\nمدت اجرای پیشنهادی: ........................................\nمبلغ تضمین شرکت در مناقصه: ........................................\nشماره و تاریخ ضمانت‌نامه: ........................................\n\nاینجانب تأیید می‌کنم که مفاد اسناد را مطالعه کرده و پیشنهاد حاضر مطابق شرایط اعلام‌شده تهیه شده است.\n\nنام شرکت پیشنهاددهنده: ........................................\nنام و سمت امضاکننده مجاز: ........................................\nمهر و امضا: ........................................    تاریخ: ........................................"},
    {id:"opening",title:"صورت‌جلسه دریافت و بازگشایی پیشنهادها",content:
      "صورت‌جلسه دریافت و بازگشایی پیشنهادها\n\n"+common+"\n\nجلسه در تاریخ ................ ساعت ................ در محل ................ با حضور اعضای مجاز تشکیل شد.\n\nدستور جلسه: دریافت، ثبت و بازگشایی پیشنهادهای مناقصه مطابق شرایط اعلام‌شده.\n\nتعداد پیشنهادهای دریافت‌شده: ................\nوضعیت ظاهری پاکت‌ها و پلمب: ................................................................\nموارد نقص یا توضیحات: ................................................................\n\nنتیجه اقدامات جلسه:\n................................................................\n\nامضای اعضای حاضر:\n"+presentText+"\n\nتوضیح: مشخصات پیشنهاددهندگان و جزئیات پیشنهادها باید در پیوست محرمانه مربوط ثبت شود."},
    {id:"technical-evaluation",title:"گزارش ارزیابی فنی و بازرگانی",content:
      "گزارش ارزیابی فنی و بازرگانی\n\n"+common+"\n\nمعیارهای ارزیابی و وزن هر معیار باید پیش از بررسی پیشنهادها در اسناد مناقصه تعیین شده باشد.\n\nاعضای کمیته فنی و بازرگانی:\n"+toLines((committee.technical_members||DEFAULT_TECHNICAL).join("\n")).map((m,i)=>(i+1).toLocaleString("fa-IR")+". "+m).join("\n")+"\n\nجدول ارزیابی پیشنهادها:\nردیف | کد پیشنهاد | معیارهای ارزیابی | امتیاز | توضیحات\n۱ | ................ | ................ | ................ | ................\n۲ | ................ | ................ | ................ | ................\n\nجمع‌بندی و پیشنهاد کمیته:\n................................................................\n\nامضا و تاریخ اعضای کمیته فنی و بازرگانی"},
    {id:"financial-evaluation",title:"گزارش مقایسه و ارزیابی مالی",content:
      "گزارش مقایسه و ارزیابی مالی پیشنهادها\n\n"+common+"\n\nمبنای ارزیابی: شرایط مالی و روش محاسبه مندرج در اسناد مناقصه.\n\nردیف | کد پیشنهاد | مبلغ پیشنهادی (ریال) | کسورات / اصلاحات | مبلغ قابل مقایسه | توضیحات\n۱ | ................ | ................ | ................ | ................ | ................\n۲ | ................ | ................ | ................ | ................ | ................\n\nنتیجه بررسی و کنترل محاسبات:\n................................................................\n\nپیشنهاد واحد بررسی‌کننده برای طرح در کمیسیون معاملات:\n................................................................\n\nنام و امضای تهیه‌کننده و تأییدکنندگان"},
    {id:"commission",title:"صورت‌جلسه کمیسیون معاملات",content:
      "صورت‌جلسه کمیسیون معاملات\n\nشماره جلسه: "+meetingNo+"\nتاریخ جلسه: "+meetingDate+"\nمحل تشکیل: "+(committee.location||"................")+"\n\n"+common+"\nطبقه معامله: "+className+"\nمرجع تصویب پیشنهادی: "+authority+"\nمبنای نصاب مالی: "+thresholdNote+"\n\nدستور جلسه:\n"+agenda+"\n\nاعضای کمیسیون:\n"+memberText+"\n\nحاضرین:\n"+presentText+"\n\nتعداد اعضای دارای حق رأی: "+members.filter(m=>m.voting).length.toLocaleString("fa-IR")+"\nتعداد اعضای حاضر دارای حق رأی: "+present.filter(m=>m.voting).length.toLocaleString("fa-IR")+"\nوضعیت نصاب: "+(committee.quorum_met?"نصاب جلسه برقرار است":"نصاب جلسه احراز نشده یا اطلاعات حضور تکمیل نیست")+"\n\nگزارش و مذاکرات:\n"+(committee.discussion||"................................................................")+"\n\nنتیجه رأی‌گیری:\n"+vote+"\n\nمصوبه / تصمیم کمیسیون:\n"+decision+"\n\nنام و امضای اعضای حاضر:\n"+presentText},
    {id:"resolution",title:"مصوبه انتخاب پیمانکار / نتیجه مناقصه",content:
      "مصوبه کمیسیون معاملات / مرجع تصویب\n\n"+common+"\n\nبا توجه به گزارش ارزیابی فنی و مالی و مستندات ارائه‌شده، موضوع در مرجع ذی‌صلاح مطرح و تصمیم زیر اتخاذ شد:\n\nمرجع تصویب: "+authority+"\nبرنده پیشنهادی: "+winner+"\nمبلغ پیشنهادی: "+winnerPrice+"\nنتیجه رأی‌گیری: "+vote+"\n\nمتن مصوبه:\n"+decision+"\n\nاین مصوبه پس از تأیید و امضای مرجع دارای اختیار و طی تشریفات ابلاغ، مبنای اقدامات بعدی خواهد بود.\n\nرئیس جلسه: ............................\nاعضای حاضر: ............................\nدبیر جلسه: ............................\nتاریخ: "+meetingDate}
  ];
}

export function TenderDocumentsPanel({companyId,companyName,tender,base,canUpdate,notify,onSaved}:Props){
  const stored=tender.workflow_data||{};
  const [committee,setCommittee]=useState<any>(()=>stored.committee_record||{
    thresholds:DEFAULT_THRESHOLDS,
    members:DEFAULT_COMMISSION,
    technical_members:DEFAULT_TECHNICAL,
    meeting_no:"",
    meeting_date:"",
    location:"",
    agenda:"بررسی گزارش ارزیابی پیشنهادها و اتخاذ تصمیم در خصوص نتیجه مناقصه",
    discussion:"",
    decision:"",
    winner:"",
    winner_price:"",
    vote_result:"",
    quorum_rule:"اکثریت اعضای دارای حق رأی",
    authority:""
  });
  const [docs,setDocs]=useState<Doc[]>(()=>Array.isArray(stored.generated_documents)?stored.generated_documents:[]);
  const [activeDoc,setActiveDoc]=useState("");
  const [saving,setSaving]=useState(false);
  const [fontPath,setFontPath]=useState<string>(stored.pdf_font_path||"");
  const [fontUrl,setFontUrl]=useState<string>("");
  const [uploadingFont,setUploadingFont]=useState(false);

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
  const authority=category==="small"?"گردش تأییدهای مقرر برای معاملات کوچک":category==="medium"?"مدیرعامل، پس از تکمیل تأییدهای مقرر":category==="major"?"کمیسیون معاملات":category==="large"?"هیئت‌مدیره، پس از گزارش و پیشنهاد کمیسیون معاملات":"پس از تعیین نصاب و طبقه معامله مشخص می‌شود";
  const votingMembers=(committee.members||[]).filter((m:Member)=>m.voting);
  const presentVoting=votingMembers.filter((m:Member)=>m.present).length;
  const quorumMet=votingMembers.length>0&&presentVoting>votingMembers.length/2;

  useEffect(()=>{
    let alive=true;
    if(!fontPath)return;
    (async()=>{
      const {data,error}=await supabase.storage.from("tender-documents").download(fontPath);
      if(error||!data){if(alive)notify("دریافت فونت PDF ناموفق بود: "+(error?.message||"خطای نامشخص"));return;}
      const url=URL.createObjectURL(data);
      if(alive)setFontUrl(url);else URL.revokeObjectURL(url);
    })();
    return()=>{alive=false;};
  },[fontPath]);

  useEffect(()=>()=>{if(fontUrl)URL.revokeObjectURL(fontUrl);},[fontUrl]);

  const saveState=async(nextCommittee=committee,nextDocs=docs,nextFontPath=fontPath)=>{
    if(!canUpdate){notify("دسترسی ویرایش این پرونده را نداری.");return;}
    setSaving(true);
    try{
      const workflowData={...(tender.workflow_data||{}),committee_record:{...nextCommittee,transaction_class:category,transaction_class_label:categoryLabels[category]||"",authority:nextCommittee.authority||authority,quorum_met:quorumMet},generated_documents:nextDocs,pdf_font_path:nextFontPath||null};
      const {data,error}=await supabase.from("tenders").update({workflow_data:workflowData}).eq("id",tender.id).eq("company_id",companyId).select("*").single();
      if(error)throw error;
      onSaved(workflowData);
      notify("اطلاعات کمیسیون و اسناد پرونده ذخیره شد.");
    }catch(error:any){notify("ذخیره اطلاعات اسناد ناموفق بود: "+(error.message||"خطای نامشخص"));}
    finally{setSaving(false);}
  };

  const updateCommittee=(key:string,value:any)=>setCommittee((v:any)=>({...v,[key]:value}));
  const updateMember=(index:number,key:string,value:any)=>setCommittee((v:any)=>({...v,members:v.members.map((m:Member,i:number)=>i===index?{...m,[key]:value}:m)}));
  const addMember=()=>setCommittee((v:any)=>({...v,members:[...v.members,{name:"",title:"عضو کمیسیون",voting:true,present:false}]}));
  const generateDocs=()=>{
    if(!base.title?.trim()){notify("ابتدا عنوان مناقصه را در اطلاعات پایه تکمیل کن.");return;}
    const generated=makeDocs({base:{...base,project_name:tender.project_name},companyName,committee:{...committee,transaction_class_label:categoryLabels[category]||"",authority:committee.authority||authority,quorum_met:quorumMet}});
    setDocs(generated);setActiveDoc(generated[0]?.id||"");
    notify("پیش‌نویس ۹ سند بر اساس اطلاعات پرونده ساخته شد. متن هر سند قابل ویرایش است.");
  };
  const updateDoc=(id:string,content:string)=>setDocs(v=>v.map(d=>d.id===id?{...d,content,updated_at:new Date().toISOString()}:d));
  const saveAll=()=>void saveState(committee,docs,fontPath);

  const uploadFont=async(file:File)=>{
    if(!file.name.toLowerCase().endsWith(".ttf")){notify("فقط فایل فونت با پسوند TTF پذیرفته می‌شود.");return;}
    setUploadingFont(true);
    try{
      const bytes=new Uint8Array(await file.arrayBuffer());
      const signature=Array.from(bytes.slice(0,4)).map(x=>x.toString(16).padStart(2,"0")).join("");
      if(signature!=="00010000"&&signature!=="4f54544f"){throw new Error("ساختار فایل، فونت TTF/OTF معتبر نیست.");}
      const path=companyId+"/"+tender.id+"/pdf-font/BNazanin.ttf";
      const {error}=await supabase.storage.from("tender-documents").upload(path,file,{contentType:"application/octet-stream",upsert:true});
      if(error)throw error;
      const {data:blob,error:downloadError}=await supabase.storage.from("tender-documents").download(path);
      if(downloadError||!blob)throw downloadError||new Error("فونت بارگذاری شد اما بازخوانی آن ناموفق بود.");
      if(fontUrl)URL.revokeObjectURL(fontUrl);
      setFontUrl(URL.createObjectURL(blob));setFontPath(path);
      await saveState(committee,docs,path);
      notify("فونت B Nazanin برای اسناد این پرونده بارگذاری شد.");
    }catch(error:any){notify("بارگذاری فونت ناموفق بود: "+(error.message||"خطای نامشخص"));}
    finally{setUploadingFont(false);}
  };

  const printDocuments=(selectedDocs:Doc[])=>{
    if(!fontUrl){notify("برای خروجی PDF با فونت تعبیه‌شده، ابتدا فایل B Nazanin را بارگذاری کن.");return;}
    const win=window.open("","_blank");
    if(!win){notify("مرورگر پنجره خروجی را مسدود کرد. اجازه بازشدن پنجره جدید را فعال کن.");return;}
    const pages=selectedDocs.map(d=>"<article class='page'><h1>"+esc(d.title)+"</h1><div class='body'>"+esc(d.content).replace(/\n/g,"<br>")+"</div><footer>"+esc(companyName)+" · "+esc(base.tender_no||"بدون شماره")+" · "+esc(formatJalaliDate(new Date().toISOString().slice(0,10)))+"</footer></article>").join("");
    const html="<!doctype html><html lang='fa' dir='rtl'><head><meta charset='utf-8'><title>اسناد مناقصه</title><style>@font-face{font-family:BNazanin;src:url('"+fontUrl+"') format('truetype');font-weight:100 900}*{box-sizing:border-box}body{font-family:BNazanin,serif;color:#172d39;direction:rtl;margin:0;font-size:17pt;line-height:2}.page{min-height:270mm;padding:18mm 20mm;position:relative;page-break-after:always;white-space:normal}.page:last-child{page-break-after:auto}h1{text-align:center;font-size:22pt;margin:0 0 16mm;padding:0 0 7mm;border-bottom:2px solid #315e58;color:#173f3a}.body{white-space:normal;text-align:justify;line-height:2.1}footer{position:absolute;bottom:10mm;right:20mm;left:20mm;border-top:1px solid #cbd9d3;padding-top:3mm;text-align:center;font-size:11pt;color:#536c68}@page{size:A4;margin:0}@media print{body{print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style></head><body>"+pages+"<script>window.onload=()=>document.fonts.ready.then(()=>{window.focus();window.print()});</script></body></html>";
    win.document.open();win.document.write(html);win.document.close();
  };

  return <div className="tender-documents-panel" dir="rtl">
    <section className="td-card">
      <div className="td-card-head"><div><b>طبقه‌بندی معامله و مرجع تصویب</b><small>بر اساس راهنمای ارسالی. نصاب‌های مالی اولیه مربوط به سال ۱۴۰۴ هستند و باید با آخرین مصوبه شرکت به‌روزرسانی شوند.</small></div><span className="td-chip">{category?categoryLabels[category]:"نیازمند برآورد"}</span></div>
      <label className="td-wide">مبنای نصاب مالی<input value={thresholds.basis||""} onChange={e=>updateCommittee("thresholds",{...thresholds,basis:e.target.value})}/></label>
      <div className="td-grid">
        <label>حداکثر معامله کوچک (ریال)<input inputMode="numeric" value={faNum(Number(thresholds.small)||0)} onChange={e=>updateCommittee("thresholds",{...thresholds,small:parseAmount(e.target.value)})}/></label>
        <label>حداکثر معامله متوسط (ریال)<input inputMode="numeric" value={faNum(Number(thresholds.medium)||0)} onChange={e=>updateCommittee("thresholds",{...thresholds,medium:parseAmount(e.target.value)})}/></label>
        <label>حداکثر معامله عمده (ریال)<input inputMode="numeric" value={faNum(Number(thresholds.major)||0)} onChange={e=>updateCommittee("thresholds",{...thresholds,major:parseAmount(e.target.value)})}/></label>
      </div>
      <div className="td-authority"><b>برآورد پرونده:</b> {amount?faNum(amount)+" ریال":"ثبت نشده"} <span>مرجع تصویب پیشنهادی بر اساس این نصاب: {committee.authority||authority}</span></div>
      <label className="td-wide">مرجع تصویب / گردش تأیید نهایی<input value={committee.authority||authority} onChange={e=>updateCommittee("authority",e.target.value)}/></label>
    </section>

    <section className="td-card">
      <div className="td-card-head"><div><b>ترکیب کمیسیون معاملات</b><small>ترکیب پیش‌فرض از فایل شما وارد شده و قابل اصلاح است. حق رأی و حضور هر عضو جداگانه ثبت می‌شود.</small></div><button type="button" className="outline-button" onClick={addMember}><Plus size={14}/> افزودن عضو</button></div>
      <div className="td-members">{(committee.members||[]).map((m:Member,i:number)=><div className="td-member" key={i}>
        <input aria-label="نام عضو" placeholder="نام و نام خانوادگی" value={m.name} onChange={e=>updateMember(i,"name",e.target.value)}/>
        <input aria-label="سمت عضو" placeholder="سمت" value={m.title} onChange={e=>updateMember(i,"title",e.target.value)}/>
        <label><input type="checkbox" checked={!!m.voting} onChange={e=>updateMember(i,"voting",e.target.checked)}/> حق رأی</label>
        <label><input type="checkbox" checked={!!m.present} onChange={e=>updateMember(i,"present",e.target.checked)}/> حاضر</label>
      </div>)}</div>
      <div className="td-quorum"><b>کنترل نصاب جلسه:</b> {presentVoting} از {votingMembers.length} عضو دارای حق رأی حاضر هستند. <strong className={quorumMet?"ok":"warn"}>{quorumMet?"نصاب اکثریت برقرار است":"نصاب اکثریت برقرار نیست"}</strong></div>
      <label className="td-wide">قاعده نصاب و رأی‌گیری<input value={committee.quorum_rule||""} onChange={e=>updateCommittee("quorum_rule",e.target.value)}/></label>
      <div className="td-grid">
        <label>شماره جلسه<input value={committee.meeting_no||""} onChange={e=>updateCommittee("meeting_no",e.target.value)}/></label>
        <label>تاریخ جلسه<PersianDatePicker value={committee.meeting_date||""} onChange={v=>updateCommittee("meeting_date",v)}/></label>
        <label>محل تشکیل جلسه<input value={committee.location||""} onChange={e=>updateCommittee("location",e.target.value)}/></label>
      </div>
      <label className="td-wide">دستور جلسه<textarea rows={2} value={committee.agenda||""} onChange={e=>updateCommittee("agenda",e.target.value)}/></label>
      <label className="td-wide">مذاکرات و توضیحات جلسه<textarea rows={3} value={committee.discussion||""} onChange={e=>updateCommittee("discussion",e.target.value)}/></label>
      <div className="td-grid">
        <label>نتیجه رأی‌گیری<input value={committee.vote_result||""} onChange={e=>updateCommittee("vote_result",e.target.value)} placeholder="مثلاً ۴ موافق، ۱ مخالف، صفر ممتنع"/></label>
        <label>پیمانکار منتخب / برنده<input value={committee.winner||""} onChange={e=>updateCommittee("winner",e.target.value)}/></label>
        <label>مبلغ پیشنهاد برنده (ریال)<input inputMode="numeric" value={committee.winner_price?faNum(parseAmount(committee.winner_price)):""} onChange={e=>updateCommittee("winner_price",String(parseAmount(e.target.value)))} /></label>
      </div>
      <label className="td-wide">متن مصوبه و تصمیم نهایی<textarea rows={4} value={committee.decision||""} onChange={e=>updateCommittee("decision",e.target.value)}/></label>
      <div className="td-technical"><b>ترکیب کمیته فنی و بازرگانی</b><small>اعضای پیشنهادی فایل راهنما. هر نفر را در یک خط وارد کن.</small><textarea rows={5} value={(committee.technical_members||DEFAULT_TECHNICAL).join("\n")} onChange={e=>updateCommittee("technical_members",toLines(e.target.value))}/></div>
      <div className="td-actions"><button className="primary" type="button" disabled={!canUpdate||saving} onClick={saveAll}><Save size={15}/>{saving?"در حال ذخیره...":"ذخیره اطلاعات کمیسیون"}</button></div>
    </section>

    <section className="td-card">
      <div className="td-card-head"><div><b>فونت اسناد PDF</b><small>فونت B Nazanin از فایل راهنمای ارسالی استخراج شده است. برای تعبیه در PDF، فایل فونت را یک‌بار در این پرونده بارگذاری کن.</small></div><span className={"td-chip "+(fontUrl?"success":"warning")}>{fontUrl?"فونت آماده است":"فونت بارگذاری نشده"}</span></div>
      <label className="td-font-upload"><Upload size={16}/>{uploadingFont?"در حال بارگذاری فونت...":"بارگذاری فایل B Nazanin (TTF)"}<input type="file" accept=".ttf,.otf" disabled={!canUpdate||uploadingFont} onChange={e=>{const f=e.target.files?.[0];if(f)void uploadFont(f);e.target.value="";}}/></label>
      {fontPath&&<small className="td-font-note">فونت این پرونده در فضای خصوصی شرکت ذخیره شده است.</small>}
    </section>

    <section className="td-card">
      <div className="td-card-head"><div><b>تولید خودکار اسناد مناقصه</b><small>اطلاعات پایه مناقصه، مشخصات شرکت و داده‌های کمیسیون در پیش‌نویس‌ها درج می‌شوند. متن هر سند قابل اصلاح است.</small></div><button className="primary" type="button" onClick={generateDocs}><FileText size={15}/> {docs.length?"بازسازی پیش‌نویس‌ها":"ساخت ۹ پیش‌نویس"}</button></div>
      {docs.length===0?<div className="td-empty">هنوز پیش‌نویسی ساخته نشده است. ابتدا اطلاعات پایه و کمیسیون را ذخیره و سپس اسناد را تولید کن.</div>:<>
        <div className="td-doc-layout">
          <div className="td-doc-list">{docs.map(d=><button type="button" key={d.id} className={activeDoc===d.id?"active":""} onClick={()=>setActiveDoc(d.id)}><FileText size={15}/>{d.title}</button>)}</div>
          <div className="td-doc-editor">{docs.filter(d=>d.id===activeDoc).map(d=><div key={d.id}><div className="td-doc-title"><b>{d.title}</b><button type="button" className="outline-button" onClick={()=>printDocuments([d])} disabled={!fontUrl}><Download size={14}/> PDF همین سند</button></div><textarea rows={22} value={d.content} onChange={e=>updateDoc(d.id,e.target.value)}/></div>)}</div>
        </div>
        <div className="td-actions"><button className="primary" type="button" onClick={saveAll} disabled={!canUpdate||saving}><Save size={15}/> ذخیره متن اسناد</button><button type="button" className="outline-button" onClick={()=>printDocuments(docs)} disabled={!fontUrl}><Download size={15}/> خروجی PDF همه اسناد</button></div>
      </>}
      {!fontUrl&&<small className="td-font-note">خروجی PDF تا زمان بارگذاری فونت B Nazanin غیرفعال است تا فونت گزارش‌ها ناقص یا جایگزین نشود.</small>}
    </section>
  </div>;
}
