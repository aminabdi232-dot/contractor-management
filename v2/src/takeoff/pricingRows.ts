import type {Measurement,EstimateLine,PriceRow} from "../priceBooks";
import {structuralRows} from "./structure";
import {combine} from "./independent";

// Only bill independent quantities. Lengths, counts, gross areas and subtotals
// are supporting checks and must never be priced alongside net quantities.
export function pricingRows(result:ReturnType<typeof combine>):Measurement[]{
 const rows:Measurement[]=[];
 function add(description:string,unit:string,value:number){
  if(Number.isFinite(value)&&value>0)rows.push({id:crypto.randomUUID(),description,unit,quantity:String(+value.toFixed(3)),code:""});
 }
 const groups=new Map<string,number>();
 for(const i of result.items){
  const key="میلگرد قطر "+i.dia+" میلی‌متر در "+i.part;
  groups.set(key,(groups.get(key)||0)+i.kg);
 }
 for(const [label,kg] of groups)add(label,"کیلوگرم",kg);
 if(result.base)for(const r of structuralRows(result.base))if(r.unit==="مترمکعب")add(r.description,r.unit,r.quantity);
 if(result.net!==null)add("قالب‌بندی ستون خالص","مترمربع",result.net);
 return rows;
}
export function structuralCandidates(line:EstimateLine,catalog:PriceRow[]):EstimateLine{
 const m=/^میلگرد قطر ([\d.]+) میلی‌متر در /.exec(line.description);
 if(!m||line.unit!=="کیلوگرم")return line;
 const d=Number(m[1]),band=d>0&&d<=10?1:d>=12&&d<=18?2:d>=20&&d<=40?3:0;
 const options=catalog.filter(r=>band&&r.discipline==="11"&&r.unit==="کیلوگرم"&&["07010"+band,"07020"+band].includes(r.code));
 // Diameter alone cannot establish whether bars are plain or deformed.
 if(line.selected&&options.some(r=>r.code===line.selected?.code&&line.selected.discipline==="11"))options.sort((a,b)=>Number(b.code===line.selected?.code)-Number(a.code===line.selected?.code));
 return {...line,accepted:false,selected:undefined,matchOrigin:"suggested",candidates:options.map(row=>({row,score:70,confidence:"review",reason:"قطر منطبق است؛ نوع ساده یا آجدار را کنترل کنید."}))};
}
