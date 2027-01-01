// Only deployer-reviewed configuration can register a build. No user-supplied URLs.
export const idPattern=/^[a-z0-9][a-z0-9-]{0,63}$/;
export const versionPattern=/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
export const shaPattern=/^[a-f0-9]{40}$/;
const loopback=u=>['localhost','127.0.0.1','[::1]'].includes(u.hostname);
export function parseReleases(raw,knownIds,dev=false,previewOrigin){
 if(!raw)return [];
 let list;try{list=JSON.parse(raw)}catch{throw Error('Invalid game release JSON')}
 if(!Array.isArray(list)||list.length>100)throw Error('Invalid release list');
 const seen=new Set(),active=new Set(),origins=new Map();return list.map(x=>{
  if(!x||!knownIds.includes(x.id)||!idPattern.test(x.id)||x.id==='cursebound'||x.id==='player-test'||typeof x.version!=='string'||!versionPattern.test(x.version)||typeof x.commit!=='string'||!shaPattern.test(x.commit)||!['standalone','sdk'].includes(x.kind)||typeof x.active!=='boolean'||typeof x.entry!=='string'||x.entry.length>500)throw Error('Invalid game release');
  let u;try{u=new URL(x.entry)}catch{throw Error('Invalid game URL')}
  if((u.protocol!=='https:'&&!(dev&&u.protocol==='http:'&&loopback(u)))||u.username||u.password||u.search||u.hash||!u.pathname.endsWith('/index.html')||!u.pathname.split('/').includes(x.commit))throw Error('Game URL must be HTTPS and commit-addressed');
  // One explicit, account-free private preview collection can share an origin.
  // No SDK frames or production releases can share the preview origin.
  const shared=x.previewCollection===true;
  if(x.previewCollection!==undefined&&!shared)throw Error('Invalid preview collection');
  if(shared&&(typeof previewOrigin!=='string'||u.protocol!=='https:'||u.origin!==previewOrigin||x.kind!=='standalone'||u.pathname!=='/games/'+x.id+'/'+x.commit+'/index.html'))throw Error('Invalid standalone preview collection');
  if(!shared&&previewOrigin===u.origin)throw Error('Preview origin reserved for standalone previews');
  const previous=origins.get(u.origin);
  if(previous&&((previous.id!==x.id&&!(previous.shared&&shared))||previous.shared!==shared))throw Error('Use distinct game origins');
  origins.set(u.origin,{id:x.id,shared});
  const key=x.id+'/'+x.version;if(seen.has(key)||(x.active&&active.has(x.id)))throw Error('Duplicate release or active version');seen.add(key);if(x.active)active.add(x.id);
  return {id:x.id,version:x.version,entry:u.href,commit:x.commit,kind:x.kind,active:x.active,...(shared?{previewCollection:true}:{})};
 });
}
// Game origin must be distinct from the account platform; otherwise refuse launch.
export function safeExternalEntry(entry,hostOrigin,dev=false){try{const url=new URL(entry);return (url.protocol==='https:'||(dev&&url.protocol==='http:'&&loopback(url)&&loopback(new URL(hostOrigin))))&&!url.username&&!url.password&&url.origin!==hostOrigin}catch{return false}}
// Explicit per-engine adapter registry; unsupported titles never join another game's room.
const onlineAdapters=Object.freeze({cursebound:'/play/cursebound'});
export function onlineLaunch(id,room){
 if(!Object.hasOwn(onlineAdapters,id))return null;
 if(room!==undefined&&room!==null&&(typeof room!=='string'||!/^[A-Za-z0-9_-]{1,80}$/.test(room)))throw Error('Invalid room code');
 const query=new URLSearchParams({mode:'online'});if(room)query.set('room',room);
 return onlineAdapters[id]+'?'+query.toString();
}
