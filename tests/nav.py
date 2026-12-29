import asyncio, os, sys, tempfile
from playwright.async_api import async_playwright
"""Gestes de navigation (app-nav.js) en tactile simulé. Serveur lancé : python3 tests/nav.py"""
OUT = tempfile.mkdtemp() + '/'
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
  c=await b.new_context(viewport={'width':393,'height':760},device_scale_factor=2,has_touch=True,is_mobile=True,locale='fr-FR')
  pg=await c.new_page();pg.set_default_timeout(2500);errs=[]
  pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
  U=os.environ.get('STINT_URL','http://127.0.0.1:8090/src/index.html')
  await pg.goto(U);w=pg.wait_for_timeout;ev=pg.evaluate
  await ev("""()=>{localStorage.clear();const z=C.empty();const mk=(d,n,ex)=>{const a=C.newDraft(0);a.id=C.uid();a.day=C.iso(d);a.name=n;a.minutes=62;a.blocks=ex.map(([i,kg,r,s])=>({i:cat.findIndex(x=>x[0]===i)<0?0:cat.findIndex(x=>x[0]===i),note:'',sets:Array.from({length:s},()=>({...C.newSet(),kg,reps:r}))}));return a};
   const nm=cat.slice(0,6).map(x=>x[0]);for(let k=0;k<9;k++)z.items.push(mk(-k*2,['Push','Jambes','Pull'][k%3],[[nm[k%6],80,6,4],[nm[(k+1)%6],50,10,3],[nm[(k+2)%6],20,12,3]]));z.plans.push(mk(0,'Haut du corps',[[nm[0],80,6,4]]));localStorage.setItem(C.KEY,JSON.stringify(z))}""")
  await pg.reload();await w(900)
  await ev("document.querySelector('.intro')?.click()");await w(500)
  cdp=await c.new_cdp_session(pg)
  async def T(t,pts):await cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y} for x,y in pts]})
  async def swipe(x0,y0,x1,y1,n=12,shot=None):
   await T('touchStart',[(x0,y0)])
   for i in range(1,n+1):
    await T('touchMove',[(x0+(x1-x0)*i/n,y0+(y1-y0)*i/n)]);await w(14)
   if shot:await S(shot)
   await T('touchEnd',[])
  async def S(n):await pg.screenshot(path=OUT+n+'.png')
  res=[];ok=lambda n,v:(res.append(bool(v)),print('OK  ' if v else 'FAIL',n))
  tab=lambda:ev("S.tab");R=lambda s:ev(f"(r=>[r.width,r.height].map(Math.round))(document.querySelector('{s}').getBoundingClientRect())")
  ctr=lambda s:ev(f"(r=>[r.x+r.width/2,r.y+r.height/2])(document.querySelector('{s}').getBoundingClientRect())")
  tap=pg.touchscreen.tap
  await ev("A_.tab('workouts')");await w(900);await S('a1');full=await R('.dock')
  await swipe(200,640,200,300);await w(900);await S('a2');ok('1 compacte',(await R('.dock'))[0]<full[0])
  ok('9 titre réduit',await ev("document.querySelector('.pane h1').getBoundingClientRect().height<22"))
  await ev("document.querySelector('.pane').scrollTo(0,0)");await w(700);ok('1 s’agrandit',await R('.dock')==full)
  await swipe(60,560,280,560);await w(700)
  await ev("A_.tab('home')");await w(700);await S('a3')
  await swipe(330,650,130,655,shot='a4');await w(900);ok('4 onglet suivant',await tab()=='perf');ok('un seul volet',await ev("document.querySelectorAll('.pane').length")==1);await S('a5')
  await swipe(100,250,320,255);await w(900);ok('4 onglet précédent',await tab()=='home')
  await swipe(60,650,300,650,shot='a6');await w(800);await S('a7');ok('7 tiroir',await ev("document.querySelector('.drawer').inert")==False)
  await swipe(300,400,80,400);await w(800);ok('7 tiroir refermé',await ev("document.querySelector('.drawer').inert && document.querySelector('#root').style.transform===''"))
  x,y=await ctr('.dock [data-x=profile]');await tap(x,y);await w(150);await S('a8');await w(900);ok('5 onglet touché',await tab()=='profile');await S('a9')
  await tap(x,y);await w(900);await S('b1');ok('3 menu',(await R('.dock'))[1]>300)
  await swipe(200,600,200,740);await w(800);ok('3 menu glissé fermé',abs((await R(".dock"))[1]-full[1])<3)
  await swipe(x,y,x,y-280);await w(800);ok('3 menu tiré',(await R('.dock'))[1]>300)
  await tap(200,60);await w(700);ok('3 fermé par le fond',abs((await R(".dock"))[1]-full[1])<3)
  f=await ctr('.finder');await tap(*f);await w(800);await S('b2');ok('6 champ actif',await ev("document.activeElement.type")=='search')
  await pg.keyboard.type('squat');await w(300);await S('b3');await pg.keyboard.press('Enter');await w(800);await S('b4');ok('6 fiche ouverte',await ev("topL()?.type")=='exercise')
  await swipe(150,600,350,605,shot='b5');await w(900);ok('10 retour',await ev("layers.length===0 && document.querySelectorAll('.layer').length===0 && history.state.d===0"))
  x,y=await ctr('.dock [data-x=workouts]');await T('touchStart',[(x,y)]);await w(800);await S('b6')
  h=await ctr('.nav-hold button:nth-child(2)')
  for i in range(1,9):await T('touchMove',[(x+(h[0]-x)*i/8,y+(h[1]-y)*i/8)]);await w(16)
  await w(150);await S('b7');await T('touchEnd',[]);await w(900);ok('8 raccourci',await ev("topL()?.type")=='editor');await S('b8')
  await swipe(100,660,350,660);await w(900);ok('retour éditeur vide',await ev("layers.length")==0)
  # séance en direct
  await ev("A_.tab('workouts')");await w(700);await S('b9')
  await pg.locator('#root [data-a=useRoutine]').click();await w(700);await S('c1');ok('séance en direct',await ev("!!draft._live"))
  await ev("document.querySelector('.layer table.sets tr[id^=row-]').scrollIntoView({block:'center'})");await w(200)
  r=await ev("(r=>[r.x+r.width-20,r.y+r.height/2])(document.querySelector('.layer table.sets tr[id^=row-]').getBoundingClientRect())");n=await ev("draft.blocks[0].sets.length")
  await swipe(20,r[1],250,r[1]);await w(600);ok('glisser une série à droite ne quitte pas',await ev("layers.length")==1)
  await swipe(30,r[1],30-0,r[1]) 
  await ev("dirty=true");await swipe(120,30,350,30);await w(900);ok('saisie protégée : question posée',await ev("sheets.length===1 && layers.length===1"));await S('c2')
  await pg.locator('.sheet [data-a=answer][data-x="0"]').click();await w(600);ok('saisie conservée',await ev("layers.length===1 && !!draft && topL().el.style.transform===''"))
  await pg.go_back();await w(500);await pg.locator('.sheet [data-a=answer][data-x="1"]').click();await w(900);ok('abandon',await ev("layers.length")==0)
  # pied fixe pendant le retour
  await ev("push('picker',{mode:'add'})");await w(700);await ev("topL().el.scrollTop=900");await w(200);await S('c3');await swipe(120,400,260,400,shot='c4');await w(900)
  await ev("closeAll()");await w(700)
  # séquence rapide : aucun volet perdu
  for k in ['home','profile','coach','workouts','home']:
   x,y=await ctr(f'.dock [data-x={k}]');await tap(x,y);await w(70)
  await w(1200);ok('taps rapides',await tab()=='home' and await ev("document.querySelectorAll('.pane').length")==1)
  await swipe(330,500,230,500,n=4);await w(60);await swipe(330,500,230,500,n=4);await w(1000);ok('deux balayages rapides',await tab()=='coach')
  # onglets en 320
  await pg.set_viewport_size({'width':320,'height':640});await w(700);await ev("A_.tab('workouts')");await w(700);await S('c5')
  ok('aucune erreur '+str(errs),not errs);await b.close();print(sum(res),'/',len(res));sys.exit(0 if all(res) else 1)
asyncio.run(main())
