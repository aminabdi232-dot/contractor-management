import {regions,type Sheet} from "./geometry";
export async function loadSheet(file:File,page:number,onProgress?:(message:string)=>void,signal?:AbortSignal):Promise<Sheet>{
 if(file.size>64*1024*1024)throw Error("حجم هر فایل حداکثر ۶۴ مگابایت است.");
 if(signal?.aborted)throw Error("پردازش لغو شد.");
 const name=file.name;
 if(/\.rvt$/i.test(name))throw Error("برای مدل Revit خروجی IFC با Base Quantities یا پلان DWG بگیرید. خواندن مستقیم RVT در این نسخه فراهم نیست.");
 if(/\.(dwg|dxf|ifc)$/i.test(name)){
  const bytes=await file.arrayBuffer();
  if(signal?.aborted)throw Error("پردازش لغو شد.");
  const worker=new Worker(new URL("./cad.worker.ts",import.meta.url),{type:"module"});
  return new Promise<Sheet>((resolve,reject)=>{
   const stop=()=>{clearTimeout(timer);signal?.removeEventListener("abort",cancel);worker.terminate()};
   const cancel=()=>{stop();reject(Error("پردازش لغو شد."))};
   // Compressed DWG size is not a reliable measure of its decoded size.
   // Keep a bounded longer window for DWG while allowing cancellation.
   const timer=setTimeout(()=>{stop();reject(Error("پردازش در زمان مجاز پایان نیافت. روی دستگاه دارای حافظه بیشتر دوباره امتحان کنید."))},/\.dwg$/i.test(name)?240000:60000);
   signal?.addEventListener("abort",cancel,{once:true});
   if(signal?.aborted){cancel();return}
   worker.onerror=()=>{stop();reject(Error("خطای خواندن نقشه یا کمبود حافظه دستگاه. فایل DWG را بررسی کنید."))};
   worker.onmessage=e=>{if(typeof e.data.progress==="string"){onProgress?.(e.data.progress);return}stop();if(e.data.error)reject(Error(e.data.error));else resolve(e.data)};
   worker.postMessage({bytes,name},[bytes]);
  });
 }
 const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d",{willReadFrequently:true})!;
 let label=name,notice="";
 if(/\.pdf$/i.test(name)){
  const pdf=await import("pdfjs-dist");pdf.GlobalWorkerOptions.workerSrc=(await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  const task=pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,useWasm:false});
  try{const doc=await task.promise;if(page<1||page>doc.numPages||!Number.isInteger(page))throw Error("شماره صفحه باید بین ۱ و "+doc.numPages+" باشد.");
   const p=await doc.getPage(page),raw=p.getViewport({scale:1}),viewport=p.getViewport({scale:2200/Math.max(raw.width,raw.height)});
   canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
   await p.render({canvas,viewport,background:"white"}).promise;
   label+=" • "+page+"/"+doc.numPages;notice="برای صفحه دیگر فایل را با شماره صفحه جدید اضافه کنید. ";
  }finally{await task.destroy()}
 }else if(/\.(png|jpe?g|webp)$/i.test(name)){
  const img=await createImageBitmap(file),ratio=Math.min(1,2200/Math.max(img.width,img.height));
  canvas.width=img.width*ratio;canvas.height=img.height*ratio;ctx.fillStyle="white";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);img.close();
 }else throw Error("نوع فایل پشتیبانی نمی‌شود.");
 const {width,height}=canvas,shapes=regions(ctx.getImageData(0,0,width,height).data,width,height);
 return {id:crypto.randomUUID(),name:label,width,height,scale:0,shapes,image:canvas.toDataURL("image/jpeg",.88),trade:"معماری",notice:notice+"تشخیص تصویری نواحی بسته تقریباً مستطیلی است. کادرها و جدول نقشه را حذف کنید. برای هر شیت مقیاس را جداگانه کنترل کنید."};
}
