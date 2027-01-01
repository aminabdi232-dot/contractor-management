import assert from "node:assert/strict";
import {buildSync} from "esbuild";
import {readFileSync} from "node:fs";
async function tested(file) {
 const result=buildSync({entryPoints:["src/"+file+".ts"],platform:"node",bundle:true,format:"esm",write:false});
 return import("data:text/javascript;base64,"+Buffer.from(result.outputFiles[0].text).toString("base64"));
}
const {contractYear,amountOk,rawAmount,parentMismatch}=await tested('contractRules');
assert.equal(contractYear("ABC-۱۴۰۵-123"),"405");
assert.equal(contractYear("ABC-405-123"),"405");
assert.equal(contractYear("ABC",new Date("2026-12-30T12:00Z")),"405");
assert.equal(rawAmount("۲۸٬۰۰۰"),"28000");
assert(!amountOk("1000000000000000001"));
assert(parentMismatch("abc",{project_id:"x"}));
assert(!parentMismatch("",{project_id:"x"}));
const {validateConfig}=await tested('configValidation');
const config={supabaseUrl:"https://test.invalid/",publishableKey:"sb_publishable_test"};
assert.equal(validateConfig(config).supabaseUrl,"https://test.invalid");
for(const invalid of [{supabaseUrl:"http://test.invalid"},{publishableKey:"sb_secret_test"},{publishableKey:"xx."+Buffer.from('{"role":"service_role"}').toString('base64')+".yy"}])assert.throws(()=>validateConfig({...config,...invalid}));
const app=readFileSync("src/App.tsx","utf8");
assert(!app.includes("delete_company_as_owner"));
const workspace=readFileSync("src/Workspace.tsx","utf8");
assert(!/SiteLedger|company_indicators|دفتر قراردادها|دفتر تعدیل/.test(app+workspace));
for(const key of ["contracts","progress_bills","adjustments"])assert(workspace.includes(key));
assert(app.includes("progress_bill_end_id")&&app.includes("reported_amount")&&app.includes("internal_no"));
assert(!app.includes("storage.remove(filePaths"));
console.log("PASS public config, secret rejection, contract rules, no client-side bulk purge");

const {searchText,asPhone,arrange,collectPages}=await tested("workspaceData");
assert.equal(searchText("راه دسترسي كوهستان ۱۲۳"),searchText("راه دسترسی کوهستان١٢٣"));
assert.equal(asPhone("۰۹۱۲ ۳۴۵ ۶۷۸۹"),"+989123456789");
assert.equal(asPhone("00989123456789"),"+989123456789");
assert.deepEqual(arrange(["a","b","c"],"b","c"),["a","c","b"]);
const records=Array.from({length:1042},(_,i)=>i);
for(const cap of [100,250,500,1000]){
  const loaded=await collectPages(async (start,end)=>({data:records.slice(start,Math.min(end+1,start+cap)),error:null,count:start?null:records.length}));
  assert.deepEqual(loaded,records);
}
await assert.rejects(collectPages(async start=>({data:start?[]:[0],error:null,count:start?null:3})));
const {summarize,displayAmount}=await tested("financialReport");
const totals=summarize([["income","10000000000000000001.03"],["cost","10000000000000000001.01"],["receipt","102.11"],["payment","107.52"],["commitment","1.05"],["receipt","100","draft"],["cost","1","cancelled"]].map(([entry_type,amount,status="registered"])=>({entry_type,amount,status})));
assert.equal(totals.net,2n);
assert.equal(totals.cash,-541n);
assert.equal(displayAmount(totals.cash),"−۵٫۴۱");
assert.equal(totals.commitment,105n);
console.log("PASS Persian lookup, phone, ordering, pagination across server caps and exact financial reporting");
await import("./forms.test.mjs");
await import("./src/ledgers/ledger.test.mjs");
await import("./invite.test.mjs");

