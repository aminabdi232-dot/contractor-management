import {unitKey,digits,type Measurement,type PriceRow,type Candidate} from "./priceBooks";
import {isExecutionRow,isEquipmentRow} from "./estimateBook";
export const catalogChoice=(r:PriceRow)=>"1404:"+r.discipline+":"+r.code;
export function learnedCandidates(input:Measurement,candidates:Candidate[],catalog:PriceRow[],votes?:Map<string,number>):Candidate[]{
 // An actual supplied official code or exact description outranks learned preferences.
 if(!votes?.size||/^\d{5,6}$/.test(digits(input.code).replace(/[\s-]/g,""))||candidates.some(c=>c.score>=96||c.confidence==="high"))return candidates;
 const rows=catalog.filter(r=>isExecutionRow(r)&&!isEquipmentRow(r)&&unitKey(r.unit)===unitKey(input.unit)&&votes.has(catalogChoice(r)));
 if(!rows.length)return candidates;
 rows.sort((a,b)=>(votes.get(catalogChoice(b))||0)-(votes.get(catalogChoice(a))||0)||a.code.localeCompare(b.code));
 const first=rows[0],n=votes.get(catalogChoice(first))||0;
 const other=candidates.filter(c=>catalogChoice(c.row)!==catalogChoice(first));
 return [{row:first,score:90,confidence:"review" as const,reason:"انتخاب تأییدشده قبلی در حافظه سامانه ("+n.toLocaleString("fa-IR")+" بار)؛ نیازمند کنترل"},...other].slice(0,2);
}
