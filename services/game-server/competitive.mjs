export function resultPayload(match, identities, matchId){
 if(match.phase!=='finished')return null;
 const scores=match.snapshot().players.map(p=>({player_id:identities.get(p.id),score:p.score}));
 if(scores.length<2||scores.length>4||scores.some(p=>!p.player_id)||new Set(scores.map(p=>p.player_id)).size!==scores.length)return null;
 return {p_match:matchId,p_scores:scores};
}
const url=()=>process.env.SUPABASE_URL;
export async function verifyPlayer(token){
 if(!url()||!process.env.SUPABASE_SERVICE_ROLE_KEY||typeof token!=='string'||!token)return null;
 const res=await fetch(`${url()}/auth/v1/user`,{headers:{apikey:process.env.SUPABASE_SERVICE_ROLE_KEY,Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(5000)});
 if(!res.ok)return null;return (await res.json()).id||null;
}
export async function persistResult(payload){
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url()||!key)throw Error('Database not configured');
 const res=await fetch(`${url()}/rest/v1/rpc/record_competitive_match`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(5000)});
 if(!res.ok)throw Error(`Result persistence failed: ${res.status}`);
 return res.json();
}
