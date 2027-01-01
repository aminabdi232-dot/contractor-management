"use strict";
const path = require("node:path");

const page = "engineering://desktop/index.html";
const allowedTypes = {
  ".js":"text/javascript", ".mjs":"text/javascript", ".css":"text/css", ".png":"image/png",
  ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".webp":"image/webp",
  ".svg":"image/svg+xml", ".ttf":"font/ttf", ".woff2":"font/woff2",
  ".webmanifest":"application/manifest+json", ".json":"application/json",
  ".html":"text/html", ".txt":"text/plain", ".b64":"text/plain",
  ".pdf":"application/pdf", ".xlsx":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
};

function assetType(file) {
  if (!/^assets\/pdf\.worker\.min-[a-zA-Z0-9_-]+\.m?js$/.test(file) && !/^assets\/(?:cad|estimateMatch)\.worker-[a-zA-Z0-9_-]+\.js$/.test(file) && !["index.html","manifest.webmanifest","icon.svg","brand-icon-32.png","brand-icon-192.png","brand-icon-512.png","brand-mark-32.png","brand-mark-192.png","brand-mark-512.png","runtime-config.json","fonts/OFL.txt"].includes(file)
    && !/^(?:fonts|assets)\/[a-zA-Z0-9_-]+\.(?:js|css|png|jpe?g|webp|svg|ttf|woff2)$/.test(file)
    && !/^price-books\/1404\/(?:index\.json|\d{2,3}\.json\.gz\.b64|documents\/\d{2,3}(?:-catalog)?\.pdf|documents\/\d{2,3}\.xlsx|documents\/regional-94\.pdf)$/.test(file)) return null;
  return allowedTypes[path.posix.extname(file)] || null;
}

function assetPath(url) {
  if (!url.startsWith("engineering://desktop/")) return null;
  const file = url.slice("engineering://desktop/".length);
  return assetType(file) ? file : null;
}

function connection(config, packaged) {
  const {supabaseUrl,publishableKey} = config;
  const url = new URL(supabaseUrl);
  const local = !packaged && ["localhost","127.0.0.1","[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !(local && url.protocol === "http:"))
      || url.username || url.password || url.search || url.hash
      || !/^\/[A-Za-z0-9/_-]*$/.test(url.pathname)) throw new Error("Invalid server URL");
  if (typeof publishableKey !== "string") throw new Error("Missing publishable key");
  if (!/^sb_publishable_[\w-]+$/.test(publishableKey)) {
    const parts = publishableKey.split(".");
    if (parts.length !== 3 || JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")).role !== "anon")
      throw new Error("Only public client keys may be packaged");
  }
  if (Object.keys(config).some(k => k !== "supabaseUrl" && k !== "publishableKey"))
    throw new Error("Unexpected field in public runtime-config.json");
  const wsOrigin = url.origin.replace(/^http/, "ws");
  return {
    api: url.href.replace(/\/$/, ""),
    csp: [
      "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:", "font-src 'self' data:", "manifest-src 'self'",
      "connect-src 'self' " + url.origin + " " + wsOrigin,
      "frame-ancestors 'none'", "form-action 'none'", "base-uri 'none'"
    ].join("; ")
  };
}

function isSignedDocument(api, target) {
  try {
    const url = new URL(target);
    return !url.username && !url.password && url.href.startsWith(api + "/storage/v1/object/sign/")
      && Boolean(url.searchParams.get("token"));
  } catch { return false; }
}

function wordName(name) {
  if (typeof name !== "string") throw new Error("Invalid filename");
  const base = name.replace(/\.docx$/i,"").replace(/[\\/:*?"<>|\x00-\x1f\u202a-\u202e\u2066-\u2069]/g, "-")
    .slice(0,120).trim().replace(/^[.]+|[.]+$/g,"");
  return (!base || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(base) ? "contract" : base) + ".docx";
}

module.exports = {page, assetType, assetPath, connection, isSignedDocument, wordName};
