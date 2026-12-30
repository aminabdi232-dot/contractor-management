import {useEffect,useRef,useState,useMemo,Component,type ReactNode} from "react";
import {ArrowUpLeft, BookOpen, Calculator, ChevronLeft, FileCheck2, FolderKanban, Search, X, WifiOff, RotateCw, type LucideIcon} from "lucide-react";
import {supabase} from "./supabase";
import {persianCount, searchText} from "./workspaceData";

type Link={id:string;title:string;icon:LucideIcon;desc:string;ledger?:boolean};
const shortcuts:Link[]=[
  {id:"projects",title:"پروژه‌ها",desc:"پرونده‌های پروژه",icon:FolderKanban},
  {id:"contracts",title:"دفتر قراردادها",desc:"ردیف‌های دفتر شماره قراردادها",icon:BookOpen,ledger:true},
  {id:"billing",title:"دفتر صورت‌وضعیت",desc:"صورت‌وضعیت‌های کارکرد",icon:FileCheck2,ledger:true},
  {id:"adjustment",title:"دفتر تعدیل",desc:"صورت‌وضعیت‌های تعدیل",icon:Calculator,ledger:true}
];
type Go=(id:string,ledger?:boolean)=>void;
type Links={allowed:Link[];go:Go};
export function Overview({companyId,allowed,go}:Links&{companyId:string}){
  const [values,set]=useState<Record<string,number|null>>({});
  const [revision,retry]=useState(0);
  const items=shortcuts.filter(a=>allowed.some(b=>a.id===b.id));
  const mask=items.map(x=>x.id).join(",");
  useEffect(()=>{
    let current=true;
    set({});
    // Counts use the current user's read policies. No records are downloaded.
    for(const entry of items){
      void (async()=>{
        let value=null;
        try{
          const q=entry.ledger
            ?supabase.from("company_indicators").select("entry_key",{head:true,count:"exact"}).eq("ledger",entry.id)
            :supabase.from("projects").select("id",{head:true,count:"exact"});
          const {count,error}=await q.eq("company_id",companyId);
          if(!error&&typeof count==="number")value=count;
        }catch{/* Leave count unknown; never report an outage as zero. */}
        if(current)set(v=>({...v,[entry.id]:value}));
      })();
    }
    return ()=>{current=false};
  },[companyId,mask,revision]);
  if(!items.length)return null;
  return <section className="totals" aria-label="خلاصه پروژه‌ها و دفاتر">
    {items.map(({id,title,icon:Icon,ledger,desc})=>
      <button key={id} className={"summary-link tone-"+id} onClick={()=>go(id,ledger)} title={desc}>
        <span className="summary-icon"><Icon size={22} strokeWidth={1.8}/></span>
        <span className="summary-title">{title}</span>
        <strong>{values[id]===undefined?"…":values[id]===null?"—":persianCount(values[id]!)}</strong>
        <ArrowUpLeft className="summary-arrow" size={16}/>
      </button>)}
    {items.some(x=>values[x.id]===null)&&<button className="totals-retry" onClick={()=>retry(i=>i+1)}><RotateCw size={14}/>دریافت دوبارهٔ آمار</button>}
  </section>;
}

export function QuickFind({allowed,go}:Links){
  const dialog=useRef<HTMLDialogElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const [value,setValue]=useState("");
  const [index,focus]=useState(0);
  const options=useMemo(()=>{
    const list=[...shortcuts.filter(x=>x.ledger&&allowed.some(a=>a.id===x.id)),...allowed];
    const query=searchText(value);
    return list.filter(x=>searchText(x.title+" "+x.desc+(x.ledger?" اکسل":"")).includes(query))
      .sort((a,b)=>Number(searchText(b.title).startsWith(query))-Number(searchText(a.title).startsWith(query)));
  },[value,allowed]);
  const open=()=>{setValue("");focus(0);dialog.current?.showModal();input.current?.focus()};
  const choose=(x:Link)=>{dialog.current?.close();go(x.id,x.ledger)};
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if((e.metaKey||e.ctrlKey)&&e.code==="KeyK"){
        if(document.querySelector(".drawer-open,.modal-backdrop,dialog[open],[aria-modal=true]"))return;
        e.preventDefault();open();
      }
    }
    document.addEventListener("keydown",key);
    return ()=>document.removeEventListener("keydown",key);
  },[]);
  useEffect(()=>{if(dialog.current?.open)document.getElementById("dest-"+index)?.scrollIntoView({block:"nearest"})},[index,value]);
  return <>
    <button className="find-open" onClick={open} aria-label="جست‌وجوی بخش‌ها" aria-keyshortcuts="Control+k Meta+k"><Search size={18}/><span>جست‌وجوی بخش‌ها و دفاتر</span><kbd dir="ltr">Ctrl K</kbd></button>
    <dialog ref={dialog} className="quick-dialog" aria-label="جست‌وجوی بخش‌ها و دفاتر" onClick={e=>{if(e.target===dialog.current)dialog.current?.close()}}>
      <div className="quick-query"><Search size={20}/><input autoComplete="off" ref={input} value={value}
        aria-label="نام بخش" placeholder="نام بخش را بنویسید" role="combobox" aria-controls="destinations"
        aria-expanded="true" aria-activedescendant={options[index]?"dest-"+index:undefined}
        onChange={e=>{focus(0);setValue(e.target.value)}} onKeyDown={e=>{
          if(e.nativeEvent.isComposing||!options.length)return;
          if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();focus((index+(e.key==="ArrowDown"?1:-1)+options.length)%options.length)}
          if(e.key==="Enter"&&options[index]){e.preventDefault();choose(options[index])}
        }}/>
        <button aria-label="بستن" onClick={()=>dialog.current?.close()}><X size={20}/></button>
      </div>
      <div className="destinations" id="destinations" role="listbox" aria-label="نتیجهٔ جست‌وجو">
        {options.map((x,i)=><button role="option" key={x.id+(x.ledger?"-ledger":"")} id={"dest-"+i} tabIndex={-1}
          aria-selected={index===i} onClick={()=>choose(x)}><x.icon size={18}/>{x.title}<ChevronLeft size={16}/></button>)}
        {!options.length&&<p>بخشی با این نام پیدا نشد.</p>}
      </div>
    </dialog>
  </>
}

export function Connection(){
  const [offline,set]=useState(!navigator.onLine);
  useEffect(()=>{
    const refresh=()=>set(!navigator.onLine);
    window.addEventListener("online",refresh);window.addEventListener("offline",refresh);
    return ()=>{window.removeEventListener("online",refresh);window.removeEventListener("offline",refresh)};
  },[]);
  return offline?<div className="offline-bar" role="status"><WifiOff size={17}/>اینترنت قطع است. تا برقراری اتصال، فرم را باز نگه دارید.</div>:null;
}
export class SectionBoundary extends Component<{children:ReactNode},{failed:boolean}>{
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed?<div className="section-error" role="alert">
    <strong>بارگذاری این بخش کامل نشد.</strong>
    <p>اتصال را بررسی کنید. اگر در بخش دیگری تغییر ذخیره‌نشده دارید، پیش از نوسازی صفحه آن را ذخیره کنید.</p>
    <button type="button" className="outline-button" onClick={()=>location.reload()}>نوسازی صفحه</button>
  </div>:this.props.children}
}
