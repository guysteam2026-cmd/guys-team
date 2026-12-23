import {saveKey,validSave} from './platform-protocol.mjs';
export function createSaveStore(storage,scope) {
 const key=saveKey(scope);
 let last=null;
 return {key, initialize(value){
  if(scope && value!==undefined){if(value===null) storage.removeItem(key); else {if(!validSave(value)) throw Error('invalid save'); storage.setItem(key,JSON.stringify(value));}}
  last=storage.getItem(key);
 }, poll(){const raw=storage.getItem(key);if(!raw||raw===last)return null;const value=JSON.parse(raw);if(!validSave(value))throw Error('invalid save');last=raw;return value;}};
}
