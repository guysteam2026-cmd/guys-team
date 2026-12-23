export class Match {
 constructor(now=Date.now){this.now=now;this.players=new Map();this.phase='waiting';this.target=null;this.ends=0;this.winner=null;}
 add(id){if(this.phase!=='waiting'||this.players.size>=4||this.players.has(id))throw Error('Room unavailable');this.players.set(id,{id,score:0,connected:true,last:-Infinity});}
 remove(id){if(this.phase==='waiting')this.players.delete(id);else this.connection(id,false);}
 connection(id,value){const p=this.players.get(id);if(p)p.connected=value;}
 start(){if(this.phase!=='waiting'||[...this.players.values()].filter(p=>p.connected).length<2)return false;this.phase='playing';this.ends=this.now()+30000;this.next();return true;}
 next(){this.target={id:(this.target?.id??0)+1,x:10+Math.random()*80,y:10+Math.random()*80};}
 tick(){if(this.phase==='playing'&&this.now()>=this.ends){this.phase='finished';const p=[...this.players.values()].sort((a,b)=>b.score-a.score);this.winner=p[0].score===p[1].score?null:p[0].id;this.target=null;}}
 hit(id,target){this.tick();const p=this.players.get(id);if(this.phase!=='playing'||!p?.connected||target!==this.target.id||this.now()-p.last<250)return false;p.last=this.now();p.score++;this.next();return true;}
 snapshot(){return {phase:this.phase,target:this.target,remaining:Math.max(0,this.ends-this.now()),winner:this.winner,players:[...this.players.values()].map(({id,score,connected})=>({id,score,connected}))};}
}
