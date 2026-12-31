import {useEffect,useState} from "react";
import {CheckCircle2,ShieldCheck,Save} from "lucide-react";
import {supabase} from "./supabase";
import {PersianDatePicker} from "./PersianDatePicker";
import {allowedMethods,authorityFor,classify,digits,exceptionReasons,formerThresholds,methodLabels,minimumDays,policyErrors,transactionLabels,validThresholds,workTypes,type TenderPolicy,type Thresholds} from "./tenderPolicy";
type Props={companyId:string;policy:TenderPolicy;change:(p:TenderPolicy)=>void;form:Record<string,string>;role:"issuing"|"participating";canManageDefaults:boolean;disabled:boolean;locked:boolean;notify:(s:string)=>void};
const fa=(s:string)=>digits(s).replace(/\B(?=(\d{3})+(?!\d))/g,"٬").replace(/[0-9]/g,d=>"۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
export function TenderPolicyIntake({companyId,policy,change,form,role,canManageDefaults,disabled,locked,notify}:Props){
 const [settingsState,setSettingsState]=useState<"loading"|"ready"|"error">("loading");
 const [saving,setSaving]=useState(false),[companyThresholds,setCompanyThresholds]=useState<Thresholds|null>(null);
 useEffect(()=>{
  if(policy.mode!=="regulated"||locked){setSettingsState("ready");return;}
  let live=true;
  void (async()=>{const {data,error}=await supabase.from("company_tender_settings").select("settings").eq("company_id",companyId).maybeSingle();if(!live)return;
   if(error){setSettingsState("error");return;}
   setSettingsState("ready");const s=data?.settings||{},raw=s.thresholds;
   const next:Thresholds={basis:String(raw?.basis||""),small:String(raw?.small||""),medium:String(raw?.medium||""),major:String(raw?.major||"")};
   if(s.transaction_policy_confirmed===true&&validThresholds(next))setCompanyThresholds(next);
  })();return()=>{live=false};
 },[companyId,policy.mode,locked]);
 const patch=(p:Partial<TenderPolicy>)=>change({...policy,...p});
 const category=classify(form.estimated_amount,policy.thresholds);
 const methods=allowedMethods(category);
 const tender=["public","limited"].includes(policy.method);
 const special=["limited","few-quotes","waiver","exempt"].includes(policy.method);
 const errors=policyErrors(policy,form,role);
 const edit=disabled||locked,thresholdEdit=edit||!canManageDefaults;
 const setThreshold=(key:keyof Thresholds,value:string)=>patch({thresholds:{...policy.thresholds,[key]:key==="basis"?value:digits(value).replace(/[^0-9]/g,"")},confirmed:false,method:""});
 async function saveDefaults(){
  if(!canManageDefaults||disabled||locked||saving||!validThresholds(policy.thresholds)||!policy.confirmed)return;
  setSaving(true);try{
   const {data,error}=await supabase.from("company_tender_settings").select("settings,updated_at").eq("company_id",companyId).maybeSingle();if(error)throw error;
   const thresholds={basis:policy.thresholds.basis,small:Number(digits(policy.thresholds.small)),medium:Number(digits(policy.thresholds.medium)),major:Number(digits(policy.thresholds.major))};
   const settings={...(data?.settings||{}),thresholds,transaction_policy_confirmed:true};
   const result=data?await supabase.from("company_tender_settings").update({settings,updated_at:new Date().toISOString()}).eq("company_id",companyId).eq("updated_at",data.updated_at).select("company_id").maybeSingle():await supabase.from("company_tender_settings").insert({company_id:companyId,settings}).select("company_id").single();
   if(result.error||!result.data)throw result.error||new Error("تنظیمات همزمان تغییر کرده‌اند؛ دوباره تلاش کن.");
   setCompanyThresholds(policy.thresholds);notify("نصاب‌های تأییدشده به عنوان پیش‌فرض شرکت ذخیره شد.");
  }catch(e:any){notify("ذخیره نصاب‌ها انجام نشد: "+e.message);}finally{setSaving(false);}
 }
 if(policy.mode==="free")return <section className="policy-intake wide"><div className="policy-heading"><ShieldCheck size={20}/><div><b>خارج از مسیر آیین‌نامه داخلی</b><p>نوع مناقصه را آزادانه انتخاب کن. قوانین و الزامات لازم‌الاجرا همچنان باید رعایت شوند.</p></div></div><label>مبنای انتخاب این مسیر (اختیاری)<textarea disabled={disabled} rows={2} value={policy.exclusion_reason} onChange={e=>patch({exclusion_reason:e.target.value})}/></label></section>;
 return <section className="policy-intake wide" aria-label="گردش اجباری آیین‌نامه معاملات">
  <div className="policy-heading"><ShieldCheck size={22}/><div><b>تعیین مسیر طبق آیین‌نامه معاملات</b><p>{locked?"مسیر، نصاب و اطلاعات اولیه ثبت‌شده برای این پرونده حفظ می‌شوند.":role==="participating"?"مبنای مقررات برگزارکننده یا مرجع حاکم بر این پرونده را ثبت کن؛ قواعد داخلی شرکت خودکار به کارفرما تسری نمی‌یابد.":"پیش از ثبت پرونده، نصاب، برآورد، مستند درخواست و روش مجاز معامله را تکمیل کن."}</p></div></div>
  <div className="policy-block"><h3>نصاب و طبقه معامله</h3>
   {!locked&&<div className="policy-tools">{companyThresholds&&<button type="button" className="outline-button" disabled={edit} onClick={()=>patch({thresholds:{...companyThresholds},confirmed:true,method:""})}>استفاده از نصاب تأییدشده شرکت</button>}{canManageDefaults&&<button type="button" className="text-button" disabled={edit} onClick={()=>{let next=formerThresholds;try{const x=JSON.parse(localStorage.getItem("fgf-transaction-guide-v2")||"null");if(Array.isArray(x?.caps)&&x.caps.length===3)next={basis:String(x.basis||"تنظیمات قبلی راهنما"),small:String(x.caps[0]),medium:String(x.caps[1]),major:String(x.caps[2])};}catch{}patch({thresholds:{...next},confirmed:false,method:""});}}>وارد کردن نصاب‌های راهنمای قبلی</button>}</div>}
   {!locked&&settingsState==="error"&&<p role="alert">تنظیمات پیش‌فرض شرکت دریافت نشد؛ فقط مدیر مجاز می‌تواند نصاب پرونده را طبق مصوبه تکمیل کند.</p>}
   {!locked&&settingsState==="loading"&&<p role="status">در حال دریافت نصاب شرکت…</p>}
   {!locked&&!canManageDefaults&&!companyThresholds&&!policy.confirmed&&<p role="alert">ابتدا مدیر شرکت باید نصاب و مبنای مصوب را تأیید و ذخیره کند.</p>}
   <label>مرجع، شماره و سال مصوبه نصاب‌ها *<input value={policy.thresholds.basis} disabled={thresholdEdit} onChange={e=>setThreshold("basis",e.target.value)} placeholder="مثلاً شماره و تاریخ آیین‌نامه مصوب"/></label>
   <div className="policy-grid">{(["small","medium","major"] as const).map((k,i)=><label key={k}>حداکثر معامله {["کوچک","متوسط","عمده"][i]} (ریال) *<input inputMode="numeric" disabled={thresholdEdit} value={fa(policy.thresholds[k])} onChange={e=>setThreshold(k,e.target.value)}/></label>)}</div>
   <label className="policy-check"><input type="checkbox" disabled={thresholdEdit||!validThresholds(policy.thresholds)} checked={policy.confirmed} onChange={e=>patch({confirmed:e.target.checked})}/> نصاب‌ها با متن مصوب قابل اعمال بر این معامله تطبیق داده و تأیید شده‌اند.</label>
   {!locked&&canManageDefaults&&<button type="button" className="outline-button" disabled={disabled||saving||!policy.confirmed||!validThresholds(policy.thresholds)} onClick={()=>void saveDefaults()}><Save size={15}/> ذخیره به‌عنوان نصاب شرکت</button>}
   <div className="policy-result"><b>طبقه معامله: {transactionLabels[category]||"پس از تکمیل برآورد و نصاب"}</b>{category&&<span>{authorityFor(category,policy.method)}</span>}</div>
  </div>
  <div className="policy-block"><h3>درخواست و تأیید اولیه</h3><div className="policy-grid">
   <label>{role==="issuing"?"واحد درخواست‌کننده":"واحد مسئول پیشنهاد"} *<input disabled={edit} value={policy.requesting_unit} onChange={e=>patch({requesting_unit:e.target.value})}/></label>
   <label>{role==="issuing"?"شماره درخواست خرید / کار":"شماره آگهی یا دعوت‌نامه"} *<input disabled={edit} value={policy.request_reference} onChange={e=>patch({request_reference:e.target.value})}/></label>
   <label>مستند برآورد، متره یا تحقیق قیمت *<input disabled={edit} value={policy.estimate_reference} onChange={e=>patch({estimate_reference:e.target.value})} placeholder="شماره، تاریخ یا مرجع مدرک"/></label>
   <label>{role==="issuing"?"تأیید تأمین اعتبار":"بررسی منابع و امکان شرکت"} *<input disabled={edit} value={policy.budget_reference} onChange={e=>patch({budget_reference:e.target.value})}/></label>
   <label>{role==="issuing"?"تأیید مقام واحد متقاضی":"تأیید مسئول تصمیم‌گیر شرکت"} *<input disabled={edit} value={policy.request_approval} onChange={e=>patch({request_approval:e.target.value})} placeholder="نام، سمت، شماره و تاریخ تأیید"/></label>
  </div></div>
  <div className="policy-block"><h3>روش مجاز انجام معامله</h3>
   <label>روش معامله *<select aria-label="روش معامله *" value={methods.includes(policy.method as any)?policy.method:""} disabled={edit||!category||!policy.confirmed} onChange={e=>patch({method:e.target.value as TenderPolicy["method"],exception_reason:"",justification:"",contract_needed:e.target.value==="contract"})}><option value="">انتخاب روش مجاز</option>{methods.map(m=><option value={m} key={m}>{methodLabels[m]}</option>)}</select></label>
   {special&&<label>توجیه و مرجع مستند روش انتخاب‌شده *<textarea disabled={edit} rows={3} value={policy.justification} onChange={e=>patch({justification:e.target.value})}/></label>}
   {policy.method==="exempt"&&<label>مورد عدم الزام *<select disabled={edit} value={policy.exception_reason} onChange={e=>patch({exception_reason:e.target.value})}><option value="">انتخاب کنید</option>{Object.entries(exceptionReasons).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>}
   {tender&&<><div className="policy-grid">
    <label>روش ارزیابی<select disabled={edit} value={policy.evaluation} onChange={e=>patch({evaluation:e.target.value as "one"|"two"})}><option value="one">تک‌مرحله‌ای</option><option value="two">دو‌مرحله‌ای</option></select></label>
    <label>نوع کار *<select disabled={edit} value={policy.work_type} onChange={e=>patch({work_type:e.target.value})}><option value="">انتخاب کنید</option>{Object.entries(workTypes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label>تاریخ فراخوان یا دعوت *{edit?<input readOnly value={policy.notice_date}/>:<PersianDatePicker value={policy.notice_date} onChange={v=>patch({notice_date:v})}/>}</label>
   </div>{policy.work_type&&<p>حداقل فاصله طبق راهنمای داخلی فعلی: {minimumDays(policy.work_type).toLocaleString("fa-IR")} روز؛ مهلت نهایی پیشنهاد را در اطلاعات پایه درج کن.</p>}</>}
   {["quotes","few-quotes"].includes(policy.method)&&<label className="policy-check"><input type="checkbox" disabled={edit} checked={policy.contract_needed} onChange={e=>patch({contract_needed:e.target.checked})}/> قرارداد کتبی لازم است (برای موارد الزامی مقرر نیز انتخاب شود).</label>}
   {category&&policy.method&&<div className="policy-result"><b>مرجع تصویب: {authorityFor(category,policy.method)}</b><span>برای ادامه هر مرحله، مستند انجام و تأیید آن در پرونده ثبت می‌شود.</span></div>}
  </div>
  {!locked&&<div role="status" className={"policy-validation "+(errors.length?"pending":"complete")}>{errors.length?<><b>موارد لازم برای ادامه:</b><span>{errors.join("، ")}</span></>:<><CheckCircle2 size={18}/><b>اطلاعات الزامی کامل است؛ پرونده را ذخیره کن تا مراحل انجام معامله باز شود.</b></>}</div>}
 </section>;
}
