// Server-owned, single-process skill matchmaking. Bands widen with both players' wait.
export const initialBand=100;
export const maxBand=600;
export function skillBand(waitMs){return Math.min(maxBand,initialBand+Math.floor(Math.max(0,waitMs)/15000)*100);}
export function choosePairs(entries,now){
 const waiting=entries.filter(e=>!e.match&&!e.pairing).sort((a,b)=>a.joined-b.joined||a.uid.localeCompare(b.uid));
 const pairs=[],used=new Set();
 for(const a of waiting){if(used.has(a.uid))continue;const b=waiting.filter(b=>b.uid!==a.uid&&!used.has(b.uid)&&b.season===a.season&&Math.abs(b.mmr-a.mmr)<=Math.min(skillBand(now-a.joined),skillBand(now-b.joined))).sort((x,y)=>Math.abs(x.mmr-a.mmr)-Math.abs(y.mmr-a.mmr)||x.joined-y.joined||x.uid.localeCompare(y.uid))[0];if(b){used.add(a.uid);used.add(b.uid);pairs.push([a,b]);}}
 return pairs;
}
export async function readRating(uid,season){
 if(!/^[0-9a-f-]{36}$/i.test(uid)||!/^\d{4}-\d{2}-01$/.test(season))throw Error('Invalid rating identity');
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)throw Error('Ranked ratings unavailable');
 const q=new URLSearchParams({select:'mmr',game:'eq.cursebound',season:'eq.'+season,player_id:'eq.'+uid,limit:'1'});
 const res=await fetch(url+'/rest/v1/game_rankings?'+q,{headers:{apikey:key,Authorization:'Bearer '+key},signal:AbortSignal.timeout(5000)});
 if(!res.ok)throw Error('Ranked ratings unavailable');const rows=await res.json();
 if(!Array.isArray(rows)||rows.length>1)throw Error('Invalid rating response');if(!rows.length)return 1000;
 const mmr=rows[0].mmr;if(!Number.isInteger(mmr)||mmr<0||mmr>100000)throw Error('Invalid rating response');return mmr;
}
