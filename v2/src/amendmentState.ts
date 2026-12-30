// Fields stored in JSON are an editor snapshot, never a copy of the database row.
export function editorFields<T extends object>(defaults: T, saved: any, row: any): T {
  const clean = { ...defaults };
  for (const key of Object.keys(defaults) as (keyof T)[]) {
    clean[key] = row?.[key] ?? saved?.[key] ?? defaults[key];
  }
  return clean;
}

export function digits(value: unknown): string {
  return String(value ?? "").replace(/[۰-۹]/g, d => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[\u200e\u200f\u061c٬,،\s]/g, "").replace(/−/g, "-").replace(/٫/g, ".");
}

export function moneyInput(value: string) {
  const raw = digits(value);
  return /^-?\d*$/.test(raw) ? raw : null;
}

export function financialChange(mode: string, deltaText: string, totalText: string, current: number) {
  const raw = moneyInput(mode === "total" ? totalText : deltaText);
  // A blank final amount is an incomplete draft, never a request to zero a contract.
  const amount = Number(raw || 0);
  const delta = !raw ? 0 : mode === "total" ? amount - current : amount;
  const next = current + delta;
  return { delta, next, valid: raw !== null && raw !== "-" &&
    [amount, current, delta, next].every(Number.isSafeInteger) && next >= 0 };
}

type Clause = {id:string;title:string;text:string;defaultText:string;enabled:boolean;suggestions:{label:string;text:string}[]};

export function restoreArticles(data: any, legacyMarkup?: string): Clause[] {
  const items = Array.isArray(data?.articles) ? data.articles : [];
  const restored = items.filter((a:any) => typeof a?.text === "string").map((a:any, i:number) => ({
    ...a, id: String(a.id || "legacy_" + i), title: String(a.title || "متن ماده"),
    enabled: a.enabled !== false,
    defaultText: typeof a.defaultText === "string" ? a.defaultText : a.text,
    suggestions: Array.isArray(a.suggestions) ? a.suggestions.filter((s:any) => typeof s?.text === "string") : []
  }));
  if (restored.length) return restored;
  // Recover only text. Stored HTML is never injected into the live editor.
  let savedText = typeof data?.plainText === "string" ? data.plainText.trim() : "";
  if (legacyMarkup && typeof legacyMarkup === "string" && /<[^>]+>/.test(legacyMarkup)) {
    const doc = new DOMParser().parseFromString(legacyMarkup, "text/html");
    const clauses = Array.from(doc.querySelectorAll(".article")).map((s, i) => {
      const paras = Array.from(s.querySelectorAll(".article-body p, .article-body li"));
      const text = paras.length ? paras.map(p=>p.textContent).join("\n") : s.querySelector(".article-body")?.textContent || "";
      return {id:"legacy_"+i, title:s.querySelector("h2")?.textContent?.replace(/^ماده\s*[۰-۹0-9]+\s*[-–:]\s*/,"") || "متن ماده",
        text, defaultText:text, enabled:true, suggestions:[]};
    }).filter(a => a.text.trim());
    if (clauses.length) return clauses;
    doc.querySelectorAll("style,script").forEach(el => el.remove());
    savedText ||= doc.body.textContent?.trim() || "";
  } else if (typeof legacyMarkup === "string") savedText ||= legacyMarkup.trim();
  return savedText ? [{id:"legacy_text",title:"متن ثبت‌شده",text:savedText,defaultText:savedText,enabled:true,suggestions:[]}] : [];
}

export function refreshArticles(saved: Clause[], generated: Clause[]) {
  if (!saved.length) return generated;
  return saved.map(a => {
    const fresh = generated.find(d => d.id === a.id);
    if (!fresh) return a;
    // Keep an edited clause intact, even when its generated suggestion changes.
    return {...a, text: a.text === a.defaultText && a.suggestions.some(s=>s.text===a.defaultText) ? fresh.text : a.text,
      defaultText:fresh.defaultText, suggestions:fresh.suggestions};
  });
}

export function temporalEnd(rows: any[], contractId: string, currentId: string, baseEnd: string) {
  const previous = rows.filter(r => r.contract_id === contractId && r.id !== currentId &&
    ["time","combined"].includes(r.kind) && r.status !== "draft" && r.status !== "review" && r.status !== "ready_to_sign");
  const notified = previous.map(r=>({row:r, date:r.notified_at || r.notification_date || r.amendment_data?.form?.notification_date}))
    .filter(x=>x.date).sort((a,b)=>String(b.date).localeCompare(String(a.date)) ||
      String(b.row.created_at || "").localeCompare(String(a.row.created_at || "")));
  const last = notified[0]?.row;
  const uncertain = previous.some(r=>r.status==="signed" && !notified.some(n=>n.row===r));
  // A later reduction must take precedence over a longer, earlier extension.
  const end = last ? last.new_end_date || "" : baseEnd || "";
  return {end, uncertain, missingEnd:!!last && !end};
}
