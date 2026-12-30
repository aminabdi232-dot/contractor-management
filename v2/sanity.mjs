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

const {moduleColors,moduleTheme}=await tested("moduleTheme");
const moduleIDs=[...app.matchAll(/\{\s*id:\s*"([a-z_]+)",\s*title:\s*"[^"]+",\s*desc:/g)].map(m=>m[1]);
assert.deepEqual(Object.keys(moduleColors).sort(),[...moduleIDs].sort());
assert.equal(new Set(Object.values(moduleColors)).size,moduleIDs.length);
for (const id of moduleIDs) {
  const color=moduleTheme(id)["--accent"];
  const [r,g,b]=color.slice(1).match(/../g).map(hex=>{
    const v=parseInt(hex,16)/255;
    return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
  });
  assert(1.05/(.05+.2126*r+.7152*g+.0722*b)>=4.5,id+" has low contrast on module cards");
}
console.log("PASS stable module colors and white text contrast for "+moduleIDs.length+" modules");
const {sourceFacts,displayInteger}=await tested("sourceFacts");
assert.deepEqual(sourceFacts(undefined),[]);
assert.deepEqual(sourceFacts({terms:[null,{}],warnings:"broken"}),[]);
assert.equal(sourceFacts({terms:["الف","ب"]})[0][1],"الف\nب");
assert.equal(displayInteger(1234),"۱٬۲۳۴");
assert.equal(displayInteger(null),"—");
assert(app.includes("delete sourceData.sourcePdf"));
