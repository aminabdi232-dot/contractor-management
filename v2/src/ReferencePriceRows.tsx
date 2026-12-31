import {useEffect,useMemo,useState} from "react";
import {ChevronRight} from "lucide-react";
import {getBook,money,sourceRef,directRate,matchesCode,normal,type PriceBook,type PriceRow} from "./priceBooks";
import {ReportList,type ReportColumn} from "./ReportControls";
const col=(key:string,label:string,value:(r:any)=>string):ReportColumn=>({key,label,value,raw:r=>r[key]});
const columns=[col("code","شماره ردیف",r=>r.code),col("description","شرح ردیف",r=>r.description),col("unit","واحد",r=>r.unit||"در منبع درج نشده"),col("price","بهای واحد / درصد",r=>money(r.price)+(r.price!==null&&!directRate(r)?" ٪":"")),col("reference","مرجع ردیف",r=>sourceRef(r))];
export function ReferencePriceRows({book,companyId,companyName,onBack}:{book:PriceBook;companyId:string;companyName:string;onBack:()=>void}){
 const [data,setData]=useState<PriceRow[]>([]),[query,setQuery]=useState(""),[loading,setLoading]=useState(true),[error,setError]=useState("");
 useEffect(()=>{let live=true;setLoading(true);setError("");setData([]);getBook(book).then(x=>{if(live)setData(x)}).catch(e=>{if(live)setError(String(e.message||e))}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[book]);
 const all=useMemo(()=>data.map(r=>({...r,id:r.code})),[data]);
 const filtered=useMemo(()=>{const q=normal(query);return !q?all:all.filter(r=>matchesCode(query,r.code)||r.code.includes(q)||normal(r.description+" "+r.unit).includes(q))},[all,query]);
 return <section className="reference-row-browser"><div className="scope-toolbar"><button className="outline-button" onClick={onBack}><ChevronRight size={16}/> بازگشت به فهارس بها</button><b>ردیف‌های فهرست بها ۱۴۰۴ — {book.name}</b></div><label>جست‌وجوی ردیف / شرح<input placeholder="مثلاً ۰۲۰۱۰۱ یا لجن برداری" value={query} onChange={e=>setQuery(e.target.value)} disabled={loading}/></label>{error?<p className="reference-warning">{error}</p>:loading?<p>در حال بارگذاری ردیف‌ها…</p>:<ReportList reportKey={companyId+":price:"+book.code} title={"فهرست بها ۱۴۰۴ — "+book.name} companyName={companyName} columns={columns} defaults={columns.map(c=>c.key)} all={all} filtered={filtered} externalSearch/>}</section>
}
