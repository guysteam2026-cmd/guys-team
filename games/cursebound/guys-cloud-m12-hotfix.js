import {VERSION,PLATFORM_ORIGINS,parseInit,trustedPlatformOrigin} from './engine/platform-protocol-m12-hotfix.mjs';
import {createSaveStore} from './engine/save-store.mjs';
const parentWindow=window.parent;
let started=false,helloTimer,deadline,saveTimer,activeOrigin=null;
const send=(type,extra={},origin=activeOrigin)=>{if(origin)parentWindow.postMessage({type,version:VERSION,...extra},origin);};
function showError(message){
 const load=document.querySelector('#load');
 if(load){load.classList.remove('off');const text=load.querySelector('span');if(text)text.textContent=message+' — Reload / أعد التحميل';}
 send('GUYS_CLOUD_ERROR');
}
async function start(scope,value,origin=null){
 if(started)return;
 started=true;activeOrigin=origin;clearInterval(helloTimer);clearTimeout(deadline);
 try {
  // Storage may be restricted in embedded contexts; let the original engine start.
  try {const store=createSaveStore(localStorage,scope);store.initialize(value);window.GUYS_SAVE_KEY=store.key;
   if(scope)saveTimer=setInterval(()=>{try{const value=store.poll();if(value)send('GUYS_CLOUD_SAVE',{scope,value});}catch{send('GUYS_CLOUD_ERROR');}},1000);
  }catch{window.GUYS_SAVE_KEY='oyn:cursebound';}
  await import('./assets/index-mM9nACsS.js');
 }catch(error){console.error('CURSEBOUND boot failed',error);showError('Game engine failed to load');}
}
let label;
function receive(e){
 if(e.source!==parentWindow||!trustedPlatformOrigin(e.origin)||e.data?.version!==VERSION)return;
 if(e.data.type==='GUYS_CURSEBOUND_IDENTITY'&&typeof e.data.displayName==='string'&&e.data.displayName.length<=32){
  if(activeOrigin&&activeOrigin!==e.origin)return;
  if(!label){label=document.createElement('div');label.style.cssText='position:fixed;top:4px;left:4px;z-index:99999;background:#111827dd;color:white;padding:4px 8px;border-radius:6px;font:12px sans-serif;pointer-events:none';document.body.appendChild(label);}
  label.textContent=e.data.displayName?'GUYS · '+e.data.displayName:'GUYS · Guest';
 }
 const init=parseInit(e,parentWindow);if(init)void start(init.scope,init.value,e.origin);
}
function hello(){for(const origin of PLATFORM_ORIGINS){send('GUYS_CLOUD_HELLO',{},origin);send('GUYS_CURSEBOUND_HELLO',{},origin);}}
if(parentWindow===window)void start('',undefined);
else {
 window.addEventListener('message',receive);hello();helloTimer=setInterval(hello,750);
 // Never block single-player forever when a parent cannot initialize the game.
 deadline=setTimeout(()=>void start('',undefined),4500);
}
