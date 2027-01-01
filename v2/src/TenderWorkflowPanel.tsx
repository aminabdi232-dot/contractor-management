import {lazy,Suspense} from "react";
import type {EstimateSource,TenderSource} from "./projectFlow";
const TenderContract=lazy(()=>import("./ContractBuilderPanel").then(m=>({default:m.TenderContract})));
import {useLearningOptions} from "./ModuleLearning";
import {collectPages} from "./workspaceData";
import {ReportList,simpleColumn} from "./ReportControls";
import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { ArrowRight, CheckCircle2, ChevronDown, ChevronUp, Download, FileText, FolderOpen, Pencil, Plus, Save, Trash2, Upload } from "lucide-react";
import { supabase } from "./supabase";
import { PersianDatePicker, formatJalaliDate } from "./PersianDatePicker";
import {PdfOffer} from "./NativeRecords";
import { TenderDocumentsPanel } from "./TenderDocumentsPanel";
import { openPdfPrintWindow } from "./pdfExport";
import {TenderPolicyIntake} from "./TenderPolicyIntake";
import {signerSummary} from "./tenderSettings";
import {blankPolicy,policyFor,regimeFor,regimeLabel,policyErrors,tenderTypeFor,issuingPolicySteps,stageUnlocked,taskUnlocked,statusAllowed,classify,authorityFor,methodLabels,transactionLabels,type TenderPolicy,type PolicyStep,type Regime} from "./tenderPolicy";

type TenderMode = "participating" | "issuing";
type TenderRow = Record<string, any> & { id: string; title: string; tender_role: TenderMode };
type Props = {basis?:EstimateSource;onContract?:(source:TenderSource)=>void;onEstimate?:(id:string)=>void;
  userId: string;
  companyId: string;
  companyName: string;
  mode: TenderMode;
  regime?: "regulated"|"free"|"all";
  archiveOnly?: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canManageDefaults: boolean;
  notify: (message: string) => void;
  onBack: () => void;
  onSettings: () => void;
};

type StepDef = PolicyStep;

const participatingSteps: StepDef[] = [
  {id:"notice",title:"۱. دریافت و ثبت اسناد مناقصه",description:"اطلاعات پایه، آگهی و مدارک اولیه را ثبت کن.",tasks:[
    {id:"notice_seen",label:"آگهی یا دعوت‌نامه مناقصه دریافت و بررسی شد",fileHint:"آگهی یا دعوت‌نامه"},
    {id:"tender_docs",label:"اسناد مناقصه دریافت و نسخه‌بندی شد",fileHint:"اسناد مناقصه"},
    {id:"site_visit",label:"بازدید محل و جلسه توجیهی بررسی شد",fileHint:"صورت‌جلسه بازدید یا توجیهی"},
    {id:"guarantee_terms",label:"مبلغ، نوع و اعتبار ضمانت‌نامه شرکت در مناقصه استخراج شد",fileHint:"شرایط ضمانت‌نامه"}
  ]},
  {id:"qualification",title:"۲. بررسی شرایط و احراز صلاحیت",description:"شرایط حقوقی، فنی، مالی و الزامات شرکت‌کننده کنترل شود.",tasks:[
    {id:"eligibility",label:"شرایط عمومی و اختصاصی شرکت در مناقصه بررسی شد"},
    {id:"qualification",label:"رتبه، رشته، ظرفیت و صلاحیت موردنیاز کنترل شد",fileHint:"گواهی صلاحیت و رتبه‌بندی"},
    {id:"legal_docs",label:"مدارک ثبتی، مالیاتی و بیمه‌ای موردنیاز آماده شد",fileHint:"مدارک ثبتی و قانونی"},
    {id:"go_no_go",label:"تصمیم شرکت برای شرکت یا عدم شرکت ثبت شد"}
  ]},
  {id:"technical",title:"۳. بررسی فنی، متره و برآورد",description:"اسناد فنی را بررسی و مبانی قیمت‌گذاری را آماده کن.",tasks:[
    {id:"drawings",label:"نقشه‌ها، مشخصات فنی و فهرست مقادیر بررسی شد",fileHint:"نقشه‌ها و مشخصات فنی"},
    {id:"takeoff",label:"متره و استخراج مقادیر انجام شد",fileHint:"فایل متره و ریزمتره"},
    {id:"pricing",label:"فهرست‌بها، آنالیز بها و قیمت مصالح و تجهیزات بررسی شد",fileHint:"فایل برآورد و آنالیز قیمت"},
    {id:"supplier_quotes",label:"استعلام قیمت تأمین‌کنندگان و پیمانکاران اخذ شد",fileHint:"استعلام‌های قیمت"},
    {id:"risks",label:"ابهامات، ریسک‌ها و موارد نیازمند استعلام ثبت شد",fileHint:"فهرست ابهامات و پرسش‌ها"}
  ]},
  {id:"technical_offer",title:"۴. تهیه پیشنهاد فنی",description:"محتوای فنی پیشنهاد را تکمیل و کنترل کن.",tasks:[
    {id:"method",label:"روش اجرا و شرح راهکار فنی تهیه شد",fileHint:"پیشنهاد فنی و روش اجرا"},
    {id:"schedule",label:"برنامه زمان‌بندی و مدت اجرای پیشنهادی تهیه شد",fileHint:"برنامه زمان‌بندی"},
    {id:"resources",label:"ماشین‌آلات، نیروی انسانی و تجهیز کارگاه مشخص شد",fileHint:"فهرست منابع و تجهیز کارگاه"},
    {id:"experience",label:"سوابق اجرایی و رزومه‌های موردنیاز آماده شد",fileHint:"رزومه و سوابق"},
    {id:"hse_quality",label:"مدارک HSE و کنترل کیفیت آماده شد",fileHint:"برنامه HSE و کیفیت"}
  ]},
  {id:"financial_offer",title:"۵. پیشنهاد مالی و تضامین",description:"قیمت نهایی، ضمانت‌نامه و مدارک مالی را کنترل کن.",tasks:[
    {id:"final_price",label:"قیمت پیشنهادی نهایی و مبانی آن تصویب شد",fileHint:"پیشنهاد مالی و خلاصه برآورد"},
    {id:"tax_insurance",label:"مالیات، بیمه، بالاسری و هزینه‌های جانبی لحاظ شد"},
    {id:"bid_bond",label:"ضمانت‌نامه شرکت در مناقصه تهیه و کنترل شد",fileHint:"فایل ضمانت‌نامه"},
    {id:"financial_forms",label:"فرم‌های مالی و جداول قیمت تکمیل و امضا شد",fileHint:"فرم‌های مالی تکمیل‌شده"}
  ]},
  {id:"submission",title:"۶. کنترل نهایی، تحویل و نتیجه",description:"نسخه نهایی پیشنهاد و رسید تحویل را بایگانی کن.",tasks:[
    {id:"final_check",label:"چک نهایی مدارک، امضاها، مهر و اعتبار پیشنهاد انجام شد"},
    {id:"envelopes",label:"پاکت‌های فنی و مالی مطابق اسناد تفکیک و پلمب شد",fileHint:"نسخه نهایی پاکت‌ها"},
    {id:"receipt",label:"پیشنهاد در مهلت مقرر تحویل یا بارگذاری شد",fileHint:"رسید تحویل یا ثبت سامانه"},
    {id:"result",label:"نتیجه مناقصه و وضعیت برنده‌شدن ثبت شد",fileHint:"ابلاغ نتیجه یا صورت‌جلسه"}
  ]}
];

