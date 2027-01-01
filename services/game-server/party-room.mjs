import {CurseboundFullRoom} from './cursebound-full-room.mjs';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
async function currentParty(token,uid,partyId){
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY,url=process.env.SUPABASE_URL;if(!key||!url)throw Error('Party service unavailable');
 // User JWT remains the Authorization bearer; service key is server-side only.
 const r=await fetch(url+'/rest/v1/rpc/party_state',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(5000)});
 if(!r.ok)throw Error('Party service unavailable');const p=(await r.json())?.party;
 if(!p||p.id!==partyId||p.restricted!==false||!Array.isArray(p.members)||p.members.length>4||!p.members.some(m=>m.player_id===uid))throw Error('Current party membership required');
 return p;
}
async function serverPartyRPC(name,payload){
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY,url=process.env.SUPABASE_URL;if(!key||!url)throw Error('Party service unavailable');
 const r=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(5000)});
 if(!r.ok)throw Error('Could not publish party room');
}
export class CurseboundPartyRoom extends CurseboundFullRoom{
 partyId=null;tokens=new Map();checking=false;
 onCreate(o){if(!uuid(o?.partyId))throw Error('Party required');this.partyId=o.partyId;super.onCreate({...o,private:true});}
 async onAuth(c,o){if(![12,14].includes(o?.protocol))throw Error('Compatible signed-in client required');const {uid}=await super.onAuth(c,{...o,protocol:12});const p=await currentParty(o.token,uid,this.partyId);
  if(!this.identities.size&&p.is_leader!==true)throw Error('Party leader must open the room');return {uid,leader:p.is_leader===true};
 }
 async onJoin(c,o,a){if(!this.identities.size){if(!a?.leader)throw Error('Party leader must open the room');await serverPartyRPC('party_publish_room',{p_player:a.uid,p_party:this.partyId,p_room:this.roomId});}await super.onJoin(c,o,a);this.tokens.set(c.sessionId,o.token);}
 async prepare(id){
  if(this.checking||this.combat||this.lobby.host!==id||this.lobby.players.size<2||![...this.lobby.players.values()].every(p=>p.ready))return;
  this.checking=true;const ids=[...this.identities.entries()];
  try{const p=await currentParty(this.tokens.get(id),this.identities.get(id),this.partyId);
   if(p.is_leader!==true||ids.some(([sid,uid])=>this.identities.get(sid)!==uid||!p.members.some(m=>m.player_id===uid))||ids.length!==this.identities.size)throw Error('Party roster changed');
   super.prepare(id);if(this.combat)this.tokens.clear();
  }catch{this.clients.find(c=>c.sessionId===id)?.send('party-error','Party roster changed. Create a new party room or ask former members to leave.');}
  finally{this.checking=false;}
 }
 async onLeave(c,consented){const hostLeaving=!this.combat&&this.lobby.host===c.sessionId;await super.onLeave(c,consented);if(hostLeaving&&this.lobby.players.size)void this.disconnect();if(!this.identities.has(c.sessionId)||consented||this.combat?.phase==='finished')this.tokens.delete(c.sessionId);}
 onDispose(){this.tokens.clear();super.onDispose();if(this.partyId)void serverPartyRPC('party_close_room',{p_party:this.partyId,p_room:this.roomId}).catch(()=>{});}
}
