import assert from 'node:assert/strict';import {createServer} from 'node:http';import {spawn} from 'node:child_process';import {mkdtemp,rm,readdir,writeFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {randomUUID} from 'node:crypto';
const delay=ms=>new Promise(r=>setTimeout(r,ms));const dir=await mkdtemp(join(tmpdir(),'m148-outbox-restart-'));const match=randomUUID(),a=randomUUID(),b=randomUUID();const result={p_match:match,p_map:'arena',p_winner:a,p_players:[a,b].map(player_id=>({player_id,slot:1,kos:1,deaths:1,score:1,forfeit:false})),p_mode:'casual',p_season:null};let available=false,accepted=[];
const mock=createServer((req,res)=>{let body='';req.on('data',c=>body+=c);req.on('end',()=>{if(!available){res.writeHead(503);res.end();return;}accepted.push(JSON.parse(body));res.end('true');});});await new Promise(r=>mock.listen(0,'127.0.0.1',r));
const env={...process.env,CURSEBOUND_OUTBOX_DIR:dir,SUPABASE_URL:'http://127.0.0.1:'+mock.address().port,SUPABASE_SERVICE_ROLE_KEY:'test',GUYS_CLUSTER:'0'};
const launch=code=>new Promise((resolve,reject)=>{const c=spawn(process.execPath,['--input-type=module','-e',code],{cwd:new URL('../',import.meta.url),env,stdio:['ignore','inherit','inherit']});c.on('error',reject);c.on('exit',n=>n===0?resolve():reject(Error('Child exited '+n)));});
try{
 const module='./services/game-server/cursebound-results.mjs';
 await launch(`import {enqueueResult} from '${module}';import assert from 'node:assert/strict';assert.equal(await enqueueResult(${JSON.stringify(result)}),'queued');`);
 assert.deepEqual(await readdir(dir),[match+'.json']);await writeFile(join(dir,randomUUID()+'.json'),'not json');
 available=true;
 await launch(`import {flushResults,outboxMetrics} from '${module}';await flushResults();if(outboxMetrics().saved!==1||outboxMetrics().invalid!==1)process.exit(1);`);
 assert.equal(accepted.length,1);assert.deepEqual(accepted[0],result);const files=await readdir(dir);assert.equal(files.length,1);assert(files[0].endsWith('.invalid'));console.log('PASS M14.7/8 durable fsync outbox, restart recovery, malformed-record quarantine, no duplicate good result');
}finally{mock.close();await rm(dir,{recursive:true,force:true});}
