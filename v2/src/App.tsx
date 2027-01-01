import {PreferencesContext,useWorkspacePreferences} from "./workspacePreferences";
import type {EstimateSource,TenderSource} from "./projectFlow";
import {LearningProvider,LearningHint,LearnedNativeOptions,LearnedTextInput,textLearningChoices,learnableFormFields,learningModules,optionFeedback,useLearningOptions,viewChoices} from "./ModuleLearning";
import {recordFeedback,type LearningModule} from "./suggestionMemory";
import "./learning.css";
import {displayMoney,isMoneyField,reportCell} from "./reportWorkbook";
import {ReportControls,useReportColumns,orderedColumns,columnWidth,type ReportColumn} from "./ReportControls";
import {contractReference} from "./contractPresentation";
import {contractStatuses} from "./contractStatus";
import {ContractStatusControl,StatusFilter} from "./ContractStatusControl";
import {WideContract} from "./WideContract";
import {currencyLabel} from "./contractPresentation";
import {CompanyRecords} from "./CompanyRecords";
import {retirementRequests,setRetirement} from "./companyRepository";
import {callbackURL} from "./Recovery";
import {Identity, Account, Entrance, CopyrightFooter, authMessage} from "./Entry";
import {Connection, QuickFind, Overview, SectionBoundary} from "./Workspace";
import {arrange,asPhone,collectPages,persianCount,searchText,todayLabel} from "./workspaceData";
import {todayInTehran} from "./jalali";
import {CalendarDays,ChevronLeft, RotateCw, ArrowUp, ArrowDown, AlertCircle} from "lucide-react";
import { Fragment, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  Activity, Archive, ArrowRight, BadgeCheck, BookOpen, Building2, Calculator, CalendarClock,
  CheckCircle2, ChevronDown, ClipboardList, FileCheck2, FileText, FolderKanban, Gauge, Grid2X2, List as ListIcon,
  FileSpreadsheet, HardHat, Landmark, LayoutGrid, LogOut, Mail, Menu, Plus, Pencil, Search, Settings, ShieldCheck,
  Users, Wallet, X, Wrench, BriefcaseBusiness, Handshake, ChartNoAxesCombined, ChevronRight, Eye, Trash2
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {columnCount,columnThemes,paletteFor,themeKey,paintKey,readPaint,type Paint} from "./moduleTheme";
import {PaintPanel} from "./PaintPanel";
import {ThemePicker} from "./ThemePicker";
import { supabase } from "./supabase";
const LearningAdminPanel=lazy(()=>import("./LearningAdminPanel").then(m=>({default:m.LearningAdminPanel})));
const GanttPanel=lazy(()=>import("./AdvancedPanels").then(m=>({default:m.GanttPanel})));
const ProjectAccessPanel=lazy(()=>import("./AdvancedPanels").then(m=>({default:m.ProjectAccessPanel})));
const ReportsPanel=lazy(()=>import("./AdvancedPanels").then(m=>({default:m.ReportsPanel})));
const TeamPanel=lazy(()=>import("./AdvancedPanels").then(m=>({default:m.TeamPanel})));
import {RecordSource,ContractFilter,ParentLinks,relationOptions} from "./NativeRecords";
const TenderWorkflowPanel = lazy(() => import("./TenderWorkflowPanel").then(m=>({default:m.TenderWorkflowPanel})));
const TenderSettingsPanel = lazy(() => import("./TenderSettingsPanel").then(m=>({default:m.TenderSettingsPanel})));
const ContractBuilderPanel = lazy(() => import("./ContractBuilderPanel").then(m=>({default:m.ContractBuilderPanel})));
const ContractTemplateGallery = lazy(() => import("./ContractBuilderPanel").then(m=>({default:m.ContractTemplateGallery})));
const ReferencePanel = lazy(() => import("./ReferencePanel").then(m=>({default:m.ReferencePanel})));
const EstimatePanel = lazy(() => import("./EstimatePanel").then(m=>({default:m.EstimatePanel})));
const AmendmentsPanel = lazy(() => import("./AmendmentsPanel").then(m=>({default:m.AmendmentsPanel})));
import { PersianDatePicker, formatJalaliDate } from "./PersianDatePicker";

type FieldType = "text" | "number" | "date" | "textarea" | "select";
type Field = { name: string; label: string; type?: FieldType; required?: boolean; readOnly?: boolean; options?: { value: string; label: string }[]; lookup?: "entities" | "projects" | "tenders" | "contracts" | "progress_bills" | "project_documents" | "contract_items" };
type ModuleDef = { id: string; title: string; desc: string; icon: LucideIcon; table?: string; fields?: Field[]; columns?: string[]; filter?: { field: string; value: string }; fixed?: Record<string, any> };

const permissionKey=(id:string)=>id==="bill_items"?"billing":id==="amendments"?"contracts":id==="references"?"documents":id;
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
    {name:"national_id",label:"کد ملی / شناسه ملی"},{name:"registration_no",label:"شماره ثبت"},{name:"economic_code",label:"کد اقتصادی"},
    {name:"phone",label:"تلفن ثابت"},{name:"mobile",label:"تلفن همراه"},{name:"email",label:"ایمیل"},{name:"authorized_signatories",label:"صاحبان امضا (هر خط: نام | سمت)",type:"textarea"},{name:"address",label:"نشانی",type:"textarea"},{name:"notes",label:"توضیحات",type:"textarea"}
  ]},
  { id: "tenders", title: "مناقصات", desc: "ثبت و پیگیری مناقصات مستقل یا مرتبط با پروژه", icon: ClipboardList, table: "tenders", columns: ["tender_no","title","tender_type","estimated_amount","submission_deadline","status"], fields: [
    {name:"tender_no",label:"شماره مناقصه"},{name:"title",label:"عنوان مناقصه",required:true},{name:"project_id",label:"پروژه مرتبط (اختیاری)",type:"select",lookup:"projects"},
    {name:"employer_entity_id",label:"کارفرما",type:"select",lookup:"entities"},{name:"tender_type",label:"نوع مناقصه",type:"select",options:[{value:"public_single_stage",label:"عمومی تک‌مرحله‌ای"},{value:"public_two_stage",label:"عمومی دو‌مرحله‌ای"},{value:"limited",label:"محدود"},{value:"price_inquiry",label:"استعلام قیمت"},{value:"negotiated",label:"ترک تشریفات"},{value:"other",label:"سایر"}]},
    {name:"submission_deadline",label:"مهلت ارائه پیشنهاد",type:"date"},{name:"estimated_amount",label:"برآورد اولیه",type:"number"},
    {name:"status",label:"وضعیت",type:"select",options:[{value:"draft",label:"پیش‌نویس"},{value:"preparing",label:"در حال تهیه پیشنهاد"},{value:"submitted",label:"پیشنهاد ارائه‌شده"},{value:"won",label:"برنده"},{value:"lost",label:"بازنده"},{value:"cancelled",label:"لغوشده"},{value:"converted",label:"متصل به قرارداد"}]},{name:"notes",label:"توضیحات",type:"textarea"}
  ]},
  { id: "contracts", title: "قراردادها", desc: "قراردادهای اصلی، جزء و واگذاری‌های چندسطحی", icon: Handshake, table: "contracts", columns: ["contract_no","title","counterparty_entity_id","contract_amount","currency","status"], fields: [
    {name:"contract_no",label:"شماره قرارداد"},{name:"internal_no",label:"شماره ثبت داخلی"},{name:"title",label:"موضوع قرارداد",required:true},{name:"contract_kind",label:"نوع قرارداد",type:"select",options:[{value:"main",label:"قرارداد اصلی"},{value:"subcontract",label:"پیمان جزء"},{value:"secondary_subcontract",label:"واگذاری فرعی"},{value:"supply",label:"تأمین کالا"},{value:"consultancy",label:"مشاوره"},{value:"other",label:"سایر"}]},
    {name:"project_id",label:"پروژه مرتبط (اختیاری)",type:"select",lookup:"projects"},{name:"tender_id",label:"مناقصه مرتبط (اختیاری)",type:"select",lookup:"tenders"},{name:"parent_contract_id",label:"قرارداد مادر (اختیاری)",type:"select",lookup:"contracts"},{name:"counterparty_entity_id",label:"طرف قرارداد",type:"select",lookup:"entities"},
    {name:"contract_amount",label:"مبلغ قرارداد",type:"number"},{name:"currency",label:"واحد پول",type:"select",options:[{value:"IRR",label:"ریال"},{value:"IRT",label:"تومان"},{value:"USD",label:"دلار"},{value:"EUR",label:"یورو"}]},
    {name:"sign_date",label:"تاریخ امضا",type:"date"},{name:"start_date",label:"تاریخ شروع",type:"date"},{name:"end_date",label:"تاریخ پایان",type:"date"},
    {name:"status",label:"وضعیت",type:"select",options:contractStatuses},{name:"description",label:"شرح و شرایط",type:"textarea"}
  ]},
  { id: "amendments", title: "الحاقیه‌ها", desc: "ثبت، مدیریت و پیگیری مستقل الحاقیه‌های ریالی، زمانی و اصلاح مفاد قراردادها", icon: FileCheck2 },
  { id: "employees", title: "پرسنل و منابع انسانی", desc: "پرونده پرسنلی، سمت، واحد سازمانی و وضعیت همکاری", icon: HardHat, table: "employees", columns: ["employee_no","entity_id","job_title","department","employment_status"], fields: [
    {name:"entity_id",label:"شخص",type:"select",lookup:"entities",required:true},{name:"employee_no",label:"شماره پرسنلی"},{name:"job_title",label:"سمت سازمانی"},{name:"department",label:"واحد سازمانی"},
    {name:"employment_status",label:"وضعیت همکاری",type:"select",options:[{value:"active",label:"فعال"},{value:"inactive",label:"غیرفعال"},{value:"on_leave",label:"مرخصی"}]},{name:"hire_date",label:"تاریخ شروع همکاری",type:"date"},{name:"notes",label:"توضیحات",type:"textarea"}
  ]},
  { id: "references", title: "مراجع", desc: "فهارس بها، شاخص‌های تعدیل، بخشنامه‌ها و نشریات فنی", icon: BookOpen },
  { id: "documents", title: "مدیریت اسناد", desc: "ثبت مدارک، نقشه‌ها، نسخه‌ها و وضعیت بررسی", icon: FileText, table: "project_documents", columns: ["document_no","title","document_type","discipline","revision","status"], fields: [
    {name:"document_no",label:"شماره مدرک"},{name:"title",label:"عنوان مدرک",required:true},{name:"project_id",label:"پروژه",type:"select",lookup:"projects"},{name:"contract_id",label:"قرارداد",type:"select",lookup:"contracts"},
    {name:"document_type",label:"نوع مدرک",type:"select",options:[{value:"drawing",label:"نقشه"},{value:"shop_drawing",label:"شاپ‌دراوینگ"},{value:"submittal",label:"تأییدیه مصالح"},{value:"letter",label:"نامه"},{value:"minutes",label:"صورت‌جلسه"},{value:"contract",label:"قرارداد"},{value:"other",label:"سایر"}]},
    {name:"discipline",label:"رشته"},{name:"revision",label:"شماره ویرایش"},{name:"document_date",label:"تاریخ مدرک",type:"date"},
    {name:"status",label:"وضعیت",type:"select",options:[{value:"draft",label:"پیش‌نویس"},{value:"submitted",label:"ارسال‌شده"},{value:"under_review",label:"در حال بررسی"},{value:"approved",label:"تأییدشده"},{value:"rejected",label:"ردشده"},{value:"superseded",label:"منسوخ"}]},
    {name:"description",label:"توضیحات",type:"textarea"}
  ]},
  { id: "technical", title: "مدیریت فنی", desc: "بررسی نقشه‌ها، شاپ‌دراوینگ، RFI و تأییدیه مصالح", icon: Wrench, table: "technical_reviews", columns: ["reference_no","title","review_type","review_status","decision_date"], fields: [
    {name:"project_id",label:"پروژه",type:"select",lookup:"projects"},{name:"contract_id",label:"قرارداد",type:"select",lookup:"contracts"},{name:"document_id",label:"مدرک مرتبط",type:"select",lookup:"project_documents"},
    {name:"review_type",label:"نوع بررسی",type:"select",options:[{value:"drawing",label:"نقشه"},{value:"shop_drawing",label:"شاپ‌دراوینگ"},{value:"material_submittal",label:"تأییدیه مصالح"},{value:"rfi",label:"RFI"},{value:"technical_query",label:"استعلام فنی"},{value:"method_statement",label:"روش اجرا"},{value:"other",label:"سایر"}]},
    {name:"title",label:"عنوان موضوع",required:true},{name:"reference_no",label:"شماره ارجاع"},{name:"review_status",label:"وضعیت بررسی",type:"select",options:[{value:"draft",label:"پیش‌نویس"},{value:"submitted",label:"ارسال‌شده"},{value:"under_review",label:"در حال بررسی"},{value:"approved",label:"تأییدشده"},{value:"approved_with_comments",label:"تأیید با اصلاحات"},{value:"rejected",label:"ردشده"},{value:"resubmit",label:"ارسال مجدد"}]},
    {name:"submitted_at",label:"تاریخ ارسال",type:"date"},{name:"decision_date",label:"تاریخ اعلام نظر",type:"date"},{name:"responsible",label:"مسئول پیگیری"},{name:"comments",label:"شرح و نظرات",type:"textarea"}
  ]},
  { id: "quantities", title: "متره و برآورد", desc: "ردیف‌های قراردادی، مقادیر و آنالیز قیمت", icon: Calculator, table: "contract_items", columns: ["contract_id","item_no","description","unit","quantity","unit_price","amount"], fields: [
    {name:"contract_id",label:"قرارداد",type:"select",lookup:"contracts",required:true},{name:"item_no",label:"شماره ردیف"},{name:"description",label:"شرح ردیف",required:true},{name:"unit",label:"واحد"},
    {name:"quantity",label:"مقدار",type:"number"},{name:"unit_price",label:"بهای واحد",type:"number"},{name:"amount",label:"مبلغ ردیف",type:"number",readOnly:true},{name:"notes",label:"توضیحات",type:"textarea"}
  ]},
  { id: "planning", title: "برنامه‌ریزی و کنترل پروژه", desc: "ساختار شکست کار، زمان‌بندی و پیشرفت", icon: CalendarClock, table: "project_tasks", columns: ["task_code","title","baseline_start","baseline_finish","progress_percent","status"], fields: [
    {name:"project_id",label:"پروژه",type:"select",lookup:"projects",required:true},{name:"task_code",label:"کد فعالیت"},{name:"title",label:"عنوان فعالیت",required:true},
    {name:"baseline_start",label:"شروع مبنا",type:"date"},{name:"baseline_finish",label:"پایان مبنا",type:"date"},{name:"actual_start",label:"شروع واقعی",type:"date"},{name:"actual_finish",label:"پایان واقعی",type:"date"},
    {name:"weight",label:"وزن فعالیت (درصد)",type:"number"},{name:"progress_percent",label:"پیشرفت (درصد)",type:"number"},
    {name:"status",label:"وضعیت",type:"select",options:[{value:"not_started",label:"شروع‌نشده"},{value:"in_progress",label:"در حال اجرا"},{value:"delayed",label:"دارای تأخیر"},{value:"completed",label:"تکمیل‌شده"},{value:"on_hold",label:"متوقف"}]},
    {name:"responsible",label:"مسئول"},{name:"notes",label:"توضیحات",type:"textarea"}
  ]},
  { id: "billing", title: "صورت‌وضعیت", desc: "صورت‌وضعیت‌های موقت، قطعی و پیش‌پرداخت", icon: Wallet, table: "progress_bills", columns: ["bill_no","contract_id","period_end","gross_amount","paid_amount","status"], fields: [
    {name:"project_id",label:"پروژه (اختیاری)",type:"select",lookup:"projects"},{name:"contract_id",label:"قرارداد",type:"select",lookup:"contracts"},
    {name:"bill_no",label:"شماره صورت‌وضعیت"},{name:"bill_type",label:"نوع صورت‌وضعیت",type:"select",options:[{value:"interim",label:"موقت"},{value:"final",label:"قطعی"},{value:"advance",label:"پیش‌پرداخت"},{value:"settlement",label:"تسویه"}]},
    {name:"period_start",label:"شروع دوره کارکرد",type:"date"},{name:"period_end",label:"پایان دوره کارکرد",type:"date"},{name:"claimed_amount",label:"مبلغ ادعایی دوره",type:"number"},{name:"gross_amount",label:"ناخالص دوره",type:"number"},{name:"deductions",label:"کسورات",type:"number"},
    {name:"net_amount",label:"خالص پس از کسورات",type:"number",readOnly:true},{name:"materials_amount",label:"مصالح پای کار",type:"number"},
    {name:"paid_amount",label:"خالص پرداختی",type:"number"},{name:"payment_date",label:"تاریخ پرداخت",type:"date"},
    {name:"status",label:"وضعیت",type:"select",options:[{value:"draft",label:"پیش‌نویس"},{value:"submitted",label:"ارسال‌شده"},{value:"under_review",label:"در حال رسیدگی"},{value:"approved",label:"تأییدشده"},{value:"rejected",label:"مردود"},{value:"paid",label:"پرداخت‌شده"}]},
    {name:"submission_date",label:"تاریخ ارسال",type:"date"},{name:"approval_date",label:"تاریخ تأیید",type:"date"},{name:"notes",label:"توضیحات",type:"textarea"}
  ]},
  { id: "bill_items", title: "ریزآیتم‌های صورت‌وضعیت", desc: "ثبت مقادیر کارکرد و محاسبه خودکار مبلغ ناخالص صورت‌وضعیت", icon: Calculator, table: "progress_bill_items", columns: ["progress_bill_id","contract_item_id","description","unit","quantity","unit_price","amount"], fields: [
    {name:"progress_bill_id",label:"صورت‌وضعیت",type:"select",lookup:"progress_bills",required:true},
    {name:"contract_item_id",label:"ردیف متناظر فهرست‌بها (اختیاری)",type:"select",lookup:"contract_items"},
    {name:"description",label:"شرح عملیات",required:true},{name:"unit",label:"واحد"},
    {name:"quantity",label:"مقدار کارکرد",type:"number",required:true},{name:"unit_price",label:"بهای واحد",type:"number",required:true},{name:"amount",label:"مبلغ ردیف محاسبه‌شده",type:"number",readOnly:true}
  ]},
  { id: "adjustment", title: "تعدیل", desc: "صورت‌وضعیت‌های تعدیل و محاسبه بر اساس شاخص", icon: ChartNoAxesCombined, table: "adjustments", columns: ["index_period","contract_id","claimed_amount","adjusted_amount","approval_date","status"], fields: [
    {name:"contract_id",label:"قرارداد",type:"select",lookup:"contracts"},{name:"progress_bill_id",label:"صورت‌وضعیت مرتبط / آغاز بازه",type:"select",lookup:"progress_bills"},
    {name:"progress_bill_end_id",label:"پایان بازه (برای چند صورت‌وضعیت)",type:"select",lookup:"progress_bills"},
    {name:"submission_date",label:"تاریخ ارسال",type:"date"},{name:"approval_date",label:"تاریخ ابلاغ",type:"date"},
    {name:"claimed_amount",label:"مبلغ ادعایی دوره",type:"number"},{name:"reported_amount",label:"مبلغ دوره طبق صورت‌وضعیت (جایگزین فرمول)",type:"number"},
    {name:"index_period",label:"شماره / دوره تعدیل",required:true},{name:"base_amount",label:"مبلغ پایه مشمول تعدیل",type:"number",required:true},{name:"coefficient",label:"ضریب تعدیل",type:"number"},
    {name:"base_index",label:"شاخص مبنا",type:"number",required:true},{name:"current_index",label:"شاخص دوره",type:"number",required:true},{name:"adjusted_amount",label:"مبلغ تعدیل دوره",type:"number",readOnly:true},
    {name:"status",label:"وضعیت",type:"select",options:[{value:"draft",label:"پیش‌نویس"},{value:"calculated",label:"محاسبه‌شده"},{value:"submitted",label:"ارسال‌شده"},{value:"approved",label:"تأییدشده"},{value:"paid",label:"پرداخت‌شده"}]},{name:"notes",label:"توضیحات",type:"textarea"}
  ]},
  { id: "correspondence", title: "مکاتبات", desc: "نامه‌های وارده، صادره، پاسخ و مهلت پیگیری", icon: Mail, table: "correspondence", columns: ["letter_no","subject","direction","letter_date","response_due","status"], fields: [
    {name:"project_id",label:"پروژه",type:"select",lookup:"projects"},{name:"contract_id",label:"قرارداد",type:"select",lookup:"contracts"},{name:"letter_no",label:"شماره نامه"},{name:"subject",label:"موضوع نامه",required:true},
    {name:"direction",label:"نوع نامه",type:"select",required:true,options:[{value:"incoming",label:"وارده"},{value:"outgoing",label:"صادره"},{value:"internal",label:"داخلی"}]},
    {name:"sender_entity_id",label:"فرستنده",type:"select",lookup:"entities"},{name:"receiver_entity_id",label:"گیرنده",type:"select",lookup:"entities"},
    {name:"letter_date",label:"تاریخ نامه",type:"date"},{name:"response_due",label:"مهلت پاسخ",type:"date"},{name:"status",label:"وضعیت پیگیری",type:"select",options:[{value:"open",label:"باز"},{value:"in_progress",label:"در حال پیگیری"},{value:"answered",label:"پاسخ داده‌شده"},{value:"closed",label:"بسته‌شده"},{value:"archived",label:"بایگانی"}]},
    {name:"body",label:"متن / خلاصه نامه",type:"textarea"}
  ]},
  { id: "claims", title: "ادعاها و تأخیرات", desc: "ثبت ادعاهای زمانی و مالی و وضعیت رسیدگی", icon: Activity, table: "claims", columns: ["claim_no","title","requested_days","approved_days","requested_amount","status"], fields: [
    {name:"project_id",label:"پروژه",type:"select",lookup:"projects"},{name:"contract_id",label:"قرارداد",type:"select",lookup:"contracts"},{name:"claim_no",label:"شماره ادعا"},{name:"title",label:"عنوان ادعا",required:true},
    {name:"cause",label:"علت / مبنای ادعا"},{name:"event_date",label:"تاریخ رویداد",type:"date"},{name:"requested_days",label:"مدت درخواستی (روز)",type:"number"},{name:"approved_days",label:"مدت تأییدشده (روز)",type:"number"},
    {name:"requested_amount",label:"مبلغ درخواستی",type:"number"},{name:"approved_amount",label:"مبلغ تأییدشده",type:"number"},
    {name:"status",label:"وضعیت",type:"select",options:[{value:"draft",label:"پیش‌نویس"},{value:"submitted",label:"ارسال‌شده"},{value:"under_review",label:"در حال بررسی"},{value:"partially_approved",label:"تأیید جزئی"},{value:"approved",label:"تأییدشده"},{value:"rejected",label:"ردشده"},{value:"closed",label:"مختومه"}]},
    {name:"description",label:"شرح و مستندات ادعا",type:"textarea"}
  ]},
  { id: "subcontractors", title: "پیمانکاران جزء", desc: "قراردادهای واگذاری و پیمانکاران جزء", icon: BriefcaseBusiness, table: "contracts", filter:{field:"contract_kind",value:"subcontract"}, fixed:{contract_kind:"subcontract"}, columns: ["contract_no","parent_contract_id","title","counterparty_entity_id","contract_amount","status"], fields: [
    {name:"contract_no",label:"شماره قرارداد جزء"},{name:"internal_no",label:"شماره ثبت داخلی"},{name:"title",label:"موضوع واگذاری",required:true},{name:"project_id",label:"پروژه",type:"select",lookup:"projects"},{name:"parent_contract_id",label:"قرارداد مادر",type:"select",lookup:"contracts"},
    {name:"counterparty_entity_id",label:"پیمانکار جزء",type:"select",lookup:"entities"},{name:"contract_amount",label:"مبلغ قرارداد",type:"number"},{name:"sign_date",label:"تاریخ امضا",type:"date"},{name:"start_date",label:"تاریخ شروع",type:"date"},{name:"end_date",label:"تاریخ پایان",type:"date"},
    {name:"status",label:"وضعیت",type:"select",options:contractStatuses},{name:"description",label:"توضیحات",type:"textarea"}
  ]},
  { id: "quality", title: "کنترل کیفیت", desc: "بازرسی، عدم انطباق و سوابق کنترل کیفیت", icon: BadgeCheck, table: "quality_records", columns: ["record_no","title","inspection_type","inspected_at","inspector","status"], fields: [
    {name:"project_id",label:"پروژه",type:"select",lookup:"projects"},{name:"document_id",label:"مدرک مرتبط",type:"select",lookup:"project_documents"},{name:"record_no",label:"شماره گزارش"},{name:"title",label:"عنوان بازرسی",required:true},
    {name:"inspection_type",label:"نوع بازرسی"},{name:"inspected_at",label:"تاریخ بازرسی",type:"date"},{name:"inspector",label:"بازرس"},
    {name:"status",label:"نتیجه",type:"select",options:[{value:"pending",label:"در انتظار"},{value:"accepted",label:"مورد تأیید"},{value:"rejected",label:"ردشده"},{value:"nonconformity",label:"عدم انطباق"},{value:"closed",label:"بسته‌شده"}]},
    {name:"nonconformity_no",label:"شماره عدم انطباق"},{name:"description",label:"شرح",type:"textarea"}
  ]},
  { id: "handover", title: "تحویل پروژه", desc: "تحویل موقت، تحویل جزئی، رفع نقص و تحویل قطعی", icon: FileCheck2, table: "handover_events", columns: ["project_id","event_type","event_date","status","outstanding_items"], fields: [
    {name:"project_id",label:"پروژه",type:"select",lookup:"projects",required:true},{name:"event_type",label:"نوع تحویل",type:"select",required:true,options:[{value:"temporary",label:"تحویل موقت"},{value:"partial",label:"تحویل جزئی"},{value:"final",label:"تحویل قطعی"},{value:"defects_clearance",label:"رفع نواقص"}]},
    {name:"event_date",label:"تاریخ",type:"date"},{name:"status",label:"وضعیت",type:"select",options:[{value:"planned",label:"برنامه‌ریزی‌شده"},{value:"requested",label:"درخواست‌شده"},{value:"inspected",label:"بازدیدشده"},{value:"accepted",label:"پذیرفته‌شده"},{value:"rejected",label:"ردشده"},{value:"completed",label:"تکمیل‌شده"}]},
    {name:"outstanding_items",label:"تعداد نواقص باز",type:"number"},{name:"description",label:"توضیحات",type:"textarea"}
  ]},
  { id: "finance", title: "هزینه‌ها و درآمدها", desc: "ثبت گردش مالی، هزینه‌ها و تعهدات پروژه", icon: Landmark, table: "project_cost_entries", columns: ["entry_type","title","project_id","contract_id","amount","entry_date","status"], fields: [
    {name:"project_id",label:"پروژه",type:"select",lookup:"projects"},{name:"contract_id",label:"قرارداد",type:"select",lookup:"contracts"},{name:"entry_type",label:"نوع گردش",type:"select",required:true,options:[{value:"income",label:"درآمد"},{value:"cost",label:"هزینه"},{value:"payment",label:"پرداخت"},{value:"receipt",label:"دریافت"},{value:"commitment",label:"تعهد"}]},
    {name:"title",label:"شرح گردش مالی",required:true},{name:"amount",label:"مبلغ",type:"number"},{name:"entry_date",label:"تاریخ",type:"date"},{name:"reference_no",label:"شماره مرجع"},
    {name:"status",label:"وضعیت",type:"select",options:[{value:"draft",label:"پیش‌نویس"},{value:"registered",label:"ثبت‌شده"},{value:"approved",label:"تأییدشده"},{value:"paid",label:"پرداخت‌شده"},{value:"cancelled",label:"لغوشده"}]},{name:"notes",label:"توضیحات",type:"textarea"}
  ]},
  { id: "team", title: "کاربران و اعضای شرکت", desc: "دعوت کاربران، نقش‌ها و مدیریت عضویت سازمانی", icon: Users },
  { id: "project_access", title: "دسترسی پروژه‌ها", desc: "تخصیص کاربران و نقش‌ها در هر پروژه", icon: ShieldCheck },
  { id: "reports", title: "گزارش‌های مدیریتی", desc: "گزارش‌ها و شاخص‌های عملکرد", icon: ChartNoAxesCombined },
  { id:"learning_admin",title:"مرکز یادگیری سامانه",desc:"مشاهده و اصلاح دانش مشترک همه شرکت‌ها",icon:ShieldCheck },
  { id: "settings", title: "تنظیمات و دسترسی‌ها", desc: "مدیریت سطح دسترسی نقش‌ها به ماژول‌های سامانه", icon: Settings, table: "company_role_permissions", columns: ["role","module_key","can_view","can_create","can_update","can_delete"], fields: [
    {name:"role",label:"نقش سازمانی",type:"select",required:true,options:[{value:"owner",label:"مالک"},{value:"company_admin",label:"مدیر شرکت"},{value:"project_manager",label:"مدیر پروژه"},{value:"technical_manager",label:"مدیر فنی"},{value:"finance_manager",label:"مدیر مالی"},{value:"contract_manager",label:"مدیر قراردادها"},{value:"staff",label:"کارشناس"},{value:"viewer",label:"فقط مشاهده"}]},
    {name:"module_key",label:"ماژول",type:"select",required:true,options:[{value:"projects",label:"پروژه‌ها"},{value:"entities",label:"اشخاص و سازمان‌ها"},{value:"tenders",label:"مناقصات"},{value:"contracts",label:"قراردادها"},{value:"employees",label:"پرسنل"},{value:"documents",label:"اسناد"},{value:"technical",label:"مدیریت فنی"},{value:"quantities",label:"متره و برآورد"},{value:"planning",label:"کنترل پروژه"},{value:"billing",label:"صورت‌وضعیت"},{value:"adjustment",label:"تعدیل"},{value:"correspondence",label:"مکاتبات"},{value:"claims",label:"ادعاها"},{value:"subcontractors",label:"پیمانکاران جزء"},{value:"quality",label:"کنترل کیفیت"},{value:"handover",label:"تحویل پروژه"},{value:"finance",label:"مالی"},{value:"reports",label:"گزارش‌ها"},{value:"settings",label:"تنظیمات"}]},
    {name:"can_view",label:"اجازه مشاهده",type:"select",options:[{value:"true",label:"مجاز"},{value:"false",label:"غیرمجاز"}]},
    {name:"can_create",label:"اجازه ثبت",type:"select",options:[{value:"true",label:"مجاز"},{value:"false",label:"غیرمجاز"}]},
    {name:"can_update",label:"اجازه ویرایش",type:"select",options:[{value:"true",label:"مجاز"},{value:"false",label:"غیرمجاز"}]},
    {name:"can_delete",label:"اجازه حذف",type:"select",options:[{value:"true",label:"مجاز"},{value:"false",label:"غیرمجاز"}]}
  ]}
];

