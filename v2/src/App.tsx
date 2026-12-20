import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  Activity, Archive, ArrowRight, BadgeCheck, BookOpen, Building2, Calculator, CalendarClock,
  CheckCircle2, ChevronDown, ClipboardList, FileCheck2, FileText, FolderKanban, Gauge,
  HardHat, Landmark, LayoutGrid, LogOut, Mail, Menu, Plus, Search, Settings, ShieldCheck,
  Users, Wallet, X, Wrench, BriefcaseBusiness, Handshake, ChartNoAxesCombined
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { supabase } from "./supabase";

type FieldType = "text" | "number" | "date" | "textarea" | "select";
type Field = { name: string; label: string; type?: FieldType; required?: boolean; options?: { value: string; label: string }[]; lookup?: "entities" | "projects" | "tenders" | "contracts" };
type ModuleDef = { id: string; title: string; desc: string; icon: LucideIcon; table?: string; fields?: Field[]; columns?: string[] };

const statusOptions = [
  { value: "planning", label: "در مرحله برنامه‌ریزی" }, { value: "active", label: "فعال" },
  { value: "paused", label: "متوقف" }, { value: "completed", label: "تکمیل‌شده" },
  { value: "cancelled", label: "لغوشده" }, { value: "archived", label: "بایگانی" }
];
const modules: ModuleDef[] = [
  { id: "projects", title: "مدیریت پروژه‌ها", desc: "پرونده پروژه، کارفرما، مشاور و وضعیت اجرا", icon: FolderKanban, table: "projects", columns: ["code","name","project_type","status","execution_location"], fields: [
    {name:"code",label:"کد پروژه"},{name:"name",label:"نام پروژه",required:true},{name:"project_type",label:"حوزه پروژه",type:"select",options:[{value:"building",label:"ساختمان و ابنیه"},{value:"road",label:"راه و زیرساخت"},{value:"mep",label:"تأسیسات"},{value:"oil_gas",label:"نفت و گاز"},{value:"power",label:"نیروگاه و انرژی"},{value:"industrial",label:"صنعتی"},{value:"general",label:"عمومی"}]},
    {name:"execution_location",label:"محل اجرای پروژه"},{name:"employer_entity_id",label:"کارفرما",type:"select",lookup:"entities"},{name:"consultant_entity_id",label:"مشاور",type:"select",lookup:"entities"},
    {name:"status",label:"وضعیت",type:"select",options:statusOptions},{name:"start_date",label:"تاریخ شروع",type:"date"},{name:"planned_end_date",label:"پایان برنامه‌ای",type:"date"},{name:"description",label:"شرح پروژه",type:"textarea"}
  ]},
  { id: "entities", title: "اشخاص و سازمان‌ها", desc: "بانک یکپارچه اشخاص، کارفرمایان، مشاوران و پیمانکاران", icon: Users, table: "entities", columns: ["entity_type","display_name","national_id","phone","email"], fields: [
    {name:"entity_type",label:"نوع موجودیت",type:"select",required:true,options:[{value:"organization",label:"سازمان / شرکت"},{value:"person",label:"شخص حقیقی"}]},
    {name:"display_name",label:"نام و نام خانوادگی / نام شرکت",required:true},{name:"first_name",label:"نام"},{name:"last_name",label:"نام خانوادگی"},
    {name:"national_id",label:"کد ملی"},{name:"registration_no",label:"شماره ثبت"},{name:"economic_code",label:"کد اقتصادی"},
    {name:"phone",label:"تلفن ثابت"},{name:"mobile",label:"تلفن همراه"},{name:"email",label:"ایمیل"},{name:"address",label:"نشانی",type:"textarea"},{name:"notes",label:"توضیحات",type:"textarea"}
  ]},
  { id: "tenders", title: "مناقصات", desc: "ثبت و پیگیری مناقصات مستقل یا مرتبط با پروژه", icon: ClipboardList, table: "tenders", columns: ["tender_no","title","tender_type","estimated_amount","submission_deadline","status"], fields: [
    {name:"tender_no",label:"شماره مناقصه"},{name:"title",label:"عنوان مناقصه",required:true},{name:"project_id",label:"پروژه مرتبط (اختیاری)",type:"select",lookup:"projects"},
    {name:"employer_entity_id",label:"کارفرما",type:"select",lookup:"entities"},{name:"tender_type",label:"نوع مناقصه"},
    {name:"submission_deadline",label:"مهلت ارائه پیشنهاد",type:"date"},{name:"estimated_amount",label:"برآورد اولیه",type:"number"},
    {name:"status",label:"وضعیت",type:"select",options:[{value:"draft",label:"پیش‌نویس"},{value:"preparing",label:"در حال تهیه پیشنهاد"},{value:"submitted",label:"پیشنهاد ارائه‌شده"},{value:"won",label:"برنده"},{value:"lost",label:"بازنده"},{value:"cancelled",label:"لغوشده"},{value:"converted",label:"متصل به قرارداد"}]},{name:"notes",label:"توضیحات",type:"textarea"}
  ]},
  { id: "contracts", title: "قراردادها", desc: "قراردادهای اصلی، جزء و واگذاری‌های چندسطحی", icon: Handshake, table: "contracts", columns: ["contract_no","title","contract_kind","contract_amount","start_date","status"], fields: [
    {name:"contract_no",label:"شماره قرارداد"},{name:"title",label:"موضوع قرارداد",required:true},{name:"contract_kind",label:"نوع قرارداد",type:"select",options:[{value:"main",label:"قرارداد اصلی"},{value:"subcontract",label:"پیمان جزء"},{value:"secondary_subcontract",label:"واگذاری فرعی"},{value:"supply",label:"تأمین کالا"},{value:"consultancy",label:"مشاوره"},{value:"other",label:"سایر"}]},
    {name:"project_id",label:"پروژه مرتبط (اختیاری)",type:"select",lookup:"projects"},{name:"tender_id",label:"مناقصه مرتبط (اختیاری)",type:"select",lookup:"tenders"},{name:"parent_contract_id",label:"قرارداد مادر (اختیاری)",type:"select",lookup:"contracts"},{name:"counterparty_entity_id",label:"طرف قرارداد",type:"select",lookup:"entities"},
    {name:"contract_amount",label:"مبلغ قرارداد",type:"number"},{name:"currency",label:"واحد پول",type:"select",options:[{value:"IRR",label:"ریال"},{value:"IRT",label:"تومان"},{value:"USD",label:"دلار"},{value:"EUR",label:"یورو"}]},
    {name:"sign_date",label:"تاریخ امضا",type:"date"},{name:"start_date",label:"تاریخ شروع",type:"date"},{name:"end_date",label:"تاریخ پایان",type:"date"},
    {name:"status",label:"وضعیت",type:"select",options:[{value:"draft",label:"پیش‌نویس"},{value:"active",label:"فعال"},{value:"suspended",label:"تعلیق"},{value:"completed",label:"تکمیل‌شده"},{value:"terminated",label:"خاتمه‌یافته"},{value:"closed",label:"مختومه"}]},{name:"description",label:"شرح و شرایط",type:"textarea"}
  ]},
  { id: "employees", title: "پرسنل و منابع انسانی", desc: "پرونده پرسنلی، سمت، واحد سازمانی و وضعیت همکاری", icon: HardHat, table: "employees", columns: ["employee_no","entity_id","job_title","department","employment_status"], fields: [
    {name:"entity_id",label:"شخص",type:"select",lookup:"entities",required:true},{name:"employee_no",label:"شماره پرسنلی"},{name:"job_title",label:"سمت سازمانی"},{name:"department",label:"واحد سازمانی"},
    {name:"employment_status",label:"وضعیت همکاری",type:"select",options:[{value:"active",label:"فعال"},{value:"inactive",label:"غیرفعال"},{value:"on_leave",label:"مرخصی"}]},{name:"hire_date",label:"تاریخ شروع همکاری",type:"date"},{name:"notes",label:"توضیحات",type:"textarea"}
  ]},
  { id: "documents", title: "مدیریت اسناد", desc: "ثبت مدارک، نقشه‌ها، نسخه‌ها و وضعیت بررسی", icon: FileText, table: "project_documents", columns: ["document_no","title","document_type","discipline","revision","status"], fields: [
    {name:"document_no",label:"شماره مدرک"},{name:"title",label:"عنوان مدرک",required:true},{name:"project_id",label:"پروژه",type:"select",lookup:"projects"},{name:"contract_id",label:"قرارداد",type:"select",lookup:"contracts"},
    {name:"document_type",label:"نوع مدرک",type:"select",options:[{value:"drawing",label:"نقشه"},{value:"shop_drawing",label:"شاپ‌دراوینگ"},{value:"submittal",label:"تأییدیه مصالح"},{value:"letter",label:"نامه"},{value:"minutes",label:"صورت‌جلسه"},{value:"contract",label:"قرارداد"},{value:"other",label:"سایر"}]},
    {name:"discipline",label:"رشته"},{name:"revision",label:"شماره ویرایش"},{name:"document_date",label:"تاریخ مدرک",type:"date"},
    {name:"status",label:"وضعیت",type:"select",options:[{value:"draft",label:"پیش‌نویس"},{value:"submitted",label:"ارسال‌شده"},{value:"under_review",label:"در حال بررسی"},{value:"approved",label:"تأییدشده"},{value:"rejected",label:"ردشده"},{value:"superseded",label:"منسوخ"}]},
    {name:"description",label:"توضیحات",type:"textarea"}
  ]},
  { id: "technical", title: "مدیریت فنی", desc: "نقشه‌ها، شاپ‌دراوینگ، مدارک فنی و مصالح", icon: Wrench },
  { id: "quantities", title: "متره و برآورد", desc: "فهرست‌بها، ریزمتره و آنالیز قیمت", icon: Calculator },
  { id: "planning", title: "برنامه‌ریزی و کنترل پروژه", desc: "زمان‌بندی، پیشرفت و منابع", icon: CalendarClock },
  { id: "billing", title: "صورت‌وضعیت", desc: "صورت‌وضعیت‌های موقت و قطعی", icon: Wallet },
  { id: "adjustment", title: "تعدیل", desc: "محاسبه و پیگیری تعدیل پیمان", icon: ChartNoAxesCombined },
  { id: "correspondence", title: "مکاتبات", desc: "نامه‌های وارده، صادره و گردش کار", icon: Mail },
  { id: "claims", title: "ادعاها و تأخیرات", desc: "تمدید مدت، تغییرات و مستندات ادعا", icon: Activity },
  { id: "subcontractors", title: "پیمانکاران جزء", desc: "واگذاری‌ها، صورت‌وضعیت و عملکرد", icon: BriefcaseBusiness },
  { id: "quality", title: "کنترل کیفیت", desc: "بازرسی، عدم انطباق و تأیید عملیات", icon: BadgeCheck },
  { id: "handover", title: "تحویل پروژه", desc: "تحویل موقت، رفع نقص و تحویل قطعی", icon: FileCheck2 },
  { id: "reports", title: "گزارش‌های مدیریتی", desc: "گزارش‌ها و شاخص‌های عملکرد", icon: Gauge },
  { id: "settings", title: "تنظیمات و دسترسی‌ها", desc: "کاربران، نقش‌ها و تنظیمات شرکت", icon: Settings }
];

