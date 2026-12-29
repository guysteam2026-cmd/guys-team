import {validRoom} from './social-validation.mjs';
const allowed=new Set(['https://guys-team-web.netlify.app','https://deploy-preview-1--guys-team-web.netlify.app']);
export function inviteCode(value,origin){
 if(typeof value!=='string'||value.length>512)return null;
 const raw=value.trim();
 if(validRoom(raw))return raw;
 try{
  const url=new URL(raw);
  if(url.username||url.password||(!allowed.has(url.origin)&&url.origin!==origin)||url.pathname!=='/play/cursebound')return null;
  const code=url.searchParams.get('room');
  return validRoom(code)?code:null;
 }catch{return null}
}
export function invitePath(code){
 return validRoom(code)?'/play/cursebound?mode=online&room='+encodeURIComponent(code):null;
}
export function signInPath(code){
 return validRoom(code)?'/profile?curseboundRoom='+encodeURIComponent(code):'/profile';
}
