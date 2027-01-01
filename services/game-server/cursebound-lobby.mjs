import {trackRoom,untrackRoom,publishRoom,canAdmit,clusterHealthy} from './runtime.mjs';
import {Combat} from './cursebound-combat.mjs';
import {Room} from '@colyseus/core';
import {MessageBudget,validToken} from './security.mjs';
import {verifyPlayer} from './competitive.mjs';
import {LobbyState} from './cursebound-lobby-state.mjs';
export class CurseboundLobby extends Room {
 maxClients=4;native=false;
 lobby=new LobbyState();budgets=new Map();combat=null;inputs=new Map();frame=0;
 async onAuth(_client,options){if(this.native&&options?.protocol!==5)throw Error('M5 client required');if(!validToken(options?.token))throw Error('Sign in required');const uid=await verifyPlayer(options.token);if(!uid)throw Error('Invalid account');return {uid};}
 onCreate(options){trackRoom(this);this.setPrivate(options.private===true);this.onMessage('select',(c,v)=>{if(this.budgets.get(c.sessionId)?.allow())this.lobby.select(c.sessionId,v);});this.onMessage('select-map',(c,v)=>{if(this.budgets.get(c.sessionId)?.allow())this.lobby.selectMap(c.sessionId,v);});this.onMessage('ready',(c,v)=>{if(this.budgets.get(c.sessionId)?.allow())this.lobby.ready(c.sessionId,v);});this.onMessage('prepare',c=>{if(this.budgets.get(c.sessionId)?.allow()&&this.lobby.prepare(c.sessionId)){void this.lock();this.combat=new Combat([...this.lobby.players.keys()],{native:this.native,map:this.lobby.map,slots:Object.fromEntries([...this.lobby.players].map(([id,p])=>[id,p.slot]))});}});this.onMessage('native-ready',c=>{if(this.native&&this.budgets.get(c.sessionId)?.allow())this.combat?.markLoaded(c.sessionId);});this.onMessage('combat-input',(c,d)=>{if(this.inputs.get(c.sessionId)?.allow())this.combat?.input(c.sessionId,d);});this.setSimulationInterval(()=>{if(!clusterHealthy()){void this.disconnect();return;}this.combat?.step();this.frame++;if(this.combat&&this.frame%2===0)this.broadcast('combat',this.combat.snapshot());if(this.frame%6===0)this.broadcast('lobby',{...this.lobby.snapshot(),native:this.native});},1000/30);}
 async onJoin(c,_options,auth){if(!canAdmit())throw Error('Worker unavailable');await publishRoom();if(!auth?.uid)throw Error('Sign in required');this.lobby.join(c.sessionId,auth.uid);this.budgets.set(c.sessionId,new MessageBudget());this.inputs.set(c.sessionId,new MessageBudget({capacity:40,perSecond:30}));}
 onDispose(){untrackRoom(this);}
 async onLeave(c,consented){if(this.combat&&!consented&&['playing','loading'].includes(this.combat.phase)&&this.budgets.has(c.sessionId)){this.combat.connection(c.sessionId,false);try{await this.allowReconnection(c,15);this.combat.connection(c.sessionId,true);return;}catch{}}if(!this.budgets.delete(c.sessionId))return;this.inputs.delete(c.sessionId);if(this.combat){this.combat.leave(c.sessionId);return;}this.lobby.leave(c.sessionId);if(this.lobby.phase==='waiting'&&this.lobby.players.size<4)void this.unlock();}
}

export class CurseboundNativeLobby extends CurseboundLobby {native=true;}
