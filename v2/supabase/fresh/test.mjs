// Only runs against a new in-memory database. No connection URLs or secrets.
import { makeFixture } from "./fixture.mjs";
import assert from "node:assert/strict";
import { freshSQL } from "./build.mjs";
const db = await makeFixture(!process.argv.includes("--minimal-grants"));
const scalar = async (sql,args=[]) => (await db.query(sql,args)).rows[0].v;
const sql=freshSQL();
try {
  await db.exec(sql);
  assert.equal(await scalar("select count(*)::int v from pg_tables where schemaname='public' and rowsecurity"),36);
  assert.equal(await scalar("select count(*)::int v from storage.buckets where not public"),3);
  console.log("PASS clean install, 36 RLS tables, 3 private buckets");
  const uid = n => "00000000-0000-4000-8000-"+String(n).padStart(12,"0");
  const [owner,viewer,external] = [1,2,3].map(uid);
  const asUser = async id => {
    await db.exec("set role authenticated");
    await db.query("select set_config('app.test_uid',$1,false)",[id]);
  };
  const denied = async query => assert.rejects(query, e=>e.code==="42501");
  const count = async table => scalar("select count(*)::int v from "+table);
  for(const user of [owner,viewer,external]){
    await db.query("insert into auth.users values($1,$2)",[user,user+"@example.invalid"]);
  }
  await db.exec("set role anon");
  await denied(db.query("select * from public.companies"));
  await denied(db.query("select * from public.company_contract_templates"));
  await denied(db.query("select * from public.saved_estimates"));
  await denied(db.query("select public.create_company_with_owner('anon')"));
  await asUser(owner);
  const company = await scalar("select public.create_company_with_owner('QA') v");
  await db.query("select public.rename_company_as_owner($1,'QA Team')",[company]);
  assert.equal(await scalar("select name v from public.companies"), "QA Team");
  await denied(db.query("select public.delete_company_as_owner($1)",[company]));
  assert.equal(await scalar("select has_function_privilege('anon','public.delete_company_as_owner(uuid)','execute') v"),false);
  console.log("PASS direct deletion RPC is unavailable to owners and anonymous clients");
  await denied(db.query("truncate public.contracts cascade"));
  await denied(db.query("select * from private.import_restore_points"));
  await denied(db.query("update public.companies set name='outside rpc'"));
  await db.query("update public.companies set project_access_mode='assigned' where id=$1",[company]);
  const templateRows = JSON.stringify([{id:"legal_v1_test",title:"QA",text:"{{موضوع}}",enabled:true}]);
  await db.query("insert into public.company_contract_templates(company_id,contract_type,clauses) values($1,'خرید کالا',$2)",[company,templateRows]);
  await db.query("update public.company_contract_templates set clauses=$2 where company_id=$1 and revision=1",[company,templateRows]);
  assert.equal(await scalar("select revision v from public.company_contract_templates"),2);
  assert.equal(await scalar("select count(*)::int v from public.company_contract_templates"),1);
  await denied(db.query("update public.company_contract_templates set revision=10"));
  await denied(db.query("delete from public.company_contract_templates"));
  const project = name => scalar("insert into public.projects(company_id,name) values($1,$2) returning id v",[company,name]);
  const [one,two] = [await project("One"),await project("Two")];
  const parent = await scalar("insert into public.contracts(company_id,project_id,contract_no,title) values($1,$2,'GHP-405-018','Sample') returning id v",[company,two]);
  const makeEstimate=(project,contract,title)=>scalar("insert into public.saved_estimates(company_id,project_id,contract_id,title,snapshot) values($1,$2,$3,$4,$5) returning id v",[company,project,contract,title,JSON.stringify({version:1})]);
  const estimate=await makeEstimate(one,null,"accessible");await makeEstimate(two,parent,"restricted");await makeEstimate(null,null,"private");
  await denied(makeEstimate(one,parent,"invalid link"));
  assert.equal(await scalar("update public.saved_estimates set title='saved' where id=$1 and revision=1 returning revision v",[estimate]),2);
  assert.equal((await db.query("update public.saved_estimates set title='stale' where id=$1 and revision=1 returning revision",[estimate])).rows.length,0);
  await denied(db.query("update public.saved_estimates set revision=99 where id=$1",[estimate]));
  await denied(db.query("delete from public.saved_estimates where id=$1",[estimate]));
  await db.query("update public.contracts set status='active' where id=$1",[parent]);
  await db.query("update public.contracts set status='active' where id=$1",[parent]);
  await db.query("update public.contracts set status='temporary_handover' where id=$1",[parent]);
  assert.equal(await count("public.contract_status_history"),2);
  assert.equal(await scalar("select previous_status v from public.contract_status_history order by id desc limit 1"),"active");
  await denied(db.query("delete from public.contract_status_history"));
  const number = () => scalar("select public.next_subcontract_no($1,$2,'405') v",[company,parent]);
  assert.equal(await number(),"GHP-405-018-001");
  assert.equal(await number(),"GHP-405-018-002");
  const amendment = await scalar("insert into public.contract_amendments(company_id,contract_id,title,amendment_data) values($1,$2,'Version 1','{}') returning id v",[company,parent]);
  await db.query("update public.contract_amendments set title='Version 2' where id=$1",[amendment]);
  assert.equal(await count("public.contract_amendment_versions"),1);
  const bill=await scalar("insert into public.progress_bills(company_id,project_id,contract_id,deductions) values($1,$2,$3,5) returning id v",[company,two,parent]);
  await db.query("insert into public.progress_bill_items(company_id,progress_bill_id,description,quantity,unit_price) values($1,$2,'Item',4,20)",[company,bill]);
  assert.equal(await scalar("select net_amount::int v from public.progress_bills"),75);
  const imported = await scalar(`insert into public.contracts(company_id,project_id,contract_no,
    internal_no,title,contract_amount,contract_data) values($1,$2,'S-77','GHK-400-1234',
    'Imported',null,'{"reservedNumbers":["GHP-401-1234-999","GHP-401-5678-8000"]}') returning id v`,[company,two]);
  assert.equal(await scalar("select contract_amount v from public.contracts where id=$1",[imported]),null);
  const importedNo = () => scalar("select public.next_subcontract_no($1,$2,'402') v",[company,imported]);
  assert.equal(await importedNo(),"GHP-402-1234-1000");
  const child = await scalar(`insert into public.contracts(company_id,project_id,parent_contract_id,contract_role,
    contract_kind,contract_no,internal_no,title) values($1,$2,$3,'downstream','subcontract',
    'GHP-401-1234-1020','GHP-401-1234-1005','Example') returning id v`,[company,two,imported]);
  assert.equal(await importedNo(),"GHP-402-1234-1021");
  await db.query("update public.contracts set internal_no='GHP-402-1234-1080' where id=$1",[child]);
  assert.equal(await importedNo(),"GHP-402-1234-1081");
  const addBill = id => scalar(`insert into public.progress_bills(company_id,project_id,
    contract_id,gross_amount,claimed_amount,paid_amount,materials_amount,payment_date,deductions,import_data)
    values($1,$2,$3,30,40,12,9,'2025-03-20',null,'{}') returning id v`,[company,two,id]);
  const last = await addBill(parent);
  const other = await addBill(imported);
  assert.equal(await scalar("select net_amount v from public.progress_bills where id=$1",[last]),null);
  const adjustment = await scalar(`insert into public.adjustments(company_id,contract_id,progress_bill_id,
    progress_bill_end_id,index_period,reported_amount,claimed_amount,submission_date,approval_date,import_data)
    values($1,$2,$3,$4,'Range',130.75,150,'2025-04-01','2025-04-02','{}') returning id v`,[company,parent,bill,last]);
  const adjusted = () => scalar("select adjusted_amount::text v from public.adjustments where id=$1",[adjustment]);
  assert.equal(await adjusted(),"130.75");
  await db.query("update public.adjustments set reported_amount=0,base_amount=100,base_index=20,current_index=30 where id=$1",[adjustment]);
  assert.equal(await adjusted(),"0.00");
  await db.query("update public.adjustments set reported_amount=null where id=$1",[adjustment]);
  assert.equal(await adjusted(),"50.00");
  await db.query("update public.adjustments set coefficient=0.95 where id=$1",[adjustment]);
  assert.equal(await adjusted(),"47.50");
  const invalidRange = (query,params) => assert.rejects(db.query(query,params),e=>e.code==="23514");
  await invalidRange("update public.adjustments set progress_bill_end_id=$1 where id=$2",[other,adjustment]);
  await invalidRange("update public.adjustments set contract_id=$1 where id=$2",[imported,adjustment]);
  await invalidRange("update public.adjustments set progress_bill_id=null where id=$1",[adjustment]);
  await invalidRange("update public.progress_bills set contract_id=$1 where id=$2",[imported,last]);
  await invalidRange("insert into public.adjustments(company_id,contract_id,progress_bill_id,progress_bill_end_id,index_period) values($1,$2,$3,$4,'rejected')",[company,parent,other,last]);
  assert.equal(await count("public.adjustments"),1);
  console.log("PASS native amounts, bill ranges, formula fallback and reserved numbering");
  const save = data=>scalar("select public.save_indicator_changes($1,$2) v",[company,JSON.stringify(data)]);
  const entry = {op:"insert",ledger:"contracts",revision:0,entry_key:"C",project_id:two,payload:{id:"C",internalNo:"01"}};
  assert.equal(await save([entry]),1);
  await assert.rejects(save([{...entry,op:"update",revision:1,payload:{id:"C",internalNo:"02"}},{...entry,op:"update",revision:1}]),e=>e.code==="P0001");
  assert.equal(await scalar("select revision v from public.company_indicators"),1);
  console.log("PASS owner bootstrap, naming RPCs, amendment history, bill totals and stale import rollback");
  await db.query("insert into public.company_retirement_requests(company_id,requested_by) values ($1,$2)",[company,owner]);
  assert.equal(await scalar("select cardinality(file_buckets)::int v from public.company_retirement_requests"),3);
  await db.query("insert into public.company_journal(company_id,module,title,project_id) values ($1,'projects','test',$2)",[company,one]);
  await denied(db.query("insert into public.company_history(company_id,owner_id,source_table,source_id,original) values ($1,$2,'test','01','{}')",[company,owner]));
  await db.exec("reset role");
  await db.query("insert into public.company_history(company_id,owner_id,source_table,source_id,original) values ($1,$2,'test','01','{}')",[company,owner]);
  await db.query("insert into public.company_memberships(company_id,user_id,role) values($1,$2,'viewer')",[company,viewer]);
  await db.query("insert into public.project_members(company_id,project_id,user_id) values($1,$2,$3)",[company,one,viewer]);
  await db.query("insert into storage.objects(bucket_id,name) values('contract-amendments',$1),('project-documents',$2),('project-documents',$3)",[company+"/"+amendment+"/signed.pdf",company+"/"+one+"/a/ok.pdf",company+"/"+two+"/b/other.pdf"]);
  await asUser(viewer);
  assert.equal(await count("public.saved_estimates"),1);
  assert.equal(await scalar("select title v from public.saved_estimates"),"saved");
  assert.equal((await db.query("update public.saved_estimates set title='forbidden' returning id")).rows.length,0);
  await denied(makeEstimate(one,null,"forbidden"));
  console.log("PASS estimate scope, link validation, revision conflict, and viewer write denial");
  assert.equal(await count("public.company_contract_templates"),1);
  assert.equal((await db.query("update public.company_contract_templates set clauses=null returning revision")).rows.length,0);
  await denied(db.query("insert into public.company_contract_templates(company_id,contract_type,clauses) values($1,'مشاوره',null)",[company]));
  assert.equal(await count("public.adjustments"),0);
  assert.equal(await count("public.projects"),1);
  assert.equal(await scalar("select name v from public.projects"),"One");
  assert.equal(await count("storage.objects"),1);
  assert.equal(await scalar("select name v from storage.objects"),company+"/"+one+"/a/ok.pdf");
  await denied(db.query("insert into public.company_journal(company_id,module,title) values ($1,'projects','test')",[company]));
  for (const table of ["company_history","company_journal","company_retirement_requests","activity_log","contract_status_history","contracts","contract_amendments","contract_amendment_versions","subcontract_contract_sequences","progress_bills","progress_bill_items","company_indicators"]) {
    assert.equal(await count("public."+table),0,table);
  }
  await denied(db.query("insert into public.projects(company_id,name) values($1,'forbidden')",[company]));
  await asUser(external);
  assert.equal(await count("public.saved_estimates"),0);
  assert.equal(await count("public.company_contract_templates"),0);
  await denied(db.query("insert into public.company_contract_templates(company_id,contract_type,clauses) values($1,'مشاوره',null)",[company]));
  assert.equal(await count("public.companies"),0);
  assert.equal(await count("public.projects"),0);
  assert.equal(await count("storage.objects"),0);
  await assert.rejects(db.query("select public.rename_company_as_owner($1,'invalid')",[company]),e=>e.code==="P0001");
  await asUser(owner);
  assert.equal(await count("public.company_history"),1);
  assert.equal(await count("public.company_journal"),1);
  assert.equal(await count("public.company_retirement_requests"),1);
  await db.query("delete from public.company_retirement_requests where company_id=$1",[company]);
  assert.equal(await count("public.company_retirement_requests"),0);
  assert.equal(await count("public.companies"),1);
  console.log("PASS anonymous, viewer, cross-company, assigned-project and file access checks");
  console.log("PASS owner-only company history and journal, reversible retirement request");
  const context="a".repeat(64),choice="1404:11:020101";
  const feedback=(c,event,value)=>db.query("select public.record_suggestion_choices($1,'quantities',$2)",[c,JSON.stringify([{event,context,choice:value}])]);
  const votes=c=>scalar("select coalesce(sum(votes),0)::int v from public.rank_suggestion_choices($1,'quantities',array[$2]::text[])",[c,context]);
  await feedback(company,"sample-1",choice);await feedback(company,"sample-1",choice);
  assert.equal(await votes(company),1);
  await denied(db.query("select * from private.suggestion_memory"));
  await asUser(viewer);await denied(feedback(company,"sample-2",choice));
  await asUser(external);await denied(votes(company));
  const company2=await scalar("select public.create_company_with_owner('QA learning') v");
  assert.equal(await votes(company2),1);await feedback(company2,"sample-2",choice);
  assert.equal(await votes(company2),2);await feedback(company2,"sample-2",null);
  assert.equal(await votes(company2),1);
  await db.exec("reset role");
  assert.equal(await count("private.suggestion_memory_history"),3);
  assert.equal(await scalar("select count(*)::int v from pg_constraint where contype='f' and conrelid in ('private.suggestion_memory'::regclass,'private.suggestion_memory_history'::regclass)"),0);
  await db.exec("set role anon");await denied(votes(company));
  console.log("PASS cross-company suggestion rankings, idempotency, withdrawal, viewer/anonymous denial, permanent history");

  await db.exec("reset role");
  await assert.rejects(db.exec(sql), /Fresh install refused/);
  await db.exec("rollback");
  assert.equal(await count("public.projects"),2);
  assert.equal(await count("public.company_indicators"),1);
  console.log("PASS repeated install is refused without changing existing data");
} catch(e) {
  console.error(e.message,e.code,e.detail,e.where,e.position && sql.slice(+e.position-90,+e.position+80));
  process.exitCode=1;
} finally { await db.close(); }
