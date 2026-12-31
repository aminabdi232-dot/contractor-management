import {useEffect,useState} from "react";
import {ArrowLeft,CheckCircle2,ShieldCheck,Settings2} from "lucide-react";
import {supabase} from "./supabase";
import {PersianDatePicker,formatJalaliDate} from "./PersianDatePicker";
import {allowedMethods,authorityFor,classify,digits,exceptionReasons,methodLabels,minimumDays,policyErrors,recommendedMethod,transactionLabels,workTypes,type TenderPolicy,type PolicyMethod} from "./tenderPolicy";
import {fillCompanyPolicy,normalizeSettings,settingsReady,signerSummary} from "./tenderSettings";
type Props={companyId:string;policy:TenderPolicy;change:(p:TenderPolicy)=>void;form:Record<string,string>;role:"issuing"|"participating";disabled:boolean;locked:boolean;phase:"route"|"requirements";refreshCompany:boolean;onAmountChange:(amount:string)=>void;onContinue:()=>void;onSettings:()=>void;onDeadlineChange:(date:string)=>void;notify:(s:string)=>void};
const fa=(s:string)=>digits(s).replace(/\B(?=(\d{3})+(?!\d))/g,"٬").replace(/[0-9]/g,d=>"۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
export function TenderPolicyIntake({companyId,policy,change,form,role,disabled,locked,phase,refreshCompany,onAmountChange,onContinue,onSettings,onDeadlineChange}:Props){
 const [state,setState]=useState<"loading"|"ready"|"missing"|"error">("loading");
 const patch=(p:Partial<TenderPolicy>)=>change({...policy,...p});
 const category=classify(form.estimated_amount,policy.thresholds),methods=allowedMethods(category),suggested=recommendedMethod(category);
 const tender=["public","limited"].includes(policy.method);
 const special=["limited","few-quotes","waiver","exempt"].includes(policy.method);
 const errors=policyErrors(policy,form,role),edit=disabled||locked;
 useEffect(()=>{
  if(phase!=="route"||policy.mode!=="regulated"||locked||(!refreshCompany&&policy.confirmed)){setState(policy.confirmed?"ready":"missing");return;}
  let live=true;
  void(async()=>{setState("loading");const {data,error}=await supabase.from("company_tender_settings").select("settings,updated_at").eq("company_id",companyId).maybeSingle();if(!live)return;
   if(error){setState("error");return;}const next=normalizeSettings(data?.settings,data?.updated_at||"");
   if(!settingsReady(next)){if(refreshCompany&&policy.confirmed)patch({confirmed:false});setState("missing");return;}
   change(fillCompanyPolicy(policy,next));setState("ready");
  })();return()=>{live=false};
 },[companyId,phase,policy.mode,locked,refreshCompany]);
 useEffect(()=>{
  if(phase!=="route"||policy.mode!=="regulated"||locked||!policy.confirmed)return;
  if(!methods.includes(policy.method as PolicyMethod)&&policy.method!==suggested)patch({method:suggested,exception_reason:"",justification:"",contract_needed:suggested==="contract"});
 },[category,phase,policy.confirmed,policy.method,locked]);
 if(policy.mode==="free")return <section className="policy-intake wide"><div className="policy-heading"><ShieldCheck size={20}/><div><b>خارج از مسیر آیین‌نامه داخلی</b><p>انتخاب نوع معامله آزاد است؛ الزامات قانونی لازم‌الاجرا همچنان باید رعایت شوند.</p></div></div><label>مبنای انتخاب این مسیر (اختیاری)<textarea disabled={disabled} rows={2} value={policy.exclusion_reason} onChange={e=>patch({exclusion_reason:e.target.value})}/></label></section>;
 if(phase==="route")return <section className="policy-intake wide" aria-label="تعیین مبلغ و روش معامله">
  <div className="policy-heading"><ShieldCheck size={24}/><div><b>۱. برآورد اولیه و تعیین روش معامله</b><p>ابتدا مبلغ را وارد کن؛ سامانه طبق نصاب مصوب ذخیره‌شده، طبقه و روش مجاز را تعیین می‌کند.</p></div></div>
  <label className="tender-estimate-label">برآورد اولیه (ریال) *<input inputMode="numeric" aria-label="برآورد اولیه (ریال)" value={fa(form.estimated_amount)} disabled={edit} onChange={e=>onAmountChange(digits(e.target.value).replace(/[^0-9]/g,""))} placeholder="مبلغ برآورد را وارد کن"/></label>
  {(!policy.confirmed||state==="loading"||state==="error"||state==="missing")?<div className="policy-validation pending" role="status"><span>{state==="loading"?"در حال دریافت نصاب مصوب شرکت...":state==="error"?"دریافت تنظیمات ناموفق بود؛ ابتدا تنظیمات را بررسی کن.":"نصاب مصوب تأییدشده‌ای برای شرکت ثبت نشده است. قبل از ادامه آن را در تنظیمات ذخیره کن."}</span><button className="outline-button" onClick={onSettings}><Settings2 size={15}/> تنظیمات آیین‌نامه و نصاب</button></div>:<>
   <div className="policy-reference"><CheckCircle2 size={16}/><span>مبنای مصوب: <b>{policy.thresholds.basis}</b></span><button type="button" className="text-button" onClick={onSettings}>مشاهده تنظیمات شرکت</button></div>
   {!!category&&<div className="policy-route-result"><div><small>طبقه معامله</small><strong>{transactionLabels[category]}</strong></div><div><small>روش پیشنهادی</small><strong>{suggested?methodLabels[suggested]:"—"}</strong></div><div><small>مرجع تصویب</small><b>{authorityFor(category,policy.method||suggested)}</b></div></div>}
   {category&&<label>روش معامله *<select aria-label="روش معامله *" value={methods.includes(policy.method as PolicyMethod)?policy.method:""} disabled={edit} onChange={e=>patch({method:e.target.value as TenderPolicy["method"],exception_reason:"",justification:"",contract_needed:e.target.value==="contract"})}><option value="">انتخاب روش مجاز</option>{methods.map(m=><option key={m} value={m}>{methodLabels[m]}{m===suggested?" (پیشنهادی)":""}</option>)}</select></label>}
   {category&&<button className="primary policy-next" type="button" disabled={edit||!methods.includes(policy.method as PolicyMethod)} onClick={onContinue}>ادامه و تکمیل اطلاعات لازم <ArrowLeft size={16}/></button>}
  </>}
 </section>;
 return <section className="policy-intake wide" aria-label="گردش اجباری آیین‌نامه معاملات">
  <div className="policy-heading"><ShieldCheck size={22}/><div><b>۳. موارد الزامی روش انتخاب‌شده</b><p>{locked?"مبنای مصوب و اطلاعات این پرونده حفظ شده است.":"فقط مستندات و شرایط مربوط به روش انتخاب‌شده را تکمیل کن."}</p></div></div>
  {special&&<div className="policy-block"><h3>توجیه روش خاص</h3><label>توجیه و مرجع مستند روش انتخاب‌شده *<textarea disabled={edit} rows={3} value={policy.justification} onChange={e=>patch({justification:e.target.value})}/></label>{policy.method==="exempt"&&<label>مورد عدم الزام *<select disabled={edit} value={policy.exception_reason} onChange={e=>patch({exception_reason:e.target.value})}><option value="">انتخاب کنید</option>{Object.entries(exceptionReasons).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>}</div>}
  <div className="policy-block"><h3>درخواست و تأیید اولیه</h3><div className="policy-grid">
   <label>{role==="issuing"?"واحد درخواست‌کننده":"واحد مسئول پیشنهاد"} *<input disabled={edit} value={policy.requesting_unit} onChange={e=>patch({requesting_unit:e.target.value})}/></label>
   <label>{role==="issuing"?"شماره درخواست خرید / کار":"شماره آگهی یا دعوت‌نامه"} *<input disabled={edit} value={policy.request_reference} onChange={e=>patch({request_reference:e.target.value})}/></label>
   <label>مستند برآورد، متره یا تحقیق قیمت *<input disabled={edit} value={policy.estimate_reference} onChange={e=>patch({estimate_reference:e.target.value})} placeholder="شماره، تاریخ یا مرجع مدرک"/></label>
   <label>{role==="issuing"?"تأیید تأمین اعتبار":"بررسی منابع و امکان شرکت"} *<input disabled={edit} value={policy.budget_reference} onChange={e=>patch({budget_reference:e.target.value})}/></label>
   <label>{role==="issuing"?"تأیید مقام واحد متقاضی":"تأیید مسئول تصمیم‌گیر شرکت"} *<input disabled={edit} value={policy.request_approval} onChange={e=>patch({request_approval:e.target.value})} placeholder="نام، سمت، شماره و تاریخ تأیید"/></label>
  </div></div>
  {tender&&<div className="policy-block"><h3>شرایط برگزاری و تقویم</h3><div className="policy-grid">
   <label>روش ارزیابی<select disabled={edit} value={policy.evaluation} onChange={e=>patch({evaluation:e.target.value as "one"|"two"})}><option value="one">تک‌مرحله‌ای</option><option value="two">دو‌مرحله‌ای</option></select></label>
   <label>نوع کار *<select disabled={edit} value={policy.work_type} onChange={e=>patch({work_type:e.target.value})}><option value="">انتخاب کنید</option>{Object.entries(workTypes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
   <label>تاریخ فراخوان یا دعوت *{edit?<input readOnly value={formatJalaliDate(policy.notice_date)}/>:<PersianDatePicker value={policy.notice_date} onChange={v=>patch({notice_date:v})}/>}</label>
   <label>مهلت نهایی دریافت پیشنهاد *{edit?<input readOnly value={formatJalaliDate(form.submission_deadline)}/>:<PersianDatePicker value={form.submission_deadline||""} onChange={onDeadlineChange}/>}</label>
  </div>{policy.work_type&&<p>حداقل فاصله طبق قواعد فعلی راهنمای شرکت: {minimumDays(policy.work_type).toLocaleString("fa-IR")} روز.</p>}</div>}
  {["quotes","few-quotes"].includes(policy.method)&&<label className="policy-check"><input type="checkbox" disabled={edit} checked={policy.contract_needed} onChange={e=>patch({contract_needed:e.target.checked})}/> قرارداد کتبی لازم است.</label>}
  <div className="policy-result"><b>مرجع تصویب: {authorityFor(category,policy.method)}</b>{signerSummary(policy.configuration)&&<span>صاحبان امضا طبق مصوبه: {signerSummary(policy.configuration)}</span>}</div>
  {policy.configuration?.regulation_text&&<details className="policy-regulation-reference"><summary>مشاهده متن آیین‌نامه ذخیره‌شده برای این پرونده</summary><p>{policy.configuration.regulation_text}</p></details>}
  {!locked&&<div role="status" className={"policy-validation "+(errors.length?"pending":"complete")}>{errors.length?<><b>موارد لازم برای ادامه:</b><span>{errors.join("، ")}</span></>:<><CheckCircle2 size={18}/><b>اطلاعات الزامی کامل است؛ پرونده را ذخیره کن تا مراحل انجام معامله باز شود.</b></>}</div>}
 </section>;
}
