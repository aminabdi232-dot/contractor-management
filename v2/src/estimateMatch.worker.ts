import {matchOne,type MatchRequest,type MatchReply} from "./estimateMatchBatch";
const port=self as unknown as {onmessage:((e:MessageEvent<MatchRequest>)=>void)|null;postMessage:(v:MatchReply)=>void};
port.onmessage=({data:request})=>{
 try{
  const lines=[];
  for(let i=0;i<request.rows.length;i++){
   lines.push(matchOne(request,i));
   if(i%10===9||i===request.rows.length-1)port.postMessage({kind:"progress",done:i+1,total:request.rows.length});
  }
  port.postMessage({kind:"result",lines});
 }catch(e){port.postMessage({kind:"error",message:e instanceof Error?e.message:String(e)})}
};
