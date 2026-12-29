"""Full Next.js UI + local fake identity + real Colyseus + original WebGL integration."""
import os,json,time,base64
from pathlib import Path
from playwright.sync_api import sync_playwright
def enc(v):return base64.urlsafe_b64encode(json.dumps(v,separators=(',',':')).encode()).decode().rstrip('=')
out=Path(os.environ.get('M5_QA_OUT','/tmp/m5-full-qa'));out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 pages=[];errors=[]
 for n in [1,2]:
  c=browser.new_context(viewport={'width':900,'height':620});p=c.new_page();pages.append(p)
  uid='00000000-0000-4000-8000-00000000000'+str(n);now=int(time.time())
  user={'id':uid,'aud':'authenticated','role':'authenticated','email':f'm5-test-{n}@example.invalid','app_metadata':{},'user_metadata':{},'created_at':'2026-01-01T00:00:00Z'}
  jwt=enc({'alg':'HS256','typ':'JWT'})+'.'+enc({'sub':uid,'aud':'authenticated','role':'authenticated','iat':now,'exp':now+3600})+'.local-test-signature'
  session={'access_token':jwt,'refresh_token':'local-only-'+str(n),'expires_at':now+3600,'expires_in':3600,'token_type':'bearer','user':user}
  p.add_init_script('if(location.origin==="http://localhost:3000")localStorage.setItem("sb-localhost-auth-token",'+json.dumps(json.dumps(session))+');')
  p.on('pageerror',lambda e,n=n:errors.append(f'{n}:{e}'))
  p.on('console',lambda m,n=n:print(n,m.type,m.text[:200],flush=True) if m.type=='error' else None)
  p.goto('http://localhost:3000/play/cursebound',timeout=90000)
  p.get_by_role('button',name='Multiplayer — original engine').click(timeout=90000)
 a,b=pages
 a.get_by_role('button',name='Private room').click();a.locator('p code').wait_for(timeout=20000);code=a.locator('p code').inner_text()
 b.get_by_role('textbox',name='Room code').fill(code);b.get_by_role('button',name='Join',exact=True).click()
 for p in pages:p.get_by_label('Fighter appearance').wait_for(timeout=20000)
 b.get_by_label('Fighter appearance').select_option('3');a.get_by_label('Map',exact=True).select_option('garden')
 a.get_by_text('Mawja · Waiting',exact=False).wait_for(timeout=15000)
 for p in pages:p.get_by_role('button',name='Ready',exact=True).click()
 a.get_by_role('button',name='Prepare match').click(timeout=20000)
 for p in pages:
  p.get_by_text('Engine connected',exact=True).wait_for(timeout=100000)
  p.get_by_text('Match running',exact=False).wait_for(timeout=100000)
  p.frame_locator('iframe[title="CURSEBOUND native multiplayer"]').locator('#chips .chip').first.wait_for()
  assert p.frame_locator('iframe[title="CURSEBOUND native multiplayer"]').locator('#chips .chip').count()==2
 for i,p in enumerate(pages):p.screenshot(path=str(out/f'platform-player-{i+1}.png'))
 assert not errors,errors
 (out/'result.json').write_text(json.dumps({'result':'PASS','path':'/play/cursebound','accounts':2,'realWebSocket':True,'originalEngine':True,'errors':errors},indent=2))
 print('PASS full Next.js UI room creation, join, ready, garden and native engine for both accounts',flush=True)
 browser.close()
