'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {db} from './account';
type Ranking={player_id:string;display_name:string;mmr:number;games:number;wins:number};
type History={match_id:string;mode:string;map:string;outcome:string;kos:number;deaths:number;score:number;rating_delta:number;mmr_after:number|null;created_at:string};
const month=()=>new Date().toISOString().slice(0,7)+'-01';
const tier=(n:number)=>n>=1800?'Diamond':n>=1500?'Platinum':n>=1300?'Gold':n>=1100?'Silver':'Bronze';
export default function RankedPanel({ar,compact=false,refresh=0}:{ar:boolean;compact?:boolean;refresh?:number}){
 const t=(e:string,a:string)=>ar?a:e;
 const [season,setSeason]=useState(month),[rows,setRows]=useState<Ranking[]>([]),[own,setOwn]=useState<Ranking|null>(null),[history,setHistory]=useState<History[]>([]),[status,setStatus]=useState('loading'),[uid,setUid]=useState<string|null>(null),[version,reload]=useState(0);
 useEffect(()=>{const sub=db?.auth.onAuthStateChange((_e,s)=>setUid(s?.user.id??null)).data.subscription;return()=>sub?.unsubscribe();},[]);
 useEffect(()=>{let active=true;setRows([]);setOwn(null);setHistory([]);setStatus(uid?'loading':'login');
 if(!db||!uid)return;
 const client=db;
 void (async()=>{try{const base=()=>client.from('game_rankings').select('player_id,display_name,mmr,games,wins').eq('game','cursebound').eq('season',season);
 const [top,me,hist]=await Promise.all([base().order('mmr',{ascending:false}).order('player_id').limit(50),base().eq('player_id',uid).maybeSingle(),client.from('game_match_history').select('match_id,mode,map,outcome,kos,deaths,score,rating_delta,mmr_after,created_at').eq('game','cursebound').eq('player_id',uid).order('created_at',{ascending:false}).limit(30)]);
 if(!active)return;if(top.error||me.error||hist.error){setStatus('error');return;}setRows(top.data??[]);setOwn(me.data);setHistory(hist.data??[]);setStatus('ready');
 }catch{if(active)setStatus('error');}})();return()=>{active=false;};
 },[uid,season,refresh,version]);
 const mmr=own?.mmr??1000;
 return <section className="ranked-panel"><div className="filters"><h2>{t('CURSEBOUND Ranked','تصنيف CURSEBOUND')}</h2><Link href="/play/cursebound?mode=online">{t('Play','العب')}</Link>{compact&&<Link href="/leaderboards">{t('Leaderboard & history','التصنيف وسجل المباريات')}</Link>}</div>
 {status==='login'?<p>{t('Sign in to view rankings.','سجل الدخول لعرض التصنيف.')}</p>:status==='error'?<p role="alert">{t('Ranked data unavailable.','بيانات التصنيف غير متاحة.')} <button onClick={()=>reload(n=>n+1)}>{t('Retry','إعادة المحاولة')}</button></p>:status==='loading'?<p>{t('Loading…','جار التحميل…')}</p>:<>
 <div className="ranked-summary"><div><small>{t('Season','الموسم')} {season.slice(0,7)} (UTC)</small><strong>{tier(mmr)} · {mmr} MMR</strong></div><div><small>{t('Ranked matches','مباريات مصنفة')}</small><strong>{own?.games??0}</strong></div><div><small>{t('Wins','الفوز')}</small><strong>{own?.wins??0}</strong></div></div>
 {!compact&&<><div className="filters"><label>{t('Season (month)','الموسم (الشهر)')} <input type="month" value={season.slice(0,7)} max={month().slice(0,7)} onChange={e=>{if(/^\d{4}-\d{2}$/.test(e.target.value))setSeason(e.target.value+'-01');}}/></label><button onClick={()=>reload(n=>n+1)}>{t('Refresh','تحديث')}</button></div>
 <h3>{t('Top 50','أفضل 50 لاعبًا')}</h3>{rows.length===0?<p>{t('No ranked results yet.','لا توجد نتائج مصنفة بعد.')}</p>:<div className="ranked-scroll"><table><thead><tr><th>#</th><th>{t('Player','اللاعب')}</th><th>MMR</th><th>{t('Rank','الرتبة')}</th><th>{t('Wins / matches','الفوز / المباريات')}</th></tr></thead><tbody>{rows.map((r,i)=><tr key={r.player_id}><td>{i+1}</td><td>{r.display_name}{r.player_id===uid?' ★':''}</td><td>{r.mmr}</td><td>{tier(r.mmr)}</td><td>{r.wins}/{r.games}</td></tr>)}</tbody></table></div>}
 <h3>{t('Your last 30 matches (all seasons)','آخر 30 مباراة لك (جميع المواسم)')}</h3>{history.length===0?<p>{t('No matches recorded.','لا توجد مباريات مسجلة.')}</p>:<div className="ranked-scroll"><table><thead><tr><th>{t('Date','التاريخ')}</th><th>{t('Mode','النمط')}</th><th>{t('Map','الخريطة')}</th><th>{t('Result','النتيجة')}</th><th>KO / D</th><th>MMR Δ</th></tr></thead><tbody>{history.map(h=><tr key={h.match_id}><td>{new Date(h.created_at).toLocaleDateString(ar?'ar-SA':'en-US')}</td><td>{h.mode==='ranked'?t('Ranked','مصنفة'):t('Casual','عادية')}</td><td>{h.map}</td><td>{({win:t('Win','فوز'),loss:t('Loss','خسارة'),draw:t('Draw','تعادل'),forfeit:t('Forfeit','انسحاب')})[h.outcome]??h.outcome}</td><td>{h.kos} / {h.deaths}</td><td>{h.mode==='ranked'?(h.rating_delta>0?'+':'')+h.rating_delta:'—'}</td></tr>)}</tbody></table></div>}</>}
 </>}
 </section>;
}
