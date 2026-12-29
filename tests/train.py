"""Séance gardée et reprise, grand pavé, reprise de la dernière séance, records, programme. Serveur local sur 8090, dossier du dépôt."""
import os, sys
from playwright.sync_api import sync_playwright
os.makedirs('/tmp/shots', exist_ok=True); ok=[]
def check(c,l): print(('PASS ' if c else 'FAIL ')+l); ok.append(bool(c))
U='http://127.0.0.1:8090/src/index.html'
SEED='''()=>{const S=(kg,reps)=>({...C.newSet(),kg,reps}),mk=(id,d,n)=>({...C.newDraft(0),id,day:C.iso(d),name:n,minutes:50,rpe:7});
db.items=[{...mk('a',-9,'Pecs'),blocks:[{i:0,note:'',sets:[S(60,8),S(62.5,8),S(65,6)]}]}];db.plans=[{...mk('p1',0,'Pecs'),rpe:'',minutes:'',blocks:[{i:0,note:'',sets:[S(50,8),S(50,8)]}]},{...mk('p2',0,'Dos'),rpe:'',minutes:'',blocks:[{i:1,note:'',sets:[S(40,10)]}]}];persist();refresh()}'''
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('STINT_CHROME','/usr/bin/google-chrome'),args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2,is_mobile=True,has_touch=True,locale='fr-FR'); ctx.add_init_script('window.FAAB_PAD=1'); errs=[]
    def page():
        q=ctx.new_page(); q.set_default_timeout(4000); q.on('pageerror',lambda x:errs.append(str(x))); q.goto(U); q.wait_for_timeout(700); return q
    def kill(q):   # le système ferme l'application sans prévenir
        q.close(run_before_unload=False); return page()
    q=page(); q.evaluate(SEED); q.evaluate("A_.liveStart(0)"); q.evaluate("addToDraft([0])"); q.wait_for_timeout(700)
    L=q.locator('.layer').last
    check(q.evaluate("draft.blocks[0].sets.map(s=>[s.kg,s.reps,s.todo]).join('|')")=='60,8,true|62.5,8,true|65,6,true','exercice ajouté : séries de la dernière séance, à valider')
    check('Record à battre' in L.inner_text() and '65 kg' in L.locator('.recline').inner_text(),'record à battre affiché')
    q.wait_for_timeout(3500); L.locator('[data-f="blocks.0.sets.0.kg"]').tap(); q.wait_for_timeout(500)
    sh=q.locator('.padsheet'); check(sh.count()==1 and q.evaluate("document.activeElement.tagName")!='INPUT','toucher un poids ouvre le pavé, sans clavier du téléphone')
    q.screenshot(path='/tmp/shots/t-pave.png')
    for c in ['7','0',',','5']: sh.locator(f'[data-x="{c}"][data-a=padKey]').tap()
    check(q.evaluate("draft.blocks[0].sets[0].kg")==70.5 and q.evaluate("draft.blocks[0].sets[0].todo")==True,'70,5 au pavé, série toujours à valider')
    sh.locator('[data-x="0.1"]').tap(); check(q.evaluate("draft.blocks[0].sets[0].kg")==73,'+2,5 kg')
    sh.locator('[data-x="1.-1"]').tap(); check(q.evaluate("draft.blocks[0].sets[0].reps")==7,'−1 répétition')
    sh.locator('[data-a=padPrev]').tap(); check(q.evaluate("[draft.blocks[0].sets[0].kg,draft.blocks[0].sets[0].reps].join()")=='60,8','« Dernière fois » reprend 60 × 8')
    for w,h in [(320,568),(375,667),(390,664),(393,852),(430,932),(844,390)]:
        q.set_viewport_size({'width':w,'height':h}); q.wait_for_timeout(300)
        r=q.evaluate("(()=>{const s=document.querySelector('.padsheet'),b=s.querySelector('.body'),f=s.querySelector('footer').getBoundingClientRect();return [s.scrollWidth<=innerWidth,b.scrollHeight<=b.clientHeight+1,f.bottom<=innerHeight+1,Math.min(...[...s.querySelectorAll('.body button')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect().height))]})()")
        check(r[0] and r[2] and (r[1] or h<500) and r[3]>=44,f'pavé à {w}×{h} : {r}'); q.screenshot(path=f'/tmp/shots/t-pave-{w}.png')
    q.set_viewport_size({'width':393,'height':852})
    sh.locator('[data-a=padOk]').tap(); q.wait_for_timeout(500)
    check(q.locator('.restfull').count()==1 and q.locator('.recflash').count()==0,'valider lance le repos, sans faux record')
    q.locator('.restfull [data-r=skip]').tap(); q.wait_for_timeout(300)
    q.evaluate("A_.pad('',document.querySelector('.layer:last-of-type [data-f=\"blocks.0.sets.1.kg\"]')||topL().el.querySelector('[data-f=\"blocks.0.sets.1.kg\"]'))"); q.wait_for_timeout(400)
    for c in ['6','7',',','5']: sh.locator(f'[data-x="{c}"][data-a=padKey]').tap()
    sh.locator('[data-a=padOk]').tap(); q.wait_for_timeout(700)
    check(q.locator('.recflash').count()==1 and '67,5 kg' in q.locator('.recflash').inner_text() and '+2,5 kg' in q.locator('.recflash').inner_text(),'record annoncé : 67,5 kg, +2,5 kg')
    q.screenshot(path='/tmp/shots/t-record.png'); left=q.evaluate("REST.end-Date.now()"); start=q.evaluate("draft._live.start")
    q=kill(q)
    c=q.locator('#root .resume'); check(c.count()==1 and '2 séries validées sur 3' in c.inner_text(),'réouverture : carte « Séance en cours »'); q.screenshot(path='/tmp/shots/t-reprise.png')
    q.evaluate("void A_.log('0')"); q.wait_for_timeout(400); check(q.locator('.sheet').count()==1 and not q.evaluate('!!draft'),'commencer autre chose : question d’abord'); q.locator('.sheet .btn',has_text='Annuler').tap(); q.wait_for_timeout(400)
    c.locator('[data-a=resumeDraft]').tap(); q.wait_for_timeout(700)
    check(q.evaluate("draft._live.start")==start and q.evaluate("draft.blocks[0].sets.map(s=>s.kg+':'+!!s.todo).join()")=='60:false,67.5:false,65:true','séance reprise : séries, charges et chrono')
    check(q.locator('.restfull').count()==1 and left-9000<q.evaluate("REST.end-Date.now()")<left,'repos repris au bon moment')
    check('Nouveau record' in q.locator('.layer .recline').inner_text(),'record rappelé sous l’exercice')
    q=kill(q); q.evaluate("(()=>{const k='faabtrack-4-encours',o=JSON.parse(localStorage[k]);o.at-=3*36e5;o.z.draft._live.start-=3*36e5;localStorage[k]=JSON.stringify(o)})()"); q.evaluate("A_.resumeDraft()"); q.wait_for_timeout(400)
    check(q.evaluate("Date.now()-draft._live.start")<120000,'trois heures fermée : pas comptées dans la durée')
    q.evaluate("draft.minutes=45;draft.rpe=7"); q.evaluate("void A_.saveDraft()"); q.wait_for_timeout(600); q.locator('.sheet .btn',has_text='Tout confirmer').tap(); q.wait_for_timeout(1200)
    check(q.locator('.sheet .records').count()==1 and '67,5 kg' in q.locator('.sheet .records').inner_text(),'record rappelé à la fin'); q.screenshot(path='/tmp/shots/t-fin.png')
    q.locator('.sheet [data-a=sheetX].btn').tap(); q.wait_for_timeout(1300); check(q.evaluate("localStorage['faabtrack-4-encours']")is None and q.evaluate('db.items.length')==2,'séance enregistrée : plus rien en attente')
    # abandon, course, routine
    q.evaluate("void A_.log('1')"); q.wait_for_timeout(300); q.locator('.layer [data-f="blocks.0.m"]').fill('7,5'); q.wait_for_timeout(200); q=kill(q); q.evaluate("A_.resumeDraft()"); q.wait_for_timeout(400)
    check(q.evaluate("draft.s+':'+draft.blocks[0].m")=='1:7500' and q.locator('.layer [data-f="blocks.0.m"]').input_value()=='7,5','course en cours reprise')
    L=q.locator('.layer').last; L.locator('[data-f=rpe]').tap(); q.wait_for_timeout(400); q.locator('.padsheet [data-x="8"]').tap(); q.locator('.padsheet [data-a=padDone]').tap(); q.wait_for_timeout(400); check(q.evaluate('draft.rpe')==8,'effort saisi au pavé')
    q=kill(q); q.locator('#root [data-a=dropDraft]').tap(); q.wait_for_timeout(400); q.locator('.sheet .danger').tap(); q.wait_for_timeout(500); check(q.locator('#root .resume').count()==0 and q.evaluate("localStorage['faabtrack-4-encours']") is None,'abandon : plus de carte')
    q.evaluate("void A_.log('0')"); q.evaluate("addToDraft([0])"); q.wait_for_timeout(500); q.evaluate("back()"); q.wait_for_timeout(500); q.locator('.sheet .danger').tap(); q.wait_for_timeout(1500); check(q.locator('#root .resume').count()==0 and q.evaluate("localStorage['faabtrack-4-encours']") is None,'quitter sans enregistrer : rien ne revient')
    # programme
    q.evaluate("db.items=db.items.slice(0,1);persist();refresh()"); q.evaluate("push('program')"); q.wait_for_timeout(600); q.locator('.layer [data-a=programFill]').tap(); q.wait_for_timeout(500)
    check(q.evaluate("[0,3].map(d=>db.profile.week[d][0].p).join()")=='p1,p2','routines réparties sur la semaine')
    d=q.evaluate("(C.parseDay(C.iso(0)).getDay()+6)%7"); q.evaluate("(d)=>{db.profile.week={[d]:[{id:'t',p:'p2'}],[(d+6)%7]:[{id:'v',s:1,k:2}],since:'2020-01-01'};persist();refresh()}",d); q.wait_for_timeout(300); q.screenshot(path='/tmp/shots/t-programme.png')
    q.locator(f'.layer [data-a=programAdd][data-x="{(d+1)%7}"]').tap(); q.wait_for_timeout(400); q.locator('.sheet .menu button',has_text='Natation').tap(); q.wait_for_timeout(500); q.locator('.sheet .menu button',has_text='Technique').tap(); q.wait_for_timeout(400)
    check(q.evaluate("d=>JSON.stringify(db.profile.week[(d+1)%7].map(e=>[e.s,e.k]))",d)=='[[2,1]]','ajout d’une natation technique')
    q.evaluate("back()"); q.wait_for_timeout(700); q.evaluate("A_.tab('home')"); q.wait_for_timeout(700); H=q.locator('#root .pane').first
    check('Dos' in q.locator('#root .program').inner_text() and 'Dos' in q.locator('#root .startrow').inner_text(),'Accueil : séance du jour et bouton Démarrer'); q.screenshot(path='/tmp/shots/t-accueil.png')
    q.locator('#root .program [data-a=programGo]').first.tap(); q.wait_for_timeout(600); check(q.evaluate("draft.from+':'+draft.name")=='p2:Dos','démarrer lance la bonne routine')
    q.evaluate("draft.blocks[0].sets.forEach(s=>delete s.todo);draft.minutes=30;draft.rpe=6;void A_.saveDraft()"); q.wait_for_timeout(1300); q.locator('.sheet [data-a=sheetX].btn').tap(); q.wait_for_timeout(500)
    check(q.evaluate("programNow().find(x=>x.e.id==='t').state")=='done','séance enregistrée : cochée toute seule')
    q.evaluate("A_.tab('workouts')"); q.wait_for_timeout(700); check(q.locator('#root [data-x=program]').count()>=1,'accès depuis Séances')
    q.evaluate("push('settings')"); q.wait_for_timeout(500); check(q.locator('.layer [data-in=padSwitch]').count()==1,'réglage du pavé'); q.locator('.layer [data-in=padSwitch]').evaluate('e=>e.click()'); q.evaluate("back()"); q.wait_for_timeout(600); q.evaluate("void A_.log('0')"); q.evaluate("addToDraft([0])"); q.wait_for_timeout(500); check(q.locator('.layer [data-a=pad]').count()==0,'pavé désactivé : clavier du téléphone')
    for w in (320,430):
        q.set_viewport_size({'width':w,'height':700}); check(q.evaluate("topL().el.scrollWidth<=innerWidth"),f'séance sans débordement à {w}')
    # saisie souple : toutes les séries depuis le pavé, copie, ajout, suppression, validation réversible
    q.evaluate("void A_.dropDraft") ; q.evaluate("draft=null;dirty=false;closeAll(refresh);localStorage.removeItem('faabtrack-4-pave');db.items=db.items.slice(0,1);persist()"); q.wait_for_timeout(700)
    q.set_viewport_size({'width':393,'height':852}); q.evaluate("A_.liveStart(0)"); q.evaluate("addToDraft([0])"); q.wait_for_timeout(4600)
    sets=lambda: q.evaluate("draft.blocks[0].sets.map(s=>s.kg+'x'+s.reps+(s.todo?'?':'')+(s.kind===1?'E':'')).join(' ')")
    n0=sets(); sh=q.locator('.padsheet'); pick=lambda x:(q.locator('.padsheet [data-a=padMore]').tap(),q.wait_for_timeout(400),q.locator('.sheet .menu button',has_text=x).tap(),q.wait_for_timeout(500))
    q.locator('.layer [data-f="blocks.0.sets.0.kg"]').tap(); q.wait_for_timeout(500); check(sh.locator('[data-a=padTab]').count()==3,'pavé : les 3 séries en haut'); q.screenshot(path='/tmp/shots/t-pave2.png')
    for c in '70': sh.locator(f'[data-a=padKey][data-x="{c}"]').tap()
    pick('Copier sur les 2 séries'); check(sets()=='70x8? 70x8? 70x8?','même charge copiée sur la suite, rien de validé : '+sets())
    q.locator('.toast button').tap(); q.wait_for_timeout(300); check(sets()=='70x8? 62.5x8? 65x6?','copie annulée')
    sh.locator('[data-a=padTab][data-x="2"]').tap(); sh.locator('[data-a=padKey][data-x="9"]').tap(); check(sets().endswith('9x6?') and sh.count()==1,'passer à la série 3 sans fermer le pavé')
    sh.locator('[data-a=padAdd]').tap(); q.wait_for_timeout(300); check(len(sets().split())==4 and sets().endswith('9x6?') and q.evaluate('PAD.k')==3,'série ajoutée depuis le pavé')
    pick('échauffement'); check(sets().endswith('?E'),'changée en échauffement, toujours à valider')
    pick('Supprimer'); check(len(sets().split())==3 and q.evaluate('PAD.k')==2 and sh.count()==1,'série supprimée, le pavé reste ouvert')
    q.locator('.toast button').tap(); q.wait_for_timeout(300); check(len(sets().split())==4,'suppression annulée'); sh.locator('[data-a=padDone],[data-a=sheetX]').first.tap(); q.wait_for_timeout(400)
    q.evaluate("A_.okSet('0.0')"); q.wait_for_timeout(300); q.evaluate("A_.okSet('0.0')"); check(sets().startswith('70x8 '),'double appui : reste validée'); q.locator('.restfull [data-r=skip]').tap(); q.wait_for_timeout(900)
    q.locator('.layer [data-a=okSet][data-x="0.0"]').tap(); q.wait_for_timeout(300); check(sets().startswith('70x8? ') and not q.locator('.restfull').count(),'✓ une deuxième fois : à corriger')
    q.evaluate("void A_.dupSet('0.0')"); q.wait_for_timeout(200); check(sets().startswith('70x8? 70x8? '),'dupliquer ne valide rien')
    q.evaluate("draft=null;dirty=false;closeAll(refresh)"); q.wait_for_timeout(700)
    # demande du programme
    ask=lambda: q.locator('.sheet [data-a=programEnter]').count()
    q.evaluate("A_.tab('home');delete db.profile.week;persist();refresh();window.FAAB_ASK=1;A_.liveStart(0)"); q.wait_for_timeout(2600); check(not ask(),'pas de question pendant une séance')
    q.evaluate("draft=null;dirty=false;closeAll(refresh)"); q.wait_for_timeout(5500); check(ask()==1,'Accueil : l’appli demande le programme'); q.screenshot(path='/tmp/shots/t-demande.png')
    q.locator('.sheet footer .btn',has_text='Plus tard').tap(); q.wait_for_timeout(2700); check(not ask(),'« Plus tard » : pas de relance immédiate')
    q.evaluate("localStorage['faabtrack-4-programme']='1:'+(Date.now()-4*864e5)"); q.wait_for_timeout(2600); check(ask()==1,'rappel après trois jours')
    q.locator('.sheet [data-a=programEnter]').tap(); q.wait_for_timeout(700); q.locator('.layer [data-a=programAdd][data-x="1"]').tap(); q.wait_for_timeout(400); q.locator('.sheet .menu button',has_text='Créer une routine').tap(); q.wait_for_timeout(700)
    q.evaluate("draft.name='Jambes';addToDraft([1])"); q.evaluate("draft.blocks[0].sets.forEach(s=>{s.kg=50;s.reps=8});void A_.saveDraft()"); q.wait_for_timeout(1500)
    check(q.evaluate("(w=>w&&w[1]&&findPlan(w[1][0].p).name)(db.profile.week)")=='Jambes','routine créée depuis mardi, placée le mardi')
    q.evaluate("closeAll(refresh);localStorage['faabtrack-4-programme']='1:0'"); q.wait_for_timeout(2700); check(not ask(),'programme rempli : plus de question')
    q.evaluate("delete db.profile.week;localStorage['faabtrack-4-programme']='2:0'"); q.wait_for_timeout(2600); check(not ask(),'deux demandes au plus')
    check(not errs,'aucune erreur : '+'; '.join(errs[:3])); b.close()
print(sum(ok),'/',len(ok)); sys.exit(not all(ok))
