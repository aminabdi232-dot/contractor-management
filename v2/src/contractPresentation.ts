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
