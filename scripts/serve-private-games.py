"""Local-only dev server for staged private static builds. No uploads or external binds."""
import argparse, functools, hashlib, http.server, json, pathlib, threading, urllib.request, re, urllib.parse, html.parser, sys
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
 def end_headers(self):
  self.send_header('X-Content-Type-Options','nosniff')
  self.send_header('Cache-Control','no-store')
  super().end_headers()
 def list_directory(self,path):
  self.send_error(403);return None
class EntryParser(html.parser.HTMLParser):
 def __init__(self): super().__init__();self.refs=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='script' and 'src' in a:self.refs.append(a['src'])
  elif tag=='link' and a.get('rel','') in {'stylesheet','modulepreload','manifest','icon','apple-touch-icon','preload'} and 'href' in a:
   if a.get('rel','') in {'icon','apple-touch-icon'} and a['href'].startswith('data:image/'):return
   self.refs.append(a['href'])
def load_games(roots):
 games={}
 for path in roots:
  root=pathlib.Path(path).resolve()
  for g in json.loads((root/'inventory.json').read_text()):
   if not re.fullmatch('[a-z0-9-]{1,64}',g['id']) or not re.fullmatch('[a-f0-9]{40}',g['commit']):raise ValueError('Bad inventory')
   source=root/g['id'];games[g['id']]=(source,g)
 return games
def main():
 p=argparse.ArgumentParser();p.add_argument('roots',nargs='+');p.add_argument('--base-port',type=int,default=8900);p.add_argument('--manifest',required=True);p.add_argument('--verify-only',action='store_true');a=p.parse_args()
 servers=[];releases=[];count=0
 try:
  for i,(id,(root,g)) in enumerate(sorted(load_games(a.roots).items())):
   server=http.server.ThreadingHTTPServer(('127.0.0.1',a.base_port+i),functools.partial(Handler,directory=str(root)));servers.append(server)
   threading.Thread(target=server.serve_forever,daemon=True).start()
   base=f'http://127.0.0.1:{server.server_port}/{g["commit"]}/'
   listed={f['path'] for f in g['files']}
   for f in g['files']:
    if pathlib.PurePosixPath(f['path']).is_absolute() or '..' in pathlib.PurePosixPath(f['path']).parts:raise ValueError('Unsafe manifest')
    url=base+urllib.parse.quote(f['path'])
    with urllib.request.urlopen(url,timeout=8) as r: data=r.read()
    if len(data)!=f['bytes'] or hashlib.sha256(data).hexdigest()!=f['sha256']:raise ValueError('HTTP hash mismatch '+id+'/'+f['path'])
    count+=1
   parser=EntryParser();parser.feed((root/g['commit']/'index.html').read_text())
   for ref in parser.refs:
    url=urllib.parse.urljoin(base+'index.html',ref)
    if not url.startswith(base):raise ValueError('Nonlocal or nonversioned entry resource '+id+': '+ref)
    route=urllib.parse.unquote(urllib.parse.urlsplit(url[len(base):]).path)
    if route not in listed:raise ValueError('Entry resource missing '+id+': '+route)
   releases.append({'id':id,'version':'git-'+g['commit'][:12],'entry':base+'index.html','kind':'standalone','active':True,'commit':g['commit']})
  pathlib.Path(a.manifest).write_text(json.dumps(releases,separators=(',',':'))+'\n')
  print(f'PASS {len(releases)} original static releases, {count} HTTP asset SHA-256 checks, entry references resolved',flush=True)
  if not a.verify_only:threading.Event().wait()
 finally:
  for server in servers:server.shutdown();server.server_close()
if __name__=='__main__':main()
