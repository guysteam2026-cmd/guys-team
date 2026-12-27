export class LobbyState {
 constructor(full=false){this.full=full;this.players=new Map();this.host=null;this.phase='waiting';this.map='arena';}
 join(id,uid){if(typeof uid!=='string'||!uid||this.phase!=='waiting'||this.players.size>=4||this.players.has(id)||[...this.players.values()].some(p=>p.uid===uid))throw Error('Lobby unavailable or account already joined');this.players.set(id,{id,uid,slot:1,ready:false});this.host??=id;for(const p of this.players.values())p.ready=false;}
 leave(id){this.players.delete(id);if(this.host===id)this.host=this.players.keys().next().value??null;if(this.phase==='prepared')this.phase='waiting';for(const p of this.players.values())p.ready=false;}
 select(id,slot){const p=this.players.get(id);if(this.phase!=='waiting'||!p||!Number.isInteger(slot)||slot<1||slot>(this.full?7:4))return false;p.slot=slot;p.ready=false;return true;}
 selectMap(id,map){if(this.phase!=='waiting'||id!==this.host||!(this.full?['arena','garden','river','roofs','workshop']:['arena','garden','river','roofs']).includes(map))return false;if(this.map!==map){this.map=map;for(const p of this.players.values())p.ready=false;}return true;}
 ready(id,value){const p=this.players.get(id);if(this.phase!=='waiting'||!p||typeof value!=='boolean')return false;p.ready=value;return true;}
 prepare(id){if(this.phase!=='waiting'||id!==this.host||this.players.size<2||![...this.players.values()].every(p=>p.ready))return false;this.phase='prepared';return true;}
 snapshot(){return {phase:this.phase,map:this.map,host:this.host,players:[...this.players.values()].map(({id,slot,ready})=>({id,slot,ready}))};}
}
