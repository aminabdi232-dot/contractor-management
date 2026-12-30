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
  return fontDataUrlPromise;
}

export async function openPdfPrintWindow(title: string, contentHtml: string): Promise<boolean> {
  const win = window.open("", "_blank");
  if (!win) return false;
  try {
    const fontDataUrl = await getBNazaninFontDataUrl();
    const html = `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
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
<script>
window.addEventListener("afterprint",()=>{try{window.close();}finally{if(window.opener&&!window.opener.closed)window.opener.focus();}});
window.addEventListener("load",async()=>{
  await document.fonts.load('14pt "B Nazanin"', "فارسی");
  await document.fonts.ready;
  window.focus();
  window.print();
});
</script>
</body>
</html>`;
    win.document.open();
    win.document.write(html);
    win.document.close();
    return true;
  } catch (error) {
    win.close();
    throw error;
  }
}
