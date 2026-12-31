import {createContext,useContext,useEffect,useMemo,useState,type ReactNode} from "react";
import {fingerprint,readRankings,recordFeedback,type Feedback,type LearningModule} from "./suggestionMemory";
export const learningModules:Record<LearningModule,string>={
 projects:"پروژه‌ها",entities:"اشخاص و سازمان‌ها",tenders:"مناقصات",contracts:"قراردادها",amendments:"الحاقیه‌ها",employees:"پرسنل",references:"مراجع",documents:"اسناد",technical:"مدیریت فنی",quantities:"متره و برآورد",planning:"کنترل پروژه",billing:"صورت‌وضعیت",bill_items:"ریزآیتم صورت‌وضعیت",adjustment:"تعدیل",correspondence:"مکاتبات",claims:"ادعاها",subcontractors:"پیمانکاران جزء",quality:"کنترل کیفیت",handover:"تحویل پروژه",finance:"مالی",team:"کاربران شرکت",project_access:"دسترسی پروژه‌ها",reports:"گزارش‌ها",settings:"تنظیمات"
};
type Choice={value:string;label:string};
type Environment={company:string;account:string;module:LearningModule;scope:string;notify?:(s:string)=>void};
export const LearningEnvironment=createContext<Environment|null>(null);
export function LearningProvider({company,account,module,scope,notify,children}:Environment&{children:ReactNode}){
 return <LearningEnvironment.Provider value={{company,account,module,scope,notify}}>{children}</LearningEnvironment.Provider>;
}
export const viewChoices=[{value:"table",label:"نمایش جدولی"},{value:"cards",label:"نمایش کارتی"}];
export const formatChoices=[{value:"xlsx",label:"Excel رسمی (.xlsx)"},{value:"raw",label:"Excel داده‌ها (.xlsx)"},{value:"pdf",label:"PDF (چاپ و ذخیره)"}];
const keyOf=(v:string,pref:boolean)=>(pref?"pref:":"option:")+v;
export const isLearningValue=(v:string)=>/^[a-zA-Z0-9:_-]{1,90}$/.test(v);
export const contextFor=(module:LearningModule,scope:string,field:string,pref:boolean)=>fingerprint([pref?"preference":"form-option",module,scope,field]);
export async function optionFeedback(module:LearningModule,scope:string,field:string,fieldLabel:string,event:string,choices:Choice[],value:string|null,pref=false):Promise<Feedback>{
 const available=choices.filter(c=>isLearningValue(c.value)).slice(0,100);
 const choice=available.find(o=>o.value===value),context=await contextFor(module,scope,field,pref);
 return {event:(pref?"pref:":"option:")+event+":"+context.slice(0,20),context,choice:choice?keyOf(choice.value,pref):null,contextLabel:fieldLabel+" — "+learningModules[module]+(scope?" / "+scope:""),choiceLabel:choice?.label,options:available.map(o=>({key:keyOf(o.value,pref),label:o.label}))};
}
export function sortChoices(choices:Choice[],votes:Map<string,number>|undefined,pref:boolean){return choices.slice().sort((a,b)=>(votes?.get(keyOf(b.value,pref))||0)-(votes?.get(keyOf(a.value,pref))||0))}
export function useLearningOptions(field:string,label:string,options:Choice[],pref=false,override?:Environment|null){
 const context=useContext(LearningEnvironment),env=override===undefined?context:override;
 const signature=JSON.stringify(options),[state,setState]=useState<{key:string;votes:Map<string,number>}|null>(null);
 const k=env?JSON.stringify([env.company,env.module,env.scope,field,pref]):"";
 useEffect(()=>{let live=true;if(!env||!options.length)return;void (async()=>{try{const ctx=await contextFor(env.module,env.scope,field,pref),result=await readRankings(env.company,env.module,[ctx]);if(live)setState({key:k,votes:result.get(ctx)||new Map()})}catch{/* A suggestion outage never blocks the form. */}})();return()=>{live=false}},[k,signature]);
 const votes=state?.key===k?state.votes:undefined;
 const ranked=useMemo(()=>sortChoices(options,votes,pref),[signature,votes,pref]);
 const first=ranked.find(o=>(votes?.get(keyOf(o.value,pref))||0)>0);
 async function remember(value:string,event?:string){
  if(!env||!options.some(o=>o.value===value)||!isLearningValue(value))return;
  try{const item=await optionFeedback(env.module,env.scope,field,label,event||env.account,options,value,pref);await recordFeedback(env.company,env.module,[item]);const result=await readRankings(env.company,env.module,[item.context]);setState({key:k,votes:result.get(item.context)||new Map()})}catch{env.notify?.("انتخاب ذخیره شد، اما ثبت حافظه یادگیری ناموفق بود.")}
 }
 return {ranked,first,remember};
}
export function LearningHint({first,apply}:{first?:Choice;apply?:(value:string)=>void}){
 return first?<small className="learning-hint">{apply?<button type="button" className="text-button" onClick={()=>apply(first.value)}>اعمال پیشنهاد: {first.label}</button>:<>پیشنهاد سامانه: {first.label}</>}</small>:null;
}
// Only classification fields, never legal outcomes, indexes, money, status,
// user permissions, authentication, identities or record-specific lookups.
export const learnableFormFields=new Set(["project_type","entity_type","contract_kind","document_type","review_type","bill_type","direction","event_type","entry_type","currency"]);

