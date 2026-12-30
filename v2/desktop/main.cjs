"use strict";
const {app, BrowserWindow, dialog, ipcMain, protocol, safeStorage, session} = require("electron");
const fs = require("node:fs/promises");
const path = require("node:path");
const {createHash, randomUUID} = require("node:crypto");
const {assetPath, assetType, connection, isSignedDocument, page, wordName} = require("./policy.cjs");

app.enableSandbox();
protocol.registerSchemesAsPrivileged([{
  scheme: "engineering",
  privileges: {standard:true, secure:true, supportFetchAPI:true, corsEnabled:true}
}]);
const base = path.join(__dirname, "web");
const prefs = {
  sandbox:true, contextIsolation:true, nodeIntegration:false, webSecurity:true,
  webviewTag:false, devTools:!app.isPackaged, allowRunningInsecureContent:false
};

function lockWindow(win, signedApi) {
  const view = win.webContents;
  for (const event of ["will-navigate","will-frame-navigate","will-redirect","will-attach-webview"]) {
    view.on(event, e => e.preventDefault());
  }
  view.setWindowOpenHandler(({url}) => {
    // Links in the document panels are short-lived authenticated downloads.
    if (signedApi && isSignedDocument(signedApi, url)) view.downloadURL(url);
    return {action:"deny"};
  });
  const ses = view.session;
  const mayWrite = (sender, permission) => Boolean(signedApi && sender === view &&
    view.getURL() === page && permission === "clipboard-sanitized-write");
  ses.setPermissionCheckHandler(mayWrite);
  ses.setPermissionRequestHandler((sender, permission, done) => done(mayWrite(sender,permission)));
  ses.on("will-download", (event, item) => {
    const source = item.getURL();
    if (!signedApi || (!isSignedDocument(signedApi, source) && !source.startsWith("blob:engineering://desktop/"))) {
      event.preventDefault();
      return;
    }
    item.setSaveDialogOptions({title:"ذخیرهٔ پیوست"});
  });
}

async function printReport(owner, html) {
  if (typeof html !== "string" || Buffer.byteLength(html) > 16 * 1024 * 1024) throw Error("اندازهٔ گزارش معتبر نیست.");
  // A separate in-memory session, no preload, no scripts, no external data.
  const ses = session.fromPartition("v2-print");
  const url = "engineering://report/" + randomUUID();
  ses.protocol.handle("engineering", req => req.url === url ? new Response(html, {
    headers: {
      "Content-Type":"text/html; charset=utf-8",
      "Cache-Control":"no-store",
      "Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:; form-action 'none'; base-uri 'none'"
    }
  }) : new Response(null,{status:404}));
  let printWindow;
  try {
    printWindow = new BrowserWindow({
      parent:owner, show:false, webPreferences:{...prefs, javascript:false, session:ses}
    });
    lockWindow(printWindow);
    await printWindow.loadURL(url);
    const pdf = await printWindow.webContents.printToPDF({preferCSSPageSize:true,printBackground:true,pageSize:"A4"});
    await save(owner, "report.pdf", "pdf", pdf);
  } finally {
    printWindow?.destroy();
    ses.protocol.unhandle("engineering");
    ses.removeAllListeners("will-download");
  }
}

async function save(owner, name, ext, data) {
  const result = await dialog.showSaveDialog(owner,{
    title:"ذخیرهٔ سند", defaultPath:name, filters:[{name:ext.toUpperCase(), extensions:[ext]}]
  });
  if (result.canceled) return false;
  const target = result.filePath;
  if (path.extname(target).toLowerCase() !== "." + ext) throw Error("پسوند انتخاب‌شده معتبر نیست.");
  // Write a complete file first so an interrupted export leaves existing files intact.
  await atomicWrite(target, data);
  return true;
}

async function atomicWrite(file, bytes) {
  const tmp = file + "." + randomUUID() + ".tmp";
  await fs.writeFile(tmp, bytes, {flag:"wx",mode:0o600}).catch(async error => {
    if (error.code !== "EEXIST") await fs.rm(tmp,{force:true});
    throw error;
  });
  try { await fs.rename(tmp, file); }
  finally { await fs.rm(tmp,{force:true}); }
}

function authVault(api, profile) {
  const keyName = "sb-" + new URL(api).hostname.split(".")[0] + "-auth-token";
  const names = [keyName,keyName + "-code-verifier",keyName + "-user"];
  return async (op, key, value) => {
    const i = names.indexOf(key);
    if (i < 0) throw Error("Invalid session key");
    const file = path.join(app.getPath("userData"), profile + "." + i + ".enc");
    if (op === "remove") return fs.rm(file,{force:true});
    if (op === "get") {
      let bytes;
      try { bytes = await fs.readFile(file); }
      catch (error) { if (error.code === "ENOENT") return null; throw error; }
      return (await safeStorage.decryptStringAsync(bytes)).result;
    }
    if (op !== "set" || typeof value !== "string" || Buffer.byteLength(value) > 1024 * 1024) throw Error("Invalid session");
    await atomicWrite(file, await safeStorage.encryptStringAsync(value));
  };
}

async function start() {
  const config = JSON.parse(await fs.readFile(path.join(base,"runtime-config.json"),"utf8"));
  const {api,csp} = connection(config,app.isPackaged);
  const profile = createHash("sha256").update(api).digest("hex");
  if (!(await safeStorage.isAsyncEncryptionAvailable()) ||
     (process.platform === "linux" && safeStorage.getSelectedStorageBackend() === "basic_text"))
    throw Error("ذخیرهٔ امن نشست در این رایانه فعال نیست.");
  const ses = session.fromPartition("persist:v2-" + profile, {cache:false});
  ses.protocol.handle("engineering", async req => {
    const file = assetPath(req.url);
    if (!file || req.method !== "GET") return new Response(null,{status:404});
    try {
      return new Response(await fs.readFile(path.join(base,file)), {
        headers:{
          "Content-Type":assetType(file), "Content-Security-Policy":csp,
          "X-Content-Type-Options":"nosniff", "Cache-Control":"no-store"
        }
      });
    } catch { return new Response(null,{status:404}); }
  });
  const main = new BrowserWindow({
    width:1360,height:900,minWidth:820,minHeight:620,autoHideMenuBar:true,
    webPreferences:{...prefs, session:ses, preload:path.join(__dirname,"preload.cjs")}
  });
  lockWindow(main,api);
  let busy = false;
  function handle(channel, operation) {
    ipcMain.handle("v2:" + channel, async (event,...args) => {
      if (main.isDestroyed() || event.sender !== main.webContents ||
          event.senderFrame !== main.webContents.mainFrame || event.senderFrame.url !== page)
        throw Error("Invalid client");
      if (channel === "auth") return operation(...args);
      if (busy) throw Error("لطفاً صبر کنید تا ذخیرهٔ سند کامل شود.");
      busy = true;
      try { return await operation(...args); }
      finally { busy = false; }
    });
  }
  handle("auth", authVault(api,profile));
  handle("word", (name,bytes) => {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength > 32*1024*1024 ||
        bytes[0] !== 80 || bytes[1] !== 75 || bytes[2] !== 3 || bytes[3] !== 4)
      throw Error("فایل Word معتبر نیست.");
    return save(main,wordName(name),"docx",bytes);
  });
  handle("print", html => printReport(main,html));
  await main.loadURL(page);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("window-all-closed", () => app.quit());
  app.whenReady().then(start).catch(() => {
    dialog.showErrorBox("سامانهٔ فنی و مهندسی","پیکربندی، نصب برنامه یا ذخیرهٔ امن نشست را بررسی کنید.");
    app.quit();
  });
}
