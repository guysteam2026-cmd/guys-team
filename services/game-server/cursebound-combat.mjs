import {nativeObstacles} from './cursebound-native-layout.mjs';
// M4/M5 authoritative combat. Native mode constrains the original scene's central play area.
const boundsByMap={arena:8,garden:7,river:6,roofs:5};
const clamp=(v,b)=>Math.max(-b,Math.min(b,v));
const neutral=()=>({x:0,z:0,guard:false});
export class Combat {
 constructor(ids,{map="arena",slots={},native=false}={}){
  if(ids.length<2||ids.length>4||new Set(ids).size!==ids.length)throw Error('Invalid roster');
  if(!Object.hasOwn(boundsByMap,map))throw Error('Invalid map');
  this.native=native;this.map=map;this.bounds=boundsByMap[map];this.disconnected=new Set();this.loaded=new Set();this.loadTicks=0;
  this.tickNo=0;this.phase=native?'loading':'playing';this.winner=null;this.reason=null;
  this.players=new Map(ids.map((id,i)=>{
   const a=i*2*Math.PI/ids.length,x=Math.cos(a)*3,z=Math.sin(a)*3;
   return [id,{id,slot:Number.isInteger(slots[id])&&slots[id]>=1&&slots[id]<=4?slots[id]:1,x,z,y:0,vy:0,vx:0,vz:0,yaw:Math.atan2(-x,-z),guard:false,attackTick:-1,hp:100,seq:-1,input:neutral(),last:0,cooldown:0,jump:false,attack:false}];
  }));
 }
 markLoaded(id){
  if(!this.native||this.phase!=='loading'||!this.players.has(id)||this.disconnected.has(id))return false;
  this.loaded.add(id);
  if(this.loaded.size===this.players.size&&!this.disconnected.size)this.phase='playing';
  return true;
 }
 abortLoading(reason){if(this.phase==='loading'){this.phase='finished';this.reason=reason;}}
 input(id,d){
  const p=this.players.get(id);
  if(this.phase!=='playing'||!p||this.disconnected.has(id)||p.hp<=0||!d||!Number.isSafeInteger(d.seq)||d.seq<0||d.seq<=p.seq||!['x','z'].every(k=>Number.isFinite(d[k])&&Math.abs(d[k])<=1)||!['guard','jump','attack'].every(k=>typeof d[k]==='boolean'))return false;
  p.seq=d.seq;p.last=this.tickNo;p.input={x:d.x,z:d.z,guard:d.guard};p.jump ||=d.jump;p.attack ||=d.attack;return true;
 }
 blocked(x,z){return this.native&&nativeObstacles[this.map].some(r=>x>r.x0-.36&&x<r.x1+.36&&z>r.z0-.36&&z<r.z1+.36);}
 step(){
  if(this.phase==='loading'){if(++this.loadTicks>=2700)this.abortLoading('load-timeout');return;}
  if(this.phase!=='playing')return;
  this.tickNo++;const hits=[];
  for(const p of this.players.values()){
   if(!p.hp)continue;
   const fresh=!this.disconnected.has(p.id)&&this.tickNo-p.last<=9;
   const i=fresh?p.input:neutral(),n=Math.max(1,Math.hypot(i.x,i.z)),speed=i.guard?2:5;
   const oldX=p.x,oldZ=p.z,nx=clamp(p.x+i.x/n*speed/30,this.bounds),nz=clamp(p.z+i.z/n*speed/30,this.bounds);
   if(!this.blocked(nx,p.z))p.x=nx;
   if(!this.blocked(p.x,nz))p.z=nz;
   p.vx=(p.x-oldX)*30;p.vz=(p.z-oldZ)*30;p.guard=i.guard;
   if(Math.hypot(p.vx,p.vz)>.01)p.yaw=Math.atan2(p.vx,p.vz);
   if(fresh&&p.jump&&p.y===0)p.vy=6;
   p.vy-=18/30;p.y=Math.max(0,p.y+p.vy/30);if(!p.y)p.vy=0;
   p.jump=false;p.cooldown=Math.max(0,p.cooldown-1);
   if(fresh&&p.attack&&!p.cooldown&&!i.guard){p.cooldown=15;p.attackTick=this.tickNo;hits.push(p);}
   p.attack=false;
  }
  const damage=new Map();
  for(const p of hits){
   const targets=[...this.players.values()].filter(q=>q!==p&&q.hp>0&&Math.hypot(q.x-p.x,q.z-p.z)<=2&&Math.abs(q.y-p.y)<=1.2).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
   const q=targets[0];if(q){if(this.native)p.yaw=Math.atan2(q.x-p.x,q.z-p.z);damage.set(q,(damage.get(q)||0)+(this.tickNo-q.last<=9&&!this.disconnected.has(q.id)&&q.input.guard?4:15));}
  }
  for(const [p,d] of damage)p.hp=Math.max(0,p.hp-d);
  const alive=[...this.players.values()].filter(p=>p.hp>0);
  if(alive.length<=1||this.tickNo>=5400){this.phase='finished';this.winner=alive.length===1?alive[0].id:null;}
 }
 connection(id,connected){
  const p=this.players.get(id);if(!p)return;
  if(connected)this.disconnected.delete(id);else{this.disconnected.add(id);if(this.phase==='loading')this.loaded.delete(id);}
  p.input=neutral();p.jump=false;p.attack=false;p.last=-100;p.vx=p.vz=0;p.guard=false;
 }
 leave(id){const p=this.players.get(id);if(!p)return;if(this.phase==='loading'){this.abortLoading('player-left');return;}if(this.phase==='playing'){p.hp=0;this.connection(id,false);}}
 snapshot(){return {phase:this.phase,map:this.map,bounds:this.bounds,tick:this.tickNo,winner:this.winner,reason:this.reason,native:this.native,players:[...this.players.values()].map(({id,slot,x,y,z,hp,seq,yaw,vx,vy,vz,guard,attackTick})=>({id,slot,x,y,z,hp,seq,yaw,vx,vy,vz,guard,attackTick,loaded:this.loaded.has(id),connected:!this.disconnected.has(id)}))};}
}
