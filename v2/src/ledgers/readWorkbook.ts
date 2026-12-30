import { Unzip, UnzipInflate, strFromU8 } from "fflate";
import type { Sheet } from "./types";

function unzipWorkbook(bytes: Uint8Array) {
  if(bytes.length>10*1024*1024)throw new Error("حجم فایل اکسل از ۱۰ مگابایت بیشتر است.");
  const parts=new Map<string,Uint8Array>();
  let total=0;
  const unzip=new Unzip(file=>{
    if(!/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(file.name))return;
    if(parts.has(file.name)||parts.size>=70)throw new Error("ساختار فایل اکسل پشتیبانی نمی‌شود.");
    const chunks:Uint8Array[]=[];let size=0;
    file.ondata=(err,chunk,final)=>{
      if(err)throw err;
      total+=chunk.length;size+=chunk.length;
      if(total>24*1024*1024)throw new Error("مقدار داده موجود در فایل بیش از ظرفیت خواندن فایل است.");
      chunks.push(chunk);
      if(final){
        const body=new Uint8Array(size);
        let offset=0;
        for(const c of chunks){body.set(c,offset);offset+=c.length}
        parts.set(file.name,body);
      }
    };
    file.start();
  });
  unzip.register(UnzipInflate);
  for(let i=0;i<bytes.length;i+=4096)unzip.push(bytes.subarray(i,i+4096),i+4096>=bytes.length);
  return parts;
}
const items=(node:Document|Element,name:string)=>Array.from(node.getElementsByTagNameNS("*",name));
const cellText=(node:Element)=>items(node,"t").map(t=>t.textContent||"").join("");
/** Read OOXML cell values and saved formula results only. Never run spreadsheet content. */
export function readWorkbook(bytes:Uint8Array):Sheet[]{
  let parts:Map<string,Uint8Array>;
  try{parts=unzipWorkbook(bytes)}catch(e){if(e instanceof Error&&/[ء-ی]/.test(e.message))throw e;throw new Error("فایل اکسل قابل خواندن نیست. نسخه ذخیره‌شده با پسوند xlsx را انتخاب کن.")}
  const xml=(name:string)=>{
    const data=parts.get(name);
    if(!data)throw new Error("ساختار فایل ناقص است یا با فرمت xlsx سازگار نیست.");
    const content=strFromU8(data);
    if(/<!DOCTYPE|<!ENTITY/i.test(content))throw new Error("ساختار سند پشتیبانی نمی‌شود.");
    const doc=new DOMParser().parseFromString(content,"application/xml");
    if(items(doc,"parsererror").length)throw new Error("یکی از برگه‌های فایل اکسل معتبر نیست.");
    return doc;
  };
  const names=items(xml("xl/workbook.xml"),"sheet");
  const rels=new Map(items(xml("xl/_rels/workbook.xml.rels"),"Relationship").map(el=>[el.getAttribute("Id"),el.getAttribute("Target")]));
  const strings=parts.has("xl/sharedStrings.xml")?items(xml("xl/sharedStrings.xml"),"si").map(cellText):[];
  let cellCount=0;
  return names.map(el=>{
    const ref=el.getAttribute("r:id")||Array.from(el.attributes).find(a=>a.localName==="id")?.value||"";
    const path=(rels.get(ref)||"").replace(/^\/?(?:xl\/)?/,"xl/");
    const ws=xml(path);
    const rows:Sheet["rows"]={},formulas:Sheet["formulas"]={};
    for(const c of items(ws,"c")){
      if(++cellCount>150000)throw new Error("تعداد سلول‌ها از ظرفیت خواندن دفتر بیشتر است.");
      const address=c.getAttribute("r")||"";
      const m=/^([A-Z]{1,3})(\d{1,7})$/.exec(address);
      if(!m)continue;
      const type=c.getAttribute("t"),f=items(c,"f")[0];
      if(f)formulas[address]=f.textContent||"";
      let v=items(c,"v")[0]?.textContent||"";
      if(type==="s"&&v!=="")v=strings[Number(v)]||"";
      if(type==="inlineStr")v=cellText(c);
      if(v.trim())(rows[Number(m[2])]??={})[m[1]]=v.trim();
    }
    return {name:el.getAttribute("name")||"",rows,formulas};
  });
}