type Lookup = Record<string, { id: string; label: string }[]>;
type Company = { id: string; name: string; role: string };
type Row = Record<string, any> & { id: string };

function normalizePhone(value: string) {
  const p = value.replace(/[\s()-]/g, "");
  if (/^09\d{9}$/.test(p)) return "+98" + p.slice(1);
  if (/^9\d{9}$/.test(p)) return "+98" + p;
  return p;
}
function pretty(value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "number") return value.toLocaleString("fa-IR");
  return String(value);
}

export default function App() {
  const [user,setUser] = useState<any>(null);
  const [profileName,setProfileName] = useState("کاربر سامانه");
  const [company,setCompany] = useState<Company|null>(null);
  const [companies,setCompanies] = useState<Company[]>([]);
  const [companyName,setCompanyName] = useState("");
  const [loading,setLoading] = useState(true);
  const [authBusy,setAuthBusy] = useState(false);
  const [authError,setAuthError] = useState("");
  const [toast,setToast] = useState("");
  const [moduleId,setModuleId] = useState<string|null>(null);
  const [rows,setRows] = useState<Row[]>([]);
  const [lookups,setLookups] = useState<Lookup>({});
  const [query,setQuery] = useState("");
  const [modal,setModal] = useState(false);
  const [editing,setEditing] = useState<Row|null>(null);
  const [saving,setSaving] = useState(false);
  const [form,setForm] = useState<Record<string,string>>({});

  const activeModule = modules.find(m=>m.id===moduleId) || null;
  const workingModules = modules.filter(m=>m.table);
  const filteredRows = useMemo(()=>rows.filter(row=>JSON.stringify(row).toLowerCase().includes(query.toLowerCase())),[rows,query]);

  useEffect(()=>{
    supabase.auth.getSession().then(({data})=>setUser(data.session?.user??null)).finally(()=>setLoading(false));
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>setUser(session?.user??null));
    return ()=>subscription.unsubscribe();
  },[]);

  useEffect(()=>{
    if(!user){setCompany(null);setCompanies([]);return;}
    let alive=true;
    (async()=>{
      const [{data:profile},{data:members,error}] = await Promise.all([
        supabase.from("app_profiles").select("full_name").eq("id",user.id).maybeSingle(),
        supabase.from("company_memberships").select("company_id,role,companies(id,name)").eq("user_id",user.id).eq("is_active",true)
      ]);
      if(!alive)return;
      if(profile?.full_name)setProfileName(profile.full_name);
      if(error){notify("خطا در دریافت شرکت‌ها: "+error.message);return;}
      const list=(members||[]).map((m:any)=>({id:m.companies?.id||m.company_id,name:m.companies?.name||"شرکت",role:m.role}));
      setCompanies(list);
      setCompany(current=>current&&list.some(x=>x.id===current.id)?current:(list[0]||null));
    })();
    return ()=>{alive=false;};
  },[user]);

  useEffect(()=>{
    if(!company||!activeModule?.table)return;
    let alive=true;
    (async()=>{
      const {data,error}=await supabase.from(activeModule.table!).select("*").eq("company_id",company.id).order("created_at",{ascending:false});
      if(!alive)return;
      if(error){notify("دریافت اطلاعات ناموفق بود: "+error.message);setRows([]);return;}
      setRows((data||[]) as Row[]);
      const needed=new Set((activeModule.fields||[]).map(f=>f.lookup).filter(Boolean) as string[]);
      const next:Lookup={};
      for(const key of needed){
        const table=key==="entities"?"entities":key;
        const cols=key==="entities"?"id,display_name":key==="projects"?"id,name":key==="tenders"?"id,title": "id,title";
        const {data:items}=await supabase.from(table).select(cols).eq("company_id",company.id).order(key==="entities"?"display_name":key==="projects"?"name":"title");
        next[key]=(items||[]).map((x:any)=>({id:x.id,label:x.display_name||x.name||x.title}));
      }
      if(alive)setLookups(next);
    })();
    return ()=>{alive=false;};
  },[company,moduleId]);

  function notify(message:string){setToast(message);window.setTimeout(()=>setToast(""),3200);}
  async function login(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setAuthBusy(true);setAuthError("");
    const data=new FormData(e.currentTarget);const identifier=String(data.get("identifier")||"").trim();const password=String(data.get("password")||"");
    try{
      const credentials=identifier.includes("@")?{email:identifier,password}:{phone:normalizePhone(identifier),password};
      const {error}=await supabase.auth.signInWithPassword(credentials);
      if(error)throw error;
    }catch(error:any){setAuthError(error.message||"ورود انجام نشد.");}
    finally{setAuthBusy(false);}
  }
  async function createCompany(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(!companyName.trim())return;setAuthBusy(true);
    const {data,error}=await supabase.rpc("create_company_with_owner",{company_name:companyName.trim()});
    if(error){notify("ساخت شرکت انجام نشد: "+error.message);setAuthBusy(false);return;}
    const next={id:data,name:companyName.trim(),role:"owner"};setCompanies([next]);setCompany(next);setAuthBusy(false);notify("شرکت با موفقیت ایجاد شد.");
  }
  async function logout(){await supabase.auth.signOut();setModuleId(null);}
  async function openModule(id:string){
    setModuleId(id);setQuery("");setRows([]);setModal(false);setEditing(null);
  }
  function openForm(row:Row|null=null){
    setEditing(row);
    const next:Record<string,string>={};
    (activeModule?.fields||[]).forEach(f=>{next[f.name]=row?.[f.name]===null||row?.[f.name]===undefined?"":String(row[f.name]);});
    setForm(next);setModal(true);
  }
  async function saveRecord(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(!company||!activeModule?.table)return;setSaving(true);
    const payload:Record<string,any>={company_id:company.id};
    (activeModule.fields||[]).forEach(f=>{
      const value=form[f.name]?.trim()||null;
      payload[f.name]=f.type==="number"?(value===null?0:Number(value)):value;
    });
    try{
      const result=editing
        ? await supabase.from(activeModule.table).update(payload).eq("id",editing.id).eq("company_id",company.id)
        : await supabase.from(activeModule.table).insert(payload);
      if(result.error)throw result.error;
      const {data,error}=await supabase.from(activeModule.table).select("*").eq("company_id",company.id).order("created_at",{ascending:false});
      if(error)throw error;
      setRows((data||[]) as Row[]);setModal(false);notify(editing?"تغییرات ذخیره شد.":"اطلاعات ثبت شد.");
    }catch(error:any){notify("ذخیره انجام نشد: "+error.message);}
    finally{setSaving(false);}
  }
  async function deleteRecord(row:Row){
    if(!company||!activeModule?.table||!window.confirm("این مورد حذف شود؟"))return;
    const {error}=await supabase.from(activeModule.table).delete().eq("id",row.id).eq("company_id",company.id);
    if(error){notify("حذف انجام نشد: "+error.message);return;}
    setRows(old=>old.filter(x=>x.id!==row.id));notify("مورد حذف شد.");
  }
  function lookupLabel(field:string,value:any){
    const map:Record<string,string>={employer_entity_id:"entities",consultant_entity_id:"entities",counterparty_entity_id:"entities",entity_id:"entities",project_id:"projects",tender_id:"tenders",parent_contract_id:"contracts"};
    const key=map[field];return key?lookups[key]?.find(x=>x.id===value)?.label||"—":pretty(value);
  }
  function cellLabel(field:string,value:any){
    if(["status","entity_type","contract_kind","project_type","employment_status","document_type"].includes(field)){
      const all=(modules.flatMap(m=>m.fields||[]).find(f=>f.name===field)?.options)||[];
      const extra:any={active:"فعال",planning:"در حال برنامه‌ریزی",paused:"متوقف",completed:"تکمیل‌شده",draft:"پیش‌نویس",person:"شخص حقیقی",organization:"سازمان / شرکت",main:"قرارداد اصلی",subcontract:"پیمان جزء",secondary_subcontract:"واگذاری فرعی",building:"ساختمان و ابنیه",general:"عمومی",approved:"تأییدشده",submitted:"ارسال‌شده",under_review:"در حال بررسی",rejected:"ردشده",superseded:"منسوخ",inactive:"غیرفعال",on_leave:"مرخصی"};
      return all.find(o=>o.value===value)?.label||extra[value]||pretty(value);
    }
    return lookupLabel(field,value);
  }
  if(loading)return <div className="loading-screen"><div className="spinner"/><span>در حال آماده‌سازی سامانه...</span></div>;

  if(!user)return <div className="auth-screen"><div className="auth-card"><div className="brand-symbol"><Building2 size={30}/></div><div className="eyebrow">سامانه سازمانی</div><h1>مدیریت پروژه و پیمان</h1><p>برای ورود به فضای کاری شرکت، اطلاعات حساب خود را وارد کنید.</p><form onSubmit={login}><label>شماره همراه یا ایمیل<input name="identifier" autoComplete="username" required placeholder="شماره همراه یا ایمیل"/></label><label>رمز عبور<input name="password" type="password" autoComplete="current-password" required placeholder="رمز عبور"/></label>{authError&&<div className="error">{authError}</div>}<button className="primary full" disabled={authBusy}>{authBusy?"در حال ورود...":"ورود به سامانه"} <ArrowRight size={17}/></button></form><small>دسترسی کاربران بر اساس نقش و عضویت سازمانی کنترل می‌شود.</small></div></div>;

  if(!company)return <div className="auth-screen"><div className="auth-card"><div className="brand-symbol"><Building2 size={30}/></div><div className="eyebrow">راه‌اندازی فضای کاری</div><h1>ثبت شرکت</h1><p>برای شروع، نام شرکت یا مجموعه پیمانکاری را ثبت کن. حساب فعلی به‌عنوان مالک شرکت تعریف می‌شود.</p><form onSubmit={createCompany}><label>نام شرکت<input value={companyName} onChange={e=>setCompanyName(e.target.value)} required placeholder="مثلاً شرکت پیمانکاری ..." /></label><button className="primary full" disabled={authBusy}>ایجاد فضای کاری <ArrowRight size={17}/></button></form><button className="text-button" onClick={logout}>خروج از حساب</button></div></div>;

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="side-brand"><div className="brand-symbol small"><Building2 size={22}/></div><div><b>مدیریت پروژه و پیمان</b><small>نسخه سازمانی</small></div></div>
      <button className={"side-link "+(!moduleId?"selected":"")} onClick={()=>setModuleId(null)}><LayoutGrid size={18}/> صفحه اصلی</button>
      <div className="side-caption">ماژول‌ها</div>
      {modules.map(m=><button key={m.id} className={"side-link "+(moduleId===m.id?"selected":"")} onClick={()=>openModule(m.id)}><m.icon size={17}/><span>{m.title}</span></button>)}
      <div className="sidebar-bottom"><ShieldCheck size={16}/><span>اتصال امن و کنترل دسترسی فعال</span></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="crumb"><span>فضای کاری</span><ChevronDown size={14}/><b>{activeModule?.title||"صفحه اصلی"}</b></div><div className="top-actions">
        {companies.length>1&&<select className="company-select" value={company.id} onChange={e=>setCompany(companies.find(c=>c.id===e.target.value)||null)}>{companies.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>}
        <div className="user-chip"><span className="avatar">{profileName.slice(0,1)}</span><span>{profileName}</span></div><button className="icon-button" title="خروج" onClick={logout}><LogOut size={17}/></button>
      </div></header>
      {!activeModule?<section className="home-content"><div className="welcome-line"><div><div className="eyebrow">محیط کاری شما</div><h1>{company.name}</h1><p>برای ورود به هر بخش، آیکون مربوط به آن را انتخاب کن.</p></div><div className="company-mark"><Building2 size={34}/></div></div><div className="module-grid">{modules.map(m=><button className="module-tile" key={m.id} onClick={()=>openModule(m.id)}><span className="tile-icon"><m.icon size={25}/></span><b>{m.title}</b><small>{m.desc}</small><span className="tile-arrow"><ArrowRight size={16}/></span></button>)}</div></section>
      :<section className="work-content"><div className="section-heading"><div><div className="eyebrow">{workingModules.some(m=>m.id===moduleId)?"مدیریت اطلاعات":"ماژول نرم‌افزار"}</div><h1>{activeModule.title}</h1><p>{activeModule.desc}</p></div><button className="outline-button" onClick={()=>setModuleId(null)}><LayoutGrid size={16}/> صفحه اصلی</button></div>
        {activeModule.table?<><div className="toolbar"><div className="searchbox"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="جستجو در اطلاعات..."/></div><button className="primary" onClick={()=>openForm()}><Plus size={17}/> ثبت مورد جدید</button></div>
          <div className="table-card">{filteredRows.length?<div className="table-scroll"><table><thead><tr>{activeModule.columns?.map(c=><th key={c}>{activeModule.fields?.find(f=>f.name===c)?.label||c}</th>)}<th>عملیات</th></tr></thead><tbody>{filteredRows.map(row=><tr key={row.id}>{activeModule.columns?.map(c=><td key={c}>{cellLabel(c,row[c])}</td>)}<td><div className="row-actions"><button onClick={()=>openForm(row)}>ویرایش</button><button className="danger-text" onClick={()=>deleteRecord(row)}>حذف</button></div></td></tr>)}</tbody></table></div>:<div className="empty-state"><div className="empty-icon"><activeModule.icon size={27}/></div><b>{query?"موردی مطابق جستجو پیدا نشد":"هنوز اطلاعاتی ثبت نشده است"}</b><p>برای شروع، اطلاعات این بخش را ثبت کن.</p><button className="primary" onClick={()=>openForm()}><Plus size={16}/> ثبت اولین مورد</button></div>}</div><div className="table-foot">تعداد موارد: {filteredRows.length.toLocaleString("fa-IR")}</div></>
        :<div className="coming-soon"><div className="empty-icon"><activeModule.icon size={30}/></div><h2>این ماژول در حال توسعه است</h2><p>ساختار اصلی نرم‌افزار و اتصال به پایگاه داده آماده شده است. امکانات تخصصی این بخش در مرحله بعد تکمیل می‌شود.</p><button className="outline-button" onClick={()=>setModuleId(null)}>بازگشت به صفحه اصلی</button></div>}
      </section>}
    </main>
    {modal&&activeModule?.fields&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setModal(false)}}><form className="form-modal" onSubmit={saveRecord}><div className="modal-header"><div><div className="eyebrow">{editing?"ویرایش اطلاعات":"فرم ثبت اطلاعات"}</div><h2>{activeModule.title}</h2></div><button type="button" className="icon-button" onClick={()=>setModal(false)}><X size={19}/></button></div><div className="form-grid">{activeModule.fields.map(f=><label className={f.type==="textarea"?"wide":""} key={f.name}>{f.label}{f.type==="textarea"?<textarea value={form[f.name]||""} onChange={e=>setForm(v=>({...v,[f.name]:e.target.value}))} rows={3}/>:f.type==="select"?<select value={form[f.name]||""} required={f.required} onChange={e=>setForm(v=>({...v,[f.name]:e.target.value}))}><option value="">انتخاب کنید</option>{(f.options||lookups[f.lookup||""]?.map(x=>({value:x.id,label:x.label}) )||[]).map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>:<input type={f.type||"text"} min={f.type==="number"?0:undefined} value={form[f.name]||""} required={f.required} onChange={e=>setForm(v=>({...v,[f.name]:e.target.value}))}/>}</label>)}</div><div className="modal-footer"><button type="button" className="outline-button" onClick={()=>setModal(false)}>انصراف</button><button className="primary" disabled={saving}>{saving?"در حال ذخیره...":"ذخیره اطلاعات"}</button></div></form></div>}
    {toast&&<div className="toast"><CheckCircle2 size={17}/>{toast}</div>}
  </div>;
}
