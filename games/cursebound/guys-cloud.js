import {VERSION,PLATFORM_ORIGIN,parseInit} from './engine/platform-protocol.mjs';
import {createSaveStore} from './engine/save-store.mjs';
const parentWindow=window.parent;
let started=false, helloTimer, saveTimer;
const send=(type,extra={})=>parentWindow.postMessage({type,version:VERSION,...extra},PLATFORM_ORIGIN);
async function start(scope,value){
 if(started)return;
 started=true;clearInterval(helloTimer);window.removeEventListener('message',receive);
 try {
  const store=createSaveStore(localStorage,scope);
  store.initialize(value);window.GUYS_SAVE_KEY=store.key;
  await import('./assets/index-mM9nACsS.js');
  if(scope)saveTimer=setInterval(()=>{try{const value=store.poll();if(value)send('GUYS_CLOUD_SAVE',{scope,value});}catch{send('GUYS_CLOUD_ERROR');}},1000);
 }catch{send('GUYS_CLOUD_ERROR');}
}
function receive(e){const init=parseInit(e,parentWindow);if(init)void start(init.scope,init.value);}
if(parentWindow===window)void start('',undefined);
else {window.addEventListener('message',receive);send('GUYS_CLOUD_HELLO');helloTimer=setInterval(()=>send('GUYS_CLOUD_HELLO'),1000);}
