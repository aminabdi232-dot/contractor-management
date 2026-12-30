const units:Record<string,string>={IRR:"ریال",IRT:"تومان",USD:"دلار",EUR:"یورو"};
export function currencyLabel(currency?:string|null) {
  const code=(currency||"IRR").trim().toUpperCase();
  return Object.hasOwn(units,code)?units[code]:code;
}

type Clause={id:string;text:string;defaultText?:string;suggestions?:{label:string;text:string}[]};
// Preserve customized wording, order and enabled flags. Only replace known, untouched templates.
export function updateDraftClauses<T extends Clause>(saved:T[],defaults:T[]):T[]{
  return saved.map(article=>{
    const fresh=defaults.find(item=>item.id===article.id);
    if(!fresh)return article;
    return {
      ...article,
      text:article.text===article.defaultText?fresh.text:article.text,
      defaultText:fresh.defaultText,
      suggestions:fresh.suggestions,
    };
  });
}

const shortSubjects:Record<string,string>={
 "GHK-404-1021":"محمدیه قزوین","GHK-405-001":"نیروگاه حوض سلطان",
 "GHK-404-163":"اسکلت و سفتکاری B1","GHK-405-175":"اسکلت و سفتکاری A1",
 "GHK-405-207":"تاسیسات و نازک کاری الغدیر"
};
export function contractReference(row:Record<string,any>){
 const official=String(row.contract_no||row.contract_data?.sourceExcel?.originalNo||"").trim();
 const internal=String(row.internal_no||row.contract_data?.sourceExcel?.internalNo||"").trim();
 const full=String(row.title||"");
 const excerpt=full.length>66?full.slice(0,63).trimEnd()+"…":full;
 const subject=shortSubjects[internal]||shortSubjects[official]||excerpt;
 return [...new Set([official,internal].filter(Boolean)),subject].filter(Boolean).join(" · ")||"بدون شماره";
}
