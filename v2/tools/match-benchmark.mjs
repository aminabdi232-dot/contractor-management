// All fixtures are synthetic variations of published 1404 catalog descriptions.
// They contain no client files, private data or learned corrections. The calibration
// set and the two acceptance fixtures have disjoint official catalog item identities.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {buildSync} from "esbuild";
const result=buildSync({stdin:{contents:`export {matchOne} from "./src/estimateMatchBatch";export {lineGroup} from "./src/estimateBook";`,resolveDir:process.cwd(),loader:"ts"},platform:"node",bundle:true,format:"esm",write:false});
const {matchOne,lineGroup}=await import("data:text/javascript;base64,"+Buffer.from(result.outputFiles[0].text).toString("base64"));
const decode=file=>JSON.parse(gunzipSync(Buffer.from(readFileSync(file,"utf8"),"base64")));
const disciplines=["11","12","13","21"];
const catalog=disciplines.flatMap(discipline=>decode("public/price-books/1404/"+discipline+".json.gz.b64").map(([code,description,unit,price,page,sheetRow])=>({code,description,unit,price,page,sheetRow,discipline})));
const seen=new Set();
for(const name of ["calibration","original","independent"]){
 const samples=decode("tools/match-fixtures/"+name+".json.gz.b64");
 for(const [d,c] of samples){const key=d+":"+c;assert(!seen.has(key),"Test identity overlap: "+key);seen.add(key);}
 if(name==="calibration"&&!process.env.MATCH_CALIBRATION)continue;
 const request={rows:samples.map(([, ,description,unit,quantity],i)=>({id:String(i),code:"",description,unit,quantity:String(quantity)})),catalog,disciplines,votes:[]};
 let provisional=0,provisionalCorrect=0,high=0,highCorrect=0,suggested=0,none=0,unpriced=0,top1=0,top2=0;
 const groups={};
 const t0=Date.now();
 samples.forEach(([d,c],i)=>{
  const line=matchOne(request,i),group=lineGroup(line);
  assert.equal(line.accepted,false);
  const correct=r=>r?.discipline===d&&r?.code===c;
  const first=line.selected||line.candidates[0]?.row;
  top1+=+correct(first);top2+=+(correct(first)||line.candidates.slice(0,2).some(x=>correct(x.row)));
  if(group==="definite"&&line.matchOrigin==="provisional"){provisional++;provisionalCorrect+=+correct(line.selected)}
  else if(group==="definite"){high++;highCorrect+=+correct(line.selected)}
  else if(group==="suggested")suggested++;
  else if(group==="none")none++;
  else unpriced++;
  groups[d]=(groups[d]||0)+1;
 });
 assert.equal(high+provisional+suggested+none+unpriced,samples.length);
 if(name!=="calibration")assert.deepEqual(Object.values(groups),[100,100,100,100]);
 assert(high/samples.length>=.5,"High confidence coverage below 50%");
 assert(highCorrect/high>=.9,"High confidence precision below 90%");
 assert(none/samples.length<.05,"No-suggestion share not below 5%");
 assert(top1/samples.length>=.95,"First candidate accuracy below 95%");
 assert(top2/samples.length>=.97,"Top-two candidate coverage below 97%");
 console.log("PASS local estimate benchmark",name,{rows:samples.length,provisional,provisionalCorrect,high,highCorrect,suggested,none,unpriced,top1,top2,seconds:(Date.now()-t0)/1000});
}
