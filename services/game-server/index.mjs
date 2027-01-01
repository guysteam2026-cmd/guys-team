import {CurseboundTournamentRoom} from './tournament-room.mjs';
import {CurseboundPartyRoom} from './party-room.mjs';
import {SkillQueueRoom,SkillMatchRoom,skillMetrics} from './skill-room.mjs';
import {CurseboundFullRoom,CurseboundRankedRoom} from './cursebound-full-room.mjs';
import {startResultWorker} from './cursebound-results.mjs';
import {CurseboundLobby,CurseboundNativeLobby} from './cursebound-lobby.mjs';
import {MessageBudget,validHit,validToken} from './security.mjs';
import {Server,Room} from '@colyseus/core';
import {WebSocketTransport} from '@colyseus/ws-transport';
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {resultPayload,verifyPlayer,persistResult} from './competitive.mjs';
import {Match} from './match.mjs';
class Arena extends Room {
 maxClients=4;
 budgets=new Map(); identities=new Map(); matchId=randomUUID(); saving=false; saved=false; retryAt=0;
 async onAuth(client,options){if(options.token==null)return {uid:null};if(!validToken(options.token))throw Error('Invalid token');const uid=await verifyPlayer(options.token);if(!uid)throw Error('Invalid account');return {uid};}
 async saveResult(){if(this.saved||this.saving||Date.now()<this.retryAt)return;const payload=resultPayload(this.match,this.identities,this.matchId);if(!payload)return;this.saving=true;try{await persistResult(payload);this.saved=true;}catch(e){console.error(e.message);this.retryAt=Date.now()+5000;}finally{this.saving=false;}}
 onCreate(options){this.match=new Match();this.setPrivate(options.private===true);this.onMessage('start',client=>{if(this.budgets.get(client.sessionId)?.allow()&&this.match.players.get(client.sessionId)?.connected&&this.match.start())this.lock();});this.onMessage('hit',(client,data)=>{if(this.budgets.get(client.sessionId)?.allow()&&validHit(data))this.match.hit(client.sessionId,data.target);});this.setSimulationInterval(()=>{this.match.tick();void this.saveResult();this.broadcast('snapshot',this.match.snapshot());},100);}
 onJoin(client,options,auth){const uid=auth?.uid;if(uid&&[...this.identities.values()].includes(uid))throw Error('Account already joined');this.match.add(client.sessionId);this.budgets.set(client.sessionId,new MessageBudget());this.identities.set(client.sessionId,uid);}
 async onLeave(client,consented){this.match.connection(client.sessionId,false);if(!consented){try{await this.allowReconnection(client,15);this.match.connection(client.sessionId,true);return;}catch{}}this.budgets.delete(client.sessionId);this.match.remove(client.sessionId);if(this.match.phase==='waiting')this.identities.delete(client.sessionId);}
}
const server=createServer((req,res)=>{if(req.url==='/health'){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({ok:true,release:'M14.3-preview',skillQueue:skillMetrics(),rooms:['arena','cursebound_lobby','cursebound_native','cursebound_full','cursebound_ranked','cursebound_skill_queue','cursebound_skill_match','cursebound_party','cursebound_tournament']}));}else{res.writeHead(404);res.end();}});
const gameServer=new Server({transport:new WebSocketTransport({server})});gameServer.define('arena',Arena);gameServer.define('cursebound_lobby',CurseboundLobby);gameServer.define('cursebound_native',CurseboundNativeLobby);gameServer.define('cursebound_full',CurseboundFullRoom);gameServer.define('cursebound_ranked',CurseboundRankedRoom);gameServer.define('cursebound_skill_queue',SkillQueueRoom);gameServer.define('cursebound_skill_match',SkillMatchRoom);gameServer.define('cursebound_party',CurseboundPartyRoom);gameServer.define('cursebound_tournament',CurseboundTournamentRoom);startResultWorker();await gameServer.listen(Number(process.env.PORT||2567));console.log('GUYS Multiplayer :2567');
