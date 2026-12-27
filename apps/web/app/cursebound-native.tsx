'use client';
import {useEffect,useRef,useState} from 'react';
export type NativeInput={x:number;z:number;attack:boolean;jump:boolean;guard:boolean;yaw?:number;dash?:boolean;hold?:boolean;ult?:boolean;skill?:number};
export type NativeSnapshot={native:boolean;full?:boolean;saveStatus?:string;phase:'loading'|'playing'|'finished';map:string;bounds:number;tick:number;winner:string|null;reason:string|null;players:{id:string;slot:number;x:number;y:number;z:number;hp:number;seq:number;connected:boolean;loaded:boolean;yaw:number;vx:number;vy:number;vz:number;guard:boolean;attackTick:number}[]};
const VERSION=5;
const validInput=(d:unknown):d is NativeInput=>{
 if(!d||typeof d!=='object')return false;const i=d as NativeInput;
 return Number.isFinite(i.x)&&Math.abs(i.x)<=1&&Number.isFinite(i.z)&&Math.abs(i.z)<=1&&typeof i.attack==='boolean'&&typeof i.jump==='boolean'&&typeof i.guard==='boolean'&&(i.skill===undefined||(Number.isInteger(i.skill)&&i.skill>=0&&i.skill<=4&&typeof i.yaw==='number'&&Number.isFinite(i.yaw)&&Math.abs(i.yaw)<=Math.PI&&typeof i.dash==='boolean'&&typeof i.hold==='boolean'&&typeof i.ult==='boolean'));
};
export default function CurseboundNative({ar,me,snapshot,onReady,onInput}:{ar:boolean;me:string;snapshot:NativeSnapshot;onReady:()=>void;onInput:(d:NativeInput)=>void}){
 const t=(en:string,a:string)=>ar?a:en;
 const frame=useRef<HTMLIFrameElement>(null),hello=useRef(false),stage=useRef<HTMLDivElement>(null),data=useRef({me,snapshot,onReady,onInput});
 data.current={me,snapshot,onReady,onInput};
 const [channel,setChannel]=useState(''),[state,setState]=useState<'loading'|'ready'|'error'>('loading'),[attempt,setAttempt]=useState(0);
 const endpoint=process.env.NEXT_PUBLIC_CURSEBOUND_URL||'http://localhost:8708/';
 let online:URL|null=null;
 try {const base=new URL(endpoint);if(!base.pathname.endsWith('/')&&!base.pathname.endsWith('.html'))base.pathname+='/';online=new URL(snapshot.full?'online-full.html':'online.html',base);for(const key of ['tier','webgl'])if(base.searchParams.has(key))online.searchParams.set(key,base.searchParams.get(key)!);if(channel){online.searchParams.set('channel',channel);online.searchParams.set('lang',ar?'ar':'en');}}catch{}
 const origin=online?.origin;
 const separateOrigin=typeof window==='undefined'||origin!==window.location.origin;
 useEffect(()=>{setChannel(Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join(''));hello.current=false;setState('loading');},[attempt]);
 function sendSnapshot(){if(!channel||!origin||!hello.current)return;const {me,snapshot}=data.current;frame.current?.contentWindow?.postMessage({version:VERSION,channel,type:'M5_SNAPSHOT',self:me,snapshot},origin);}
 useEffect(()=>{
  if(!channel||!origin)return;
  const listener=(e:MessageEvent)=>{
   const d=e.data;if(e.source!==frame.current?.contentWindow||e.origin!==origin||d?.version!==VERSION||d.channel!==channel)return;
   if(d.type==='M5_HELLO'){hello.current=true;sendSnapshot();}
   else if(d.type==='M5_READY'){setState('ready');data.current.onReady();}
   else if(d.type==='M5_INPUT'&&data.current.snapshot.phase==='playing'&&validInput(d.input))data.current.onInput(d.input);
   else if(d.type==='M5_ERROR'){setState('error');}
  };
  window.addEventListener('message',listener);
  return()=>window.removeEventListener('message',listener);
 },[channel,origin]);
 useEffect(()=>{sendSnapshot();},[snapshot,me,channel,origin]);
 useEffect(()=>{if(state!=='loading')return;const timer=setTimeout(()=>setState('error'),85000);return()=>clearTimeout(timer);},[state,channel]);
 const mine=snapshot.players.find(p=>p.id===me);
 return <div>
  <div className="filters"><strong>{t('Original 3D engine — M12 RC','المحرك ثلاثي الأبعاد الأصلي — M12 RC')}</strong>
   <span role="status">{state==='ready'?t('Engine connected','المحرك متصل'):state==='error'?t('Engine could not load','تعذر تحميل المحرك'):t('Loading original game…','تحميل اللعبة الأصلية…')}</span>
   <button onClick={()=>void stage.current?.requestFullscreen?.().catch(()=>{})}>{t('Fullscreen','ملء الشاشة')}</button>
   {state==='error'&&snapshot.phase!=='finished'&&<button onClick={()=>setAttempt(x=>x+1)}>{t('Retry engine','إعادة تحميل المحرك')}</button>}
  </div>
  {!separateOrigin&&<p role="alert">{t('Configure a separate origin for CURSEBOUND.','اضبط اللعبة على نطاق مستقل عن المنصة.')}</p>}
  <p style={{margin:'8px 0'}}>{snapshot.phase==='loading'?t('Waiting for all original engines: ','بانتظار تحميل المحركات: ')+snapshot.players.filter(p=>p.loaded).length+'/'+snapshot.players.length:snapshot.phase==='finished'?snapshot.reason?t('Match cancelled','أُلغيت المباراة'):snapshot.winner===me?t('Victory!','فزت!'):snapshot.winner?t('Match finished','انتهت المباراة'):t('Draw','تعادل'):t('Match running','المباراة جارية')} {mine&&' · HP '+mine.hp} {snapshot.phase==='finished'&&snapshot.saveStatus&&' · '+t('Result: ','النتيجة: ')+snapshot.saveStatus}</p>
  <div ref={stage} style={{position:'relative',width:'100%',height:'min(76vh, 850px)',minHeight:340,background:'#080b14',borderRadius:12,overflow:'hidden'}}>
   {channel&&online&&separateOrigin&&<iframe key={channel} title="CURSEBOUND native multiplayer" ref={frame} src={online.href} sandbox="allow-scripts allow-same-origin allow-pointer-lock" allow="fullscreen; autoplay; gamepad" allowFullScreen referrerPolicy="no-referrer" style={{width:'100%',height:'100%',border:0}}/>}
  </div>
  <p style={{margin:'8px 0'}}>{t('Click inside game to focus · WASD / touch joystick · Space jump · J / click attack · F guard. Q dash · 1–4 skills · G ultimate. Original combat and respawns run on the server.','انقر داخل اللعبة للتركيز · WASD أو عصا الجوال · Space للقفز · J أو النقر للهجوم · F للدفاع. Q للاندفاع · 1–4 للمهارات · G للتحول. المحاكاة الأصلية على الخادم.')}</p>
 </div>;
}
