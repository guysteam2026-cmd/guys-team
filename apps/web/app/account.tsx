'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {invitePath} from './cursebound-invite.mjs';
import {createClient,type Session} from '@supabase/supabase-js';
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const db=url&&key&&!url.includes('YOUR_PROJECT')&&!key.startsWith('YOUR_')?createClient(url,key):null;
export default function Account({ar}:{ar:boolean}){
 const t=(en:string,a:string)=>ar?a:en;
 const [session,setSession]=useState<Session|null>(null),[ready,setReady]=useState(false),[mode,setMode]=useState<'login'|'signup'|'reset'|'update'>('login');
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[name,setName]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{if(!db){setReady(true);return;}let active=true;const {data:{subscription}}=db.auth.onAuthStateChange((event,s)=>{if(!active)return;setSession(s);setReady(true);if(event==='PASSWORD_RECOVERY')setMode('update');});return()=>{active=false;subscription.unsubscribe();};},[]);
 useEffect(()=>{if(!session||mode==='update')return;const params=new URLSearchParams(window.location.search);const code=params.get('curseboundRoom');const path=invitePath(code);if(path)window.location.replace(path);},[session,mode]);
 const uid=session?.user.id;
 useEffect(()=>{setName('');if(!db||!uid)return;let active=true;db.from('profiles').select('display_name').eq('id',uid).single().then(({data,error})=>{if(active){if(error)setMessage(error.message);else setName(data.display_name);}});return()=>{active=false;};},[uid]);
 async function submit(e:FormEvent){e.preventDefault();if(!db||busy)return;setBusy(true);setMessage('');try{
 if(mode==='update'){const {error}=await db.auth.updateUser({password});if(error)throw error;setMode('login');setMessage(t('Password updated.','تم تحديث كلمة المرور.'));}
 else if(session){const {error}=await db.from('profiles').update({display_name:name.trim()}).eq('id',session.user.id);if(error)throw error;setMessage(t('Profile saved.','تم حفظ الملف الشخصي.'));}
 else if(mode==='signup'){const {data,error}=await db.auth.signUp({email,password,options:{emailRedirectTo:location.origin+'/profile'}});if(error)throw error;setMessage(data.session?t('Account created.','تم إنشاء الحساب.'):t('Check your email to confirm your account.','تحقق من بريدك لتأكيد الحساب.'));}
 else if(mode==='reset'){const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:location.origin+'/profile'});if(error)throw error;setMessage(t('If the account exists, check your email.','إذا كان الحساب موجوداً، تحقق من بريدك.'));}
 else {const {error}=await db.auth.signInWithPassword({email,password});if(error)throw error;}
 setPassword('');}catch(err){setMessage(err instanceof Error?err.message:String(err));}finally{setBusy(false);}}
 async function logout(){if(!db)return;const {error}=await db.auth.signOut();if(error)setMessage(error.message);else{setMode('login');setMessage('');}}
 return <section className="account-panel"><h1>{t('GUYS Accounts','حسابات GUYS')}</h1>{!db?<p>{t('Connect Supabase using the setup guide to enable real accounts.','اربط Supabase باتباع دليل الإعداد لتفعيل الحسابات الحقيقية.')}</p>:!ready?<p>{t('Loading…','جار التحميل…')}</p>:<><form onSubmit={submit}>{mode==='update'?<label>{t('New password','كلمة المرور الجديدة')}<input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)}/></label>:session?<><p>{session.user.email}</p><label>{t('Display name','اسم اللاعب')}<input required minLength={2} maxLength={32} value={name} onChange={e=>setName(e.target.value)}/></label></>:<><label>{t('Email','البريد الإلكتروني')}<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>{mode!=='reset'&&<label>{t('Password','كلمة المرور')}<input type="password" autoComplete={mode==='signup'?'new-password':'current-password'} minLength={mode==='signup'?8:undefined} required value={password} onChange={e=>setPassword(e.target.value)}/></label>}</>}<button className="primary" disabled={busy} type="submit">{busy?t('Please wait…','انتظر…'):mode==='update'?t('Update password','تحديث كلمة المرور'):session?t('Save profile','حفظ الملف'):mode==='signup'?t('Create account','إنشاء حساب'):mode==='reset'?t('Send reset link','إرسال رابط الاستعادة'):t('Sign in','تسجيل الدخول')}</button></form>{session?<button onClick={logout}>{t('Sign out','تسجيل الخروج')}</button>:<div className="account-links">{(['login','signup','reset'] as const).filter(m=>m!==mode).map(m=><button key={m} onClick={()=>{setMode(m);setMessage('');setPassword('');}}>{m==='login'?t('Sign in','تسجيل الدخول'):m==='signup'?t('Create account','إنشاء حساب'):t('Forgot password?','نسيت كلمة المرور؟')}</button>)}</div>}</>}{message&&<p role="status">{message}</p>}</section>;
}
