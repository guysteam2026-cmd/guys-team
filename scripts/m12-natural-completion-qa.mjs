import assert from "node:assert/strict";
import {FullCombat} from "../services/game-server/cursebound-full.mjs";
import {validResult} from "../services/game-server/cursebound-results.mjs";
import {validSnapshot} from "../games/cursebound/engine/native-protocol.mjs";
for (const seed of [1,2,3,42,2026]){
 const ids=["player-a","player-b"];
 const combat=new FullCombat(ids,{seed,slots:{"player-a":1,"player-b":2}});
 ids.forEach(id=>combat.markLoaded(id));
 let seq=0;
 for(let i=0;i<14410&&combat.phase==="playing";i++){
  if(i%6===0) for(let j=0;j<2;j++){
   const p=combat.snapshot().players[j], q=combat.snapshot().players[1-j];
   const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);
   combat.input(ids[j],{seq:seq++,x:d>2?dx/d:0,z:d>2?dz/d:0,yaw:Math.atan2(dx,dz),attack:i%30===0,jump:false,guard:false,dash:i%120===0,hold:false,ult:i%300===0,skill:i%90===0?1:0});
  }
  combat.step();
 }
 const result=combat.result(new Map([[ids[0],"a0000000-0000-4000-8000-000000000001"],[ids[1],"b0000000-0000-4000-8000-000000000002"]]));
 assert.equal(combat.phase,"finished");assert.equal(combat.reason,null);assert(validResult(result));assert(result.p_players.every(p=>!p.forfeit));assert.equal(result.p_players.length,2);assert(validSnapshot(combat.snapshot(),ids[0]));assert(validSnapshot(combat.snapshot(),ids[1]));console.log("PASS",JSON.stringify({seed,ticks:combat.tickNo,clock:combat.snapshot().clock,winner:combat.winner,stats:result.p_players.map(({kos,deaths,forfeit})=>({kos,deaths,forfeit}))}));
}
