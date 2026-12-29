'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {db} from './account';
import RankedPanel from './ranked-panel';
type Stat={player_id:string;games:number;wins:number;xp:number;points:number};
export default function Competitive({ar,section}:{ar:boolean;section:string}){
 const t=(en:string,a:string)=>ar?a:en;
 const [rows,setRows]=useState<Stat[]>([]),[me,setMe]=useState<Stat|null>(null),[status,setStatus]=useState('loading');
 useEffect(()=>{let live=true;async function load(){if(!db){setStatus('config');return;}const {data:{session}}=await db.auth.getSession();if(!live)return;if(!session){setStatus('login');return;}const [top,own]=await Promise.all([db.from('competitive_stats').select('*').order('points',{ascending:false}).order('player_id').limit(50),db.from('competitive_stats').select('*').eq('player_id',session.user.id).maybeSingle()]);if(!live)return;if(top.error||own.error){setStatus('error');return;}setRows(top.data||[]);setMe(own.data);setStatus('ready');}void load().catch(()=>{if(live)setStatus('error');});return()=>{live=false;};},[]);
 return <section className="empty"><h1>GUYS Arena</h1><p><Link href="/leaderboards">{t('Leaderboard','المتصدرون')}</Link> · <Link href="/tournaments">{t('Tournaments','البطولات')}</Link> · <Link href="/rooms">{t('Play','العب')}</Link></p>{section==='tournaments'?<p>{t('Tournament registration and seasons are not open yet.','لم يتم فتح التسجيل في البطولات أو المواسم بعد.')}</p>:<><RankedPanel ar={ar}/><h2>{t('Target Rush leaderboard','تصنيف Target Rush')}</h2>{status!=='ready'?<p>{status==='login'?t('Sign in to view rankings.','سجل الدخول لعرض التصنيفات.'):status==='config'?t('Configure Supabase first.','اضبط Supabase أولاً.'):status==='error'?t('Could not load rankings.','تعذر تحميل التصنيفات.'):t('Loading…','جار التحميل…')}</p>:<><h2>{t('Your progress','تقدمك')}</h2><p>XP: {me?.xp||0} · {t('Level','المستوى')}: {1+Math.floor((me?.xp||0)/100)} · {t('Wins','الفوز')}: {me?.wins||0}</p><h2>{t('Top 50','أفضل 50 لاعباً')}</h2>{rows.length===0?<p>{t('No recorded matches yet.','لا توجد مباريات مسجلة بعد.')}</p>:rows.map((r,i)=><p key={r.player_id}>#{i+1} · {r.player_id.slice(0,8)} · {r.points} pts · {r.wins}/{r.games}</p>)}</>}</>}</section>;
}
