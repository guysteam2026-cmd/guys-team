import {CurseboundFullRoom} from './cursebound-full-room.mjs';
import {enqueueResult} from './cursebound-results.mjs';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
async function rpc(name,payload){
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY,url=process.env.SUPABASE_URL;if(!key||!url)throw Error('Tournament service unavailable');
 const r=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(5000)});
 if(!r.ok)throw Error('Tournament fixture unavailable; refresh the bracket');
}
export class CurseboundTournamentRoom extends CurseboundFullRoom{
 maxClients=2;fixture=null;
 onCreate(o){if(!uuid(o?.fixture))throw Error('Fixture required');this.fixture=o.fixture;super.onCreate({...o,private:true});this.lobby.selectMap=()=>false;}
 async onAuth(c,o){if(o?.protocol!==14||o.fixture!==this.fixture)throw Error('Tournament fixture required');const a=await super.onAuth(c,{...o,protocol:12});await rpc('tournament_claim',{p_fixture:this.fixture,p_player:a.uid,p_room:this.roomId});return a;}
 prepare(id){if(this.lobby.players.size===2)super.prepare(id);}
 save(){if(this.saving||!this.combat||this.combat.phase!=='finished'||this.combat.reason||this.combat.saveStatus!=='pending')return;this.saving=true;const c=this.combat;void enqueueResult({...c.result(this.identities),p_mode:'casual',p_season:null,p_fixture:this.fixture,p_room:this.roomId}).then(s=>{c.saveStatus=s;}).catch(()=>{c.saveStatus='failed';}).finally(()=>{this.saving=false;});}
 onDispose(){super.onDispose();if(this.fixture&&(!this.combat||this.combat.reason))void rpc('tournament_release',{p_fixture:this.fixture,p_room:this.roomId}).catch(()=>{});}
}
