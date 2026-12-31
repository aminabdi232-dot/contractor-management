import {strFromU8,strToU8,unzipSync,zipSync} from "fflate";
import {professionalWorkbook,xml,type ReportColumn} from "./reportWorkbook";
export type EstimateSheet={name:string;columns:ReportColumn[];records:Record<string,unknown>[]};
// Reuse the standard company header, RTL layout, styles, safe cells and printing settings for every worksheet.
export function estimateWorkbook(company:string,title:string,date:string,sheets:EstimateSheet[]){
 if(!sheets.length)throw Error("هیچ کاربرگی برای خروجی وجود ندارد.");
 const parts=sheets.map(s=>unzipSync(professionalWorkbook({company,title:title+" — "+s.name,date,scope:"دفترچه برآورد فهرست بهای ۱۴۰۴",note:["ریز متره","خلاصه متره"].includes(s.name)?"فقط مقادیر؛ بدون قیمت و مبلغ":undefined,columns:s.columns,records:s.records})));
 const result={...parts[0]};
 const header='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',ns="http://schemas.openxmlformats.org/package/2006",office="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
 sheets.forEach((s,i)=>{result["xl/worksheets/sheet"+(i+1)+".xml"]=parts[i]["xl/worksheets/sheet1.xml"]});
 result["xl/workbook.xml"]=strToU8(header+'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="'+office+'"><sheets>'+sheets.map((s,i)=>'<sheet name="'+xml(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join("")+'</sheets></workbook>');
 result["xl/_rels/workbook.xml.rels"]=strToU8(header+'<Relationships xmlns="'+ns+'/relationships">'+sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+office+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join("")+'<Relationship Id="rId'+(sheets.length+1)+'" Type="'+office+'/styles" Target="styles.xml"/></Relationships>');
 result["[Content_Types].xml"]=strToU8(strFromU8(result["[Content_Types].xml"]).replace('</Types>',sheets.slice(1).map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+2)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join("")+'</Types>'));
 return zipSync(result);
}
