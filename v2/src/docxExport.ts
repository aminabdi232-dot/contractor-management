export { saveDocx } from "./platform/documents";
const encoder = new TextEncoder();
const xml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

// Explicit WordprocessingML direction, fonts and schema-ordered properties. Tahoma is
// a standard Windows Persian-capable font; proper cs/rtl settings remove dependency
// on optional B Nazanin fonts. Use logical start with bidi (rather than physical
// right, which some Word-compatible editors mirror a second time).
const WORD_NS="http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const PAGE_W=11906,MARGIN=1360,CONTENT_W=PAGE_W-2*MARGIN;
const FONT='<w:rFonts w:ascii="Tahoma" w:hAnsi="Tahoma" w:eastAsia="Tahoma" w:cs="Tahoma"/>';
type ParagraphOptions={bold?:boolean;size?:number;align?:"right"|"center"|"left"|"both";before?:number;after?:number;keep?:boolean;fill?:string;bottomBorder?:string;pageBreak?:boolean;color?:string;style?:string};
const clean=(s:string)=>s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"");
function run(value:string,options:ParagraphOptions={},rtl=true){
 const size=Math.min(options.size??24,40);
 return '<w:r><w:rPr>'+FONT+(options.bold?'<w:b/><w:bCs/>':'')+(options.color?'<w:color w:val="'+options.color+'"/>':'')+
 '<w:sz w:val="'+size+'"/><w:szCs w:val="'+size+'"/><w:rtl w:val="'+(rtl?'1':'0')+'"/><w:cs w:val="'+(rtl?'1':'0')+'"/><w:lang w:val="'+(rtl?'fa-IR':'en-US')+'" w:bidi="fa-IR"/></w:rPr><w:t xml:space="preserve">'+xml(clean(value))+'</w:t></w:r>';
}
function runs(value:string,options:ParagraphOptions={}){
 // Keep complete Latin/numeric references together (e.g. GHP-405-163, ۱۴۰۵/۰۸/۲۴).
 // Persian words and surrounding punctuation remain in a Persian run.
 return value.split(/(\b[A-Za-z][A-Za-z0-9]*(?:[-./_][A-Za-z0-9]+)*|[0-9۰-۹٠-٩]+(?:[.,/٬٫:%-][0-9۰-۹٠-٩]+)*)/g).filter(Boolean)
  .map(part=>run(part,options,!/^[A-Za-z0-9۰-۹٠-٩]/.test(part))).join("");
}
function paragraph(value:string,options:ParagraphOptions={}){
 const content=value.split(/\r?\n/).map((line,i)=>(i?'<w:r><w:br/></w:r>':'')+runs(line,options)).join("");
 const borders=options.bottomBorder?'<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="5" w:color="'+options.bottomBorder+'"/></w:pBdr>':'';
 return '<w:p><w:pPr>'+(options.style?'<w:pStyle w:val="'+options.style+'"/>':'')+(options.keep?'<w:keepNext/><w:keepLines/>':'')+
 (options.pageBreak?'<w:pageBreakBefore/>':'')+'<w:widowControl/>'+borders+(options.fill?'<w:shd w:val="clear" w:color="auto" w:fill="'+options.fill+'"/>':'')+
 '<w:bidi w:val="1"/><w:spacing w:before="'+(options.before??0)+'" w:after="'+(options.after??100)+'" w:line="280" w:lineRule="auto"/><w:jc w:val="'+(options.align==="left"?"end":options.align==="center"?"center":options.align==="both"?"both":"start")+'"/>'+
 '<w:rPr>'+FONT+'<w:sz w:val="'+(options.size??24)+'"/><w:szCs w:val="'+(options.size??24)+'"/><w:rtl/><w:lang w:val="fa-IR" w:bidi="fa-IR"/></w:rPr></w:pPr>'+content+'</w:p>';
}
function widthsFor(n:number,total=CONTENT_W){return Array.from({length:n},(_,i)=>i===n-1?total-Math.floor(total/n)*(n-1):Math.floor(total/n));}
function table(rows:string[][],widths:number[],kind:"meta"|"appendix"|"signature"|"header"="meta"){
 const header=kind==="header",sig=kind==="signature",annex=kind==="appendix";
 const border=(edge:string,visible:boolean)=>'<w:'+edge+' w:val="'+(visible?'single':'nil')+'"'+(visible?' w:sz="5" w:color="A9B8BF"':'')+'/>';
 const borders='<w:tblBorders>'+["top","left","bottom","right","insideH","insideV"].map(edge=>border(edge,!header||edge==="bottom")).join("")+'</w:tblBorders>';
 const total=widths.reduce((a,b)=>a+b,0);
 const grid='<w:tblGrid>'+widths.map(w=>'<w:gridCol w:w="'+w+'"/>').join("")+'</w:tblGrid>';
 const body=rows.map((row,rowIndex)=>'<w:tr><w:trPr><w:cantSplit/>'+(annex&&rowIndex===0?'<w:tblHeader/>':'')+(sig?'<w:trHeight w:val="1050" w:hRule="atLeast"/>':'')+'</w:trPr>'+
  widths.map((width,i)=>'<w:tc><w:tcPr><w:tcW w:w="'+width+'" w:type="dxa"/>'+
   ((annex&&rowIndex===0)?'<w:shd w:val="clear" w:fill="E9EFF3"/>':!header&&!sig&&rowIndex%2===0?'<w:shd w:val="clear" w:fill="F5F7F8"/>':'')+
   '<w:tcMar><w:top w:w="95" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="95" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tcMar><w:vAlign w:val="'+(sig?'top':'center')+'"/></w:tcPr>'+
   paragraph(row[i]??"",{bold:annex&&rowIndex===0,size:header?19:annex?20:23,align:sig?"center":"right",after:40,keep:false})+'</w:tc>').join("")+'</w:tr>').join("");
 return '<w:tbl><w:tblPr><w:bidiVisual w:val="1"/><w:tblW w:w="'+total+'" w:type="dxa"/><w:jc w:val="start"/>'+borders+'<w:tblLayout w:type="fixed"/></w:tblPr>'+grid+body+'</w:tbl>';
}
function crc32(bytes: Uint8Array) {
  let crc = -1;
  for (const byte of bytes) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (-(crc & 1) & 0xEDB88320);
  }
  return (crc ^ -1) >>> 0;
}
function zipStore(files: { name: string; data: string }[]) {
  const local: Uint8Array[] = [], central: Uint8Array[] = [];
  let offset = 0;
  const put16 = (v: DataView, p: number, n: number) => v.setUint16(p, n, true);
  const put32 = (v: DataView, p: number, n: number) => v.setUint32(p, n >>> 0, true);
  for (const file of files) {
    const name = encoder.encode(file.name), data = encoder.encode(file.data), crc = crc32(data);
    const lh = new Uint8Array(30 + name.length), lv = new DataView(lh.buffer);
    put32(lv, 0, 0x04034b50); put16(lv, 4, 20); put16(lv, 6, 0x0800); put16(lv, 8, 0);
    put16(lv, 10, 0); put16(lv, 12, 0x21); put32(lv, 14, crc); put32(lv, 18, data.length); put32(lv, 22, data.length);
    put16(lv, 26, name.length); put16(lv, 28, 0); lh.set(name, 30);
    local.push(lh, data);
    const ch = new Uint8Array(46 + name.length), cv = new DataView(ch.buffer);
    put32(cv, 0, 0x02014b50); put16(cv, 4, 20); put16(cv, 6, 20); put16(cv, 8, 0x0800); put16(cv, 10, 0);
    put16(cv, 12, 0); put16(cv, 14, 0x21); put32(cv, 16, crc); put32(cv, 20, data.length); put32(cv, 24, data.length);
    put16(cv, 28, name.length); put16(cv, 30, 0); put16(cv, 32, 0); put16(cv, 34, 0); put16(cv, 36, 0);
    put32(cv, 38, 0); put32(cv, 42, offset); ch.set(name, 46); central.push(ch);
    offset += lh.length + data.length;
  }
  const centralSize = central.reduce((n, a) => n + a.length, 0);
  const end = new Uint8Array(22), ev = new DataView(end.buffer);
  put32(ev, 0, 0x06054b50); put16(ev, 4, 0); put16(ev, 6, 0); put16(ev, 8, files.length); put16(ev, 10, files.length);
  put32(ev, 12, centralSize); put32(ev, 16, offset); put16(ev, 20, 0);
  const size = offset + centralSize + end.length, result = new Uint8Array(size);
  let cursor = 0;
  for (const part of [...local, ...central, end]) { result.set(part, cursor); cursor += part.length; }
  return result;
}

