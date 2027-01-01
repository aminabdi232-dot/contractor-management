import type {EstimateSource} from "./projectFlow";
import {structuralCandidates} from "./takeoff/pricingRows";
import {MeasureEntry} from "./MeasureEntry";
import {Quantities} from "./takeoff/Quantities";
import {Takeoff,initialDrawing,type Drawing} from "./takeoff/Takeoff";
import {Delivery,initialDelivery} from "./takeoff/Delivery";
import {useEffect,useRef,useState} from "react";
import {ChevronRight,FileSpreadsheet,Plus,Search,Trash2,Upload,Download,Save,FolderOpen} from "lucide-react";
import {numberText,getBooks,getBook,matchesCode,draftCandidate,amount,unitKey,newMeasurement,measurementRows,parseDelimited,readMeasurement,type PriceBook,type PriceRow,type Measurement,type EstimateLine} from "./priceBooks";
import {supabase} from "./supabase";
import {Collapsed,PageBar,PAGE_SIZE,EstimateReview,type EstimateStage} from "./EstimateReview";
import {eligible,isEquipmentRow,equipmentPrice,measurementCandidates,matchOrigin,validNonnegative,isExecutionRow,applyCustomPrice,syncAddonQuantity} from "./estimateBook";
import {inferredDisciplines} from "./measurementRouting";
import {initialReviewState,restoreEstimate,snapshotText,META_COLUMNS,type EstimateSnapshot,type SavedEstimateMeta} from "./estimatePersistence";
import {EstimateTable} from "./EstimateTable";
import {workbook} from "./reportWorkbook";
import {collectPages} from "./workspaceData";
import {estimateContext,recordFeedback,readRankings} from "./suggestionMemory";
import {catalogChoice} from "./suggestionRanking";
import {matchInBackground} from "./estimateMatchClient";
import "./estimate.css";
type Props={openId?:string;onTender?:(source:EstimateSource)=>void;intake?:"manual"|"excel";onRecords:()=>void;onPricing:(active:boolean)=>void;drawingMode?:boolean;companyId:string;companyName:string;canCreate:boolean;canUpdate:boolean;onBack:()=>void};
export function EstimatePanel({openId,onTender,intake,onRecords,onPricing,drawingMode=false,companyId,companyName,canCreate,canUpdate,onBack}:Props){
 const [drawing,setDrawing]=useState<Drawing|undefined>(()=>drawingMode?initialDrawing():undefined);
 const [view,setDrawingView]=useState<"regular"|"plan"|"delivery"|"catalog"|"sheet"|"intake">(intake?"intake":drawingMode?"catalog":"regular");
 const measuring=view==="intake"||view==="catalog"||view==="plan"||view==="sheet";
 useEffect(()=>{onPricing(!measuring);return()=>onPricing(false)},[measuring,onPricing]);
 const wording=(t:string)=>measuring?t.replaceAll("برآورد","متره"):t;
 const [books,setBooks]=useState<PriceBook[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[disciplines,setDisciplines]=useState<string[]>(drawingMode?["11","12","13"]:[]),[pool,setPool]=useState<PriceRow[]>([]),[inputs,setInputs]=useState<Measurement[]>([newMeasurement()]),[lines,setLines]=useState<EstimateLine[]>([]),[paste,setPaste]=useState(""),[title,setTitle]=useState(intake?"متره":drawingMode?"متره نقشه":"برآورد پایه"),[busy,setBusy]=useState(false),[contractId,setContractId]=useState(""),[contracts,setContracts]=useState<{id:string;title:string;contract_no:string;project_id:string|null}[]>([]);
 const [stage,setStage]=useState<EstimateStage>("books");
 const [matchProgress,setMatchProgress]=useState<{done:number;total:number}|null>(null);
 const [review,setReview]=useState(initialReviewState),[reviewKey,setReviewKey]=useState(0),[projects,setProjects]=useState<{id:string;name:string}[]>([]);
 const [saved,setSaved]=useState<SavedEstimateMeta|null>(null),[savedList,setSavedList]=useState<SavedEstimateMeta[]>([]),[libraryOpen,setLibraryOpen]=useState(false),[saveBusy,setSaveBusy]=useState(false),[saveNotice,setSaveNotice]=useState(""),[savedQuery,setSavedQuery]=useState(""),[projectLink,setProjectLink]=useState(""),[contractLink,setContractLink]=useState(""),[baseline,setBaseline]=useState(""),[versions,setVersions]=useState<Record<string,string>>({});
 const [retry,setRetry]=useState(0),[importSource,setImportSource]=useState(""),[inputsOpen,setInputsOpen]=useState(false),[inputPage,setInputPage]=useState(1),[booksOpen,setBooksOpen]=useState(true),[entryMode,setEntryMode]=useState<"manual"|"file">("file");
 useEffect(()=>{let live=true;setLoading(true);setError("");getBooks().then(x=>{if(live){setBooks(x);setDisciplines(s=>s.length?s:x.some(b=>b.code==="11"&&b.status==="available")?["11"]:x.filter(b=>b.status==="available").slice(0,1).map(b=>b.code))}}).catch(e=>live&&setError(String(e.message||e))).finally(()=>live&&setLoading(false));return()=>{live=false}},[retry]);
 const manuallySelected=useRef(false);
 const [importNotice,setImportNotice]=useState("");
 const feedbackPending=useRef(new Set<string>()),feedbackQueue=useRef(Promise.resolve());
 const catalogCache=useRef(new Map<string,Promise<PriceRow[]>>());
 useEffect(()=>{let live=true;void(async()=>{try{const data=await collectPages((start,end)=>supabase.from("contracts").select("id,title,contract_no,project_id",{count:"exact"}).eq("company_id",companyId).order("contract_no").order("id").range(start,end),()=>live);if(live)setContracts(data||[])}catch{if(live)setContracts([])}})();return()=>{live=false}},[companyId]);
 useEffect(()=>{let live=true;void(async()=>{try{const data=await collectPages((start,end)=>supabase.from("projects").select("id,name",{count:"exact"}).eq("company_id",companyId).order("name").order("id").range(start,end),()=>live);if(live)setProjects(data||[])}catch(e){if(live)setSaveNotice("فهرست پروژه‌ها دریافت نشد؛ دسترسی یا اتصال را بررسی کنید.")}})();return()=>{live=false}},[companyId]);
 useEffect(()=>{if(!feedbackPending.current.size)return;const ids=new Set(feedbackPending.current);feedbackPending.current.clear();const selected=lines.filter(l=>ids.has(l.id)&&!l.addonOf);const original=new Map(inputs.map(r=>[r.id,r]));feedbackQueue.current=feedbackQueue.current.then(async()=>{const items=await Promise.all(selected.map(async l=>{const source=original.get(l.id)||l,r=l.selected;return {event:l.id,context:await estimateContext(source),contextLabel:source.description.slice(0,400)+" | واحد: "+source.unit,choiceLabel:r?r.code+" — "+r.description.slice(0,340):undefined,choice:l.accepted&&r&&eligible(l)&&!r.priceSource&&!isEquipmentRow(r)&&/^\d{5,6}$/.test(r.code)?catalogChoice(r):null}}));await recordFeedback(companyId,"quantities",items)}).catch(()=>setError("ثبت حافظه یادگیری ناموفق بود؛ تطبیق و برآورد شما محفوظ است."))},[lines,inputs,companyId]);
 const buildSnapshot=():EstimateSnapshot=>({drawing,version:1,priceYear:1404,disciplines:[...disciplines],catalogVersions:Object.fromEntries(disciplines.map(d=>[d,versions[d]||books.find(b=>b.code===d)?.sha256||""])),inputs,lines,review,importSource,entryMode,stage,manuallySelected:manuallySelected.current});
 const fingerprint=(s:EstimateSnapshot,t:string,p:string,c:string)=>JSON.stringify([t,p,c,{...s,stage:"books"}]);
 const currentFingerprint=fingerprint(buildSnapshot(),title,projectLink,contractLink);
 const dirty=saved?baseline!==currentFingerprint:!!drawing?.sheets.length||!!drawing?.delivery||inputs.some(r=>r.description||r.quantity||r.code||r.unit)||lines.length>0||title!==(intake?"متره":drawingMode?"متره نقشه":"برآورد پایه")||!!projectLink||!!contractLink||JSON.stringify(review)!==JSON.stringify(initialReviewState());
 useEffect(()=>{if(!dirty)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=""};window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn)},[dirty]);
 const allowDiscard=()=>!dirty||window.confirm(wording("تغییرات ذخیره‌نشده برآورد جاری کنار گذاشته شوند؟"));
 function pickProject(id:string){setProjectLink(id);if(contractLink&&contracts.find(c=>c.id===contractLink)?.project_id!==id)setContractLink("")}
 function pickContract(id:string){setContractLink(id);const c=contracts.find(c=>c.id===id);if(c)setProjectLink(c.project_id||"")}
 async function fetchSaved(){setSaveBusy(true);setSaveNotice("");try{const rows=await collectPages((start,end)=>supabase.from("saved_estimates").select(META_COLUMNS,{count:"exact"}).eq("company_id",companyId).order("updated_at",{ascending:false}).order("id").range(start,end));setSavedList(rows as SavedEstimateMeta[])}catch(e){setSaveNotice("دریافت برآوردهای ذخیره‌شده ناموفق بود: "+String((e as Error).message||e))}finally{setSaveBusy(false)}}
 async function saveEstimate(copy=false){if(saveBusy||busy||(!saved||copy?!canCreate:!canUpdate))return;if(!title.trim()){setSaveNotice("عنوان برآورد را وارد کنید.");return}
  const snap=buildSnapshot(),text=snapshotText(snap);if(new Blob([text]).size>12*1024*1024){setSaveNotice("حجم اطلاعات برآورد بیش از حد مجاز ذخیره‌سازی است.");return}
  if(contractLink){const c=contracts.find(x=>x.id===contractLink);if(!c||c.project_id!==(projectLink||null)){setSaveNotice("پروژه و قرارداد انتخابی را دوباره کنترل کنید.");return}}
  setSaveBusy(true);setSaveNotice("");try{const payload={title:title.trim(),project_id:projectLink||null,contract_id:contractLink||null,price_year:1404,snapshot:snap};
   const q=saved&&!copy?supabase.from("saved_estimates").update(payload).eq("company_id",companyId).eq("id",saved.id).eq("revision",saved.revision):supabase.from("saved_estimates").insert({...payload,company_id:companyId});
   const {data,error}=await q.select(META_COLUMNS).maybeSingle();
   if(error)throw error;if(!data)throw Error("برآورد توسط کاربر دیگری تغییر کرده یا مجوز ویرایش ندارید. نسخه جدید را باز کنید یا یک نسخه جدید ذخیره کنید.");
   const meta=data as SavedEstimateMeta;setSaved(meta);setTitle(payload.title);setBaseline(fingerprint(snap,payload.title,projectLink,contractLink));setSaveNotice("برآورد ذخیره شد؛ نسخه "+meta.revision.toLocaleString("fa-IR"));setSavedList(a=>[meta,...a.filter(x=>x.id!==meta.id)]);return meta;
  }catch(e){setSaveNotice("ذخیره ناموفق بود: "+String((e as Error).message||e))}finally{setSaveBusy(false)}
 }
 const opened=useRef("");
 useEffect(()=>{if(openId&&books.length&&opened.current!==openId){opened.current=openId;void openSaved(openId)}},[openId,books]);
 async function sendTender(amount:string){
  if(!onTender||saveBusy||busy)return;
  if(!Number.isSafeInteger(Number(amount))||Number(amount)<0){setSaveNotice("مبلغ خارج از محدوده مجاز مناقصه است.");return}
  if(!title.trim()){setStage("specs");setSaveNotice("عنوان برآورد را وارد کنید.");return}
  const meta=saved&&!dirty?saved:await saveEstimate();
  if(meta)onTender({id:meta.id,revision:meta.revision,title:meta.title,amount,projectId:meta.project_id||"",parentId:meta.contract_id||""});
 }
 async function openSaved(id:string){if(!allowDiscard())return;setSaveBusy(true);setSaveNotice("");try{const {data,error}=await supabase.from("saved_estimates").select(META_COLUMNS+",snapshot").eq("company_id",companyId).eq("id",id).single();if(error||!data)throw error||Error("برآورد در دسترس نیست.");const meta=data as unknown as SavedEstimateMeta&{snapshot:unknown};const snap=restoreEstimate(meta.snapshot);if(intake&&measuring&&snap.drawing)throw Error("این پرونده را از متره نقشه باز کنید.");if(drawingMode&&measuring&&!snap.drawing)throw Error("این پرونده نقشه ندارد. از بخش مالی باز کنید.");
  const changed=snap.disciplines.filter(d=>snap.catalogVersions[d]&&books.find(b=>b.code===d)?.sha256!==snap.catalogVersions[d]);
  const loaded=await Promise.all(snap.disciplines.map(async d=>{try{return await loadCatalog(d)}catch{return []}}));
  if(loaded.some(x=>!x.length))throw Error("بانک یکی از رشته‌های این برآورد بارگذاری نشد؛ اطلاعات جاری تغییر نکرد. دوباره تلاش کنید.");
  const {snapshot:_,...row}=meta;setDrawing(snap.drawing);setDrawingView(intake&&measuring?(snap.lines.length?"sheet":"intake"):drawingMode&&snap.drawing?(snap.lines.length&&!snap.drawing.changed?"sheet":"plan"):"regular");setSaved(row);setTitle(meta.title);setProjectLink(meta.project_id||"");setContractLink(meta.contract_id||"");setDisciplines(snap.disciplines);setVersions(snap.catalogVersions);setInputs(snap.inputs);setLines(snap.lines);setPool(loaded.flat());setReview(snap.review);setReviewKey(k=>k+1);setImportSource(snap.importSource);setEntryMode(snap.entryMode);manuallySelected.current=snap.manuallySelected;setStage((snap.stage==="results"||snap.stage==="output")&&!snap.lines.length?"entry":snap.stage);setInputsOpen(false);setInputPage(1);setImportNotice("");setLibraryOpen(false);setBaseline(fingerprint(snap,meta.title,meta.project_id||"",meta.contract_id||""));setSaveNotice(changed.length?"نسخه ردیف‌های قبلی حفظ شد؛ بانک برخی رشته‌ها تغییر کرده و قبل از تطبیق مجدد باید کنترل شود.":"برآورد ذخیره‌شده با تمام متره، ضرایب و تأییدها بازیابی شد.");
 }catch(e){setSaveNotice("بازکردن ناموفق بود: "+String((e as Error).message||e))}finally{setSaveBusy(false)}}
 function newEstimate(){if(!allowDiscard())return;setDrawing(drawingMode?initialDrawing():undefined);setDrawingView(intake?"intake":drawingMode?"catalog":"regular");setSaved(null);setProjectLink("");setContractLink("");setTitle(intake?"متره":drawingMode?"متره نقشه":"برآورد پایه");setInputs([newMeasurement()]);setLines([]);setPool([]);setReview(initialReviewState());setReviewKey(k=>k+1);setStage("books");setDisciplines(books.some(b=>b.code==="11"&&b.status==="available")?["11"]:books.filter(b=>b.status==="available").slice(0,1).map(b=>b.code));setVersions({});setImportSource("");setEntryMode("file");setPaste("");setImportNotice("");setInputsOpen(false);setInputPage(1);setBaseline("");setLibraryOpen(false);setSaveNotice("");manuallySelected.current=false}
 const effectiveInputPage=Math.min(inputPage,Math.max(1,Math.ceil(inputs.length/PAGE_SIZE)));
 const inputStart=(effectiveInputPage-1)*PAGE_SIZE;

 function downloadMeasurementTemplate(){const bytes=workbook([["شرح","واحد","مقدار","شماره ردیف","بهای واحد"],["","","","",""]]);const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));const a=document.createElement("a");a.href=url;a.download="نمونه فایل متره.xlsx";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
 function resetLines(){setLines([]);setPool([])}
 function changeInput(id:string,key:keyof Measurement,v:string){setInputs(rows=>rows.map(r=>r.id===id?{...r,[key]:v}:r));resetLines()}
 function importRows(rows:Measurement[]){const inferred=inferredDisciplines(rows).filter(c=>books.some(b=>b.code===c&&b.status==="available"));if(inferred.length){const extra=inferred.filter(c=>!disciplines.includes(c));if(extra.length&&!manuallySelected.current){setDisciplines(a=>[...new Set([...a,...inferred])]);setImportNotice("رشته‌های موردنیاز بر اساس شرح متره اضافه شدند: "+books.filter(b=>inferred.includes(b.code)).map(b=>b.name).join("، "));}else if(extra.length){setImportNotice("رشته‌های پیشنهادیِ انتخاب‌نشده: "+books.filter(b=>extra.includes(b.code)).map(b=>b.name).join("، "));setBooksOpen(true)}else setImportNotice("");}else setImportNotice("");setInputs(rows);setInputsOpen(false);setInputPage(1);resetLines();setError("")}
 async function fromFile(file?:File){if(!file)return;setBusy(true);setError("");try{importRows(await readMeasurement(file));setImportSource(file.name)}catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}}
 async function fromContract(){if(!contractId)return;setBusy(true);setError("");try{
  const data=await collectPages((start,end)=>supabase.from("contract_items").select("id,item_no,description,unit,quantity,unit_price",{count:"exact"}).eq("company_id",companyId).eq("contract_id",contractId).order("item_no").order("id").range(start,end));if(!data?.length)throw Error("این قرارداد ردیف متره ثبت‌شده ندارد.");if(data.length>1000)throw Error("بیش از ۱۰۰۰ ردیف؛ ابتدا مقادیر موردنظر را جدا کنید.");importRows(data.map(r=>({id:r.id,code:String(r.item_no||""),description:r.description||"",unit:r.unit||"",quantity:String(r.quantity??""),rate:String(r.unit_price??"")})));pickContract(contractId);setImportSource("متره قرارداد "+(contracts.find(c=>c.id===contractId)?.contract_no||"انتخابی"));
 }catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}}
 async function loadCatalog(code:string){const b=books.find(b=>b.code===code);if(!b||b.status!=="available")throw Error("رشته نامعتبر است.");const key=b.code+":"+b.sha256;let cached=catalogCache.current.get(key);if(!cached){cached=getBook(b).catch(e=>{catalogCache.current.delete(key);throw e});catalogCache.current.set(key,cached)}return cached}
 async function selectedCatalogs(){return (await Promise.all(disciplines.map(loadCatalog))).flat()}
 async function fillCode(id:string,code:string){if(!code.trim()||!disciplines.length)return;try{const all=await selectedCatalogs();const rows=all.filter(r=>matchesCode(code,r.code)&&(r.unit||r.description));if(rows.length!==1)return;setInputs(a=>a.map(x=>x.id===id&&x.code===code?{...x,description:x.description||rows[0].description,unit:x.unit||rows[0].unit}:x))}catch{/* Matching reports catalog errors at submission. */}}
 const transferring=useRef(false);
 async function transferDrawing(rows:Measurement[],source:string,existing?:EstimateLine[]){
  if(!canCreate||busy||saveBusy||transferring.current||!rows.length)return;
  const name=window.prompt("نام برآورد جدید",source.replace(/\.[a-z0-9]+$/i,"").slice(0,150))?.trim();
  if(name===undefined)return;
  if(!name||name.length>150){setError("نام باید بین ۱ تا ۱۵۰ نویسه باشد.");return}
  transferring.current=true;setBusy(true);setError("");setSaveNotice("");
  try{
   const all=await selectedCatalogs();
   const matched=existing??(await matchInBackground({rows,catalog:all,disciplines,votes:rows.map(()=>undefined)},(done,total)=>setMatchProgress({done,total}))).map(l=>structuralCandidates(l,all));
   const snap:EstimateSnapshot={...buildSnapshot(),drawing:drawing?{...drawing,changed:false}:undefined,inputs:rows,lines:matched,importSource:source,entryMode:"manual",stage:"factors",manuallySelected:true,review:initialReviewState()};
   restoreEstimate(snap);
   if(new Blob([snapshotText(snap)]).size>12*1024*1024)throw Error("حجم پرونده از سقف ذخیره‌سازی بیشتر است.");
   const {data,error}=await supabase.from("saved_estimates").insert({title:name,company_id:companyId,project_id:projectLink||null,contract_id:contractLink||null,price_year:1404,snapshot:snap}).select(META_COLUMNS).single();
   if(error||!data)throw error||Error("ثبت برآورد تأیید نشد.");
   const meta=data as SavedEstimateMeta;
   setDrawing(snap.drawing);setTitle(name);setSaved(meta);setSavedList(a=>[meta,...a]);setPool(all);setVersions(snap.catalogVersions);
   setInputs(rows);setLines(matched);setStage("factors");setEntryMode("manual");setReview(snap.review);setReviewKey(k=>k+1);
   setImportSource(source);setInputsOpen(false);manuallySelected.current=true;setLibraryOpen(false);
   setBaseline(fingerprint(snap,name,projectLink,contractLink));setDrawingView("regular");
   setSaveNotice("برآورد «"+name+"» ذخیره شد. ضرایب را تعیین کنید. پیش از خروجی، نوع میلگرد و مشخصات ردیف‌های پیشنهادی را کنترل کنید.");
  }catch(e){setError("انتقال انجام نشد. "+String((e as Error).message||e))}
  finally{transferring.current=false;setBusy(false);setMatchProgress(null)}
 }
 async function match(takeoff?:Measurement[]){setError("");if(!takeoff&&lines.length&&!window.confirm("پیشنهادهای جدید جایگزین تطبیق‌ها و تأییدهای قبلی می‌شوند؛ ادامه می‌دهید؟"))return;if(!disciplines.length){setError("حداقل یک رشته فهرست بها را انتخاب کنید.");return}const list=(takeoff||inputs).filter(r=>r.description.trim()||r.code.trim()||r.quantity.trim()||r.unit.trim());const invalid=list.map((r,i)=>amount(r.quantity,"1")===null?i+1:0).filter(Boolean);if(!list.length||invalid.length){setError(invalid.length?"مقدار نامعتبر در ردیف‌های "+invalid.slice(0,20).map(n=>n.toLocaleString("fa-IR")).join("، ")+"؛ مقدار مثبت وارد کنید.":"هیچ ردیف متره‌ای وارد نشده است.");setInputsOpen(true);if(invalid.length)setInputPage(Math.ceil(invalid[0]/PAGE_SIZE));return}if(list.length>1000){setError("حداکثر ۱۰۰۰ ردیف مجاز است.");return}
 setBusy(true);resetLines();try{const all=await selectedCatalogs();const resolved=list.map(r=>{if(r.description.trim()&&r.unit.trim())return r;const exact=all.filter(x=>matchesCode(r.code,x.code)&&(!r.unit||unitKey(r.unit)===unitKey(x.unit)));return exact.length===1?{...r,description:r.description||exact[0].description,unit:r.unit||exact[0].unit}:r});setInputs(resolved);setPool(all);setVersions(Object.fromEntries(disciplines.map(d=>[d,books.find(b=>b.code===d)?.sha256||""])));setMatchProgress({done:0,total:resolved.length});
 const contexts=await Promise.all(resolved.map(estimateContext)).catch(()=>[] as string[]);
 // Shared memory is optional at match time; a network outage must not block local matching.
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),5000);
 const rankings=await readRankings(companyId,"quantities",contexts,abort.signal).catch(()=>new Map()).finally(()=>clearTimeout(timer));
 const matched=await matchInBackground({rows:resolved,catalog:all,disciplines,votes:resolved.map((_,i)=>rankings.get(contexts[i]))},(done,total)=>setMatchProgress({done,total}));
 setLines(matched);setStage("results");setDrawingView(takeoff?"sheet":"regular")}catch(e){
 if(takeoff){setLines(takeoff.map(r=>({...r,accepted:false,candidates:[]})));setStage("results");setDrawingView("sheet");setError("تطبیق فهرست بها انجام نشد. خروجی متره بدون پیشنهاد آماده است. برای تطبیق دوباره به ویرایش متره برگردید.");return}
 setError(e instanceof Error?e.message:String(e))}finally{setBusy(false);setMatchProgress(null)}}
 function choose(id:string,row:PriceRow,quantity?:string){
  const line=lines.find(l=>l.id===id);if(!line)return;
  if(unitKey(line.unit)!==unitKey(row.unit)&&(!quantity||amount(quantity,"1")===null))return;
  if(!disciplines.includes(row.discipline))setDisciplines(a=>[...new Set([...a,row.discipline])]);
  if(!pool.some(r=>r.discipline===row.discipline)){void loadCatalog(row.discipline).then(data=>setPool(a=>[...a.filter(r=>r.discipline!==row.discipline),...data])).catch(e=>setError(String(e.message||e)))}
  if(line.accepted)feedbackPending.current.add(id);
  const change=quantity!==undefined?{quantity,unit:row.unit}:{};
  if(quantity!==undefined)setInputs(a=>a.map(r=>r.id===id?{...r,...change}:r));
  setLines(ls=>ls.filter(l=>l.addonOf!==id).map(l=>l.id===id?{...l,...change,selected:isEquipmentRow(row)?equipmentPrice(row,l.rate||row.price):row,matchOrigin:"manual",accepted:false}:l))
 }
 function removeLines(ids:string[]){const keys=new Set(ids);setInputs(a=>a.filter(r=>!keys.has(r.id)));setLines(a=>a.filter(r=>!keys.has(r.id)&&(!r.addonOf||!keys.has(r.addonOf))))}
 function removeLine(id:string){const line=lines.find(l=>l.id===id);if(!line||!window.confirm("ردیف «"+line.description+"» از متره و برآورد جاری حذف شود؟"))return;removeLines([id])}
 function toggleDiscipline(code:string,checked:boolean){if(!checked&&lines.some(l=>l.selected?.discipline===code)){setError("این رشته در برآورد جاری ردیف انتخاب‌شده دارد. ابتدا ردیف‌های مرتبط را اصلاح یا حذف کنید.");return}manuallySelected.current=true;setImportNotice("");setDisciplines(a=>checked?[...new Set([...a,code])]:a.filter(c=>c!==code))}

 function approve(ids:string[],value:boolean){for(const id of ids)feedbackPending.current.add(id);const selected=new Set(ids);setLines(ls=>ls.map(l=>selected.has(l.id)&&(!value||eligible(l))?{...l,accepted:value}:l))}
 function setEquipRate(id:string,rate:string,basis?:string,confirm=false){if(confirm&&!validNonnegative(rate))return;feedbackPending.current.add(id);setLines(ls=>ls.map(l=>{if(l.id!==id||!l.selected)return l;const row={...equipmentPrice(l.selected,rate),priceSource:l.selected.priceSource==="starred"?"starred" as const:"manual" as const,priceBasis:basis||l.selected.priceBasis||"ثبت کاربر"};return {...l,rate,selected:row,accepted:confirm&&eligible({...l,selected:row})}}))}
 function addStars(items:{id:string;row:PriceRow}[]){const byId=new Map(items.map(x=>[x.id,x.row]));setInputs(old=>old.map(l=>!l.unit.trim()&&byId.has(l.id)?{...l,unit:byId.get(l.id)!.unit}:l));setLines(ls=>ls.filter(l=>!l.addonOf||!byId.has(l.addonOf)).map(l=>byId.has(l.id)?applyCustomPrice(l.unit.trim()?l:{...l,unit:byId.get(l.id)!.unit},byId.get(l.id)!):l))}
 function appendAddons(items:EstimateLine[]){setLines(ls=>{const seen=new Set(ls.map(l=>l.id));return [...ls,...items.filter(l=>!seen.has(l.id)&&seen.add(l.id))]})}
 function syncAddons(ids:string[],approve=false){const selected=new Set(ids);setLines(ls=>ls.map(l=>selected.has(l.id)?syncAddonQuantity(l,ls.find(b=>b.id===l.addonOf),approve):l))}
  const available=books.filter(b=>b.status==="available");
 const savePanel=<section className="estimate-card estimate-save-card"><div className="estimate-save-heading"><div><b>{saved?wording("مشخصات برآورد ذخیره‌شده"):wording("مشخصات برآورد")}</b><small>{saved?("نسخه "+saved.revision.toLocaleString("fa-IR")):"هنوز ذخیره نشده"}{dirty?" · تغییرات ذخیره‌نشده":""}</small></div><div className="estimate-actions"><button className="outline-button" disabled={saveBusy||busy} onClick={()=>{const next=!libraryOpen;setLibraryOpen(next);if(next)void fetchSaved()}}><FolderOpen size={17}/> {wording("برآوردهای ذخیره‌شده")}</button><button className="outline-button" disabled={saveBusy||busy} onClick={newEstimate}><Plus size={16}/> {wording("برآورد جدید")}</button></div></div>
 <div className="estimate-form estimate-save-fields"><label>{wording("عنوان برآورد")}<input value={title} maxLength={150} onChange={e=>setTitle(e.target.value)}/></label><label>پروژه مرتبط<select aria-label="پروژه مرتبط" value={projectLink} onChange={e=>pickProject(e.target.value)}><option value="">بدون پروژه</option>{projectLink&&!projects.some(p=>p.id===projectLink)&&<option value={projectLink}>پروژه مرتبط ذخیره‌شده</option>}{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>قرارداد مرتبط<select aria-label="قرارداد مرتبط" value={contractLink} onChange={e=>pickContract(e.target.value)}><option value="">بدون قرارداد</option>{contractLink&&!contracts.some(c=>c.id===contractLink)&&<option value={contractLink}>قرارداد مرتبط ذخیره‌شده</option>}{contracts.filter(c=>!projectLink||c.project_id===projectLink).map(c=><option key={c.id} value={c.id}>{c.contract_no} — {c.title}</option>)}</select></label></div>
 <div className="estimate-actions"><button className="primary" disabled={saveBusy||busy||(!saved?!canCreate:!canUpdate)} onClick={()=>void saveEstimate()}><Save size={17}/> {saveBusy?"در حال پردازش…":saved?"ذخیره تغییرات":wording("ذخیره برآورد")}</button>{saved&&canCreate&&<button className="outline-button" disabled={saveBusy||busy} onClick={()=>void saveEstimate(true)}>ذخیره به‌عنوان نسخه جدید</button>}{saved&&!canUpdate&&<small>{wording("مجوز ویرایش این برآورد را ندارید.")}</small>}</div>
 {saveNotice&&<p role="status" className="estimate-note">{wording(saveNotice)}</p>}
 {libraryOpen&&<section className="estimate-saved-list"><label>{wording("جست‌وجوی برآورد")}<input value={savedQuery} onChange={e=>setSavedQuery(e.target.value)} placeholder="عنوان، نام پروژه یا شماره قرارداد"/></label>{saveBusy?<p>در حال بارگذاری…</p>:savedList.length===0?<p className="estimate-note">{wording("برآورد ذخیره‌شده‌ای وجود ندارد.")}</p>:<div className="estimate-saved-items">{savedList.filter(r=>[r.title,projects.find(p=>p.id===r.project_id)?.name,contracts.find(c=>c.id===r.contract_id)?.contract_no,contracts.find(c=>c.id===r.contract_id)?.title].join(" ").includes(savedQuery.trim())).map(r=><article key={r.id} className="estimate-saved-item"><div><b>{r.title}</b><small>{projects.find(p=>p.id===r.project_id)?.name||"بدون پروژه"} · {contracts.find(c=>c.id===r.contract_id)?.contract_no||"بدون قرارداد"}</small><small>نسخه {r.revision.toLocaleString("fa-IR")} · {new Intl.DateTimeFormat("fa-IR-u-ca-persian",{dateStyle:"short",timeStyle:"short",timeZone:"Asia/Tehran"}).format(new Date(r.updated_at))}</small></div><button className="outline-button" disabled={busy||saveBusy} onClick={()=>void openSaved(r.id)}>بازکردن / ویرایش</button></article>)}</div>}</section>}
 </section>
;
 return <div className="estimate-panel" dir="rtl">
 <div className="scope-toolbar"><button className="outline-button" onClick={()=>{if(allowDiscard())onBack()}}><ChevronRight size={16}/> {drawingMode||intake?"بازگشت به متره":"بازگشت به متره و برآورد"}</button><b>{measuring?intake?"متره":"متره از نقشه":"تهیه برآورد از متره"}</b></div>
 {loading?<div className="panel-loading">در حال بارگذاری فهارس بها…</div>:<>
 {error&&<div className="section-error" role="alert">{wording(error)}<button className="outline-button" onClick={()=>{setError("");if(!books.length)setRetry(n=>n+1)}}>بستن / تلاش مجدد</button></div>}
 {measuring&&drawing&&!(view==="plan"&&drawing.sheets.length)&&<div className="estimate-actions">
 {([["catalog","۱. انتخاب فهارس بها"],["plan","۲. نوع ورودی و برداشت"],["sheet","۳. خروجی متره"]] as const).map(([v,label])=><button key={v} disabled={busy||(v==="plan"&&!disciplines.length)||(v==="sheet"&&(!lines.length||drawing.changed))} className={view===v?"primary":"outline-button"} onClick={()=>setDrawingView(v)}>{label}</button>)}
 </div>}
 {measuring?<details><summary>ذخیره و بازیابی متره</summary>{savePanel}</details>:view!=="regular"?savePanel:null}
 {drawing&&!measuring&&<div className="estimate-actions">
 <button className={view==="regular"?"primary":"outline-button"} onClick={()=>setDrawingView("regular")}>فهارس، ضرایب و برآورد</button>
 <button className="outline-button" disabled={busy||!disciplines.length} onClick={()=>setDrawingView("plan")}>برداشت از نقشه</button>
 <button className={view==="delivery"?"primary":"outline-button"} disabled={busy||!lines.length||drawing.changed} onClick={()=>setDrawingView("delivery")}>روش اجرا و زمان‌بندی</button></div>}
 {drawing?.changed&&!measuring&&lines.length>0&&<p role="alert">برداشت تغییر کرده است. پیش از استفاده از برآورد قبلی، برداشت‌ها را دوباره تأیید و تطبیق دهید.</p>}
 {measuring&&matchProgress&&<p role="status">تطبیق ردیف‌ها {matchProgress.done} از {matchProgress.total}</p>}
 {intake&&view!=="intake"&&<button className="outline-button" disabled={busy} onClick={()=>setDrawingView("intake")}>بازگشت به ویرایش متره</button>}
 {intake&&view==="intake"?<>
 <MeasureEntry excel={intake==="excel"} source={importSource} rows={inputs} busy={busy} ready={!!disciplines.length}
 change={rows=>{setInputs(rows);resetLines();setError("")}} records={()=>{if(allowDiscard())onRecords()}}
 upload={file=>{if(!/\.xlsx$/i.test(file.name)){setError("فایل XLSX انتخاب کنید.");return}setEntryMode("file");void fromFile(file)}}
 review={()=>{if(lines.length&&!confirm("تطبیق و تأییدهای قبلی دوباره محاسبه شوند؟"))return;
 setStage("entry");setEntryMode(importSource?"file":"manual");void match(inputs.map(r=>({...r,description:r.description.trim(),unit:r.unit.trim(),quantity:numberText(r.quantity)})))}}/>
 <details className="estimate-card"><summary>فهارس تطبیق • {available.filter(b=>disciplines.includes(b.code)).map(b=>b.name).join("، ")||"یک رشته انتخاب کنید"}</summary>
 <div className="estimate-disciplines">{available.map(b=><label key={b.code}><input type="checkbox" disabled={busy} checked={disciplines.includes(b.code)} onChange={e=>toggleDiscipline(b.code,e.target.checked)}/>{b.name}</label>)}</div></details>
 </>:drawing&&view==="catalog"?<section className="estimate-card"><h2>از کدام فهارس بها برای متره استفاده می‌کنید؟</h2>
 <div className="estimate-disciplines">{available.map(b=><label key={b.code}><input type="checkbox" checked={disciplines.includes(b.code)} onChange={e=>{
 if(lines.length&&!confirm("پیشنهادها با فهارس تازه دوباره محاسبه شوند؟ برداشت‌ها باقی می‌مانند."))return;
 const checked=e.target.checked;resetLines();setDisciplines(prev=>checked?[...prev,b.code]:prev.filter(x=>x!==b.code))
 }}/>{b.name}</label>)}</div>
 <button className="primary" disabled={!disciplines.length} onClick={()=>setDrawingView("plan")}>ادامه به برداشت نقشه</button></section>
 :(intake||drawing)&&view==="sheet"?<Quantities lines={lines} company={companyName} title={title} transfer={canCreate?()=>void transferDrawing(inputs,importSource||title,lines):()=>{setDrawingView("regular");setStage("factors")}} disabled={busy||saveBusy||!!drawing&&!canCreate}/>
 :drawing&&view==="plan"?<Takeoff transfer={canCreate?transferDrawing:undefined} company={companyId} canLearn={canCreate||canUpdate} data={drawing} change={next=>setDrawing({...next,changed:next.marks!==drawing.marks||drawing.changed})} busy={busy||saveBusy}
 allowSend={()=>!(lines.length||inputs.some(r=>r.description||r.quantity))||window.confirm("تطبیق‌های جاری با برداشت‌های نقشه جایگزین شوند؟")} send={rows=>{
 setDrawing({...drawing,changed:false});
 manuallySelected.current=true;setInputs(rows);setImportSource("برداشت از نقشه");setInputsOpen(false);setEntryMode("manual");setStage("entry");setLines([]);void match(rows)
 }}/>:drawing&&view==="delivery"?<Delivery lines={lines} title={title} sources={drawing.sheets.map(s=>s.name).join("، ")} data={drawing.delivery||initialDelivery()} change={delivery=>setDrawing({...drawing,delivery})}/>:<>
 <div className="estimate-sheets"><div className="estimate-stage-tabs" role="tablist" aria-label="مراحل تهیه برآورد">{([["specs","مشخصات"],["books","فهارس بها"],["factors","ضرایب"],["entry","ورود متره"],["results","بررسی ریزمتره و اصلاح"],["output","خروجی"]] as const).map(([key,label])=><button type="button" role="tab" key={key} aria-selected={stage===key} className={stage===key?"active":""} disabled={busy||saveBusy||(key==="results"||key==="output")&&!lines.length} onClick={()=>setStage(key)}>{label}</button>)}</div>
 <div className="estimate-sheet">{stage==="specs"?savePanel:saveNotice&&<small role="status">{saveNotice}</small>}
 {stage==="books"&&<section className="estimate-card"><h2>انتخاب رشته‌های فهرست بها</h2>{drawing&&<><small>فهرست‌های ۱۴۰۴ را برای برداشت انتخاب کنید. برای عملیات خاکی، راه و باند را هم بررسی کنید.</small><div className="estimate-actions">{available.filter(b=>["11","12","13","21"].includes(b.code)).map(b=><button key={b.code} aria-pressed={disciplines.includes(b.code)} className={disciplines.includes(b.code)?"primary":"outline-button"} onClick={()=>toggleDiscipline(b.code,!disciplines.includes(b.code))}>{disciplines.includes(b.code)?"✓ ":""}{b.name}</button>)}</div></>}
 <Collapsed title="انتخاب رشته‌های مبنای برآورد" subtitle={books.filter(b=>disciplines.includes(b.code)).map(b=>b.name).join("، ")||"هیچ رشته‌ای انتخاب نشده"} open={booksOpen} onToggle={()=>setBooksOpen(v=>!v)}><div className="estimate-disciplines">{books.map(b=><label key={b.code} className={b.status==="missing"?"unavailable":""}><input type="checkbox" disabled={b.status==="missing"||busy} checked={disciplines.includes(b.code)} onChange={e=>toggleDiscipline(b.code,e.target.checked)}/>{b.name} {b.status==="missing"&&<small>(دریافت نشده)</small>}</label>)}</div></Collapsed><div className="estimate-actions"><button className="primary" disabled={!disciplines.length} onClick={()=>setStage("factors")}>مرحله بعد: ضرایب</button>{drawing&&<button className="primary" disabled={!disciplines.length} onClick={()=>setDrawingView("plan")}>ادامه به برداشت نقشه</button>}</div></section>}
 <EstimateReview onTender={onTender&&(!dirty&&saved||(!saved?canCreate:canUpdate))?sendTender:undefined} review={review} setReview={setReview} stage={stage} onStage={setStage} loadCatalog={loadCatalog} onRemoveLine={removeLine} onRemoveLines={removeLines} key={companyId+":"+reviewKey} companyId={companyId} disciplines={disciplines} lines={lines} pool={pool} books={books} company={companyName} title={title} onChoose={choose} onApprove={approve} onError={setError} onEquipmentRate={setEquipRate} onStars={addStars} onAddAddons={appendAddons} onSyncAddons={syncAddons} onRemoveAddon={id=>setLines(ls=>ls.filter(l=>l.id!==id))} entry={<section className="estimate-entry"><h2>ورود متره</h2><div role="tablist" className="estimate-entry-tabs"><button type="button" role="tab" className="outline-button" aria-selected={entryMode==="manual"} onClick={()=>{setEntryMode("manual");setInputsOpen(true)}}>ورود دستی ردیف‌ها</button><button type="button" role="tab" className="outline-button" aria-selected={entryMode==="file"} onClick={()=>setEntryMode("file")}>ورود از فایل اکسل</button></div><div className="estimate-sub-sheet">{entryMode==="file"&&<>
 <div className="estimate-import-guide"><div><b>قالب مورد قبول فایل متره</b><p>ستون‌های «شرح»، «واحد» و «مقدار» الزامی‌اند؛ «شماره ردیف» و «بهای واحد» (برای تجهیز) اختیاری‌اند. شماره‌های ترتیبی خود فایل، کد فهرست بها محسوب نمی‌شوند. رشته‌های پیشنهادی بر اساس شرح متره تشخیص داده می‌شوند؛ مشخصات فنی ناقص را قبل از تأیید تکمیل کنید. سامانه نخستین کاربرگ دارای این عنوان‌ها را می‌خواند. تحلیل فایل در دستگاه شما انجام می‌شود و فایل به سرویس هوش مصنوعی بیرونی ارسال نمی‌شود.</p></div><button type="button" className="outline-button" onClick={downloadMeasurementTemplate}><Download size={16}/> دریافت نمونه Excel متره</button></div>
 <div className="estimate-form"><label className="estimate-upload"><FileSpreadsheet size={20}/> فایل متره (XLSX / CSV / TSV)<input type="file" accept=".xlsx,.csv,.tsv,.txt" disabled={busy} onChange={e=>{void fromFile(e.target.files?.[0]);e.currentTarget.value=""}}/></label><label>متره ثبت‌شده قرارداد<select value={contractId} onChange={e=>setContractId(e.target.value)}><option value="">انتخاب قرارداد</option>{contracts.map(c=><option key={c.id} value={c.id}>{c.contract_no} — {c.title}</option>)}</select><button className="outline-button" disabled={busy||!contractId} onClick={()=>void fromContract()}>وارد کردن ردیف‌ها</button></label></div>
 <details><summary>چسباندن متره از اکسل / ورود گروهی</summary><textarea value={paste} onChange={e=>setPaste(e.target.value)} placeholder={"شرح\tواحد\tمقدار\tشماره ردیف\nکندن زمین در زمین‌های خاکی\tمترمکعب\t۱۰\t۰۲۰۱۰۲"} rows={4}/><button className="outline-button" disabled={!paste.trim()||busy} onClick={()=>{try{importRows(measurementRows(parseDelimited(paste)));setImportSource("ورود گروهی")}catch(e){setError(String((e as Error).message))}}}><Upload size={16}/> وارد کردن متره</button></details></>}
 {importNotice&&<p className="estimate-note" role="status">{importNotice}</p>}
 <Collapsed title="متره وارد شده" subtitle={(importSource?importSource+" · ":"")+inputs.length.toLocaleString("fa-IR")+" ردیف"} open={inputsOpen} onToggle={()=>setInputsOpen(v=>!v)}>
 <div className="table-card estimate-inputs"><EstimateTable storageKey={companyId+":input"} labels={["ردیف","شماره ردیف","شرح کار","واحد","مقدار","نرخ تجهیز","حذف"]} widths={[55,130,300,100,105,150,65]} required={[6]}><thead><tr><th>ردیف</th><th>شماره ردیف (اختیاری)</th><th>شرح کار</th><th>واحد</th><th>مقدار</th><th>بهای واحد تجهیز (اختیاری)</th><th>حذف</th></tr></thead><tbody>{inputs.slice(inputStart,inputStart+PAGE_SIZE).map((r,i)=><tr key={r.id}><td>{(inputStart+i+1).toLocaleString("fa-IR")}</td>{(["code","description","unit","quantity","rate"] as const).map(k=><td key={k}><input aria-label={["شماره ردیف","شرح کار","واحد","مقدار","بهای واحد تجهیز"][["code","description","unit","quantity","rate"].indexOf(k)]+" "+(inputStart+i+1)} className={k==="description"?"estimate-desc-input":""} value={r[k]||""} onChange={e=>changeInput(r.id,k,e.target.value)} onBlur={k==="code"&&entryMode==="manual"?()=>void fillCode(r.id,r.code):undefined} disabled={busy}/></td>)}<td><button type="button" className="outline-button" aria-label={"حذف ردیف "+(inputStart+i+1)} disabled={busy} onClick={()=>{setInputs(a=>a.filter(x=>x.id!==r.id));resetLines()}}><Trash2 size={16}/></button></td></tr>)}</tbody></EstimateTable></div><PageBar count={inputs.length} page={effectiveInputPage} onChange={setInputPage}/>
 <button className="outline-button" disabled={busy||inputs.length>=1000} onClick={()=>{setInputs(a=>[...a,newMeasurement()]);setInputPage(Math.ceil((inputs.length+1)/PAGE_SIZE));setInputsOpen(true);resetLines()}}><Plus size={16}/> ردیف جدید</button>
 </Collapsed>
 <div className="estimate-actions"><button className="outline-button" disabled={busy} onClick={()=>setStage("factors")}>مرحله قبل: ضرایب</button><button className="primary" disabled={busy||!available.length} onClick={()=>void match()}><Search size={17}/>{busy?"در حال پردازش…":"پیشنهاد خودکار بهترین ردیف‌ها"}</button></div>{matchProgress&&<div className="estimate-match-progress" role="status"><span>تطبیق محلی: {matchProgress.done.toLocaleString("fa-IR")} از {matchProgress.total.toLocaleString("fa-IR")} ردیف</span><progress aria-label="پیشرفت تطبیق متره" max={matchProgress.total} value={matchProgress.done}/></div>}</div></section>}/>
 </div></div>
 </>}
 </>}
 </div>
}
