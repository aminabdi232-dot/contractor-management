import {useEffect,useMemo,useState} from "react";
import {X} from "lucide-react";
import {amount,matchesCode,money,normal,sourceRef,unitKey,type EstimateLine,type PriceBook,type PriceRow} from "./priceBooks";
import {chapterTitle,isEstimateRow,isEquipmentRow} from "./estimateBook";
import {disciplineHint,equipmentInput} from "./measurementRouting";
export const closeCandidates=(line:EstimateLine)=>line.selected?[]:line.candidates.filter(c=>c.score>=35&&!/مشخصات عددی متفاوت|نوع خاص تجهیز/.test(c.reason)).sort((a,b)=>b.score-a.score||a.row.code.localeCompare(b.row.code)).slice(0,2);
export function rowHint(line:EstimateLine,disciplines:string[]){
 const hint=disciplineHint(line),candidate=closeCandidates(line)[0]?.row;
 if(line.selected)return {discipline:line.selected.discipline,chapters:[line.selected.code.slice(0,2)]};
 if(candidate)return {discipline:candidate.discipline,chapters:[...new Set([candidate.code.slice(0,2),...(hint?.discipline===candidate.discipline?hint.chapters:[])])]};
 if(hint)return hint;
 if(equipmentInput(line)&&disciplines.length)return {discipline:disciplines[0],chapters:["99"]};
 return undefined;
}
type Props={line:EstimateLine;books:PriceBook[];disciplines:string[];loadCatalog:(code:string)=>Promise<PriceRow[]>;onSelect:(row:PriceRow,quantity?:string)=>void;onClose:()=>void};
export function EstimateRowEditor({line,books,disciplines,loadCatalog,onSelect,onClose}:Props){
 const hint=rowHint(line,disciplines);
 const [book,setBook]=useState(hint?.discipline||""),[chapter,setChapter]=useState(hint?.chapters[0]||""),[query,setQuery]=useState(""),[rows,setRows]=useState<PriceRow[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[allUnits,setAllUnits]=useState(false),[page,setPage]=useState(1),[pending,setPending]=useState<PriceRow>(),[quantity,setQuantity]=useState(""),[picked,setPicked]=useState(line.selected?.code||""),[suggestion,setSuggestion]=useState("");
 useEffect(()=>{let live=true;setRows([]);setError("");setBusy(!!book);if(book)loadCatalog(book).then(data=>{if(live)setRows(data)}).catch(e=>{if(live)setError(String(e.message||e))}).finally(()=>{if(live)setBusy(false)});return()=>{live=false}},[book]);
 const chapters=useMemo(()=>[...new Set(rows.map(r=>r.code.slice(0,2)))].sort(),[rows]);
 const filtered=useMemo(()=>{const q=normal(query);return rows.filter(r=>(!chapter||r.code.startsWith(chapter))&&(allUnits||unitKey(r.unit)===unitKey(line.unit))&&(!q||matchesCode(query,r.code)||r.code.includes(q)||normal(r.description).includes(q)))},[rows,chapter,allUnits,line.unit,query]);
 const max=Math.max(1,Math.ceil(filtered.length/20)),p=Math.min(page,max);
 const chosenRow=chapter?rows.find(r=>r.code===picked&&r.code.startsWith(chapter)):undefined;
 const label=(code:string)=>books.find(b=>b.code===code)?.name||code;
 function choose(r:PriceRow){if(!isEstimateRow(r))return;if(unitKey(r.unit)!==unitKey(line.unit)){setPending(r);setQuantity("");return}onSelect(r)}
 function item(r:PriceRow,reason?:string,mode:"manual"|"suggestion"|"current"="manual"){
  const key=r.discipline+":"+r.code,checked=mode==="suggestion"?suggestion===key:picked===r.code&&book===r.discipline;
  const contents=<><div className="estimate-candidate-title">{mode!=="current"&&<input type="checkbox" aria-label={(mode==="suggestion"?"انتخاب پیشنهاد ":"انتخاب ردیف ")+r.code} checked={checked} disabled={!isEstimateRow(r)} onChange={e=>{setPending(undefined);if(mode==="suggestion")setSuggestion(e.target.checked?key:"");else setPicked(e.target.checked?r.code:"")}}/>}<b>{r.code} · {label(r.discipline)}</b></div><span>{r.description}</span><small>{r.unit||"فاقد واحد"} · {sourceRef(r)} · {isEquipmentRow(r)?"نرخ تجهیز نیازمند ورود کاربر":r.price===null?"فاقد نرخ پایه":money(r.price)+" ریال"}{reason?" · "+reason:""}{unitKey(r.unit)!==unitKey(line.unit)?" · واحد متفاوت":""}</small></>;
  return mode==="current"?<div className="estimate-option estimate-current-row" key={key}>{contents}</div>:<label className={"estimate-option estimate-candidate-tick"+(checked?" is-ticked":"")} key={key}>{contents}</label>
 }
 const near=closeCandidates(line);
 return <div className="estimate-edit-panel"><div className="estimate-review-title"><b>اصلاح ردیف — {line.description}</b><button type="button" className="outline-button" aria-label="بستن اصلاح" onClick={onClose}><X size={16}/></button></div>
 <p className="estimate-note">مقدار اولیه: {money(line.quantity)} {line.unit}. انتخاب جدید، تأیید قبلی را لغو می‌کند.</p>
 {line.selected&&<section className="estimate-near"><b>ردیف فعلی انتخاب‌شده</b>{item(line.selected,undefined,"current")}</section>}
 {near.length>0&&<section className="estimate-near"><b>نزدیک‌ترین ردیف‌های پیشنهادی</b>{near.map(c=>item(c.row,c.reason,"suggestion"))}<button type="button" className="primary" disabled={!near.some(c=>c.row.discipline+":"+c.row.code===suggestion)} onClick={()=>{const candidate=near.find(c=>c.row.discipline+":"+c.row.code===suggestion);if(candidate)choose(candidate.row)}}>اعمال پیشنهاد انتخاب‌شده</button></section>}
 {hint&&<p className="estimate-note"><b>مسیر پیشنهادی:</b> {label(hint.discipline)} — {hint.chapters.map(c=>chapterTitle(hint.discipline,c)).join(" / ")}</p>}
 <div className="estimate-form"><label>فهرست بها<select aria-label="فهرست بها" value={book} onChange={e=>{setBook(e.target.value);setChapter("");setPicked("");setQuery("");setPage(1);setPending(undefined)}}><option value="">انتخاب رشته فهرست بها</option>{books.filter(b=>b.status==="available").map(b=><option key={b.code} value={b.code}>{b.name}</option>)}</select></label><label>فصل<select aria-label="فصل فهرست بها" value={chapter} disabled={!book||busy} onChange={e=>{setChapter(e.target.value);setPicked("");setPage(1);setPending(undefined)}}><option value="">انتخاب فصل</option>{[...new Set([...(chapter&&!chapters.includes(chapter)?[chapter]:[]),...chapters])].map(c=><option key={c} value={c}>{c} — {chapterTitle(book,c)}</option>)}</select></label><label>ردیف فهرست بها<select aria-label="ردیف فهرست بها" value={picked} disabled={!book||!chapter||busy} onChange={e=>{setPicked(e.target.value);setPending(undefined)}}><option value="">انتخاب ردیف</option>{chosenRow&&!filtered.some(r=>r.code===picked)&&<option value={picked}>{picked} — {chosenRow.description}</option>}{chapter&&filtered.map(r=><option key={r.code} value={r.code} disabled={!isEstimateRow(r)}>{r.code} — {r.description}</option>)}</select></label></div>
 <label>جست‌وجوی شماره ردیف یا شرح<input value={query} disabled={!book||!chapter} onChange={e=>{setQuery(e.target.value);setPage(1)}} placeholder="جست‌وجو در فصل انتخابی"/></label><label className="estimate-inline-label"><input type="checkbox" checked={allUnits} onChange={e=>{setAllUnits(e.target.checked);setPage(1)}}/> نمایش ردیف‌های دارای واحد متفاوت</label>
 {chosenRow&&<div className="estimate-manual-selected"><b>{chosenRow.code} · {chosenRow.description}</b><small>{chosenRow.unit} · {sourceRef(chosenRow)} · {isEquipmentRow(chosenRow)?"نرخ تجهیز نیازمند ورود کاربر":money(chosenRow.price)+" ریال"}</small></div>}
 <div className="estimate-actions"><button type="button" className="primary" disabled={!chosenRow||!isEstimateRow(chosenRow)} onClick={()=>{if(chosenRow)choose(chosenRow)}}>اعمال ردیف انتخابی</button></div>
 {pending&&<div className="estimate-unit-correction"><b>اصلاح واحد و مقدار برای ردیف {pending.code}</b><p>واحد متره با واحد ردیف فهرست بها فرق دارد. مقدار معادل را خودتان بر اساس محاسبه متره وارد کنید؛ تبدیل خودکار انجام نمی‌شود.</p><label>مقدار صحیح ({pending.unit})<input inputMode="decimal" value={quantity} onChange={e=>setQuantity(e.target.value)}/></label><div className="estimate-actions"><button type="button" className="primary" disabled={amount(quantity,"1")===null} onClick={()=>{if(window.confirm("واحد و مقدار متره جاری اصلاح شود؟"))onSelect(pending,quantity)}}>تأیید مقدار و انتخاب ردیف</button><button type="button" className="outline-button" onClick={()=>setPending(undefined)}>انصراف</button></div></div>}
 {busy?<p role="status">در حال بارگذاری فهرست بها…</p>:error?<p role="alert">{error}</p>:book&&chapter?<><div className="estimate-options-scroll">{filtered.slice((p-1)*20,p*20).map(r=>item(r))}{!filtered.length&&<p className="estimate-note">ردیفی با این فیلترها نیست. فصل، عبارت جست‌وجو یا فیلتر واحد را تغییر دهید.</p>}</div><div className="estimate-page-bar"><span>{filtered.length.toLocaleString("fa-IR")} ردیف · صفحه {p.toLocaleString("fa-IR")} از {max.toLocaleString("fa-IR")}</span><div><button type="button" className="outline-button" disabled={p===1} onClick={()=>setPage(p-1)}>قبلی</button><button type="button" className="outline-button" disabled={p===max} onClick={()=>setPage(p+1)}>بعدی</button></div></div></>:<p className="estimate-note">ابتدا فهرست بها، سپس فصل و در پایان ردیف را انتخاب کنید.</p>}
 </div>
}
