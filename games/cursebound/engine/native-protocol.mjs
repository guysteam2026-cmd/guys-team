export const VERSION=5;
export const FULL_MAP_IDS=Object.freeze({arena:'square',garden:'garden',river:'river',roofs:'roofs',workshop:'workshop'});
export const FULL_SLOT_IDS=Object.freeze(['farqa','hibra','mawja','ranna','zawba','sakhro','thillo']);
export const MAP_IDS=Object.freeze({arena:'square',garden:'garden',river:'river',roofs:'roofs'});
export const SLOT_IDS=Object.freeze(['farqa','hibra','mawja','ranna']);
const id=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(value);
const finite=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
export const validChannel=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
export const validInput=d=>!!d&&(d.skill===undefined||(Number.isInteger(d.skill)&&d.skill>=0&&d.skill<=4&&finite(d.yaw,-Math.PI,Math.PI)&&['dash','hold','ult'].every(k=>typeof d[k]==='boolean')))&&finite(d.x,-1,1)&&finite(d.z,-1,1)&&['attack','jump','guard'].every(k=>typeof d[k]==='boolean');
function fullSnapshot(s,me){
 if(!s||s.native!==true||!Object.hasOwn(FULL_MAP_IDS,s.map)||!['loading','playing','finished'].includes(s.phase)||!Number.isSafeInteger(s.tick)||s.tick<0||s.tick>14400||!finite(s.clock,0,180)||!Number.isInteger(s.matchPhase)||s.matchPhase<0||s.matchPhase>4||!Array.isArray(s.players)||s.players.length<2||s.players.length>4||!id(me)||s.bounds!==19)return false;
 if(new Set(s.players.map(p=>p?.id)).size!==s.players.length||!s.players.some(p=>p?.id===me)||!(s.winner===null||s.players.some(p=>p?.id===s.winner)))return false;
 const numeric=o=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length<=160&&Object.values(o).every(v=>typeof v==='boolean'||Number.isFinite(v));
 const list=(v,max)=>Array.isArray(v)&&v.length<=max&&v.every(numeric);
 const w=s.world;if(!w||!Array.isArray(w.broken)||w.broken.length>128||!w.broken.every(x=>x===0||x===1)||!list(w.projs,256)||!list(w.zones,256)||!list(w.items,128)||!list(w.spirits,2)||w.spirits.length!==2||!numeric(w.seal)||!numeric(w.clash)||!list(s.events,96))return false;
 return s.players.every(p=>p&&id(p.id)&&Number.isInteger(p.slot)&&p.slot>=1&&p.slot<=7&&finite(p.x,-80,80)&&finite(p.z,-80,80)&&finite(p.y,-20,80)&&finite(p.hp,0,100)&&finite(p.yaw,-100,100)&&['vx','vy','vz'].every(k=>finite(p[k],-200,200))&&numeric(p.pose)&&p.pose.hp>=0&&['connected','loaded'].every(k=>typeof p[k]==='boolean'));
}
export function validSnapshot(s,me){
 if(s?.full===true)return fullSnapshot(s,me);
 if(!s||s.native!==true||!Object.hasOwn(MAP_IDS,s.map)||!['loading','playing','finished'].includes(s.phase)||!Number.isSafeInteger(s.tick)||s.tick<0||s.tick>5400||!Array.isArray(s.players)||s.players.length<2||s.players.length>4||!id(me))return false;
 const b={arena:8,garden:7,river:6,roofs:5}[s.map];
 if(s.bounds!==b||!s.players.some(p=>p?.id===me)||new Set(s.players.map(p=>p?.id)).size!==s.players.length||!(s.winner===null||s.players.some(p=>p?.id===s.winner)))return false;
 return s.players.every(p=>p&&id(p.id)&&Number.isInteger(p.slot)&&p.slot>=1&&p.slot<=4&&finite(p.x,-b,b)&&finite(p.z,-b,b)&&finite(p.y,0,4)&&finite(p.hp,0,100)&&finite(p.yaw,-Math.PI,Math.PI)&&finite(p.vx,-6,6)&&finite(p.vz,-6,6)&&finite(p.vy,-10,7)&&Number.isSafeInteger(p.attackTick)&&p.attackTick>=-1&&p.attackTick<=s.tick&&['guard','loaded','connected'].every(k=>typeof p[k]==='boolean'));
}
export function acceptsMessage(e,parent,origin,channel){return !!e&&e.source===parent&&e.origin===origin&&e.data?.version===VERSION&&e.data?.channel===channel;}
export function parentOrigin(location){
 const host=location.hostname;
 return ['localhost','127.0.0.1'].includes(host)?'http://localhost:3000':'https://guys-team-web.netlify.app';
}

export function trustedNativeOrigins(location){
 const origin=parentOrigin(location);
 return origin.startsWith('http://localhost')?[origin]:[origin,'https://deploy-preview-1--guys-team-web.netlify.app'];
}
export function acceptsTrustedNativeMessage(e,parent,location,channel,pinned=null){
 return trustedNativeOrigins(location).includes(e?.origin)&&(!pinned||e.origin===pinned)&&acceptsMessage(e,parent,e.origin,channel);
}
