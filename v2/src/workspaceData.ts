export function searchText(raw:unknown) {
  return String(raw??"").normalize("NFKC").toLowerCase()
    .replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15))
    .replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/[أإآ]/g,"ا")
    .replace(/[\u064B-\u065F\u0640\u200c\u200d\u200e\u200f\s,،٬]/g,"");
}

export function asPhone(raw:string){
  const n=searchText(raw).replace(/[()–-]/g,"").replace(/^0098/,"+98");
  return /^(0|98)?9\d{9}$/.test(n)?"+98"+n.slice(-10):n;
}

type Page<T>={data:T[]|null;error:unknown;count?:number|null};
export async function collectPages<T>(
  fetchPage:(start:number,end:number)=>PromiseLike<Page<T>>,
  current:()=>boolean=()=>true,
  size=500
){
  const rows:T[]=[];
  let expected:number|null=null;
  while(current()){
    const {data,error,count}=await fetchPage(rows.length,rows.length+size-1);
    if(error||!data)throw error||new Error("دریافت اطلاعات ناموفق بود.");
    if(!current())return [];
    if(count!=null)expected=count;
    if(data.length===0){
      if(expected!=null&&rows.length<expected)throw new Error("فهرست کامل دریافت نشد.");
      break;
    }
    rows.push(...data);
    if(expected!=null?rows.length>=expected:data.length<size)break;
  }
  return rows;
}

export const persianCount=(v:number)=>v.toLocaleString("fa-IR");
export const todayLabel=()=>new Date().toLocaleDateString("fa-IR",{weekday:"long",year:"numeric",month:"long",day:"numeric",timeZone:"Asia/Tehran"});

export function arrange(order:string[],from:string,to:string){
  const a=order.indexOf(from),b=order.indexOf(to);
  if(a<0||b<0||a===b)return order;
  const next=order.slice();
  next.splice(a,1);
  next.splice(b,0,from);
  return next;
}
