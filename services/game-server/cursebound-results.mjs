// Server-only durable result outbox. Mount a persistent disk at CURSEBOUND_OUTBOX_DIR in production.
import {mkdir,writeFile,rename,readdir,readFile,unlink} from 'node:fs/promises';
import {join} from 'node:path';
const dir=()=>process.env.CURSEBOUND_OUTBOX_DIR||'.cursebound-outbox';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function validResult(p){return !!p&&(p.p_mode===undefined||(p.p_mode==='casual'&&p.p_season===null)||(p.p_mode==='ranked'&&typeof p.p_season==='string'&&/^\d{4}-(0[1-9]|1[0-2])-01$/.test(p.p_season)&&p.p_players?.length===2))&&uuid(p.p_match)&&['arena','garden','river','roofs','workshop'].includes(p.p_map)&&Array.isArray(p.p_players)&&p.p_players.length>=2&&p.p_players.length<=4&&new Set(p.p_players.map(x=>x?.player_id)).size===p.p_players.length&&p.p_players.every(x=>x&&uuid(x.player_id)&&Number.isInteger(x.slot)&&x.slot>=1&&x.slot<=7&&['kos','deaths','score'].every(k=>Number.isInteger(x[k])&&x[k]>=0&&x[k]<=500)&&typeof x.forfeit==='boolean')&&(p.p_winner===null||p.p_players.some(x=>x.player_id===p.p_winner&&!x.forfeit));}
let flushing=false;const states=new Map();
export async function flushResults(){if(flushing)return;const root=dir(),url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)return;flushing=true;
 try{await mkdir(root,{recursive:true});for(const name of (await readdir(root)).filter(x=>/^[0-9a-f-]{36}\.json$/i.test(x)).slice(0,30)){try{const file=join(root,name),p=JSON.parse(await readFile(file,'utf8'));if(!validResult(p))continue;const r=await fetch(url+'/rest/v1/rpc/'+(p.p_mode?'record_cursebound_m13':'record_cursebound_match'),{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(p),signal:AbortSignal.timeout(5000)});if(r.ok){await unlink(file);states.set(p.p_match,'saved');if(states.size>1000)states.delete(states.keys().next().value);}}catch{}}}finally{flushing=false;}
}
export async function enqueueResult(p){if(!validResult(p))throw Error('Invalid server result');const root=dir(),file=join(root,p.p_match+'.json');await mkdir(root,{recursive:true});await writeFile(file+'.tmp',JSON.stringify(p),{mode:0o600});await rename(file+'.tmp',file);await flushResults();return states.get(p.p_match)||'queued';}
export const resultStatus=id=>states.get(id);
export function startResultWorker(){const timer=setInterval(()=>void flushResults().catch(()=>{}),5000);timer.unref();void flushResults().catch(()=>{});}
