import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {transformSync} from "esbuild";

// Execute the actual handler with only synthetic Auth and database services.
const source=readFileSync("supabase/functions/invite-company-member/index.ts","utf8");
const {code}=transformSync(source.replace(/^import .*$/gm,""),{loader:"ts",target:"es2022"});
let handle,url,actor,invited,member,page;
const Deno={
  env:{get:key=>key==="APP_INVITATION_REDIRECT_URL"?url:"fixture"},
  serve:fn=>{handle=fn}
};
const createClient=()=>({
  auth:{getUser:async()=>({data:{user:{id:"stub"}}}),admin:{
    listUsers:async opts=>{page=opts.page;return {data:{users:page===1?Array(1000).fill({email:"used@example.invalid"}):[{id:"fixture",email:"member@example.invalid"}]}}},
    inviteUserByEmail:async(email,options)=>{invited=options.redirectTo;return {}}
  }},
  from(table){
    let target=false,write=false;
    const q={eq(name,v){if(name==="user_id"&&v==="fixture")target=true;return q},
      select(){return q},lte(){return q},gt(){return q},update(){return q},
      insert(value){write=true;if(table==="company_memberships")member=value;return q},
      single(){return {data:write?{id:"pending"}:null}},
      maybeSingle(){return {data:table==="company_memberships"&&!target?{role:actor}:null}}
    };return q;
  }
});
new Function("Deno","createClient",code)(Deno,createClient);
const send=(email,role="staff",auth=true)=>handle(new Request("https://server.invalid/",{
  method:"POST",headers:auth?{Authorization:"Bearer fixture"}:{},body:JSON.stringify({company_id:"workspace",email,role})
}));
actor="owner";
assert.equal((await send("new@example.invalid","staff",false)).status,401);
assert.equal((await send("new@example.invalid")).status,503);
url="http://example.invalid/";
assert.equal((await send("new@example.invalid")).status,503);
url="https://example.invalid/apps/v2/";
actor="viewer";
assert.equal((await send("new@example.invalid")).status,403);
actor="company_admin";
assert.equal((await send("new@example.invalid","company_admin")).status,403);
assert.equal(invited,undefined);
actor="owner";
assert.equal((await send("member@example.invalid")).status,200);
assert.equal(page,2);assert.equal(member.user_id,"fixture");assert.equal(invited,undefined);
assert.equal((await send("new@example.invalid")).status,200);
assert.equal(invited,url);
console.log("PASS invitation permissions, pagination and configured redirect (no email sent)");
