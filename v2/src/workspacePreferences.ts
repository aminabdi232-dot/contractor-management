import {createContext,useContext,useEffect,useMemo,useState} from "react";
import {supabase} from "./supabase";

type Phase="loading"|"saved"|"saving"|"offline";
type Values=Record<string,string>;
const table="user_workspace_preferences";
const conflict="user_id,company_id,preference_key";
const unpack=(text:string|null):Values=>{
 try{return Object.fromEntries(Object.entries(JSON.parse(text||"{}")).filter(([,v])=>typeof v==="string")) as Values}
 catch{return {}}
};

// Only presentation choices migrate. Never enumerate draft contents, documents or auth data.
function legacy(user:string,company:string){
 const values:Values={};
 try{
  const owner="eng-v2-old-layout-owner";
  if(!localStorage.getItem(owner))localStorage.setItem(owner,user);
  const claim=localStorage.getItem(owner)===user;
  const home="eng-v2-home-"+company+"-"+user;
  for(let i=0;i<localStorage.length;i++){
   const k=localStorage.key(i);if(!k)continue;
   const own=k===home||k==="eng-v2-entity-view:"+user+":"+company||
     ["columns","widths","view"].some(n=>k.startsWith("eng-v2-"+n+":"+user+":"+company+":"));
   const old=claim&&(["eng-v2-record-view","eng-v2-contract-view","eng-v2-palette-identity"].includes(k)||
    k.startsWith("eng-v2-estimate-table:"+company+":")||
    ["columns","widths","view"].some(n=>k.startsWith("eng-v2-"+n+":"+company+":price:")));
   if(own||old)values[k]=localStorage.getItem(k)||"";
  }
  const oldHome=claim&&localStorage.getItem("eng-v2-home-"+company);
  if(oldHome&&!values[home])values[home]=oldHome;
 }catch{}
 return values;
}

class WorkspacePreferences{
 private values:Values={};
 private pending:Values={};
 private cache:string;
 private writing=false;
 private loaded=false;
 get hydrated(){return this.loaded}
 private timer?:number;
 private active=false;
 private listener?:(phase:Phase)=>void;
 constructor(private user:string,private company:string){
  this.cache="workspace-ui:"+user+":"+company;
 }
 getItem=(key:string)=>this.values[key]??null;
 private persist(){
  try{localStorage.setItem(this.cache,JSON.stringify(this.values));localStorage.setItem(this.cache+":queue",JSON.stringify(this.pending))}catch{}
 }
 setItem=(key:string,value:string)=>{
  if(!this.user||!this.company||this.values[key]===value)return;
  this.values[key]=value;this.pending[key]=value;this.persist();
  this.listener?.("saving");
  window.clearTimeout(this.timer);
  if(key.startsWith("eng-v2-estimate-table:")||key.startsWith("eng-v2-widths:"))
   this.timer=window.setTimeout(this.flush,230);
  else void this.flush();
 };
 private rows(values:Values){
  return Object.entries(values).map(([preference_key,preference_value])=>({user_id:this.user,company_id:this.company,preference_key,preference_value}));
 }
 private load=async()=>{
  if(this.loaded||!this.active)return;
  const controller=new AbortController(),timeout=window.setTimeout(()=>controller.abort(),10000);
  try{
   const {data,error}=await supabase.from(table).select("preference_key,preference_value").eq("user_id",this.user).eq("company_id",this.company).abortSignal(controller.signal);
   if(error||!data)throw error;
   if(!this.active)return;
   const remote:Values=Object.fromEntries(data.map(r=>[r.preference_key,r.preference_value]));
   const seed=Object.fromEntries(Object.entries(legacy(this.user,this.company)).filter(([k])=>!(k in remote)&&!(k in this.pending)));
   if(Object.keys(seed).length){
    const {error}=await supabase.from(table).upsert(this.rows(seed),{onConflict:conflict,ignoreDuplicates:true}).abortSignal(controller.signal);
    if(error)throw error;
   }
   if(!this.active)return;
   this.values={...seed,...remote,...this.pending};this.loaded=true;this.persist();
   await this.flush();
  }catch{if(this.active)this.listener?.("offline")}
  finally{window.clearTimeout(timeout)}
 };
 private flush=async()=>{
  if(this.writing)return;
  if(!this.loaded){this.listener?.("offline");return}
  this.writing=true;
  try{
   while(Object.keys(this.pending).length){
    this.listener?.("saving");
    const sent={...this.pending};
    const {error}=await supabase.from(table).upsert(this.rows(sent),{onConflict:conflict});
    if(error)throw error;
    for(const [k,v] of Object.entries(sent))if(this.pending[k]===v)delete this.pending[k];
    this.persist();
   }
   this.listener?.("saved");
  }catch{this.listener?.("offline")}
  finally{this.writing=false}
 };
 retry=()=>{if(this.loaded)void this.flush();else void this.load()};
 start(listener:(phase:Phase)=>void){
  if(!this.user||!this.company)return;
  this.listener=listener;this.active=true;
  try{this.pending=unpack(localStorage.getItem(this.cache+":queue"));this.values={...legacy(this.user,this.company),...unpack(localStorage.getItem(this.cache)),...this.pending}}catch{}
  const start=window.setTimeout(this.retry,0);
  window.addEventListener("online",this.retry);window.addEventListener("pagehide",this.flush);
  return ()=>{window.clearTimeout(start);window.clearTimeout(this.timer);this.listener=undefined;this.active=false;
   window.removeEventListener("online",this.retry);window.removeEventListener("pagehide",this.flush);
   if(this.loaded)void this.flush()};
 }
}
export const PreferencesContext=createContext(new WorkspacePreferences("",""));
export const usePreferences=()=>useContext(PreferencesContext);
export function useWorkspacePreferences(user:string,company:string){
 const store=useMemo(()=>new WorkspacePreferences(user,company),[user,company]);
 const [status,setStatus]=useState<{store:WorkspacePreferences;phase:Phase;hydrated:boolean;version:number}>();
 useEffect(()=>store.start(phase=>setStatus(old=>({store,phase,hydrated:store.hydrated,version:old?.store!==store?1:old.version+(!old.hydrated&&store.hydrated?1:0)}))),[store]);
 return {store,phase:status?.store===store?status.phase:"loading",version:status?.store===store?status.version:0};
}
