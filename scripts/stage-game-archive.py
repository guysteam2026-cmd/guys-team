"""Stage an owner-reviewed GitHub ZIP *locally*, not into the public platform repo.
GitHub ZIP comment must match the commit observed on the repo page. No game code executes here.
"""
import argparse, hashlib, json, pathlib, re, stat, zipfile
from urllib.parse import urlparse
ALLOWED={'.html','.js','.mjs','.css','.png','.jpg','.jpeg','.webp','.svg','.glb','.gltf','.bin','.wasm','.woff','.woff2','.ttf','.mp3','.ogg','.wav','.webmanifest','.json','.pack','.pak','.txt','.ico','.avif'}
IDS={'flingverse','goofyverse','pet-titans','brainrot','chaos-clash','brainrot-pet-world','rot-rush','brainrot-siege','midnight-rot','pixel-rift','egg-heist','fuse-thieves','whos-the-brainrot','tiny-mayhem'}
LIMIT=512*1024*1024
def stage(archive,commit,dest,single=None,single_html=None):
 if single_html and (not single or not re.fullmatch(r'[A-Za-z0-9_.-]+\.html',single_html)):raise ValueError('Invalid standalone HTML entry')
 if not re.fullmatch('[a-f0-9]{40}',commit):raise ValueError('Expected full commit SHA')
 dest=pathlib.Path(dest).resolve()
 if any((p/'.git').exists() for p in [dest,*dest.parents]):raise ValueError('Private files must remain outside git checkout')
 if dest.exists():raise ValueError('Output must be new')
 games={};total=0
 with zipfile.ZipFile(archive) as z:
  if z.comment.decode('ascii').strip()!=commit:raise ValueError('Archive commit comment mismatch')
  names=set()
  for info in z.infolist():
   p=pathlib.PurePosixPath(info.filename);parts=p.parts
   if p.is_absolute() or '..' in parts or '\\' in info.filename or info.filename in names or stat.S_ISLNK(info.external_attr>>16):raise ValueError('Unsafe archive path')
   names.add(info.filename)
   if info.is_dir():continue
   if single:
    game=single; rel=parts[1:]
   elif len(parts)>3 and parts[1]=='games':
    game={'dont-drop':'brainrot'}.get(parts[2],parts[2]);rel=parts[3:]
   else:continue
   if game not in IDS or not rel:continue
   if single_html and tuple(rel) not in [(single_html,),('THREE-LICENSE.txt',)]:continue
   if any(x.startswith('.') or x.lower() in {'src','node_modules','credentials','secrets'} for x in rel):continue
   if p.suffix.lower() not in ALLOWED or rel[-1] in {'serve.mjs','serve.js'}:continue
   if not all(re.fullmatch(r'[A-Za-z0-9_@. +()-]+',x) for x in rel):raise ValueError('Unexpected artifact filename')
   total+=info.file_size
   if total>LIMIT or info.file_size>100*1024*1024:raise ValueError('Archive size limit')
   content=z.read(info);route='index.html' if single_html and tuple(rel)==(single_html,) else '/'.join(rel)
   if route in games.setdefault(game,{}):raise ValueError('Duplicate asset route')
   games[game][route]=content
 if not games or any('index.html' not in assets for assets in games.values()):raise ValueError('Missing game entry')
 dest.mkdir(parents=True,exist_ok=False)
 report=[]
 for game,assets in sorted(games.items()):
  root=dest/game/commit;root.mkdir(parents=True)
  manifest=[]
  for route,content in sorted(assets.items()):
   file=root/route;file.parent.mkdir(parents=True,exist_ok=True);file.write_bytes(content)
   manifest.append({'path':route,'bytes':len(content),'sha256':hashlib.sha256(content).hexdigest()})
  report.append({'id':game,'commit':commit,'files':manifest,'bytes':sum(f['bytes'] for f in manifest)})
 (dest/'inventory.json').write_text(json.dumps(report,indent=2)+'\n')
 return [{'id':g['id'],'files':len(g['files']),'bytes':g['bytes']} for g in report]
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('archive');p.add_argument('commit');p.add_argument('output');p.add_argument('--game',choices=sorted(IDS));p.add_argument('--single-html');a=p.parse_args()
 print(json.dumps(stage(a.archive,a.commit,a.output,a.game,a.single_html),indent=2))
