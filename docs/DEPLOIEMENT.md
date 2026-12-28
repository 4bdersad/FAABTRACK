# Déploiement

## 1. Le site

`python3 tools/build.py`, tests, puis envoi sur `main`. GitHub Pages publie `v4/`. Les téléphones installent la mise à jour en arrière-plan et l'appliquent quand rien n'est en cours.

## 2. Supabase (une fois, environ 5 minutes)

1. SQL Editor → New query : coller `supabase/v4.sql`, puis Run. Relançable sans perte. L'ancienne version n'est pas modifiée.
2. Authentication → URL Configuration → Redirect URLs : ajouter `https://4bdersad.github.io/FAABTRACK/v4/`. Nécessaire pour « Mot de passe oublié ».
3. Authentication → Sign In / Providers → Email : vérifier que « Confirm email » est activé.

Avant l'étape 1, la version 4 fonctionne sur chaque appareil, sans envoi en ligne, et le dit.

## 3. Assistant côté serveur (facultatif, payant)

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
- Version d'origine : toujours en ligne à la racine, et figée sous l'étiquette `version-3`.
- Base : ne pas supprimer les tables `v4_` tant que des personnes les utilisent.
