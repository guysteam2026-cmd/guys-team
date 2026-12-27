// Reproducible, fail-closed injection into the supplied compiled game. Never alter the solo bundle.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
const root=new URL('../games/cursebound/',import.meta.url);
const original=readFileSync(new URL('assets/index-mM9nACsS.js',root),'utf8');
const hash=createHash('sha256').update(original).digest('hex');
// Accept exactly the original archived CRLF bytes or Git's equivalent LF checkout.
if(!['15869c21bc37f4149b2ece4cbc375759a0179c7a77f8511492e694a8c24e0dce','151886ca5e146b48b6840325f39cb6deeafb0ce340b3b64562ff98710f4395a3'].includes(hash))throw Error('Unknown original engine bundle; review hooks before porting');
function replaceOnce(text,from,to){if(text.split(from).length!==2)throw Error('Hook not unique: '+from);return text.replace(from,to);}
let online=replaceOnce(original,'let s=new Kk(n,o),c=s.cam','if(globalThis.__CURSEBOUND_M5__){try{await runNativeOnline({g:n,assets:o,Renderer:Kk,Input:Tt,Hud:XT,Match:eo,states:T,phases:lt,events:E,actions:ln,kits:Hr,maps:Nt,command:at,boot:globalThis.__CURSEBOUND_M5__,load:Zk,progress:Qk,preferences:y,profile:bi});}catch(error){globalThis.__CURSEBOUND_M5__.fail(String(error));}return}let s=new Kk(n,o),c=s.cam');
online=replaceOnce(online,'var vi={key:`oyn:cursebound`','var vi={key:`oyn:cursebound:online-m5`');
online=replaceOnce(online,'r=(e,t)=>{Zk.classList.add(`off`),new UT({}).message(e,t,()=>location.reload())}','r=(e,t)=>{if(globalThis.__CURSEBOUND_M5__){globalThis.__CURSEBOUND_M5__.fail(e);return}Zk.classList.add(`off`),new UT({}).message(e,t,()=>location.reload())}');
writeFileSync(new URL('assets/index-native-m5.js',root),"import {runNativeOnline} from '../engine/native-online.mjs?v=12';\n"+online);
// Derive static collision rectangles from the ORIGINAL map definitions, not from guessed assets.
const start=original.indexOf('Et={half:19,solids:');
const end=original.indexOf(';Nt.map(e=>e.id)',start);
if(start<0||end<0)throw Error('Layout extraction hook unavailable');
const layouts=runInNewContext('var '+original.slice(start,end)+';Nt');
const mapNames={arena:'square',garden:'garden',river:'river',roofs:'roofs'};
const bounds={arena:8,garden:7,river:6,roofs:5};
const native=Object.fromEntries(Object.entries(mapNames).map(([name,id])=>{
 const m=layouts.find(x=>x.id===id),b=bounds[name]+.5;
 const shapes=[...m.solids,...m.props,...m.pits].filter(q=>q.x0<b&&q.x1>-b&&q.z0<b&&q.z1>-b).map(({x0,x1,z0,z1})=>({x0,x1,z0,z1}));
 return [name,shapes];
}));
writeFileSync(new URL('../services/game-server/cursebound-native-layout.mjs',import.meta.url),'// Derived by scripts/generate-cursebound-m5.mjs from supplied map geometry.\nexport const nativeObstacles='+JSON.stringify(native,null,2)+';\n');
console.log('M5 online bundle and collision layouts generated; solo SHA-256 unchanged.');
