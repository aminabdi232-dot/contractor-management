import {zipSync,strToU8} from "fflate";
export type ReportCell=string|number;
export const xml=(s:unknown)=>String(s??"").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
export function workbook(rows:ReportCell[][]){
 const cells=rows.map((r,i)=>'<row r="'+(i+1)+'">'+r.map(v=>typeof v==="number"&&Number.isFinite(v)?'<c><v>'+v+'</v></c>':'<c t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>').join("")+'</row>').join("");
 const header='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 return zipSync(Object.fromEntries(Object.entries({
 "[Content_Types].xml":'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
 "_rels/.rels":'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
 "xl/workbook.xml":'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="گزارش" sheetId="1" r:id="rId1"/></sheets></workbook>',
 "xl/_rels/workbook.xml.rels":'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
 "xl/worksheets/sheet1.xml":'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews><sheetData>'+cells+'</sheetData></worksheet>'
 }).map(([name,value])=>[name,strToU8(header+value)])));
}
export type ReportColumn={key:string;label:string;value:(row:any)=>ReportCell;amount?:boolean;money?:boolean;raw?:(row:any)=>unknown;currency?:(row:any)=>string};
export function reportTotals(rows:any[],columns:ReportColumn[]){
 const totals=new Map<string,bigint>();
 for(const c of columns.filter(c=>c.amount))for(const r of rows){
   const value=String(c.raw?.(r)??"");
   const m=/^(-?)(\d+)(?:\.(\d{1,2})0*)?$/.exec(value);
   if(!m)continue;
   const key=c.label+" ("+(c.currency?.(r)||r.currency||"IRR")+")";
   const n=(BigInt(m[2])*100n+BigInt((m[3]||"").padEnd(2,"0")))*(m[1]?-1n:1n);
   totals.set(key,(totals.get(key)||0n)+n);
 }
 return [...totals].map(([key,n])=>[key,(n<0n?"-":"")+( (n<0n?-n:n)/100n).toString()+"."+((n<0n?-n:n)%100n).toString().padStart(2,"0")]);
}

