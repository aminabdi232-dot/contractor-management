"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {assetPath, assetType, connection, isSignedDocument, page, wordName} = require("./policy.cjs");
const publicConfig = {supabaseUrl:"https://backend.invalid/v2", publishableKey:"sb_publishable_sample"};

test("installer configuration validates against locked builder schema", async () => {
  const {validateConfiguration} = require("app-builder-lib/out/util/config/config");
  await validateConfiguration(require("./package.json").build, {isEnabled:false});
});

test("only packaged assets can be read through the local protocol", () => {
  assert.equal(assetPath(page), "index.html");
  assert.equal(assetType("assets/font-ab_123.woff2"),"font/woff2");
  assert.equal(assetType("runtime-config.json"),"application/json");
  for (const size of [32,192,512]) assert.equal(assetType("brand-mark-"+size+".png"),"image/png");
  assert.equal(assetType("brand-mark-1024.png"),null);
  assert.equal(assetType("price-books/1404/index.json"),"application/json");
  assert.equal(assetType("price-books/1404/11.json.gz.b64"),"text/plain");
  assert.equal(assetType("price-books/1404/documents/11.pdf"),"application/pdf");
  assert.equal(assetType("price-books/1404/documents/regional-94.pdf"),"application/pdf");
  assert.equal(assetType("price-books/1404/documents/16-catalog.pdf"),"application/pdf");
  assert.equal(assetType("price-books/1404/documents/11.xlsx"),"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  assert.equal(assetPath("engineering://desktop/price-books/1404/documents/../../secret.pdf"),null);
  for (const name of ["../main.cjs","assets/../../preload.cjs","../.env","web/.env","assets/x.js.map",
    "assets%2fother.js","./assets/app.js","assets/..\\config.js","other.json","main.cjs","secret.pem"]) {
    assert.equal(assetPath("engineering://desktop/" + name),null);
  }
  assert.equal(assetPath("https://desktop/index.html"),null);
});

test("configuration is public and the release API requires HTTPS", () => {
  const {api,csp} = connection(publicConfig,true);
  assert.equal(api,publicConfig.supabaseUrl);
  assert.ok(csp.includes("connect-src 'self' https://backend.invalid wss://backend.invalid"));
  for (const url of ["https://user:pass@backend.invalid","http://localhost:3000","http://backend.invalid",
                      "https://backend.invalid/#value","file:///tmp","https://backend.invalid/?token=test"]) {
    assert.throws(() => connection({...publicConfig,supabaseUrl:url},true));
  }
  assert.doesNotThrow(() => connection({...publicConfig,supabaseUrl:"http://localhost:54321"},false));
  assert.throws(() => connection({...publicConfig,serviceRole:"forbidden"},true));
  for (const key of ["sb_secret_private", "", "a."+ Buffer.from('{"role":"service_role"}').toString("base64url")+".b"])
    assert.throws(() => connection({...publicConfig,publishableKey:key},true));
});

test("signed attachment downloads must use the configured server and storage path", () => {
  const api = publicConfig.supabaseUrl;
  const signed = api + "/storage/v1/object/sign/bucket/contract.pdf?token=sample";
  assert.ok(isSignedDocument(api,signed));
  for (const url of [signed.split("?")[0],signed.replace("backend.invalid","elsewhere.invalid"),
    signed.replace("/v2/","/other/"),signed.replace("sign/","public/"),"file:///tmp","javascript:void(0)"])
    assert.equal(isSignedDocument(api,url),false);
});

test("word filenames cannot change directory or extension", () => {
  assert.equal(wordName("الحاقیه شماره ۱۲.docx"),"الحاقیه شماره ۱۲.docx");
  assert.equal(wordName("CON.docx"),"contract.docx");
  assert.equal(wordName("contract.exe"),"contract.exe.docx");
  assert.doesNotMatch(wordName("../a/b\\c.docx"),/[\\/]/);
  assert.doesNotMatch(wordName("\u202efoo.docx"),/\u202e/);
});

test("desktop reporting calls the narrow preload contract with bytes and an inert document", async () => {
  const fs = require("node:fs");
  const vm = require("node:vm");
  const ts = require("../node_modules/typescript");
  const calls = [];
  const auth = {getItem:async () => null};
  const source = fs.readFileSync(require.resolve("../src/platform/documents.ts"),"utf8");
  const code = ts.transpile(source,{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS});
  const api = {};
  vm.runInNewContext(code, {exports:api, Uint8Array, window:{engineeringDesktop:{
    auth, saveWord:(name,bytes) => { calls.push(name, Array.from(bytes)); return true; },
    printReport:html => calls.push(html)
  }}});
  assert.equal(api.platformAuthStorage,auth);
  assert.equal(await api.saveDocx(new Blob([new Uint8Array([80,75,3,4])]), "۱۲/۳.docx"),true);
  assert.equal(await api.printReport(async () => "<p>پروژه</p>"),true);
  assert.deepEqual(calls,["۱۲-۳.docx",[80,75,3,4],"<p>پروژه</p>"]);
});
