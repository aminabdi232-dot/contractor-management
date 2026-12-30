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
assert(!app.includes("storage.remove(filePaths"));
console.log("PASS public config, secret rejection, contract rules, no client-side bulk purge");
