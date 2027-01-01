import { printReport } from "./platform/documents";
import bNazaninFontUrl from "./assets/BNazanin.ttf?url";

export const escapePdfHtml=(value:any)=>String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");

let fontDataUrlPromise: Promise<string> | null = null;

export async function getBNazaninFontDataUrl(): Promise<string> {
  if (!fontDataUrlPromise) {
    fontDataUrlPromise = (async () => {
      const response = await fetch(bNazaninFontUrl);
      if (!response.ok) throw new Error("دریافت فونت B Nazanin ناموفق بود.");
      const bytes = new Uint8Array(await response.arrayBuffer());
      let binary = "";
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
      return "data:font/ttf;base64," + btoa(binary);
    })();
  }
  try {
    return await fontDataUrlPromise;
  } catch (error) {
    fontDataUrlPromise = null;
    throw error;
  }
}

export async function openPdfPrintWindow(title: string, contentHtml: string): Promise<boolean> {
  return printReport(async () => {
    const fontDataUrl = await getBNazaninFontDataUrl();
    return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:; base-uri 'none'; form-action 'none'">
<title>${escapePdfHtml(title)}</title>
<style>
@font-face{font-family:"B Nazanin";src:url("${fontDataUrl}") format("truetype");font-style:normal;font-weight:normal;font-display:block}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{font-family:"B Nazanin",serif;font-size:17pt;line-height:2;color:#172d39;direction:rtl}
.page{position:relative;min-height:270mm;padding:18mm 20mm;page-break-after:always;break-after:page}
.page:last-child{page-break-after:auto;break-after:auto}
h1{font-family:"B Nazanin",serif;text-align:center;font-size:22pt;font-weight:normal;margin:0 0 14mm;padding:0 0 7mm;border-bottom:2px solid #315e58;color:#173f3a}
.body{font-family:"B Nazanin",serif;white-space:normal;text-align:justify;line-height:2.1}
footer{position:absolute;bottom:10mm;right:20mm;left:20mm;border-top:1px solid #cbd9d3;padding-top:3mm;text-align:center;font-size:11pt;color:#536c68}
table{width:100%;border-collapse:collapse}
td,th{border:1px solid #d5e1dc;padding:6px 9px}
@page{size:A4;margin:0}
/* Contracts span physical pages. Other reports keep their own per-document footers. */
@page contractDoc {
  size:A4;
  margin:18mm 20mm;
  @bottom-center {
    content:"صفحه " counter(page) " از " counter(pages);
    direction:rtl;
    font:11pt "B Nazanin",serif;
    color:#536c68;
  }
}
@media print{
  body{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .page:has(> .contract-document){page:contractDoc;min-height:0;padding:0;break-after:auto}
  .page .contract-document .doc-title,
  .page .contract-document .article h2,
  .page .contract-document .appendix h2{font-size:14pt;font-weight:bold;break-after:avoid}
  .page .contract-document .article-body p,
  .page .contract-document .appendix p{font-size:14pt}
  .page .contract-document .appendix:last-child{break-after:auto}
}
</style>
</head>
<body>
${contentHtml}
</body>
</html>`;
  });
}

// Repeat an identifying column and row number when a report needs several bands.
export function printTables(labels:string[],rows:string[][]){
 const esc=escapePdfHtml;
 const bands:number[][]=[];
 const id=Math.max(0,labels.findIndex(x=>/کد|شماره|نام|عنوان/.test(x)));
 const cols=labels.map((_,i)=>i);
 if(cols.length<=8)bands.push(cols);
 else{
  const rest=cols.filter(i=>i!==id);
  for(let i=0;i<rest.length;i+=6)bands.push([id,...rest.slice(i,i+6)]);
 }
 return bands.map((band,index)=>{
  const weights=band.map(i=>{
   const longest=rows.reduce((n,r)=>Math.max(n,(r[i]||"").length),0);
   return Math.max(8,Math.min(23,labels[i].length+2),Math.min(/شرح|موضوع|توضیح|نشانی/.test(labels[i])?38:21,longest+2));
  });
  const total=weights.reduce((a,b)=>a+b,0);
  return '<section class="print-band">'+(bands.length>1?'<p>بخش '+(index+1)+' از '+bands.length+'</p>':'')+
   '<table><colgroup><col style="width:4%">'+weights.map(w=>'<col style="width:'+96*w/total+'%">').join("")+
   '</colgroup><thead><tr><th>ردیف</th>'+band.map(i=>'<th>'+esc(labels[i])+'</th>').join("")+
   '</tr></thead><tbody>'+rows.map((r,n)=>'<tr><td>'+(n+1).toLocaleString("fa-IR")+'</td>'+band.map(i=>'<td>'+esc(r[i]).replace(/\n/g,"<br>")+'</td>').join("")+'</tr>').join("")+'</tbody></table></section>';
 }).join("");
}
export const printTableStyle='<style>.print-band+.print-band{break-before:page}.print-band table{table-layout:fixed;width:100%}.print-band table :is(th,td){line-height:1.25;padding:2px 3px;word-break:normal;overflow-wrap:break-word;white-space:normal;font-size:10.5pt;vertical-align:middle}.print-band table th{line-height:1.18;font-weight:bold;background:#e5edf2}.print-band thead{display:table-header-group}.print-band tr{break-inside:avoid}</style>';
