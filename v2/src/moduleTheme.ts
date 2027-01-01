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
  ]},
  {id:"amin",title:"تم امین",nav:"#063f40",paper:"#b4d4cc",columns:[
    ["#006560","#d6f1e9"],["#84621c","#f8edd1"],["#12565b","#dcefea"],
    ["#096959","#d5ede6"],["#795823","#f7eacb"],["#205e58","#d6edea"]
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
export type Paint={color:string;strength:number};
export const paintKey=(palette:string,id:string)=>"eng-v2-paint:"+palette+":"+id;
export function readPaint(raw:string|null):Paint|undefined{
 try{
  const p=JSON.parse(raw||"null");
  if(/^#[0-9a-f]{6}$/i.test(p?.color)&&Number.isInteger(p.strength)&&p.strength>=0&&p.strength<=100)return p;
 }catch{}
}
// Keep icons and white text readable even for bright custom colours.
function readable(color:string){
 const channels=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255)
  .map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
 return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722<=.182;
}
function ink(color:string){
 while(!readable(color))color=blend(color,"#000000",.06);
 return color;
}
export function columnThemes(palette:Palette,count:number,visible:readonly string[],allowed:readonly string[],paint:(id:string)=>Paint|undefined=()=>undefined){
  const amin=palette.id==="amin",bg=paint("background");
  const paper=bg?blend("#ffffff",bg.color,bg.strength/100):palette.paper;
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
    const custom=paint(id);
    const original=amin?blend(altAccent,"#021e1b",Math.floor(stableIndex/6)*.061):palette.id==="slate"?base:blend(base,altAccent,.30);
    const pigment=custom?.color??original;
    const accent=custom?ink(pigment):original;
    const depth=(custom?.strength??50)/100;
    const soft=custom||amin;
    const hue=soft?blend(pigment,accent,.23):blend(base,accent,.50);
    const tint=soft?blend("#ffffff",hue,.085+.21*depth):blend(accent,palette.id==="slate"?neutral:blend(altTint,neutral,.60),.82);

    const page=blend(paper,blend(palette.nav,accent,.28),bg ? .04 : .105);
    const sheet=blend("#ffffff",hue,soft ? .055+.19*depth:.115);
    return {"--pigment":pigment,"--accent":accent,"--tint":tint,"--desk":page,"--sheet":sheet,
     "--sheet-edge":blend(palette.paper,accent,.38),"--sheet-selected":blend(sheet,accent,soft ? .14+.22*depth:.23),
     "--sheet-ink":blend(soft?accent:hue,"#0c1c28",.48),"--sheet-tools":blend(sheet,hue,.078),
     "--sheet-field":blend("#ffffff",hue,.025)} as CSSProperties;
  }
  return {column,style,shell:(id?:string)=>({
    "--nav":palette.nav,"--paper":paper,"--canvas-text":readable(paper)?"#ffffff":"#102d30",...(amin?{"--accent":"#075e59","--tint":"#daeee7"}:{}),"--home-columns":count,...style(id)
  } as CSSProperties)};
}
export type ThemeFor=ReturnType<typeof columnThemes>["style"];
