type EntryType="income"|"cost"|"receipt"|"payment"|"commitment";
export type Movement={entry_type:EntryType;amount:string|number;status:string};
function parseMinor(input:string|number){
  const parts=/^(\d+)(?:\.(\d{1,2}))?$/.exec(String(input));
  if(!parts)throw new Error("مبلغ مالی معتبر نیست.");
  return BigInt(parts[1])*100n+BigInt((parts[2]||"").padEnd(2,"0"));
}
export function displayAmount(value:bigint){
  const n=value<0n?-value:value;
  const fraction=n%100n;
  const twoDigits=fraction.toLocaleString("fa-IR",{minimumIntegerDigits:2});
  return (value<0n?"−":"")+(n/100n).toLocaleString("fa-IR")+(fraction?"٫"+twoDigits:"");
}
export function summarize(entries:Movement[]){
  const totals={income:0n,cost:0n,receipt:0n,payment:0n,commitment:0n};
  for(const entry of entries){
    if(entry.status==="cancelled"||entry.status==="draft")continue;
    if(!Object.hasOwn(totals,entry.entry_type))throw new Error("نوع گردش مالی ناشناخته است.");
    totals[entry.entry_type]+=parseMinor(entry.amount);
  }
  return {...totals,net:totals.income-totals.cost,cash:totals.receipt-totals.payment};
}
