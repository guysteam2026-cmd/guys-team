// Local real WebSocket and mock identity/RPC acceptance; never deploy mock.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {Client} from 'colyseus.js';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {validSnapshot} from '../games/cursebound/engine/native-protocol.mjs';
import {validResult} from '../services/game-server/cursebound-results.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const listen=s=>new Promise((r,j)=>{s.once('error',j);s.listen(0,'127.0.0.1',()=>r(s.address().port));});
const results=new Map();
const mock=createServer((req,res)=>{const t=req.headers.authorization?.split(' ')[1];res.setHeader('Content-Type','application/json');if(req.url==='/auth/v1/user'&&/^m12-test-[1-4]$/.test(t??'')){res.end(JSON.stringify({id:'00000000-0000-4000-8000-00000000000'+t.at(-1)}));return;}if(['/rest/v1/rpc/record_cursebound_match','/rest/v1/rpc/record_cursebound_m13'].includes(req.url)&&t==='local-service'){let data='';req.on('data',c=>data+=c);req.on('end',()=>{const p=JSON.parse(data);assert(validResult(p));results.set(p.p_match,p);res.end('true');});return;}res.statusCode=401;res.end('{}');});
const authPort=await listen(mock),temp=createServer(),port=await listen(temp);await new Promise(r=>temp.close(r));const dir=await mkdtemp(join(tmpdir(),'m12-net-'));
const child=spawn(process.execPath,['services/game-server/index.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:String(port),SUPABASE_URL:'http://127.0.0.1:'+authPort,SUPABASE_SERVICE_ROLE_KEY:'local-service',CURSEBOUND_OUTBOX_DIR:dir},stdio:['ignore','ignore','inherit']});
const wait=async(fn,label,ms=9000)=>{const end=Date.now()+ms;while(Date.now()<end){const r=await fn();if(r)return r;await delay(25);}throw Error('Timeout: '+label);};
const clients=[];const track=r=>{const o={r,lobby:null,combat:null,seq:0};r.onMessage('lobby',s=>o.lobby=s);r.onMessage('combat',s=>o.combat=s);clients.push(o);return o;};
const ctrl=(o,d={})=>o.r.send('combat-input',{seq:o.seq++,x:0,z:0,yaw:0,guard:false,attack:false,jump:false,dash:false,hold:false,ult:false,skill:0,...d});
const opt=n=>({token:'m12-test-'+n,protocol:12});const client=()=>new Client('ws://127.0.0.1:'+port);
async function lobby(count){const a=track(await client().create('cursebound_full',{...opt(1),private:true}));const list=[a];for(let i=2;i<=count;i++)list.push(track(await client().joinById(a.r.roomId,opt(i))));await wait(()=>list.every(o=>o.lobby?.players.length===count),'all join');list.forEach((o,i)=>o.r.send('select',i+4));a.r.send('select-map','workshop');await wait(()=>a.lobby.map==='workshop'&&a.lobby.players.every((p,i)=>p.slot===i+4),'map and kits');list.forEach(o=>o.r.send('ready',true));await wait(()=>a.lobby.players.every(p=>p.ready),'ready');a.r.send('prepare');await wait(()=>list.every(o=>o.combat?.phase==='loading'),'loading');return list;}
try{
 await wait(async()=>{try{return (await (await fetch('http://127.0.0.1:'+port+'/health')).json()).release==='M14.3-preview';}catch{return false;}},'server');
 await assert.rejects(client().create('cursebound_full',{token:'m12-test-1',protocol:5}));
 const [a,b]=await lobby(2);a.r.send('native-ready');ctrl(a,{x:1});await delay(250);assert.equal(a.combat.tick,0);b.r.send('native-ready');await wait(()=>a.combat?.phase==='playing'&&a.combat.matchPhase===1,'original intro completes');
 const p0=a.combat.players[0];for(let i=0;i<20;i++){ctrl(a,{x:1,jump:i===5,skill:i===11?1:0});await delay(50);}assert(Math.hypot(a.combat.players[0].x-p0.x,a.combat.players[0].z-p0.z)>.5);assert(validSnapshot(a.combat,a.r.sessionId));assert(validSnapshot(b.combat,b.r.sessionId));
 const token=b.r.reconnectionToken,session=b.r.sessionId;b.r.connection.close();await wait(()=>a.combat.players[1].connected===false,'peer offline');const re=track(await client().reconnect(token));assert.equal(re.r.sessionId,session);await wait(()=>a.combat.players[1].connected===true&&re.combat?.phase==='playing','peer reconnected');
 await re.r.leave();await wait(()=>a.combat.phase==='finished'&&a.combat.winner===a.r.sessionId,'server winner');await wait(()=>a.combat.saveStatus==='saved'&&results.size===1,'result persisted via RPC mock');await a.r.leave();
 const four=await lobby(4);four.forEach(o=>o.r.send('native-ready'));await wait(()=>four.every(o=>o.combat?.phase==='playing'&&o.combat.players.length===4),'four playing');console.log('PASS M12: real WebSocket 2/4 clients, all-load barrier, native movement, original kits/map, reconnection, server winner, mocked result RPC');
}finally{for(const o of clients)try{await Promise.race([o.r.leave(),delay(600)]);}catch{}child.kill();mock.close();await rm(dir,{recursive:true,force:true});}
