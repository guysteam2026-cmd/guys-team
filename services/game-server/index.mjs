import {startRuntime,trackRoom,untrackRoom,publishRoom,canAdmit,clusterHealthy,runtimeMetrics,route,beginDrain,cancelActiveRooms,count} from './runtime.mjs';
import {guardMatchmaking} from './http-guard.mjs';
import {CurseboundTournamentRoom} from './tournament-room.mjs';
import {CurseboundPartyRoom} from './party-room.mjs';
import {SkillQueueRoom,SkillMatchRoom,skillMetrics} from './skill-room.mjs';
import {CurseboundFullRoom,CurseboundRankedRoom} from './cursebound-full-room.mjs';
import {startResultWorker,outboxMetrics,settleOutbox} from './cursebound-results.mjs';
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
 onCreate(options){trackRoom(this);this.match=new Match();this.setPrivate(options.private===true);this.onMessage('start',client=>{if(this.budgets.get(client.sessionId)?.allow()&&this.match.players.get(client.sessionId)?.connected&&this.match.start())this.lock();});this.onMessage('hit',(client,data)=>{if(this.budgets.get(client.sessionId)?.allow()&&validHit(data))this.match.hit(client.sessionId,data.target);});this.setSimulationInterval(()=>{if(!clusterHealthy()){void this.disconnect();return;}this.match.tick();void this.saveResult();this.broadcast('snapshot',this.match.snapshot());},100);}
 async onJoin(client,options,auth){if(!canAdmit())throw Error('Worker unavailable');await publishRoom();const uid=auth?.uid;if(uid&&[...this.identities.values()].includes(uid))throw Error('Account already joined');this.match.add(client.sessionId);this.budgets.set(client.sessionId,new MessageBudget());this.identities.set(client.sessionId,uid);}
 onDispose(){untrackRoom(this);}
 async onLeave(client,consented){this.match.connection(client.sessionId,false);if(!consented){try{await this.allowReconnection(client,15);this.match.connection(client.sessionId,true);return;}catch{}}this.budgets.delete(client.sessionId);this.match.remove(client.sessionId);if(this.match.phase==='waiting')this.identities.delete(client.sessionId);}
}
const release='M14.8-rc';
const routeBudget=new MessageBudget({capacity:80,perSecond:20});let routeInFlight=0;
const origins=new Set((process.env.GUYS_WEB_ORIGINS||'https://guys-team-web.netlify.app,http://localhost:3000').split(',').map(s=>s.trim()));
const send=(res,code,value,headers={})=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store',...headers});res.end(JSON.stringify(value));};
const server=createServer({requestTimeout:15000,headersTimeout:10000,maxHeaderSize:16384},async(req,res)=>{
 const path=new URL(req.url??'/','http://localhost');
 if(path.pathname==='/health'&&req.method==='GET')return send(res,200,{ok:true,release,skillQueue:skillMetrics(),runtime:runtimeMetrics(),outbox:outboxMetrics(),rooms:['arena','cursebound_lobby','cursebound_native','cursebound_full','cursebound_ranked','cursebound_skill_queue','cursebound_skill_match','cursebound_party','cursebound_tournament']});
 if(path.pathname==='/ready'&&req.method==='GET')return send(res,canAdmit()?200:503,{ok:canAdmit(),release});
 if(path.pathname==='/route'&&req.method==='GET'){
  const origin=req.headers.origin;const headers=origin&&origins.has(origin)?{'Access-Control-Allow-Origin':origin,Vary:'Origin'}:{};
  if(origin&&!origins.has(origin))return send(res,403,{error:'Origin not allowed'});
  const kind=path.searchParams.get('kind')??'quick',code=path.searchParams.get('room');
  if(!['ranked','skill','quick','private','party','tournament','arena','join'].includes(kind)||(code!==null&&!/^[A-Za-z0-9_-]{1,80}$/.test(code))||(kind==='join'&&!code))return send(res,400,{error:'Invalid route'},headers);
  if(routeInFlight>=32||!routeBudget.allow()){count('rateLimited');return send(res,429,{error:'Route capacity exceeded'},headers);}routeInFlight++;try{const target=await route(kind,code);return send(res,200,{endpoint:target.endpoint},headers);}catch{count('routeErrors');return send(res,503,{error:'Room or server unavailable'},headers);}finally{routeInFlight--;}
 }
 send(res,404,{error:'Not found'});
});
const gameServer=new Server({transport:new WebSocketTransport({server,maxPayload:4096,perMessageDeflate:false})});guardMatchmaking(gameServer);
gameServer.onBeforeShutdown(async()=>{await beginDrain();cancelActiveRooms();await Promise.race([settleOutbox().catch(()=>{}),new Promise(r=>setTimeout(r,8000))]);});
gameServer.define('arena',Arena);gameServer.define('cursebound_lobby',CurseboundLobby);gameServer.define('cursebound_native',CurseboundNativeLobby);gameServer.define('cursebound_full',CurseboundFullRoom);gameServer.define('cursebound_ranked',CurseboundRankedRoom);gameServer.define('cursebound_skill_queue',SkillQueueRoom);gameServer.define('cursebound_skill_match',SkillMatchRoom);gameServer.define('cursebound_party',CurseboundPartyRoom);gameServer.define('cursebound_tournament',CurseboundTournamentRoom);await startRuntime();startResultWorker();await gameServer.listen(Number(process.env.PORT||2567));console.log('GUYS Multiplayer :2567');