const issuingSteps: StepDef[] = [
  {id:"scope",title:"۱. تعریف موضوع و آماده‌سازی متره و برآورد",description:"محدوده واگذاری و مبنای فنی و مالی مناقصه را مشخص کن.",tasks:[
    {id:"scope_defined",label:"شرح کار، محدوده مسئولیت و محل اجرا مشخص شد"},
    {id:"takeoff_uploaded",label:"متره، ریزمتره و فهرست مقادیر بارگذاری شد",fileHint:"فایل متره و ریزمتره"},
    {id:"estimate_uploaded",label:"برآورد اولیه و آنالیز قیمت تهیه و بارگذاری شد",fileHint:"فایل برآورد و آنالیز بها"},
    {id:"drawings_uploaded",label:"نقشه‌ها، مشخصات فنی و مدارک مرجع پیوست شد",fileHint:"نقشه‌ها و مشخصات فنی"},
    {id:"budget_approved",label:"بودجه و سقف اعتبار واگذاری تأیید شد"}
  ]},
  {id:"documents",title:"۲. تهیه اسناد مناقصه",description:"مدارک یکسان و قابل ارزیابی برای انتشار و دریافت پیشنهادها تهیه شود.",tasks:[
    {id:"instructions",label:"دستورالعمل شرکت در مناقصه تدوین شد",fileHint:"دستورالعمل مناقصه"},
    {id:"conditions",label:"شرایط عمومی و خصوصی و الزامات قراردادی تنظیم شد",fileHint:"شرایط و پیش‌نویس قرارداد"},
    {id:"technical_specs",label:"شرح خدمات و مشخصات فنی تهیه شد",fileHint:"شرح کار و مشخصات فنی"},
    {id:"boq",label:"فهرست مقادیر و فرم پیشنهاد قیمت نهایی شد",fileHint:"BOQ و فرم قیمت"},
    {id:"evaluation_criteria",label:"معیارها و وزن ارزیابی فنی و مالی تعیین شد",fileHint:"ماتریس ارزیابی"},
    {id:"schedule",label:"تقویم مناقصه و مهلت‌های دریافت و گشایش پیشنهادها تعیین شد"}
  ]},
  {id:"approval_invite",title:"۳. تصویب و انتشار اسناد مناقصه",description:"پس از تأیید داخلی، اسناد و شرایط مناقصه برای اطلاع و دریافت پیشنهاد منتشر شود.",tasks:[
    {id:"internal_approval",label:"اسناد و شرایط مناقصه به تأیید مقام مجاز رسید",fileHint:"مجوز یا صورت‌جلسه تصویب"},
    {id:"publication",label:"آگهی یا اسناد مناقصه منتشر و قابل دریافت شد",fileHint:"آگهی یا مستند انتشار مناقصه"},
    {id:"bid_security",label:"مبلغ و شرایط تضمین شرکت در مناقصه تعیین شد"}
  ]},
  {id:"receipt",title:"۴. دریافت و ثبت پیشنهادها",description:"دریافت پیشنهادها با زمان، تحویل‌دهنده و وضعیت پاکت‌ها ثبت شود.",tasks:[
    {id:"offers_log",label:"تعداد و مشخصات کلی پیشنهادهای دریافتی ثبت شد",fileHint:"گزارش دریافت پیشنهادها"},
    {id:"technical_envelopes",label:"پاکت‌های فنی دریافت و وضعیت پلمب ثبت شد",fileHint:"مدارک پاکت فنی"},
    {id:"financial_envelopes",label:"پاکت‌های مالی دریافت و تا زمان مجاز حفاظت شد",fileHint:"مدارک پاکت مالی"},
    {id:"guarantees",label:"ضمانت‌نامه‌های دریافتی و اعتبار آن‌ها کنترل شد",fileHint:"گزارش کنترل ضمانت‌نامه‌ها"}
  ]},
  {id:"evaluation",title:"۵. ارزیابی فنی و مالی",description:"ارزیابی مستند، قابل ردیابی و بر اساس معیارهای اعلام‌شده انجام شود.",tasks:[
    {id:"admin_check",label:"کامل‌بودن مدارک پیشنهادهای دریافتی کنترل شد",fileHint:"چک‌لیست کنترل مدارک"},
    {id:"technical_eval",label:"ارزیابی فنی و امتیازدهی انجام شد",fileHint:"گزارش ارزیابی فنی"},
    {id:"clarifications",label:"ابهامات و استعلام‌های تکمیلی پاسخ داده شد",fileHint:"مکاتبات رفع ابهام"},
    {id:"financial_eval",label:"پیشنهادهای مالی بازگشایی و مقایسه شد",fileHint:"جدول مقایسه قیمت‌ها"},
    {id:"evaluation_report",label:"گزارش نهایی ارزیابی و پیشنهاد برنده تهیه شد",fileHint:"گزارش نهایی ارزیابی"}
  ]},
  {id:"committee",title:"۶. کمیسیون معاملات و تصویب نتیجه",description:"جلسه، نصاب، مستندات و مصوبات کمیسیون ثبت و بایگانی شود.",tasks:[
    {id:"committee_invite",label:"اعضای کمیسیون و دستور جلسه مشخص و دعوت شدند"},
    {id:"committee_quorum",label:"نصاب و صلاحیت اعضای حاضر کنترل شد"},
    {id:"committee_docs",label:"پرونده کامل ارزیابی در اختیار کمیسیون قرار گرفت",fileHint:"بسته مستندات کمیسیون"},
    {id:"committee_minutes",label:"صورت‌جلسه کمیسیون معاملات تنظیم و امضا شد",fileHint:"صورت‌جلسه کمیسیون معاملات"},
    {id:"committee_resolution",label:"مصوبه و نتیجه نهایی کمیسیون ثبت شد",fileHint:"مصوبه یا ابلاغ تصویب"}
  ]},
  {id:"award_contract",title:"۷. اعلام برنده و انعقاد قرارداد",description:"نتیجه ابلاغ و مدارک شروع همکاری تکمیل شود.",tasks:[
    {id:"award_notice",label:"نتیجه نهایی مناقصه تصویب و ثبت شد",fileHint:"ابلاغ یا صورت‌جلسه نتیجه مناقصه"},
    {id:"performance_bond",label:"تضمین انجام تعهدات دریافت و کنترل شد",fileHint:"ضمانت‌نامه انجام تعهدات"},
    {id:"contract_final",label:"مذاکره نهایی و نسخه قرارداد تکمیل شد",fileHint:"نسخه نهایی قرارداد"},
    {id:"contract_signed",label:"قرارداد امضا و به پیمانکار ابلاغ شد",fileHint:"قرارداد امضاشده"},
    {id:"archive",label:"پرونده مناقصه و مستندات کمیسیون بایگانی شد"}
  ]}
];

