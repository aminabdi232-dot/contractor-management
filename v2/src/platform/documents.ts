type SessionStorage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

type EngineeringDesktop = {
  saveWord(name: string, bytes: Uint8Array): Promise<boolean>;
  printReport(html: string): Promise<void>;
  auth: SessionStorage;
};

declare global {
  interface Window { engineeringDesktop?: EngineeringDesktop }
}

// A sandboxed preload exposes only these operations in the packaged client.
const desktop = typeof window !== "undefined" ? window.engineeringDesktop : undefined;
export const platformAuthStorage = desktop?.auth;

export async function saveDocx(blob: Blob, name: string): Promise<boolean> {
  const clean = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").replace(/\.docx$/i, "");
  const filename = (clean.trim() || "contract") + ".docx";
  if (desktop) return desktop.saveWord(filename, new Uint8Array(await blob.arrayBuffer()));
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  try {
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    return true;
  } finally {
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
}

// Open synchronously to keep the browser's user gesture, then fetch the embedded font.
export async function printReport(render: () => Promise<string>): Promise<boolean> {
  if (desktop) {
    await desktop.printReport(await render());
    return true;
  }
  const win = window.open("", "_blank");
  if (!win) return false;
  try {
    win.opener = null;
    const html = await render();
    if (win.closed) return false;
    win.document.open();
    win.document.write(html);
    win.document.close();
    await win.document.fonts.load('14pt "B Nazanin"', "فارسی");
    await win.document.fonts.ready;
    if (win.closed) return false;
    win.addEventListener("afterprint", () => {
      win.close();
      window.focus();
    }, {once: true});
    win.focus();
    win.print();
    return true;
  } catch (error) {
    win.close();
    throw error;
  }
}
