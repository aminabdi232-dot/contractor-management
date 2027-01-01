import {reviewMatch,provisional} from "./reviewMatch";
import {measurementCandidates,matchOrigin} from "./estimateBook";
import {draftCandidate,type Measurement,type PriceRow,type EstimateLine} from "./priceBooks";
import {learnedCandidates} from "./suggestionRanking";

export type MatchRequest={rows:Measurement[];catalog:PriceRow[];disciplines:string[];votes:(Map<string,number>|undefined)[]};
export type MatchProgress={kind:"progress";done:number;total:number};
export type MatchReply=MatchProgress|{kind:"result";lines:EstimateLine[]}|{kind:"error";message:string};

export function matchOne(request:MatchRequest,i:number):EstimateLine {
 const r=request.rows[i],candidates=reviewMatch(r,request.catalog,learnedCandidates(r,measurementCandidates(r,request.catalog,request.disciplines),request.catalog,request.votes[i]));
 const best=candidates[0],auto=provisional(r,best),selected=auto?best.row:draftCandidate(candidates);
 return {...r,candidates:candidates.slice(0,2),selected,matchOrigin:auto?"provisional":matchOrigin(selected,candidates),accepted:false};
}
export async function matchOnMainThread(request:MatchRequest,onProgress:(done:number,total:number)=>void){
 const result:EstimateLine[]=[];
 for(let i=0;i<request.rows.length;i++){
  result.push(matchOne(request,i));
  if(i%10===9||i===request.rows.length-1){
   onProgress(i+1,request.rows.length);
   await new Promise<void>(resolve=>setTimeout(resolve,0));
  }
 }
 return result;
}
