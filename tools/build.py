"""Construit le site depuis src/ : index.html, sw.js, manifeste et icônes à la racine, scripts et styles dans app/, et la fonction serveur.
Usage : python3 tools/build.py            écrit le site
        python3 tools/build.py --check    échoue si ce qui est publié ne correspond pas à src/
Ne touche jamais à v3/ : c'est la copie de la version d'avant."""
import hashlib, json, pathlib, re, sys
root = pathlib.Path(__file__).resolve().parent.parent; src = root / 'src'
out = {}
for f in sorted(src.iterdir()):
    if f.name != 'sw.js': out[f.name] = f.read_bytes()
html = out['index.html'].decode()
used = re.findall(r'(?:src|href)="([\w.-]+)"', html)
assert all(x in out for x in used), [x for x in used if x not in out]
js = {n for n in out if n.endswith('.js')}; assert js == {x for x in used if x.endswith('.js')}, js ^ {x for x in used if x.endswith('.js')}
for n, b in out.items():   # garde-fou : aucune clé secrète ne doit partir en ligne
    assert not re.search(rb'sb_secret_[A-Za-z0-9]{8}|sk-ant-[a-z0-9]{4,}-[A-Za-z0-9_-]{8}|"service_role"', b), 'secret dans ' + n
tag = hashlib.sha256(b''.join(n.encode() + b'\0' + b for n, b in sorted(out.items())) + (src / 'sw.js').read_bytes()).hexdigest()[:10]
out['config.js'] += f"window.FAAB_VERSION = '4.1 · {tag}';\n".encode()
inner = [n for n in out if n.endswith(('.js', '.css'))]   # à la racine : seulement ce qui doit y être
out['index.html'] = re.sub(r'(src|href)="([\w-]+\.(?:js|css))"', r'\1="app/\2"', html).encode()
out = {('app/' + n if n in inner else n): b for n, b in out.items()}
files = ['./' + n for n in sorted(out)]
out['sw.js'] = (src / 'sw.js').read_text().replace("'__VERSION__'", f"'{tag}'").replace('__FILES__', json.dumps(files)).encode()
spec = (src / 'coach-spec.js').read_text().split("'use strict';\n", 1)[1].rsplit('globalThis.COACH_SPEC', 1)[0]
fn = '// FICHIER PRODUIT par tools/build.py : ne pas modifier à la main.\n' + (root / 'tools/assistant.ts').read_text().replace('/*__SPEC__*/', '// --- Consignes et outils, copiés de src/coach-spec.js ---\n' + spec + '// --- fin ---')
want = {root / n: b for n, b in out.items()}; want[root / 'supabase/functions/faab-assistant/index.ts'] = fn.encode()
have = {p for p in (root / 'app').rglob('*') if p.is_file()} if (root / 'app').exists() else set()
if '--check' in sys.argv:
    bad = [str(p.relative_to(root)) for p, b in want.items() if not p.exists() or p.read_bytes() != b] + [str(p.relative_to(root)) for p in have - set(want)]
    print('À reconstruire : ' + ', '.join(bad) if bad else 'le site correspond à src/'); sys.exit(bool(bad))
for p in have - set(want): p.unlink()
for p, b in want.items(): p.parent.mkdir(parents=True, exist_ok=True); p.write_bytes(b)
print(f'{len(out)} fichiers, {sum(map(len, out.values())) // 1024} Ko, version {tag}')