const {palettes,paletteFor,columnCount,columnThemes,moduleAccents}=await tested("moduleTheme");
const luminosity=hex=>{
  const [r,g,b]=hex.slice(1).match(/../g).map(pair=>{
    const v=parseInt(pair,16)/255;
    return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
  });
  return .05+.2126*r+.7152*g+.0722*b;
};
assert.equal(paletteFor("unknown"),palettes[0]);
for(const palette of palettes){
  for(const [accent,tint] of palette.columns){
    assert(luminosity(tint)/luminosity("#405367")>=4.5);
    assert(luminosity("#ffffff")/luminosity(accent)>=4.5);
  }
  const list=Object.keys(moduleAccents);
  const original=columnThemes(palette,6,list,list);
  assert.equal(new Set(list.map(id=>original.style(id)["--accent"])).size,list.length);
  for(const id of list){
    const accent=original.style(id)["--accent"],tint=original.style(id)["--tint"];
    assert(luminosity("#ffffff")/luminosity(accent)>=4.5,id+" accent contrast");
    assert(luminosity(tint)/luminosity("#405367")>=4.5,id+" tint contrast");
  }
  for(const width of [320,599,600,789,790,960,961,1239,1240,1519,1520,1920]){
    const count=columnCount(width);
    const visible=list.slice(1).reverse();
    const t=columnThemes(palette,count,visible,list);
    visible.forEach((id,i)=>{
      assert.deepEqual(t.style(id),original.style(id));
      assert.equal(t.column(id),i%count);
      assert.equal(t.shell(id)["--accent"],t.style(id)["--accent"]);
    });
    assert.deepEqual(t.style(list[0]),original.style(list[0]));
    assert.deepEqual(columnThemes(palette,count,visible,visible).style(list[0]),original.style(list[0]));
  }
}
{
 const {paintKey,readPaint}=await tested("moduleTheme");
 const amin=paletteFor("amin");
 assert.equal(amin.id,"amin");
 assert.notEqual(paintKey("amin","projects"),paintKey("coast","projects"));
 assert.equal(readPaint('{"color":"red","strength":1}'),undefined);
 const base=columnThemes(amin,4,[],[]);
 for(const color of ["#ffffff","#ffff00","#000000","#c49b43","#006560"]){
  const paint=readPaint(JSON.stringify({color,strength:85}));
  const custom=columnThemes(amin,4,[],[],id=>id==="projects"||id==="background"?paint:undefined);
  const card=custom.style("projects");
  assert.equal(card["--pigment"],color);
  assert(luminosity("#ffffff")/luminosity(card["--accent"])>=4.5);
  assert.notEqual(custom.shell()["--paper"],base.shell()["--paper"]);
  assert.equal(custom.style("entities")["--accent"],base.style("entities")["--accent"]);
  for(const k of ["--sheet","--sheet-selected","--tint"]){
   assert.equal(custom.shell("projects")[k],card[k]);
   assert.notEqual(card[k],base.style("projects")[k]);
  }
 }
}
console.log("PASS stable module palettes across screen sizes, reorder, visibility and label contrast");
const {sourceFacts,displayInteger}=await tested("sourceFacts");
assert.deepEqual(sourceFacts(undefined),[]);
assert.deepEqual(sourceFacts({terms:[null,{}],warnings:"broken"}),[]);
assert.equal(sourceFacts({terms:["الف","ب"]})[0][1],"الف\nب");
assert.equal(displayInteger(1234),"۱٬۲۳۴");
assert.equal(displayInteger(null),"—");
assert(app.includes("delete sourceData.sourcePdf"));
const linkedFacts=sourceFacts({
  participants:[{name:"نمونه",role:"مشاور",representatives:[{name:"نماینده",title:"مدیر"}]}],
  pricing:{lineCount:3,subtotal:5000,coefficient:1.2,contractTotal:6000},
  breakdown:[{title:"تجهیز",percent:2.5}]
}).map(([,value])=>value).join("\n");
for(const v of ["نمونه","نماینده","۵٬۰۰۰","۶٬۰۰۰","۱٫۲","۲٫۵٪"])assert(linkedFacts.includes(v));
assert.deepEqual(sourceFacts({participants:[null],breakdown:[{}],pricing:{}}),[]);
const {contractReference}=await tested("contractPresentation");
assert.equal(contractReference({contract_no:"163",internal_no:"GHK-404-163",title:"موضوع کامل"}),"163 · GHK-404-163 · اسکلت و سفتکاری B1");
assert.equal(contractReference({contract_no:"123",internal_no:"123",title:"نمونه"}),"123 · نمونه");
const {workbook,reportTotals}=await tested("reportWorkbook");
const {unzipSync,strFromU8}=await import("fflate");
const xlsx=unzipSync(workbook([["فرین گستر فهام"],["=1+1","<&",42]]));
const sheet=strFromU8(xlsx["xl/worksheets/sheet1.xml"]);
assert(sheet.includes("rightToLeft")&&sheet.includes('t="inlineStr"')&&sheet.includes("=1+1")&&sheet.includes("&lt;&amp;")&&sheet.includes("<v>42</v>"));
assert(!sheet.includes("<f>"));
assert.deepEqual(reportTotals([{amount:"10000000000000000001.03",currency:"IRR"},{amount:"-1.03",currency:"IRR"},{amount:"10",currency:"USD"}],[{key:"amount",label:"مبلغ",amount:true,raw:r=>r.amount,value:r=>r.amount}]),[["مبلغ (IRR)","10000000000000000000.00"],["مبلغ (USD)","10.00"]]);
console.log("PASS short contract references, formula-safe RTL XLSX and exact per-currency totals");
const {professionalWorkbook,displayMoney,wholeRial,reportCell}=await tested("reportWorkbook");
const money={key:"amount",label:"مبلغ",amount:true,raw:r=>r.amount,value:r=>String(r.amount),currency:r=>r.currency};
const title={key:"title",label:"موضوع",value:r=>r.title};
const sample=[{title:"=1+1",amount:"1234.00",currency:"IRR"},{title:"نمونه",amount:"2000.00",currency:"IRR"}];
const reportOpts={company:"فرین گستر فهام",title:"قراردادها",date:"۱۴۰۵/۱۰/۰۹",scope:"نتیجه فیلتر",columns:[title,money],records:sample};
const styled=unzipSync(professionalWorkbook(reportOpts));
const styledSheet=strFromU8(styled["xl/worksheets/sheet1.xml"]);
assert(styledSheet.includes('rightToLeft="1"')&&styledSheet.includes('ySplit="5"')&&styledSheet.includes('autoFilter ref="A5:B7"')&&styledSheet.includes('<f>SUM(B6:B7)</f>')&&styledSheet.includes("=1+1"));
assert(strFromU8(styled["xl/styles.xml"]).includes('formatCode="#,##0;'));
assert(strFromU8(styled["xl/workbook.xml"]).includes("_xlnm.Print_Titles"));
const mixed=strFromU8(unzipSync(professionalWorkbook({...reportOpts,records:[...sample,{title:"ارزی",amount:"10.25",currency:"USD"},{title:"دقیق",amount:"10000000000000000001.00",currency:"IRR"}]}))["xl/worksheets/sheet1.xml"]);
assert(!mixed.includes("<f>SUM")&&mixed.includes("10000000000000000001")&&mixed.includes("10.25"));
const raw=strFromU8(unzipSync(professionalWorkbook({...reportOpts,raw:true}))["xl/worksheets/sheet1.xml"]);
assert(raw.includes('ySplit="1"')&&!raw.includes("فرین گستر فهام"));
assert.equal(displayMoney("1234.00","IRR"),"۱٬۲۳۴");assert.equal(displayMoney("1234.25","USD"),"۱٬۲۳۴٫۲۵");
assert.equal(wholeRial("999999999999999999.50"),"1000000000000000000");
assert.equal(reportCell(money,sample[0]),"۱٬۲۳۴");
console.log("PASS styled RTL workbook, safe data, totals, integer rial and raw variant");

const {contractTypes,legalProfile,newLegalTerms,generateLegalArticles,legalTemplateValues,renderTemplateClauses,upgradeCompanyTemplate,storedLegalRevision,validTemplateClauses,isLegalArticle,legalReviewMissing}=await tested("contractLegalTemplates");
assert.equal(contractTypes.length,17);
const grouping=await tested("contractTypeSelection");
const vehicleKeys=grouping.vehicleSubtypes.map(t=>t.key);
assert.equal(vehicleKeys.length,6);
assert(vehicleKeys.every(t=>contractTypes.includes(t)));
const families=grouping.contractFamilies(contractTypes);
assert.equal(families.length,12);
assert.equal(families.filter(t=>t===grouping.vehicleFamily).length,1);
assert(vehicleKeys.every(t=>grouping.contractFamily(t)===grouping.vehicleFamily&&grouping.concreteContractType(grouping.vehicleFamily,t)===t));
assert.equal(grouping.concreteContractType(grouping.vehicleFamily,"خرید کالا"),"تأمین خودرو در اختیار");
assert.equal(grouping.concreteContractType("خرید کالا","اجاره آمبولانس"),"خرید کالا");
assert.deepEqual(grouping.contractFamilies(["اجاره آمبولانس","خرید کالا","اجاره ماشین‌آلات"]),[grouping.vehicleFamily,"خرید کالا"]);
assert.equal(new Set(vehicleKeys.map(t=>legalProfile(t).title)).size,6);
assert.equal(new Set(vehicleKeys.map(t=>grouping.contractTypeDisplay(t))).size,6);
console.log("PASS vehicle family unifies six existing keys with independent templates and stable historical type identifiers");

