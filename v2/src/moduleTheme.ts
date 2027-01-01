import type {CSSProperties} from "react";

type Pair = readonly [string,string];
type Palette = {id:string; title:string; nav:string; paper:string; columns:readonly Pair[]};

// A fixed identity for each module, independent of dashboard order,
// permissions, screen size, or hidden shortcuts.
export const moduleAccents:Readonly<Record<string,string>>={
  projects:"#385b82", entities:"#356e68", tenders:"#95602f",
  contracts:"#695984", amendments:"#895768", employees:"#60703e",
  references:"#58748a", documents:"#5e6492", technical:"#327181",
  quantities:"#80633b", planning:"#485e9a", billing:"#376848",
  bill_items:"#527660", adjustment:"#8a5450", correspondence:"#675b76",
  claims:"#815b3a", subcontractors:"#795a70", quality:"#4e6d6a",
  handover:"#566c37", finance:"#806329", team:"#506584",
  project_access:"#446777", reports:"#595481", learning_admin:"#74567d",
  settings:"#57636c"
};
const moduleIds=Object.keys(moduleAccents);
const blend=(a:string,b:string,ratio:number)=>"#"+[1,3,5].map(i=>
  Math.round(parseInt(a.slice(i,i+2),16)*(1-ratio)+parseInt(b.slice(i,i+2),16)*ratio)
    .toString(16).padStart(2,"0")).join("");
const neutral="#f4f6f7";
const defaultSwatches=["projects","entities","tenders","contracts","amendments","employees"].map(id=>
  [moduleAccents[id],blend(moduleAccents[id],neutral,.82)] as const);
export const palettes:readonly Palette[]=[
  {id:"slate",title:"مهندسی (سرمه‌ای و طلایی)",nav:"#142733",paper:"#dfe6ea",columns:defaultSwatches},
  {id:"pastel",title:"پاستلی",nav:"#203446",paper:"#e7edf1",columns:[
    ["#315fa4","#e2edff"],["#176d60","#dcf3ec"],["#914b21","#ffead8"],
    ["#6851a1","#ede6ff"],["#954065","#fbe3ec"],["#54662c","#ebf2d9"]
  ]},
  {id:"coast",title:"ساحلی",nav:"#153c46",paper:"#e0eaeb",columns:[
    ["#006a75","#d9f3f5"],["#3558a0","#e1e9ff"],["#20674d","#dbf1e4"],
    ["#305c7a","#deedf6"],["#6a5396","#ede6f9"],["#146755","#d1f3eb"]
  ]},
  {id:"earth",title:"خاکی",nav:"#383930",paper:"#ede9e1",columns:[
    ["#625d2f","#f0eed7"],["#8b4930","#fbe3d3"],["#3d6244","#e3eedb"],
    ["#795821","#f9edce"],["#854b4f","#f6e2e0"],["#3b5f62","#dfeeeb"]
  ]}
];
// Start the redesigned workspace with the new recommended theme. Old palettes
// remain available, and subsequent explicit theme choices are retained.
export const themeKey="eng-v2-palette-identity";
export const paletteFor=(id?:string|null)=>palettes.find(p=>p.id===id)??palettes[0];

export function columnCount(width:number){
  if(width<600)return 2;
  if(width<790)return 3;
  if(width<1240)return 4;
  return width<1520?5:6;
}
export function columnThemes(palette:Palette,count:number,visible:readonly string[],allowed:readonly string[]){
  const positions=new Map(visible.map((id,index)=>[id,index%count]));
  allowed.forEach((id,index)=>{if(!positions.has(id))positions.set(id,index%count)});
  const column=(id:string)=>positions.get(id)??0;
  function style(id?:string):CSSProperties{
    if(!id)return {};
    const index=moduleIds.indexOf(id);
    const fallback=[...id].reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0)%moduleIds.length;
    const stableIndex=index<0?fallback:index;
    const base=moduleAccents[moduleIds[stableIndex]];
    const [altAccent,altTint]=palette.columns[stableIndex%palette.columns.length];
    const accent=palette.id==="slate"?base:blend(base,altAccent,.30);
    const tint=blend(accent,palette.id==="slate"?neutral:blend(altTint,neutral,.60),.82);
    const hue=blend(base,accent,.50);
    const page=blend(palette.paper,blend(palette.nav,accent,.28),.105);
    const sheet=blend("#ffffff",hue,.115);
    return {"--accent":accent,"--tint":tint,"--desk":page,"--sheet":sheet,
     "--sheet-edge":blend(palette.paper,hue,.38),"--sheet-selected":blend(sheet,hue,.23),
     "--sheet-ink":blend(hue,"#0c1c28",.48),"--sheet-tools":blend(sheet,hue,.078),
     "--sheet-field":blend("#ffffff",hue,.025)} as CSSProperties;
  }
  return {column,style,shell:(id?:string)=>({
    "--nav":palette.nav,"--paper":palette.paper,"--home-columns":count,...style(id)
  } as CSSProperties)};
}
export type ThemeFor=ReturnType<typeof columnThemes>["style"];
