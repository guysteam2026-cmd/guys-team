// Local real WebSocket acceptance; a fake identity endpoint is used ONLY for tests.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {Client} from 'colyseus.js';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const listen=s=>new Promise((r,j)=>{s.once('error',j);s.listen(0,'127.0.0.1',()=>r(s.address().port));});
const mock=createServer((req,res)=>{const t=req.headers.authorization?.split(' ')[1];res.setHeader('Content-Type','application/json');if(req.url==='/auth/v1/user'&&/^m5-test-[1-4]$/.test(t??''))res.end(JSON.stringify({id:t}));else{res.statusCode=401;res.end('{}');}});
const authPort=await listen(mock),temp=createServer(),port=await listen(temp);await new Promise(r=>temp.close(r));
const child=spawn(process.execPath,['services/game-server/index.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:String(port),SUPABASE_URL:'http://127.0.0.1:'+authPort,SUPABASE_SERVICE_ROLE_KEY:'test-only-m5'},stdio:['ignore','ignore','inherit']});
const wait=async(fn,label,ms=6000)=>{const end=Date.now()+ms;while(Date.now()<end){const r=await fn();if(r)return r;await delay(25);}throw Error('Timeout: '+label);};
const clients=[];
const track=r=>{const o={r,lobby:null,combat:null,seq:0};r.onMessage('lobby',s=>o.lobby=s);r.onMessage('combat',s=>o.combat=s);clients.push(o);return o;};
const ctrl=(o,x=0,z=0,guard=false,attack=false,jump=false)=>o.r.send('combat-input',{seq:o.seq++,x,z,guard,attack,jump});
try{
 await wait(async()=>{try{return (await (await fetch('http://127.0.0.1:'+port+'/health')).json()).rooms.includes('cursebound_native');}catch{return false;}},'server native compatibility');
 const options=n=>({token:'m5-test-'+n,protocol:5});
 const client=()=>new Client('ws://127.0.0.1:'+port);
 await assert.rejects(client().create('cursebound_native',{token:'m5-test-1'}));
 const a=track(await client().create('cursebound_native',{...options(1),private:true}));
 const b=track(await client().joinById(a.r.roomId,options(2)));
 await wait(()=>a.lobby?.players.length===2&&b.lobby?.players.length===2,'2 accounts');
 a.r.send('select',1);b.r.send('select',3);a.r.send('select-map','garden');
 await wait(()=>a.lobby?.map==='garden'&&a.lobby.players[1].slot===3,'selected map/slots');
 a.r.send('ready',true);b.r.send('ready',true);
 await wait(()=>a.lobby.players.every(p=>p.ready),'ready');a.r.send('prepare');
 await wait(()=>a.combat?.phase==='loading'&&b.combat?.phase==='loading','load barrier');
 a.r.send('native-ready');ctrl(a,1);await delay(260);assert.equal(a.combat.phase,'loading');assert.equal(a.combat.tick,0);
 b.r.send('native-ready');await wait(()=>a.combat?.phase==='playing'&&b.combat?.phase==='playing','playing');
 const before=a.combat.players[0].x;
 for(let i=0;i<19;i++){ctrl(a,-1);await delay(50);}
 ctrl(a);await delay(150);
 assert(a.combat.players[0].x<before-3);assert(Math.abs(a.combat.players[0].x-b.combat.players[0].x)<.25);
 await wait(()=>Math.hypot(a.combat.players[0].x-a.combat.players[1].x,a.combat.players[0].z-a.combat.players[1].z)<=2,'attack range');
 ctrl(b,0,0,true);await delay(90);ctrl(a,0,0,false,true);await wait(()=>a.combat.players[1].hp===96&&b.combat.players[1].hp===96,'guarded hit');
 ctrl(a,0,0,false,false,true);await wait(()=>a.combat.players[0].y>0&&b.combat.players[0].y>0,'jump');
 await b.r.leave();await wait(()=>a.combat.phase==='finished'&&a.combat.winner===a.r.sessionId,'winner after departure');await a.r.leave();
 // Second match tests a real 4-player room and model selection capacity.
 const c=track(await client().create('cursebound_native',{...options(1),private:true}));
 const more=[c];for(let i=2;i<=4;i++)more.push(track(await client().joinById(c.r.roomId,options(i))));
 await wait(()=>more.every(o=>o.lobby?.players.length===4),'4 players');
 more.forEach((o,i)=>o.r.send('select',i+1));
 await wait(()=>c.lobby.players.every((p,i)=>p.slot===i+1),'four slots');
 more.forEach(o=>o.r.send('ready',true));await wait(()=>c.lobby.players.every(p=>p.ready),'four ready');c.r.send('prepare');
 await wait(()=>more.every(o=>o.combat?.phase==='loading'),'four loading');more.forEach(o=>o.r.send('native-ready'));
 await wait(()=>more.every(o=>o.combat?.phase==='playing'&&o.combat?.players.length===4),'four running');
 console.log('PASS: real WebSocket M5 rooms (2 and 4 clients), protocol guard, loading barrier, map/slots, movement, guarded damage, jump and winner.');
}finally{
 for(const o of clients)try{await o.r.leave();}catch{}
 child.kill();mock.close();
}
