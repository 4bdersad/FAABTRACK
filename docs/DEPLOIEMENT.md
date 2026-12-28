# Déploiement

## 1. Le site

`python3 tools/build.py`, tests, puis envoi sur `main`. GitHub Pages publie la racine. Les téléphones installent la mise à jour en arrière-plan et l'appliquent quand rien n'est en cours.

## 2. Supabase

L'application utilise les tables déjà en place (`supabase/setup.sql`, `supabase/sommeil.sql`). Une mise à jour du site ne demande rien ici.

| Facultatif | Où | Sans cela |
| --- | --- | --- |
| Suppression du compte par la personne, compteurs de l'assistant | SQL Editor : `supabase/options.sql` | « Supprimer mon compte » explique ce qui manque ; « Effacer mes données en ligne » marche déjà |
| « Confirm email » activé | Authentication → Sign In / Providers → Email | Quelqu'un pourrait créer un compte avec l'e-mail d'un autre |
| `https://4bdersad.github.io/FAABTRACK/` dans les Redirect URLs | Authentication → URL Configuration | Le lien « Mot de passe oublié » peut ne pas revenir dans l'application |

## 3. Assistant côté serveur (facultatif, payant)

0. Lancer `supabase/options.sql` (compteurs et budget).
1. Créer une clé dans la console Anthropic, avec une limite de dépense mensuelle.
2. Supabase → Edge Functions → Secrets : `ANTHROPIC_API_KEY`. Ne jamais l'écrire ailleurs.
3. Edge Functions → créer `faab-assistant`, coller `supabase/functions/faab-assistant/index.ts`, déployer. Laisser la vérification du jeton (JWT) activée.

| Secret facultatif | Défaut |
| --- | --- |
| `ASSISTANT_PAR_JOUR` | 40 appels par personne (une question en utilise un ou plusieurs) |
| `ASSISTANT_PAR_MINUTE` | 15 |
| `ASSISTANT_BUDGET_USD` | 10 par mois, pour tout le monde |
| `ASSISTANT_MODEL` | `claude-opus-5-6` |
| `ASSISTANT_ORIGINES` | `https://4bdersad.github.io` |

Le budget est compté avec les tarifs inscrits dans `tools/assistant.ts` : à revoir quand le modèle ou ses prix changent. Sans cette étape, l'assistant ne propose que la clé personnelle.

## 4. Vérifier après la mise en ligne

Deux comptes de test, A et B : A saisit une séance ; B ne voit rien ; chacun saisit l'e-mail de l'autre ; B voit la séance ; A arrête le partage ; B ne la voit plus. Puis : mode avion et ouverture de l'application, « Mot de passe oublié », suppression du compte B.

## 5. Revenir en arrière

- Site : `git revert` du commit, puis envoi. Le journal de chaque téléphone n'est pas touché.
- Version précédente : en ligne dans `v3/`, et figée dans la branche `version-3`. Pour la remettre à la racine : copier `v3/index.html` à la place de `index.html` et remplacer `sw.js` par le contenu de `v4/sw.js` (en changeant le préfixe de cache). Les séances saisies depuis restent en ligne et dans `faabtrack-4`.
- Base : aucune table n'a changé de forme.
