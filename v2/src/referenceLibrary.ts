export const referenceCategories=[
 {id:"price-books",title:"فهارس بها"},
 {id:"indices",title:"شاخص‌های تعدیل"},
 {id:"circulars",title:"بخشنامه‌ها و دستورالعمل‌ها"},
 {id:"supervision",title:"نظارت کارگاهی و عالیه"},
 {id:"standards",title:"ضوابط، استانداردها و نشریات"},
 {id:"other",title:"سایر مراجع"}
] as const;
export type ReferenceCategory=typeof referenceCategories[number]["id"];
// Dedicated reserved marker in existing protected document metadata. No schema migration.
export const referenceMarker=(category:ReferenceCategory)=>"reference:"+category;
export const isReference=(discipline:unknown)=>typeof discipline==="string"&&referenceCategories.some(c=>discipline===referenceMarker(c.id));
export const referenceMime:Record<string,string>={pdf:"application/pdf",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",xls:"application/vnd.ms-excel",doc:"application/msword",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",txt:"text/plain"};
export const referenceExtension=(name:string)=>name.toLowerCase().split(".").pop()||"";
export function referenceFileType(name:string,size:number){const mime=referenceMime[referenceExtension(name)];if(!mime)throw Error("نوع فایل مجاز نیست. PDF، Word، Excel، PowerPoint، عکس یا متن انتخاب کنید.");if(size<=0||size>50*1024*1024)throw Error("فایل باید دارای محتوا و حداکثر ۵۰ مگابایت باشد.");return mime}
export const referencePath=(company:string,id:string,name:string,nonce:string)=>company+"/general/"+id+"/"+nonce+"-"+(name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(-100)||"document");