const freeIssuingSteps:StepDef[]=[
 {id:"scope",title:"۱. تعریف موضوع معامله",description:"شرح کار و برآورد را به تناسب معامله ثبت کن.",tasks:issuingSteps[0].tasks},
 {id:"documents",title:"۲. تهیه شرایط و اسناد",description:"مشخصات، قیمت و شرایط دریافت پیشنهاد را مشخص کن.",tasks:issuingSteps[1].tasks},
 {id:"approval_invite",title:"۳. دعوت یا مذاکره",description:"روش انتخاب‌شده را اجرا و مدارک مربوط را در صورت نیاز ثبت کن.",tasks:[{id:"publication",label:"آگهی، دعوت‌نامه یا مذاکره مستقیم ثبت شد",fileHint:"آگهی، دعوت‌نامه یا مستند مذاکره"}]},
 {id:"receipt",title:"۴. دریافت و مقایسه پیشنهادها",description:"پیشنهاد یا استعلام دریافت‌شده و مقایسه آن را در صورت نیاز ثبت کن.",tasks:[issuingSteps[3].tasks[0],issuingSteps[4].tasks[3],issuingSteps[4].tasks[4]]},
 {id:"award_contract",title:"۵. انتخاب و نهایی‌سازی",description:"نتیجه و مدارک معامله را ثبت کن.",tasks:issuingSteps[6].tasks.map(x=>x.id==="award_notice"?{...x,label:"نتیجه انتخاب و تأیید مسئول مجاز ثبت شد"}:x.id==="archive"?{...x,label:"پرونده و مستندات معامله بایگانی شد"}:x)}
];
const emptyForm = {
  tender_no:"",title:"",project_id:"",employer_entity_id:"",tender_type:"public_single_stage",
  submission_deadline:"",estimated_amount:"",status:"draft",notes:"",scope_summary:""
};

function normalizeTenderNumber(value:string){return value.replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[٬,،\s]/g,"").replace(/٫/g,".");}
function formatTenderNumber(value:string){const raw=normalizeTenderNumber(value).replace(/[^0-9.-]/g,"");if(!raw||raw==="-"||raw===".")return raw;const negative=raw.startsWith("-");const unsigned=raw.replace(/-/g,"");const parts=unsigned.split(".");const grouped=(parts[0]||"0").replace(/\B(?=(\d{3})+(?!\d))/g,"٬");return ((negative?"-":"")+grouped+(parts.length>1?"٫"+parts.slice(1).join(""):"")).replace(/[0-9]/g,d=>"۰۱۲۳۴۵۶۷۸۹"[Number(d)]);}

function progressFor(steps: StepDef[], checklist: Record<string, boolean>) {
  const all=steps.flatMap(s=>s.tasks);
  const done=all.filter(t=>checklist[t.id]).length;
  return {done,total:all.length,percent:all.length?Math.round(done*100/all.length):0};
}

