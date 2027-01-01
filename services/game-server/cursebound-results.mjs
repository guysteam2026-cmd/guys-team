// Server-only durable result outbox. Mount a persistent disk at CURSEBOUND_OUTBOX_DIR in production.
import {mkdir,open,link,rename,readdir,readFile,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
const dir=()=>process.env.CURSEBOUND_OUTBOX_DIR||'.cursebound-outbox';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function validResult(p){return !!p&&(p.p_mode===undefined||(p.p_mode==='casual'&&p.p_season===null)||(p.p_mode==='ranked'&&typeof p.p_season==='string'&&/^\d{4}-(0[1-9]|1[0-2])-01$/.test(p.p_season)&&p.p_players?.length===2))&&((p.p_fixture===undefined&&p.p_room===undefined)||(uuid(p.p_fixture)&&typeof p.p_room==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(p.p_room)&&p.p_mode==='casual'&&p.p_map==='arena'&&p.p_players?.length===2))&&uuid(p.p_match)&&['arena','garden','river','roofs','workshop'].includes(p.p_map)&&Array.isArray(p.p_players)&&p.p_players.length>=2&&p.p_players.length<=4&&new Set(p.p_players.map(x=>x?.player_id)).size===p.p_players.length&&p.p_players.every(x=>x&&uuid(x.player_id)&&Number.isInteger(x.slot)&&x.slot>=1&&x.slot<=7&&['kos','deaths','score'].every(k=>Number.isInteger(x[k])&&x[k]>=0&&x[k]<=500)&&typeof x.forfeit==='boolean')&&(p.p_winner===null||p.p_players.some(x=>x.player_id===p.p_winner&&!x.forfeit));}
// Atomic immutable queue files; fsync before accepting a result. Corrupted files are retained.
let flushing=null,cursor=0;const states=new Map(), writes=new Set();
const stats={pending:0,invalid:0,failures:0,saved:0,writeFailures:0};
export const outboxMetrics=()=>({...stats});
function saved(id){states.set(id,'saved');stats.saved++;if(states.size>1000)states.delete(states.keys().next().value);}
async function syncDirectory(root){let handle;try{handle=await open(root,'r');await handle.sync();}catch(e){if(!['EINVAL','EPERM','EISDIR','ENOTSUP'].includes(e.code))throw e;}finally{await handle?.close();}}
async function flushBatch(){const root=dir(),url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)return;
 await mkdir(root,{recursive:true});const names=(await readdir(root)).filter(x=>/^[0-9a-f-]{36}\.json$/i.test(x)).sort();stats.pending=names.length;if(!names.length){cursor=0;return;}
 const limit=Math.min(16,names.length);const selected=Array.from({length:limit},(_,i)=>names[(cursor+i)%names.length]);cursor=(cursor+limit)%names.length;
 async function send(name){const file=join(root,name);let p;try{p=JSON.parse(await readFile(file,'utf8'));if(!validResult(p)||name!==p.p_match+'.json')throw Error('Invalid record');}
 catch(e){if(e.code==='ENOENT')return;stats.invalid++;await rename(file,file+'.invalid').catch(()=>{});return;}
 try{const r=await fetch(url+'/rest/v1/rpc/'+(p.p_fixture?'record_cursebound_tournament':p.p_mode?'record_cursebound_m13':'record_cursebound_match'),{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(p),signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error('Result unavailable');await unlink(file);saved(p.p_match);stats.pending=Math.max(0,stats.pending-1);}catch{stats.failures++;}
 }
 for(let i=0;i<selected.length;i+=4)await Promise.all(selected.slice(i,i+4).map(send));
}
export function flushResults(){if(!flushing)flushing=flushBatch().finally(()=>{flushing=null;});return flushing;}
async function durableWrite(p){const root=dir(),file=join(root,p.p_match+'.json');const tmp=file+'.'+randomUUID()+'.tmp';let h;
 try{await mkdir(root,{recursive:true});h=await open(tmp,'wx',0o600);await h.writeFile(JSON.stringify(p));await h.sync();await h.close();h=null;
  try{await link(tmp,file);}catch(e){if(e.code!=='EEXIST')throw e;const previous=JSON.parse(await readFile(file,'utf8'));if(JSON.stringify(previous)!==JSON.stringify(p))throw Error('Conflicting queued result');}
  await syncDirectory(root);
 }finally{await h?.close();await unlink(tmp).catch(()=>{});}
}
export async function enqueueResult(p){if(!validResult(p))throw Error('Invalid server result');if(states.get(p.p_match)==='saved')return 'saved';const writing=durableWrite(p);writes.add(writing);try{await writing;}catch(e){stats.writeFailures++;throw e;}finally{writes.delete(writing);}await flushResults();return states.get(p.p_match)||'queued';}
export const resultStatus=id=>states.get(id);
export async function settleOutbox(){await Promise.allSettled([...writes]);await flushResults();}
export function startResultWorker(){const timer=setInterval(()=>void flushResults().catch(()=>{stats.failures++;}),5000);timer.unref();void flushResults().catch(()=>{stats.failures++;});}
