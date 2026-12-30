export type RuntimeConfig = { supabaseUrl: string; publishableKey: string };
export function validateConfig(value: unknown): RuntimeConfig {
  if (!value || typeof value !== "object") throw new Error("تنظیمات اتصال معتبر نیست.");
  const {supabaseUrl,publishableKey} = value as RuntimeConfig;
  if (typeof supabaseUrl !== "string" || typeof publishableKey !== "string") throw new Error("نشانی و کلید عمومی سرور الزامی است.");
  const url = new URL(supabaseUrl);
  const local = ["localhost","127.0.0.1","[::1]"].includes(url.hostname);
  if (!(url.protocol==="https:" || (local && url.protocol==="http:")) || url.username || url.password || url.search || url.hash)
    throw new Error("نشانی سرور باید HTTPS یا نشانی محلی معتبر باشد.");
  if (!publishableKey || publishableKey.startsWith("sb_secret_")) throw new Error("فقط کلید عمومی مجاز است.");
  if (!/^sb_publishable_[a-zA-Z0-9_-]+$/.test(publishableKey)) {
    try {
      if (publishableKey.split(".").length!==3) throw new Error();
      const payload = JSON.parse(atob(publishableKey.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")));
      if (payload.role !== "anon") throw new Error();
    } catch { throw new Error("کلید باید از نوع عمومی یا anon باشد."); }
  }
  return {supabaseUrl:url.href.replace(/\/$/,""),publishableKey};
}
