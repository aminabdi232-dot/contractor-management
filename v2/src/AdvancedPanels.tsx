import {ReportList,simpleColumn} from "./ReportControls";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, BadgeCheck, Building2, CalendarDays, CheckCircle2, ClipboardList, Clock3, FileText, Plus, RefreshCw, ShieldCheck, Trash2, Wallet } from "lucide-react";
import { supabase } from "./supabase";
import { openPdfPrintWindow, escapePdfHtml } from "./pdfExport";
import {formatJalaliDate,isoDate,todayInTehran} from "./jalali";
import {summarize,displayAmount,type Movement} from "./financialReport";
import {collectPages} from "./workspaceData";

type Props={companyId:string;accountId:string;companyName:string; isOwner?:boolean; notify:(message:string)=>void};
const roles=[
 {value:"company_admin",label:"مدیر شرکت"},{value:"project_manager",label:"مدیر پروژه"},
 {value:"technical_manager",label:"مدیر فنی"},{value:"finance_manager",label:"مدیر مالی"},
 {value:"contract_manager",label:"مدیر قراردادها"},{value:"staff",label:"کارشناس"},{value:"viewer",label:"فقط مشاهده"}
];
const roleLabel=(v:string)=>roles.find(x=>x.value===v)?.label||v;
const fmt=(v:number)=>Number(v||0).toLocaleString("fa-IR");