const menuGroups = [
  { title:"مدیریت پروژه‌ها", ids:["projects","entities","tenders","contracts","amendments","subcontractors","planning","handover"] },
  { title:"مدیریت اسناد", ids:["documents","references","correspondence"] },
  { title:"فنی و مهندسی", ids:["technical","quantities","billing","bill_items","adjustment","claims","quality"] },
  { title:"سایر خدمات", ids:["finance","employees","reports","team","project_access","settings","learning_admin"] }
];

type Lookup = Record<string, { id: string; label: string;contractId?:string;role?:string;projectId?:string;number?:string;currency?:string }[]>;
type Company = { id: string; name: string; role: string };
type ModulePermission = { can_view: boolean; can_create: boolean; can_update: boolean; can_delete: boolean };
type Row = Record<string, any> & { id: string };

// Older forms used the two literal characters "\n" between signers.
function signerLines(text:string) {
  return text.replace(/\\r\\n|\\n|\r\n?/g,"\n");
}
function signerText(value:unknown) {
  if(!Array.isArray(value))return signerLines(String(value??""));
  return signerLines(value.map(s=>String(s?.name||"")+" | "+String(s?.title||"")).join("\n"));
}
function parseSigners(text:string) {
  return signerLines(text).split("\n").map(line=>{
    const [name,...title]=line.split("|");
    return {name:name.trim(),title:title.join("|").trim()};
  }).filter(s=>s.name);
}

// Only send explicit nulls for fields confirmed nullable in the schema.
const clearableFields:Record<string,string[]> = {
  progress_bills:["claimed_amount","paid_amount","deductions","payment_date","materials_amount","notes","approval_date","submission_date"],
  adjustments:["claimed_amount","reported_amount","progress_bill_end_id","progress_bill_id","submission_date","approval_date","notes"],
  entities:["first_name","last_name","national_id","registration_no","economic_code","phone","mobile","email","address","notes"],
  projects:["code","execution_location","employer_entity_id","consultant_entity_id","start_date","planned_end_date","description"],
  project_documents:["project_id","contract_id","document_no","discipline","revision","document_date","description"]
};

function normalizeNumeric(value:string) { return value.replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[٬,،\s]/g,"").replace(/٫/g,"."); }
function formatNumericInput(value:string) { const raw=normalizeNumeric(value).replace(/[^0-9.-]/g,""); if(!raw||raw==="-"||raw===".")return raw; const negative=raw.startsWith("-"); const unsigned=raw.replace(/-/g,""); const parts=unsigned.split("."); const grouped=(parts[0]||"0").replace(/\B(?=(\d{3})+(?!\d))/g,"٬"); const formatted=(negative?"-":"")+grouped+(parts.length>1?"٫"+parts.slice(1).join(""):""); return formatted.replace(/[0-9]/g,d=>"۰۱۲۳۴۵۶۷۸۹"[Number(d)]); }
function pretty(value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "number") return value.toLocaleString("fa-IR");
  return String(value);
}



