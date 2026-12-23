import {existsSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
export function validateConfig(env){
 const errors=[];
 for(const key of ['NEXT_PUBLIC_SUPABASE_URL','SUPABASE_URL','NEXT_PUBLIC_GAME_SERVER_URL']){
  try{const u=new URL(env[key]);const scheme=key==='NEXT_PUBLIC_GAME_SERVER_URL'?'wss:':'https:';if(u.protocol!==scheme||u.username||u.password||u.hostname==='localhost'||u.hostname.includes('your_project')||u.hostname.endsWith('.example'))throw Error();}catch{errors.push(`${key}: valid production URL required`);}
 }
 for(const key of ['NEXT_PUBLIC_SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY'])if(!env[key]||env[key].startsWith('YOUR_'))errors.push(`${key}: missing`);
 if(env.NEXT_PUBLIC_SUPABASE_ANON_KEY&&env.NEXT_PUBLIC_SUPABASE_ANON_KEY===env.SUPABASE_SERVICE_ROLE_KEY)errors.push('Public and server keys must differ');
 if(env.SUPABASE_URL&&env.NEXT_PUBLIC_SUPABASE_URL&&env.SUPABASE_URL.replace(/\/$/,'')!==env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/,''))errors.push('Supabase URLs must match');
 return errors;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const errors=validateConfig(process.env);
 for(const path of ['package-lock.json','apps/web/.next/BUILD_ID'])if(!existsSync(resolve(root,path)))errors.push(`${path}: missing`);
 const gate=JSON.parse(readFileSync(resolve(root,'docs/release-status.json'),'utf8'));
 for(const [name,passed] of Object.entries(gate))if(passed!==true)errors.push(`Pending manual gate: ${name}`);
 if(errors.length){console.error('PUBLIC RELEASE BLOCKED\n'+errors.join('\n'));process.exitCode=1;}else console.log('Recorded release checks passed; owner review still required.');
}
