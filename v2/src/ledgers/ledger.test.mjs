// Run from v2 with node src/ledgers/ledger.test.mjs. No files or backend required.
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import {buildSync} from "esbuild";

async function load(file){
  const built=buildSync({entryPoints:[fileURLToPath(new URL(file,import.meta.url))],platform:"node",bundle:true,format:"esm",write:false});
  return import("data:text/javascript;base64,"+Buffer.from(built.outputFiles[0].text).toString("base64"));
}
const {bindByName,additions,diff,committed}=await load("./register.ts");
const {isConfirmed,calculateBills}=await load("./billMath.ts");
const permissions={contracts:{can_create:true,can_view:true}};
const master={id:"main",parentId:null,internalNo:"A-١۲",projectName:"پروژه مسکونی نمونه",amount:123};
const sub={id:"sub",parentId:"main",internalNo:"A-12-1",projectName:master.projectName};
const project={id:"p",name:"نمونه"};
const linked=bindByName([master,sub],[project],new Map());
assert.equal(linked.get("main"),"p");
assert.equal(bindByName([master],[project,{id:"p2",name:master.projectName}],new Map()).size,0);
assert.equal(bindByName([master,{...sub,projectName:"سایر"}],[project],new Map()).size,0);
assert.equal(bindByName([master],[project],new Map([["main",null]])).get("main"),null);
assert.equal(bindByName([{...master,projectName:"نمونه دو"}],[project],new Map()).size,0);
const existing={...master,id:"db-id",internalNo:"a – 12"};
const imported=additions([existing],[sub,master],permissions);
assert.equal(imported.rows.length,1);
assert.equal(imported.rows[0].parentId,"db-id");
assert.equal(imported.skipped,1);
assert.equal(additions([existing],[{...existing,amount:321}],permissions).conflicts.length,1);
assert.equal(additions([existing],[existing],permissions).conflicts.length,0);
assert.equal(additions([],[master],{}).blocked,1);
assert.throws(()=>additions([existing,{...sub,parentId:"elsewhere"}],[master,sub],permissions));
const saved=committed([],diff([],[master,sub],linked));
assert.deepEqual(diff(saved,[master,sub],linked),[]);
const changed=diff(saved,[master,{...sub,amount:5}],linked);
assert.equal(changed.length,1);
assert.equal(changed[0].revision,1);
assert.equal(changed[0].op,"update");
assert.equal(committed(saved,changed)[1].revision,2);

const bill={block:"A",kind:"work",no:1,notified:"۱۴۰۴/۱/۱",sent:"",start:"",end:"",approved:100,claimed:100,paid:50,materials:20,status:"تأیید کارفرما",paymentDate:"۱۴۰۴/۱/۱"};
assert.equal(isConfirmed(bill),true);
assert.equal(isConfirmed({...bill,status:"تأیید نشد"}),false);
assert.equal(isConfirmed({...bill,formulaApproval:true}),false);
const second={...bill,no:2,paid:10,approved:180,claimed:200,materials:30};
const results=calculateBills([second,bill,{...bill,kind:"adjustment",paid:35}]);
assert.equal(results[1].approvedPeriod,80);
assert.equal(results[1].withoutPeriod,70);
assert.equal(results[1].paidTotal,60);
assert.equal(results[2].paidTotal,35);
assert.equal(calculateBills([bill,{...second,no:3}])[1].approvedPeriod,null);
assert.equal(calculateBills([{...bill,paid:Number.MAX_SAFE_INTEGER},second])[1].paidTotal,null);
console.log("PASS ledger project matching, duplicate conflicts, revision handling, bill periods and totals");