export function TeamPanel({companyId,accountId,companyName,isOwner=false,notify}:Props){
 const teamDraftKey="eng-v2-team-work:"+companyId;
 const restoredTeam=(()=>{try{const raw=localStorage.getItem(teamDraftKey);return raw?JSON.parse(raw):null;}catch{return null;}})();
 const [members,setMembers]=useState<any[]>([]),[invites,setInvites]=useState<any[]>([]);
 const [mode,setMode]=useState("company"),[email,setEmail]=useState(()=>typeof restoredTeam?.email==="string"?restoredTeam.email:""),[role,setRole]=useState(()=>typeof restoredTeam?.role==="string"?restoredTeam.role:"staff");
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true);
 useEffect(()=>{try{localStorage.setItem(teamDraftKey,JSON.stringify({email,role,updatedAt:Date.now()}));}catch{/* Draft recovery must never block normal use. */}},[teamDraftKey,email,role]);
 const refresh=useCallback(async()=>{
  setLoading(true);
  const [m,i,c]=await Promise.all([
   supabase.from("company_memberships").select("id,email,user_id,role,is_active,joined_at").eq("company_id",companyId).order("joined_at",{ascending:false}),
   supabase.from("company_invitations").select("id,email,role,status,created_at,expires_at").eq("company_id",companyId).eq("status","pending").order("created_at",{ascending:false}),
   supabase.from("companies").select("project_access_mode").eq("id",companyId).single()
  ]);
  if(m.error)notify("دریافت اعضا ناموفق بود: "+m.error.message);else setMembers(m.data||[]);
  if(i.error)notify("دریافت دعوت‌ها ناموفق بود: "+i.error.message);else setInvites(i.data||[]);
  if(c.data)setMode(c.data.project_access_mode||"company");
  setLoading(false);
 },[companyId,notify]);
 useEffect(()=>{void refresh()},[refresh]);
 async function invite(e:React.FormEvent){
  e.preventDefault();setBusy(true);
  const {data,error}=await supabase.functions.invoke("invite-company-member",{body:{company_id:companyId,email:email.trim(),role}});
  if(error||data?.error){notify("دعوت کاربر انجام نشد: "+(data?.error||error?.message));setBusy(false);return;}
  notify(data?.message||"عملیات دعوت انجام شد.");setEmail("");setRole("staff");setBusy(false);await refresh();
 }
 async function updateMember(id:string,patch:Record<string,unknown>){
  const {error}=await supabase.from("company_memberships").update(patch).eq("id",id).eq("company_id",companyId);
  if(error)notify("تغییر عضو ذخیره نشد: "+error.message);else{notify("اطلاعات عضو به‌روزرسانی شد.");await refresh();}
 }
 async function revoke(id:string){
  const {error}=await supabase.from("company_invitations").update({status:"revoked"}).eq("id",id).eq("company_id",companyId);
  if(error)notify("لغو دعوت‌نامه انجام نشد: "+error.message);else{notify("دعوت‌نامه لغو شد.");await refresh();}
 }
 async function changeMode(next:string){
  const {error}=await supabase.from("companies").update({project_access_mode:next}).eq("id",companyId);
  if(error)notify("تغییر دامنه دسترسی انجام نشد: "+error.message);else{setMode(next);notify(next==="assigned"?"دسترسی به پروژه‌های تخصیص‌یافته محدود شد.":"دسترسی تمام اعضای شرکت به پروژه‌ها فعال شد.");}
 }
 return <div className="advanced-stack">
  <section className="advanced-card">
   <div className="advanced-title"><div><span className="eyebrow">مدیریت سازمان</span><h2>اعضای شرکت و دعوت کاربران</h2><p>کاربران موجود را اضافه کن یا برای کاربران جدید دعوت‌نامه ایمیلی بفرست.</p></div><button className="outline-button" onClick={()=>void refresh()}><RefreshCw size={15}/> بروزرسانی</button></div>
   <form className="invite-form" onSubmit={invite}>
    <label>ایمیل کاربر<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="user@example.com"/></label>
    <label>نقش سازمانی<select value={role} onChange={e=>setRole(e.target.value)}>{roles.filter(r=>r.value!=="company_admin"||isOwner).map(r=><option key={r.value} value={r.value}>{r.label}</option>)}</select></label>
    <button className="primary" disabled={busy||!email.trim()}><Plus size={16}/>{busy?"در حال ارسال...":"افزودن / دعوت کاربر"}</button>
   </form>
   <div className="notice-line"><ShieldCheck size={16}/> اگر ایمیل از قبل حساب کاربری داشته باشد، مستقیماً به شرکت اضافه می‌شود. در غیر این صورت دعوت‌نامه از طریق ایمیل ارسال خواهد شد.</div>
  </section>
  <section className="advanced-card">
   <div className="advanced-title"><div><h2>اعضای فعلی</h2><p>{fmt(members.length)} عضو ثبت‌شده</p></div></div>
   {!loading&&<ReportList reportKey={accountId+":"+companyId+":team"} title="اعضای شرکت" companyName={companyName} all={members} filtered={members} defaults={["email","role","is_active"]} columns={[simpleColumn("email","ایمیل"),simpleColumn("user_id","شناسه کاربر"),simpleColumn("role","نقش",v=>roleLabel(v)),simpleColumn("is_active","وضعیت",v=>v?"فعال":"غیرفعال"),simpleColumn("joined_at","تاریخ عضویت",v=>formatJalaliDate(v))]}/>}
   {loading?<div className="panel-loading">در حال دریافت اطلاعات...</div>:<div className="advanced-table-wrap"><table className="advanced-table"><thead><tr><th>ایمیل / شناسه کاربر</th><th>نقش</th><th>وضعیت</th><th>عملیات</th></tr></thead><tbody>
    {members.map(m=><tr key={m.id}><td><b>{m.email||m.user_id}</b><small>{m.user_id}</small></td><td>{m.role==="owner"?"مالک":<select value={m.role} disabled={m.role==="company_admin"&&!isOwner} onChange={e=>void updateMember(m.id,{role:e.target.value})}>{roles.filter(r=>r.value!=="company_admin"||isOwner).map(r=><option key={r.value} value={r.value}>{r.label}</option>)}</select>}</td><td><span className={m.is_active?"status-active":"status-muted"}>{m.is_active?"فعال":"غیرفعال"}</span></td><td>{m.role!=="owner"&&<button className="outline-button small-button" disabled={m.role==="company_admin"&&!isOwner} onClick={()=>void updateMember(m.id,{is_active:!m.is_active})}>{m.is_active?"غیرفعال‌سازی":"فعال‌سازی"}</button>}</td></tr>)}
    {!members.length&&<tr><td colSpan={4}>هنوز عضوی ثبت نشده است.</td></tr>}
   </tbody></table></div>}
  </section>
  <section className="advanced-card">
   <div className="advanced-title"><div><h2>دعوت‌نامه‌های در انتظار</h2><p>دعوت‌نامه‌های منقضی یا لغوشده در این فهرست نمایش داده نمی‌شوند.</p></div></div>
   <ReportList reportKey={accountId+":"+companyId+":invites"} title="دعوت‌نامه‌های در انتظار" companyName={companyName} all={invites} filtered={invites} defaults={["email","role","expires_at"]} columns={[simpleColumn("email","ایمیل"),simpleColumn("role","نقش",v=>roleLabel(v)),simpleColumn("expires_at","مهلت اعتبار",v=>formatJalaliDate(v)),simpleColumn("created_at","تاریخ دعوت",v=>formatJalaliDate(v))]}/><div className="advanced-table-wrap"><table className="advanced-table"><thead><tr><th>ایمیل</th><th>نقش</th><th>مهلت اعتبار</th><th>عملیات</th></tr></thead><tbody>
    {invites.map(i=><tr key={i.id}><td>{i.email}</td><td>{roleLabel(i.role)}</td><td>{new Intl.DateTimeFormat("fa-IR-u-ca-persian",{year:"numeric",month:"long",day:"numeric"}).format(new Date(i.expires_at))}</td><td><button className="danger-outline" onClick={()=>void revoke(i.id)}><Trash2 size={14}/> لغو دعوت</button></td></tr>)}
    {!invites.length&&<tr><td colSpan={4}>دعوت‌نامه فعالی وجود ندارد.</td></tr>}
   </tbody></table></div>
  </section>
  <section className="advanced-card scope-card">
   <div className="scope-icon"><ShieldCheck size={22}/></div><div className="scope-copy"><h2>دامنه دسترسی به پروژه‌ها</h2><p>در حالت شرکت، اعضا با مجوز ماژول به همه پروژه‌های شرکت دسترسی دارند. در حالت تخصیص‌یافته، فقط پروژه‌هایی که عضو در آن‌ها ثبت شده قابل مشاهده است.</p></div>
   <select value={mode} onChange={e=>void changeMode(e.target.value)}><option value="company">تمام پروژه‌های شرکت</option><option value="assigned">فقط پروژه‌های تخصیص‌یافته</option></select>
  </section>
 </div>;
}

