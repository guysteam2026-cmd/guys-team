import {MAP_IDS,SLOT_IDS,FULL_MAP_IDS,FULL_SLOT_IDS} from './native-protocol.mjs?v=12';
/** Native presentation adapter (M5 and M12): native renderer, cast, input and camera; no local Match.step or bots.
 * Server snapshots own coordinates, HP, phase and attack animation triggers. */
export async function runNativeOnline({g,assets,Renderer,Input,Hud,Match,states:T,phases:lt,events:E,actions,kits,maps,command,boot,load,progress,preferences,profile}){
 const first=boot.latest(),ids=first.players.map(p=>p.id),me=ids.indexOf(boot.self());
 const full=first.full===true;const slots=first.players.map(p=>kits.findIndex(k=>k.id===(full?FULL_SLOT_IDS:SLOT_IDS)[p.slot-1]));
 const arena=maps.findIndex(m=>m.id===(full?FULL_MAP_IDS:MAP_IDS)[first.map]);
 if(me<0||arena<0||slots.some(i=>i<0))throw Error('Unsupported native model or map');
 const s=new Renderer(g,assets),cam=s.cam,hud=new Hud(),input=new Input(document.querySelector('#view'),cam,document.querySelector('#pad')),cmd=command();
 await s.setArena(arena);
 const match=new Match({mode:'ffa',arena,seed:first.seed??1,seats:slots.map((kit,i)=>({name:i===me?'You':'Player '+(i+1),kit,bot:false}))});
 const world=match.w;
 // No client-side gameplay simulation: server supplies authoritative motion, respawns, progression events and props.
 world.frozen=true;world.canRespawn=false;world.brains.fill(null);world.spirits.forEach(p=>p.alive=false);
 s.setCast(slots);s.calm=preferences().reducedMotion;document.body.classList.toggle('calm',s.calm);
 profile.taught=true; // online-only progress key; no training prompt or solo result writes
 hud.begin(match,me);hud.show(true);hud.q.className='';hud.qt=0;
 const tr=boot.tr;
 for(const [i,tag] of hud.tags.entries()){tag.el.querySelector('i').textContent=i===me?tr('You','أنت'):tr('Player','لاعب')+' '+(i+1);}
 for(const [i,chip] of hud.chips.entries()){chip.el.querySelector('i').textContent=i===me?tr('You','أنت'):tr('Player','لاعب')+' '+(i+1);}
 if(!full)document.querySelectorAll('[data-b="s1"],[data-b="s2"],[data-b="s3"],[data-b="s4"],[data-b="ult"],[data-b="dash"],#pause,#pow,#dead').forEach(e=>{e.style.display='none';e.setAttribute('aria-hidden','true');});
 if(full){document.querySelector('#pause').style.display='none';}
 const touch=()=>document.body.classList.toggle('touch',input.touch);
 input.onTouch=touch;touch();
 input.onPause=()=>{input.clear();}; // online match never pauses for other players
 let lastEvent=0,lastSnap=null,arrival=performance.now(),span=66.7,lastFrame=arrival,ended=false,wasEnabled=false,lastReady=0,inputTimer=0;
 function apply(snapshot,now){
  if(snapshot===lastSnap)return;
  const previous=lastSnap;
  match.phase=snapshot.phase==='finished'?lt.END:snapshot.phase==='loading'?lt.INTRO:full?snapshot.matchPhase:lt.PLAY;
  match.clock=full?snapshot.clock:Math.max(0,180-snapshot.tick/30);
  match.winner=ids.indexOf(snapshot.winner);if(match.winner<0)match.winner=255;
  world.tick=snapshot.tick;world.time=snapshot.tick/(full?60:30);
  if(full){const w=snapshot.world;world.broken.set(w.broken);for(const k of ['projs','zones','items','spirits'])world[k]=w[k].map(p=>({...p}));Object.assign(world.seal,w.seal);Object.assign(world.clash,w.clash);}
  for(const p of snapshot.players){
   const index=ids.indexOf(p.id),f=world.fighters[index],before=previous?.players[index];
   f.x=p.x;f.y=p.y;f.z=p.z;f.yaw=p.yaw;f.vx=p.vx;f.vy=p.vy;f.vz=p.vz;
   if(full){for(const k of Object.keys(p.pose)){if(Object.hasOwn(f,k)&&!['id','kitId','team','bot'].includes(k)&&typeof f[k]===typeof p.pose[k])f[k]=p.pose[k];}}else{
   f.hp=f.maxHp*p.hp/100;f.onGround=p.y<.001;f.guard=p.guard?75:100;f.invuln=0;f.score=0;
   const attackAge=(snapshot.tick-p.attackTick)/30;
   f.state=p.hp<=0?T.DEAD:p.guard?T.BLOCK:p.attackTick>=0&&attackAge<.34?T.ACT:T.IDLE;
   f.act=f.state===T.ACT?actions.M1:-1;f.at=f.state===T.ACT?attackAge:0;f.actN=Math.max(0,p.attackTick);
   if(before&&p.attackTick>before.attackTick)s.event({k:E.SWING,a:index,b:255,x:p.x,y:p.y,z:p.z,v:0,w:0},world,me);
   if(before&&p.hp<before.hp){
    s.views[index].hitFlash(false,s.calm);
    if(!p.hp)s.event({k:E.KO,a:255,b:index,x:p.x,y:p.y,z:p.z,v:0,w:0},world,me);
   }
   if(before&&p.y>0&&before.y===0)s.event({k:E.JUMP,a:index,b:255,x:p.x,y:p.y,z:p.z,v:0,w:0},world,me);
   }
   if(index!==me){const l=tr('Player','لاعب')+' '+(index+1)+(p.connected?'':tr(' · offline',' · غير متصل'));hud.tags[index].el.querySelector('i').textContent=l;hud.chips[index].el.querySelector('i').textContent=l;}
  }
  if(full){for(const e of snapshot.events){if(e.eventId<=lastEvent)continue;lastEvent=e.eventId;if(previous){s.event(e,world,me);hud.event(e);}}}
  if(!previous||snapshot.tick!==previous.tick||snapshot.phase!==previous.phase){
   span=previous?Math.min(150,Math.max(33,(snapshot.tick-previous.tick)*1000/(full?60:30))):66.7;
   arrival=now;
   // Bounded local visual prediction only; server remains authoritative, remote avatars interpolate.
   const self=world.fighters[me],x=self.x,z=self.z;
   if(full&&snapshot.phase==='playing'&&self.state===T.IDLE&&self.onGround){self.x+=Math.max(-.5,Math.min(.5,self.vx*.045));self.z+=Math.max(-.5,Math.min(.5,self.vz*.045));}
   s.capture(world,!previous);self.x=x;self.z=z;
  }
  lastSnap=snapshot;
 }
 apply(boot.latest(),performance.now());cam.snap(world.fighters[me]);input.foe=255;
 const render=(now=performance.now())=>{
  try{
   const dt=Math.min(.05,Math.max(0,(now-lastFrame)/1000));lastFrame=now;
   const snapshot=boot.latest();apply(snapshot,now);
   const self=snapshot.players[me],fresh=boot.age()<1500;
   if(snapshot.phase==='loading'&&fresh&&!self.loaded&&now-lastReady>1000){lastReady=now;boot.ready();}
   const alpha=Math.max(0,Math.min(1,(now-arrival)/span));
   s.frame(world,me,input.foe,input.lock,alpha,dt);hud.frame(s.views,g.camera,input,dt);g.render(dt*1000);
   if(snapshot.phase==='finished'){
    if(!ended){ended=true;clearInterval(inputTimer);input.release();hud.say(snapshot.reason?tr('Match cancelled','تم إلغاء المباراة'):snapshot.winner===boot.self()?tr('Victory!','فوز!'):snapshot.winner?tr('Match ended','انتهت المباراة'):tr('Draw','تعادل'),999,true);}
    boot.status(tr('Match ended · leave from the lobby','انتهت المباراة · غادر من الغرفة'));
   }else if(!fresh)boot.status(tr('Connection interrupted…','انقطع الاتصال مؤقتاً…'));
   else if(snapshot.phase==='loading')boot.status(tr('Waiting for engines','بانتظار المحركات')+' '+snapshot.players.filter(p=>p.loaded).length+'/'+snapshot.players.length);
   else if(!self.hp)boot.status(full?tr('Respawning…','عودة إلى المباراة…'):tr('Eliminated · spectating','تم إقصاؤك · مشاهدة'));
   else boot.status(tr('ONLINE · '+snapshot.players.filter(p=>p.connected).length+' real players','أونلاين · '+snapshot.players.filter(p=>p.connected).length+' لاعبين حقيقيين'));
  }catch(e){clearInterval(inputTimer);input.release();g.renderer.setAnimationLoop(null);boot.fail(String(e));}
 };
 // Compile and render one frame before acknowledging readiness.
 const now=performance.now();s.frame(world,me,255,false,1,.016);hud.frame(s.views,g.camera,input,.016);
 try{await g.renderer.compileAsync(g.scene,g.camera);}catch{}
 g.render(16);load.classList.add('off');progress.style.transform='scaleX(1)';
 lastFrame=performance.now();await g.renderer.setAnimationLoop(()=>render(performance.now()));
 // Sample inputs on their own 20 Hz clock, rather than tying controls to GPU frame rate.
 inputTimer=setInterval(()=>{
  try{
   const snapshot=boot.latest(),self=snapshot.players[me];
   const enabled=snapshot.phase==='playing'&&self.hp>0&&self.connected&&boot.age()<1500&&!document.hidden;
   if(!enabled){if(wasEnabled)input.release();wasEnabled=false;return;}
   if(!wasEnabled){input.clear();input.active=true;}wasEnabled=true;
   input.fill(cmd,world.fighters[me],world,.05);
   boot.input({x:Math.max(-1,Math.min(1,cmd.mx)),z:Math.max(-1,Math.min(1,cmd.mz)),guard:cmd.block,attack:cmd.m1,jump:cmd.jump,...(full?{yaw:Math.atan2(Math.sin(cmd.yaw),Math.cos(cmd.yaw)),dash:cmd.dash,hold:cmd.hold,ult:cmd.ult,skill:cmd.skill}:{})});
  }catch(e){clearInterval(inputTimer);input.release();boot.fail(String(e));}
 },50);
 g.onLost=()=>{clearInterval(inputTimer);input.release();boot.fail('Graphics device lost');};
 boot.ready();
}
