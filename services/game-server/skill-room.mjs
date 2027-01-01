import {trackRoom,untrackRoom,publishRoom,canAdmit,clusterHealthy,requireCoordinator} from './runtime.mjs';
import {Room,matchMaker} from '@colyseus/core';
import {randomUUID} from 'node:crypto';
import {validToken} from './security.mjs';
import {verifyPlayer} from './competitive.mjs';
import {reserveRanked,dropRanked,hasRanked,rankedOwner,seasonAt} from './ranked.mjs';
import {choosePairs,readRating,skillBand} from './skill-queue.mjs';
import {CurseboundRankedRoom} from './cursebound-full-room.mjs';
const tickets=new Map();
const counts={waiting:0,matched:0,expired:0,errors:0};
export const skillMetrics=()=>({...counts});
export class SkillQueueRoom extends Room{
 maxClients=200;entries=new Map();matching=false;
 async onAuth(_c,o){if(o?.protocol!==14||!validToken(o.token))throw Error('Compatible signed-in client required');if(!canAdmit())throw Error('Worker unavailable');await requireCoordinator('skill');const uid=await verifyPlayer(o.token);if(!uid||hasRanked(uid))throw Error('Ranked queue already joined or invalid account');const season=seasonAt();return {uid,season,mmr:await readRating(uid,season)};}
 onCreate(){trackRoom(this);this.setSimulationInterval(()=>{void this.pair().catch(()=>{counts.errors++;});},500);}
 async onJoin(c,_o,a){await publishRoom();const owner=randomUUID();if(!await reserveRanked(a.uid,owner))throw Error('Ranked queue already joined');this.entries.set(c.sessionId,{...a,owner,client:c,joined:performance.now(),pairing:false,match:null});counts.waiting++;}
 remove(id){const e=this.entries.get(id);if(!e)return;this.entries.delete(id);if(!e.match)counts.waiting--;void dropRanked(e.uid,e.owner);}
 onLeave(c){this.remove(c.sessionId);}
 onDispose(){untrackRoom(this);for(const id of this.entries.keys())this.remove(id);}
 async pair(){if(!clusterHealthy()){void this.disconnect();return;}if(this.matching)return;this.matching=true;try{
  const now=performance.now();const season=seasonAt();for(const [id,e] of this.entries){if(e.season!==season&&!e.match){e.client.send('queue-error','Season changed; join again');this.remove(id);void e.client.leave();}else if(e.match){if(now>e.deadline){e.client.send('queue-error','Match expired; join again');this.remove(id);void e.client.leave();}else e.client.send('queue-match',{roomId:e.match});}else e.client.send('queue-status',{mmr:e.mmr,band:skillBand(now-e.joined),waitSeconds:Math.floor((now-e.joined)/1000)});}
  for(const pair of choosePairs([...this.entries.values()],now)){
   for(const e of pair)e.pairing=true;const ticket=randomUUID();tickets.set(ticket,{owners:Object.fromEntries(pair.map(e=>[e.uid,e.owner])),season});
   try{const room=await matchMaker.createRoom('cursebound_skill_match',{ticket});for(const e of pair){if(this.entries.get(e.client.sessionId)!==e)continue;e.match=room.roomId;e.deadline=performance.now()+45000;counts.waiting--;e.client.send('queue-match',{roomId:e.match});}counts.matched++;}
   catch{counts.errors++;for(const e of pair)e.pairing=false;}finally{tickets.delete(ticket);}
  }
 }finally{this.matching=false;}}
}
export class SkillMatchRoom extends CurseboundRankedRoom{
 autoDispose=false;assignment=null;joinDeadline=null;
 onCreate(o){const ticket=tickets.get(o?.ticket);if(!ticket)throw Error('Server-created match required');tickets.delete(o.ticket);this.assignment=ticket;super.onCreate({});this.setPrivate(true);this.setSeatReservationTime(45);this.joinDeadline=this.clock.setTimeout(()=>{if(this.lobby.players.size!==2){counts.expired++;void this.disconnect();}},40000);}
 async onAuth(_c,o){if(o?.protocol!==14||!validToken(o.token))throw Error('Compatible signed-in client required');if(!canAdmit())throw Error('Worker unavailable');const uid=await verifyPlayer(o.token);if(!this.assignment||!Object.hasOwn(this.assignment.owners,uid)||rankedOwner(uid)!==this.assignment.owners[uid]||this.assignment.season!==seasonAt())throw Error('Not assigned to this match');return {uid};}
 async onJoin(c,o,a){if(rankedOwner(a.uid)!==this.assignment.owners[a.uid])throw Error('Assignment expired');await super.onJoin(c,o,{...a,previous:this.assignment.owners[a.uid]});if(this.lobby.players.size===2){this.autoDispose=true;this.joinDeadline?.clear();this.joinDeadline=this.clock.setTimeout(()=>{if(!this.combat)void this.disconnect();},90000);}}
 async onLeave(c,consented){const waiting=this.identities.has(c.sessionId)&&!this.combat;await super.onLeave(c,consented);if(waiting&&this.lobby.players.size>0)void this.disconnect();}
 onDispose(){super.onDispose();if(this.assignment)for(const [uid,owner] of Object.entries(this.assignment.owners))void dropRanked(uid,owner);}
}
