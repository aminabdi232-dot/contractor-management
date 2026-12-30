// SQL to stdout only. This command never opens a connection.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
const read = file => readFileSync(new URL(file, import.meta.url), "utf8").replace(/\r\n/g,"\n");
const manifest = read("./manifest.txt").trim().split("\n");
assert(manifest.every(s=>/^migrations\/\d{14}_[a-z0-9_]+\.sql$/.test(s)), "Invalid manifest path");
const versions = manifest.map(path=>path.split("/")[1].slice(0,14));
assert.deepEqual(versions,[...new Set(versions)].sort(),"Check migration order and duplicates");

export function freshSQL() {
  const parts = manifest.map(path => {
    let sql = read("../"+path);
    if (path === "migrations/20261230090000_company_indicators.sql") {
      // The register originally shipped as a standalone transaction.
      assert(/^begin;$/im.test(sql) && /\ncommit;\s*$/i.test(sql));
      sql = sql.replace(/^begin;$/im,"").replace(/\ncommit;\s*$/i,"");
    }
    assert(!/^(?:begin|commit|rollback);/im.test(sql),"Nested transaction in "+path);
    return "-- "+path+"\n"+sql;
  });
  const body = parts.join("\n\n");
  const tableNames = [...new Set([...body.matchAll(/^\s*create table (?:if not exists )?public\.(\w+)/gim)].map(m=>m[1]))];
  const fnNames = [...new Set([...body.matchAll(/^\s*create (?:or replace )?function ((?:public|private)\.\w+)\(/gim)].map(m=>m[1]))];
  assert.equal(tableNames.length,34);
  assert(fnNames.length>=25);
  const list = names => names.map(name => "'"+name+"'").join(",");
  const guard = read("./preflight.sql").replaceAll("@FUNCTIONS@",list(fnNames));
  const grants = read("./access.sql").replaceAll("@TABLES@",list(tableNames)).replaceAll("@FUNCTIONS@",list(fnNames));
  return ["-- For a NEW empty Supabase instance only. Review before executing.","BEGIN;",
    "SET LOCAL search_path = public;","SET LOCAL lock_timeout = '5s';",
    guard,body,grants,"COMMIT;",""].join("\n");
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url))process.stdout.write(freshSQL());
