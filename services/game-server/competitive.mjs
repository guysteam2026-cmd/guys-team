import {createHash} from 'node:crypto';
import {count} from './runtime.mjs';
import {MessageBudget,validToken} from './security.mjs';
const authLimits=new Map();let verifying=0;
export function resultPayload(match, identities, matchId){
 if(match.phase!=='finished')return null;
 const scores=match.snapshot().players.map(p=>({player_id:identities.get(p.id),score:p.score}));
 if(scores.length<2||scores.length>4||scores.some(p=>!p.player_id)||new Set(scores.map(p=>p.player_id)).size!==scores.length)return null;
 return {p_match:matchId,p_scores:scores};
}
const url=()=>process.env.SUPABASE_URL;
export async function verifyPlayer(token){
 if(!url()||!process.env.SUPABASE_SERVICE_ROLE_KEY||!validToken(token)){count('rejectedAuth');return null;}
 const digest=createHash('sha256').update(token).digest('hex');let budget=authLimits.get(digest);
 if(!budget){if(authLimits.size>=4096)authLimits.delete(authLimits.keys().next().value);budget=new MessageBudget({capacity:18,perSecond:2});authLimits.set(digest,budget);}
 if(!budget.allow()||verifying>=64){count('authBusy');return null;}
 verifying++;try{
  const res=await fetch(`${url()}/auth/v1/user`,{headers:{apikey:process.env.SUPABASE_SERVICE_ROLE_KEY,Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(5000)});
  if(!res.ok){count('rejectedAuth');return null;}const uid=(await res.json()).id;
  if(typeof uid!=='string'||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uid))){count('rejectedAuth');return null;}return uid;
 }catch{count('rejectedAuth');return null;}finally{verifying--;}
}
export async function persistResult(payload){
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url()||!key)throw Error('Database not configured');
 const res=await fetch(`${url()}/rest/v1/rpc/record_competitive_match`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(5000)});
 if(!res.ok)throw Error(`Result persistence failed: ${res.status}`);
 return res.json();
}