const templateBodies=new Set();
for(const type of contractTypes){
 const f={contract_type:type,title:"عنوان آزمایشی",scope:"شرح آزمایشی",location:"کارگاه نمونه",amount:"1234",currency:"IRR",sign_date:"2026-01-01",start_date:"2026-01-02",end_date:"2026-01-03",duration:"۲ روز",vat_mode:"طبق شمول قانونی",description:"",employer_name:"شرکت نمونه",contractor_name:"طرف نمونه",...newLegalTerms(type)};
 const fmt={amount:"۱٬۲۳۴",currency:"ریال",sign:"۱۴۰۴/۱۰/۱۱",start:"۱۴۰۴/۱۰/۱۲",end:"۱۴۰۴/۱۰/۱۳"};
 const ctx={projectName:"پروژه نمونه",employer:{national_id:"12345678901"},counterparty:{national_id:"0123456789"}};
 const articles=generateLegalArticles(f,ctx,fmt);
 const editable=generateLegalArticles(f,ctx,fmt,true).map(({id,title,text,enabled})=>({id,title,text,enabled}));
 assert(validTemplateClauses(editable));
 assert.deepEqual(renderTemplateClauses(editable,legalTemplateValues(f,ctx,fmt)).map(x=>x.text),articles.map(x=>x.text));
 const tailored=editable.map(a=>a.id==="legal_v1_subject"?{...a,text:a.text+"\nشرط شرکت: {{موضوع}} — {{مبلغ}}"}:a);
 const rendered=renderTemplateClauses(tailored,legalTemplateValues({...f,title:"موضوع تازه"},ctx,{...fmt,amount:"۹٬۹۹۹"}));
 assert(rendered.find(a=>a.id==="legal_v1_subject").text.includes("شرط شرکت: موضوع تازه — ۹٬۹۹۹"));
 assert(!validTemplateClauses(editable.map(a=>({...a,enabled:false}))));
 assert(!validTemplateClauses([...editable,editable[0]]));
 const regulated=["اجرایی","دستمزدی","تهیه و اجرا","EPC","پیمان با شرایط عمومی"].includes(type);
 assert.equal(articles.length,regulated?29:28,type);
 assert(articles.find(a=>a.id==="legal_v1_seller").title.startsWith("تعهدات عمومی"));
 assert(articles.find(a=>a.id==="legal_v1_seller_specific").title.startsWith("تعهدات اختصاصی"));
 assert(articles.find(a=>a.id==="legal_v1_private").text.includes("شرایط خصوصی"));
 assert.equal(articles.find(a=>a.id==="legal_v1_subject").title,"موضوع و محدوده قرارداد");
 assert(!articles.some(a=>a.title.includes("ماهیت")||a.text.includes("ماهیت حقوقی")));
 const old=generateLegalArticles(f,ctx,fmt,true,1).map(({id,title,text,enabled})=>({id,title,text,enabled}));
 assert.equal(old.length,26);
 const customized=old.map(a=>a.id==="legal_v1_subject"?{...a,title:"عنوان شخصی",text:a.text+"\nشرط شخصی قبلی"}:a);
 const upgraded=upgradeCompanyTemplate(f,fmt,customized);
 assert.equal(upgraded.length,articles.length);
 assert(upgraded.find(a=>a.id==="legal_v1_subject").text.includes("شرط شخصی قبلی"));
 assert.equal(upgraded.find(a=>a.id==="legal_v1_subject").title,"عنوان شخصی");
 assert.deepEqual(upgradeCompanyTemplate(f,fmt,upgraded),upgraded);
 const old2=generateLegalArticles(f,ctx,fmt,true,2).map(({id,title,text,enabled})=>({id,title,text,enabled}));
 assert(old2.find(a=>a.id==="legal_v1_subject").text.includes("ماهیت حقوقی"));
 const revised2=upgradeCompanyTemplate(f,fmt,old2);
 assert.deepEqual(revised2,editable);
 const changed2=old2.map(a=>a.id==="legal_v1_subject"?{...a,text:a.text+"\nشرح اختصاصی شرکت"}:a.id==="legal_v1_seller"?{...a,text:a.text+"\nتعهد ویژه شرکت",enabled:false}:a);
 const updated2=upgradeCompanyTemplate(f,fmt,changed2);
 assert(!updated2.find(a=>a.id==="legal_v1_subject").text.includes("ماهیت حقوقی"));
 assert(updated2.find(a=>a.id==="legal_v1_subject").text.includes("شرح اختصاصی شرکت"));
 assert(updated2.find(a=>a.id==="legal_v1_seller").text.includes("تعهد ویژه شرکت"));
 assert.equal(updated2.find(a=>a.id==="legal_v1_seller").enabled,false);
 assert.equal(storedLegalRevision({legalContentRevision:2}),2);
 assert.equal(storedLegalRevision({legalContentRevision:3}),3);
 assert.equal(storedLegalRevision({legalContentRevision:4}),4);
 const old3=generateLegalArticles(f,ctx,fmt,true,3).map(({id,title,text,enabled})=>({id,title,text,enabled}));
 assert.deepEqual(upgradeCompanyTemplate(f,fmt,old3),editable);
 assert.equal(storedLegalRevision({articles:old2}),2);
 if(["اجرایی","دستمزدی","تهیه و اجرا"].includes(type)){
  const priv=articles.find(a=>a.id==="legal_v1_private").text;
  assert(priv.includes("ماده ۱۸")&&priv.includes("ماده ۲۹")&&priv.includes("ماده ۴۷")&&priv.includes("ماده ۵۰"));
  assert(articles.find(a=>a.id==="legal_v1_regulatory").text.includes("۱۴۰۵/۴۳۷۵۴۳"));
 }
 if(type==="خرید کالا"){
  const book=generateLegalArticles({...f,title:"خرید کتاب"},ctx,fmt).find(a=>a.id==="legal_v1_seller_specific").text;
  const steel=generateLegalArticles({...f,title:"خرید آهن"},ctx,fmt).find(a=>a.id==="legal_v1_seller_specific").text;
  assert(book.includes("شابک")&&!book.includes("شماره ذوب"));
  assert(steel.includes("شماره ذوب")&&!steel.includes("شابک"));
  assert(generateLegalArticles({...f,specific_obligations:"شرط اختصاصی کاربر",title:"خرید آهن"},ctx,fmt).find(a=>a.id==="legal_v1_seller_specific").text.includes("شرط اختصاصی کاربر"));
 }
 assert.equal(new Set(articles.map(a=>a.id)).size,articles.length);
 assert(articles.every(a=>a.enabled&&isLegalArticle(a)&&a.defaultText===a.text&&a.text.length>50));
 const text=articles.map(a=>a.title+"\n"+a.text).join("\n");
 templateBodies.add(text);
 assert(text.includes("شرکت نمونه")&&text.includes("12345678901")&&text.includes("پروژه نمونه")&&text.includes("۱٬۲۳۴"));
 assert(text.includes("ماده ۳۸")&&text.includes("در موارد مشمول")&&text.includes("وجه التزام")&&text.includes("تضمین")&&text.includes("پیوست 3"));
 assert(!newLegalTerms(type).advance_percent&&!newLegalTerms(type).retention_percent&&!newLegalTerms(type).insurance_percent);
 assert(legalReviewMissing(f).includes("وجه التزام (یا عدم توافق)"));
 if(type==="خرید کالا"){assert.equal(legalProfile(type).seller,"فروشنده");assert.equal(legalProfile(type).buyer,"خریدار");assert(text.includes("قیمت کالا")&&text.includes("مرجوعی")&&!text.includes("تجهیز و جمع‌آوری کارگاه"));}
 if(type==="اجاره ماشین‌آلات")assert(text.includes("موجر")&&text.includes("ساعت‌شمار")&&text.includes("مدت معین"));
 if(type==="مدیریت پیمان")assert(text.includes("وجوه امانی")&&text.includes("حدود اختیار"));
 if(type==="EPC")assert(text.includes("آزمون عملکرد")&&text.includes("طراحی پیمانکار"));
}
assert.equal(templateBodies.size,17);assert(!isLegalArticle({id:"article_1"}));assert(!isLegalArticle(null));
console.log("PASS 17 plain-language templates without legal-nature classification; role-specific obligations, private terms, preserved revision 1/2 and custom edits");

