import {validateConfig,type RuntimeConfig} from "./configValidation";
let current: RuntimeConfig | undefined;
export function getRuntimeConfig(): RuntimeConfig {
  if (!current) throw new Error("تنظیمات اتصال بارگذاری نشده است.");
  return current;
}
export async function initializeRuntimeConfig(): Promise<void> {
  const response = await fetch(new URL("runtime-config.json",document.baseURI), {cache:"no-store"});
  if (response.ok && response.headers.get("content-type")?.includes("json")) {
    current = validateConfig(await response.json());
    return;
  }
  if (import.meta.env.DEV && (response.status===404||response.headers.get("content-type")?.includes("text/html"))) {
    current=validateConfig({supabaseUrl:import.meta.env.VITE_SUPABASE_URL,publishableKey:import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY});
    return;
  }
  throw new Error("فایل runtime-config.json در محل نصب موجود نیست.");
}