export function TenderWorkflowPanel({basis,onEstimate,onContract,userId,companyId,companyName,mode,regime="all",archiveOnly=false,canCreate,canUpdate,canDelete,canManageDefaults,notify,onBack,onSettings}:Props) {
  const ordinarySteps=mode==="participating"?participatingSteps:issuingSteps;
  const newPolicy=()=>regime==="all"?(mode==="participating"&&!archiveOnly?blankPolicy("free"):null):blankPolicy(regime);
  // Leave older shared drafts untouched. Only restore drafts scoped to this user.
  const workStateKey="eng-v2-tender-work:"+userId+":"+companyId+":"+mode+":"+(archiveOnly?"archive":"live")+(regime==="all"?"":":"+regime)+(basis?":"+basis.id+":"+basis.revision:"");
  const [restoredWork]=useState(()=>{try{const raw=localStorage.getItem(workStateKey);if(raw)return JSON.parse(raw);if(mode==="participating"&&regime==="all"&&!archiveOnly){const old=["regulated","free"].map(x=>localStorage.getItem(workStateKey+":"+x)).filter(Boolean).map(x=>JSON.parse(x!)).filter(x=>x.editorOpen).sort((a,b)=>Number(b.updatedAt||0)-Number(a.updatedAt||0));return old[0]||null;}return null;}catch{return null;}});
  const [records,setRecords]=useState<TenderRow[]>([]);
  const [loading,setLoading]=useState(true);
  const [selected,setSelected]=useState<TenderRow|null>(null);
  const [editorOpen,setEditorOpen]=useState(()=>!!restoredWork?.editorOpen||!!basis&&!restoredWork);
  const [form,setForm]=useState<Record<string,string>>(()=>restoredWork?.form&&typeof restoredWork.form==="object"?{...emptyForm,...restoredWork.form}:{...emptyForm,...(basis?{title:basis.title,estimated_amount:basis.amount,project_id:basis.projectId,estimateSource:JSON.stringify(basis)}:{})});
  const [policy,setPolicy]=useState<TenderPolicy|null>(()=>restoredWork?.policy?.version===1?restoredWork.policy:newPolicy());
  const [routeEditing,setRouteEditing]=useState(false);
  const [intakePhase,setIntakePhase]=useState<"route"|"details">(()=>restoredWork?.intakePhase==="details"?"details":"route");
  const [evidenceInput,setEvidenceInput]=useState<Record<string,string>>({});
  const governed=policy?.mode==="regulated";
  const stepsFor=(p:TenderPolicy|null,amount:any):StepDef[]=>p?.mode==="regulated"&&mode==="issuing"?issuingPolicySteps(p,amount):p?.mode==="free"&&mode==="issuing"?freeIssuingSteps:ordinarySteps;
  const steps=stepsFor(policy,form.estimated_amount);
  const [checklist,setChecklist]=useState<Record<string,boolean>>(()=>restoredWork?.checklist&&typeof restoredWork.checklist==="object"?restoredWork.checklist:{});
  const [files,setFiles]=useState<any[]>([]);
  const [expanded,setExpanded]=useState<string>(()=>typeof restoredWork?.expanded==="string"?restoredWork.expanded:(steps[0]?.id||""));
  const [saving,setSaving]=useState(false);
  const [projects,setProjects]=useState<{id:string;name:string}[]>([]);
  const [entities,setEntities]=useState<{id:string;display_name:string}[]>([]);
  const [uploading,setUploading]=useState<string|null>(null);
  const [search,setSearch]=useState(()=>typeof restoredWork?.search==="string"?restoredWork.search:"");
  const [pendingFiles,setPendingFiles]=useState<Record<string,File|null>>({});
  const [detailTab,setDetailTab]=useState<"workflow"|"summary"|"documents">(()=>restoredWork?.detailTab==="workflow"||restoredWork?.detailTab==="documents"?restoredWork.detailTab:"summary");
  const busy=saving||!!uploading;
  const [recoveryReady,setRecoveryReady]=useState(false);
  const [listError,setListError]=useState("");
  useEffect(()=>{
    if(!recoveryReady)return;
    try{
      localStorage.setItem(workStateKey,JSON.stringify({
        selectedId:selected?.id, version:selected?.updated_at, editorOpen,form,routeEditing,intakePhase,
        checklist:selected?undefined:checklist,policy,expanded,search,detailTab,updatedAt:Date.now()
      }));
    }catch{/* Draft recovery must never block normal use. */}
  },[workStateKey,recoveryReady,selected,editorOpen,form,checklist,policy,routeEditing,intakePhase,expanded,search,detailTab]);

  // Use the acknowledged database row both in the editor and when reopening from the list.
  const acceptRow=(row:TenderRow)=>{
    setRecords(current=>current.some(r=>r.id===row.id)
      ?current.map(r=>r.id===row.id?row:r):[row,...current]);
    setSelected(row);
    setPolicy(policyFor(row));
    setChecklist(row.workflow_checklist||{});
    setFiles(Array.isArray(row.workflow_files)?row.workflow_files:[]);
  };
  const updateTender=async(row:TenderRow,patch:Record<string,unknown>)=>{
    const request=supabase.from("tenders").update(patch).eq("id",row.id).eq("company_id",companyId);
    if(row.updated_at)request.eq("updated_at",row.updated_at);
    const {data,error}=await request.select("*").maybeSingle();
    if(error)throw error;
    if(!data)throw new Error("پرونده تغییر کرده یا در دسترس نیست. پس از بررسی آخرین نسخه دوباره اقدام کن.");
    acceptRow(data as TenderRow);
  };

  useEffect(()=>{
    let alive=true;
    (async()=>{
      const [p,e,list]=await Promise.all([
        supabase.from("projects").select("id,name").eq("company_id",companyId).order("name"),
        supabase.from("entities").select("id,display_name").eq("company_id",companyId).order("display_name"),
        collectPages<TenderRow>((first,last)=>supabase.from("tenders").select("*",{count:"exact"}).eq("company_id",companyId).eq("tender_role",mode).order("created_at",{ascending:false}).order("id").range(first,last),()=>alive).then(data=>({data,error:null})).catch(error=>({data:[],error}))
      ]);
      if(!alive)return;
      setProjects(p.data||[]);setEntities(e.data||[]);
      setLoading(false);
      if(list.error){
        setEditorOpen(false);
        setListError("دریافت پرونده‌های مناقصه ناموفق بود. دوباره به این بخش وارد شوید.");
        return;
      }
      const latest=(list.data||[]) as TenderRow[];
      setRecords(latest);
      if(restoredWork?.editorOpen&&restoredWork.selectedId){
        const row=latest.find(r=>r.id===restoredWork.selectedId);
        if(row&&row.updated_at===restoredWork.version&&canUpdate){acceptRow(row);if(restoredWork.routeEditing&&restoredWork.policy?.mode==="regulated"&&!Object.values(row.workflow_checklist||{}).some(Boolean)){setPolicy(restoredWork.policy);setRouteEditing(true);}}
        else{
          // Preserve an unmerged local edit separately and never apply it to a newer server row.
          if(row&&canUpdate){
            try{localStorage.setItem(workStateKey+":conflict:"+row.id+":"+restoredWork.updatedAt,JSON.stringify(restoredWork));}
            catch{resetEditor();notify("ذخیرهٔ محلی پیش‌نویس اختلاف‌دار ممکن نیست.");return;}
          }
          resetEditor();
          notify("نسخهٔ قبلی پرونده تغییر کرده یا دیگر در دسترس نیست. پرونده را از فهرست باز کن.");
        }
      }
      setRecoveryReady(true);
    })();
    return()=>{alive=false;};
  },[companyId,mode]);

  const scopedRecords=useMemo(()=>records.filter(r=>regime==="all"||regimeFor(r)===regime),[records,regime]);
  const filtered=useMemo(()=>scopedRecords.filter(r=>JSON.stringify(r).toLowerCase().includes(search.toLowerCase())),[scopedRecords,search]);
  const origin:EstimateSource|undefined=form.estimateSource?JSON.parse(form.estimateSource):undefined;
  const canStart=canCreate&&(regime!=="all"||mode==="participating"&&!archiveOnly);
  const resetEditor=()=>{
    setSelected(null);setEditorOpen(false);setForm({...emptyForm,tender_type:""});setPolicy(newPolicy());setRouteEditing(false);setIntakePhase("route");setEvidenceInput({});setChecklist({});setFiles([]);setPendingFiles({});setExpanded("");setDetailTab("summary");
  };
  const openEditor=(row:TenderRow|null)=>{
    if(!row){if(!canStart)return;resetEditor();setEditorOpen(true);return;}
    setEditorOpen(true);setSelected(row);
    const d=row.workflow_data||{};
    setPolicy(policyFor(row));setRouteEditing(false);setIntakePhase("details");setEvidenceInput({});
    setForm({
      tender_no:row.tender_no||"",title:row.title||"",project_id:row.project_id||"",employer_entity_id:row.employer_entity_id||"",
      tender_type:row.tender_type||"public_single_stage",submission_deadline:row.submission_deadline||"",
      estimated_amount:row.estimated_amount===null||row.estimated_amount===undefined?"":String(row.estimated_amount).replace(/\.0+$/,""),
      estimateSource:d.estimateSource?JSON.stringify(d.estimateSource):"",status:row.status||"draft",notes:row.notes||"",scope_summary:d.scope_summary||"",documents_delivery_deadline:d.documents_delivery_deadline||"",deadline_reminder_days:d.deadline_reminder_days||""
    });
    setChecklist(row.workflow_checklist||{});
    setFiles(Array.isArray(row.workflow_files)?row.workflow_files:[]);
    setPendingFiles({});setExpanded(stepsFor(policyFor(row),row.estimated_amount)[0]?.id||"");setDetailTab("summary");
  };

  const reminderOptions=[{value:"none",label:"بدون هشدار"},...[1,2,3,5,7,10,14].map(n=>({value:String(n),label:n.toLocaleString("fa-IR")+" روز مانده"}))];
  const reminderLearning=useLearningOptions("deadline-reminder","زمان هشدار مناقصه",reminderOptions);
  const save = async()=>{
    if(origin?.projectId&&origin.projectId!==form.project_id){notify("پروژه باید با برآورد مبنا یکسان باشد.");return}
    if(!form.title.trim()){notify("عنوان مناقصه الزامی است.");return;}
    const normalizedAmount=normalizeTenderNumber(form.estimated_amount);
    const estimatedAmount=normalizedAmount===""?0:Number(normalizedAmount);
    if(!Number.isFinite(estimatedAmount)||estimatedAmount<0){notify("مبلغ برآورد باید یک عدد معتبر و غیرمنفی باشد.");return;}
    if(!(selected?canUpdate:canCreate)||!selected&&!canStart){notify("برای پرونده جدید ابتدا یکی از دو مسیر معامله را انتخاب کن.");return;}
    const problems=policy?policyErrors(policy,form,mode):[];
    if(problems.length){notify("ابتدا تکمیل کن: "+problems.join("، "));setDetailTab("summary");return;}
    if(governed&&!statusAllowed(form.status,mode,steps,checklist)){notify("برای این وضعیت، مرحله‌های الزامی قبلی را تکمیل کن.");return;}
    const editingExisting=!!selected;
    setSaving(true);
    try{
      const payload:any={
        company_id:companyId,tender_role:mode,tender_no:form.tender_no.trim()||null,title:form.title.trim(),
        project_id:form.project_id||null,employer_entity_id:mode==="participating"?(form.employer_entity_id||null):null,
        tender_type:governed&&policy?tenderTypeFor(policy):form.tender_type||"other",submission_deadline:form.submission_deadline||null,
        estimated_amount:estimatedAmount,
        status:form.status||"draft",notes:form.notes.trim()||null,
        workflow_data:{...(selected?.workflow_data||{}),...(origin?{estimateSource:origin}:{}),...(mode==="issuing"?{organizer_name:companyName}:{}),scope_summary:form.scope_summary,documents_delivery_deadline:form.documents_delivery_deadline||null,deadline_reminder_days:form.deadline_reminder_days||null,...(policy?{transaction_policy:{...policy,...(governed?{category:classify(form.estimated_amount,policy.thresholds),authority:authorityFor(classify(form.estimated_amount,policy.thresholds),policy.method),amount_basis:String(estimatedAmount)}:{})}}:{})}
      };
      let feedbackRecord=selected?.id;
      if(selected)await updateTender(selected,payload);
      else{
        const result=await supabase.from("tenders").insert({...payload,workflow_checklist:checklist}).select("*").single();
        if(result.error)throw result.error;
        acceptRow(result.data as TenderRow);feedbackRecord=result.data.id;
      }
      if(feedbackRecord&&(!selected||String(selected.workflow_data?.deadline_reminder_days||"")!==String(form.deadline_reminder_days||"")))void reminderLearning.remember(form.deadline_reminder_days||"none",feedbackRecord);
      if(governed&&policy)setForm(old=>({...old,tender_type:tenderTypeFor(policy)}));
      setRouteEditing(false);setIntakePhase("details");setExpanded(steps[0]?.id||"");
      setDetailTab(editingExisting&&!routeEditing?"summary":"workflow");
      notify(editingExisting?"اطلاعات پایه مناقصه با موفقیت ویرایش و ذخیره شد.":"پرونده مناقصه ایجاد شد. اکنون می‌توانی مراحل و مدارک آن را تکمیل کنی.");
    }catch(error:any){notify("ذخیره پرونده ناموفق بود: "+(error.message||"خطای نامشخص"));}
    finally{setSaving(false);}
  };

  const saveChecklist=async(next:Record<string,boolean>)=>{
    if(governed||!canUpdate)return;
    setChecklist(next);
    if(!selected)return;
    setSaving(true);
    try{await updateTender(selected,{workflow_checklist:next});}
    catch(error:any){setChecklist(selected.workflow_checklist||{});notify("ذخیره چک‌لیست ناموفق بود: "+error.message);}
    finally{setSaving(false);}
  };

  const saveEvidence=async(stepIndex:number,taskIndex:number)=>{
    if(!selected||!policy||!governed||!canUpdate||busy||routeEditing)return;
    const task=steps[stepIndex]?.tasks[taskIndex];if(!task||!taskUnlocked(steps,stepIndex,taskIndex,checklist))return;
    const reference=(evidenceInput[task.id]??policy.evidence[task.id]?.reference??"").trim();
    if(!reference){notify("شماره مدرک، نتیجه یا مستند تأیید را وارد کن.");return;}
    setSaving(true);
    try{
      const nextPolicy={...policy,evidence:{...policy.evidence,[task.id]:{reference,completed_at:new Date().toISOString(),completed_by:userId}}};
      const nextChecklist={...checklist,[task.id]:true};
      await updateTender(selected,{workflow_checklist:nextChecklist,workflow_data:{...selected.workflow_data,transaction_policy:nextPolicy}});
      setEvidenceInput(prev=>{const next={...prev};delete next[task.id];return next});
      if(steps[stepIndex].tasks.every(x=>nextChecklist[x.id])&&steps[stepIndex+1])setExpanded(steps[stepIndex+1].id);
      notify("انجام مرحله و مستند آن ثبت شد.");
    }catch(e:any){notify("ثبت مرحله ناموفق بود: "+e.message);}finally{setSaving(false);}
  };
  const reopenEvidence=async(stepIndex:number,taskIndex:number)=>{
    if(!selected||!policy||!canUpdate||busy||!["draft","preparing"].includes(selected.status))return;
    const task=steps[stepIndex].tasks[taskIndex],later=[...steps[stepIndex].tasks.slice(taskIndex+1),...steps.slice(stepIndex+1).flatMap(x=>x.tasks)];
    if(later.some(x=>checklist[x.id])){notify("ابتدا آخرین اقدام تکمیل‌شده را بازگشایی کن.");return;}
    setSaving(true);try{await updateTender(selected,{workflow_checklist:{...checklist,[task.id]:false}});}
    catch(e:any){notify("بازگشایی ناموفق بود: "+e.message);}finally{setSaving(false);}
  };

  const uploadFile=async(stepId:string,taskId:string,file:File)=>{
    if(!selected){notify("ابتدا اطلاعات پایه مناقصه را ذخیره کن.");return;}
    if(file.size>50*1024*1024){notify("حجم هر فایل حداکثر ۵۰ مگابایت است.");return;}
    setUploading(taskId);
    try{
      const safe=file.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]/g,"_").slice(-110)||"document";
      const path=companyId+"/"+selected.id+"/"+Date.now()+"-"+safe;
      const {error:uploadError}=await supabase.storage.from("tender-documents").upload(path,file,{contentType:file.type||"application/octet-stream",upsert:false});
      if(uploadError)throw uploadError;
      const entry={id:crypto.randomUUID(),step_id:stepId,task_id:taskId,name:file.name,path,size:file.size,type:file.type||"application/octet-stream",uploaded_at:new Date().toISOString()};
      const next=[...files,entry];
      try{await updateTender(selected,{workflow_files:next});}
      catch(updateError){await supabase.storage.from("tender-documents").remove([path]);throw updateError;}
      notify("فایل با موفقیت بارگذاری شد.");
    }catch(error:any){notify("بارگذاری فایل ناموفق بود: "+(error.message||"خطای نامشخص"));}
    finally{setUploading(null);}
  };

  const removeFile=async(file:any)=>{
    if(!selected||!window.confirm("این فایل از پرونده مناقصه حذف شود؟"))return;
    setSaving(true);
    try{
      await updateTender(selected,{workflow_files:files.filter(f=>f.id!==file.id)});
      const {error}=await supabase.storage.from("tender-documents").remove([file.path]);
      if(error)notify("پیوست از فهرست برداشته شد اما حذف فایل از فضای ذخیره‌سازی ناموفق بود: "+error.message);
    }catch(error:any){notify("حذف پیوست انجام نشد: "+error.message);}
    finally{setSaving(false);}
  };

  const downloadFile=async(file:any)=>{
    const {data,error}=await supabase.storage.from("tender-documents").createSignedUrl(file.path,60);
    if(error){notify("دریافت فایل ناموفق بود: "+error.message);return;}
    window.open(data.signedUrl,"_blank","noopener,noreferrer");
  };

  const exportReport=async()=>{
    if(!selected)return;
    const escapeHtml=(value:any)=>String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
    const statusLabels:Record<string,string>={draft:"پیش‌نویس",preparing:mode==="participating"?"در حال تهیه پیشنهاد":"در حال تهیه اسناد",submitted:"پیشنهاد ارائه‌شده",receiving_offers:"در حال دریافت پیشنهادها",evaluation:"در حال ارزیابی",awarded:"انتخاب پیمانکار",won:"برنده",lost:"عدم انتخاب",cancelled:"لغوشده",converted:"متصل به قرارداد"};
    const sections=steps.map(step=>{
      const tasks=step.tasks.map(task=>{
        const attached=files.filter(file=>file.step_id===step.id&&file.task_id===task.id).map(file=>escapeHtml(file.name));
        return "<li>"+(checklist[task.id]?"☑ ":"☐ ")+escapeHtml(task.label)+(policy?.evidence[task.id]?.reference?"<br><small>مستند ثبت‌شده: "+escapeHtml(policy.evidence[task.id].reference)+"</small>":"")+(attached.length?"<br><small>مدارک: "+attached.join("، ")+"</small>":"")+"</li>";
      }).join("");
      return "<section><h2>"+escapeHtml(step.title)+"</h2><ol>"+tasks+"</ol></section>";
    }).join("");
    const content="<article class='page'><h1>گزارش پرونده "+(mode==="participating"?"شرکت در مناقصه":"برگزاری مناقصه")+"</h1><table><tr><th>شماره مناقصه</th><td>"+escapeHtml(selected.tender_no||"—")+"</td></tr><tr><th>عنوان</th><td>"+escapeHtml(selected.title)+"</td></tr><tr><th>مهلت نهایی</th><td>"+escapeHtml(formatJalaliDate(selected.submission_deadline))+"</td></tr><tr><th>مسیر معامله</th><td>"+escapeHtml(regimeLabel(regimeFor(selected)))+"</td></tr>"+(governed&&policy?"<tr><th>نصاب و روش</th><td>"+escapeHtml(policy.thresholds.basis+" · "+transactionLabels[classify(form.estimated_amount,policy.thresholds)]+" · "+(policy.method?methodLabels[policy.method]:""))+"</td></tr>":"")+"<tr><th>وضعیت</th><td>"+escapeHtml(statusLabels[selected.status]||selected.status)+"</td></tr><tr><th>پیشرفت چک‌لیست</th><td>"+p.percent+"٪ ("+p.done+" از "+p.total+")</td></tr></table>"+sections+"</article>";
    try{
      const opened=await openPdfPrintWindow("گزارش پرونده مناقصه",content);
      if(!opened)notify("مرورگر پنجره خروجی PDF را مسدود کرد. اجازه بازشدن پنجره جدید را فعال کن.");
    }catch(error:any){notify("ساخت گزارش PDF ناموفق بود: "+(error.message||"خطای نامشخص"));}
  };

  const deleteRecord=async(row:TenderRow)=>{
    if(!canDelete||!window.confirm("پرونده مناقصه و تمام فایل‌های پیوست آن حذف شود؟"))return;
    const rowFiles=Array.isArray(row.workflow_files)?row.workflow_files:[];
    if(rowFiles.length){
      const {error}=await supabase.storage.from("tender-documents").remove(rowFiles.map((f:any)=>f.path));
      if(error){notify("حذف فایل‌های پرونده انجام نشد: "+error.message);return;}
    }
    const {error}=await supabase.from("tenders").delete().eq("id",row.id).eq("company_id",companyId).select("id").single();
    if(error){notify("حذف پرونده انجام نشد: "+error.message);return;}
    setRecords(old=>old.filter(x=>x.id!==row.id));notify("پرونده مناقصه حذف شد.");
  };

  const p=progressFor(steps,checklist);
  const openedStage=(idx:number)=>!governed||!!selected&&!routeEditing&&stageUnlocked(steps,idx,checklist);
  const workflowAvailable=!governed||!!selected&&!routeEditing;
  const routeLocked=!!selected&&governed&&!routeEditing;
  const routeOnly=!!governed&&!routeLocked&&intakePhase==="route";
  const policyProps=policy?{companyId,policy,change:setPolicy,form,role:mode,disabled:busy||!(selected?canUpdate:canCreate),locked:routeLocked,refreshCompany:!selected,onAmountChange:(value:string)=>setForm(v=>({...v,estimated_amount:value})),onContinue:()=>setIntakePhase("details"),onSettings,onDeadlineChange:(value:string)=>setForm(v=>({...v,submission_deadline:value})),notify}:null;
  const completedSteps=steps.filter(s=>s.tasks.every(t=>checklist[t.id])).length;

  if(loading)return <div className="tender-empty">در حال دریافت پرونده‌ها...</div>;
  if(listError)return <div className="tender-empty" role="alert">{listError}<button type="button" className="outline-button" onClick={onBack}>بازگشت به مناقصات</button></div>;
  if(editorOpen){
    return <div className="tender-workspace" dir="rtl">
      <div className="tender-workspace-head">
        <div><div className="eyebrow">{mode==="participating"&&policy?.mode==="free"?"شرکت در مناقصه":regimeLabel(policy?.mode||"legacy")} · {mode==="participating"?"شرکت در مناقصه":"برگزاری / انجام معامله"}</div><h2>{selected?.title||"پرونده جدید مناقصه"}</h2><p>{selected?.tender_no||"شماره پس از ثبت تعیین می‌شود"} · {p.done.toLocaleString("fa-IR")} از {p.total.toLocaleString("fa-IR")} اقدام انجام‌شده</p></div>
        <div className="tender-head-actions">{selected&&<button className="outline-button" onClick={exportReport}><Download size={15}/> دریافت گزارش پرونده</button>}<button className="outline-button" disabled={busy} onClick={()=>{resetEditor();}}><ArrowRight size={16}/> فهرست پرونده‌ها</button><button className="primary" onClick={()=>void save()} disabled={busy||routeOnly||!(selected?canUpdate:canCreate)}><Save size={16}/> ذخیره اطلاعات پایه</button></div>
      </div>
      {origin&&<div className="estimate-note">برآورد مبنا · {origin.title} · نسخه {origin.revision} · {formatTenderNumber(origin.amount)} ریال
       {onEstimate&&<button className="outline-button" onClick={()=>onEstimate(origin.id)}>باز کردن آخرین نسخه برآورد</button>}</div>}
      {selected&&mode==="issuing"&&<Suspense fallback={null}><TenderContract key={selected.id} companyId={companyId} company={companyName} tender={selected} project={projects.find(x=>x.id===selected.project_id)?.name||""} canEdit={canUpdate&&!busy} onContract={onContract} notify={notify} save={async draft=>{
        setSaving(true);try{await updateTender(selected,{workflow_data:{...selected.workflow_data,contractDraft:draft}})}finally{setSaving(false)}
      }}/></Suspense>}
      <div className="tender-progress"><div><span>پیشرفت چک‌لیست</span><b>{p.percent.toLocaleString("fa-IR")}٪</b></div><div className="tender-progress-track"><span style={{width:p.percent+"%"}}/></div></div>
      <div className="tender-tabs"><button className={detailTab==="summary"?"active":""} disabled={busy} onClick={()=>setDetailTab("summary")}>{governed?"۱. اطلاعات و تعیین مسیر الزامی":"۱. اطلاعات پایه مناقصه"}</button><button className={detailTab==="workflow"?"active":""} disabled={busy||!workflowAvailable} onClick={()=>setDetailTab("workflow")}>{governed?"۲. مراحل الزامی و مدارک":"۲. مراحل و مدارک"}</button>{mode==="issuing"&&<button className={detailTab==="documents"?"active":""} onClick={()=>setDetailTab("documents")} disabled={!selected||busy||!workflowAvailable}>{policy?.mode==="free"?"۳. اسناد و نتیجه معامله":"۳. اسناد و تأییدهای معامله"}</button>}</div>
      {detailTab==="documents"&&selected&&mode==="issuing"?<TenderDocumentsPanel regime={policy?.mode||"legacy"} companyId={companyId} companyName={companyName} tender={{...selected,project_name:projects.find(x=>x.id===form.project_id)?.name||""}} base={{...form,tender_type:governed&&policy?tenderTypeFor(policy):form.tender_type,project_name:projects.find(x=>x.id===form.project_id)?.name||""}} canUpdate={canUpdate} canManageDefaults={canManageDefaults} notify={notify} busy={busy} onSettings={onSettings} onSave={async workflowData=>{
        setSaving(true);
        try{await updateTender(selected,{workflow_data:workflowData});}
        finally{setSaving(false);}
      }}/>:detailTab==="workflow"&&workflowAvailable?<>
        <div className="tender-steps">{steps.map((step,index)=>{
          const done=step.tasks.filter(t=>checklist[t.id]).length;
          const unlocked=openedStage(index);
          const isOpen=unlocked&&expanded===step.id;
          return <section className={"tender-step "+(isOpen?"open":"")} key={step.id}>
            <button className="tender-step-toggle" disabled={!unlocked} onClick={()=>setExpanded(isOpen?"":step.id)}>
              <span className="tender-step-number">{(index+1).toLocaleString("fa-IR")}</span>
              <span className="tender-step-title"><b>{step.title}</b><small>{unlocked?done.toLocaleString("fa-IR")+" از "+step.tasks.length.toLocaleString("fa-IR")+" مورد":"پس از تکمیل مراحل قبلی باز می‌شود"}</small></span>
              <span className="tender-step-status">{done===step.tasks.length?<CheckCircle2 size={19}/>:<span>{Math.round(done*100/step.tasks.length).toLocaleString("fa-IR")}٪</span>}</span>
              {isOpen?<ChevronUp size={18}/>:<ChevronDown size={18}/>}
            </button>
            {isOpen&&<div className="tender-step-body"><p>{step.description}</p>
              {step.tasks.map((task,taskIndex)=><div className="tender-task" key={task.id}>
                {governed?<div className="policy-task"><div className="policy-task-title"><span>{checklist[task.id]?"✓":"○"}</span><b>{task.label}</b></div>{task.responsible&&<small>مسئول: {task.responsible}</small>}{task.id==="policy_contract_sign"&&signerSummary(policy?.configuration)&&<small className="tender-config-hint">صاحبان امضای ثبت‌شده: {signerSummary(policy?.configuration)}</small>}{task.id==="policy_commission"&&!!policy?.configuration?.commission_members.length&&<small className="tender-config-hint">اعضای کمیسیون: {policy.configuration.commission_members.map(m=>[m.name,m.title].filter(Boolean).join(" — ")).join("؛ ")}</small>}{taskUnlocked(steps,index,taskIndex,checklist)?<><label>مستند، نتیجه یا شماره تأیید *<textarea rows={2} value={evidenceInput[task.id]??policy?.evidence[task.id]?.reference??""} disabled={busy||!canUpdate||!!checklist[task.id]} onChange={e=>setEvidenceInput(old=>({...old,[task.id]:e.target.value}))}/></label>{checklist[task.id]?<button type="button" className="text-button" disabled={busy||!canUpdate||!["draft","preparing"].includes(selected?.status)} onClick={()=>void reopenEvidence(index,taskIndex)}>بازگشایی برای اصلاح</button>:<button className="primary" type="button" disabled={busy||!canUpdate||!(evidenceInput[task.id]??policy?.evidence[task.id]?.reference??"").trim()} onClick={()=>void saveEvidence(index,taskIndex)}><CheckCircle2 size={15}/> ثبت انجام و مستند</button>}</>:<small>ابتدا اقدام قبلی را تکمیل کن.</small>}</div>:<label className="tender-task-check"><input type="checkbox" checked={!!checklist[task.id]} disabled={!canUpdate||busy} onChange={e=>void saveChecklist({...checklist,[task.id]:e.target.checked})}/><span>{task.label}</span></label>}
                <div className="tender-task-files">
                  {files.filter(f=>f.step_id===step.id&&(!f.task_id||f.task_id===task.id)).map(file=><div className="tender-file" key={file.id}><FileText size={15}/><span>{file.name}</span><button type="button" onClick={()=>void downloadFile(file)} title="دریافت"><Download size={14}/></button>{canDelete&&<button type="button" disabled={busy||!canUpdate} onClick={()=>void removeFile(file)} title="حذف"><Trash2 size={14}/></button>}</div>)}
                  {canUpdate&&<label className="tender-upload"><Upload size={14}/>{uploading===task.id?"در حال بارگذاری...":task.fileHint?"بارگذاری: "+task.fileHint:"افزودن فایل"}<input type="file" hidden disabled={!selected||busy||(governed&&!taskUnlocked(steps,index,taskIndex,checklist))} onChange={(e:ChangeEvent<HTMLInputElement>)=>{const f=e.target.files?.[0];if(f)void uploadFile(step.id,task.id,f);e.target.value="";}}/></label>}
                </div>
              </div>)}
            </div>}
          </section>;
        })}</div>
      </>:routeOnly&&policyProps?<TenderPolicyIntake {...policyProps} phase="route"/>:<div className="tender-summary-grid tender-details-grid">
        {governed&&policy&&<div className="tender-route-summary wide"><div><small>برآورد اولیه</small><b>{formatTenderNumber(form.estimated_amount)} ریال</b></div><div><small>طبقه معامله</small><b>{transactionLabels[classify(form.estimated_amount,policy.thresholds)]||"—"}</b></div><div><small>روش معامله</small><b>{policy.method?methodLabels[policy.method]:"—"}</b></div>{!routeLocked&&<button type="button" className="outline-button" onClick={()=>setIntakePhase("route")}>اصلاح مبلغ و روش</button>}{routeLocked&&canUpdate&&!Object.values(checklist).some(Boolean)&&["draft","preparing"].includes(selected?.status)&&<button className="outline-button" type="button" disabled={busy} onClick={()=>{setRouteEditing(true);setIntakePhase("route")}}>اصلاح مسیر قبل از شروع مراحل</button>}</div>}
        {governed&&<h3 className="wide tender-detail-heading">۲. اطلاعات پایه معامله</h3>}
        <PdfOffer doc={selected?.workflow_data?.sourcePdf}/>
        <label>شماره مناقصه<input value={form.tender_no} onChange={e=>setForm(v=>({...v,tender_no:e.target.value}))}/></label>
        <label>عنوان مناقصه<input value={form.title} onChange={e=>setForm(v=>({...v,title:e.target.value}))}/></label>
        <label>پروژه مرتبط<select value={form.project_id} onChange={e=>setForm(v=>({...v,project_id:e.target.value}))}><option value="">بدون پروژه</option>{projects.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        {mode==="participating"?<label>کارفرما<select value={form.employer_entity_id} onChange={e=>setForm(v=>({...v,employer_entity_id:e.target.value}))}><option value="">انتخاب کنید</option>{entities.map(x=><option key={x.id} value={x.id}>{x.display_name}</option>)}</select></label>:<label>شرکت برگزارکننده<input value={companyName} readOnly/></label>}
        {!governed&&<label>نوع مناقصه<select aria-label="نوع مناقصه" value={form.tender_type} onChange={e=>setForm(v=>({...v,tender_type:e.target.value}))}><option value="">انتخاب نوع مناقصه</option><option value="public_single_stage">عمومی تک‌مرحله‌ای</option><option value="public_two_stage">عمومی دو‌مرحله‌ای</option><option value="limited">محدود</option><option value="price_inquiry">استعلام قیمت</option><option value="negotiated">{policy?.mode==="free"?"مذاکره مستقیم / توافقی":"ترک تشریفات"}</option><option value="other">سایر</option></select></label>}
        {(!governed||["public","limited"].includes(policy?.method||""))&&<><label>زمان تحویل اسناد مناقصه<PersianDatePicker value={form.documents_delivery_deadline||""} onChange={value=>setForm(v=>({...v,documents_delivery_deadline:value}))}/></label>
        {!governed&&<label>مهلت نهایی ارائه / دریافت پیشنهاد{routeLocked?<input readOnly value={formatJalaliDate(form.submission_deadline)}/>:<PersianDatePicker value={form.submission_deadline||""} onChange={value=>setForm(v=>({...v,submission_deadline:value}))}/>}</label>}
        <label>هشدار صفحه اصلی<select value={form.deadline_reminder_days||""} onChange={e=>setForm(v=>({...v,deadline_reminder_days:e.target.value}))}>{reminderLearning.ranked.map(o=><option key={o.value} value={o.value==="none"?"":o.value}>{o.label}{reminderLearning.first?.value===o.value?" — پیشنهاد سامانه":""}</option>)}</select></label></>}
        {!governed&&<label>برآورد اولیه (ریال)<input type="text" inputMode="decimal" readOnly={routeLocked} value={formatTenderNumber((form.estimated_amount||"").replace(/\.0+$/,""))} onChange={e=>setForm(v=>({...v,estimated_amount:normalizeTenderNumber(e.target.value).replace(/[^0-9.-]/g,"")}))}/></label>}
        <label>وضعیت<select aria-label="وضعیت" value={form.status} onChange={e=>setForm(v=>({...v,status:e.target.value}))}>{(mode==="participating"?[{value:"draft",label:"پیش‌نویس"},{value:"preparing",label:"در حال تهیه پیشنهاد"},{value:"submitted",label:"پیشنهاد ارائه‌شده"},{value:"won",label:"برنده"},{value:"lost",label:"عدم انتخاب"},{value:"cancelled",label:"لغوشده"}]:[{value:"draft",label:"پیش‌نویس"},{value:"preparing",label:"در حال تهیه اسناد"},{value:"receiving_offers",label:"دریافت پیشنهادها"},{value:"evaluation",label:"در حال ارزیابی"},{value:"awarded",label:"انتخاب پیمانکار"},{value:"cancelled",label:"لغوشده"}]).map(x=><option key={x.value} value={x.value} disabled={governed&&!statusAllowed(x.value,mode,steps,checklist)}>{x.label}</option>)}</select></label>
        <label className="wide">شرح محدوده کار / توضیحات<textarea rows={3} readOnly={routeLocked} value={form.scope_summary} onChange={e=>setForm(v=>({...v,scope_summary:e.target.value}))}/></label>
        {policyProps&&(governed||mode==="issuing")&&<TenderPolicyIntake {...policyProps} phase="requirements"/>}
        <label className="wide">یادداشت پرونده<textarea rows={2} value={form.notes} onChange={e=>setForm(v=>({...v,notes:e.target.value}))}/></label>
      </div>}
      <div className="tender-workspace-foot"><span>مراحل تکمیل‌شده: {completedSteps.toLocaleString("fa-IR")} از {steps.length.toLocaleString("fa-IR")}</span><button className="primary" onClick={()=>void save()} disabled={busy||routeOnly||!(selected?canUpdate:canCreate)}><Save size={16}/>{saving?"در حال ذخیره...":"ذخیره اطلاعات پایه"}</button></div>
    </div>;
  }

  return <div className="tender-workspace" dir="rtl">
    <div className="tender-workspace-head">
      <div><div className="eyebrow">{regime==="all"?(mode==="participating"&&!archiveOnly?"شرکت در مناقصه":"سوابق همه پرونده‌ها"):regimeLabel(regime)}</div><h2>{mode==="participating"?"شرکت در مناقصه کارفرما":"برگزاری مناقصه برای انتخاب پیمانکار جزء"}</h2><p>{mode==="participating"?"از دریافت اسناد تا تحویل پیشنهاد فنی و مالی، تمام اقدامات و مدارک در یک پرونده.":"از متره و برآورد تا ارزیابی پیشنهادها و کمیسیون معاملات، همه مراحل در یک پرونده."}</p></div>
      <div className="tender-head-actions"><button className="outline-button" onClick={onBack}><ArrowRight size={16}/> بازگشت به مناقصات</button>{canStart&&<button className="primary" onClick={()=>openEditor(null)}><Plus size={16}/> {archiveOnly?"افزودن دستی مناقصه":"شروع پرونده جدید"}</button>}</div>
    </div>
    <div className="tender-list-toolbar"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="جستجو در شماره، عنوان و اطلاعات پرونده..."/><span>{filtered.length.toLocaleString("fa-IR")} پرونده</span></div>
    {!loading&&!listError&&<ReportList reportKey={userId+":"+companyId+":tenders:"+mode+":"+regime} title="فهرست مناقصات" companyName={companyName} all={scopedRecords} filtered={filtered} defaults={["tender_no","title","regime","method","status","submission_deadline","estimated_amount","checklist_progress"]} columns={[
    simpleColumn("tender_no","شماره مناقصه"),simpleColumn("title","موضوع"),{key:"regime",label:"مسیر معامله",value:r=>mode==="participating"&&regimeFor(r)==="free"?"شرکت در مناقصه":regimeLabel(regimeFor(r))},{key:"method",label:"روش معامله",value:r=>{const p=policyFor(r);return p?.mode==="regulated"&&p.method?methodLabels[p.method]:({public_single_stage:"عمومی تک‌مرحله‌ای",public_two_stage:"عمومی دو‌مرحله‌ای",limited:"محدود",price_inquiry:"استعلام",negotiated:p?.mode==="free"?"مذاکره مستقیم":"ترک تشریفات",other:"سایر"} as Record<string,string>)[r.tender_type]||"—";}},simpleColumn("status","وضعیت",v=>({draft:"پیش‌نویس",preparing:mode==="participating"?"در حال تهیه پیشنهاد":"در حال تهیه اسناد",submitted:"پیشنهاد ارائه‌شده",receiving_offers:"در حال دریافت پیشنهادها",evaluation:"در حال ارزیابی",awarded:"انتخاب پیمانکار",won:"برنده",lost:"عدم انتخاب",cancelled:"لغوشده",converted:"متصل به قرارداد",completed:"تکمیل‌شده",terminated:"متوقف‌شده"} as Record<string,string>)[v]||v),simpleColumn("submission_deadline","مهلت",v=>formatJalaliDate(v)),simpleColumn("estimated_amount","مبلغ برآورد",undefined,true),simpleColumn("project_id","پروژه",v=>projects.find(p=>p.id===v)?.name||"—"),simpleColumn("employer_entity_id","کارفرما",v=>entities.find(p=>p.id===v)?.display_name||"—"),simpleColumn("notes","توضیحات")
    ,{key:"checklist_progress",label:"تکمیل چک‌لیست",value:r=>progressFor(stepsFor(policyFor(r),r.estimated_amount),r.workflow_checklist||{}).percent.toLocaleString("fa-IR")+"٪"}]} externalSearch actions={row=><>{<button className="outline-button" onClick={()=>openEditor(row)}><Pencil size={14}/> {canUpdate?"ویرایش اطلاعات پایه و پرونده":"مشاهده پرونده"}</button>}{canDelete&&<button className="danger-outline" onClick={()=>void deleteRecord(row)}><Trash2 size={14}/> حذف</button>}</>} empty={<div className="tender-empty"><FolderOpen size={30}/><b>پرونده‌ای پیدا نشد</b>{canStart&&<button className="primary" onClick={()=>openEditor(null)}><Plus size={16}/> ایجاد پرونده</button>}</div>}/>}

  </div>;
}
