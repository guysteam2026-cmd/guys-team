'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {db} from './account';
import {invitePath} from './cursebound-invite.mjs';
type Member={player_id:string;name:string;leader:boolean;ready:boolean};
type Party={id:string;is_leader:boolean;member_count:number;restricted:boolean;room_code:string|null;room_until:string|null;members:Member[]};
type Invitation={party_id:string;inviter:string;name:string;expires_at:string};
type Outgoing={recipient:string;name:string;expires_at:string};
type PartyState={party:Party|null;incoming:Invitation[];outgoing:Outgoing[]};
type Action='create'|'invite'|'accept'|'decline'|'revoke'|'leave'|'kick'|'ready'|'unshare'|'disband';
type Args={peer?:string;party?:string;room?:string;ready?:boolean};
export default function PartyPanel({ar,uid,activeRoom,onJoinRoom,onCreateRoom}:{ar:boolean;uid:string;activeRoom?:string;onJoinRoom?:(code:string)=>void;onCreateRoom?:(party:string)=>void}){
 const t=(en:string,a:string)=>ar?a:en;
 const [state,setState]=useState<PartyState|null>(null),[friends,setFriends]=useState<string[]>([]),[selected,setSelected]=useState(''),[error,setError]=useState(''),[failed,setFailed]=useState(false),[busy,setBusy]=useState(false);
 const alive=useRef(false),sequence=useRef(0),mutating=useRef(false);
 const refresh=useCallback(async()=>{if(!db)return;const ticket=++sequence.current;
  try{const session=(await db.auth.getSession()).data.session;if(session?.user.id!==uid)return;
   const [result,f]=await Promise.all([db.rpc('party_state'),db.from('friendships').select('sender,recipient').eq('accepted',true)]);
   if(!alive.current||ticket!==sequence.current)return;
   if(result.error||!result.data){setFailed(true);setState(null);return;}
   setState(result.data as PartyState);setFailed(false);setFriends(f.error?[]:(f.data??[]).map(x=>x.sender===uid?x.recipient:x.sender));
  }catch{if(alive.current&&ticket===sequence.current){setFailed(true);setState(null);}}
 },[uid]);
 useEffect(()=>{alive.current=true;void refresh();const timer=setInterval(()=>{if(!mutating.current)void refresh();},4000);return()=>{alive.current=false;sequence.current++;clearInterval(timer);};},[refresh]);
 async function act(action:Action,args:Args={}){
  if(!db||mutating.current)return;mutating.current=true;sequence.current++;setBusy(true);setError('');
  try{const session=(await db.auth.getSession()).data.session;if(session?.user.id!==uid)return;
   const {error}=await db.rpc('party_action',{p_action:action,p_peer:args.peer??null,p_party:args.party??null,p_room:args.room??null,p_ready:args.ready??null});
   if(error){const messages:Record<string,[string,string]>={'Party full':['Party is full','المجموعة ممتلئة'],'Already in a party':['Leave your current party first','غادر مجموعتك الحالية أولًا'],'Invitation unavailable':['Invitation expired or unavailable','الدعوة منتهية أو غير متاحة'],'Player already in a party':['Player is in another party','اللاعب في مجموعة أخرى'],'Wait before inviting again':['Wait before inviting again','انتظر قبل إعادة الدعوة'],'Leader required':['Only the leader can do this','هذا الإجراء خاص بالقائد']};const detail=messages[error.message];if(alive.current)setError(detail?t(...detail):t('Party action unavailable. Check membership and friendship.','تعذر تنفيذ الإجراء. تحقق من العضوية والصداقة.'));}
   else if(action==='invite'&&alive.current)setSelected('');
  }catch{if(alive.current)setError(t('Connection failed. Try again.','انقطع الاتصال. حاول مرة أخرى.'));}
  finally{mutating.current=false;if(alive.current){setBusy(false);void refresh();}}
 }
 const party=state?.party;const self=party?.members.find(m=>m.player_id===uid);const options=friends.filter(f=>!party?.members.some(m=>m.player_id===f));
 const route=party?.room_code?invitePath(party.room_code):null;
 return <section className="ranked-panel" aria-label={t('Persistent party','مجموعة الأصدقاء الدائمة')}>
  <div className="filters"><h2>{t('Party','مجموعة الأصدقاء')}</h2><button disabled={busy} onClick={()=>void refresh()}>{t('Refresh','تحديث')}</button></div>
  {failed?<p role="alert">{t('Parties are not available in this environment yet.','المجموعات غير متاحة في هذه البيئة بعد.')}</p>:!state?<p role="status">{t('Loading party…','جار تحميل المجموعة…')}</p>:<>
   {!party?<div className="filters"><button className="primary" disabled={busy} onClick={()=>void act('create')}>{t('Create party','إنشاء مجموعة')}</button></div>:<>
    <p>{party.member_count}/4 · {party.is_leader?t('You are the leader','أنت قائد المجموعة'):t('Member','عضو')}</p>
    {party.restricted&&<p role="alert">{t('A blocked player conflict prevents sharing and new invitations. Leave or ask the leader to resolve it.','تعارض حظر يمنع المشاركة والدعوات الجديدة. غادر المجموعة أو اطلب من القائد حل التعارض.')}</p>}
    <div className="party-list">{party.members.map(m=><div className="party-member" key={m.player_id}><span>{m.name}{m.player_id===uid?' · '+t('You','أنت'):''}{m.leader?' ★':''}</span><span>{m.ready?t('Ready','جاهز'):t('Not ready','غير جاهز')}</span>{party.is_leader&&m.player_id!==uid&&<button disabled={busy} onClick={()=>void act('kick',{peer:m.player_id})}>{t('Remove','إزالة')}</button>}</div>)}</div>
    <div className="filters"><button disabled={busy||party.restricted||!self} onClick={()=>void act('ready',{ready:!self?.ready})}>{self?.ready?t('Not ready','إلغاء الجاهزية'):t('Ready','جاهز')}</button><button disabled={busy} onClick={()=>void act('leave')}>{t('Leave party','مغادرة المجموعة')}</button>{party.is_leader&&<button disabled={busy} onClick={()=>{if(window.confirm(t('Disband this party for all members?','حل المجموعة لجميع الأعضاء؟')))void act('disband');}}>{t('Disband','حل المجموعة')}</button>}</div>
    {party.is_leader&&!party.restricted&&<><div className="filters"><select aria-label={t('Invite friend','دعوة صديق')} value={selected} onChange={e=>setSelected(e.target.value)}><option value="">{t('Choose a friend','اختر صديقًا')}</option>{options.map(f=><option key={f} value={f}>{f.slice(0,8)}</option>)}</select><button disabled={busy||party.member_count>=4||!options.includes(selected)} onClick={()=>void act('invite',{peer:selected})}>{t('Invite','دعوة')}</button></div>
    {!activeRoom&&onCreateRoom&&<button className="primary" disabled={busy} onClick={()=>onCreateRoom(party.id)}>{t('Open party-only game room','فتح غرفة خاصة بأعضاء المجموعة')}</button>}</>}
    {route&&<div className="filters"><span>{t('Shared party room','غرفة مجموعة مشتركة')}: <code dir="ltr">{party.room_code}</code></span>{!activeRoom&&(onJoinRoom?<button disabled={busy} onClick={()=>onJoinRoom(party.room_code!)}>{t('Join room','انضمام للغرفة')}</button>:<Link className="primary" href={route}>{t('Join room','انضمام للغرفة')}</Link>)}{party.is_leader&&<button disabled={busy} onClick={()=>void act('unshare')}>{t('Remove room link','إزالة رابط الغرفة')}</button>}</div>}
    {party.is_leader&&state.outgoing.map(i=><div className="party-member" key={i.recipient}><span>{i.name} · {t('Pending invite','دعوة معلقة')}</span><button disabled={busy} onClick={()=>void act('revoke',{peer:i.recipient})}>{t('Cancel invite','إلغاء الدعوة')}</button></div>)}
   </>}
   {state.incoming.length>0&&<><h3>{t('Party invitations','دعوات المجموعات')}</h3>{state.incoming.map(i=><div className="party-member" key={i.party_id}><span>{i.name}</span><button disabled={busy||!!party} onClick={()=>void act('accept',{party:i.party_id})}>{t('Accept','قبول')}</button><button disabled={busy} onClick={()=>void act('decline',{party:i.party_id})}>{t('Decline','رفض')}</button></div>)}</>}
  </>}
  {error&&<p role="alert">{error}</p>}
 </section>;
}
