import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {Client} from 'colyseus.js';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {validResult} from '../services/game-server/cursebound-results.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const listen=s=>new Promise(r=>s.listen(0,'127.0.0.1',()=>r(s.address().port)));
const results=new Map(),rooms=[];
const mock=createServer((req,res)=>{const t=req.headers.authorization?.split(' ')[1];res.setHeader('Content-Type','application/json');if(req.url==='/auth/v1/user'&&/^test-\d{1,3}$/.test(t??'')){res.end(JSON.stringify({id:'00000000-0000-4000-8000-'+t.slice(5).padStart(12,'0')}));return;}if(req.url==='/rest/v1/rpc/record_cursebound_m13'&&t==='local-service'){let data='';req.on('data',c=>data+=c);req.on('end',()=>{const p=JSON.parse(data);assert(validResult(p));results.set(p.p_match,p);res.end('true');});return;}res.statusCode=401;res.end('{}');});
const authPort=await listen(mock),temp=createServer(),port=await listen(temp);await new Promise(r=>temp.close(r));const dir=await mkdtemp(join(tmpdir(),'m13-net-'));
const child=spawn(process.execPath,['services/game-server/index.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:String(port),SUPABASE_URL:'http://127.0.0.1:'+authPort,SUPABASE_SERVICE_ROLE_KEY:'local-service',CURSEBOUND_OUTBOX_DIR:dir},stdio:['ignore','ignore','inherit']});
const wait=async(fn,label,ms=12000)=>{const end=Date.now()+ms;while(Date.now()<end){try{const r=await fn();if(r)return r;}catch{}await delay(25);}throw Error('Timeout: '+label);};
const client=()=>new Client('ws://127.0.0.1:'+port),opts=n=>({token:'test-'+n,protocol:13});
const track=r=>{const o={r,lobby:null,combat:null,seq:0,snapshots:0};r.onMessage('lobby',s=>o.lobby=s);r.onMessage('combat',s=>{o.combat=s;o.snapshots++;});rooms.push(o);return o;};
const input=(o,extra={})=>o.r.send('combat-input',{seq:o.seq++,x:1,z:0,yaw:0,guard:false,attack:false,jump:false,dash:false,hold:false,ult:false,skill:0,...extra});
const joinRank=async n=>track(await client().joinOrCreate('cursebound_ranked',opts(n)));
try{
 await wait(async()=> (await (await fetch('http://127.0.0.1:'+port+'/health')).json()).release==='M14.2-preview','health');
 await assert.rejects(client().joinOrCreate('cursebound_ranked',{...opts(1),protocol:12}));
 const a=await joinRank(1),b=await joinRank(2);assert.equal(a.r.roomId,b.r.roomId);
 await assert.rejects(client().joinOrCreate('cursebound_ranked',opts(1)));
 await wait(()=>a.lobby?.ranked&&a.lobby.players.length===2,'ranked roster');
 a.r.send('select-map','garden');a.r.send('prepare');await delay(250);assert.equal(a.lobby.map,'arena');assert.equal(a.combat,null);
 a.r.send('ready',true);b.r.send('ready',true);await wait(()=>a.combat?.phase==='loading'&&b.combat?.phase==='loading','auto prepare');
 a.r.send('native-ready');b.r.send('native-ready');await wait(()=>a.combat?.phase==='playing','all load');
 input(a,{x:99,hp:999});await delay(100);assert(a.combat.players[0].hp<=100);
 const token=b.r.reconnectionToken;b.r.connection.close();await wait(()=>a.combat.players[1].connected===false,'disconnect');
 const re=track(await client().reconnect(token));await wait(()=>re.combat?.players[1].connected,'reconnected');
 await re.r.leave();await wait(()=>a.combat?.saveStatus==='saved','ranked save');const result=[...results.values()][0];assert.equal(result.p_mode,'ranked');assert.equal(result.p_players.length,2);assert(result.p_players.some(p=>p.forfeit));await a.r.leave();
 console.log('PASS ranked protocol, queue isolation, same-account rejection, ready barrier, map lock, invalid input, reconnect, forfeit and server-authored ranked RPC');
 // Local load: 12 independent original-engine rooms / 24 sockets, sustained inputs and snapshots.
 const pairs=[];for(let i=0;i<12;i++){const x=await joinRank(10+i*2),y=await joinRank(11+i*2);assert.equal(x.r.roomId,y.r.roomId);pairs.push([x,y]);}
 await wait(()=>pairs.every(p=>p.every(o=>o.lobby?.players.length===2)),'24 roster');
 for(const p of pairs)for(const o of p)o.r.send('ready',true);
 await wait(()=>pairs.every(p=>p.every(o=>o.combat?.phase==='loading')),'24 load');
 for(const p of pairs)for(const o of p)o.r.send('native-ready');
 await wait(()=>pairs.every(p=>p.every(o=>o.combat?.phase==='playing')),'24 active');
 const start=Date.now();const startTicks=pairs.map(([o])=>o.combat.tick);const startFrames=pairs.flat().map(o=>o.snapshots);
 for(let i=0;i<100;i++){for(const p of pairs)for(const o of p)input(o);await delay(50);}
 const elapsed=Date.now()-start;const ticks=pairs.map(([o],i)=>o.combat.tick-startTicks[i]);const frames=pairs.flat().map((o,i)=>o.snapshots-startFrames[i]);assert(Math.min(...ticks)>elapsed/1000*35);assert(Math.min(...frames)>elapsed/1000*10);
 console.log('PASS local capacity:',JSON.stringify({rooms:pairs.length,clients:pairs.length*2,elapsedMs:elapsed,minTicks:Math.min(...ticks),minSnapshots:Math.min(...frames)}));
}finally{await Promise.allSettled(rooms.map(o=>Promise.race([o.r.leave(),delay(500)])));child.kill();mock.close();await rm(dir,{recursive:true,force:true});}
