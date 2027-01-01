import {normal,type Measurement,type PriceRow} from "./priceBooks";
type Hint={discipline:string;chapters:string[]};
// Broad work categories, not row-number guesses. Restrict only when a known task category is explicit.
const rules:[RegExp,string,string[]][]=[
 [/لوله.*برق|لوله.*(?:سیم|کابل)/,"13",["12","13"]],
 [/سینی.*کابل/,"13",["28"]],
 [/کابل|سیم کشی/,"13",["06","07"]],
 [/تابلو.*برق/,"13",["14"]],
 [/چراغ|\bled\b/,"13",["01","03","04","05"]],
 [/اشکارساز|آشکارساز|اعلام حریق|دتکتور/,"13",["26"]],
 [/دوربین|مدار بسته|مداربسته/,"13",["30"]],
 [/فن\s*کویل/,"12",["21"]],
 [/پمپ|سیرکولاتور/,"12",["24"]],
 [/عایق.*(?:لوله|کانال)/,"12",["25"]],
 [/کانال.*(?:هوا|گالوانیز)/,"12",["19"]],
 [/شیرالات|شیرآلات|شیر.*شبکه/,"12",["07","29"]],
 [/لوله.*(?:فاضلاب|پلیمری|پلی پروپیلن|پی وی سی|pvc|اب سرد|آب سرد)/,"12",["03","04"]],
 [/لوله.*(?:فولادی|اتش نشانی|آتش نشانی)/,"12",["01"]],
 [/حمل.*(?:نخاله|ضایعات)/,"11",["01","02","03"]],
 [/عایق.*سطوح.*قائم/,"11",["13","14"]],
 [/تخریب|برچیدن(?!.*کارگاه)|برش.*(?:بتن|کاتر)/,"11",["01"]],
 [/خاک\s*برداری.*دست/,"11",["02"]],
 [/خاک\s*برداری.*ماشین/,"11",["03"]],
 [/خاک\s*برداری|خاک\s*ریزی|تسطیح|کوبیدن بستر/,"11",["02","03"]],
 [/حمل.*(?:خاک|نخاله)/,"11",["02","03","28"]],
 [/قالب\s*بندی/,"11",["05","06"]],
 [/ارماتور|آرماتور|میلگرد/,"11",["07"]],
 [/بتن|نعل درگاه/,"11",["08","12"]],
 [/دیوار\s*چینی|بلوک/,"11",["11","12"]],
 [/اندود|گچ|سفیدکاری/,"11",["18"]],
 [/عایق.*حرارتی/,"11",["14"]],
 [/عایق.*رطوبتی/,"11",["13"]],
 [/کف\s*سازی|شیب\s*بندی/,"11",["08","21"]],
 [/سرامیک|کاشی/,"11",["20"]],
 [/قرنیز|سنگ\s*کاری/,"11",["22"]],
 [/رنگ\s*امیزی|رنگ\s*آمیزی/,"11",["25"]]
];
export function equipmentInput(input:Measurement){const s=normal(input.description);return /^99\d{4}$/.test(normal(input.code))||/تجهیز.*(?:کارگاه|ساختمان|دفاتر|محل سکونت|انبار)|برچیدن\s*کارگاه|برق.*کارگاه|داربست.*(?:نما|مرتفع)|نظام ایمنی|\bhse\b/.test(s)}
export function disciplineHint(input:Measurement):Hint|undefined{if(equipmentInput(input))return undefined;const s=normal(input.description);const item=rules.find(([pattern])=>pattern.test(s));return item?{discipline:item[1],chapters:item[2]}:undefined}
export function inferredDisciplines(inputs:Measurement[]){return [...new Set(inputs.map(disciplineHint).flatMap(h=>h?[h.discipline]:[]))].sort()}
export function focusCatalog(input:Measurement,rows:PriceRow[],disciplines:string[]){const hint=disciplineHint(input);if(!hint||!disciplines.includes(hint.discipline))return rows;const scoped=rows.filter(r=>r.discipline===hint.discipline&&hint.chapters.includes(r.code.slice(0,2)));return scoped.length?scoped:rows.filter(r=>r.discipline===hint.discipline)}
