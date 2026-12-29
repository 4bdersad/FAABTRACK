"""Fil à deux, routines du binôme et journées (app-feed.js, app-days.js), faux Supabase et données fictives.
Serveur lancé : python3 tests/feed.py. SHOTS=dossier pour des captures, PHOTO=fichier .jpg pour la photo d'essai."""
import os, json, base64
from playwright.sync_api import sync_playwright
from fakesupabase import *
ok = []
def check(cond, label):
    print(('PASS ' if cond else 'FAIL ') + label); ok.append(bool(cond))
SH = os.environ.get('SHOTS')
SEED = """(async()=>{const mk=(id,k,s,n,min,f)=>{const a=C.newDraft(s);a.id=id;a.day=C.iso(k);a.name=n;a.minutes=min;a.rpe=7;f(a);return a};
 const ex=q=>BASE.findIndex(x=>x[0]===q),mu=l=>a=>{a.blocks=l.map(([i,kg,r,n])=>({i,note:'',sets:Array.from({length:n},()=>({...C.newSet(),kg,reps:r}))}))};
 const run=(km,sec)=>a=>{a.blocks=[{...a.blocks[0],n:1,m:km*1000,sec,rest:0}]};
 const pec=ex('Barbell Bench Press - Medium Grip'),sq=ex('Barbell Squat');if(pec<0||sq<0)throw Error('exercice');"""
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox'], executable_path=os.environ.get('STINT_CHROME', '/usr/bin/google-chrome'))
    errs = []
    def device(width=393):
        ctx = b.new_context(viewport={'width': width, 'height': 852}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='fr-FR'); wire(ctx)
        q = ctx.new_page(); q.set_default_timeout(5000); q.on('pageerror', lambda e: errs.append(str(e)))
        q.goto(URL); q.evaluate('localStorage.clear()'); q.reload(); q.wait_for_timeout(400); return q
    def layer(q): return q.locator('.layer').last
    def home(q): q.evaluate("closeAll()"); q.wait_for_timeout(350); q.evaluate("A_.tab('home')"); q.wait_for_timeout(500)
    def shot(q, n):
        if SH: q.wait_for_timeout(500); q.screenshot(path=f'{SH}/{n}.png')
    def pick(q, loc, ph):
        with q.expect_file_chooser() as fc: loc.click()
        fc.value.set_files(ph); q.wait_for_timeout(900)
    fits = lambda q: q.evaluate("(()=>{const r=topL()?topL().el:document.querySelector('.pane');return [...r.querySelectorAll('main *')].filter(e=>!e.closest('.reel,svg,.poster')&&e.getBoundingClientRect().right>innerWidth+1).map(e=>e.className||e.tagName).slice(0,4)})()")
    def account(q, mail, other):
        q.evaluate("A_.cloud()"); q.wait_for_timeout(250); q.evaluate("A_.cloudMode('up')"); q.wait_for_timeout(150); L = layer(q)
        L.locator('#sbEmail').fill(mail); L.locator('#sbPass').fill('motdepasse-fictif'); L.locator('#sbOk').check(); L.locator('[data-a=cloudUp]').click(); q.wait_for_timeout(1200)
        layer(q).locator('#sbPartner').fill(other); layer(q).locator('[data-a=cloudPair]').click(); q.wait_for_timeout(700)
    A, B = device(), device()
    jpg = open(os.environ['PHOTO'], 'rb').read() if os.environ.get('PHOTO') else base64.b64decode(A.evaluate("(()=>{const c=document.createElement('canvas');c.width=400;c.height=500;const g=c.getContext('2d');g.fillStyle='#456';g.fillRect(0,0,400,500);return c.toDataURL('image/jpeg')})()").split(',')[1])
    photo = {'name': 'x.jpg', 'mimeType': 'image/jpeg', 'buffer': jpg}
    # Alex : un exercice ajouté à la main, deux routines, des nuits. Sam : une routine et une course.
    A.evaluate(SEED + """db.profile.name='Alex';db.extra.push(['Tirage maison',['lats'],['biceps'],'cable',[],'x-1']);
      db.items.push(mk('a1',-3,0,'Dos',50,mu([[BASE.length,40,10,3]])),mk('a2',-1,1,'Footing du soir',33,run(6,1980)));
      db.plans.push(mk('r1',0,0,'Pecs et dos',"",mu([[pec,60,8,4],[BASE.length,40,10,3]])),mk('r2',0,1,'Fractionné',"",run(5,1500)));db.plans.forEach(x=>{x.rpe='';x.note='note privée'});
      db.profile.share={sleep:true};for(let k=0;k<10;k++)db.days[C.iso(-k)]={7:400+k*10};db.days[C.iso(-1)][9]=4;if(!C.valid(db,BASE.length))throw Error('jeu');persist();refresh()})()""")
    B.evaluate(SEED + """db.profile.name='Sam';db.extra.push(['Autre exercice',['chest'],[],'cable',[],'y-1']);db.items.push(mk('b1',-2,0,'Jambes',61,mu([[sq,90,6,5]])));db.days[C.iso(-1)]={7:450};persist();refresh()})()""")
    account(A, 'alex@test.fr', 'sam@test.fr'); account(B, 'sam@test.fr', 'alex@test.fr'); A.evaluate('cloudSync()'); A.wait_for_timeout(900)

    # Fil
    home(B); x = B.locator('#root').inner_text()
    check(B.locator('#root .post').count() == 3 and x.index('Footing du soir') < x.index('Jambes') < x.index('Dos'), 'fil : séances des deux personnes, la plus récente en haut')
    check('Hier' in x and B.locator('#root .post .poster').count() == 3 and B.evaluate("[...document.querySelectorAll('#root .post')].every(e => e.offsetHeight < 200)"), 'sans photo : carte basse'); check(fits(B) == [], 'rien ne dépasse ' + str(fits(B))); shot(B, 'fil-sans-photo'); SH and B.locator('#root .post').nth(1).scroll_into_view_if_needed(); SH and B.evaluate("document.querySelector('.pane').scrollTop+=420"); shot(B, 'fil-muscles'); SH and B.evaluate("document.querySelector('.pane').scrollTop=0")
    # Séance du jour d'Alex, puis photo proposée
    home(A); A.evaluate("startDraft(0,false,null,true)"); A.wait_for_timeout(300)
    A.evaluate(SEED + "Object.assign(draft,mk(draft.id,0,0,'Push du matin',58,mu([[pec,62.5,8,4]])));dirty=true;repaint()})()"); layer(A).locator('[data-a=saveDraft]').first.click(); A.wait_for_timeout(900)
    check(A.locator('.sheet .post').count() == 1 and 'Visible par Sam' in A.locator('.sheet').inner_text(), 'séance terminée : aperçu de la publication et photo proposée')
    pick(A, A.locator('.sheet [data-a=sesPic]'), photo)
    check((A.locator('.sheet .shot img').get_attribute('src') or '').startswith('data:image') and 'Terminé' in A.locator('.sheet').inner_text(), 'photo visible dans l’aperçu'); shot(A, 'apres-seance')
    A.locator('.sheet footer [data-a=sheetX]').click(); A.wait_for_timeout(2600)
    B.evaluate('cloudSync()'); B.wait_for_timeout(1300); first = B.locator('#root .post').first
    check('Push du matin' in first.inner_text() and 'Aujourd’hui' in first.inner_text() and (first.locator('.shot img').get_attribute('src') or '').startswith('data:image'), 'chez Sam : la séance du jour avec sa photo, en premier'); shot(B, 'fil-photo')
    check(first.locator('[data-a=sesPic]').count() == 0 and B.locator('#root .post [data-a=sesPic]').count() == 1 and first.evaluate('e => e.offsetHeight') <= 370, 'photo ajoutable sur ses propres séances seulement')
    first.locator('[data-a=like]').click(); B.wait_for_timeout(2300); check(B.locator('#root .post').first.locator('.like.on').count() == 1, 'bravo envoyé')
    A.evaluate('cloudSync()'); A.wait_for_timeout(900); home(A); check(A.locator('#root .post').first.locator('[aria-label="Bravo de Sam"]').count() == 1, 'Alex voit le bravo de Sam')
    B.locator('#root .post').first.locator('[data-a=like]').click(); B.wait_for_timeout(2300); A.evaluate('cloudSync()'); A.wait_for_timeout(900); check(A.locator('#root [aria-label="Bravo de Sam"]').count() == 0, 'bravo retiré')
    B.locator('#root .post').first.locator('.reel button').click(); B.wait_for_timeout(700); check('Push du matin' in layer(B).inner_text() and layer(B).locator('[data-a=sessionMenu]').count() == 0, 'publication : ouvre la séance en lecture seule'); home(B)
    A.evaluate("(()=>{const a=findItem(db.items[db.items.length-1].id);a.pics=[...a.pics,...a.pics.map(x=>x)];a.note='<b>Bonne</b> séance';refresh()})()"); A.wait_for_timeout(400)
    check('<b>Bonne</b>' in A.locator('#root .post').first.inner_text() and A.locator('#root .reel.many button').count() == 2, 'plusieurs photos et note affichées sans interpréter le texte')
    A.evaluate("(()=>{const a=db.items[db.items.length-1];a.pics.pop();a.note=''})()")

    # Photo postée à part : ce qui arrivait au retour de l'appareil photo (synchronisation, mise à jour, clavier)
    home(A)
    with A.expect_file_chooser() as fc: A.locator('#root [data-a=postPic]').click()
    A.evaluate("document.querySelector('.pane').innerHTML='';document.querySelector('.pane').html='';refresh()"); check(A.evaluate('!quiet()'), 'pas de rechargement automatique pendant le choix d’une photo')
    fc.value.set_files(photo); A.wait_for_timeout(900); check(A.locator('.sheet .shot img').count() == 1, 'page redessinée pendant le choix : la photo arrive quand même')
    check(A.evaluate("document.activeElement.id") != 'postText', 'le clavier ne s’ouvre pas tout seul')
    A.locator('#postText').fill('Après <i>l’effort</i>'); A.evaluate("DUO.view={...DUO.view,name:'Samy'};refresh()"); check(A.locator('#postText').input_value() == 'Après <i>l’effort</i>' and 'Samy' in A.locator('.sheet').inner_text() and A.locator('.sheet .shot img').count() == 1 and A.locator('.sheet .txt').inner_text() == 'Après <i>l’effort</i>', 'synchronisation pendant la saisie : légende et photo gardées')
    A.evaluate("document.documentElement.style.setProperty('--kb','336px');document.documentElement.style.setProperty('--vvh','424px')"); A.wait_for_timeout(200)
    check(A.evaluate("(()=>{const s=document.querySelector('.sheet').getBoundingClientRect(),i=document.querySelector('#postText').getBoundingClientRect(),f=document.querySelector('.sheet footer').getBoundingClientRect();return s.top>=0&&s.bottom<=innerHeight-336+1&&i.bottom<=f.top})()"), 'clavier ouvert : photo, légende et bouton restent visibles'); shot(A, 'clavier'); A.evaluate('fitSheets()')
    A.locator('.sheet [data-a=postSend]').click(); A.wait_for_timeout(2600); check(A.locator('#root .post').first.locator('.txt').inner_text() == 'Après <i>l’effort</i>' and A.evaluate('db.profile.posts.length') == 1, 'photo postée une fois, en premier dans le fil'); shot(A, 'postee')
    with A.expect_file_chooser() as fc: A.evaluate('A_.postPic()')
    fc.value.set_files({'name': 'x.jpg', 'mimeType': 'image/jpeg', 'buffer': b'pas une image'}); A.wait_for_timeout(600); check(A.locator('.sheet').count() == 0 and 'ne s’ouvre pas' in A.locator('.toast').inner_text(), 'fichier illisible : message clair')
    A.evaluate("A_.moment(db.profile.posts[0].pic)"); A.wait_for_timeout(500); layer(A).locator('[data-a=postDel]').click(); A.wait_for_timeout(300); A.locator('.sheet [data-a=answer][data-x="1"]').click(); A.wait_for_timeout(700)

    # Photo de profil : grande photo de téléphone, synchronisation et mise à jour pendant le choix, visible chez l'autre
    big = {'name': 'x.jpg', 'mimeType': 'image/jpeg', 'buffer': base64.b64decode(B.evaluate("(()=>{const c=document.createElement('canvas');c.width=4000;c.height=3000;const g=c.getContext('2d');g.fillStyle='#a54';g.fillRect(0,0,4000,3000);return c.toDataURL('image/jpeg')})()").split(',')[1])}
    def portrait(q, f):
        q.evaluate("A_.tab('profile')"); q.wait_for_timeout(500); q.locator('#root [data-a=avatar]').click(); q.wait_for_timeout(300)
        with q.expect_file_chooser() as fc: q.locator('.sheet [data-a=menuPick]').first.click()
        q.wait_for_timeout(300); check(fc.value.element.evaluate('e => e.isConnected') and q.evaluate('!quiet()'), 'portrait : champ dans la page, pas de rechargement pendant le choix')
        q.evaluate('refresh()'); fc.value.set_files(f); q.wait_for_timeout(1200)
    home(B); portrait(B, big); check((B.locator('#root [data-a=avatar] img').get_attribute('src') or '').startswith('data:image/jpeg') and 'enregistrée' in B.locator('.toast').inner_text() and B.evaluate('db.profile.avatar.length') < 200000, 'portrait affiché, confirmé et réduit')
    B.wait_for_timeout(2300); A.evaluate('cloudSync()'); A.wait_for_timeout(1000); home(A); check(A.locator('#root .pair .hers .avatar img').count() == 1, 'portrait de Sam visible chez Alex')
    B.reload(); B.wait_for_timeout(900); check(B.evaluate("!!db.profile.avatar"), 'portrait gardé après réouverture')
    portrait(B, {'name': 'x.jpg', 'mimeType': 'image/jpeg', 'buffer': b'pas une image'}); check('ne s’ouvre pas' in B.locator('.toast').inner_text() and B.evaluate("!!db.profile.avatar"), 'portrait illisible : message, ancien gardé')
    B.evaluate("window.put0=Storage.prototype.setItem;window.was=db.profile.avatar;Storage.prototype.setItem=()=>{throw Error('plein')};setAvatar('data:image/jpeg;base64,AAAA')"); check(B.evaluate("db.profile.avatar===was") and 'plein' in B.locator('.toast').inner_text(), 'stockage plein : message, ancien portrait gardé'); B.evaluate("Storage.prototype.setItem=put0;persist()"); home(B); home(A)

    # Routines
    B.evaluate("A_.tab('workouts')"); B.wait_for_timeout(700); check('Routines de Alex' in B.locator('#root').inner_text(), 'onglet Séances : accès aux routines d’Alex')
    B.locator('#root [data-a=duoRoutines]').click(); B.wait_for_timeout(600); x = layer(B).inner_text(); check('Pecs et dos' in x and 'Fractionné' in x and 'Tirage maison' in x, 'routines d’Alex, exercice ajouté compris'); check(fits(B) == [], 'routines : rien ne dépasse'); shot(B, 'routines')
    layer(B).locator('[data-a=duoRoutine]').first.click(); B.wait_for_timeout(600); check('8 × 60 kg' in layer(B).inner_text().replace('\u202f', ' ').replace('\xa0', ' ') and layer(B).locator('[data-a=exInfo]').count() == 2, 'détail d’une routine ; pas de fiche pour l’exercice inconnu ici'); shot(B, 'routine')
    layer(B).locator('[data-a=copyRoutine]').click(); B.wait_for_timeout(500)
    check(B.evaluate("db.plans.length===1 && db.plans[0].id!=='r1' && cat[db.plans[0].blocks[1].i][0]==='Tirage maison' && db.extra.length===2 && C.valid(db,BASE.length)"), 'copie : routine à Sam, exercice ajouté retrouvé au bon endroit')
    B.evaluate("A_.copyRoutine('r1')"); check(B.evaluate("db.extra.length") == 2, 'deuxième copie : pas d’exercice en double'); check(A.evaluate("db.plans.length") == 2, 'les routines d’Alex ne changent pas')
    A.evaluate("db.profile.share={...sharePrefs(),notes:false};persist()"); A.wait_for_timeout(2300); check('note privée' not in json.dumps(shared[users['alex@test.fr'][0]]['view'], ensure_ascii=False), 'notes coupées : retirées des routines aussi')
    A.evaluate("db.profile.share={...sharePrefs(),routines:false};persist()"); A.wait_for_timeout(2300); B.evaluate('cloudSync()'); B.wait_for_timeout(900); home(B); B.evaluate("A_.duoRoutines()"); B.wait_for_timeout(400); check('ne partage pas ses routines' in layer(B).inner_text() and B.evaluate('partnerData().items.length') == 3, 'partage des routines coupé, le reste continue')
    check(B.evaluate("(()=>{const v={...DUO.view,plans:[{id:1}]};const z=C.partnerDb(v,BASE.length);return z.items.length===3&&z.plans.length===0})()"), 'routine illisible : ignorée, le reste s’affiche')

    # Journées
    home(A); A.locator('#root [data-a=open][data-x=days]').first.click(); A.wait_for_timeout(600); L = layer(A)
    check(L.locator('svg.chart').count() == 2 and L.locator('.wk').count() == 14 and L.locator('.card-row').count() == 7, '7 jours : deux graphiques et la liste'); check(fits(A) == [], 'jours : rien ne dépasse'); shot(A, 'jours')
    L.locator('.wk').nth(5).click(); A.wait_for_timeout(600); x = layer(A).inner_text(); check('6 h 50' in x and 'Footing du soir' in x and '4/5' in x, 'barre touchée : nuit, séance et énergie d’hier'); check(fits(A) == [], 'journée : rien ne dépasse'); shot(A, 'journee')
    layer(A).locator('[data-a=dayMove][data-x="-1"]').click(); A.wait_for_timeout(300); check('Pas de séance ce jour-là' in layer(A).inner_text() and '7 h 00' in layer(A).inner_text(), 'jour précédent')
    layer(A).locator('[data-a=dayWho][data-x="1"]').click(); A.wait_for_timeout(300); check('Jambes' in layer(A).inner_text() and 'ne partage pas son sommeil' in layer(A).inner_text() and layer(A).locator('[data-a=dayNight]').count() == 0, 'même jour chez Sam, en lecture seule')
    A.locator('.layer').last.locator('[data-a=back]').click(); A.wait_for_timeout(700); L = layer(A); L.locator('[data-a=daysMove][data-x="-1"]').click(); A.wait_for_timeout(300); check('7 h 50' in layer(A).inner_text() and layer(A).locator('[data-a=daysMove][data-x="-1"]').is_disabled(), 'période précédente, arrêt au début du journal')
    L.locator('[data-a=daysN][data-x="30"]').click(); A.wait_for_timeout(300); check(layer(A).locator('.wk').count() == 60, '30 jours')
    home(B); B.evaluate('A_.duo()'); B.wait_for_timeout(600); layer(B).locator('.wk[data-a=duoDay]').nth(12).click(); B.wait_for_timeout(600); check('6 h 50' in layer(B).inner_text() and 'Footing du soir' in layer(B).inner_text(), 'Sam ouvre une journée d’Alex depuis son graphique')
    home(A); A.locator('#root .bars7 button').first.click(); A.wait_for_timeout(500); check('Sommeil' in layer(A).inner_text(), 'barres de la semaine : chaque jour s’ouvre')
    home(A); A.evaluate("push('calendar')"); A.wait_for_timeout(400); layer(A).locator('.today').click(); A.wait_for_timeout(500); check('Push du matin' in layer(A).inner_text(), 'calendrier : ouvre la journée')

    # Petit écran, anglais
    D = device(320); D.evaluate(SEED + "db.profile.name='Lou';db.items.push(mk('d1',0,0,'Une séance au nom vraiment très long pour voir',61,mu([[sq,190,6,15]])),mk('d2',0,2,'Bassin',45,a=>{a.blocks=[{...a.blocks[0],n:20,m:100,sec:110}]}));db.days[C.iso(0)]={7:432};persist();refresh()})()")
    D.wait_for_timeout(500); check(fits(D) == [], '320 px : fil ' + str(fits(D))); shot(D, 'fil-320'); D.evaluate("A_.day(C.iso(0))"); D.wait_for_timeout(500); check(fits(D) == [], '320 px : journée'); shot(D, 'journee-320')
    D.evaluate("A_.lang('en');refresh()"); D.wait_for_timeout(300); check('Sleep' in layer(D).inner_text() and 'Séance' not in layer(D).inner_text().replace('Une séance', ''), 'anglais')
    check(not errs, 'aucune erreur JavaScript ' + json.dumps(errs)[:400]); b.close()
print(f'{sum(ok)}/{len(ok)}'); raise SystemExit(0 if all(ok) else 1)
