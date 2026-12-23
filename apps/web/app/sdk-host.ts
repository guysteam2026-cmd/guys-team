import {validateCall} from '@guys-team/game-sdk/host';
import {db} from './account';
export function attachSDK(frame:{current:HTMLIFrameElement|null},gameId:string,version:string){
 const session=crypto.randomUUID();let active=true,initialized=false,inflight=0;let recent:number[]=[];
 async function listener(e:MessageEvent){if(!active||e.source!==frame.current?.contentWindow||e.origin!=='null')return;const d=e.data;if(!d||typeof d!=='object')return;const source=e.source as Window;
 if(d.type==='GUYS_HELLO'&&d.gameId===gameId&&d.version===version){initialized=true;source.postMessage({type:'GUYS_INIT',gameId,version,session},'*');return;}
 if(!initialized||d.type!=='GUYS_CALL'||d.session!==session)return;
 recent=recent.filter(t=>Date.now()-t<10000);if(recent.length>=40||inflight>=8)return;recent.push(Date.now());inflight++;
 const reply=(value:unknown,error?:string)=>{if(active&&source===frame.current?.contentWindow)source.postMessage({type:'GUYS_RESULT',session,id:d.id,value,error},'*')};
 try{const {method,args}=validateCall(d,session);if(method==='session.get'){reply({gameId,version,sessionId:session});return;}const user=db?(await db.auth.getUser()).data.user:null;if(!active)return;if(method==='auth.getPlayer'){if(!user||!db){reply(null);return;}const {data,error}=await db.from('profiles').select('display_name').eq('id',user.id).single();if(error)throw Error('Profile unavailable');reply({id:user.id,displayName:data.display_name});return;}if(!db||!user)throw Error('Sign in required');if(method==='save.get'){const {data,error}=await db.from('game_saves').select('value').eq('player_id',user.id).eq('game_id',gameId).eq('save_key',args.key).maybeSingle();if(error)throw Error('Save unavailable');reply(data?.value??null);}else if(method==='save.set'){const {error}=await db.from('game_saves').upsert({player_id:user.id,game_id:gameId,save_key:args.key,value:args.value},{onConflict:'player_id,game_id,save_key'});if(error)throw Error('Save failed');reply(true);}else{const {data,error}=await db.from('player_achievements').select('achievement_id').eq('player_id',user.id).eq('game_id',gameId);if(error)throw Error('Achievements unavailable');reply(data.map(x=>x.achievement_id));}}
 catch(err){reply(null,err instanceof Error?err.message:'Request failed')}finally{inflight--;}}
 window.addEventListener('message',listener);return()=>{active=false;window.removeEventListener('message',listener)};
}
