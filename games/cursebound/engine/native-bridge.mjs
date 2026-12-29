import {VERSION,validChannel,validSnapshot,validInput,acceptsTrustedNativeMessage,trustedNativeOrigins} from './native-protocol.mjs?v=13';
const parentWindow=window.parent,origins=trustedNativeOrigins(location),params=new URLSearchParams(location.search),channel=params.get('channel');
const label=document.querySelector('#m5-status'),inArabic=params.get('lang')==='ar';
const tr=(en,ar)=>inArabic?ar:en;
function status(message){label.textContent=message;}
let origin=null,deadline;
function send(type,extra={}){for(const target of origin?[origin]:origins)parentWindow.postMessage({version:VERSION,channel,type,...extra},target);}
let latest=null,me=null,started=false,last=performance.now(),failed=false;
function fail(message){if(failed)return;failed=true;clearInterval(hello);clearTimeout(deadline);document.querySelector('#load')?.classList.add('off');status(tr('Original engine unavailable. Leave and retry.','تعذر تشغيل المحرك الأصلي. غادر وحاول مجدداً.'));send('M5_ERROR',{message:String(message).slice(0,160)});}
const hello=setInterval(()=>{if(!started)send('M5_HELLO');},500);
if(parentWindow===window||!validChannel(channel)){clearInterval(hello);status(tr('Open multiplayer through GUYS TEAM.','افتح اللعب الجماعي من GUYS TEAM.'));document.querySelector('#load')?.classList.add('off');}
else {
 window.addEventListener('message',e=>{
  if(failed||!acceptsTrustedNativeMessage(e,parentWindow,location,channel,origin)||e.data.type!=='M5_SNAPSHOT')return;
  const {snapshot,self}=e.data;
  if(!validSnapshot(snapshot,self))return;
  if(latest&&(self!==me||snapshot.tick<latest.tick||snapshot.full!==latest.full||snapshot.map!==latest.map||snapshot.players.some((p,i)=>p.id!==latest.players[i]?.id||p.slot!==latest.players[i]?.slot)||snapshot.players.length!==latest.players.length||latest.phase==='finished'&&snapshot.phase!=='finished'||latest.phase==='playing'&&snapshot.phase==='loading'))return;
  origin=e.origin;me=self;latest=snapshot;last=performance.now();
  if(!started){
   started=true;clearInterval(hello);clearTimeout(deadline);
   globalThis.__CURSEBOUND_M5__={latest:()=>latest,self:()=>me,age:()=>performance.now()-last,ready:()=>send('M5_READY'),input:d=>{if(validInput(d)&&!failed)send('M5_INPUT',{input:d});},fail,status,tr};
   status(tr('Loading original fighters and arena…','جارٍ تحميل المقاتلين والخريطة الأصليين…'));
   import(snapshot.full?'../assets/index-native-m5.js?v=12':'../assets/index-native-m5.js').catch(fail);
  }
 });
 deadline=setTimeout(()=>{if(!started)fail('Timed out waiting for trusted multiplayer parent');},18000);
 send('M5_HELLO');
}
