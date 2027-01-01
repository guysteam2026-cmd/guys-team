import {randomInt,randomUUID} from 'node:crypto';
import {Match,kits,maps,states,phases,command} from '../../games/cursebound/engine/original-sim.mjs';
const slots=['farqa','hibra','mawja','ranna','zawba','sakhro','thillo'];
const mapName={arena:'square',garden:'garden',river:'river',roofs:'roofs',workshop:'workshop'};
const bools=['attack','jump','guard','dash','hold','ult'];
const valid=(d)=>d&&typeof d==='object'&&!Array.isArray(d)&&Number.isSafeInteger(d.seq)&&d.seq>=0&&d.seq<=1000000&&Number.isFinite(d.x)&&Math.abs(d.x)<=1&&Number.isFinite(d.z)&&Math.abs(d.z)<=1&&Number.isFinite(d.yaw)&&Math.abs(d.yaw)<=Math.PI&&bools.every(k=>typeof d[k]==='boolean')&&Number.isInteger(d.skill)&&d.skill>=0&&d.skill<=4;
const primitive=o=>Object.fromEntries(Object.entries(o).filter(([k,v])=>typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v)));
export class FullCombat{
 constructor(ids,{map='arena',slots:chosen={},seed=randomInt(2147483647)}={}){
  if(ids.length<2||ids.length>4||new Set(ids).size!==ids.length||!Object.hasOwn(mapName,map))throw Error('Invalid match');
  this.id=randomUUID();this.ids=ids;this.map=map;this.seed=seed;this.phase='loading';this.tickNo=0;this.loadTicks=0;this.winner=null;this.reason=null;this.loaded=new Set();this.disconnected=new Set();this.departed=new Set();this.events=[];this.eventId=0;this.saveStatus='pending';
  this.players=new Map(ids.map((id,i)=>[id,{id,i,slot:Number.isInteger(chosen[id])&&chosen[id]>=1&&chosen[id]<=7?chosen[id]:1,seq:-1,last:-100,cmd:command(),edges:{}}]));
  this.match=new Match({mode:'ffa',arena:maps.findIndex(m=>m.id===mapName[map]),seed,seats:[...this.players.values()].map(p=>({name:'',kit:kits.findIndex(k=>k.id===slots[p.slot-1]),bot:false}))});
 }
 markLoaded(id){if(this.phase!=='loading'||!this.players.has(id)||this.disconnected.has(id))return false;this.loaded.add(id);if(this.loaded.size===this.players.size)this.phase='playing';return true;}
 input(id,d){const p=this.players.get(id);if(!p||this.phase!=='playing'||this.disconnected.has(id)||this.departed.has(id)||!valid(d)||d.seq<=p.seq||d.seq-p.seq>2048)return false;
  const n=Math.max(1,Math.hypot(d.x,d.z));p.seq=d.seq;p.last=this.tickNo;Object.assign(p.cmd,{mx:d.x/n,mz:d.z/n,yaw:d.yaw,block:d.guard,hold:d.hold});
  for(const [a,b] of [['m1','attack'],['jump','jump'],['dash','dash'],['ult','ult']])p.edges[a] ||=d[b];if(d.skill)p.edges.skill=d.skill;return true;}
 step(){if(this.phase==='loading'){if(++this.loadTicks>=5400)this.finish(null,'load-timeout');return;}if(this.phase!=='playing')return;
  this.tickNo++;
  for(const p of this.players.values()){const f=this.match.w.fighters[p.i],fresh=this.tickNo-p.last<=18&&!this.disconnected.has(p.id)&&!this.departed.has(p.id);Object.assign(this.match.w.cmds[p.i],command(),fresh?p.cmd:{yaw:f.yaw},fresh?p.edges:{});p.edges={};}
  this.match.step();this.match.w.drain(e=>{this.events.push({...e,eventId:++this.eventId});});this.events=this.events.slice(-96);
  if(this.match.phase===phases.END)this.finish(this.ids[this.match.winner]??null);
  if(this.tickNo>=14400&&this.phase==='playing')this.finish(this.ids[this.match.ranking()[0]?.id]??null);
 }
 finish(winner,reason=null){if(this.phase==='finished')return;this.phase='finished';this.winner=winner;this.reason=reason;if(reason)this.saveStatus='cancelled';}
 connection(id,connected){const p=this.players.get(id);if(!p||this.departed.has(id))return;if(connected)this.disconnected.delete(id);else{this.disconnected.add(id);if(this.phase==='loading')this.loaded.delete(id);}p.cmd=command();p.edges={};p.last=-100;}
 leave(id){if(this.phase==='finished'||!this.players.has(id))return;if(this.phase==='loading'){this.finish(null,'player-left');return;}this.connection(id,false);this.departed.add(id);const f=this.match.w.fighters[this.players.get(id).i];f.active=false;f.hp=0;f.state=states.DEAD;this.match.w.dropWorld(f);const alive=this.ids.filter(x=>!this.departed.has(x));if(alive.length<=1)this.finish(alive[0]??null);}
 snapshot(){const m=this.match,w=m.w;return {full:true,native:true,matchId:this.id,seed:this.seed,phase:this.phase,map:this.map,bounds:w.arena.half,tick:this.tickNo,clock:m.clock,matchPhase:m.phase,winner:this.winner,reason:this.reason,saveStatus:this.saveStatus,
 players:[...this.players.values()].map(p=>{const f=w.fighters[p.i];return {id:p.id,slot:p.slot,x:f.x,y:f.y,z:f.z,yaw:f.yaw,vx:f.vx,vy:f.vy,vz:f.vz,hp:Math.max(0,Math.min(100,Math.round(f.hp/f.maxHp*100))),seq:p.seq,guard:f.state===states.BLOCK,connected:!this.disconnected.has(p.id),loaded:this.loaded.has(p.id),pose:primitive(f),attackTick:-1,score:f.score};}),
 world:{broken:Array.from(w.broken),projs:w.projs.map(primitive),zones:w.zones.map(primitive),items:w.items.map(primitive),spirits:w.spirits.map(primitive),seal:primitive(w.seal),clash:primitive(w.clash)},events:this.events};}
 result(identities){if(this.phase!=='finished'||this.reason)return null;return {p_match:this.id,p_map:this.map,p_winner:this.winner?identities.get(this.winner):null,p_players:[...this.players.values()].map(p=>{const f=this.match.w.fighters[p.i];return {player_id:identities.get(p.id),slot:p.slot,kos:f.kills,deaths:f.deaths,score:f.score,forfeit:this.departed.has(p.id)};})};}
}
