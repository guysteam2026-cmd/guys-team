import {randomUUID} from 'node:crypto';
import {monitorEventLoopDelay} from 'node:perf_hooks';
const id=randomUUID(), rooms=new Map(), leases=new Map();
const num=(v,f,min,max)=>{const n=Number(v??f);if(!Number.isInteger(n)||n<min||n>max)throw Error('Invalid runtime limit');return n;};
const capacity=num(process.env.GUYS_MAX_ROOMS,100,1,1000);
export const clusterEnabled=process.env.GUYS_CLUSTER==='1';
export const endpoint=process.env.GUYS_PUBLIC_URL??'';
const endpointValid=v=>typeof v==='string'&&/^wss?:\/\/[A-Za-z0-9.-]+(?::[0-9]{1,5})?$/.test(v)&&v.length<=200;
const allowed=new Set((process.env.GUYS_CLUSTER_PEERS??'').split(',').map(v=>v.trim()).filter(Boolean));
if(clusterEnabled&&(!endpointValid(endpoint)||!allowed.has(endpoint)||[...allowed].some(v=>!endpointValid(v))))throw Error('Cluster requires an explicit trusted worker endpoint allowlist');
if(clusterEnabled&&process.env.NODE_ENV==='production'&&[...allowed].some(v=>!v.startsWith('wss://')))throw Error('Production worker endpoints must use WSS');
const metrics={roomsCreated:0,roomLimit:0,rejectedAuth:0,authBusy:0,invalidInput:0,rateLimited:0,unknownMessage:0,leaseDenied:0,heartbeatErrors:0,routeErrors:0,overloadTicks:0};
export const count=(name)=>{if(Object.hasOwn(metrics,name))metrics[name]++;};
const loop=monitorEventLoopDelay({resolution:20});loop.enable();let loopP99=0;
const sampler=setInterval(()=>{loopP99=Math.round(loop.percentile(99)/1e6);loop.reset();},10000);sampler.unref();
let started=false,last=0,fenced=false,draining=false,serial=Promise.resolve();
function ordered(fn){const p=serial.then(fn);serial=p.catch(()=>{});return p;}
async function rpc(name,body){const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)throw Error('Runtime database unavailable');const r=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(4000)});if(!r.ok)throw Error('Runtime database unavailable');return r.json();}
export function clusterHealthy(){if(!clusterEnabled)return true;if(started&&performance.now()-last>25000)fenced=true;return started&&!fenced;}
export const canAdmit=()=>!draining&&clusterHealthy();
function heartbeat(){return ordered(async()=>{
 if(started&&!clusterHealthy())throw Error('Worker fenced; restart required');
 try{const result=await rpc('runtime_heartbeat',{p_worker:id,p_endpoint:endpoint,p_accepting:!draining,p_capacity:capacity,p_players:[...rooms.values()].reduce((n,r)=>n+r.clients.length,0),p_rooms:[...rooms.keys()],p_leases:[...leases].map(([player,owner])=>({player,owner}))});if(result!==true)throw Error('Heartbeat denied');last=performance.now();started=true;return true;}catch(e){count('heartbeatErrors');throw e;}
 });}
export async function startRuntime(){if(clusterEnabled){await heartbeat();const t=setInterval(()=>void heartbeat().catch(()=>{}),5000);t.unref();}}
export function trackRoom(room){if(!canAdmit()||rooms.size>=capacity){count('roomLimit');throw Error('Game service at capacity or draining');}rooms.set(room.roomId,room);count('roomsCreated');}
export function untrackRoom(room){rooms.delete(room.roomId);}
export async function publishRoom(){if(clusterEnabled){if(!canAdmit())throw Error('Worker unavailable');await heartbeat();}}
export async function route(kind,room=null){if(!clusterEnabled)return {endpoint:null};if(!clusterHealthy())throw Error('Worker unavailable');const result=await rpc('runtime_route',{p_kind:kind,p_room:room});if(!result||!allowed.has(result.endpoint)||!endpointValid(result.endpoint))throw Error('No trusted worker available');return result;}
export async function requireCoordinator(kind){if(clusterEnabled&&(await route(kind)).worker!==id)throw Error('Join through platform matchmaking');}
export async function runtimeLease(action,player,owner,previous=null){
 if(!clusterEnabled)return true;
 return ordered(async()=>{
  if(action!=='release'&&!canAdmit())return false;
  if(action==='release'&&leases.get(player)===owner)leases.delete(player);
  try{const ok=await rpc('runtime_lease',{p_action:action,p_player:player,p_worker:id,p_owner:owner,p_previous:previous});
   if(ok===true&&action!=='release')leases.set(player,owner);
   if(ok!==true)count('leaseDenied');return ok===true;
  }catch{count('leaseDenied');return false;}
 });
}
export const beginDrain=async()=>{draining=true;if(clusterEnabled)await heartbeat().catch(()=>{});};
export const runtimeMetrics=()=>({mode:clusterEnabled?'cluster':'single',ready:canAdmit(),draining,rooms:rooms.size,capacity,clients:[...rooms.values()].reduce((n,r)=>n+r.clients.length,0),activeMatches:[...rooms.values()].filter(r=>r.combat?.phase==='playing'||r.combat?.phase==='loading'||r.match?.phase==='playing').length,loopP99Ms:loopP99,counters:{...metrics}});
export function cancelActiveRooms(){for(const room of rooms.values()){if(room.combat&&room.combat.phase!=='finished'&&typeof room.combat.finish==='function')room.combat.finish(null,'server-shutdown');else if(room.combat?.phase==='finished')room.save?.();}}
