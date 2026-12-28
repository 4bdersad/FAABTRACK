"""Ouverture : lettres de taille constante, sans chevauchement ni saut, puis l’appli s’affiche. Serveur local sur 8090.
Prénoms fictifs commençant par FA et AB ; les vrais ne sont jamais écrits dans le code public."""
from playwright.sync_api import sync_playwright
ok=[]
def check(c,l): print(('PASS ' if c else 'FAIL ')+l); ok.append(bool(c))
BOX="""T => { const V = window.__v = window.__v || new Map(); for (const a of document.getAnimations()) { if (!V.has(a)) { V.set(a, 1); a.onfinish = null; a.pause(); } a.currentTime = T; }
  return [...document.querySelectorAll('.intro [data-l], .intro [data-w]')].map((e, n) => { const r = e.getBoundingClientRect(), o = +getComputedStyle(e).opacity; return [n, r.left, r.top, r.width, r.height, o]; }); }"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for w,names in ((393,['FANNY','ABEL']),(320,['FANNY','ABEL']),(393,None),(430,None)):
        ctx=b.new_context(viewport={'width':w,'height':852},device_scale_factor=2,is_mobile=True,has_touch=True,locale='fr-FR'); q=ctx.new_page(); e=[]; q.on('pageerror',lambda x:e.append(str(x)))
        q.add_init_script('window.FAAB_TEST = 1;'+(f'window.FAAB_NAMES = {names};' if names else ''))
        q.goto('http://127.0.0.1:8090/src/index.html'); tag=f"{w} px, {'prénoms' if names else 'slogan'}"
        prev=None; size=jump=over=out=0
        for t in range(0,4300,20):
            B=[x for x in q.evaluate(BOX,t)]; vis=[x for x in B if x[5]>.02]
            if prev:
                for x in B:
                    y=prev[x[0]]
                    if x[5]>.02 and y[5]>.02: size=max(size,abs(x[3]-y[3])+abs(x[4]-y[4])); jump=max(jump,((x[1]-y[1])**2+(x[2]-y[2])**2)**.5)
            for i,x in enumerate(vis):
                if x[1]<0 or x[1]+x[3]>w: out+=1
                for y in vis[i+1:]:
                    # hauteur utile d’une capitale : 73 % du corps
                    ix=min(x[1]+x[3],y[1]+y[3])-max(x[1],y[1]); iy=min(x[2]+x[4],y[2]+y[4])-max(x[2],y[2])-.27*x[4]
                    if ix>w*.018+1 and iy>1: over+=1
            prev=B
        check(size<.1,f'{tag} : taille des lettres constante ({size:.2f})'); check(jump<8,f'{tag} : aucun saut ({jump:.1f} px max par image)')
        check(not over,f'{tag} : aucun chevauchement ({over})'); check(not out,f'{tag} : rien hors écran'); check(not e,f'{tag} : aucune erreur {e}')
        ctx.close()
    ctx=b.new_context(viewport={'width':393,'height':852},is_mobile=True,has_touch=True); q=ctx.new_page(); q.add_init_script('window.FAAB_TEST = 1')
    q.goto('http://127.0.0.1:8090/src/index.html'); check(q.locator('.intro').count()==1,'ouverture jouée au lancement')
    q.wait_for_timeout(5200); check(q.locator('.intro').count()==0,'puis l’accueil s’affiche tout seul')
    q.reload(); q.wait_for_timeout(200); check(q.locator('.intro').count()==0,'une seule fois par ouverture')
    q.evaluate("sessionStorage.clear(); playIntro()"); q.wait_for_timeout(300); q.locator('.intro').click(); q.wait_for_timeout(700); check(q.locator('.intro').count()==0,'toucher l’écran passe l’ouverture')
    b.close()
print(sum(ok),'/',len(ok))
