import test from 'node:test';import assert from 'node:assert/strict';
import {parseInit,saveKey,validSave,PLATFORM_ORIGIN} from '../games/cursebound/engine/platform-protocol.mjs';
import {createSaveStore} from '../games/cursebound/engine/save-store.mjs';
const id='12345678-1234-1234-1234-123456789abc', parent={}, value={v:3,data:{xp:1}};
const event={origin:PLATFORM_ORIGIN,source:parent,data:{version:1,type:'GUYS_CLOUD_INIT',scope:id,value}};
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
test('valid handshake',()=>assert.deepEqual(parseInit(event,parent),{scope:id,value}));
test('wrong origin',()=>assert.equal(parseInit({...event,origin:'https://evil.example'},parent),null));
test('wrong window',()=>assert.equal(parseInit({...event,source:{}},parent),null));
test('invalid scope',()=>assert.throws(()=>saveKey('bad')));
test('invalid save',()=>assert.equal(validSave({v:3,data:[]}),false));
test('oversize save',()=>assert.equal(validSave({v:3,data:{x:'a'.repeat(16000)}}),false));
test('restore and detect changes',()=>{const s=storage(),a=createSaveStore(s,id);a.initialize(value);assert.equal(a.poll(),null);s.setItem(a.key,JSON.stringify({v:3,data:{xp:2}}));assert.equal(a.poll().data.xp,2);assert.equal(a.poll(),null)});
test('guest isolation',()=>{const s=storage(),a=createSaveStore(s,id),g=createSaveStore(s,'');a.initialize(value);g.initialize();assert.equal(s.getItem(g.key),null);assert.notEqual(a.key,g.key)});
test('null restore clears only account',()=>{const s=storage(),a=createSaveStore(s,id);s.setItem(saveKey(''),'guest');a.initialize(value);a.initialize(null);assert.equal(s.getItem(a.key),null);assert.equal(s.getItem(saveKey('')),'guest')});
test('undefined preserves local',()=>{const s=storage(),a=createSaveStore(s,id);a.initialize(value);a.initialize(undefined);assert.equal(JSON.parse(s.getItem(a.key)).data.xp,1)});

test('production origin accepts only trusted parent',async()=>{
 const previous=globalThis.location;
 try {globalThis.location={hostname:'dancing-gumption-6ba517.netlify.app'};const prod=await import('../games/cursebound/engine/platform-protocol.mjs?production');assert.equal(prod.PLATFORM_ORIGIN,'https://guys-team-web.netlify.app');assert.deepEqual(prod.parseInit({...event,origin:prod.PLATFORM_ORIGIN},parent),{scope:id,value});assert.equal(prod.parseInit(event,parent),null);assert.equal(prod.parseInit({...event,origin:prod.PLATFORM_ORIGIN,source:{}},parent),null);}finally{if(previous===undefined)delete globalThis.location;else globalThis.location=previous;}
});

test('preview accepts guest only and rejects lookalike domains',async()=>{
 const previous=globalThis.location;
 try{
  globalThis.location={hostname:'dancing-gumption-6ba517.netlify.app'};
  const {parseInit,PLATFORM_ORIGINS}=await import('../games/cursebound/engine/platform-protocol.mjs?previewhotfix');
  const origin='https://deploy-preview-1--guys-team-web.netlify.app';
  const guest={...event,origin,data:{...event.data,scope:'',value:null}};
  assert(PLATFORM_ORIGINS.includes(origin));
  assert.deepEqual(parseInit(guest,parent),{scope:'',value:null});
  assert.equal(parseInit({...event,origin},parent),null);
  assert.equal(parseInit({...guest,origin:origin+'.evil.example'},parent),null);
  assert.equal(parseInit({...guest,source:{}},parent),null);
 }finally{if(previous===undefined)delete globalThis.location;else globalThis.location=previous;}
});
