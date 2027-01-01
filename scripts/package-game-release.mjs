import {execFileSync} from 'node:child_process';
import {realpath,readdir,lstat,readFile,mkdir,writeFile,cp} from 'node:fs/promises';
import {resolve,relative,join,isAbsolute,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {idPattern,versionPattern,shaPattern,parseReleases} from '../packages/game-sdk/registry.mjs';
const inside=(root,path)=>{const r=relative(root,path);return !!r&&!r.startsWith('..'+sep)&&r!=='..'&&!isAbsolute(r)};
export async function inventory(root){
 root=await realpath(root);const files=[];let bytes=0;
 async function walk(dir){for(const e of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){const file=join(dir,e.name),r=relative(root,file).split(sep).join('/');
  if(e.name.startsWith('.')||/^(node_modules|src|secrets?|credentials?)$/i.test(e.name)||/\.(map|pem|key|env|ts|tsx|jsx|ps1|sh|bat|cmd)$/i.test(e.name)||!e.name.match(/^[A-Za-z0-9_@. +()-]+$/))throw Error('Unapproved artifact path: '+r);
  const st=await lstat(file);if(st.isSymbolicLink())throw Error('Symlink not permitted: '+r);
  if(st.isDirectory()){await walk(file);continue;}if(!st.isFile())throw Error('Not a regular file: '+r);
  if(st.size>100*1024*1024||files.length>=10000||(bytes+=st.size)>512*1024*1024)throw Error('Artifact size limit');
  files.push({path:r,bytes:st.size,sha256:createHash('sha256').update(await readFile(file)).digest('hex')});
 }}
 await walk(root);if(!files.some(f=>f.path==='index.html'))throw Error('Missing root index.html');return {bytes,files};
}
export async function pack({checkout,build,out,id,version,commit,entry,kind='standalone'}){
 if(!idPattern.test(id)||!versionPattern.test(version)||!shaPattern.test(commit))throw Error('Invalid release identity');
 checkout=await realpath(checkout);build=await realpath(build);out=resolve(out);
 if(!inside(checkout,build)||inside(checkout,out)||out===checkout)throw Error('Use compiled subdirectory and output outside checkout');
 const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8'}).trim();
 if(git('rev-parse','HEAD')!==commit||git('status','--porcelain','--untracked-files=no'))throw Error('Source checkout must match clean pinned commit');
 const [release]=parseReleases(JSON.stringify([{id,version,commit,entry,kind,active:true}]),[id]);
 const scan=await inventory(build);
 await mkdir(out,{recursive:false});const destination=join(out,commit);await cp(build,destination,{recursive:true,errorOnExist:true,force:false});
 const copied=await inventory(destination);if(JSON.stringify(scan)!==JSON.stringify(copied))throw Error('Artifact changed during copy');
 await writeFile(join(out,'release.json'),JSON.stringify({release,...scan},null,2)+'\n',{flag:'wx'});
 return {release,files:scan.files.length,bytes:scan.bytes};
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(new URL(import.meta.url).pathname)){
 const [checkout,build,out,id,version,commit,entry,kind]=process.argv.slice(2);
 try{if(!entry)throw Error('Usage: node scripts/package-game-release.mjs CHECKOUT BUILD OUTPUT ID VERSION COMMIT HTTPS_ENTRY [standalone|sdk]');console.log(JSON.stringify(await pack({checkout,build,out,id,version,commit,entry,kind}),null,2))}
 catch(e){console.error(e.message);process.exitCode=1}
}