export function buildContractDocx(markup: string): Blob {
  const parsed = new DOMParser().parseFromString(markup, "text/html");
  const root = parsed.querySelector(".contract-document") || parsed.body;
  // Detached DOM nodes do not reliably include <br> line breaks in innerText.
  root.querySelectorAll(".doc-head br, .signature br").forEach(br => br.replaceWith("\n"));
  const content:string[]=[];
  const headNode=root.querySelector(".doc-head"),hasHeader=!!headNode;
  const headCells=Array.from(headNode?.children||[]).map(x=>x.textContent?.trim()||"");
  const docTitle=root.querySelector(".doc-title")?.textContent?.trim()||"قرارداد";
  const projectRow=Array.from(root.querySelectorAll(".meta tr")).find(tr=>Array.from(tr.querySelectorAll("td,th")).some(td=>/^\s*پروژه\s*[:：]/.test(td.textContent||"")));
  const projectName=Array.from(projectRow?.querySelectorAll("td,th")||[]).find(td=>/^\s*پروژه\s*[:：]/.test(td.textContent||""))?.textContent?.replace(/^\s*پروژه\s*[:：]\s*/,"").trim()||"";
  const headCompany=(headCells[0]||"").split(/\r?\n/)[0].trim().replace(/^\.+$/,"");
  const addNode=(node:Element)=>{
   const el=node as HTMLElement;
   if(el.classList.contains("doc-head"))return; // actual running header; no duplicated cover table
   if(el.classList.contains("doc-title")){content.push(paragraph(el.textContent||"",{bold:true,size:32,align:"center",before:130,after:240,keep:true,style:"Title",color:"243643"}));return;}
   if(el.classList.contains("meta")){
    const rows=Array.from(el.querySelectorAll("tr")).map(tr=>Array.from(tr.querySelectorAll("td,th")).map(td=>td.textContent?.trim()||""));
    if(rows.length)content.push(table(rows,widthsFor(Math.max(...rows.map(r=>r.length)))));return;
   }
   if(el.classList.contains("preamble")){content.push(paragraph(el.textContent||"",{bold:true,size:23,after:140,before:90,color:"805324"}));return;}
   if(el.classList.contains("article")){
    const heading=el.querySelector("h2");
    if(heading)content.push(paragraph(heading.textContent||"",{bold:true,size:26,before:200,after:110,keep:true,style:"Heading1",fill:"EDF2F5",bottomBorder:"A2B2BA",color:"243643",align:"right"}));
    const blocks=el.querySelectorAll(".article-body p, .article-body li");
    blocks.forEach(p=>{const sub=p.classList.contains("subheading");content.push(paragraph(p.textContent||"",{bold:sub,size:24,before:sub?100:0,after:sub?70:75,keep:sub}));});
    if(!blocks.length){const body=el.querySelector(".article-body");if(body?.textContent?.trim())content.push(paragraph(body.textContent.trim(),{size:24}));}
    return;
   }
   if(el.classList.contains("signatures")){
    const cells=Array.from(el.querySelectorAll(".signature")).map(x=>x.textContent||"");
    if(cells.length){content.push(paragraph("محل امضا و مهر طرفین",{bold:true,keep:true,before:220,after:120}));content.push(table([cells],widthsFor(cells.length),"signature"));}
    return;
   }
   if(el.classList.contains("appendix")){
    const heading=el.querySelector("h2");
    content.push(paragraph(heading?.textContent||"پیوست",{bold:true,size:28,align:"center",after:200,keep:true,pageBreak:true,style:"Heading1",bottomBorder:"A2B2BA"}));
    const lines=Array.from(el.querySelectorAll("p,li")).map(p=>p.textContent||"");
    // Convert the generated pipe-delimited schedules into real right-to-left Word
    // tables; keep ordinary/custom prose and any nonmatching rows intact.
    for(let i=0;i<lines.length;i++){
     const line=lines[i],cols=line.split("|").map(x=>x.trim());
     if(cols.length>=2&&cols.length<=9&&cols.every(Boolean)){
      const rows=[cols];let j=i+1;
      for(;j<lines.length;j++){
       const next=lines[j].trim(),cells=next.split("|").map(x=>x.trim());
       if(/^\.{5,}$/.test(next))rows.push(cols.map(()=>""));
       else if(cells.length===cols.length)rows.push(cells);
       else break;
      }
      if(rows.length>1){content.push(table(rows,widthsFor(cols.length),"appendix"));i=j-1;continue;}
     }
     content.push(paragraph(line,{size:23,after:95}));
    }
    return;
   }
   if(el.tagName!=="STYLE"&&el.tagName!=="SCRIPT"&&el.textContent?.trim())content.push(paragraph(el.textContent.trim()));
  };
  Array.from(root.children).forEach(addNode);
  const headerTitle=[headCompany,projectName&&!/^\.+$/.test(projectName)?"پروژه: "+projectName:""].filter(Boolean).join("\n")||docTitle;
  const headerXml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr xmlns:w="'+WORD_NS+'">'+
   table([[headerTitle,headCells[1]||docTitle]], [Math.floor(CONTENT_W*.60),CONTENT_W-Math.floor(CONTENT_W*.60)],"header")+'</w:hdr>';
  const footerField=(name:string)=>'<w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/></w:r><w:r><w:instrText xml:space="preserve"> '+name+' </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>'+run("1",{size:19},false)+'<w:r><w:fldChar w:fldCharType="end"/></w:r>';
  const footerXml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="'+WORD_NS+'"><w:p><w:pPr><w:pBdr><w:top w:val="single" w:sz="5" w:color="A2B2BA" w:space="6"/></w:pBdr><w:bidi w:val="1"/><w:spacing w:before="70" w:after="0"/><w:jc w:val="center"/></w:pPr>'+run("صفحه ",{size:19})+footerField("PAGE")+run(" از ",{size:19})+footerField("NUMPAGES")+'</w:p></w:ftr>';
  const documentXml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="'+WORD_NS+'" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>'+content.join("")+
   '<w:sectPr>'+(hasHeader?'<w:headerReference w:type="default" r:id="rIdHeader"/>':'')+'<w:footerReference w:type="default" r:id="rIdFooter"/><w:pgSz w:w="'+PAGE_W+'" w:h="16838"/><w:pgMar w:top="1600" w:right="'+MARGIN+'" w:bottom="1350" w:left="'+MARGIN+'" w:header="450" w:footer="500" w:gutter="0"/><w:pgNumType w:start="1"/><w:bidi w:val="1"/></w:sectPr></w:body></w:document>';
  const baseR='<w:rPr>'+FONT+'<w:sz w:val="24"/><w:szCs w:val="24"/><w:rtl/><w:lang w:val="fa-IR" w:bidi="fa-IR"/></w:rPr>';
  const baseP='<w:pPr><w:widowControl/><w:bidi w:val="1"/><w:spacing w:line="280" w:lineRule="auto"/><w:jc w:val="start"/></w:pPr>';
  const stylesXml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="'+WORD_NS+'"><w:docDefaults><w:rPrDefault>'+baseR+'</w:rPrDefault><w:pPrDefault>'+baseP+'</w:pPrDefault></w:docDefaults>'+
   '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/>'+baseP+baseR+'</w:style>'+
   '<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:keepLines/><w:bidi/><w:jc w:val="center"/></w:pPr><w:rPr>'+FONT+'<w:b/><w:bCs/><w:sz w:val="32"/><w:szCs w:val="32"/><w:rtl/></w:rPr></w:style>'+
   '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:keepLines/><w:bidi/><w:jc w:val="start"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr>'+FONT+'<w:b/><w:bCs/><w:sz w:val="26"/><w:szCs w:val="26"/><w:rtl/></w:rPr></w:style></w:styles>';
  const files = [
    { name: "[Content_Types].xml", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>' },
    { name: "_rels/.rels", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdOffice" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
    { name: "word/document.xml", data: documentXml },
    { name: "word/header1.xml", data: headerXml },
    { name: "word/footer1.xml", data: footerXml },
    { name: "word/styles.xml", data: stylesXml },
    { name: "word/settings.xml", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:defaultTabStop w:val="720"/><w:updateFields w:val="true"/></w:settings>' },
    { name: "word/_rels/document.xml.rels", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdHeader" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rIdFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdSettings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/></Relationships>' }
  ];
  return new Blob([zipStore(files)], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}

export function buildTextDocx(title: string, body: string): Blob {
  const escape = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const lines = body.split(/\r?\n+/).map(x => x.trim()).filter(Boolean);
  const html = lines.map(line => /^(مقدمه|ماده\s*[۰-۹0-9]+|الف\)|ب\)|امضای|طرف اول|طرف دوم)/.test(line)
    ? "<section class='article'><h2>" + escape(line) + "</h2></section>"
    : "<section class='article'><div class='article-body'><p>" + escape(line) + "</p></div></section>").join("");
  return buildContractDocx("<div class='contract-document'><h1 class='doc-title'>" + escape(title) + "</h1>" + html + "</div>");
}