export function ProjectAccessPanel({companyId,accountId,companyName,notify}:Props){
 const accessDraftKey="eng-v2-project-access-work:"+companyId;
 const restoredAccess=(()=>{try{const raw=localStorage.getItem(accessDraftKey);return raw?JSON.parse(raw):null;}catch{return null;}})();
 const [projects,setProjects]=useState<any[]>([]),[members,setMembers]=useState<any[]>([]),[assignments,setAssignments]=useState<any[]>([]);
 const [projectId,setProjectId]=useState(()=>typeof restoredAccess?.projectId==="string"?restoredAccess.projectId:""),[userId,setUserId]=useState(()=>typeof restoredAccess?.userId==="string"?restoredAccess.userId:""),[projectRole,setProjectRole]=useState(()=>typeof restoredAccess?.projectRole==="string"?restoredAccess.projectRole:"member"),[busy,setBusy]=useState(false);
 useEffect(()=>{try{localStorage.setItem(accessDraftKey,JSON.stringify({projectId,userId,projectRole,updatedAt:Date.now()}));}catch{/* Draft recovery must never block normal use. */}},[accessDraftKey,projectId,userId,projectRole]);
 const refresh=useCallback(async()=>{
  const [p,m,a]=await Promise.all([
   supabase.from("projects").select("id,code,name").eq("company_id",companyId).order("name"),
   supabase.from("company_memberships").select("user_id,email,role").eq("company_id",companyId).eq("is_active",true).order("email"),
   supabase.from("project_members").select("id,project_id,user_id,project_role,is_active").eq("company_id",companyId).order("created_at",{ascending:false})
  ]);
  if(p.error)notify("دریافت پروژه‌ها ناموفق بود: "+p.error.message);else setProjects(p.data||[]);
  if(m.error)notify("دریافت اعضا ناموفق بود: "+m.error.message);else setMembers(m.data||[]);
  if(a.error)notify("دریافت تخصیص‌ها ناموفق بود: "+a.error.message);else setAssignments(a.data||[]);
 },[companyId,notify]);
 useEffect(()=>{void refresh()},[refresh]);
 const projectMap=useMemo(()=>Object.fromEntries(projects.map(p=>[p.id,p])),[projects]);
 const memberMap=useMemo(()=>Object.fromEntries(members.map(m=>[m.user_id,m])),[members]);
 async function add(e:React.FormEvent){
  e.preventDefault();if(!projectId||!userId)return;setBusy(true);
  const {error}=await supabase.from("project_members").insert({company_id:companyId,project_id:projectId,user_id:userId,project_role:projectRole});
  if(error)notify("تخصیص عضو ناموفق بود: "+error.message);else{notify("عضو به پروژه تخصیص یافت.");setUserId("");await refresh();}
  setBusy(false);
 }
 async function remove(id:string){
  const {error}=await supabase.from("project_members").delete().eq("id",id).eq("company_id",companyId);
  if(error)notify("حذف تخصیص ناموفق بود: "+error.message);else{notify("دسترسی پروژه حذف شد.");await refresh();}
 }
 return <div className="advanced-stack">
  <section className="advanced-card">
   <div className="advanced-title"><div><span className="eyebrow">تخصیص دسترسی</span><h2>اعضای هر پروژه</h2><p>برای اعمال محدودیت، حالت «فقط پروژه‌های تخصیص‌یافته» را در بخش کاربران فعال کن.</p></div><button className="outline-button" onClick={()=>void refresh()}><RefreshCw size={15}/> بروزرسانی</button></div>
   <form className="invite-form project-assign-form" onSubmit={add}>
    <label>پروژه<select required value={projectId} onChange={e=>setProjectId(e.target.value)}><option value="">انتخاب پروژه</option>{projects.map(p=><option key={p.id} value={p.id}>{(p.code?p.code+" | ":"")+p.name}</option>)}</select></label>
    <label>عضو شرکت<select required value={userId} onChange={e=>setUserId(e.target.value)}><option value="">انتخاب عضو</option>{members.map(m=><option key={m.user_id} value={m.user_id}>{m.email||m.user_id} ({roleLabel(m.role)})</option>)}</select></label>
    <label>نقش در پروژه<select value={projectRole} onChange={e=>setProjectRole(e.target.value)}><option value="member">عضو پروژه</option><option value="project_manager">مدیر پروژه</option><option value="technical">کارشناس فنی</option><option value="finance">کارشناس مالی</option><option value="viewer">مشاهده‌گر</option></select></label>
    <button className="primary" disabled={busy||!projects.length||!members.length}><Plus size={16}/>{busy?"در حال ثبت...":"تخصیص به پروژه"}</button>
   </form>
  </section>
  <section className="advanced-card">
   <div className="advanced-title"><div><h2>تخصیص‌های ثبت‌شده</h2><p>{fmt(assignments.length)} تخصیص</p></div></div>
   <ReportList reportKey={accountId+":"+companyId+":project-access"} title="تخصیص دسترسی پروژه" companyName={companyName} all={assignments} filtered={assignments} defaults={["project_id","user_id","project_role","is_active"]} columns={[simpleColumn("project_id","پروژه",v=>projectMap[v]?.name||v),simpleColumn("user_id","عضو",v=>memberMap[v]?.email||v),simpleColumn("project_role","نقش"),simpleColumn("is_active","وضعیت",v=>v?"فعال":"غیرفعال")]}/><div className="advanced-table-wrap"><table className="advanced-table"><thead><tr><th>پروژه</th><th>عضو</th><th>نقش پروژه‌ای</th><th>وضعیت</th><th></th></tr></thead><tbody>
    {assignments.map(a=><tr key={a.id}><td>{projectMap[a.project_id]?.name||a.project_id}</td><td>{memberMap[a.user_id]?.email||a.user_id}</td><td>{a.project_role}</td><td>{a.is_active?"فعال":"غیرفعال"}</td><td><button className="danger-outline" onClick={()=>void remove(a.id)}><Trash2 size={14}/> حذف</button></td></tr>)}
    {!assignments.length&&<tr><td colSpan={5}>هنوز عضوی به پروژه‌ای تخصیص داده نشده است.</td></tr>}
   </tbody></table></div>
  </section>
 </div>;
}