export function LearnedNativeOptions({name,label,options}:{name:string;label:string;options:Choice[]}){
 const learned=useLearningOptions(name,label,learnableFormFields.has(name)?options:[]);
 return <>{(learnableFormFields.has(name)?learned.ranked:options).map(o=><option key={o.value} value={o.value}>{o.label}{learned.first?.value===o.value?" — پیشنهاد اول سامانه":""}</option>)}</>;
}

// A small controlled vocabulary for fields that were previously free text.
// The entered value remains editable; only a recognized standard category is
// learned across companies, never arbitrary names, project details or amounts.
const standard=(labels:string[])=>labels.map((label,i)=>({value:"category-"+i,label}));
const units=standard(["متر","مترمربع","مترمکعب","کیلوگرم","تن","عدد","دستگاه","مقطوع","ساعت","روز"]);
const disciplines=standard(["ابنیه","سازه","معماری","تأسیسات مکانیکی","تأسیسات برقی","راه و باند","ژئوتکنیک","نقشه‌برداری","کنترل کیفیت","ایمنی"]);
const controlledFields:Partial<Record<LearningModule,Record<string,Choice[]>>>={
 quantities:{unit:units},bill_items:{unit:units},documents:{discipline:disciplines},
 employees:{department:standard(["فنی و مهندسی","اجرایی","مالی و حسابداری","اداری و منابع انسانی","تدارکات و خرید","کنترل پروژه","کنترل کیفیت","ایمنی"]),job_title:standard(["مدیر پروژه","سرپرست کارگاه","کارشناس دفتر فنی","کارشناس کنترل پروژه","کارشناس کنترل کیفیت","کارشناس تدارکات","حسابدار","کارشناس ایمنی"])},
 quality:{inspection_type:standard(["بازرسی مصالح","بازرسی قبل از اجرا","کنترل حین اجرا","کنترل ابعادی","آزمایش بتن","آزمایش جوش","آزمایش تأسیسات","بازرسی نهایی"])},
 claims:{cause:standard(["تغییر در محدوده کار","تأخیر تحویل جبهه کار","تأخیر ابلاغ نقشه","تأخیر در پرداخت","شرایط پیش‌بینی‌نشده","تغییر برنامه اجرا","تداخل فعالیت‌ها"])},
 planning:{title:standard(["تجهیز کارگاه","عملیات خاکی","اجرای فونداسیون","اجرای اسکلت","سفت‌کاری","تأسیسات مکانیکی","تأسیسات برقی","نازک‌کاری","تست و راه‌اندازی","تحویل پروژه"])}
};
export function textLearningChoices(module:string,field:string):Choice[]{return controlledFields[module as LearningModule]?.[field]||[]}
export function LearnedTextInput({name,label,choices,value,onChange,required}:{name:string;label:string;choices:Choice[];value:string;onChange:(v:string)=>void;required?:boolean}){
 const learning=useLearningOptions(name,label,choices),id="learned-text-"+name;
 return <><input type="text" value={value} list={id} onChange={e=>onChange(e.target.value)} required={required}/><datalist id={id}>{learning.ranked.map(o=><option key={o.value} value={o.label}/>)}</datalist><LearningHint first={learning.first} apply={v=>{const option=choices.find(o=>o.value===v);if(option)onChange(option.label)}}/></>;
}
