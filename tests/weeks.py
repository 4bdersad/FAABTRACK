"""Historique par semaine (app-weeks.js), données fictives. Serveur lancé : python3 tests/weeks.py [dossier de captures]"""
import os, sys, tempfile
from playwright.sync_api import sync_playwright
URL = os.environ.get('STINT_URL', 'http://127.0.0.1:8090/src/index.html')
OUT = (sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp()) + '/'
ok = []
def check(c, l):
    print(('PASS ' if c else 'FAIL ') + l); ok.append(bool(c))
SEED = """()=>{localStorage.clear();const z=C.empty(),now=C.weekStart(C.iso(0));
 const mk=(id,d,s,n,min,f)=>{const a=C.newDraft(s);a.id=id;a.day=d;a.name=n;a.minutes=min;f(a);return a};
 const mu=(kg,r,s)=>a=>{a.blocks=[{i:0,note:'',sets:Array.from({length:s},()=>({...C.newSet(),kg,reps:r}))}]};
 const run=(km,sec)=>a=>{Object.assign(a.blocks[0],{n:1,m:km*1000,sec,rest:0})};
 const W=k=>C.addDays(now,-7*k);
 z.items=[mk('old',C.addDays(W(6),6),0,'Dimanche ancien',40,mu(50,10,3)),mk('p2',C.addDays(W(2),1),0,'Jambes',50,mu(100,5,5)),
  mk('l1',W(1),0,'Push',60,mu(80,8,4)),mk('l2',C.addDays(W(1),2),1,'Footing',33,run(6,1980)),mk('l3',C.addDays(W(1),6),0,'Pull',45,mu(60,10,3)),mk('c1',C.iso(0),0,'Haut du corps',62,mu(70,8,4))];
 z.days[C.addDays(W(1),1)]={7:420};z.days[C.addDays(W(1),2)]={7:480};
 if(!C.valid(z,BASE.length))throw Error('jeu de test invalide');localStorage.setItem(C.KEY,JSON.stringify(z))}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('STINT_CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    for width in (393, 320):
        c = b.new_context(viewport={'width': width, 'height': 852}, device_scale_factor=2, has_touch=True, is_mobile=True, locale='fr-FR'); pg = c.new_page(); pg.set_default_timeout(4000); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(URL); pg.evaluate(SEED); pg.reload(); pg.wait_for_timeout(700); pg.evaluate("document.querySelector('.intro')?.click()"); pg.wait_for_timeout(500)
        top = lambda: pg.evaluate("topL().el.innerText")
        fits = lambda: pg.evaluate("topL().el.scrollWidth<=innerWidth && [...topL().el.querySelectorAll('main *')].every(e=>e.getBoundingClientRect().right<=innerWidth+1)")
        shot = lambda n: (pg.wait_for_timeout(450), pg.screenshot(path=f'{OUT}{n}-{width}.png'))
        shot('accueil')
        pg.locator('#root [data-a=open][data-x=weeks]').first.click(); pg.wait_for_timeout(500); x = top()
        check('Cette semaine' in x and 'Semaine dernière' in x and '3 semaines sans séance' in x, 'liste : semaine en cours, dernière, semaines vides réunies')
        check(pg.locator('.layer .card[data-a=week]').count() == 4 and '3 séances · 2 h 18' in x, 'quatre semaines, total de la semaine dernière')
        check(fits(), f'liste sans débordement ({width})'); shot('liste')
        pg.locator('.layer .card[data-a=week]').nth(1).click(); pg.wait_for_timeout(500); x = top()
        check(all(s in x for s in ('Push', 'Footing', 'Pull')) and 'Haut du corps' not in x and 'Jambes' not in x, 'détail : du lundi au dimanche seulement')
        check('6,0 km' in x or '6 km' in x, 'détail : distance de course'); check('7 h 30' in x and '2 nuits' in x, 'détail : sommeil moyen')
        check(pg.evaluate("topL().el.querySelectorAll('.bars7 .me').length") == 3 and pg.evaluate("topL().el.querySelectorAll('.bars7 .today').length") == 0, 'barres des jours')
        check(fits(), f'détail sans débordement ({width})'); shot('semaine')
        pg.evaluate("topL().el.scrollTop=9999"); shot('semaine-bas'); pg.evaluate("topL().el.scrollTop=0")
        pg.locator('.layer:last-of-type [data-a=weekMove][data-x="1"]').click(); check('Haut du corps' in top() and pg.evaluate("topL().el.querySelector('[data-a=weekMove][data-x=\"1\"]').disabled"), 'semaine suivante, puis bouton éteint')
        for _ in range(3): pg.evaluate("A_.weekMove('-1')")
        check('Aucune séance cette semaine-là' in top(), 'semaine vide')
        for _ in range(3): pg.evaluate("A_.weekMove('-1')")
        check('Dimanche ancien' in top() and pg.evaluate("topL().el.querySelector('[data-a=weekMove][data-x=\"-1\"]').disabled"), 'première semaine, dimanche compris')
        pg.evaluate("topL().el.querySelector('[data-a=session]').click()"); pg.wait_for_timeout(500); check('Dimanche ancien' in top(), 'séance ouverte depuis la semaine')
        pg.evaluate('back()'); pg.wait_for_timeout(500); pg.evaluate('back()'); pg.wait_for_timeout(500)
        # Binôme fictif, lecture seule
        pg.evaluate("""()=>{const z=C.copy(db);z.items=[{...C.copy(findItem('l2')),id:'h1',name:'Course de Lina',pics:[]}];z.profile.name='Lina';DUO.view=C.sharedView(z);refresh();paint(topL())}""")
        pg.locator('.layer [data-a=weeksWho][data-x="1"]').click(); x = top()
        check(pg.locator('.layer .card[data-a=week]').count() == 2, 'binôme : ses semaines'); shot('binome')
        pg.locator('.layer .card[data-a=week]').nth(1).click(); pg.wait_for_timeout(500); check('Course de Lina' in top() and 'Push' not in top(), 'binôme : sa semaine')
        pg.locator('.layer [data-a=duoSession]').last.click(); pg.wait_for_timeout(500); check('Course de Lina' in top(), 'binôme : sa séance')
        check(pg.evaluate("findItem('l1') && !findItem('h1')"), 'mon journal reste en place')
        pg.evaluate("back()"); pg.wait_for_timeout(400); pg.evaluate("back()"); pg.wait_for_timeout(400); pg.evaluate("C.L.en=true;paint(topL())"); check('Weekly history' in top() and 'undefined' not in top() and 'NaN' not in top(), 'anglais'); 
        check(not errs, 'aucune erreur ' + str(errs)); c.close()
    b.close()
print(sum(ok), '/', len(ok)); sys.exit(0 if all(ok) else 1)