export function GanttPanel({rows}:{rows:any[]}){
 const tasks=rows.filter(r=>r.baseline_start&&r.baseline_finish);
 if(!tasks.length)return <div className="gantt-empty"><CalendarDays size={20}/>برای نمایش نمودار گانت، تاریخ شروع و پایان مبنا را برای فعالیت‌ها وارد کن.</div>;
 const dates=tasks.flatMap(t=>[new Date(t.baseline_start).getTime(),new Date(t.baseline_finish).getTime()]);
 const min=Math.min(...dates),max=Math.max(...dates),span=Math.max(1,max-min);
 return <section className="advanced-card gantt-card"><div className="advanced-title"><div><h2>نمودار زمان‌بندی فعالیت‌ها</h2><p>مبنای نمایش: شروع و پایان برنامه‌ای</p></div><span className="gantt-legend"><i/>پیشرفت واقعی</span></div>
  <div className="gantt-list">{tasks.map(t=>{const left=((new Date(t.baseline_start).getTime()-min)/span)*100,width=Math.max(1,((new Date(t.baseline_finish).getTime()-new Date(t.baseline_start).getTime())/span)*100),progress=Math.min(100,Math.max(0,Number(t.progress_percent)||0));return <div className="gantt-row" key={t.id}><div className="gantt-label"><b>{t.task_code||"بدون کد"}</b><span>{t.title}</span></div><div className="gantt-track"><div className="gantt-bar" style={{left:left+"%",width:width+"%"}}><span style={{width:progress+"%"}}/></div></div><small>{fmt(progress)}٪</small></div>})}</div>
 </section>;
}