const tp=await tested("tenderPolicy");
const thresholds={basis:"approved test",small:"100",medium:"1000",major:"5000"};
for(const [amount,category] of [[100,"small"],[101,"medium"],[1000,"medium"],[1001,"major"],[5001,"large"],[0,""],[1.5,""]])assert.equal(tp.classify(amount,thresholds),category);
assert(!tp.validThresholds({...thresholds,major:"999"}));
const governed={...tp.blankPolicy("regulated"),thresholds,confirmed:true,method:"few-quotes",requesting_unit:"unit",request_reference:"ref",estimate_reference:"estimate",budget_reference:"budget",request_approval:"approval",justification:"reason"};
const base={estimated_amount:"500",scope_summary:"scope",tender_type:"price_inquiry"};
assert.deepEqual(tp.policyErrors(governed,base,"issuing"),[]);
assert(tp.policyErrors({...governed,confirmed:false},base,"issuing").length>0);
const steps=tp.issuingPolicySteps(governed,500),one={policy_less_quotes:true};
assert(!tp.stageUnlocked(steps,1,{}));assert(tp.stageUnlocked(steps,1,one));assert(!tp.statusAllowed("awarded","issuing",steps,one));
const all=Object.fromEntries(steps.flatMap(s=>s.tasks).map(t=>[t.id,true]));assert(tp.statusAllowed("completed","issuing",steps,all));
const pub={...governed,method:"public",evaluation:"two",work_type:"construction-domestic",notice_date:"2026-12-01"};
assert(tp.policyErrors(pub,{...base,estimated_amount:"2000",submission_deadline:"2026-12-04"},"issuing").length>0);
const tasks=tp.issuingPolicySteps(pub,6000).flatMap(s=>s.tasks.map(t=>t.id));assert(tasks.indexOf("policy_technical")<tasks.indexOf("policy_prices"));assert(tasks.includes("policy_board"));
assert.deepEqual(tp.policyErrors(tp.blankPolicy("free"),{tender_type:"limited"},"issuing"),[]);
assert.equal(tp.regimeFor({workflow_data:{}}),"legacy");
console.log("PASS tender policy thresholds, mandatory intake, ordered gates, status gates, free and legacy paths");

const ts=await tested("tenderSettings");
const configured=ts.normalizeSettings({thresholds:{basis:"approved",small:100,medium:1000,major:5000},transaction_policy_confirmed:true,regulation_text:"stored policy",signatories:[{name:"A",title:"CEO",authority:"joint"}],commission_members:[{name:"B",title:"Chair",voting:true,present:true}],other_existing:"keep"},"revision-1");
assert(ts.settingsReady(configured));
const snap=ts.fillCompanyPolicy(tp.blankPolicy("regulated"),configured);
assert.equal(snap.configuration.revision,"revision-1");
assert.equal(snap.configuration.regulation_text,"stored policy");
assert.equal(snap.configuration.commission_members[0].present,false);
assert.equal(snap.configuration.signatories[0].name,"A");
assert.equal(tp.recommendedMethod(tp.classify("1,001",snap.thresholds)),"public");
assert.equal(tp.recommendedMethod(tp.classify("۱۵۰",snap.thresholds)),"quotes");
assert.equal(tp.recommendedMethod(tp.classify("100",snap.thresholds)),"invoice");
assert(!ts.settingsReady(ts.normalizeSettings({thresholds:configured.thresholds})));
const changed=ts.serializeSettings({...configured,regulation_text:"new policy"},{old_field:true},"revision-2");
assert(changed.old_field);
assert.equal(changed.regulation_text,"new policy");
assert.equal(snap.configuration.regulation_text,"stored policy");
assert.equal(ts.normalizeSettings(changed).signatories[0].name,"A");
console.log("PASS persistent tender company settings, amount-based method recommendation, historical policy snapshot and preservation of existing settings");

