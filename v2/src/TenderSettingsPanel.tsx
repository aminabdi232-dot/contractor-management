import {useEffect,useState} from "react";
import {ArrowRight,BookOpen,CheckCircle2,Plus,Save,Trash2,Settings2} from "lucide-react";
import {supabase} from "./supabase";
import {digits,formerThresholds,validThresholds} from "./tenderPolicy";
import {normalizeSettings,serializeSettings,settingsReady,type TenderSettings,type Signatory,type CommissionMember,type BoardMember} from "./tenderSettings";
type Props={companyId:string;canManage:boolean;notify:(m:string)=>void;onBack:()=>void};
const fa=(value:string)=>digits(value).replace(/\B(?=(\d{3})+(?!\d))/g,"٬").replace(/[0-9]/g,d=>"۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
export function TenderSettingsPanel({companyId,canManage,notify,onBack}:Props){
 const [settings,setSettings]=useState<TenderSettings>(()=>normalizeSettings({}));
 const [loaded,setLoaded]=useState(false),[error,setError]=useState(""),[previous,setPrevious]=useState<any>(null);
 const [saving,setSaving]=useState(false),[changed,setChanged]=useState(false),[tab,setTab]=useState<"rules"|"signatures"|"committee">("rules");
 const update=(patch:Partial<TenderSettings>)=>{setSettings(s=>({...s,...patch}));setChanged(true);};
 const load=async()=>{setError("");setLoaded(false);const {data,error}=await supabase.from("company_tender_settings").select("settings,updated_at").eq("company_id",companyId).maybeSingle();if(error){setError(error.message);return;}setPrevious(data);setSettings(normalizeSettings(data?.settings,data?.updated_at||""));setChanged(false);setLoaded(true);};
 useEffect(()=>{void load()},[companyId]);
 async function save(){
  if(!canManage||saving||!loaded)return;
  if(settings.confirmed&&!validThresholds(settings.thresholds)){notify("مرجع مصوب و نصاب‌های عددی به ترتیب صعودی را تکمیل کن.");setTab("rules");return;}
  setSaving(true);try{
   const revision=new Date().toISOString(),payload={settings:serializeSettings(settings,previous?.settings||{},revision),updated_at:revision};
   const response=previous?await supabase.from("company_tender_settings").update(payload).eq("company_id",companyId).eq("updated_at",previous.updated_at).select("settings,updated_at").maybeSingle():await supabase.from("company_tender_settings").insert({...payload,company_id:companyId}).select("settings,updated_at").single();
   if(response.error||!response.data)throw response.error||new Error("تنظیمات همزمان تغییر کرده‌اند؛ پیش از ذخیره مجدد آخرین نسخه را دریافت کن.");
   setPrevious(response.data);setSettings(normalizeSettings(response.data.settings,response.data.updated_at));setChanged(false);notify(settingsReady(settings)?"تنظیمات دائمی معاملات شرکت ذخیره شد.":"تنظیمات شرکت ذخیره شد؛ مسیر آیین‌نامه‌ای تا تأیید نصاب فعال نمی‌شود.");
  }catch(e:any){notify("ذخیره تنظیمات انجام نشد: "+e.message);}finally{setSaving(false);}
 }
 const edit=canManage&&loaded&&!saving;
 const changeSigner=(i:number,k:keyof Signatory,v:string)=>update({signatories:settings.signatories.map((m,n)=>i===n?{...m,[k]:v}:m)});
 const changeMember=(i:number,k:keyof CommissionMember,v:string|boolean)=>update({commission_members:settings.commission_members.map((m,n)=>i===n?{...m,[k]:v}:m)});
 const changeBoard=(i:number,k:keyof BoardMember,v:string)=>update({board_members:settings.board_members.map((m,n)=>i===n?{...m,[k]:v}:m)});
 const back=()=>{if(!changed||window.confirm("تغییرات ذخیره‌نشده تنظیمات کنار گذاشته شوند؟"))onBack();};
 return <div className="tender-settings tender-workspace" dir="rtl">
  <div className="tender-workspace-head"><div><div className="eyebrow">تنظیمات دائمی شرکت</div><h2><Settings2 size={22}/> آیین‌نامه و تنظیمات معاملات</h2><p>در پرونده‌های جدید به‌صورت خودکار از آخرین تنظیمات مصوب استفاده می‌شود؛ پرونده‌های پیشین تغییر نمی‌کنند.</p></div><div className="tender-head-actions"><button className="outline-button" onClick={back}><ArrowRight size={16}/> بازگشت به مناقصات</button>{canManage&&<button className="primary" disabled={!loaded||saving||!changed} onClick={()=>void save()}><Save size={16}/> {saving?"در حال ذخیره...":"ذخیره تنظیمات شرکت"}</button>}</div></div>
  {error?<div className="section-error">دریافت تنظیمات ناموفق بود. <button className="outline-button" onClick={()=>void load()}>تلاش دوباره</button></div>:!loaded?<div className="tender-empty">در حال دریافت تنظیمات شرکت...</div>:<>
  <div className="settings-state"><span className={settingsReady(settings)?"settings-ok":"settings-warn"}>{settingsReady(settings)?<><CheckCircle2 size={16}/> نصاب مصوب تأیید شده است</>:"نصاب مصوب هنوز تأیید نشده است"}</span>{!canManage&&<span>فقط مدیر مجاز شرکت می‌تواند تنظیمات را تغییر دهد.</span>}{changed&&<span>تغییرات ذخیره نشده</span>}</div>
  <div className="tender-tabs settings-tabs"><button className={tab==="rules"?"active":""} onClick={()=>setTab("rules")}>آیین‌نامه و نصاب معاملات</button><button className={tab==="signatures"?"active":""} onClick={()=>setTab("signatures")}>صاحبان امضا</button><button className={tab==="committee"?"active":""} onClick={()=>setTab("committee")}>اعضای کمیسیون و مراجع تصویب</button></div>
  <fieldset disabled={!edit} className="settings-fields">
   {tab==="rules"?<>
    <section className="policy-block settings-block"><h3>۱. حدود مصوب معاملات (ریال)</h3><p>پس از ورود برآورد، سامانه طبقه و روش مجاز را از این حدود مشخص می‌کند.</p>
     <label>مرجع / شماره و تاریخ مصوبه نصاب‌ها *<input value={settings.thresholds.basis} onChange={e=>update({thresholds:{...settings.thresholds,basis:e.target.value},confirmed:false})} placeholder="شماره مصوبه، سال و تاریخ اجرا"/></label>
     <div className="policy-grid">{(["small","medium","major"] as const).map((key,i)=><label key={key}>حداکثر معامله {["کوچک","متوسط","عمده"][i]} (ریال) *<input inputMode="numeric" value={fa(settings.thresholds[key])} onChange={e=>update({thresholds:{...settings.thresholds,[key]:digits(e.target.value).replace(/[^0-9]/g,"")},confirmed:false})}/></label>)}</div>
     <div className="settings-classes"><span>کوچک: تا حد اول</span><span>متوسط: تا حد دوم</span><span>عمده: تا حد سوم</span><span>کلان: بالاتر از حد سوم</span></div>
     <button className="outline-button" type="button" onClick={()=>update({thresholds:{...formerThresholds},confirmed:false})}>وارد کردن نصاب‌های تاریخی راهنمای ۱۴۰۴ (نیازمند تأیید)</button>
     <label className="policy-check"><input type="checkbox" checked={settings.confirmed} disabled={!validThresholds(settings.thresholds)} onChange={e=>update({confirmed:e.target.checked})}/> نصاب‌های فوق را با مصوبه معتبر شرکت تطبیق داده‌ام و تأیید می‌کنم.</label>
    </section>
    <section className="policy-block settings-block"><h3><BookOpen size={18}/> ۲. متن آیین‌نامه معاملات</h3><label>متن کامل و مواد آیین‌نامه مصوب<textarea rows={13} value={settings.regulation_text} onChange={e=>update({regulation_text:e.target.value})} placeholder="متن آیین‌نامه داخلی، اصلاحیه‌ها و شرایط مصوب را وارد یا جای‌گذاری کنید."/></label><p>متن به‌عنوان مرجع قابل ویرایش در پرونده ذخیره می‌شود. تغییر متن به تنهایی قواعد برنامه‌ریزی‌شده را تغییر نمی‌دهد؛ حدود عددی از بخش بالا اعمال می‌شوند.</p></section>
   </>:tab==="signatures"?<section className="policy-block settings-block"><div className="settings-section-head"><h3>صاحبان امضای مجاز</h3><button type="button" className="outline-button" onClick={()=>update({signatories:[...settings.signatories,{name:"",title:"",authority:""}]})}><Plus size={16}/> افزودن صاحب امضا</button></div><p>نام، سمت و حدود اختیار امضای هر شخص مطابق آخرین مصوبه یا معرفی‌نامه شرکت ثبت شود.</p>
    {!settings.signatories.length&&<p>هنوز صاحب امضایی ثبت نشده است.</p>}
    {settings.signatories.map((m,i)=><div key={i} className="settings-person"><label>نام و نام خانوادگی<input value={m.name} onChange={e=>changeSigner(i,"name",e.target.value)}/></label><label>سمت<input value={m.title} onChange={e=>changeSigner(i,"title",e.target.value)}/></label><label>حدود اختیار / نوع امضا<input value={m.authority} onChange={e=>changeSigner(i,"authority",e.target.value)}/></label><button type="button" aria-label="حذف صاحب امضا" className="danger-outline" onClick={()=>update({signatories:settings.signatories.filter((_,n)=>n!==i)})}><Trash2 size={16}/></button></div>)}
   </section>:<>
    <section className="policy-block settings-block"><div className="settings-section-head"><h3>اعضای کمیسیون معاملات</h3><button type="button" className="outline-button" onClick={()=>update({commission_members:[...settings.commission_members,{name:"",title:"",voting:true}]})}><Plus size={16}/> افزودن عضو کمیسیون</button></div>
     {!settings.commission_members.length&&<p>هنوز عضوی ثبت نشده است.</p>}
     {settings.commission_members.map((m,i)=><div key={i} className="settings-person"><label>نام و نام خانوادگی<input value={m.name} onChange={e=>changeMember(i,"name",e.target.value)}/></label><label>سمت / نقش در کمیسیون<input value={m.title} onChange={e=>changeMember(i,"title",e.target.value)}/></label><label className="policy-check"><input type="checkbox" checked={m.voting} onChange={e=>changeMember(i,"voting",e.target.checked)}/> حق رأی</label><button type="button" aria-label="حذف عضو کمیسیون" className="danger-outline" onClick={()=>update({commission_members:settings.commission_members.filter((_,n)=>n!==i)})}><Trash2 size={16}/></button></div>)}
     <label>ضابطه رسمیت جلسه و رأی‌گیری (مرجع متنی)<textarea rows={3} value={settings.quorum_rule} onChange={e=>update({quorum_rule:e.target.value})}/></label><p>کنترل عددی موجود بر اساس اکثریت اعضای دارای حق رأی و ثبت دعوت انجام می‌شود؛ درج متن متفاوت جایگزین بررسی شرایط واقعی رأی‌گیری نیست.</p>
    </section>
    <section className="policy-block settings-block"><div className="settings-section-head"><h3>اعضای هیئت‌مدیره</h3><button type="button" className="outline-button" onClick={()=>update({board_members:[...settings.board_members,{name:"",title:""}]})}><Plus size={16}/> افزودن عضو</button></div>{settings.board_members.map((m,i)=><div key={i} className="settings-person settings-board"><label>نام و نام خانوادگی<input value={m.name} onChange={e=>changeBoard(i,"name",e.target.value)}/></label><label>سمت<input value={m.title} onChange={e=>changeBoard(i,"title",e.target.value)}/></label><button type="button" aria-label="حذف عضو هیئت‌مدیره" className="danger-outline" onClick={()=>update({board_members:settings.board_members.filter((_,n)=>n!==i)})}><Trash2 size={16}/></button></div>)}</section>
    <section className="policy-block settings-block"><h3>کمیته فنی و بازرگانی</h3><label>نام و سمت هر عضو در یک خط<textarea rows={5} value={settings.technical_members.join("\n")} onChange={e=>update({technical_members:e.target.value.split(/\r?\n/)})}/></label></section>
   </>}
  </fieldset>
  {canManage&&<div className="tender-workspace-foot"><span>{changed?"پس از ذخیره در پرونده‌های جدید اعمال می‌شود.":"تنظیمات ذخیره‌شده شرکت"}</span><button className="primary" disabled={saving||!changed} onClick={()=>void save()}><Save size={16}/> ذخیره تنظیمات شرکت</button></div>}
  </>}
 </div>
}
