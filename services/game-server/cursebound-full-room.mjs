import {Room} from '@colyseus/core';
import {MessageBudget,validToken} from './security.mjs';
import {verifyPlayer} from './competitive.mjs';
import {LobbyState} from './cursebound-lobby-state.mjs';
import {FullCombat} from './cursebound-full.mjs';
import {enqueueResult,resultStatus} from './cursebound-results.mjs';
export class CurseboundFullRoom extends Room{
 maxClients=4;lobby=new LobbyState(true);budgets=new Map();inputs=new Map();identities=new Map();combat=null;frame=0;carry=0;saving=false;
 async onAuth(_c,o){if(o?.protocol!==12||!validToken(o.token))throw Error('M12 sign-in required');const uid=await verifyPlayer(o.token);if(!uid)throw Error('Invalid account');return {uid};}
 onCreate(o){
  this.setPrivate(o.private===true);
  const allowed=c=>this.budgets.get(c.sessionId)?.allow();
  this.onMessage('select',(c,v)=>{if(allowed(c))this.lobby.select(c.sessionId,v);});
  this.onMessage('select-map',(c,v)=>{if(allowed(c))this.lobby.selectMap(c.sessionId,v);});
  this.onMessage('ready',(c,v)=>{if(allowed(c))this.lobby.ready(c.sessionId,v);});
  this.onMessage('prepare',c=>{if(allowed(c)&&this.lobby.prepare(c.sessionId)){void this.lock();this.combat=new FullCombat([...this.lobby.players.keys()],{map:this.lobby.map,slots:Object.fromEntries([...this.lobby.players].map(([k,p])=>[k,p.slot]))});}});
  this.onMessage('native-ready',c=>{if(allowed(c))this.combat?.markLoaded(c.sessionId);});
  this.onMessage('combat-input',(c,d)=>{if(this.inputs.get(c.sessionId)?.allow())this.combat?.input(c.sessionId,d);});
  this.setSimulationInterval(delta=>{
   // 60 Hz simulation, capped catch-up to avoid a spiral under overload; 20 Hz snapshots.
   this.carry=Math.min(100,this.carry+Math.min(100,delta));while(this.carry>=1000/60){this.carry-=1000/60;this.combat?.step();this.frame++;if(this.frame%3===0&&this.combat)this.broadcast('combat',this.combat.snapshot());if(this.frame%12===0)this.broadcast('lobby',{...this.lobby.snapshot(),native:true,full:true});}
   if(this.combat?.saveStatus==='queued'&&resultStatus(this.combat.id)==='saved')this.combat.saveStatus='saved';this.save();
  },1000/60);
 }
 onJoin(c,_o,auth){if(!auth?.uid)throw Error('Sign in required');this.lobby.join(c.sessionId,auth.uid);this.identities.set(c.sessionId,auth.uid);this.budgets.set(c.sessionId,new MessageBudget());this.inputs.set(c.sessionId,new MessageBudget({capacity:40,perSecond:30}));}
 save(){if(this.saving||!this.combat||this.combat.phase!=='finished'||this.combat.reason||this.combat.saveStatus!=='pending')return;this.saving=true;const c=this.combat;void enqueueResult(c.result(this.identities)).then(status=>{c.saveStatus=status;}).catch(()=>{c.saveStatus='failed';}).finally(()=>{this.saving=false;});}
 async onLeave(c,consented){if(this.combat&&!consented&&this.combat.phase!=='finished'){this.combat.connection(c.sessionId,false);try{await this.allowReconnection(c,15);this.combat.connection(c.sessionId,true);return;}catch{}}
  this.budgets.delete(c.sessionId);this.inputs.delete(c.sessionId);if(this.combat){this.combat.leave(c.sessionId);this.save();}else{this.identities.delete(c.sessionId);this.lobby.leave(c.sessionId);if(this.lobby.players.size<4)void this.unlock();}
 }
}
