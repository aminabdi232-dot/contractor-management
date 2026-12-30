"use strict";
// Copy only built web assets. Never package a workspace, .env, source map or backup.
const fs = require("node:fs");
const path = require("node:path");
const {assetType, connection} = require("./policy.cjs");
const src = path.resolve(__dirname, "../dist");
const dst = path.resolve(__dirname, "web");
const files = fs.readdirSync(src, {recursive:true}).map(f => f.split(path.sep).join("/")).filter(assetType);
for (const rel of ["index.html","runtime-config.json"]) {
  if (!files.includes(rel)) throw new Error("Build the V2 web client before packaging");
}
const config = JSON.parse(fs.readFileSync(path.join(src,"runtime-config.json"),"utf8"));
connection(config, !process.argv.includes("--dev"));
fs.rmSync(dst, {force:true,recursive:true});
for (const rel of files) {
  const file = path.join(src,rel);
  const target = path.join(dst,rel);
  if (!fs.lstatSync(file).isFile() || !fs.realpathSync(file).startsWith(fs.realpathSync(src)+path.sep))
    throw new Error("Untrusted asset");
  fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.copyFileSync(file,target);
}
console.log("Prepared %d V2 web assets", files.length);