// Excel has only 15 significant decimal digits; preserve larger values verbatim.
const decimal=/^-?\d+(?:\.\d+)?$/;
export function isMoneyField(name:string){return /(?:amount|price|deductions|retention|tax|balance|payment|income|cost|budget|salary|wage)/.test(name)&&!/(percent|rate|coefficient|quantity|ratio)/.test(name)}
export function wholeRial(value:unknown){
 const s=String(value??"");if(!decimal.test(s))return s;
 const [whole,fraction=""]=s.replace(/^-/,"").split(".");
 const n=BigInt(whole)+(Number(fraction[0]||0)>=5?1n:0n);
 return (s.startsWith("-")&&n!==0n?"-":"")+n;
}
export function displayMoney(value:unknown,currency="IRR"){
 const s=String(value??"");if(!decimal.test(s))return s;
 const [whole,fraction=""]=(currency==="IRR"?wholeRial(s):s).split(".");
 return (whole.replace(/\B(?=(\d{3})+(?!\d))/g,"٬")+(fraction?"٫"+fraction:"")).replace(/[0-9]/g,d=>"۰۱۲۳۴۵۶۷۸۹"[+d]);
}
export function reportCell(column:ReportColumn,row:any):ReportCell{
 const value=column.value(row),raw=column.raw?.(row),s=String(raw??"");
 if((column.amount||column.money)&&decimal.test(s))return displayMoney(s,column.currency?.(row)||row.currency||"IRR");
 return value;
}
const colName=(index:number):string=>index<26?String.fromCharCode(65+index):colName(Math.floor(index/26)-1)+colName(index%26);
const safeNumeric=(s:string)=>decimal.test(s)&&s.replace(/^-?/,"").replace(".","").replace(/^0+/,"").replace(/0+$/,"").length<=15&&Number.isFinite(Number(s));
type WorkbookOptions={company:string;title:string;date:string;scope:string;note?:string;raw?:boolean;columns:ReportColumn[];records:any[]};
export function professionalWorkbook({company,title,date,scope,note,raw=false,columns,records}:WorkbookOptions){
 const last=colName(columns.length-1),head=raw?1:5,end=head+records.length;
 const header='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',ns="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
 const cell=(i:number,j:number,value:ReportCell,style=0,number=false,formula?:string)=>'<c r="'+colName(j)+i+'" s="'+style+'"'+(number?'><v>'+xml(value)+'</v>' : formula?'><f>'+xml(formula)+'</f><v>'+xml(value)+'</v>':' t="inlineStr"><is><t xml:space="preserve">'+xml(value)+'</t></is>')+'</c>';
 const row=(i:number,values:string[],height=24)=>'<row r="'+i+'" ht="'+height+'" customHeight="1">'+values.join("")+'</row>';
 const data:string[]=[];
 if(!raw){data.push(row(1,[cell(1,0,company,1)],34),row(2,[cell(2,0,title,2)],29),row(3,[cell(3,0,"تاریخ: "+date+"  |  "+scope+"  |  تعداد: "+records.length,3)],24),row(4,[cell(4,0,note||"مبالغ به واحد پول هر ردیف؛ جمع‌ها به تفکیک واحد پول",3)],21));}
 data.push(row(head,columns.map((c,j)=>cell(head,j,c.label,4)),32));
 const numericAmounts=new Map<string,boolean>();
 const values=records.map((record,i)=>columns.map((c,j)=>{
   const v=c.value(record), source=String(c.raw?.(record)??""),cur=c.currency?.(record)||record.currency||"IRR",financial=!!(c.amount||c.money)&&decimal.test(source);
   // Exact contract numbers and long digit identifiers remain strings.
   let x:ReportCell=financial?source:v;
   let numeric=financial?safeNumeric(String(x)):typeof x==="number"&&safeNumeric(String(x));
   if(financial&&cur==="IRR"&&!numeric&&!raw){x=source.replace(/\.0+$/,"");}
   if(financial){const key=c.key+"|"+cur;numericAmounts.set(key,(numericAmounts.get(key)??true)&&numeric);}
   const style=financial?(cur==="IRR"?(i%2?8:7):(i%2?10:9)):numeric?(i%2?12:11):/status/.test(c.key)?(/فعال|تأیید|امضاشده|برنده|تکمیل|پرداخت/.test(String(v))&&!/غیرفعال/.test(String(v))?14:/لغو|فسخ|رد|متوقف|غیرفعال|خاتمه/.test(String(v))?15:13):(i%2?6:5);
   return {cell:cell(head+i+1,j,x,style,numeric),text:String(financial?reportCell(c,record):v)};
 }));
 values.forEach((v,i)=>data.push(row(head+i+1,v.map(x=>x.cell),Math.min(72,Math.max(25,Math.ceil(Math.max(0,...v.map(x=>x.text.length))/52)*17)))));
 if(!raw){
  let r=end;
  for(const [label,total] of reportTotals(records,columns)){
    const c=columns.find(x=>x.amount&&label.startsWith(x.label+" ("));const cur=label.slice(label.lastIndexOf("(")+1,-1);const text=cur==="IRR"?wholeRial(total):total;
    const j=c?columns.indexOf(c):0;
    // Use formulas only if every value is representable, one currency, and the exact sum fits Excel.
    const currencySet=new Set(records.filter(rec=>decimal.test(String(c?.raw?.(rec)??""))).map(rec=>c?.currency?.(rec)||rec.currency||"IRR"));
    const sumSafe=!!c&&numericAmounts.get(c.key+"|"+cur)&&currencySet.size===1&&safeNumeric(text);
    r++;
    if(columns.length===1){data.push(row(r,[cell(r,0,"جمع "+label+": "+text,16)]));continue;}
    const target=j===0?1:j;
    data.push(row(r,[...Array.from({length:columns.length},(_,k)=>k===0?cell(r,k,"جمع "+label,16):k===target?(sumSafe?cell(r,k,total,cur==="IRR"?17:18,false,"SUM("+colName(j)+(head+1)+":"+colName(j)+end+")"):cell(r,k,text,16)):cell(r,k,"",16))],25));
  }
 }
 const styles='<styleSheet xmlns="'+ns+'"><numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0;[Red](#,##0);0"/><numFmt numFmtId="165" formatCode="#,##0.00;[Red](#,##0.00);0.00"/><numFmt numFmtId="166" formatCode="#,##0.########"/></numFmts><fonts count="5">'+[["243746",11,false],["FFFFFF",16,true],["FFFFFF",14,true],["334D5E",11,true],["FFFFFF",12,true]].map(([color,size,bold])=>'<font><name val="B Nazanin"/><sz val="'+size+'"/><color rgb="FF'+color+'"/>'+(bold?"<b/>":"")+'<family val="2"/></font>').join("")+'</fonts><fills count="9"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+["23394C","3D566B","E6EDF2","FFFFFF","F1F5F7","E0F1E7","F7E5E5"].map(x=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+x+'"/><bgColor indexed="64"/></patternFill></fill>').join("")+'</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>'+["left","right","top","bottom"].map(x=>'<'+x+' style="thin"><color rgb="FFD7E1E7"/></'+x+'>').join("")+'<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="19">'+[
 [0,0,0,0],[1,2,0,0],[2,3,0,0],[3,4,0,0],[4,2,1,0],[0,5,1,0],[0,6,1,0],[0,5,1,164],[0,6,1,164],[0,5,1,165],[0,6,1,165],[0,5,1,166],[0,6,1,166],[3,4,1,0],[3,7,1,0],[3,8,1,0],[3,4,1,0],[3,4,1,164],[3,4,1,165]
 ].map(([font,fill,border,fmt])=>'<xf xfId="0" fontId="'+font+'" fillId="'+fill+'" borderId="'+border+'" numFmtId="'+fmt+'" applyAlignment="1" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1"><alignment horizontal="'+(fmt?"right":"right")+'" vertical="center" wrapText="1" readingOrder="2"/></xf>').join("")+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
 const widths=columns.map((c,j)=>'<col min="'+(j+1)+'" max="'+(j+1)+'" width="'+Math.min(55,Math.max(columns.length===1&&!raw?45:16,c.label.length+5,values.reduce((max,v)=>Math.max(max,Math.min(55,v[j].text.length+3)),0)))+'" customWidth="1"/>').join("");
 const merges=!raw&&columns.length>1?'<mergeCells count="4">'+[1,2,3,4].map(n=>'<mergeCell ref="A'+n+':'+last+n+'"/>').join("")+'</mergeCells>':"";
 const sheet='<worksheet xmlns="'+ns+'"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:'+last+data.length+'"/><sheetViews><sheetView rightToLeft="1" showGridLines="0" workbookViewId="0"><pane ySplit="'+head+'" topLeftCell="A'+(head+1)+'" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A'+(head+1)+'" sqref="A'+(head+1)+'"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="24"/><cols>'+widths+'</cols><sheetData>'+data.join("")+'</sheetData><autoFilter ref="A'+head+':'+last+end+'"/>'+merges+'<printOptions horizontalCentered="1"/><pageMargins left="0.3" right="0.3" top="0.45" bottom="0.45" header="0.2" footer="0.2"/><pageSetup paperSize="'+(columns.length>8?8:9)+'" orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;Cصفحه &amp;P از &amp;N</oddFooter></headerFooter></worksheet>';
 const files:Record<string,string>={
 "[Content_Types].xml":'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
 "_rels/.rels":'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
 "xl/workbook.xml":'<workbook xmlns="'+ns+'" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets><sheet name="گزارش" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">\'گزارش\'!$1:$'+head+'</definedName><definedName name="_xlnm.Print_Area" localSheetId="0">\'گزارش\'!$A$1:$'+last+'$'+(end+(raw?0:reportTotals(records,columns).length))+'</definedName></definedNames><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>',
 "xl/_rels/workbook.xml.rels":'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
 "xl/styles.xml":styles,"xl/worksheets/sheet1.xml":sheet
 };
 return zipSync(Object.fromEntries(Object.entries(files).map(([name,value])=>[name,strToU8(header+value)])));
}
