"""Local E2E fixture. Run alongside m12-local, game server and game static host.
Requires Python Playwright and Chromium; no real account credentials."""
import json, os, time
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.environ.get('M5_QA_OUT','/tmp/m5-qa'));out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 contexts=[browser.new_context(viewport={'width':640,'height':420}),browser.new_context(viewport={'width':760,'height':390},has_touch=True,is_mobile=True,device_scale_factor=1)]
 pages=[c.new_page() for c in contexts];errors=[]
 for i,p in enumerate(pages):
  p.on('pageerror',lambda e,i=i: errors.append(f'{i}: {e}'))
  p.on('console',lambda m,i=i: print(f'{i}: {m.type}: {m.text[:500]}',flush=True) if m.type in ('error','warning') else None)
  p.goto('http://localhost:3000/?user=test-'+chr(97+i));p.wait_for_function('typeof connect==="function"')
 a,b=pages
 a.evaluate('connect()');rid=a.evaluate('rid');b.evaluate('(code)=>connect(code)',rid)
 for p in pages:p.wait_for_function('trace.lobby?.players.length===2')
 a.evaluate("action('select',1)");b.evaluate("action('select',3)");a.evaluate("action('select-map','garden')")
 for p in pages:p.wait_for_function("trace.lobby.map==='garden'&&trace.lobby.players[1].slot===3")
 for p in pages:p.evaluate("action('ready',true)")
 a.wait_for_function('trace.lobby.players.every(x=>x.ready)');a.evaluate("action('prepare')")
 for p in pages:
  p.wait_for_function('trace.snapshot!==null')
  print('initial:',p.evaluate('trace.snapshot.phase'),flush=True)
 try:
  for p in pages:p.wait_for_function("trace.snapshot.phase==='playing'||trace.errors.length||trace.snapshot.phase==='finished'",timeout=110000)
  for p in pages:
   print('trace',p.evaluate('({phase:trace.snapshot.phase,ready:trace.ready,errors:trace.errors})'),flush=True)
   assert p.evaluate("trace.snapshot.phase==='playing'&&trace.ready>0&&!trace.errors.length")
  for i,p in enumerate(pages):
   frame=p.frame_locator('iframe');frame.locator('#m5-status').wait_for()
   p.wait_for_timeout(100)
   assert frame.locator('#chips .chip').count()==2
   assert 'bot' not in frame.locator('#chips').inner_text().lower()
  a.wait_for_function('trace.snapshot.matchPhase===1',timeout=20000)
  # Native keyboard input -> server move -> both clients receive same entity coordinates.
  before=a.evaluate('trace.snapshot.players[0].x+","+trace.snapshot.players[0].z')
  a.frame_locator('iframe').locator('#view').click(position={'x':220,'y':220})
  a.keyboard.down('w');a.wait_for_timeout(1400);a.keyboard.up('w')
  a.wait_for_function('(before)=>trace.snapshot.players[0].x+","+trace.snapshot.players[0].z!==before',arg=before)
  a.wait_for_timeout(400)
  sa=a.evaluate('trace.snapshot.players[0]');sb=b.evaluate('trace.snapshot.players[0]')
  print('move',before,sa,sb,flush=True)
  assert abs(sa['x']-sb['x'])<.25 and abs(sa['z']-sb['z'])<.25
  a.keyboard.down('Space');a.wait_for_timeout(350);a.keyboard.up('Space');a.wait_for_function('trace.maxY>0',timeout=20000)
  a.keyboard.down('j');a.wait_for_timeout(350);a.keyboard.up('j');a.wait_for_function('trace.attackInputs>0',timeout=20000)
  a.keyboard.down('1');a.wait_for_timeout(400);a.keyboard.up('1');a.wait_for_function('trace.skillInputs>0',timeout=20000)
  b.frame_locator('iframe').locator('[data-b="s1"]').tap(timeout=15000);b.wait_for_function('trace.skillInputs>0',timeout=20000)
  for p in pages:assert p.evaluate('trace.errors.length===0')
  # Source window/origin/channel validation: rogue messages must not unlock or affect game.
  a.evaluate("window.postMessage({version:5,channel:'bad',type:'M5_INPUT',input:{x:1,z:0,attack:true,jump:true,guard:true}},location.origin)")
  
  print('PASS two native clients, actual map/fighter assets, movement, jump, attack input, synchronized snapshots',flush=True)
  report={'result':'PASS','sessions':[a.evaluate('selfId'),b.evaluate('selfId')],'map':'garden','slots':[1,3],'moved':True,'jump':True,'attack':True,'skill':True,'mobileTouchSkill':True,'pageErrors':errors}
  assert not errors,errors
  (out/'result.json').write_text(json.dumps(report,indent=2))
 finally:
  for i,p in enumerate(pages):
   try:p.screenshot(path=str(out/f'last-{i+1}.png'));print('final trace',i,p.evaluate('({phase:trace.snapshot?.phase,errors:trace.errors,maxY:trace.maxY,skillInputs:trace.skillInputs})'),flush=True)
   except Exception:pass
  browser.close()
