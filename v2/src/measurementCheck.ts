import {amount,normal,numberText,unitKey,type Measurement} from "./priceBooks";
export function checkMeasurements(rows:Measurement[]){
 const seen=new Map<string,number>();
 return rows.map((r,i)=>{
  const issues:string[]=[];
  if(!normal(r.description))issues.push("شرح لازم است");
  if(!unitKey(r.unit)&&r.unit.trim()!=="%")issues.push("واحد لازم است");
  if(amount(r.quantity,"1")===null)issues.push("مقدار مثبت وارد کنید");
  const key=JSON.stringify([normal(r.description),unitKey(r.unit),numberText(r.code),Number(numberText(r.quantity))]);
  const first=seen.get(key);
  if(!issues.length&&first===undefined)seen.set(key,i+1);
  return {issues,duplicate:issues.length?undefined:first};
 });
}
