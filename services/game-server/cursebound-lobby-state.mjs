export class LobbyState {
 constructor(){this.players=new Map();this.host=null;this.phase='waiting';}
 join(id,uid){if(typeof uid!=='string'||!uid||this.phase!=='waiting'||this.players.size>=4||this.players.has(id)||[...this.players.values()].some(p=>p.uid===uid))throw Error('Lobby unavailable or account already joined');this.players.set(id,{id,uid,slot:1,ready:false});this.host??=id;}
 leave(id){this.players.delete(id);if(this.host===id)this.host=this.players.keys().next().value??null;if(this.phase==='prepared')this.phase='waiting';for(const p of this.players.values())p.ready=false;}
 select(id,slot){const p=this.players.get(id);if(this.phase!=='waiting'||!p||!Number.isInteger(slot)||slot<1||slot>4)return false;p.slot=slot;p.ready=false;return true;}
 ready(id,value){const p=this.players.get(id);if(this.phase!=='waiting'||!p||typeof value!=='boolean')return false;p.ready=value;return true;}
 prepare(id){if(this.phase!=='waiting'||id!==this.host||this.players.size<2||![...this.players.values()].every(p=>p.ready))return false;this.phase='prepared';return true;}
 snapshot(){return {phase:this.phase,host:this.host,players:[...this.players.values()].map(({id,slot,ready})=>({id,slot,ready}))};}
}
