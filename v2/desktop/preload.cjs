"use strict";
const {contextBridge, ipcRenderer} = require("electron");
if (process.isMainFrame) {
  contextBridge.exposeInMainWorld("engineeringDesktop", {
    saveWord: (name, bytes) => ipcRenderer.invoke("v2:word", name, bytes),
    printReport: html => ipcRenderer.invoke("v2:print", html),
    auth: {
      getItem: key => ipcRenderer.invoke("v2:auth", "get", key),
      setItem: (key, value) => ipcRenderer.invoke("v2:auth", "set", key, value),
      removeItem: key => ipcRenderer.invoke("v2:auth", "remove", key)
    }
  });
}
