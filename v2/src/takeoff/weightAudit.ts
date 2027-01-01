import type {Item} from "./independent";
export const parts=["پی","ستون","تیر","تیرچه","سقف"];
const round=(v:number)=>Number(v.toFixed(3));

// Audit only. A missing benchmark never means zero and cannot pass.
export function weightAudit(items:Item[],refs:Record<string,string>){
 const diameters=[...new Set(items.map(i=>i.dia))].sort((a,b)=>a-b);
 function entry(id:string,label:string,rows:Item[]){
  const weights=parts.map(p=>round(rows.reduce((n,i)=>i.part===p?n+i.kg:n,0)));
  const kg=round(weights.reduce((a,b)=>a+b,0));
  const raw=(refs[id]||"").trim().replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)%16)).replace("٫",".");
  const reference=/^\d+(\.\d+)?$/.test(raw)&&Number.isFinite(+raw)&&+raw>0?+raw:null;
  const error=reference===null?null:round((kg-reference)*100/reference);
  const verdict=reference===null?(raw?"مرجع نامعتبر":"بدون مرجع"):
   Math.abs(kg-reference)*100<5*reference?"زیر ۵٪":"نیازمند بررسی";
  return {id,label,weights,kg,reference,error,verdict};
 }
 return [
  ...diameters.map(d=>entry("d"+d,"قطر "+d,items.filter(i=>i.dia===d))),
  entry("small","تا ۱۰",items.filter(i=>i.dia<=10)),
  entry("medium","۱۲ تا ۱۸",items.filter(i=>i.dia>=12&&i.dia<=18)),
  entry("large","۲۰ تا ۴۰",items.filter(i=>i.dia>=20&&i.dia<=40)),
  entry("total","وزن کل",items)
 ];
}
