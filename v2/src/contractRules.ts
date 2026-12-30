export const digits=(s:string)=>String(s??"").replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
export const rawAmount=(s:string)=>digits(s).replace(/[٬,،\s]/g,"");
export const amountOk=(n:string)=>/^\d*$/.test(n)&&Number.isSafeInteger(Number(n));
export function contractYear(parentNumber?:string|null, now=new Date()){
 const part=digits(parentNumber||"").split("-")[1]?.trim();
 return /^1?\d{3}$/.test(part)?part.slice(-3):new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn",{year:"numeric",timeZone:"Asia/Tehran"}).format(now).replace(/\D/g,"").slice(-3);
}
export function parentMismatch(projectId:string,parent?:{project_id:string|null}){
 return Boolean(parent?.project_id&&projectId&&parent.project_id!==projectId);
}
