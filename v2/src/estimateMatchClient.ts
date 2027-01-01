import {matchOnMainThread,type MatchRequest,type MatchReply} from "./estimateMatchBatch";
import type {EstimateLine} from "./priceBooks";
export async function matchInBackground(request:MatchRequest,onProgress:(done:number,total:number)=>void):Promise<EstimateLine[]>{
 if(typeof Worker==="undefined")return matchOnMainThread(request,onProgress);
 let worker:Worker;
 try{worker=new Worker(new URL("./estimateMatch.worker.ts",import.meta.url),{type:"module"})}catch{return matchOnMainThread(request,onProgress)}
 try{
  return await new Promise<EstimateLine[]>((resolve,reject)=>{
   // Timeout protects against a broken worker; no partially matched rows are committed.
   const timer=setTimeout(()=>reject(Error("زمان تطبیق بیش از حد طولانی شد؛ دوباره تلاش کنید.")),120000);
   const done=(f:()=>void)=>{clearTimeout(timer);f()};
   worker.onmessage=(event:MessageEvent<MatchReply>)=>{
    const m=event.data;
    if(m.kind==="progress")onProgress(m.done,m.total);
    else if(m.kind==="result")done(()=>resolve(m.lines));
    else if(m.kind==="error")done(()=>reject(Error(m.message)));
   };
   worker.onerror=e=>done(()=>reject(Error(e.message||"پردازش تطبیق ناموفق بود.")));
   try{worker.postMessage(request)}catch(e){done(()=>reject(e))}
  });
 }finally{worker.terminate()}
}
