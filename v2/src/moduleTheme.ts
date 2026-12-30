import type {CSSProperties} from "react";

// Each pair is an accessible action color and the matching pastel surface.
// The sequence starts on the right, where the first tile appears in RTL.
type Pair = readonly [string,string];
type Palette = {id:string; title:string; nav:string; paper:string; columns:readonly Pair[]};
export const palettes:readonly Palette[]=[
  {id:"pastel",title:"پاستلی",nav:"#203446",paper:"#f7f9fb",columns:[
    ["#315fa4","#e2edff"],["#176d60","#dcf3ec"],["#914b21","#ffead8"],
    ["#6851a1","#ede6ff"],["#954065","#fbe3ec"],["#54662c","#ebf2d9"]
  ]},
  {id:"coast",title:"ساحلی",nav:"#153c46",paper:"#f4f9fa",columns:[
    ["#006a75","#d9f3f5"],["#3558a0","#e1e9ff"],["#20674d","#dbf1e4"],
    ["#305c7a","#deedf6"],["#6a5396","#ede6f9"],["#146755","#d1f3eb"]
  ]},
  {id:"earth",title:"خاکی",nav:"#383930",paper:"#faf9f5",columns:[
    ["#625d2f","#f0eed7"],["#8b4930","#fbe3d3"],["#3d6244","#e3eedb"],
    ["#795821","#f9edce"],["#854b4f","#f6e2e0"],["#3b5f62","#dfeeeb"]
  ]}
];
export const themeKey="eng-v2-palette";
export const paletteFor=(id?:string|null)=>palettes.find(p=>p.id===id)??palettes[0];

export function columnCount(width:number){
  if(width<600)return 2;
  if(width<790)return 3;
  if(width<1240)return 4;
  return width<1520?5:6;
}

export function columnThemes(palette:Palette,count:number,visible:readonly string[],allowed:readonly string[]){
  const positions=new Map(visible.map((id,index)=>[id,index%count]));
  // A shortcut hidden by its owner is still accessible from search and the sidebar.
  allowed.forEach((id,index)=>{if(!positions.has(id))positions.set(id,index%count)});
  const column=(id:string)=>positions.get(id)??0;
  function style(id?:string):CSSProperties{
    if(!id)return {};
    const [accent,tint]=palette.columns[column(id)];
    return {"--accent":accent,"--tint":tint} as CSSProperties;
  }
  return {column,style,shell:(id?:string)=>({
    "--nav":palette.nav,"--paper":palette.paper,"--home-columns":count,...style(id)
  } as CSSProperties)};
}
export type ThemeFor=ReturnType<typeof columnThemes>["style"];