const {digits,unitKey,matchesCode,amount,suggest,directRate,parseDelimited,measurementRows,localPriceDocument}=await tested("priceBooks");
const {gunzipSync}=await import("node:zlib");
const bookIndex=JSON.parse(readFileSync("public/price-books/1404/index.json","utf8"));
assert.equal(bookIndex.length,33);
const {createHash}=await import("node:crypto");
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
assert(!/https?:\/\//i.test(JSON.stringify(bookIndex)));
assert.equal(bookIndex.filter(b=>b.pdfKind==="official").length,14);
assert.equal(bookIndex.filter(b=>b.pdfKind==="catalog").length,19);
assert.equal(bookIndex.filter(b=>b.xlsxFile).length,32);
for(const b of bookIndex){
 const pdf=readFileSync("public/price-books/1404/documents/"+b.pdfFile);
 assert(pdf.subarray(0,4).toString()==="%PDF");assert.equal(sha(pdf),b.documentSha256);
 assert.equal(localPriceDocument({...b,pdfFile:"https://external.invalid/test.pdf"},"pdf"),null);
 if(b.xlsxFile){const xlsx=readFileSync("public/price-books/1404/documents/"+b.xlsxFile);assert.equal(xlsx.subarray(0,2).toString(),"PK");assert.equal(sha(xlsx),b.xlsxDocumentSha256);}
}
console.log("PASS 33 same-origin PDFs and 32 XLSX documents; checksum verification; external URI rejected; generated reports labeled");
let checkedRows=0,checkedPrices=0;
for(const b of bookIndex){
 assert.equal(b.status,"available");
 const rows=JSON.parse(gunzipSync(Buffer.from(readFileSync("public/price-books/1404/"+b.file,"utf8"),"base64")));
 assert.equal(rows.length,b.count);assert.equal(rows.filter(r=>r[3]!=null).length,b.priced);
 assert.equal(new Set(rows.map(r=>r[0])).size,b.count);
 for(const r of rows){assert(/^\d{6}$/.test(r[0]));assert(r[1]);assert(r[3]===null||/^-?\d+(?:\.\d+)?$/.test(r[3]));assert(r[4]||r[5]);}
 checkedRows+=rows.length;checkedPrices+=b.priced;
}
assert.equal(checkedRows,23545);assert.equal(checkedPrices,19963);
const building=bookIndex.find(b=>b.code==="11"),catalog=JSON.parse(gunzipSync(Buffer.from(readFileSync("public/price-books/1404/"+building.file,"utf8"),"base64"))).map(([code,description,unit,price,page,sheetRow])=>({code,description,unit,price,page,sheetRow,discipline:"11"}));
assert.equal(digits("۰۲۰۱۰۱"),"020101");assert(matchesCode("۲۰۱۰۱","020101"));assert.equal(unitKey("m³"),"مترمکعب");
assert.equal(catalog.find(r=>r.code==="020101").price,"1774000");
assert.equal(catalog.find(r=>r.code==="020105").price,null);
assert.equal(amount("۲٫۵","1774000"),4435000n);
assert.equal(amount("0.5","-3"),-2n);assert.equal(amount("0","100"),null);
const priceSample={id:"m1",code:"۰۲۰۱۰۱",description:"لجن‌برداری",unit:"متر مکعب",quantity:"۲٫۵"};
assert.equal(suggest(priceSample,catalog)[0].row.code,"020101");assert.equal(suggest({...priceSample,unit:"کیلوگرم"},catalog).some(c=>c.row.code==="020101"),false);
assert.equal(directRate({...catalog[0],unit:"درصد",price:"1.2"}),false);
assert.equal(measurementRows(parseDelimited("شرح\tواحد\tمقدار\tشماره ردیف\nلجن برداری\tمتر مکعب\t۲٫۵\t۰۲۰۱۰۱"))[0].quantity,"2.5");
console.log("PASS 33 price books, 23,545 unique rows, exact priceSample, Persian units/row code, signed fixed-point totals, no unpriced/percentage estimation");

const eb=await tested("estimateBook");
assert.equal(eb.regions.length,1080);
assert.equal(new Set(eb.regions.map(r=>r[0])).size,31);
const mohammadiyeh=eb.regions.find(r=>r[0]==="قزوین"&&r[2]==="محمدیه");
assert.equal(mohammadiyeh[3],"1.03");
assert.equal(mohammadiyeh[4],"1.07");
assert.equal(eb.floorFactor("100","100",["100","100"],["100"]),"1.0080");
assert.equal(eb.floorFactor("0","0",[],[]),null);
assert.equal(eb.multiply(100n,"1.30","1.03","1.01"),135n);
assert.equal(eb.percentage(10000n,"4"),400n);
assert.equal(eb.defaultFactors("11","private","tender",mohammadiyeh,"1").overhead,"1.41");
assert.equal(eb.defaultFactors("23","public","exception",undefined,"1").overhead,"1.10");
assert.equal(eb.defaultFactors("81","public","tender",undefined,"1").overhead,"");
const priceRow=catalog.find(r=>r.code==="020101");
const demoLines=[{...priceSample,id:"a",quantity:"2.5",selected:priceRow,accepted:true,candidates:[]},{...priceSample,id:"b",quantity:"0.125",selected:priceRow,accepted:true,candidates:[]}];
const summary=eb.summarize(demoLines);
assert.equal(summary.length,1);assert.equal(summary[0].quantity,"2.625");assert.equal(summary[0].total,"4656750");
assert.equal(eb.summarize([{...demoLines[0],selected:{...priceRow,discipline:"12"}},...demoLines]).length,2);
assert(!eb.eligible({...demoLines[0],unit:"عدد"}));
assert(!eb.isExecutionRow({...priceRow,code:"990101"}));
assert(!eb.isExecutionRow({...priceRow,code:"410101"}));
const cfg={...eb.initialSettings(),regionIndex:eb.regions.indexOf(mohammadiyeh),equipment:{"11":{mode:"percent",value:"4",note:""}}};
const calc=eb.buildEstimate(summary,cfg);
assert.equal(calc.direct,4656750n);assert.equal(calc.withCoefficients,6235388n);assert.equal(calc.equipment,249416n);assert.equal(calc.total,6484804n);
assert.equal(eb.buildEstimate(summary,{...cfg,overrides:{"11":{overhead:""}}}).total,null);
const solar=(code)=>({...demoLines[0],id:code,quantity:"1",selected:{...priceRow,discipline:"13",code,price:"1000"}});
const solarCalc=eb.buildEstimate(eb.summarize([solar("340101"),solar("340901")]),cfg);
assert.equal(solarCalc.chapters.length,2);
assert.equal(solarCalc.chapters.find(r=>r.kind==="purchase").factors.overhead,"1.14");
assert.equal(solarCalc.chapters.find(r=>r.kind==="purchase").factors.region,"1");
assert.equal(solarCalc.chapters.find(r=>r.kind==="work").factors.region,"1.05");
assert.equal(eb.ruleFor("41").equipmentCap,5);
assert.equal(eb.ruleFor("42").equipmentCap,4);
const power=(code)=>({...demoLines[0],id:code,quantity:"1",selected:{...priceRow,discipline:"85",code,price:"1000"}});
const powerRows=eb.summarize([power("010101"),power("410101")]);
assert.equal(powerRows.length,2);
const powerCfg={...eb.initialSettings(),equipment:{"85":{mode:"percent",value:"15",note:""}}};
const powerCalc=eb.buildEstimate(powerRows,powerCfg);
assert.equal(powerCalc.withCoefficients,2440n);
assert.equal(powerCalc.equipment,195n);
assert.equal(eb.buildEstimate(powerRows,{...powerCfg,powerSupply:"purchase"}).withCoefficients,2300n);
const {estimateWorkbook}=await tested("estimateWorkbook");

const testBook=unzipSync(estimateWorkbook("شرکت","برآورد","۱۴۰۴",[{name:"ریز متره",columns:[{key:"x",label:"ردیف",value:r=>r.x}],records:[{x:"000001"}]},{name:"مالی",columns:[{key:"x",label:"ریال",value:r=>r.x,amount:true,raw:r=>r.x}],records:[{x:"150"}]}]));
assert(strFromU8(testBook["xl/workbook.xml"]).includes('name="مالی"'));
assert(strFromU8(testBook["xl/worksheets/sheet1.xml"]).includes("000001"));
assert(strFromU8(testBook["xl/worksheets/sheet2.xml"]).includes("150"));
console.log("PASS 1080 regional rows; exact quantity grouping, chapter factor exceptions, equipment added once, floor formula and multi-sheet workbook");

// Explicitly referenced extra rates and mobilization rows are handled separately.
const equipmentRow={...priceRow,code:"990101",description:"تجهیز کارگاه",unit:"مقطوع",price:null};
const eqCandidates=eb.measurementCandidates({id:"e",code:"990101",description:"تجهیز کارگاه",unit:"مقطوع",quantity:"1",rate:"1000000"},[equipmentRow],["11"]);
assert.equal(eqCandidates[0].row.price,"1000000");
const eqLine={id:"e",code:"990101",description:"تجهیز کارگاه",unit:"مقطوع",quantity:"1",selected:eqCandidates[0].row,accepted:true,candidates:eqCandidates};
assert(eb.eligible(eqLine));assert(!eb.eligible({...eqLine,selected:equipmentRow}));
const eqBook=eb.buildEstimate(eb.summarize([...demoLines,eqLine]),cfg);
assert.equal(eqBook.equipment,1000000n);assert.equal(eqBook.withCoefficients,6235388n);assert.equal(eqBook.total,7235388n);assert(eqBook.disciplines[0].fromRows);
const related={...priceRow,code:"020201",description:"اضافه‌بها به ردیف ۰۲۰۱۰۱ تا ۰۲۰۱۰۳، در صورت تحقق شرط",unit:"درصد",price:"10"};
const extras=eb.proposeAddons([demoLines[0]],[priceRow,related,equipmentRow]);
assert.equal(extras.length,1);assert.equal(extras[0].rate,"177400");
const fullExtra=eb.addonAtBaseQuantity(extras[0]);
assert(fullExtra&&fullExtra.quantity===demoLines[0].quantity&&!fullExtra.accepted);
assert.equal(eb.addonAtBaseQuantity({...extras[0],unit:"کیلوگرم"}),null);
assert(eb.syncAddonQuantity(fullExtra,demoLines[0],true).accepted);
const extraLine=eb.addonLine(extras[0],"2.5");
assert(extraLine&&eb.eligible(extraLine));assert.equal(eb.summarize([extraLine])[0].total,"443500");
assert.equal(eb.proposeAddons([demoLines[0],extraLine],[priceRow,related]).length,0);
assert.equal(eb.proposeAddons([demoLines[0]],[{...related,description:"اضافه‌بها به ردیف ۰۳۰۱۰۱"}]).length,0);
assert.equal(eb.measurementCandidates({id:"e",code:"990101",description:"تجهیز کارگاه",unit:"مقطوع",quantity:"1"},[equipmentRow],["11"])[0].row.price,null);
console.log("PASS explicit addon references and percentages; unpriced mobilization requires rate, imported mobilization replaces percent/amount without double counting");

const refs=await tested("referenceLibrary");
assert.equal(refs.referenceCategories.length,6);
assert(refs.isReference("reference:indices"));assert(!refs.isReference("civil"));assert(!refs.isReference(null));
assert.equal(refs.referenceFileType("test.PDF",123),"application/pdf");
assert.throws(()=>refs.referenceFileType("test.html",123));
assert.throws(()=>refs.referenceFileType("test.pdf",52428801));
assert.equal(refs.referencePath("co","id","../unsafe.pdf","uuid"),"co/general/id/uuid-.._unsafe.pdf");
assert(app.includes('id==="references"?"documents"'));
console.log("PASS reference categories, private document permission reuse, safe file paths and file limits");

assert(!readFileSync("src/EstimatePanel.tsx","utf8").includes("setView"));
assert(readFileSync("src/ReferencePanel.tsx","utf8").includes("ReferencePriceRows"));
console.log("PASS standalone catalog moved to references; estimate input and data remain");

// Importing a normal multi-discipline measurement worksheet should not treat sequential numbers as official codes.
const repair=await tested("measurementRouting");
const pbRepair=await tested("priceBooks");
const ebRepair=await tested("estimateBook");
const imported=pbRepair.measurementRows([["شرح","واحد","مقدار","شماره ردیف"],["تخریب بتن مسلح","مترمکعب","۴٫۸۵","1"],["نصب فن کویل","دستگاه","24","2"],["کابل کشی مسی ۳×۲٫۵","مترطول","۱۰","3"],["0","0","0","0"]]);
assert.equal(imported.length,3);assert(imported.every(r=>!r.code));assert.deepEqual(repair.inferredDisciplines(imported),["11","12","13"]);assert.equal(imported[0].quantity,"4.85");
const zeroWork=pbRepair.measurementRows([["شرح","واحد","مقدار"],["تخریب بتن مسلح","مترمکعب","0"]]);assert.equal(zeroWork.length,1);assert.equal(zeroWork[0].quantity,"0");
assert(repair.equipmentInput({description:"تامین و تجهیز ساختمان های اداری و دفاتر کار پیمانکار",code:"",unit:"مترمربع"}));
assert(repair.equipmentInput({description:"هزینه برقراری نظام ایمنی و بهداشت HSE",code:"",unit:"مقطوع"}));
const threeCatalogs=bookIndex.filter(b=>["11","12","13"].includes(b.code)).flatMap(b=>JSON.parse(gunzipSync(Buffer.from(readFileSync("public/price-books/1404/"+b.file,"utf8"),"base64"))).map(([code,description,unit,price,page,sheetRow])=>({code,description,unit,price,page,sheetRow,discipline:b.code})));
const demo=imported.map(r=>ebRepair.measurementCandidates(r,threeCatalogs,["11","12","13"]));
assert.equal(demo[0][0].row.code,"010406");assert(demo[1].length&&demo[1].every(c=>c.row.discipline==="12"&&c.row.code.startsWith("21")));assert.equal(pbRepair.defaultCandidate(demo[1]),undefined);
assert(demo[2].length&&demo[2].every(c=>c.row.discipline==="13"));assert.equal(pbRepair.defaultCandidate(demo[2]),undefined);
assert(!pbRepair.matchesCode("1","000001"));
assert.equal(pbRepair.excelNumericText("641.4400000000001"),"641.44");assert.equal(pbRepair.excelNumericText("84.45999999999999"),"84.46");assert.equal(pbRepair.excelNumericText("1.23E+6"),"1230000");assert.equal(pbRepair.excelNumericText("1.23E-4"),"0.000123");
console.log("PASS estimate import: zero footer, sequential identifiers, mixed disciplines, missing specifications, equipment separation");

const wizardPanel=readFileSync("src/EstimatePanel.tsx","utf8"),wizardReview=readFileSync("src/EstimateReview.tsx","utf8"),wizardEditor=readFileSync("src/EstimateRowEditor.tsx","utf8"),wizardTable=readFileSync("src/EstimateTable.tsx","utf8");
assert(wizardPanel.includes("estimate-stage-tabs")&&wizardPanel.includes('setStage("results")'));
assert(wizardReview.includes('result[lineGroup(l)].push(l)')&&wizardReview.includes("onRemoveLine(l.id)"));
assert(wizardEditor.includes("slice(0,2)")&&wizardEditor.includes('aria-label="فصل فهرست بها"')&&wizardEditor.includes("تأیید مقدار و انتخاب ردیف"));
assert(wizardTable.includes("GripVertical")&&wizardTable.includes("عرض ستون "));
console.log("PASS estimate wizard stages, unresolved queue, discipline/chapter editor, explicit widths");
const persistence=await tested("estimatePersistence");
const areaState={ground:"100",basement:"100",upper:"100؛100",lower:"100",upperCount:2,lowerCount:2};
assert.deepEqual(persistence.floorCounts(areaState),{upper:2,lower:2});
assert.equal(eb.floorFactor(areaState.ground,areaState.basement,persistence.floorValues(areaState.upper,2),persistence.floorValues(areaState.lower,1)),"1.0080");
const state={version:1,priceYear:1404,disciplines:["11"],catalogVersions:{"11":"test"},inputs:[priceSample],lines:[{...priceSample,candidates:[],accepted:true,selected:catalog[0]}],review:{...persistence.initialReviewState(),area:areaState},importSource:"synthetic.xlsx",entryMode:"file",stage:"results",manuallySelected:true};
assert.deepEqual(persistence.restoreEstimate(JSON.parse(persistence.snapshotText(state))),state);
assert.throws(()=>persistence.restoreEstimate({version:2}));
console.log("PASS estimate snapshot roundtrip and dynamic floor areas");
assert.equal(pbRepair.defaultCandidate([{row:catalog[0],score:100,reason:"شماره ردیف و واحد یکسان"},{row:catalog[1],score:99,reason:"شباهت شرح و واحد"}]).code,catalog[0].code);
assert.equal(pbRepair.defaultCandidate([{row:catalog[0],score:100,reason:"شماره ردیف و واحد یکسان"},{row:catalog[1],score:100,reason:"شماره ردیف و واحد یکسان"}]),undefined);
assert(readFileSync("src/EstimateRowEditor.tsx","utf8").includes("closeCandidates=reviewCandidates"));
console.log("PASS single confident match; alternatives only for unresolved estimates");
const ticksUi=readFileSync("src/EstimateReview.tsx","utf8"),pickerUi=readFileSync("src/EstimateRowEditor.tsx","utf8");
assert(ticksUi.includes("candidateTicks")&&ticksUi.includes("اعمال پیشنهادهای تیک‌خورده")&&ticksUi.includes("تأیید نهایی جداگانه"));
assert(pickerUi.includes('aria-label="فهرست بها"')&&pickerUi.includes('aria-label="فصل فهرست بها"')&&pickerUi.includes('aria-label="ردیف فهرست بها"')&&pickerUi.includes("اعمال ردیف انتخابی"));
console.log("PASS recommendation ticks and separate book/chapter/row selectors");

// Settings tab defaults use the exact chapter calculation rules; explicit equipment override never doubles the row sum.
assert.equal(eb.regions[eb.findRegion("محمدیه قزوین").i][2],"محمدیه");
assert.equal(eb.regions[eb.findRegion("محمدیه","قزوین").i][0],"قزوین");
assert(eb.specialChapters(["13"]).some(x=>x.id==="13:34:purchase"));
assert.equal(eb.chapterFactors("13","34","purchase",cfg).overhead,"1.14");
assert.equal(eb.chapterFactors("13","34","purchase",{...cfg,chapterOverrides:{"13:34:purchase":{overhead:"1.15"}}}).overhead,"1.15");
assert.equal(eb.buildEstimate(eb.summarize([...demoLines,eqLine]),{...cfg,equipment:{"11":{mode:"amount",value:"1234",note:"",useRows:false}}}).equipment,1234n);
assert.equal(eb.buildEstimate(eb.summarize([...demoLines,eqLine]),{...cfg,equipment:{"11":{mode:"percent",value:"4",note:"",useRows:true}}}).equipment,1000000n);
assert.equal(pbRepair.draftCandidate([{row:catalog[0],score:62,reason:"شباهت شرح و واحد"},{row:catalog[1],score:61,reason:"شباهت شرح و واحد"}]).code,catalog[0].code);
assert.equal(pbRepair.draftCandidate([{row:catalog[0],score:39,reason:"مشخصات عددی متفاوت"}]),undefined);
assert(ticksUi.includes("approveUnresolved")&&ticksUi.includes("estimate-factor-tabs")&&ticksUi.includes("تأیید آیتم‌های صفحه"));
console.log("PASS factor tabs, searchable regions, special chapter defaults and explicit equipment precedence, draft and bulk approval protections");

// Domain-aware ranking must identify the right task without manufacturing prices or converting quantities.
const draftFor=(description,unit)=>{const r={id:"test",description,unit,quantity:"1",code:""};const candidates=ebRepair.measurementCandidates(r,threeCatalogs,["11","12","13"]);return {r,candidates,selected:pbRepair.draftCandidate(candidates)}};
for(const [desc,unit,discipline,expected] of [
 ["تخریب بتن مسلح","مترمکعب","11","010406"],["دیوارچینی بلوک ۲۰ سانتی متر","مترمربع","11","120503"],["فرش کف با سرامیک","مترمربع","11","200321"],["کاشی‌کاری دیوار سرویس ها","مترمربع","11","200121"],["لوله فولادی آتش نشانی قطر ۲½ اینچ","مترطول","12","010107"],["آشکارساز اعلام حریق","دستگاه","13","260601"]]){const {selected,candidates}=draftFor(desc,unit);assert.equal((selected||candidates[0]?.row)?.discipline,discipline,desc);assert.equal((selected||candidates[0]?.row)?.code,expected,desc)}
const pvcReview=draftFor("لوله کشی فاضلاب PVC قطر ۱۱۰","مترطول");assert.equal(pvcReview.selected,undefined);assert(pvcReview.candidates.slice(0,2).some(c=>c.row.code==="030306")&&pvcReview.candidates.slice(0,2).some(c=>c.row.code==="030403"));
const duct=draftFor("ساخت و نصب کانال گالوانیزه","کیلوگرم");assert.equal(duct.selected,undefined);assert(duct.candidates.length&&duct.candidates.every(c=>c.row.unit!=="کیلوگرم"&&c.reason.includes("واحد متفاوت")&&c.row.description.startsWith("کانال هوا")));
assert.equal(draftFor("تابلو برق توزیع","دستگاه").selected,undefined);
assert.equal(draftFor("اضافه‌بهای بتن‌ریزی با پمپ در ارتفاع","مترمکعب").selected,undefined);
const cable4=draftFor("کابل کشی مسی ۴×۶","مترطول");assert(cable4.candidates[0]&&!/نوری|شیلد|زره/.test(cable4.candidates[0].row.description));
const eqPending={...eqLine,selected:{...equipmentRow,price:null},accepted:false};assert(ebRepair.hasMatch(eqPending));assert(!ebRepair.eligible(eqPending));
console.log("PASS semantic task/size/orientation ranking, blocked incompatible units, no invented rate and identified equipment separated from rate entry");
assert.equal(draftFor("تخریب بتن غیر مسلح","مترمکعب").candidates[0]?.row.code,"010405");
assert.equal(draftFor("داربست و عملیات مرتبط با نمای مرتفع","مترمربع").selected,undefined);
assert(draftFor("داربست و عملیات مرتبط با نمای مرتفع","مترمربع").candidates.length>0);
assert.equal(draftFor("دوربین مداربسته","دستگاه").candidates[0]?.row.code,"300101");

// Four mutually exclusive row-review categories preserve financial approval.
const groupedBase={...demoLines[0],selected:priceRow,accepted:false,candidates:[{row:priceRow,score:78,reason:"تطبیق نوع کار"}],matchOrigin:"suggested"};
assert.equal(ebRepair.lineGroup(groupedBase),"suggested");
assert.equal(ebRepair.lineGroup({...groupedBase,accepted:true}),"definite");
assert.equal(ebRepair.lineGroup({...groupedBase,matchOrigin:"exact"}),"definite");
assert.equal(ebRepair.lineGroup({...groupedBase,matchOrigin:"manual"}),"definite");
assert.equal(ebRepair.lineGroup({...groupedBase,matchOrigin:undefined}),"suggested");
assert.equal(ebRepair.lineGroup({...groupedBase,selected:{...priceRow,price:null}}),"unpriced");
assert.equal(ebRepair.lineGroup(eqPending),"unpriced");
assert.equal(ebRepair.lineGroup({...groupedBase,selected:undefined}),"suggested");
assert.equal(ebRepair.lineGroup({...groupedBase,selected:undefined,candidates:[]}),"none");
assert.equal(ebRepair.matchOrigin(priceRow,[{row:priceRow,score:100,reason:"شماره ردیف و واحد یکسان"}]),"exact");
assert.equal(ebRepair.matchOrigin(priceRow,[{row:priceRow,score:100,reason:"شماره ردیف و واحد یکسان"},{row:{...priceRow,discipline:"12"},score:100,reason:"شماره ردیف و واحد یکسان"}]),"suggested");
assert(wizardReview.includes("دسته‌بندی ردیف‌های متره")&&wizardReview.includes("ثبت نرخ"));
console.log("PASS four mutually exclusive review categories, legacy provenance, unpriced rate and separate approval");

const memory=await tested("suggestionRanking");
const learnedInput={id:"memory-test",code:"",description:"کار آزمایشی",unit:"متر",quantity:"2"};
const rowA={code:"020101",discipline:"11",description:"گزینه اول",unit:"متر",price:"100",page:1,sheetRow:null};
const rowB={...rowA,code:"020102",description:"گزینه دوم"};
const rowC={...rowA,code:"020103",unit:"کیلوگرم"};
const votes=new Map([[memory.catalogChoice(rowB),3],[memory.catalogChoice(rowC),99]]);
const ordinary=[{row:rowA,score:65,reason:"similar"}];
assert.equal(memory.learnedCandidates(learnedInput,ordinary,[rowA,rowB,rowC],votes)[0].row.code,rowB.code);
assert.equal(memory.learnedCandidates({...learnedInput,code:rowA.code},ordinary,[rowA,rowB,rowC],votes)[0].row.code,rowA.code);
assert.equal(memory.learnedCandidates(learnedInput,[{...ordinary[0],score:100}],[rowA,rowB,rowC],votes)[0].row.code,rowA.code);
const star={...rowA,code:"02*test",price:"1250",priceSource:"starred",priceBasis:"آنالیز"};
const starLine={...learnedInput,selected:star,candidates:[],accepted:true,matchOrigin:"manual"};
assert.equal(ebRepair.lineGroup(starLine),"definite");
assert.equal(ebRepair.summarize([starLine])[0].total,"2500");
assert.equal(ebRepair.lineGroup({...starLine,selected:{...rowA,price:null},accepted:false}),"unpriced");
console.log("PASS learned catalog choice priority, exact code protection, unit guard, manual star rate and totals");

await import("./tools/match-benchmark.mjs");

process.env.ENFORCE_FIELD="1";process.env.AUDIT_BOOKS="1";await import("./tools/field-benchmark.mjs");

// New price and add-on quantity controls preserve the measured quantity and state.
const custom=ebRepair.customPriceRow(groupedBase,priceRow.discipline,"01");
assert(custom && custom.price==="0" && custom.description===groupedBase.description && custom.priceSource==="starred");
const converted=ebRepair.applyCustomPrice(groupedBase,custom);
assert.equal(converted.quantity,groupedBase.quantity);assert.equal(converted.accepted,false);
assert.equal(ebRepair.customPriceRow(groupedBase,priceRow.discipline,"01","21","شرح جدید").description,"شرح جدید");
assert.equal(ebRepair.customPriceRow(groupedBase,priceRow.discipline,"01","-1"),null);
const addonTest={...converted,id:"addon-test",addonOf:groupedBase.id,quantity:"1",accepted:true};
assert.equal(ebRepair.syncAddonQuantity(addonTest,groupedBase).quantity,groupedBase.quantity);
assert.equal(ebRepair.syncAddonQuantity(addonTest,groupedBase).accepted,false);
assert.equal(ebRepair.syncAddonQuantity(addonTest,{...groupedBase,unit:"کیلوگرم"}).quantity,"1");
console.log("PASS bulk custom price primitives and linked add-on quantity safeguards");
await import("./takeoff.test.mjs");
const {checkMeasurements}=await tested("measurementCheck");
const checkedEntry=measurementRows([["ردیف","ردیف فهرست پیشنهادی","شرح","واحد","مقدار"],["1","010303","لوله","متر","۵٫۵"],["2","010303","لوله","m","5.50"],["3","","بتن","","۰"]]);
assert.equal(checkedEntry[0].code,"010303");
const checkedIssues=checkMeasurements(checkedEntry);
assert.equal(checkedIssues[0].issues.length,0);
assert.equal(checkedIssues[1].duplicate,1);
assert.equal(checkedIssues[2].issues.length,2);
console.log("PASS manual and XLSX quantity checks, optional codes and duplicate warnings");

const serialWithFooter=measurementRows([["شرح","واحد","مقدار","شماره ردیف"],["عملیات اول","عدد","0","1"],["عملیات دوم","عدد","3","2"],["","","",""],["","","","پایان"]]);
assert.equal(serialWithFooter.length,2);
assert(serialWithFooter.every(r=>r.code===""));
const {provisional:allowsReview}=await tested("reviewMatch");
const example={description:"اجرای بتن با مقاومت ۳۰ مگاپاسکال",unit:"مترمکعب",code:"",quantity:"5"};
const option={row:{...priceRow,discipline:"11",code:"080107",description:example.description,unit:example.unit,price:"12000"},score:65,reason:"شرح و واحد",confidence:"review"};
assert(allowsReview(example,option));
assert(!allowsReview({...example,unit:"مترمربع"},option));
assert(!allowsReview({...example,description:"اجرای بتن با مقاومت ۳۵ مگاپاسکال"},option));
assert(!allowsReview({...example,description:"اضافه‌بهای "+example.description},option));
assert.equal(ebRepair.lineGroup({...example,selected:option.row,matchOrigin:"provisional",accepted:false,candidates:[option]}),"definite");
console.log("PASS serial footer, pending matches, unit, numeric and surcharge guards");
