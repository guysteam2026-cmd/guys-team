// Local-only browser fixture. Does not connect to production Supabase.
import {createServer} from 'node:http';import {readFileSync} from 'node:fs';
const html=`<!doctype html><meta charset=utf-8><style>html,body,iframe{width:100%;height:100%;margin:0;border:0}iframe{height:94%}</style><button id="join">Join</button><span id="status">idle</span><iframe id="f" title="Original M12" allow="fullscreen; gamepad" sandbox="allow-scripts allow-same-origin allow-pointer-lock"></iframe><script src="/colyseus.js"></script><script>
const q=new URLSearchParams(location.search),f=document.querySelector('#f'),origin='http://localhost:8708',channel=crypto.randomUUID().replace(/-/g,''),status=document.querySelector('#status');
window.trace={ready:0,inputs:0,errors:[],snapshot:null,lobby:null,maxY:0,skillInputs:0,attackInputs:0};
let room,seq=0;
function send(){if(room&&trace.snapshot)f.contentWindow.postMessage({version:5,channel,type:'M5_SNAPSHOT',self:room.sessionId,snapshot:trace.snapshot},origin);}
window.addEventListener('message',e=>{const d=e.data;if(e.origin!==origin||e.source!==f.contentWindow||d?.version!==5||d.channel!==channel)return;if(d.type==='M5_HELLO')send();else if(d.type==='M5_READY'){trace.ready++;room.send('native-ready');}else if(d.type==='M5_INPUT'){trace.inputs++;if(d.input.skill)trace.skillInputs++;if(d.input.attack)trace.attackInputs++;room.send('combat-input',{...d.input,seq:seq++});}else if(d.type==='M5_ERROR')trace.errors.push(d.message);});
window.connect=async(code)=>{const client=new Colyseus.Client('ws://localhost:2567');const token=q.get('user');room=code?await client.joinById(code,{token,protocol:12}):await client.create('cursebound_full',{token,protocol:12,private:true});window.rid=room.roomId;window.selfId=room.sessionId;room.onMessage('lobby',s=>trace.lobby=s);room.onMessage('combat',s=>{trace.snapshot=s;trace.maxY=Math.max(trace.maxY,...s.players.map(p=>p.y));if(f.getAttribute('src')===null)f.src=origin+'/online-full.html?channel='+channel+'&tier=low&webgl=1';send();status.textContent=s.phase;});};
window.action=(type,value)=>room.send(type,value);
window.leave=()=>room.leave();
</script>`;
const web=createServer((req,res)=>{if(req.url==='/colyseus.js'){res.writeHead(200,{'Content-Type':'application/javascript'});res.end(readFileSync(new URL('../../node_modules/colyseus.js/dist/colyseus.js',import.meta.url)));return;}res.writeHead(200,{'Content-Type':'text/html'});res.end(html);}).listen(3000,'127.0.0.1');
const auth=createServer((req,res)=>{const token=req.headers.authorization?.split(' ')[1];res.setHeader('Content-Type','application/json');if(req.url==='/auth/v1/user'&&/^test-[a-d]$/.test(token??'')){res.end(JSON.stringify({id:token}));}else{res.statusCode=401;res.end('{}');}}).listen(54321,'127.0.0.1');
