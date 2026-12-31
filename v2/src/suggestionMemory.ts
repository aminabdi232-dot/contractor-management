import {supabase} from "./supabase";
import {normal,unitKey,type Measurement} from "./priceBooks";
export {catalogChoice,learnedCandidates} from "./suggestionRanking";
export type LearningModule="quantities"|"contracts";
export type Feedback={event:string;context:string;choice:string|null};
export type Rankings=Map<string,Map<string,number>>;
export async function fingerprint(parts:string[]){
 const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(parts)));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
}
export const estimateContext=(r:Measurement)=>fingerprint(["estimate","1404",normal(r.description),unitKey(r.unit)]);
export const contractContext=(type:string,article:string)=>fingerprint(["contract",type,article]);
export const clauseChoice=(label:string)=>fingerprint(["clause",label]);
export async function recordFeedback(company:string,module:LearningModule,items:Feedback[]){
 if(!items.length)return;
 const {error}=await supabase.rpc("record_suggestion_choices",{c:company,m:module,items});if(error)throw error;
}
export async function readRankings(company:string,module:LearningModule,keys:string[]):Promise<Rankings>{
 const result:Rankings=new Map();if(!keys.length)return result;
 const {data,error}=await supabase.rpc("rank_suggestion_choices",{c:company,m:module,keys:[...new Set(keys)]});
 if(error)throw error;
 for(const r of data||[]){const scores=result.get(r.context_key)||new Map();scores.set(r.choice_key,Number(r.votes));result.set(r.context_key,scores)}
 return result;
}