export default function App() {
  const [recovery,setRecovery]=useState<"request"|"reset"|null>(()=>new URLSearchParams(location.search).has("recover")?"request":null);
  const [showRecords,setShowRecords]=useState(false);
  const [pending,setPending]=useState<Record<string,string>>({});
  const [user,setUser] = useState<any>(null);
  const profileName=String(user?.user_metadata?.full_name||user?.email?.split("@")[0]||"کاربر سامانه");
  const [drawer,showDrawer]=useState(false);
  const drawerButton=useRef<HTMLButtonElement>(null);
  const sidebar=useRef<HTMLElement>(null);
  const [refresh,refetch]=useState(0);
  const [rowProblem,setRowProblem]=useState(false);
  const [lookupsMissing,setLookupsMissing]=useState(false);
  const [sort,setSort]=useState<{field:string;dir:number}|null>(null);
  const [page,setPage]=useState(1);
  const [permissionsStatus,setPermissionsStatus]=useState<"loading"|"ready"|"error">("loading");
  const [authRetry,recheck]=useState(0);
  const [membersError,setMembersError]=useState(false);
  const [roleRetry,retryRole]=useState(0);
  const startingForm=useRef("");
  const recordDialog=useRef<HTMLDialogElement>(null);
  const [company,setCompany] = useState<Company|null>(null);
  const [companies,setCompanies] = useState<Company[]>([]);
  const [modulePermissions,setModulePermissions] = useState<Record<string,ModulePermission>>({});
  const [companyName,setCompanyName] = useState("");
  const [selectedCompanyId,setSelectedCompanyId] = useState("");
  const [showCreateCompany,setShowCreateCompany] = useState(false);
  const [showDeleteCompanyPicker,setShowDeleteCompanyPicker] = useState(false);
  const [showRenameCompanyPicker,setShowRenameCompanyPicker] = useState(false);
  const [renameCompanyTarget,setRenameCompanyTarget] = useState<Company|null>(null);
  const [renameCompanyName,setRenameCompanyName] = useState("");
  const [deleteCompanyId,setDeleteCompanyId] = useState("");
  const [loading,setLoading] = useState(true);
  const [companiesLoading,setCompaniesLoading] = useState(false);
  const [authBusy,setAuthBusy] = useState(false);
  const [authError,setAuthError] = useState("");
  const [toast,setToast] = useState("");
  const [basis,setBasis]=useState<EstimateSource>();
  const [sourceTender,setSourceTender]=useState<TenderSource>();
  const [estimateId,setEstimateId]=useState("");
  function clearLinks(){setBasis(undefined);setSourceTender(undefined);setEstimateId("")}
  const {store:preferences,phase:syncPhase,version:prefVersion}=useWorkspacePreferences(user?.id||"",company?.id||"");
  const [moduleId,setModuleId] = useState<string|null>(null);
  const [moduleScope,setModuleScope] = useState<string|null>(null);
  const [defaultRecordView,setRecordView] = useState<"table"|"cards">(() => { try { const saved=preferences.getItem("eng-v2-record-view");return saved==="cards"||(!saved&&window.innerWidth<680)?"cards":"table"; } catch { return "table"; } });
  const [contractView,setContractView] = useState<"table"|"cards">(()=>{
    try{return preferences.getItem("eng-v2-contract-view")==="table"?"table":"cards"}catch{return "cards"}
  });
  const contractList=moduleId==="contracts"||moduleId==="subcontractors";
  const recordView=contractList?contractView:defaultRecordView;
  const changeRecordView = (view:"table"|"cards") => {
    if(contractList)setContractView(view);else setRecordView(view);
    void learnedView.remember(view);
    try{preferences.setItem(contractList?"eng-v2-contract-view":"eng-v2-record-view",view)}catch{}
  };
  const [rows,setRows] = useState<Row[]>([]);
  const [rowsLoading,setRowsLoading] = useState(false);
  const [rowsLoadedKey,setRowsLoadedKey] = useState<string|null>(null);
  const [lookups,setLookups] = useState<Lookup>({});
  const [statusFilter,setStatusFilter]=useState("");
  const entityViewKey=["eng-v2-entity-view",user?.id,company?.id].join(":");
  const [entityType,setEntityType]=useState<""|"organization"|"person">("");
  useEffect(()=>{try{const v=preferences.getItem(entityViewKey);setEntityType(v==="organization"||v==="person"?v:"")}catch{setEntityType("")}},[entityViewKey,prefVersion]);
  function changeEntityType(v:""|"organization"|"person"){setEntityType(v);setPage(1);try{preferences.setItem(entityViewKey,v)}catch{}}

  useEffect(()=>setStatusFilter(""),[moduleId,moduleScope,company?.id]);
  const [query,setQuery] = useState("");
  const [modal,setModal] = useState(false);
  const [viewOnly,setViewOnly] = useState(false);
  const [copyingContract,setCopyingContract] = useState<Row|null>(null);
  const [copyParentOptions,setCopyParentOptions] = useState<any[]>([]);
  const [copyParentId,setCopyParentId] = useState("");
  const [copyBusy,setCopyBusy] = useState(false);
  const [editing,setEditing] = useState<Row|null>(null);
  const [saving,setSaving] = useState(false);
  const [form,setForm] = useState<Record<string,string>>({});
  const [authMode,setAuthMode] = useState<"login"|"signup">("login");
  const [selectedFile,setSelectedFile] = useState<File|null>(null);
  const [addingEntityFor,setAddingEntityFor] = useState<string|null>(null);
  const [newEntity,setNewEntity] = useState({entity_type:"organization",display_name:"",phone:"",mobile:"",email:"",national_id:""});
  const [entitySaving,setEntitySaving] = useState(false);
  const [addingLookupFor,setAddingLookupFor] = useState<string|null>(null);
  const [newLookup,setNewLookup] = useState<{table:string;values:Record<string,string>}>({table:"",values:{}});
  const [lookupSaving,setLookupSaving] = useState(false);
  const [homePrefs,setHomePrefs] = useState<{visible:string[];order:string[];names?:Record<string,string>}>({visible:modules.map(m=>m.id),order:modules.map(m=>m.id)});
  const [palette,setPalette]=useState(()=>{
    try{return paletteFor(preferences.getItem(themeKey))}catch{return paletteFor()}
  });
  const choosePalette=(id:string)=>{
    const choice=paletteFor(id);
    setPalette(choice);
    try{preferences.setItem(themeKey,choice.id)}catch{/* Storage is optional. */}
  };
  const [homeColumnCount,setHomeColumnCount]=useState(()=>columnCount(window.innerWidth));
  useEffect(()=>{
    const update=()=>setHomeColumnCount(columnCount(window.innerWidth));
    window.addEventListener("resize",update);
    return ()=>window.removeEventListener("resize",update);
  },[]);
  const [customizeHome,setCustomizeHome] = useState(false);
  const [contextModule,setContextModule] = useState<string|null>(null);
  const [draggingModule,setDraggingModule] = useState<string|null>(null);
  const [tenderDeadlineAlerts,setTenderDeadlineAlerts] = useState<any[]>([]);

  // Invalidate pending UI callbacks when changing account or company.
  const [parentFilter,filterByParent]=useState("");
  const workspaceRevision=useRef(0);
  const resetWorkspace=useCallback(()=>{
    workspaceRevision.current++;filterByParent("");setShowRecords(false);showDrawer(false);setSort(null);setPage(1);setRowProblem(false);setLookupsMissing(false);setPermissionsStatus("loading");
    clearLinks();setModuleId(null);setModuleScope(null);setModulePermissions({});
    setRows([]);setRowsLoadedKey(null);setRowsLoading(false);setLookups({});setQuery("");
    setModal(false);setEditing(null);setViewOnly(false);setForm({});setSelectedFile(null);setSaving(false);
    setAddingEntityFor(null);setEntitySaving(false);
    setNewEntity({entity_type:"organization",display_name:"",phone:"",mobile:"",email:"",national_id:""});
    setAddingLookupFor(null);setNewLookup({table:"",values:{}});setLookupSaving(false);
    setCopyingContract(null);setCopyParentOptions([]);setCopyParentId("");setCopyBusy(false);
    setShowDeleteCompanyPicker(false);setShowRenameCompanyPicker(false);
    setRenameCompanyTarget(null);setRenameCompanyName("");setCompanyName("");setAuthError("");
    setTenderDeadlineAlerts([]);setToast("");setDraggingModule(null);setContextModule(null);
  },[]);

  const [learningAdminUser,setLearningAdminUser]=useState<string|null>(null);
  useEffect(()=>{let live=true;setLearningAdminUser(null);if(user?.id)void supabase.rpc("is_learning_admin").then(({data,error})=>{if(live&&!error&&data===true)setLearningAdminUser(user.id)});return()=>{live=false}},[user?.id]);
  const isLearningAdmin=!!user&&learningAdminUser===user.id;
  const currentCompanyRole=companies.find(c=>c.id===company?.id)?.role;
  const isCompanyAdmin=currentCompanyRole==="owner"||currentCompanyRole==="company_admin";
  const permittedModules = modules.filter(m=>m.id==="learning_admin"?isLearningAdmin:(m.id==="team"||m.id==="project_access")?isCompanyAdmin:!!modulePermissions[permissionKey(m.id)]?.can_view);
  const navigationModules = [...permittedModules].sort((a,b)=>{const ai=homePrefs.order.indexOf(a.id),bi=homePrefs.order.indexOf(b.id);return (ai<0?999:ai)-(bi<0?999:bi);});
  const visibleModules = navigationModules.filter(m=>homePrefs.visible.includes(m.id)||m.id==="learning_admin"&&!homePrefs.order.includes(m.id));
  const prefsKey="eng-v2-home-"+company?.id+"-"+user?.id;
  const saveHomePrefs = (next:{visible:string[];order:string[];names?:Record<string,string>}) => {setHomePrefs(next);try{if(company)preferences.setItem(prefsKey,JSON.stringify(next));}catch{}};
  function renameCard(id:string,title:string){
    const value=window.prompt("نام کارت را وارد کنید. برای بازگشت به نام اصلی، کادر را خالی کنید.",homePrefs.names?.[id]||title);
    if(value===null)return;
    if(value.trim().length>45){notify("حداکثر ۴۵ نویسه وارد کنید.");return}
    const names={...homePrefs.names};
    if(value.trim())names[id]=value.trim();else delete names[id];
    saveHomePrefs({...homePrefs,names});setContextModule(null);
  }
  const toggleHomeModule = (id:string,checked:boolean) => {const current=homePrefs.visible;saveHomePrefs({...homePrefs,visible:checked?[...current,id]:current.filter(x=>x!==id)});};
  const moveHomeModule=(from:string,to:string)=>{
    const order=arrange(homePrefs.order,from,to);
    if(order!==homePrefs.order)saveHomePrefs({...homePrefs,order});
  };
  const restoreHomeModules = () => {const all=permittedModules.map(m=>m.id);saveHomePrefs({...homePrefs,visible:all,order:modules.map(m=>m.id)});setContextModule(null);};
  const [pricingDrawing,setPricingDrawing]=useState(false);
  const measureList=moduleId==="quantities"&&moduleScope==="measurement";
  const activeModule=useMemo(()=>{
    const m=navigationModules.find(m=>m.id===moduleId)||null;
    if(!m||m.id!=="quantities")return m;
    if(measureList)return {...m,title:"متره",desc:"ردیف‌ها و مقادیر قراردادها و برداشت از نقشه",columns:m.columns?.filter(k=>!["amount","unit_price"].includes(k))};
    if(moduleScope==="takeoffs")return {...m,title:"متره",desc:"روش ورود مقادیر را انتخاب کنید"};
    if(moduleScope==="manual"||moduleScope==="excel")return pricingDrawing?{...m,title:"برآورد",desc:"قیمت‌گذاری متره"}:{...m,title:"متره",desc:"ثبت و بررسی ردیف‌ها و مقادیر"};
    if(moduleScope==="drawing")return pricingDrawing?{...m,title:"برآورد",desc:"قیمت‌گذاری متره نقشه"}:{...m,title:"متره",desc:"برداشت مقادیر از نقشه و تطبیق با فهارس بها"};
    return m;
  },[navigationModules,moduleId,moduleScope,measureList,pricingDrawing]);
  const learningEnv=company&&user&&activeModule&&activeModule.id in learningModules?{company:company.id,account:user.id,module:activeModule.id as LearningModule,scope:String(moduleScope||""),notify:(s:string)=>notify(s)}:null;
  const learnedView=useLearningOptions("record-view","نمای فهرست",viewChoices,true,learningEnv);
  const [,updatePaint]=useState(0);
  const paint=(id:string)=>readPaint(preferences.getItem(paintKey(palette.id,id)));
  const savePaint=(id:string,v?:Paint)=>{
    preferences.setItem(paintKey(palette.id,id),v?JSON.stringify(v):"");
    updatePaint(n=>n+1);
  };
  const theme=columnThemes(palette,homeColumnCount,visibleModules.map(m=>m.id),navigationModules.map(m=>m.id),paint);


  const fieldLabel = (field:Field) => activeModule?.id==="tenders"&&field.name==="employer_entity_id" ? (moduleScope==="issuing"?"پیمانکار جزء / شرکت دعوت‌شونده":"کارفرما") : activeModule?.id==="contracts"&&field.name==="counterparty_entity_id" ? (moduleScope==="downstream"?"پیمانکار جزء":"کارفرما") : field.label;
  const fieldOptions = (field:Field) => activeModule?.id==="tenders"&&moduleScope==="issuing"&&field.name==="status" ? [{value:"draft",label:"پیش‌نویس"},{value:"preparing",label:"در حال تهیه اسناد"},{value:"receiving_offers",label:"در حال دریافت پیشنهادها"},{value:"evaluation",label:"در حال ارزیابی"},{value:"awarded",label:"انتخاب پیمانکار"},{value:"cancelled",label:"لغوشده"}] : field.options;

  useEffect(()=>{
    let observedUserId:string|null=null;let current=true,authEvent=false;
    supabase.auth.getSession().then(({data})=>{
      if(!current||authEvent)return;
      const nextUser=data.session?.user??null;
      observedUserId=nextUser?.id??null;
      setCompaniesLoading(!!nextUser);
      setUser(nextUser);
    }).catch(()=>{if(current)setAuthError("بررسی نشست انجام نشد. دوباره وارد شوید.")}).finally(()=>{if(current)setLoading(false)});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
      if(!current)return;
      if(event==="PASSWORD_RECOVERY")setRecovery("reset");
      if(["PASSWORD_RECOVERY","SIGNED_IN","INITIAL_SESSION","SIGNED_OUT"].includes(event)){authEvent=true;setLoading(false)}
      const nextUser=session?.user??null;
      if(!nextUser||event==="SIGNED_OUT"){
        observedUserId=null;
        setCompaniesLoading(false);
        setUser(null);
        return;
      }
      if((event==="SIGNED_IN"||event==="INITIAL_SESSION"||event==="PASSWORD_RECOVERY")&&observedUserId!==nextUser.id){
        observedUserId=nextUser.id;
        setCompaniesLoading(true);
        setUser(nextUser);
      }
      // TOKEN_REFRESHED and other same-user events must not restart workspace loading.
    });
    return ()=>{current=false;subscription.unsubscribe()};
  },[]);

  useEffect(()=>{
    resetWorkspace();setMembersError(false);
    setCompany(null);setSelectedCompanyId("");setCompanies([]);setShowCreateCompany(false);
    if(!user){setCompaniesLoading(false);return;}
    let alive=true;
    (async()=>{
      try{
        if(user.email){
          const {error:inviteError}=await supabase.rpc("accept_company_invitations");
          if(!alive)return;
          if(inviteError)notify("پذیرش دعوت‌نامه انجام نشد: "+inviteError.message);
        }
        const {data:members,error}=await supabase.from("company_memberships")
          .select("company_id,role,companies(id,name)").eq("user_id",user.id).eq("is_active",true);
        if(!alive)return;
        if(error){setMembersError(true);setAuthError("فهرست شرکت‌ها دریافت نشد.");setCompaniesLoading(false);return;}
        const list=(members||[]).map((m:any)=>({id:m.companies?.id||m.company_id,name:m.companies?.name||"شرکت",role:m.role}));
        setCompanies(list);
        // An account with multiple memberships must choose a workspace first.
        setSelectedCompanyId(list[0]?.id||"");
        setCompany(list.length===1 ? list[0] : null);
        setShowCreateCompany(list.length===0);
        setCompaniesLoading(false);
      }catch(error:any){
        if(alive){setMembersError(true);setAuthError("فضای کاری بارگذاری نشد.");setCompaniesLoading(false);}
      }
    })();
    return ()=>{alive=false;};
  },[user?.id,resetWorkspace,authRetry]);

  useEffect(()=>{
    if(!prefVersion)return;
    setPalette(paletteFor(preferences.getItem(themeKey)));
    const view=preferences.getItem("eng-v2-record-view");
    setRecordView(view==="cards"||(!view&&window.innerWidth<680)?"cards":"table");
    setContractView(preferences.getItem("eng-v2-contract-view")==="table"?"table":"cards");
    if(!company){setHomePrefs({visible:modules.map(m=>m.id),order:modules.map(m=>m.id)});return;}
    try {const raw=preferences.getItem(prefsKey);if(raw){const parsed=JSON.parse(raw);const additions=["amendments","references"].filter(id=>!Array.isArray(parsed.order)||!parsed.order.includes(id));const next={names:parsed.names||{},visible:Array.isArray(parsed.visible)?[...new Set([...parsed.visible,...additions])]:modules.map(m=>m.id),order:Array.isArray(parsed.order)?[...new Set([...parsed.order,...additions])]:modules.map(m=>m.id)};setHomePrefs(next);if(additions.length)preferences.setItem(prefsKey,JSON.stringify(next));}else setHomePrefs({visible:modules.map(m=>m.id),order:modules.map(m=>m.id)});}catch{setHomePrefs({visible:modules.map(m=>m.id),order:modules.map(m=>m.id)});}
    setCustomizeHome(false);setContextModule(null);
  },[company?.id,user?.id,prefVersion]);

  useEffect(()=>{
    if(!company||moduleId!==null||!modulePermissions.tenders?.can_view){setTenderDeadlineAlerts([]);return;}
    let alive=true;
    (async()=>{
      const {data,error}=await supabase.from("tenders").select("id,title,tender_no,tender_role,status,submission_deadline,workflow_data").eq("company_id",company.id).not("submission_deadline","is",null);
      if(!alive)return;
      if(error){setTenderDeadlineAlerts([]);return;}
      const today=todayInTehran();const todayUtc=Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),today.getUTCDate());
      const terminal=new Set(["won","lost","cancelled","converted","completed","terminated"]);
      const alerts=(data||[]).flatMap((row:any)=>{
        const cfg=row.workflow_data||{};
        const days=Number(cfg.deadline_reminder_days||0);
        if(!days||!row.submission_deadline||terminal.has(row.status))return [];
        const deadline=new Date(String(row.submission_deadline).slice(0,10)+"T00:00:00Z");
        const remaining=Math.ceil((deadline.getTime()-todayUtc)/86400000);
        return remaining>=0&&remaining<=days?[{...row,remaining}]:[];
      }).sort((x:any,y:any)=>x.remaining-y.remaining);
      setTenderDeadlineAlerts(alerts);
    })();
    return()=>{alive=false;};
  },[company?.id,moduleId,modulePermissions.tenders?.can_view]);

  useEffect(()=>{
    if(!company){setModulePermissions({});return;}
    const member=companies.find(x=>x.id===company.id);
    if(!member)return;
    if(member.role==="owner"||member.role==="company_admin"){
      const full:Record<string,ModulePermission>={};
      modules.forEach(m=>{full[m.id]={can_view:true,can_create:true,can_update:true,can_delete:true};});
      setModulePermissions(full);setPermissionsStatus("ready");
      return;
    }
    let alive=true;
    (async()=>{
      setPermissionsStatus("loading");
      const {data,error}=await supabase.from("company_role_permissions")
        .select("module_key,can_view,can_create,can_update,can_delete")
        .eq("company_id",company.id).eq("role",member.role);
      if(!alive)return;
      if(error){setPermissionsStatus("error");setModulePermissions({});return;}
      const next:Record<string,ModulePermission>={};
      (data||[]).forEach((p:any)=>{next[p.module_key]={can_view:p.can_view,can_create:p.can_create,can_update:p.can_update,can_delete:p.can_delete};});
      setModulePermissions(next);setPermissionsStatus("ready");
    })();
    return ()=>{alive=false;};
  },[company,companies,roleRetry]);

  useEffect(()=>{
    setRowProblem(false);setLookupsMissing(false);
    if(!company||!activeModule?.table||activeModule.id==="tenders"||(activeModule.id==="quantities"&&moduleScope!=="measurement")||
        (activeModule.id==="contracts"&&moduleScope!=="upstream")){
      setRowsLoading(false);return;
    }
    let alive=true;
    const controller=new AbortController();
    const requestKey=[company.id,activeModule.id,moduleScope||""].join(":");
    setRowsLoadedKey(null);setRowsLoading(true);
    const sortFields:Record<string,string>={
      projects:"code",entities:"display_name",contracts:"contract_no",
      employees:"employee_no",documents:"document_no",technical:"reference_no",
      quantities:"item_no",planning:"task_code",billing:"bill_no",bill_items:"description",
      adjustment:"index_period",correspondence:"letter_no",claims:"claim_no",
      subcontractors:"contract_no",quality:"record_no",handover:"event_date",finance:"entry_date",settings:"role"
    };
    const sortField=sortFields[activeModule.id]||"created_at";
    const needed=new Set((activeModule.fields||[]).map(f=>f.lookup).filter(Boolean) as string[]);
    if(needed.has("contract_items")||needed.has("progress_bills"))needed.add("contracts");
    const preciseFields=activeModule.fields?.filter(f=>f.type==="number").map(f=>f.name)||[];
    const selection=["*",...preciseFields.map(x=>"exact_"+x+":"+x+"::text")].join(",");
    const records=collectPages<Row>((from,to)=>{
      let request=supabase.from(activeModule.table!).select(selection,from===0?{count:"exact"}:{}).eq("company_id",company.id);
      if(activeModule.id==="documents")request=request.or("discipline.is.null,discipline.not.like.reference:%");
      if(activeModule.id==="subcontractors")request=request.eq("contract_role","downstream");
      if(activeModule.filter)request=request.eq(activeModule.filter.field,activeModule.filter.value);
      if(activeModule.id==="contracts")request=request.eq("contract_role",moduleScope);
      request=request.order(sortField,{ascending:true,nullsFirst:false});
      if(sortField!=="created_at")request=request.order("created_at");
      return request.order("id").range(from,to).abortSignal(controller.signal).overrideTypes<Row[],{merge:false}>();
    },()=>alive);
    const options=Array.from(needed,async key=>{
      const cols=key==="entities"?"id,display_name":key==="projects"?"id,name":key==="progress_bills"?"id,bill_no,contract_id":key==="contracts"?"id,title,contract_no,internal_no,contract_role,project_id,currency":key==="contract_items"?"id,item_no,description":"id,title";
      const field=cols.split(",")[1];
      try{
        const items=await collectPages<any>((from,to)=>{let q=supabase.from(key).select(cols,from===0?{count:"exact"}:{}).eq("company_id",company.id);if(key==="project_documents")q=q.or("discipline.is.null,discipline.not.like.reference:%");return q.order(field).order("id").range(from,to).abortSignal(controller.signal)},()=>alive);
        return [key,items] as const;
      }catch{if(alive)setLookupsMissing(true);return [key,[]] as const}
    });
    Promise.all([records,Promise.all(options)]).then(([data,labels])=>{
      if(!alive)return;
      for(const row of data)for(const name of preciseFields){
        const alias="exact_"+name;
        if(alias in row){row[name]=row[alias];delete row[alias]}
      }
      const options=relationOptions(Object.fromEntries(labels));
      if(["billing","adjustment","subcontractors","quantities"].includes(activeModule.id)){
        const key=activeModule.id==="subcontractors"?"parent_contract_id":"contract_id";
        const parent=new Map((options.contracts||[]).map(x=>[x.id,x.label]));
        const collator=new Intl.Collator("fa",{numeric:true});
        data.sort((a,b)=>collator.compare(parent.get(a[key])||"",parent.get(b[key])||"")||
          collator.compare(String(a[sortField]||""),String(b[sortField]||"")));
      }
      setRows(data);setLookups(options);
    }).catch(()=>{if(alive){setRows([]);setLookups({});setRowProblem(true)}})
      .finally(()=>{if(alive){setRowsLoadedKey(requestKey);setRowsLoading(false)}});
    return ()=>{alive=false;controller.abort()};
  },[company,moduleId,moduleScope,refresh]);

  const toastTimer=useRef<number>();
  const notify=useCallback((message:string)=>{
    clearTimeout(toastTimer.current);setToast(message);
    toastTimer.current=window.setTimeout(()=>setToast(""),5500);
  },[]);
  useEffect(()=>()=>clearTimeout(toastTimer.current),[]);
  async function signup(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setAuthBusy(true);setAuthError("");
    const data=new FormData(e.currentTarget);const email=String(data.get("identifier")||"").trim().toLowerCase();const password=String(data.get("password")||"");
    if(!email.includes("@")){setAuthError("ثبت‌نام فقط با ایمیل انجام می‌شود.");setAuthBusy(false);return;}
    try{
      const {data:result,error}=await supabase.auth.signUp({email,password,options:{emailRedirectTo:callbackURL()}});
      if(error)throw error;
      if(result.session)notify("حساب ساخته شد و وارد سامانه شدی.");
      else setAuthError("حساب ساخته شد. لینک تأیید به ایمیل ارسال‌شده را باز کن و سپس وارد شو.");
    }catch(error:any){setAuthError(authMessage(error));}
    finally{setAuthBusy(false);}
  }
  async function login(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setAuthBusy(true);setAuthError("");
    const data=new FormData(e.currentTarget);const identifier=String(data.get("identifier")||"").trim();const password=String(data.get("password")||"");
    try{
      const credentials=identifier.includes("@")?{email:identifier,password}:{phone:asPhone(identifier),password};
      const {error}=await supabase.auth.signInWithPassword(credentials);
      if(error)throw error;
    }catch(error:any){setAuthError(authMessage(error));}
    finally{setAuthBusy(false);}
  }
  useEffect(()=>{
    let live=true; setPending({});
    if(user&&showDeleteCompanyPicker)retirementRequests(user.id).then(result=>{
      if(live)setPending(result);
    }).catch(()=>{if(live)setAuthError("بررسی درخواست‌های قبلی انجام نشد.")});
    return ()=>{live=false};
  },[user,showDeleteCompanyPicker]);
  async function deleteCompany(target:Company){
    if(target.role!=="owner"||!user)return;
    const cancel=!!pending[target.id];
    if(!window.confirm(cancel?
      "درخواست حذف شرکت «"+target.name+"» لغو شود؟":
      "درخواست حذف شرکت «"+target.name+"» برای بررسی پس از ۳۰ روز ثبت شود؟ اطلاعات و فایل‌ها باقی می‌مانند. حذف نهایی خودکار نیست."))return;
    setAuthBusy(true);setAuthError("");
    try{
      await setRetirement(target.id,user.id,cancel);
      setPending(await retirementRequests(user.id));
    }catch{setAuthError("وضعیت درخواست تأیید نشد. فهرست درخواست‌ها را دوباره باز کنید.");}
    finally{setAuthBusy(false)}
  }
  async function renameCompany(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(!renameCompanyTarget||renameCompanyTarget.role!=="owner"||!renameCompanyName.trim())return;
    setAuthBusy(true);setAuthError("");
    try{
      const nextName=renameCompanyName.trim();
      const {error}=await supabase.rpc("rename_company_as_owner",{p_company_id:renameCompanyTarget.id,p_new_name:nextName});
      if(error)throw error;
      setCompanies(current=>current.map(c=>c.id===renameCompanyTarget.id?{...c,name:nextName}:c));
      setCompany(current=>current?.id===renameCompanyTarget.id?{...current,name:nextName}:current);
      setRenameCompanyTarget(null);setRenameCompanyName("");setShowRenameCompanyPicker(false);
      notify("نام شرکت با موفقیت ویرایش شد.");
    }catch(error:any){setAuthError("ویرایش نام شرکت انجام نشد: "+(error.message||"خطای نامشخص"));}
    finally{setAuthBusy(false);}
  }
  async function createCompany(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(!companyName.trim())return;setAuthBusy(true);
    try{
      const {data,error}=await supabase.rpc("create_company_with_owner",{company_name:companyName.trim()});
      if(error)throw error;
      const next={id:data,name:companyName.trim(),role:"owner"};
      setCompanies(current=>[...current.filter(c=>c.id!==next.id),next]);
      setSelectedCompanyId(next.id);
      setCompanyName("");
      setShowCreateCompany(false);
      notify("شرکت با موفقیت ایجاد شد. برای ورود، شرکت را انتخاب کن.");
    }catch(error:any){setAuthError("ساخت شرکت انجام نشد: "+(error.message||"خطای نامشخص"));}
    finally{setAuthBusy(false);}
  }
  function enterSelectedCompany(){
    const next=companies.find(c=>c.id===selectedCompanyId);
    if(next&&!authBusy){resetWorkspace();setCompany(next);}
  }
  function changeCompany(){

    if(company)setSelectedCompanyId(company.id);
    resetWorkspace();setCompany(null);setShowCreateCompany(false);
  }
  async function logout(){await supabase.auth.signOut();setModuleId(null);}
  function openModule(id:string,upstream=false,parent=""){
    showDrawer(false);
    if(!navigationModules.some(m=>m.id===id))return;
    clearLinks();const scope=id==="contracts"&&upstream?"upstream":id==="quantities"&&parent?"measurement":null;
    filterByParent(parent);
    if(moduleId===id&&moduleScope===scope){window.scrollTo(0,0);return}

    setModuleId(id);setModuleScope(scope);setRowsLoadedKey(null);setLookups({});setQuery("");setRows([]);setRowsLoading(true);setModal(false);setEditing(null);setLookupsMissing(false);
  }
  function chooseModuleScope(scope:string){setModuleScope(scope);setQuery("");setRows([]);setRowsLoading(true);setModal(false);setEditing(null);setLookupsMissing(false);}
  function openForm(row:Row|null=null,readOnly=false){
    setViewOnly(readOnly);setToast("");
    setEditing(row);
    const next:Record<string,string>={};
    (activeModule?.fields||[]).forEach(f=>{
      const value=row?.[f.name];
      next[f.name]=f.name==="authorized_signatories"?signerText(value):String(value??"");
    });
    if(!row&&parentFilter){
      next[parentField]=parentFilter;
      if("project_id" in next)next.project_id=lookups.contracts?.find(c=>c.id===parentFilter)?.projectId||"";
    }
    if(!row&&activeModule?.id==="contracts"&&moduleScope==="downstream")next.contract_kind="subcontract";
    if(!row&&activeModule?.id==="contracts"&&moduleScope==="upstream")next.contract_kind="main";
    startingForm.current=JSON.stringify(next);setForm(next);setSelectedFile(null);
    setAddingEntityFor(null);setAddingLookupFor(null);setModal(true);
  }
  async function saveNewEntity(){
    const revision=workspaceRevision.current;
    if(!company||!addingEntityFor||!newEntity.display_name.trim())return;
    setEntitySaving(true);
    try{
      const payload={company_id:company.id,entity_type:newEntity.entity_type,display_name:newEntity.display_name.trim(),phone:newEntity.phone.trim()||null,mobile:newEntity.mobile.trim()||null,email:newEntity.email.trim()||null,national_id:newEntity.national_id.trim()||null};
      const {data,error}=await supabase.from("entities").insert(payload).select("id,display_name").single();
      if(revision!==workspaceRevision.current)return;
      if(error)throw error;
      setLookups(old=>({...old,entities:[...(old.entities||[]),{id:data.id,label:data.display_name}].sort((a,b)=>a.label.localeCompare(b.label,"fa"))}));
      setForm(old=>({...old,[addingEntityFor]:data.id}));
      setAddingEntityFor(null);
      setNewEntity({entity_type:"organization",display_name:"",phone:"",mobile:"",email:"",national_id:""});
      notify("شخص یا سازمان ثبت شد و به فهرست اشخاص اضافه شد.");
    }catch(error:any){if(revision===workspaceRevision.current)notify("ثبت شخص/سازمان ناموفق بود: "+(error.message||"خطای نامشخص"));}
    finally{if(revision===workspaceRevision.current)setEntitySaving(false);}
  }
  const lookupCreateConfig:Record<string,{permission:string;label:string;fields:{name:string;label:string;required?:boolean;type?:"text"|"number"|"select";lookup?:string;defaultValue?:string}[]}> = {
    projects:{permission:"projects",label:"پروژه",fields:[{name:"code",label:"کد پروژه"},{name:"name",label:"نام پروژه",required:true},{name:"execution_location",label:"محل اجرا"}]},
    tenders:{permission:"tenders",label:"مناقصه",fields:[{name:"tender_no",label:"شماره مناقصه"},{name:"title",label:"عنوان مناقصه",required:true}]},
    contracts:{permission:"contracts",label:"قرارداد",fields:[{name:"contract_no",label:"شماره قرارداد"},{name:"title",label:"موضوع قرارداد",required:true}]},
    project_documents:{permission:"documents",label:"مدرک",fields:[{name:"document_no",label:"شماره مدرک"},{name:"title",label:"عنوان مدرک",required:true}]},
    progress_bills:{permission:"billing",label:"صورت‌وضعیت",fields:[{name:"bill_no",label:"شماره صورت‌وضعیت",required:true},{name:"bill_type",label:"نوع",type:"select",defaultValue:"interim"}]},
    contract_items:{permission:"contracts",label:"ردیف فهرست‌بها",fields:[{name:"contract_id",label:"قرارداد",type:"select",lookup:"contracts",required:true},{name:"item_no",label:"شماره ردیف"},{name:"description",label:"شرح ردیف",required:true},{name:"unit",label:"واحد"},{name:"quantity",label:"مقدار پایه",type:"number",defaultValue:"0"},{name:"unit_price",label:"بهای واحد",type:"number",defaultValue:"0"}]}
  };
  async function saveNewLookup(){
    const revision=workspaceRevision.current;
    const config=lookupCreateConfig[newLookup.table];
    if(!company||!config||!addingLookupFor)return;
    const requiredMissing=config.fields.some(x=>x.required&&!String(newLookup.values[x.name]||"").trim());
    if(requiredMissing)return;
    setLookupSaving(true);
    try{
      const payload:Record<string,any>={company_id:company.id,...newLookup.values};
      if(newLookup.table==="projects")payload.project_type="general";
      if(newLookup.table==="contracts"){payload.contract_kind="main";payload.currency="IRR";payload.contract_amount=0;}
      if(newLookup.table==="project_documents"){payload.document_type="other";payload.status="draft";}
      if(newLookup.table==="progress_bills"){payload.contract_id=form.contract_id||null;payload.project_id=lookups.contracts?.find(c=>c.id===form.contract_id)?.projectId||null;payload.bill_type=payload.bill_type||"interim";payload.gross_amount=0;payload.deductions=0;payload.status="draft";}
      if(newLookup.table==="contract_items"){payload.quantity=Number(payload.quantity||0);payload.unit_price=Number(payload.unit_price||0);}
      const {data,error}=await supabase.from(newLookup.table).insert(payload).select("*").single();
      if(revision!==workspaceRevision.current)return;
      if(error)throw error;
      const label=newLookup.table==="entities"?data.display_name:newLookup.table==="projects"?data.name:newLookup.table==="progress_bills"?data.bill_no:newLookup.table==="contract_items"?(data.item_no?data.item_no+" | ":"")+data.description:(data.title||data.document_no||data.contract_no||data.tender_no);
      setLookups(old=>({...old,[newLookup.table]:[...(old[newLookup.table]||[]),{id:data.id,contractId:data.contract_id,projectId:data.project_id,role:data.contract_role,label:String(label||"مورد جدید")}].sort((x,y)=>x.label.localeCompare(y.label,"fa"))}));
      setForm(old=>({...old,[addingLookupFor]:data.id}));
      setAddingLookupFor(null);
      setNewLookup({table:"",values:{}});
      notify(config.label+" ثبت شد و به فهرست اضافه شد.");
    }catch(error:any){if(revision===workspaceRevision.current)notify("ثبت "+config.label+" ناموفق بود: "+(error.message||"خطای نامشخص"));}
    finally{if(revision===workspaceRevision.current)setLookupSaving(false);}
  }
  async function createContractCopy(row:Row,parentId:string|null){
    const revision=workspaceRevision.current;
    if(!company)return;
    const newTitle=String(row.title||"قرارداد")+" - نسخه جدید";
    const sourceData:any=row.contract_data&&typeof row.contract_data==="object"?JSON.parse(JSON.stringify(row.contract_data)):{};
    delete sourceData.sourcePdf;delete sourceData.sourceExcel;delete sourceData.reservedNumbers;delete sourceData.reservedEntries;
    if(sourceData.form)sourceData.form={...sourceData.form,contract_no:"",title:newTitle,sign_date:"",parent_contract_id:parentId||""};
    const sourceText=String(row.generated_contract_text||"");
    const generatedText=sourceText?sourceText.split(String(row.title||"")).join(newTitle):null;
    const payload={company_id:company.id,project_id:row.project_id||null,tender_id:null,parent_contract_id:parentId,contract_no:null,title:newTitle,contract_kind:row.contract_kind||"main",contract_role:row.contract_role||moduleScope||"upstream",counterparty_entity_id:row.counterparty_entity_id||null,contract_amount:row.contract_amount??null,currency:row.currency||"IRR",sign_date:null,start_date:row.start_date||null,end_date:row.end_date||null,status:"draft",description:row.description||null,contract_data:sourceData,generated_contract_text:generatedText};
    const {data,error}=await supabase.from("contracts").insert(payload).select("*").single();
    if(revision!==workspaceRevision.current)return;
    if(error)throw error;
    if(moduleScope===data.contract_role)setRows(current=>[data,...current]);
    notify("نسخه جدید قرارداد ایجاد شد؛ قرارداد مبنا دست‌نخورده ماند و سوابق مالی، الحاقیه‌ها و فایل امضاشده منتقل نشدند.");
  }
  async function copyContract(row:Row){
    const revision=workspaceRevision.current;
    if(!company||!modulePermissions.contracts?.can_create)return;
    try{
      if(row.contract_role==="downstream"){
        const {data:parents,error}=await supabase.from("contracts").select("id,contract_no,internal_no,title").eq("company_id",company.id).eq("contract_role","upstream").order("contract_no");
        if(revision!==workspaceRevision.current)return;
        if(error)throw error;
        if(!parents?.length)throw new Error("برای قرارداد جزء، ابتدا باید یک قرارداد اصلی ثبت شود.");
        setCopyParentOptions(parents);
        setCopyParentId(row.parent_contract_id||"");
        setCopyingContract(row);
        return;
      }
      await createContractCopy(row,null);
    }catch(error:any){if(revision===workspaceRevision.current)notify("کپی قرارداد انجام نشد: "+(error.message||"خطای نامشخص"));}
  }
  async function confirmContractCopy(){
    const revision=workspaceRevision.current;
    if(!copyingContract)return;
    if(!copyParentId){notify("قرارداد مادر مقصد را انتخاب کن.");return;}
    setCopyBusy(true);
    try{
      await createContractCopy(copyingContract,copyParentId);
      if(revision!==workspaceRevision.current)return;
      setCopyingContract(null);setCopyParentOptions([]);setCopyParentId("");
    }catch(error:any){if(revision===workspaceRevision.current)notify("کپی قرارداد انجام نشد: "+(error.message||"خطای نامشخص"));}
    finally{if(revision===workspaceRevision.current)setCopyBusy(false);}
  }
  async function saveRecord(e:FormEvent<HTMLFormElement>){
    const revision=workspaceRevision.current;
    e.preventDefault();
    if(viewOnly||saving||!company||!activeModule?.table)return;
    if(addingEntityFor||addingLookupFor){notify("ابتدا مورد مرتبط را ثبت کنید یا فرم افزودن آن را ببندید.");return;}
    if(activeModule.id==="documents"&&selectedFile&&selectedFile.size>50*1024*1024){
      notify("حجم فایل نباید بیشتر از ۵۰ مگابایت باشد.");return;
    }
    for(const [start,end] of [["start_date","planned_end_date"],["start_date","end_date"],["period_start","period_end"],["baseline_start","baseline_finish"],["actual_start","actual_finish"]]){
      if(form[start]&&form[end]&&form[start]>form[end]&&(!editing||editing[start]!==form[start]||editing[end]!==form[end])){
        notify("پایان دوره نمی‌تواند پیش از شروع آن باشد.");return;
      }
    }
    if(["billing","subcontractors"].includes(activeModule.id)){
      const key=activeModule.id==="billing"?"contract_id":"parent_contract_id";
      const linked=lookups.contracts?.find(c=>c.id===form[key]);
      if(linked?.projectId&&form.project_id&&form.project_id!==linked.projectId){
        notify("پروژهٔ انتخابی با پروژهٔ قرارداد یکسان نیست.");return;
      }
    }
    if(activeModule.id==="adjustment"){
      if(!form.reported_amount?.trim()&&!(Number(normalizeNumeric(form.base_index))>0&&form.current_index&&form.base_amount)){
        notify("مبلغ دوره را وارد کنید یا مبلغ پایه و هر دو شاخص را برای محاسبه بنویسید.");return;
      }
      if(form.progress_bill_end_id&&!form.progress_bill_id){notify("ابتدا صورت‌وضعیت آغاز بازه را انتخاب کنید.");return;}
      if([form.progress_bill_id,form.progress_bill_end_id].some(id=>id&&form.contract_id&&lookups.progress_bills?.some(b=>b.id===id&&b.contractId!==form.contract_id))){
        notify("صورت‌وضعیت‌ها باید مربوط به همین قرارداد باشند.");return;
      }
    }
    const invalid=activeModule.fields?.find(f=>!f.readOnly&&f.type==="number"&&form[f.name]?.trim()&&!/^-?(?:[0-9]+(?:[.][0-9]*)?|[.][0-9]+)$/.test(normalizeNumeric(form[f.name])));
    if(invalid){notify("مقدار «"+invalid.label+"» عدد معتبری نیست.");return}
    setSaving(true);
    let savedId:string|null=null;let savedVersion:string|undefined;
    let attachmentPending=activeModule.id==="documents"&&!!selectedFile;
    const payload:Record<string,any>={company_id:company.id,...(activeModule.fixed||{})};
    if(!editing&&activeModule.id==="tenders")payload.tender_role=moduleScope||"participating";
    if(!editing&&activeModule.id==="contracts")payload.contract_role=moduleScope||"upstream";
    if(!editing&&activeModule.id==="subcontractors")payload.contract_role="downstream";
    if(!form.project_id&&["billing","subcontractors"].includes(activeModule.id)){
      const linked=lookups.contracts?.find(c=>c.id===(form.contract_id||form.parent_contract_id));
      if(linked?.projectId)payload.project_id=linked.projectId;
    }
    (activeModule.fields||[]).forEach(f=>{
      if(f.readOnly||activeModule.id==="adjustment"&&form.reported_amount?.trim()&&["base_amount","coefficient","base_index","current_index"].includes(f.name))return;
      const raw=form[f.name];
      if(raw===undefined)return;
      if(editing&&f.type==="number"&&raw===String(editing[f.name]??""))return;
      if(f.name==="authorized_signatories"){
        if(!editing||raw!==signerText(editing[f.name]))payload[f.name]=parseSigners(raw);
        return;
      }
      const value=raw.trim();
      if(!value){
        if(editing&&editing[f.name]!=null&&!f.required&&clearableFields[activeModule.table!]?.includes(f.name))payload[f.name]=null;
        return;
      }
      payload[f.name]=["can_view","can_create","can_update","can_delete","is_active"].includes(f.name)?value==="true":f.type==="number"?normalizeNumeric(value):value;
    });
    try{
      if(Object.values(payload).some(v=>typeof v==="number"&&!Number.isFinite(v)))throw new Error("مقدار عددی نامعتبر است.");
      let request=editing ? supabase.from(activeModule.table).update(payload).eq("id",editing.id).eq("company_id",company.id)
        : supabase.from(activeModule.table).insert(payload);
      if(editing?.updated_at)request=request.eq("updated_at",editing.updated_at);
      const result=activeModule.id==="documents"?await request.select("id,updated_at").single():await request.select("id").single();
      if(editing&&result.error?.code==="PGRST116")throw new Error("این ردیف تغییر کرده یا در دسترس نیست. اطلاعات خود را کپی کرده و فهرست را تازه کنید.");
      if(result.error)throw result.error;
      if(!result.data?.id)throw new Error("سامانه ثبت رکورد را تأیید نکرد. فهرست را دوباره بررسی کن.");
      const recordId=result.data.id;
      savedId=recordId;
      if("updated_at" in result.data)savedVersion=String(result.data.updated_at);
      if(activeModule.id==="documents"&&selectedFile){
        const safeName=selectedFile.name.replace(/[^a-zA-Z0-9._-]/g,"_");
        const documentProjectId="project_id" in payload ? payload.project_id : editing?.project_id;
        const storagePath=company.id+"/"+(documentProjectId||"general")+"/"+recordId+"/"+Date.now()+"-"+safeName;
        const {error:uploadError}=await supabase.storage.from("project-documents").upload(storagePath,selectedFile,{contentType:selectedFile.type||"application/octet-stream",upsert:false});
        if(uploadError)throw uploadError;
        const {error:pathError}=await supabase.rpc("attach_project_document_file",{document_id:recordId,storage_path:storagePath});
        if(pathError)throw pathError;
        attachmentPending=false;
        if(editing?.storage_path&&editing.storage_path!==storagePath){await supabase.storage.from("project-documents").remove([editing.storage_path]);}
      }
      if(learningEnv&&activeModule.id!=="settings"){
       const learnFields=(activeModule.fields||[]).filter(f=>!f.lookup&&!(f.name==="contract_kind"&&moduleScope)&&(editing?String(editing[f.name]??"")!==form[f.name]:!!form[f.name])).flatMap(f=>{
         if(learnableFormFields.has(f.name)&&f.options?.length)return [{field:f,choices:f.options,choice:form[f.name]||null}];
         const choices=textLearningChoices(activeModule.id,f.name);return choices.length?[{field:f,choices,choice:choices.find(o=>o.label===form[f.name]?.trim())?.value||null}]:[];
       });
       void Promise.all(learnFields.map(({field,choices,choice})=>optionFeedback(learningEnv.module,learningEnv.scope,field.name,fieldLabel(field),recordId,choices,choice))).then(items=>recordFeedback(company.id,learningEnv.module,items)).catch(()=>notify("رکورد ذخیره شد، اما ثبت حافظه یادگیری ناموفق بود."));
      }
      if(revision!==workspaceRevision.current)return;
      setModal(false);setSelectedFile(null);refetch(n=>n+1);notify(editing?"تغییرات ذخیره شد.":"اطلاعات ثبت شد.");
    }catch(error:any){
      if(revision!==workspaceRevision.current)return;
      if(!savedId)notify("ذخیره انجام نشد: "+error.message);
      else if(attachmentPending){
        // A retry must update the existing document, never insert a duplicate.
        setEditing({...editing,...payload,id:savedId,updated_at:savedVersion});
        notify("مشخصات سند ذخیره شد اما پیوست ثبت نشد. دوباره تلاش کن. "+error.message);
      }else{
        setModal(false);setSelectedFile(null);
        notify("اطلاعات ذخیره شد اما فهرست به‌روز نشد. ماژول را دوباره باز کن.");
      }
    }
    finally{if(revision===workspaceRevision.current)setSaving(false);}
  }
  async function deleteRecord(row:Row){
    const revision=workspaceRevision.current;
    if(!company||!activeModule?.table)return;
    const label=row.title||row.name||row.display_name||row.contract_no||row.bill_no||activeModule.title;
    if(!window.confirm("«"+label+"» حذف شود؟"+(row.storage_path?" فایل پیوست هم حذف خواهد شد.":"")))return;
    const isDocument=activeModule.id==="documents";
    const removal=supabase.from(activeModule.table).delete().eq("id",row.id).eq("company_id",company.id);
    if(row.updated_at)removal.eq("updated_at",row.updated_at);
    const {data,error}=await removal.select(isDocument?"id,storage_path":"id").single();
    if(error||!data||!("id" in data)||data.id!==row.id){
      if(revision===workspaceRevision.current)notify("حذف رکورد تأیید نشد. فهرست را دوباره بررسی کن.");
      return;
    }
    let message="مورد حذف شد.";
    if(isDocument&&"storage_path" in data&&typeof data.storage_path==="string"&&data.storage_path){
      const {error:storageError}=await supabase.storage.from("project-documents").remove([data.storage_path]);
      if(storageError)message="رکورد حذف شد اما فایل پیوست پاک نشد: "+storageError.message;
    }
    if(revision!==workspaceRevision.current)return;
    setRows(old=>old.filter(x=>x.id!==row.id));notify(message);
  }
  async function downloadDocument(row:Row){
    if(!row.storage_path)return;
    const {data,error}=await supabase.storage.from("project-documents").createSignedUrl(row.storage_path,60);
    if(error){notify("دریافت لینک فایل ناموفق بود: "+error.message);return;}
    window.open(data.signedUrl,"_blank","noopener,noreferrer");
  }
  async function copyReviewLink(row:Row){
    if(!row.storage_path)return;
    const {data,error}=await supabase.storage.from("project-documents").createSignedUrl(row.storage_path,7*24*60*60);
    if(error){notify("ساخت لینک ارسال فایل ناموفق بود: "+error.message);return;}
    try{
      await navigator.clipboard.writeText(data.signedUrl);
      notify("لینک امن فایل برای ۷ روز کپی شد؛ همین‌جا ارسالش کن.");
    }catch{
      window.prompt("لینک امن فایل (اعتبار تا ۷ روز):",data.signedUrl);
    }
  }
  function lookupLabel(field:string,value:any){
    const map:Record<string,string>={employer_entity_id:"entities",consultant_entity_id:"entities",counterparty_entity_id:"entities",sender_entity_id:"entities",receiver_entity_id:"entities",entity_id:"entities",project_id:"projects",tender_id:"tenders",parent_contract_id:"contracts",contract_id:"contracts",progress_bill_id:"progress_bills",progress_bill_end_id:"progress_bills",document_id:"project_documents",contract_item_id:"contract_items"};
    const key=map[field];return key?labelIndex[key]?.get(value)||"—":pretty(value);
  }
  function cellLabel(field:string,value:any,fieldDef?:Field,row?:Row){
    if(value===null||value===undefined||value==="")return "—";
    if(moduleId==="quantities"&&field==="contract_id"){
      return lookups.contracts?.find(c=>c.id===value)?.number||lookupLabel(field,value);
    }
    if(field==="authorized_signatories")return signerText(value);
    const rawDate=String(value);
    if(fieldDef?.type==="date"||/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(rawDate)){const d=new Date(rawDate.slice(0,10)+"T12:00:00Z");return Number.isNaN(d.getTime())?rawDate:formatJalaliDate(rawDate);}
    if(fieldDef?.type==="number"){if(isMoneyField(field))return displayMoney(value,row?.currency||lookups.contracts?.find(c=>c.id===row?.contract_id)?.currency||"IRR");const n=Number(value);return Number.isFinite(n)?formatNumericInput(String(value)):String(value);}
    const all=fieldDef?fieldOptions(fieldDef)||[]:[];
    const selected=all.find(o=>o.value===String(value));if(selected)return selected.label;
    const extra:any={preparing:"در حال تهیه پیشنهاد",won:"برنده",lost:"بازنده",converted:"متصل به قرارداد",suspended:"تعلیق",terminated:"خاتمه‌یافته",resubmit:"ارسال مجدد",approved_with_comments:"تأیید با اصلاحات",public_single_stage:"عمومی تک‌مرحله‌ای",public_two_stage:"عمومی دو‌مرحله‌ای",limited:"محدود",price_inquiry:"استعلام قیمت",negotiated:"ترک تشریفات",other:"سایر",active:"فعال",planning:"در مرحله برنامه‌ریزی",paused:"متوقف",completed:"تکمیل‌شده",draft:"پیش‌نویس",person:"شخص حقیقی",organization:"سازمان / شرکت",main:"قرارداد اصلی",subcontract:"پیمان جزء",secondary_subcontract:"واگذاری فرعی",building:"ساختمان و ابنیه",general:"عمومی",approved:"تأییدشده",submitted:"ارسال‌شده",under_review:"در حال بررسی",rejected:"ردشده",superseded:"منسوخ",inactive:"غیرفعال",on_leave:"مرخصی","true":"مجاز","false":"غیرمجاز",owner:"مالک",company_admin:"مدیر شرکت",project_manager:"مدیر پروژه",technical_manager:"مدیر فنی",finance_manager:"مدیر مالی",contract_manager:"مدیر قراردادها",staff:"کارشناس",viewer:"فقط مشاهده",projects:"پروژه‌ها",entities:"اشخاص و سازمان‌ها",tenders:"مناقصات",contracts:"قراردادها",employees:"پرسنل",documents:"اسناد",technical:"مدیریت فنی",quantities:"متره و برآورد",billing:"صورت‌وضعیت",adjustment:"تعدیل",correspondence:"مکاتبات",claims:"ادعاها",subcontractors:"پیمانکاران جزء",quality:"کنترل کیفیت",handover:"تحویل پروژه",finance:"مالی",reports:"گزارش‌ها",settings:"تنظیمات",incoming:"وارده",outgoing:"صادره",internal:"داخلی",interim:"موقت",final:"قطعی",advance:"پیش‌پرداخت",settlement:"تسویه",not_started:"شروع‌نشده",in_progress:"در حال اجرا",delayed:"دارای تأخیر",on_hold:"متوقف",temporary:"تحویل موقت",partial:"تحویل جزئی",defects_clearance:"رفع نواقص",income:"درآمد",cost:"هزینه",payment:"پرداخت",receipt:"دریافت",commitment:"تعهد",registered:"ثبت‌شده",paid:"پرداخت‌شده",cancelled:"لغوشده",nonconformity:"عدم انطباق",accepted:"پذیرفته‌شده",closed:"بسته‌شده",answered:"پاسخ داده‌شده",archived:"بایگانی"};
    return extra[value]||lookupLabel(field,value);
  }
  const labelIndex=useMemo(()=>Object.fromEntries(Object.entries(lookups).map(([key,v])=>[key,new Map(v.map(x=>[x.id,x.label]))])),[lookups]);
  const normalized=searchText(query);
  const index=useMemo(()=>{
    if(!normalized||!activeModule)return null;
    const fields=activeModule.fields||[];
    return rows.map(row=>fields.map(f=>searchText(cellLabel(f.name,row[f.name],f,row))+(f.lookup?"":" "+searchText(row[f.name]))).join(" "));
  },[rows,!!normalized,activeModule,lookups,moduleScope]);
  const parentField=moduleId==="subcontractors"?"parent_contract_id":"contract_id";
  const filteredRows=useMemo(()=>{
    const matches=rows.filter((r,i)=>(!index||index[i].includes(normalized))&&(moduleId!=="entities"||!entityType||r.entity_type===entityType)&&(!parentFilter||r[parentField]===parentFilter)&&(!statusFilter||r[activeModule?.fields?.find(f=>["status","review_status","employment_status"].includes(f.name))?.name||"status"]===statusFilter));
    if(!sort)return matches;
    const f=activeModule?.fields?.find(x=>x.name===sort.field);
    const collator=new Intl.Collator("fa",{numeric:true});
    const score=(r:Row)=>f?.type==="number"?Number(r[sort.field]):f?.type==="date"?r[sort.field]:cellLabel(sort.field,r[sort.field],f,r);
    return matches.slice().sort((a,b)=>{
      const x=score(a),y=score(b);
      return sort.dir*(typeof x==="number"&&typeof y==="number"?x-y:collator.compare(String(x),String(y)));
    });
  },[rows,index,normalized,sort,activeModule,lookups,parentFilter,parentField,statusFilter,moduleId,entityType]);
  const reportColumns:ReportColumn[]=(activeModule?.fields||[]).filter(f=>!measureList||!["unit_price","amount"].includes(f.name)).map(f=>({
    key:f.name,label:fieldLabel(f),
    value:r=>f.name==="contract_amount"&&r[f.name]==null&&r.contract_data?.sourceExcel?.amountText?r.contract_data.sourceExcel.amountText:f.name==="contract_no"?[...new Set([r.contract_no,r.internal_no].filter(Boolean))].join(" · "):f.type==="number"&&r[f.name]!=null&&String(r[f.name]).length<=15?Number(r[f.name]):cellLabel(f.name,r[f.name],f,r),
    money:f.type==="number"&&isMoneyField(f.name),amount:f.type==="number"&&isMoneyField(f.name)&&f.name!=="unit_price",
    raw:r=>r[f.name],currency:r=>r.currency||lookups.contracts?.find(c=>c.id===r.contract_id)?.currency||"IRR"
  }));
  const columnPrefs=useReportColumns([user?.id,company?.id,moduleId,moduleScope].join(":"),reportColumns,activeModule?.columns||[],preferences);
  const displayColumns=columnPrefs.visible;
  const pageSize=40;
  const pageCount=Math.max(1,Math.ceil(filteredRows.length/pageSize));
  const pageIndex=Math.min(pageCount,page);
  const pageRows=filteredRows.slice((pageIndex-1)*pageSize,pageIndex*pageSize);
  const sortKey="eng-v2-sort:"+columnPrefs.preferenceKey;
  useEffect(()=>{
    let next=null;
    try{const value=JSON.parse(preferences.getItem(sortKey)||"null");if(value&&typeof value.field==="string"&&[1,-1].includes(value.dir))next=value}catch{}
    setPage(1);setSort(next);setContextModule(null);window.scrollTo(0,0)
  },[sortKey,prefVersion]);
  const dirty=modal&&!viewOnly&&(!!selectedFile||JSON.stringify(form)!==startingForm.current||!!addingLookupFor||!!addingEntityFor);
  useEffect(()=>{
    if(!dirty&&!saving)return;
    const guard=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true};
    window.addEventListener("beforeunload",guard);
    return ()=>window.removeEventListener("beforeunload",guard);
  },[dirty,saving]);
  function closeForm(){
    if(saving||entitySaving||lookupSaving)return;
    if(dirty&&!window.confirm("تغییرات این فرم ذخیره نشده است. فرم بسته شود؟"))return;
    setModal(false);setViewOnly(false);setAddingEntityFor(null);setAddingLookupFor(null);
  }
  useEffect(()=>{
    const el=recordDialog.current;
    if(!modal||!el)return;
    el.showModal();
    return ()=>el.close();
  },[modal]);
  useEffect(()=>{
    if(!drawer)return;
    const narrow=matchMedia("(max-width: 960px)");
    const close=()=>showDrawer(false);
    const key=(e:KeyboardEvent)=>{if(e.key==="Escape")close()};
    document.addEventListener("keydown",key);
    narrow.addEventListener("change",close);
    sidebar.current?.querySelector("button")?.focus();
    return ()=>{document.removeEventListener("keydown",key);narrow.removeEventListener("change",close);drawerButton.current?.focus()};
  },[drawer]);
  const home=()=>{showDrawer(false);clearLinks();setModuleId(null);setModuleScope(null);window.scrollTo(0,0)};
  if(loading||companiesLoading)return <div className="loading-screen"><div className="spinner"/><span>در حال آماده‌سازی سامانه...</span></div>;

  if(recovery||!user)return <Account key={authMode} recovery={recovery} recover={()=>setRecovery("request")}
    close={()=>{setRecovery(null);if(!window.engineeringDesktop)history.replaceState(null,"",new URL(".",document.baseURI))}}
    signup={authMode==="signup"} busy={authBusy} error={authError} submit={authMode==="signup"?signup:login}
    toggle={()=>{setAuthMode(authMode==="signup"?"login":"signup");setAuthError("")}}/>;
  if(!company)return <Entrance><div className="entry-form company-picker-card"><h1>انتخاب شرکت</h1>{authError&&<div className="error">{authError}</div>}{membersError?<button className="entry-submit" onClick={()=>{setCompaniesLoading(true);recheck(n=>n+1)}}>تلاش دوباره</button>:<p>{companies.length?"برای ادامه، شرکت مورد نظر را انتخاب کنید.":"برای آغاز کار، نام شرکت را وارد کنید."}</p>}
    {companies.length>0&&<div className="company-picker"><label htmlFor="company-choice">شرکت</label><select id="company-choice" value={selectedCompanyId} onChange={e=>setSelectedCompanyId(e.target.value)}>{companies.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><button className="primary full" onClick={enterSelectedCompany} disabled={authBusy||!selectedCompanyId}>ورود به شرکت انتخاب‌شده <ArrowRight size={17}/></button>{companies.length>0&&!showCreateCompany&&<button type="button" className="text-button company-add-button" onClick={()=>setShowCreateCompany(true)}><Plus size={16}/> افزودن شرکت جدید</button>}{companies.length>0&&showCreateCompany&&<button type="button" className="text-button company-add-button" onClick={()=>setShowCreateCompany(false)}>بازگشت به فهرست شرکت‌ها</button>}{companies.some(c=>c.role==="owner")&&<><button type="button" className="outline-button company-rename-button" title="ویرایش نام شرکت" disabled={authBusy} onClick={()=>setShowRenameCompanyPicker(v=>!v)}><Pencil size={15}/> ویرایش نام</button>{showRenameCompanyPicker&&<div className="company-delete-picker"><label>انتخاب شرکت برای ویرایش نام</label>{companies.filter(c=>c.role==="owner").map(c=><button type="button" className="company-delete-option" key={c.id} disabled={authBusy} onClick={()=>{setRenameCompanyTarget(c);setRenameCompanyName(c.name);setAuthError("");}}>{c.name}</button>)}</div>}<button type="button" className="danger-outline company-delete-button" title="درخواست حذف یا لغو درخواست" disabled={authBusy} onClick={()=>setShowDeleteCompanyPicker(v=>!v)}><X size={17}/> درخواست حذف یا لغو</button>{showDeleteCompanyPicker&&<div className="company-delete-picker"><label>مدیریت درخواست حذف شرکت</label>{companies.filter(c=>c.role==="owner").map(c=><button type="button" className="company-delete-option" key={c.id} disabled={authBusy} onClick={()=>void deleteCompany(c)}>{pending[c.id]?"لغو درخواست برای "+c.name+" · بررسی از "+new Date(pending[c.id]).toLocaleDateString("fa-IR"):"درخواست حذف "+c.name}</button>)}</div>}</>}</div>}
    {showCreateCompany&&<form className="company-create-form" onSubmit={createCompany}><label>نام شرکت جدید<input value={companyName} onChange={e=>{setCompanyName(e.target.value);setAuthError("");}} required placeholder="مثلاً شرکت پیمانکاری ..." /></label><button className="primary full" disabled={authBusy}>{authBusy?"در حال ایجاد شرکت...":"ثبت شرکت جدید"} <Plus size={17}/></button></form>}
    {renameCompanyTarget&&<form className="company-create-form" onSubmit={renameCompany}><label>نام جدید شرکت<input value={renameCompanyName} onChange={e=>setRenameCompanyName(e.target.value)} minLength={2} maxLength={160} required autoFocus /></label><div className="company-rename-actions"><button type="submit" className="primary" disabled={authBusy||!renameCompanyName.trim()}>{authBusy?"در حال ذخیره...":"ذخیره نام جدید"}</button><button type="button" className="text-button" disabled={authBusy} onClick={()=>{setRenameCompanyTarget(null);setRenameCompanyName("");}}>انصراف</button></div></form>}
    <button className="text-button logout-picker" onClick={logout}>خروج از حساب کاربری</button></div></Entrance>;

  if(!prefVersion)return <div className="loading-screen"><div className="spinner"/>دریافت تنظیمات شخصی…</div>;
  return <PreferencesContext.Provider value={preferences} key={prefsKey}><LearningProvider company={company.id} account={user.id} module={learningEnv?.module||"settings"} scope={learningEnv?.scope||""} notify={notify}><div className={"app-shell"+(drawer?" drawer-open":"")} data-active-module={activeModule?.id} data-custom-paper={paint("background")?"yes":undefined} data-palette={palette.id} style={theme.shell(activeModule?.id)}>
    {drawer&&<div className="nav-scrim" onClick={()=>showDrawer(false)}/>}
    <aside ref={sidebar} className="sidebar" id="workspace-menu" aria-label="فهرست بخش‌ها">
      <div className="side-brand"><Identity/><button className="nav-close" aria-label="بستن فهرست" onClick={()=>showDrawer(false)}><X size={21}/></button></div>
      <nav aria-label="دسترسی به بخش‌ها">
      <button className={"side-link "+(!moduleId?"selected":"")} aria-current={!moduleId?"page":undefined} onClick={home}><LayoutGrid size={18}/> صفحه اصلی</button>
      {menuGroups.map(group=>{
        const items=navigationModules.filter(m=>group.ids.includes(m.id));
        return items.length ? <Fragment key={group.title}>
          <div className="side-caption">{group.title}</div>
          {items.map(m=><button key={m.id} style={theme.style(m.id)} aria-current={moduleId===m.id?"page":undefined} className={"side-link "+(moduleId===m.id?"selected":"")} onClick={()=>openModule(m.id)}><m.icon size={17}/><span>{m.title}</span></button>)}
        </Fragment>:null;
      })}
      </nav>
      <div className="sidebar-bottom">
        <span className="profile-letter" aria-hidden="true">{profileName.slice(0,1).toUpperCase()}</span>
        <span dir="auto">{profileName}</span>
        <button title="خروج از حساب" aria-label="خروج از حساب" onClick={logout}><LogOut size={18}/></button>
      </div>
    </aside>
    <main className="main-area" ref={el=>{if(el)el.inert=drawer}}>
      <header className="topbar">
        <button className="nav-open" ref={drawerButton} aria-label="فهرست بخش‌ها" aria-expanded={drawer} aria-controls="workspace-menu" onClick={()=>showDrawer(true)}><Menu size={23}/></button>
        <QuickFind allowed={navigationModules} go={openModule} themeFor={theme.style}/>
        <div className="top-date"><CalendarDays size={17}/>{todayLabel()}</div>
        <button className="company-switch" title="تغییر شرکت" onClick={changeCompany}><Building2 size={17}/><span>{company.name}</span><ChevronDown size={16}/></button>
      </header>
      <Connection/>
      {syncPhase==="offline"&&<div className="ui-sync-warning" role="status">تنظیمات شخصی با سرور همگام نشد. تغییرات در این دستگاه در انتظار ارسال است. <button className="outline-button" onClick={preferences.retry}>تلاش دوباره</button></div>}
      {!activeModule?<section className="home-content">
        <div className="welcome-line"><div><p>فضای کاری شرکت</p><h1>{company.name}</h1></div>
          <div className="company-tools">
            {currentCompanyRole==="owner"&&<button aria-expanded={showRecords} onClick={()=>setShowRecords(v=>!v)}><Archive size={16}/> سوابق شرکت</button>}
          </div>
        </div>
        {currentCompanyRole==="owner"&&showRecords&&<CompanyRecords key={company.id} companyId={company.id}/>}
        <Overview key={company.id} companyId={company.id} allowed={navigationModules} go={openModule} themeFor={theme.style}/>
        {tenderDeadlineAlerts.length>0&&<section className="reminders" aria-label="یادآوری مهلت مناقصات">{tenderDeadlineAlerts.map((item:any)=>
          <button key={item.id} onClick={()=>{setModuleId("tenders");setModuleScope(item.tender_role==="participating"?"participating":"issuing")}}>
            <CalendarClock size={19}/><span>مهلت مناقصه</span><strong>{item.title}</strong>
            <b>{item.remaining===0?"امروز":persianCount(item.remaining)+" روز مانده"}</b><ChevronLeft size={17}/>
          </button>)}</section>}
        <div className="launch-heading"><h2>بخش‌های سامانه</h2>
          <small className="ui-save-status" role="status">{syncPhase==="saving"?"ذخیره تنظیمات…":syncPhase==="saved"?"تنظیمات همگام است":""}</small><ThemePicker current={palette.id} select={choosePalette}/>
          <button className="customize-open" aria-expanded={customizeHome} onClick={()=>{setCustomizeHome(v=>!v);setContextModule(null)}}><Settings size={16}/>{customizeHome?"پایان سفارشی‌سازی":"سفارشی‌سازی"}</button>
        </div>
        {permissionsStatus==="error"?<div className="section-error" role="alert">دریافت سطح دسترسی انجام نشد.<button className="outline-button" onClick={()=>retryRole(n=>n+1)}>تلاش دوباره</button></div>:
          permissionsStatus==="loading"?<p role="status">بررسی دسترسی‌ها…</p>:
          !permittedModules.length?<p>بخشی برای نقش شما فعال نیست. با مدیر شرکت تماس بگیرید.</p>:
          !visibleModules.length?<button className="outline-button" onClick={restoreHomeModules}>نمایش همهٔ بخش‌ها</button>:null}
        {customizeHome&&<div className="home-customize-panel">
          <PaintPanel key={palette.id} palette={palette} modules={navigationModules} paint={paint} save={savePaint}/>
          <div className="home-customize-head"><div><b>انتخاب میان‌برهای صفحه اصلی</b><small>با مداد روی کارت نام را تغییر بده. تیک هر کارت نمایش آن را تنظیم می‌کند.</small></div><button className="text-button" onClick={restoreHomeModules}>بازگردانی همه</button></div><div className="home-customize-list">{permittedModules.map(m=><label key={m.id} className="home-module-check"><input type="checkbox" checked={homePrefs.visible.includes(m.id)} onChange={e=>toggleHomeModule(m.id,e.target.checked)}/><m.icon size={17}/><span>{m.title}</span></label>)}</div></div>}
        <div className="module-grid">{visibleModules.map((m,index)=><div className="module-tile-wrap" style={theme.style(m.id)} key={m.id} data-module-id={m.id} data-column={index%homeColumnCount} draggable onDragStart={e=>{setDraggingModule(m.id);e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",m.id);}} onDragOver={e=>{e.preventDefault();e.dataTransfer.dropEffect="move";}} onDrop={e=>{e.preventDefault();const from=e.dataTransfer.getData("text/plain")||draggingModule;if(from)moveHomeModule(from,m.id);setDraggingModule(null);}} onDragEnd={()=>setDraggingModule(null)} onContextMenu={e=>{e.preventDefault();setContextModule(contextModule===m.id?null:m.id);}}>
          <button className={"module-tile "+(draggingModule===m.id?"is-dragging":"")} onClick={()=>openModule(m.id)}><span className="tile-icon"><m.icon size={28} strokeWidth={1.75}/></span><b style={{overflowWrap:"anywhere",whiteSpace:"normal"}}>{homePrefs.names?.[m.id]||m.title}</b><small>{m.desc}</small><span className="tile-arrow"><ChevronLeft size={16}/></span></button>
          {customizeHome&&<div className="tile-arrange"><button title="تغییر نام" aria-label={"تغییر نام "+m.title} onClick={()=>renameCard(m.id,m.title)}>✎</button>
            <button disabled={index===0} aria-label={"جلو بردن "+m.title} onClick={()=>moveHomeModule(m.id,visibleModules[index-1].id)}><ArrowUp size={16}/></button>
            <button disabled={index===visibleModules.length-1} aria-label={"عقب بردن "+m.title} onClick={()=>moveHomeModule(m.id,visibleModules[index+1].id)}><ArrowDown size={16}/></button>
            <button aria-label={"پنهان کردن "+m.title} onClick={()=>toggleHomeModule(m.id,false)}><X size={16}/></button>
          </div>}
          {contextModule===m.id&&<div className="module-context-menu"><button title="تغییر نام" aria-label={"تغییر نام "+m.title} onClick={()=>renameCard(m.id,m.title)}>✎</button><button onClick={()=>{toggleHomeModule(m.id,false);setContextModule(null);}}><X size={14}/> پنهان کردن میان‌بر</button></div>}
        </div>)}</div></section>
      :<section className="work-content module-workspace" data-module-id={activeModule.id} data-column={theme.column(activeModule.id)}><div className="section-heading">
          <span aria-hidden="true" className="section-icon"><activeModule.icon size={28} strokeWidth={1.7}/></span>
          <div><h1>{activeModule.title}</h1><p>{activeModule.desc}</p></div>
          <button className="home-button" onClick={home}><LayoutGrid size={16}/> صفحه اصلی</button>
        </div>
        <SectionBoundary key={company.id+":"+activeModule.id+":"+moduleScope}>
        <Suspense key={activeModule.id} fallback={<div className="panel-loading">در حال بارگذاری بخش انتخاب‌شده…</div>}>
        {activeModule.id==="learning_admin"?(<LearningAdminPanel/>):activeModule.id==="references"?(<ReferencePanel key={company.id} companyId={company.id} companyName={company.name} userId={user.id} canCreate={!!modulePermissions.documents?.can_create} canUpdate={!!modulePermissions.documents?.can_update} notify={notify}/>
        ):activeModule.id==="quantities"&&!moduleScope?(
          <div className="route-grid"><button className="route-card" onClick={()=>chooseModuleScope("takeoffs")}><span className="route-icon"><ClipboardList size={26}/></span><b>متره</b><small>نقشه، ورود دستی یا فایل اکسل</small><span className="route-arrow"><ArrowRight size={16}/></span></button><button className="route-card" onClick={()=>chooseModuleScope("estimate")}><span className="route-icon"><Calculator size={26}/></span><b>برآورد</b><small>تهیه برآورد از متره و دفترچه مالی</small><span className="route-arrow"><ArrowRight size={16}/></span></button></div>
        ):activeModule.id==="quantities"&&moduleScope==="takeoffs"?(
          <><div className="scope-toolbar"><button className="outline-button" onClick={()=>chooseModuleScope("")}><ChevronRight size={16}/>بازگشت به انتخاب بخش</button></div>
          <div className="route-grid takeoff-menu">{([
           ["drawing","متره از نقشه","برداشت هندسی آزمایشی",Wrench],
           ["manual","ورود دستی","ثبت و بررسی ردیف‌های متره",Pencil],
           ["excel","بارگذاری اکسل","دانلود نمونه و بررسی متره انجام‌شده",FileSpreadsheet]
          ] as const).map(([id,name,desc,Icon])=><button key={id} className="route-card" onClick={()=>chooseModuleScope(id)}><span className="route-icon"><Icon size={26}/></span><b>{name}</b><small>{desc}</small><span className="route-arrow"><ArrowRight size={16}/></span></button>)}</div></>
        ):activeModule.id==="quantities"&&(moduleScope==="estimate"||moduleScope==="drawing"||moduleScope==="manual"||moduleScope==="excel")?(
          <EstimatePanel openId={estimateId} onTender={modulePermissions.tenders?.can_view&&modulePermissions.tenders.can_create?source=>{openModule("tenders");setBasis(source);chooseModuleScope("issuing")}:undefined} intake={moduleScope==="manual"||moduleScope==="excel"?moduleScope:undefined} onRecords={()=>chooseModuleScope("measurement")} onPricing={setPricingDrawing} drawingMode={moduleScope==="drawing"} key={company.id} companyId={company.id} companyName={company.name} canCreate={!!modulePermissions.quantities?.can_create} canUpdate={!!modulePermissions.quantities?.can_update} onBack={()=>chooseModuleScope(moduleScope==="estimate"?"":"takeoffs")}/>
        ):activeModule.table&&(activeModule.id==="tenders"||activeModule.id==="contracts")&&!moduleScope?(
          <div className="route-grid">
            {activeModule.id==="tenders"?<>
              <div className="tender-history-links tender-settings-link"><button className="outline-button" onClick={()=>chooseModuleScope("tender_settings")}><BookOpen size={16}/> آیین‌نامه، نصاب‌ها، صاحبان امضا و کمیسیون</button></div>
              <button className="route-card" onClick={()=>chooseModuleScope("participating")}><span className="route-icon"><Landmark size={26}/></span><b>شرکت در مناقصه</b><small>مناقصات کارفرما، تهیه پیشنهاد فنی و مالی، نتیجه و سوابق</small><span className="route-arrow"><ArrowRight size={17}/></span></button>
              <button className="route-card" onClick={()=>chooseModuleScope("issuing")}><span className="route-icon"><Handshake size={26}/></span><b>برگزاری مناقصه</b><small>خرید، واگذاری کار و انتخاب پیمانکار</small><span className="route-arrow"><ArrowRight size={17}/></span></button>
              <div className="tender-history-links"><b>سوابق همه پرونده‌ها</b><button className="outline-button" onClick={()=>chooseModuleScope("participated_records")}><Archive size={16}/> مناقصات شرکت‌شده</button><button className="outline-button" onClick={()=>chooseModuleScope("issued_records")}><Archive size={16}/> مناقصات برگزارشده</button></div>
            </>:<>
              <button className="route-card" onClick={()=>chooseModuleScope("upstream")}><span className="route-icon"><Landmark size={26}/></span><b>قرارداد با کارفرما</b><small>قراردادهایی که شرکت شما با کارفرما منعقد می‌کند</small><span className="route-arrow"><ArrowRight size={17}/></span></button>
              <button className="route-card" onClick={()=>chooseModuleScope("downstream")}><span className="route-icon"><Handshake size={26}/></span><b>قرارداد با پیمانکاران جزء</b><small>قراردادهایی که شرکت شما با پیمانکاران جزء، تأمین‌کنندگان یا عوامل اجرایی منعقد می‌کند</small><span className="route-arrow"><ArrowRight size={17}/></span></button>
              <button className="route-card" onClick={()=>chooseModuleScope("templates")}><span className="route-icon"><BookOpen size={26}/></span><b>الگوهای پیش‌فرض قرارداد</b><small>مشاهده متن کامل ۱۱ تیپ قرارداد، مواد و پیوست‌ها بدون ثبت اطلاعات</small><span className="route-arrow"><ArrowRight size={17}/></span></button>
            </>}
          </div>
        ):activeModule.id==="tenders"&&moduleScope==="tender_settings"?(
          <TenderSettingsPanel companyId={company.id} canManage={isCompanyAdmin} notify={notify} onBack={()=>chooseModuleScope("")}/>
        ):activeModule.id==="tenders"&&moduleScope==="issuing"?(
          <><div className="scope-toolbar"><button className="outline-button" onClick={()=>chooseModuleScope("")}><ChevronRight size={16}/> بازگشت به مناقصات</button><span>برگزاری مناقصه / انجام معامله</span><button className="outline-button" onClick={()=>chooseModuleScope("tender_settings")}><BookOpen size={16}/> تنظیمات معاملات</button></div><div className="route-grid">
            {basis&&<div className="estimate-note" style={{gridColumn:"1/-1"}}>مبنای مناقصه · {basis.title} · نسخه {basis.revision} · {BigInt(basis.amount).toLocaleString("fa-IR")} ریال <button className="outline-button" onClick={()=>setBasis(undefined)}>لغو انتقال</button></div>}
            <button className="route-card" onClick={()=>chooseModuleScope("regulated_issuing")}><span className="route-icon"><FileCheck2 size={26}/></span><b>مطابق آیین‌نامه معاملات</b><small>طبقه‌بندی خودکار طبق برآورد و طی مراحل اجباری</small><span className="route-arrow"><ArrowRight size={17}/></span></button>
            <button className="route-card" onClick={()=>chooseModuleScope("free_issuing")}><span className="route-icon"><Handshake size={26}/></span><b>خارج از مسیر آیین‌نامه داخلی</b><small>انتخاب مستقیم نوع معامله و مراحل متناسب</small><span className="route-arrow"><ArrowRight size={17}/></span></button>
            <div className="tender-history-links"><button className="outline-button" onClick={()=>chooseModuleScope("issued_records")}><Archive size={16}/> همه سوابق برگزاری</button></div>
          </div></>
        ):activeModule.id==="tenders"&&moduleScope?(
          <TenderWorkflowPanel basis={moduleScope.endsWith("_issuing")?basis:undefined} onEstimate={modulePermissions.quantities?.can_view?id=>{openModule("quantities");setEstimateId(id);chooseModuleScope("estimate")}:undefined} onContract={modulePermissions.contracts?.can_view&&modulePermissions.contracts.can_create?source=>{openModule("contracts");setSourceTender(source);chooseModuleScope("downstream")}:undefined} userId={user.id} companyId={company.id} companyName={company.name} regime={moduleScope.startsWith("regulated_")?"regulated":moduleScope.startsWith("free_")?"free":"all"} mode={moduleScope==="participating"||moduleScope==="participated_records"||moduleScope.endsWith("_participating")?"participating":"issuing"} archiveOnly={moduleScope==="participated_records"||moduleScope==="issued_records"} canCreate={!!modulePermissions.tenders?.can_create} canUpdate={!!modulePermissions.tenders?.can_update} canDelete={!!modulePermissions.tenders?.can_delete} canManageDefaults={isCompanyAdmin} notify={notify} onSettings={()=>chooseModuleScope("tender_settings")} onBack={()=>{setModuleScope(moduleScope.startsWith("regulated_")||moduleScope.startsWith("free_")?"issuing":null);setRows([]);setQuery("");}}/>
        ):activeModule.id==="contracts"&&moduleScope==="templates"?(
          <ContractTemplateGallery companyId={company.id} canManage={isCompanyAdmin} notify={notify} onBack={()=>{setModuleScope(null);setRows([]);setQuery("");}}/>
        ):activeModule.id==="contracts"&&moduleScope==="downstream"?(
          <ContractBuilderPanel sourceTender={sourceTender} onTemplates={()=>chooseModuleScope("templates")} userId={user.id} onQuantities={navigationModules.some(m=>m.id==="quantities")?id=>openModule("quantities",false,id):undefined} canDelete={!!modulePermissions.contracts?.can_delete} companyId={company.id} canCreate={!!modulePermissions.contracts?.can_create} canUpdate={!!modulePermissions.contracts?.can_update} canCreateEntity={!!modulePermissions.entities?.can_create} notify={notify} onBack={()=>{setModuleScope(null);setRows([]);setQuery("");}}/>
        ):activeModule.id==="amendments"?(<AmendmentsPanel userId={user.id} canDelete={!!modulePermissions.contracts?.can_delete} companyId={company.id} canCreate={!!modulePermissions.contracts?.can_create} canUpdate={!!modulePermissions.contracts?.can_update} isAdmin={isCompanyAdmin} notify={notify}/>
        ):activeModule.table?<>{activeModule.id==="quantities"&&moduleScope==="measurement"&&<div className="scope-toolbar"><button className="primary" onClick={()=>chooseModuleScope("drawing")}>متره از نقشه</button><button className="outline-button" onClick={()=>{filterByParent("");chooseModuleScope("takeoffs")}}><ChevronRight size={16}/> بازگشت به متره</button><b>متره قراردادها</b></div>}{activeModule.id==="contracts"&&moduleScope==="upstream"&&<div className="scope-toolbar"><button type="button" className="outline-button" onClick={()=>{setModuleScope(null);setRows([]);setQuery("");}}><ChevronRight size={16}/> بازگشت به انتخاب دسته</button><span>قرارداد با کارفرما</span><button type="button" className="outline-button" onClick={()=>chooseModuleScope("templates")}><BookOpen size={16}/> مشاهده الگوهای پیش‌فرض</button></div>}<div className="toolbar"><div className="searchbox"><Search size={16}/><input type="search" value={query} aria-label="جست‌وجو در فهرست" onChange={e=>{setQuery(e.target.value);setPage(1)}} placeholder="جست‌وجو در فهرست…"/></div><button type="button" className="list-refresh" aria-label="تازه‌سازی فهرست" title="تازه‌سازی فهرست" disabled={rowsLoading} onClick={()=>refetch(n=>n+1)}><RotateCw size={17}/></button><div className="view-switch"><button type="button" className={recordView==="table"?"active":""} aria-label="نمایش جدولی" aria-pressed={recordView==="table"} title="نمایش جدولی" onClick={()=>changeRecordView("table")}><ListIcon size={17}/></button><button type="button" className={recordView==="cards"?"active":""} aria-label="نمایش کارتی" aria-pressed={recordView==="cards"} title="نمایش کارتی" onClick={()=>changeRecordView("cards")}><Grid2X2 size={17}/></button></div><LearningHint first={learnedView.first} apply={v=>changeRecordView(v as "table"|"cards")}/>{activeModule.id==="settings"&&isLearningAdmin&&<button type="button" className="outline-button" onClick={()=>openModule("learning_admin")}><ShieldCheck size={16}/> مرکز یادگیری</button>}{modulePermissions[permissionKey(moduleId||"")]?.can_create&&<button className="primary" onClick={()=>openForm()}><Plus size={17}/> ثبت مورد جدید</button>}</div>
          {activeModule.id==="entities"&&<div className="toolbar"><label>نوع نمایش <select aria-label="نوع نمایش اشخاص و سازمان‌ها" value={entityType} onChange={e=>changeEntityType(e.target.value as ""|"organization"|"person")}><option value="">همه اشخاص و سازمان‌ها</option><option value="organization">سازمان‌ها و شرکت‌ها</option><option value="person">اشخاص حقیقی</option></select></label></div>}
          {contractList?<StatusFilter value={statusFilter} onChange={v=>{setStatusFilter(v);setPage(1)}}/>:activeModule.fields?.some(f=>["status","review_status","employment_status"].includes(f.name))&&<select aria-label="فیلتر وضعیت" value={statusFilter} onChange={e=>{setStatusFilter(e.target.value);setPage(1)}}><option value="">همه وضعیت‌ها</option>{(activeModule.fields?.find(f=>["status","review_status","employment_status"].includes(f.name))?.options||[]).map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>}
          {!rowsLoading&&!rowProblem&&["subcontractors","billing","adjustment","quantities"].includes(activeModule.id)&&
            <ContractFilter rows={rows} relation={parentField} options={lookups.contracts||[]} value={parentFilter} onChange={value=>{filterByParent(value);setPage(1)}}/>}
          {lookupsMissing&&!rowsLoading&&<div className="section-error" role="alert">برخی نام‌های مرتبط دریافت نشدند.<button className="outline-button" onClick={()=>refetch(n=>n+1)}>تلاش دوباره</button></div>}
          {!rowProblem&&!rowsLoading&&rowsLoadedKey===[company.id,activeModule.id,moduleScope||""].join(":")&&<ReportControls key={[company.id,moduleId,moduleScope].join(":")} title={activeModule.title} companyName={company.name} columns={reportColumns} {...columnPrefs} all={rows} filtered={filteredRows} disabled={lookupsMissing}/>}
          {!rowProblem&&!rowsLoading&&activeModule.id==="planning"&&<GanttPanel rows={filteredRows}/>}
          {(rowsLoading||rowsLoadedKey!==[company?.id,activeModule.id,moduleScope||""].join(":"))?<div className="table-card"><div className="empty-state"><div className="spinner"/><b>در حال دریافت اطلاعات...</b></div></div>:rowProblem?<div role="alert" className="section-error"><AlertCircle size={20}/>دریافت فهرست انجام نشد.<button className="outline-button" onClick={()=>refetch(n=>n+1)}>تلاش دوباره</button></div>:<div className="records-content" data-records={activeModule.id}>{filteredRows.length?(recordView==="table"?<div className="table-card"><div className="table-scroll"><table><thead><tr>{displayColumns.map(c=><th key={c} scope="col" style={columnWidth(c,columnPrefs.widths)} aria-sort={sort?.field===c?(sort.dir===1?"ascending":"descending"):"none"}>
      <button className="sort-cell" onClick={()=>{const next={field:c,dir:sort?.field===c?-sort.dir:1};setSort(next);preferences.setItem(sortKey,JSON.stringify(next));setPage(1)}}>
        {activeModule.fields?.find(f=>f.name===c)?fieldLabel(activeModule.fields.find(f=>f.name===c)!):c}
        {sort?.field===c?(sort.dir===1?<ArrowUp size={14}/>:<ArrowDown size={14}/>):<ChevronDown size={13}/>}
      </button></th>)}<th>عملیات</th></tr></thead><tbody>{pageRows.map(row=><tr key={row.id}>{displayColumns.map(c=><td key={c} data-field={c}><span className={c==="status"||c==="employment_status"?"status-pill":undefined} data-state={c==="status"||c==="employment_status"?row[c]:undefined}>{c==="contract_amount"&&row[c]==null&&row.contract_data?.sourceExcel?.amountText?row.contract_data.sourceExcel.amountText:cellLabel(c,row[c],activeModule.fields?.find(f=>f.name===c),row)}{c==="contract_no"&&row.internal_no&&row.internal_no!==row.contract_no&&<small className="contract-secondary" dir="ltr">{row.internal_no}</small>}</span></td>)}<td><div className="row-actions">{contractList&&<ContractStatusControl row={row} companyId={company.id} canUpdate={!!modulePermissions.contracts?.can_update} onChanged={updated=>setRows(old=>old.map(r=>r.id===updated.id?{...r,status:updated.status,updated_at:updated.updated_at}:r))}/>}<button title="مشاهده" aria-label="مشاهده" onClick={()=>openForm(row,true)}><Eye size={16}/></button>{moduleId==="documents"&&row.storage_path&&<><button onClick={()=>void downloadDocument(row)}>دریافت فایل</button><button onClick={()=>void copyReviewLink(row)}>کپی لینک ارسال برای بررسی</button></> }{moduleId==="contracts"&&modulePermissions.contracts?.can_create&&<button onClick={()=>void copyContract(row)}>کپی به قرارداد جدید</button>}{modulePermissions[permissionKey(moduleId||"")]?.can_update&&!(moduleId==="settings"&&["owner","company_admin"].includes(row.role))&&<button onClick={()=>openForm(row)}>ویرایش</button>}{modulePermissions[permissionKey(moduleId||"")]?.can_delete&&!(moduleId==="settings"&&["owner","company_admin"].includes(row.role))&&<button className="danger-text" onClick={()=>deleteRecord(row)}>حذف</button>}</div></td></tr>)}</tbody></table></div></div>:contractList?(
        <div className="wide-contracts">
          {pageRows.map(row=>{
            const sub=moduleId==="subcontractors";
            const source=row.contract_data?.sourceExcel;
            const amount=row.contract_amount==null?source?.amountText||"ثبت نشده":
              displayMoney(row.contract_amount,row.currency||source?.currency||"IRR")+" "+currencyLabel(row.currency||source?.currency);
            const permissions=modulePermissions[permissionKey(activeModule.id)];
            return <WideContract key={row.id} row={row} fields={orderedColumns(reportColumns,displayColumns).map(c=>({key:c.key,label:c.label,value:reportCell(c,row)}))} amount={amount} subcontract={sub}
              status={cellLabel("status",row.status,activeModule.fields?.find(f=>f.name==="status"))}
              party={labelIndex.entities?.get(row.counterparty_entity_id)||(sub?source?.contractor:undefined)}
              project={labelIndex.projects?.get(row.project_id)||source?.projectName}
              parent={labelIndex.contracts?.get(row.parent_contract_id)}
              canEdit={permissions?.can_update} canDelete={permissions?.can_delete}
              statusControl={<ContractStatusControl row={row} companyId={company.id} canUpdate={!!permissions?.can_update} onChanged={updated=>setRows(old=>old.map(r=>r.id===updated.id?{...r,status:updated.status,updated_at:updated.updated_at}:r))}/>}
              onView={()=>openForm(row,true)} onEdit={()=>openForm(row)}
              onCopy={!sub&&permissions?.can_create?()=>void copyContract(row):undefined}
              onDelete={()=>void deleteRecord(row)}
            />
          })}
        </div>
      ):<div className="record-card-grid">{pageRows.map(row=>{const titleField=activeModule.fields?.find(f=>f.name===displayColumns[0]&&["name","title","display_name","subject","index_period","bill_no","contract_no","tender_no","document_no","description"].includes(f.name)&&row[f.name]);return <article className="record-card" key={row.id}><div className="record-card-head"><span className="record-card-icon"><activeModule.icon size={19}/></span><b>{titleField?cellLabel(titleField.name,row[titleField.name],titleField):"رکورد ثبت‌شده"}</b></div><div className="record-card-fields">{displayColumns.filter(c=>c!==titleField?.name).map(c=><div key={c}><small>{activeModule.fields?.find(f=>f.name===c)?fieldLabel(activeModule.fields.find(f=>f.name===c)!):c}</small><span>{c==="contract_amount"&&row[c]==null&&row.contract_data?.sourceExcel?.amountText?row.contract_data.sourceExcel.amountText:cellLabel(c,row[c],activeModule.fields?.find(f=>f.name===c),row)}{c==="contract_no"&&row.internal_no&&row.internal_no!==row.contract_no&&<small className="contract-secondary" dir="ltr">{row.internal_no}</small>}</span></div>)}</div><div className="record-card-actions">{contractList&&<ContractStatusControl row={row} companyId={company.id} canUpdate={!!modulePermissions.contracts?.can_update} onChanged={updated=>setRows(old=>old.map(r=>r.id===updated.id?{...r,status:updated.status,updated_at:updated.updated_at}:r))}/>}<button type="button" onClick={()=>openForm(row,true)}><Eye size={14}/> مشاهده</button><button type="button" disabled={!modulePermissions[permissionKey(moduleId||"")]?.can_update|| (moduleId==="settings"&&["owner","company_admin"].includes(row.role))} onClick={()=>openForm(row)}><Pencil size={14}/> ویرایش</button><button type="button" className="danger-text" disabled={!modulePermissions[permissionKey(moduleId||"")]?.can_delete|| (moduleId==="settings"&&["owner","company_admin"].includes(row.role))} onClick={()=>void deleteRecord(row)}><Trash2 size={14}/> حذف</button>{moduleId==="documents"&&row.storage_path&&<button type="button" onClick={()=>void downloadDocument(row)}>دریافت فایل</button>}{moduleId==="documents"&&row.storage_path&&<button type="button" onClick={()=>void copyReviewLink(row)}>کپی لینک ارسال برای بررسی</button>}{moduleId==="contracts"&&modulePermissions.contracts?.can_create&&<button type="button" onClick={()=>void copyContract(row)}>کپی به قرارداد جدید</button>}</div></article>})}</div>):<div className="table-card"><div className="empty-state"><div className="empty-icon"><activeModule.icon size={27}/></div><b>{query?"موردی مطابق جستجو پیدا نشد":"هنوز اطلاعاتی ثبت نشده است"}</b>{query?<button className="outline-button" onClick={()=>{setQuery("");setPage(1)}}>پاک کردن جست‌وجو</button>:null}{!query&&modulePermissions[permissionKey(moduleId||"")]?.can_create&&<button className="primary" onClick={()=>openForm()}><Plus size={16}/> ثبت اولین مورد</button>}</div></div>}<div className="page-bar"><span aria-live="polite">{persianCount(filteredRows.length)} مورد</span>
      {pageCount>1&&<div>
        <button disabled={pageIndex<=1} onClick={()=>{setPage(pageIndex-1);window.scrollTo(0,0)}}>قبلی</button>
        {persianCount(pageIndex)} از {persianCount(pageCount)}
        <button disabled={pageIndex>=pageCount} onClick={()=>{setPage(pageIndex+1);window.scrollTo(0,0)}}>بعدی</button>
      </div>}</div></div>}</>
        :activeModule.id==="team"?<TeamPanel accountId={user.id} companyName={company.name} companyId={company.id} isOwner={company.role==="owner"} notify={notify}/>
        :activeModule.id==="project_access"?<ProjectAccessPanel accountId={user.id} companyName={company.name} companyId={company.id} notify={notify}/>
        :activeModule.id==="reports"?<ReportsPanel accountId={user.id} companyName={company.name} companyId={company.id}/>
        :<div className="coming-soon"><div className="empty-icon"><activeModule.icon size={30}/></div><h2>این ماژول در حال توسعه است</h2><p>ساختار اصلی نرم‌افزار و اتصال به پایگاه داده آماده شده است. امکانات تخصصی این بخش در مرحله بعد تکمیل می‌شود.</p><button className="outline-button" onClick={()=>{{clearLinks();setModuleId(null);setModuleScope(null);}}}>بازگشت به صفحه اصلی</button></div>}
        </Suspense></SectionBoundary>
      </section>}
      <CopyrightFooter className="workspace-copyright"/>
    </main>
    {copyingContract&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!copyBusy)setCopyingContract(null);}}><div className="form-modal"><div className="modal-header"><div><div className="eyebrow">کپی قرارداد</div><h2>انتخاب قرارداد مادر مقصد</h2><p>قرارداد جدید مستقل ایجاد می‌شود؛ قرارداد مبنا تغییر نمی‌کند.</p></div><button type="button" className="icon-button" disabled={copyBusy} onClick={()=>setCopyingContract(null)}><X size={19}/></button></div><div className="form-grid"><label className="wide">قرارداد مادر مقصد *<select value={copyParentId} onChange={e=>setCopyParentId(e.target.value)}><option value="">انتخاب قرارداد مادر</option>{copyParentOptions.map(p=><option key={p.id} value={p.id}>{contractReference(p)}</option>)}</select></label></div><div className="modal-footer"><button type="button" className="primary" disabled={copyBusy||!copyParentId} onClick={()=>void confirmContractCopy()}>{copyBusy?"در حال ایجاد...":"ایجاد قرارداد جدید"}</button><button type="button" className="outline-button" disabled={copyBusy} onClick={()=>setCopyingContract(null)}>انصراف</button></div></div></div>}
    {modal&&activeModule?.fields&&<dialog className="record-dialog" aria-label={activeModule.title} ref={recordDialog} onCancel={e=>{e.preventDefault();closeForm()}} onClick={e=>{if(e.target===e.currentTarget)closeForm()}}><form className={"form-modal "+(viewOnly?"record-view-only":"")} onSubmit={saveRecord}><div className="modal-header"><div><div className="eyebrow">{viewOnly?"مشاهده اطلاعات":editing?"ویرایش اطلاعات":"فرم ثبت اطلاعات"}</div><h2>{activeModule.title}</h2></div><button type="button" className="icon-button" aria-label="بستن فرم" onClick={closeForm}><X size={19}/></button></div>{editing&&(moduleId==="contracts"||moduleId==="subcontractors")&&viewOnly&&<ParentLinks subcontract={moduleId==="subcontractors"} allowed={navigationModules} go={id=>openModule(id,false,editing.id)}/>}
    {editing&&<RecordSource row={editing}/>}<fieldset className="form-grid" disabled={viewOnly}>{activeModule.id==="documents"&&<label className="wide">فایل پیوست (حداکثر ۵۰ مگابایت)<input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.pptx,.txt" onChange={e=>setSelectedFile(e.target.files?.[0]||null)}/>{editing?.storage_path&&!selectedFile&&<small>فایل فعلی پیوست است. برای جایگزینی فایل جدید انتخاب کن.</small>}</label>}{activeModule.fields.filter(f=>!(moduleId==="adjustment"&&form.reported_amount?.trim()&&["base_amount","coefficient","base_index","current_index"].includes(f.name))).map(f=><Fragment key={f.name}><label className={f.type==="textarea"?"wide":""} key={f.name}>{fieldLabel(f)}{f.required?" *":""}{f.type==="textarea"?<textarea value={form[f.name]||""} onChange={e=>setForm(v=>({...v,[f.name]:e.target.value}))} rows={3}/>:f.type==="select"?<select value={form[f.name]||""} required={f.required} onChange={e=>{if(f.lookup==="entities"&&e.target.value==="__add_entity__"){setAddingEntityFor(f.name);setNewEntity({entity_type:"organization",display_name:"",phone:"",mobile:"",email:"",national_id:""});return;}if(f.lookup&&f.lookup!=="entities"&&e.target.value==="__add_lookup__"){setAddingLookupFor(f.name);setNewLookup({table:f.lookup,values:Object.fromEntries((lookupCreateConfig[f.lookup]?.fields||[]).map(x=>[x.name,x.defaultValue||""]))});return;}setForm(v=>({...v,[f.name]:e.target.value}));}}><option value="">انتخاب کنید</option>{f.options&&!f.lookup?<LearnedNativeOptions name={f.name} label={fieldLabel(f)} options={fieldOptions(f)||f.options}/>: (lookups[f.lookup||""]?.filter(x=>x.id===form[f.name]||(f.lookup==="progress_bills"&&form.contract_id?x.contractId===form.contract_id:f.name==="parent_contract_id"&&moduleId==="subcontractors"?x.role==="upstream":true)).map(x=>({value:x.id,label:x.label}))||[]).map(o=><option key={o.value} value={o.value}>{o.label}</option>)}{f.lookup==="entities"&&modulePermissions.entities?.can_create&&<option value="__add_entity__">＋ افزودن شخص / سازمان جدید</option>}{f.lookup&&f.lookup!=="entities"&&lookupCreateConfig[f.lookup]&&modulePermissions[lookupCreateConfig[f.lookup].permission]?.can_create&&<option value="__add_lookup__">＋ افزودن مورد جدید</option>}</select>:f.type==="date"?<PersianDatePicker value={form[f.name]||""} onChange={v=>setForm(old=>({...old,[f.name]:v}))}/>:textLearningChoices(activeModule.id,f.name).length?<LearnedTextInput name={f.name} label={fieldLabel(f)} choices={textLearningChoices(activeModule.id,f.name)} value={form[f.name]||""} required={f.required} onChange={v=>setForm(old=>({...old,[f.name]:v}))}/>:<input type={f.type==="number"?"text":f.type||"text"} inputMode={f.type==="number"?"decimal":undefined} min={f.type==="number"?0:undefined} value={f.type==="number"?formatNumericInput(isMoneyField(f.name)&&(form.currency||lookups.contracts?.find(c=>c.id===form.contract_id)?.currency||"IRR")==="IRR"?(form[f.name]||"").replace(/\.0+$/,""):form[f.name]||""):(form[f.name]||"")} readOnly={f.readOnly} required={f.required} onChange={e=>setForm(v=>({...v,[f.name]:f.type==="number"?normalizeNumeric(e.target.value).replace(/[^0-9.-]/g,""):e.target.value}))}/>}</label>{addingEntityFor===f.name&&<div className="inline-entity-create wide"><div className="inline-entity-heading"><b>افزودن به بانک اشخاص و سازمان‌ها</b><button type="button" className="text-button" onClick={()=>setAddingEntityFor(null)}>بستن</button></div><div className="inline-entity-fields"><label>نوع موجودیت<select value={newEntity.entity_type} onChange={e=>setNewEntity(v=>({...v,entity_type:e.target.value}))}><option value="organization">سازمان / شرکت</option><option value="person">شخص حقیقی</option></select></label><label>نام شخص یا سازمان<input value={newEntity.display_name} onChange={e=>setNewEntity(v=>({...v,display_name:e.target.value}))} required placeholder="نام کارفرما، مشاور، پیمانکار و ..."/></label><label>تلفن ثابت<input value={newEntity.phone} onChange={e=>setNewEntity(v=>({...v,phone:e.target.value}))}/></label><label>تلفن همراه<input value={newEntity.mobile} onChange={e=>setNewEntity(v=>({...v,mobile:e.target.value}))}/></label><label>ایمیل<input type="email" value={newEntity.email} onChange={e=>setNewEntity(v=>({...v,email:e.target.value}))}/></label><label>کد ملی / شناسه ملی<input value={newEntity.national_id} onChange={e=>setNewEntity(v=>({...v,national_id:e.target.value}))}/></label></div><div className="inline-entity-actions"><button type="button" className="primary" disabled={entitySaving||!newEntity.display_name.trim()} onClick={()=>void saveNewEntity()}>{entitySaving?"در حال ثبت...":"ثبت و انتخاب این مورد"} <Plus size={15}/></button></div></div>}{addingLookupFor===f.name&&<div className="inline-entity-create wide"><div className="inline-entity-heading"><b>افزودن {lookupCreateConfig[f.lookup||""]?.label||"مورد جدید"}</b><button type="button" className="text-button" onClick={()=>setAddingLookupFor(null)}>بستن</button></div><div className="inline-entity-fields">{(lookupCreateConfig[f.lookup||""]?.fields||[]).map(field=><label key={field.name}>{field.label}{field.type==="select"?<select value={newLookup.values[field.name]||""} required={field.required} onChange={e=>setNewLookup(v=>({...v,values:{...v.values,[field.name]:e.target.value}}))}><option value="">انتخاب کنید</option>{(lookups[field.lookup||""]||[]).map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select>:<input type="text" inputMode={field.type==="number"?"decimal":undefined} value={field.type==="number"?formatNumericInput(newLookup.values[field.name]||""):(newLookup.values[field.name]||"")} required={field.required} onChange={e=>setNewLookup(v=>({...v,values:{...v.values,[field.name]:field.type==="number"?normalizeNumeric(e.target.value).replace(/[^0-9.-]/g,""):e.target.value}}))}/>}</label>)}</div><div className="inline-entity-actions"><button type="button" className="primary" disabled={lookupSaving||(lookupCreateConfig[f.lookup||""]?.fields||[]).some(x=>x.required&&!String(newLookup.values[x.name]||"").trim())} onClick={()=>void saveNewLookup()}>{lookupSaving?"در حال ثبت...":"ثبت و انتخاب این مورد"} <Plus size={15}/></button></div></div>}</Fragment>)}</fieldset>{toast&&<div role="status" className="form-feedback">{toast}</div>}<div className="modal-footer"><button type="button" className="outline-button" onClick={closeForm}>{viewOnly?"بستن":"انصراف"}</button>{!viewOnly&&<button className="primary" disabled={saving}>{saving?"در حال ذخیره...":"ذخیره اطلاعات"}</button>}</div></form></dialog>}
    {toast&&!modal&&<div className="toast" role="status">{toast}<button aria-label="بستن پیام" onClick={()=>setToast("")}><X size={16}/></button></div>}
  </div></LearningProvider></PreferencesContext.Provider>;
}
