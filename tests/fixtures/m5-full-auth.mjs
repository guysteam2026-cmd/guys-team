// Test only: local fake Supabase user and profiles responses; never deploy.
import {createServer} from 'node:http';
const users=[1,2].map(n=>({id:'00000000-0000-4000-8000-00000000000'+n,aud:'authenticated',role:'authenticated',email:'m5-test-'+n+'@example.invalid',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'}));
createServer((req,res)=>{
 res.setHeader('Access-Control-Allow-Origin','http://localhost:3000');res.setHeader('Access-Control-Allow-Headers','*');res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');res.setHeader('Content-Type','application/json');
 if(req.method==='OPTIONS'){res.statusCode=204;res.end();return;}
 const token=req.headers.authorization?.split(' ')[1];let user;
 try{const payload=JSON.parse(Buffer.from(token.split('.')[1],'base64url'));user=users.find(u=>u.id===payload.sub);}catch{}
 if(req.url.startsWith('/auth/v1/user')&&user){res.end(JSON.stringify(user));return;}
 if(req.url.startsWith('/rest/v1/profiles')&&user){res.end(JSON.stringify({display_name:user.email.split('@')[0]}));return;}
 res.statusCode=401;res.end(JSON.stringify({message:'test identities only'}));
}).listen(54321,'127.0.0.1');
