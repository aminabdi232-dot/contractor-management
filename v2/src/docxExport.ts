export { saveDocx } from "./platform/documents";
const encoder = new TextEncoder();
const xml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

type ParagraphOptions = { bold?: boolean; size?: number; align?: "right" | "center" | "left" | "both"; before?: number; after?: number; keep?: boolean; fill?: string; bottomBorder?: string };
function paragraph(value: string, options: ParagraphOptions = {}) {
  const align = options.align || "both";
  const text = value.split(/\r?\n/).map((part, index) =>
    (index ? "<w:r><w:br/></w:r>" : "") +
    (part ? "<w:r><w:rPr>" +
      "<w:rFonts w:ascii=\"B Nazanin\" w:hAnsi=\"B Nazanin\" w:eastAsia=\"B Nazanin\" w:cs=\"B Nazanin\"/>" +
      (options.bold ? "<w:b/><w:bCs/>" : "") +
      "<w:sz w:val=\"" + Math.min(options.size || 28, 40) + "\"/><w:szCs w:val=\"" + Math.min(options.size || 28, 40) + "\"/><w:rtl/>" +
      "</w:rPr><w:t xml:space=\"preserve\">" + xml(part) + "</w:t></w:r>" : "")
  ).join("");
  return "<w:p><w:pPr><w:bidi/><w:jc w:val=\"" + align + "\"/><w:spacing w:before=\"" + (options.before||0) + "\" w:after=\"" + (options.after??100) + "\" w:line=\"360\" w:lineRule=\"auto\"/>" + (options.fill ? "<w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"" + options.fill + "\"/>" : "") + (options.bottomBorder ? "<w:pBdr><w:bottom w:val=\"single\" w:sz=\"10\" w:space=\"5\" w:color=\"" + options.bottomBorder + "\"/></w:pBdr>" : "") + (options.keep ? "<w:keepNext/><w:keepLines/>" : "") + "<w:widowControl/></w:pPr>" + text + "</w:p>";
}
function table(rows: string[][], widths: number[], boldFirst = false) {
  const borders = "<w:tblBorders><w:top w:val=\"single\" w:sz=\"7\" w:color=\"9EAAA7\"/><w:left w:val=\"single\" w:sz=\"7\" w:color=\"9EAAA7\"/><w:bottom w:val=\"single\" w:sz=\"7\" w:color=\"9EAAA7\"/><w:right w:val=\"single\" w:sz=\"7\" w:color=\"9EAAA7\"/><w:insideH w:val=\"single\" w:sz=\"5\" w:color=\"D2DADD\"/><w:insideV w:val=\"single\" w:sz=\"5\" w:color=\"D2DADD\"/></w:tblBorders>";
  const grid = "<w:tblGrid>" + widths.map(w => "<w:gridCol w:w=\"" + w + "\"/>").join("") + "</w:tblGrid>";
  const body = rows.map((row, rowIndex) => "<w:tr><w:trPr><w:cantSplit/></w:trPr>" + row.map((value, i) =>
    "<w:tc><w:tcPr><w:tcW w:w=\"" + (widths[i] || 4500) + "\" w:type=\"dxa\"/><w:vAlign w:val=\"center\"/><w:tcMar><w:top w:w=\"100\" w:type=\"dxa\"/><w:bottom w:w=\"100\" w:type=\"dxa\"/><w:start w:w=\"140\" w:type=\"dxa\"/><w:end w:w=\"140\" w:type=\"dxa\"/></w:tcMar>" + (rowIndex % 2 === 0 ? "<w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"F1F5F7\"/>" : "") + "</w:tcPr>" +
    paragraph(value, { bold: boldFirst && i === 0, size: 28, align: "right", after: 70 }) + "</w:tc>"
  ).join("") + "</w:tr>").join("");
  return "<w:tbl><w:tblPr><w:tblW w:w=\"0\" w:type=\"auto\"/><w:bidiVisual/>" + borders + "</w:tblPr>" + grid + body + "</w:tbl>";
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
  const content: string[] = [];
  const addNode = (node: Element) => {
    const el = node as HTMLElement;
    if (el.classList.contains("doc-head")) {
      const cells = Array.from(el.children).map(x => x.textContent || "");
      if (cells.length >= 2) content.push(table([[cells[0], cells[1]]], [4500, 4500]));
      else content.push(paragraph(el.textContent || "", { size: 26 }));
      return;
    }
    if (el.classList.contains("doc-title")) {
      content.push(paragraph(el.textContent || "", { bold: true, size: 28, align: "center", before: 120, after: 180, keep: true }));
      return;
    }
    if (el.classList.contains("meta")) {
      const rows = Array.from(el.querySelectorAll("tr")).map(tr => Array.from(tr.querySelectorAll("td,th")).map(td => td.textContent?.trim() || ""));
      if (rows.length) content.push(table(rows, [4500, 4500]));
      return;
    }
    if (el.classList.contains("preamble")) {
      content.push(paragraph(el.textContent || "", { size: 28, after: 140 }));
      return;
    }
    if (el.classList.contains("article")) {
      const heading = el.querySelector("h2");
      if (heading) content.push(paragraph(heading.textContent || "", { bold: true, size: 28, align: "right", before: 180, after: 120, keep: true, fill: "EAF1F4", bottomBorder: "6B8C85" }));
      el.querySelectorAll(".article-body p, .article-body li").forEach(p => { const sub = p.classList.contains("subheading"); content.push(paragraph(p.textContent || "", { bold: sub, size: 28, before: sub ? 100 : 0, after: sub ? 70 : 90, keep: sub })); });
      if (!el.querySelector(".article-body p, .article-body li")) {
        const body = el.querySelector(".article-body");
        if (body?.textContent?.trim()) content.push(paragraph(body.textContent.trim(), { size: 28, after: 90 }));
      }
      return;
    }
    if (el.classList.contains("signatures")) {
      const cells = Array.from(el.querySelectorAll(".signature")).map(x => x.textContent || "");
      if (cells.length) content.push(table([cells], cells.map(() => Math.floor(9000 / cells.length))));
      return;
    }
    if (el.classList.contains("appendix")) {
      content.push("<w:p><w:pPr><w:pageBreakBefore/><w:bidi/></w:pPr></w:p>");
      const heading = el.querySelector("h2");
      if (heading) content.push(paragraph(heading.textContent || "پیوست", { bold: true, size: 28, align: "center", after: 180, keep: true, fill: "EAF1F4", bottomBorder: "6B8C85" }));
      el.querySelectorAll("p,li").forEach(p => content.push(paragraph(p.textContent || "", { size: 28, after: 70 })));
      return;
    }
    if (el.tagName === "STYLE" || el.tagName === "SCRIPT") return;
    if (el.textContent?.trim()) content.push(paragraph(el.textContent.trim(), { size: 28 }));
  };

  Array.from(root.children).forEach(addNode);

  const headNode = root.querySelector(".doc-head");
  const headerMeta = headNode?.children[1]?.textContent?.trim() || "";
  const contractNumber = (headerMeta.match(/شماره\s*:\s*([\s\S]*?)\s*تاریخ\s*:/)?.[1] || "....................").trim();
  const contractDate = (headerMeta.match(/تاریخ\s*:\s*([\s\S]*)/)?.[1] || "....................").trim();
  const projectLabel = /^\s*پروژه\s*[:：]\s*/;
  const projectCell = Array.from(root.querySelectorAll(".meta td")).find(td => projectLabel.test(td.textContent || ""));
  const projectName = (projectCell?.textContent || "").replace(projectLabel, "").trim().replace(/^\.+$/, "");
  const headerText = (value: string, size: number, bold = false) => "<w:r><w:rPr><w:rFonts w:ascii=\"B Nazanin\" w:hAnsi=\"B Nazanin\" w:eastAsia=\"B Nazanin\" w:cs=\"B Nazanin\"/>" + (bold ? "<w:b/><w:bCs/>" : "") + "<w:sz w:val=\"" + size + "\"/><w:szCs w:val=\"" + size + "\"/><w:rtl/></w:rPr><w:t xml:space=\"preserve\">" + xml(value) + "</w:t></w:r>";
  const headerP = (value: string, align: string, size: number, bold = false) => value.split(/\r?\n/).map(line => "<w:p><w:pPr><w:bidi/><w:jc w:val=\"" + align + "\"/><w:spacing w:after=\"20\"/></w:pPr>" + (line ? headerText(line, size, bold) : "") + "</w:p>").join("");
  const headerXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="single" w:sz="12" w:color="526A63"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders></w:tblPr><w:tblGrid><w:gridCol w:w="3000"/><w:gridCol w:w="3000"/><w:gridCol w:w="3000"/></w:tblGrid>' +
    '<w:tr><w:tc><w:tcPr><w:tcW w:w="3000" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>' + headerP(headerMeta ? "شماره: " + contractNumber + "\nتاریخ: " + contractDate : "", "left", 24) + '</w:tc>' +
    '<w:tc><w:tcPr><w:tcW w:w="3000" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>' + headerP(projectName, "center", 40, true) + '</w:tc>' +
    '<w:tc><w:tcPr><w:tcW w:w="3000" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>' + headerP("", "right", 24) + '</w:tc></w:tr></w:tbl></w:hdr>';

  const footerXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:p><w:pPr><w:bidi/><w:jc w:val="center"/><w:pBdr><w:top w:val="single" w:sz="6" w:color="B8C3C0" w:space="6"/></w:pBdr></w:pPr>' +
    '<w:r><w:rPr><w:rFonts w:ascii="B Nazanin" w:hAnsi="B Nazanin" w:cs="B Nazanin"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:rtl/></w:rPr><w:t xml:space="preserve">صفحه </w:t></w:r>' +
    '<w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>' +
    '<w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>' +
    '<w:r><w:t xml:space="preserve"> از </w:t></w:r><w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/></w:r><w:r><w:instrText xml:space="preserve"> NUMPAGES </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>' +
    '</w:p></w:ftr>';

  const documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<w:body>' + content.join("") +
    '<w:sectPr>' + (headerMeta || projectName ? '<w:headerReference w:type="default" r:id="rIdHeader"/>' : '') + '<w:footerReference w:type="default" r:id="rIdFooter"/>' +
    '<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1500" w:right="1050" w:bottom="1250" w:left="1050" w:header="520" w:footer="520" w:gutter="0"/><w:pgNumType w:start="1"/><w:bidi/></w:sectPr>' +
    '</w:body></w:document>';

  const stylesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="B Nazanin" w:hAnsi="B Nazanin" w:eastAsia="B Nazanin" w:cs="B Nazanin"/><w:lang w:val="fa-IR" w:bidi="fa-IR"/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr></w:rPrDefault>' +
    '<w:pPrDefault><w:pPr><w:bidi/><w:jc w:val="both"/><w:spacing w:line="330" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:rPr><w:rFonts w:ascii="B Nazanin" w:hAnsi="B Nazanin" w:cs="B Nazanin"/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr></w:style>' +
    '</w:styles>';

  const files = [
    { name: "[Content_Types].xml", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>' },
    { name: "_rels/.rels", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdOffice" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
    { name: "word/document.xml", data: documentXml },
    { name: "word/header1.xml", data: headerXml },
    { name: "word/footer1.xml", data: footerXml },
    { name: "word/styles.xml", data: stylesXml },
    { name: "word/settings.xml", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:updateFields w:val="true"/></w:settings>' },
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
