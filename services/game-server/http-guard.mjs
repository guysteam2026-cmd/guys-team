import {MessageBudget} from './security.mjs';
import {count} from './runtime.mjs';
// HTTP matchmaker limits are process-wide (safe behind a proxy, without trusting spoofable IP headers).
export function guardMatchmaking(server,{maxBody=16384,maxConcurrent=128,capacity=150,perSecond=50}={}){
 const budget=new MessageBudget({capacity,perSecond});let inFlight=0;
 const original=server.handleMatchMakeRequest.bind(server);
 server.handleMatchMakeRequest=(req,res)=>{
  if(req.method!=='POST')return original(req,res);
  const declared=req.headers['content-length'];
  if(declared!==undefined&&(!/^\d+$/.test(declared)||Number(declared)>maxBody)){res.writeHead(413,{'Connection':'close'});res.end();req.resume();return;}
  if(inFlight>=maxConcurrent||!budget.allow()){count('rateLimited');res.writeHead(429,{'Connection':'close','Retry-After':'1'});res.end();req.resume();return;}
  inFlight++;let done=false,read=0;const release=()=>{if(!done){done=true;inFlight--;}};
  res.once('finish',release);res.once('close',release);req.once('aborted',release);
  req.on('data',chunk=>{read+=chunk.length;if(read>maxBody){count('rateLimited');req.destroy();release();}});
  return original(req,res);
 };
}