export function ReportsPanel({companyId,accountId,companyName}:{companyId:string;accountId:string;companyName:string}){
 const [data,setData]=useState<any>(null),[error,setError]=useState(""),[loading,setLoading]=useState(true);
 const refresh=useCallback(async()=>{
  setLoading(true);setError("");
  try{
    const tables=["projects","contracts","tenders","progress_bills","claims"];
    const [results,money]=await Promise.all([
      Promise.all(tables.map(table=>supabase.from(table).select("id",{count:"exact",head:true}).eq("company_id",companyId))),
      collectPages<Movement>((start,end)=>supabase.from("project_cost_entries")
        .select("id,entry_type,amount::text,status",start===0?{count:"exact"}:{})
        .eq("company_id",companyId).order("id").range(start,end))
    ]);
    if(results.some(r=>r.error||r.count==null))throw new Error();
    const [projects,contracts,tenders,bills,claims]=results.map(r=>r.count);
    setData({projects,contracts,tenders,bills,claims,finance:money.length,...summarize(money)});
  }catch{setError("گزارش کامل دریافت نشد. اتصال و مجوز مشاهده را بررسی کنید.")}
  finally{setLoading(false)}
 },[companyId]);
 useEffect(()=>{void refresh()},[refresh]);
 if(loading)return <div className="panel-loading">در حال تهیه گزارش‌های مدیریتی...</div>;
 if(error)return <div className="section-error" role="alert">{error}<button className="outline-button" onClick={()=>void refresh()}>تلاش دوباره</button></div>;
 const figures=[
   ["درآمد",data.income],["هزینه",data.cost],["درآمد منهای هزینه",data.net],
   ["دریافت",data.receipt],["پرداخت",data.payment],["خالص جریان نقدی",data.cash],["تعهدات",data.commitment]
 ] as const;
 const combined=[
   ["درآمد و دریافت",data.income+data.receipt],["هزینه و پرداخت",data.cost+data.payment],["اختلاف جمع‌های ترکیبی",data.net+data.cash]
 ] as const;
 const explanation="مبالغ بر مبنای واحد ثبت‌شده و بدون تبدیل ارز نمایش داده می‌شوند. ردیف‌های پیش‌نویس و لغوشده در جمع نیستند.";
 const warning="ممکن است یک معامله هم به شکل درآمد یا هزینه و هم به شکل دریافت یا پرداخت ثبت شده باشد. جمع ترکیبی برای مقایسه با گزارش‌های قبلی است.";
 const cards=[
  ["پروژه‌ها",data.projects,Building2],["قراردادها",data.contracts,FileText],["مناقصات",data.tenders,ClipboardList],["صورت‌وضعیت‌ها",data.bills,Wallet],["ادعاها",data.claims,Clock3],["گردش‌های مالی",data.finance,Activity]
 ];
 const exportPdf=async()=>{
  const rows=cards.map(([label,value]:any)=>"<tr><td>"+escapePdfHtml(label)+"</td><td>"+escapePdfHtml(fmt(Number(value)||0))+"</td></tr>").join("");
  const today=isoDate(todayInTehran());
  const moneyRows=(list:ReadonlyArray<readonly [string,bigint]>)=>list.map(([name,amount])=>
    "<tr><th>"+escapePdfHtml(name)+"</th><td>"+escapePdfHtml(displayAmount(amount))+"</td></tr>").join("");
  const body="<article class='page'><h1>گزارش عملکرد شرکت</h1><p class='meta'>تاریخ تهیه گزارش "+escapePdfHtml(formatJalaliDate(today))+"</p><table><thead><tr><th>شاخص</th><th>مقدار</th></tr></thead><tbody>"+rows+"</tbody></table><h2>خلاصه مالی ثبت‌شده</h2><p>"+explanation+"</p><table><tbody>"+moneyRows(figures)+"</tbody></table><h2>مقایسه با گزارش قبلی</h2><p>"+warning+"</p><table><tbody>"+moneyRows(combined)+"</tbody></table></article>";
  try{const opened=await openPdfPrintWindow("گزارش عملکرد شرکت",body);if(!opened)window.alert("مرورگر پنجره خروجی PDF را مسدود کرد. اجازه بازشدن پنجره جدید را فعال کن.");}
  catch(error:any){window.alert("ساخت گزارش PDF ناموفق بود: "+(error.message||"خطای نامشخص"));}
 };
 return <div className="advanced-stack"><div className="advanced-title"><div><span className="eyebrow">نمای کلی</span><h2>گزارش عملکرد شرکت</h2><p>اطلاعات تجمیعی بر اساس دسترسی کاربر فعلی</p></div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button className="outline-button" onClick={()=>void exportPdf()}><FileText size={15}/> خروجی PDF</button><button className="outline-button" onClick={()=>void refresh()}><RefreshCw size={15}/> بروزرسانی</button></div></div>
  <ReportList reportKey={accountId+":"+companyId+":reports"} title="گزارش عملکرد شرکت" companyName={companyName} all={[...cards.map(([label,value])=>({id:String(label),title:String(label),value:String(value)})),...figures.map(([title,value])=>({id:title,title,value:displayAmount(value)}))]} filtered={[...cards.map(([label,value])=>({id:String(label),title:String(label),value:String(value)})),...figures.map(([title,value])=>({id:title,title,value:displayAmount(value)}))]} defaults={["title","value"]} columns={[simpleColumn("title","شاخص"),simpleColumn("value","مقدار")]}/>
  <div className="report-grid">{cards.map(([label,value,Icon]:any)=><div className="report-card" key={label}><span><Icon size={20}/></span><small>{label}</small><b>{fmt(value)}</b></div>)}</div>
  <section className="advanced-card">
    <div className="advanced-title"><div><h2>خلاصه مالی ثبت‌شده</h2><p>{explanation}</p></div></div>
    <div className="money-grid">{figures.map(([name,value])=><div key={name}><small>{name}</small><b dir="ltr">{displayAmount(value)}</b></div>)}</div>
    <details className="report-comparison"><summary>مقایسه با گزارش قبلی</summary><p>{warning}</p>
      <div className="money-grid">{combined.map(([name,value])=><div key={name}><small>{name}</small><b dir="ltr">{displayAmount(value)}</b></div>)}</div>
    </details>
  </section>
 </div>;
}
