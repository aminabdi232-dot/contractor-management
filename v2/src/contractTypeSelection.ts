// Display taxonomy only: the existing keys remain the canonical persistence,
// learning, and company-template identifiers. No migration of old records.
export const vehicleFamily="تأمین خودرو";
export const vehicleSubtypes=[
 {key:"تأمین خودرو در اختیار",label:"خودرو سواری با راننده (در اختیار)"},
 {key:"اجاره خودرو بدون راننده",label:"خودرو سواری بدون راننده"},
 {key:"تأمین خودرو رفت‌وبرگشت",label:"سرویس رفت‌وبرگشت (با راننده)"},
 {key:"اجاره آمبولانس",label:"آمبولانس"},
 {key:"اجاره جرثقیل",label:"جرثقیل"},
 {key:"اجاره ماشین‌آلات",label:"سایر ماشین‌آلات و تجهیزات کارگاهی"},
] as const;
export const isVehicleType=(key:string)=>vehicleSubtypes.some(x=>x.key===key);
export const contractFamily=(key:string)=>isVehicleType(key)?vehicleFamily:key;
export function contractFamilies(keys:readonly string[],current?:string):string[]{
 const ordered=keys.map(contractFamily);
 if(current)ordered.push(contractFamily(current));
 return [...new Set(ordered)];
}
export const concreteContractType=(family:string,current:string)=>{
 if(family!==vehicleFamily)return family;
 return isVehicleType(current)?current:vehicleSubtypes[0].key;
};
export function contractTypeDisplay(key:string):string{
 const subtype=vehicleSubtypes.find(x=>x.key===key);
 return subtype?vehicleFamily+" — "+subtype.label:key;
}
