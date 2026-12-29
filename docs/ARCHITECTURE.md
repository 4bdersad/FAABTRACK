# Architecture

Application statique : HTML, CSS et JavaScript sans framework, hébergée par GitHub Pages. Le navigateur parle directement à Supabase (compte, journal, partage, photos). Garder ce socle évite de réécrire des écrans qui marchent ; la séparation se fait par fichiers.

## Fichiers (`src/`, dans l'ordre de chargement)

| Fichier | Rôle |
| --- | --- |
| `catalog.js`, `guides.js` | 897 exercices et leurs fiches. Ne jamais réordonner : le journal enregistre des indices. |
| `core.js` | Format du journal, validation, calculs, import Hevy. Sans écran, testé avec Node. |
| `merge.js` | Fusion à trois versions. Sans écran, testé avec Node. |
| `metrics.js` | Indicateurs du Bilan et objectifs. Sans écran, testé avec Node. |
| `art.js`, `figures.js`, `moves.js` | Icônes et exercices animés |
| `config.js` | Adresse et clé publique de Supabase |
| `app-base.js` | État, enregistrement local, panneaux, copie de l'ancien journal |
| `app-nav.js`, `app-screens.js`, `app-editor.js`, `app-data.js` | Navigation, écrans, saisie, données |
| `coach-spec.js`, `app-coach.js`, `app-assistant.js` | Consignes et outils de l'assistant, conversation, accès par le serveur |
| `app-live.js`, `app-intro.js`, `app-duo.js`, `app-weeks.js` | Séance en direct, ouverture, binôme et photos, semaines |
| `app-feed.js` | Accueil en fil à deux, photo proposée après la séance, « bravo » (`profile.likes`), routines du binôme |
| `app-days.js` | Historique jour par jour et détail d'une journée |
| `app-perf.js` | Bilan, objectifs |
| `app-cloud.js`, `app-store.js`, `app-account.js`, `app-sleep.js` | Synchronisation, copies et corbeille, confidentialité et suppression, sommeil automatique |
| `app-train.js` | Séance en cours gardée et reprise, grand pavé, records de charge, programme de la semaine |
| `app-start.js` | Bienvenue, messages de l'Accueil, hors ligne, mises à jour |
| `sw.js` | Service worker, complété par `tools/build.py` |

Les écrans sont des fonctions dans `TABS` (onglets) et `SCREENS` (pages), les boutons des fonctions dans `A_`. Les scripts sont classiques et partagent leurs noms : l'ordre compte.

## Stockage sur l'appareil

| Clé | Contenu |
| --- | --- |
| `faabtrack-4` (localStorage) | Journal |
| `faabtrack-4-cloud` | Session et état de synchronisation |
| `faabtrack-4-ai`, `faabtrack-4-chat` | Réglages de l'assistant, conversation |
| `faabtrack-4-encours` | Saisie en cours, effacée quand elle est enregistrée ou abandonnée |
| `faabtrack-4-pave` | `0` : pavé de chiffres désactivé |
| `faabtrack-4-store` (IndexedDB) | Copies, corbeille, dernière version synchronisée |
| `faabtrack-4-media` (IndexedDB) | Photos |

La version précédente (`v3/`) partage le même domaine, donc le même stockage. L'application lit `stint-v3` et `stint-media` sans y écrire. Elle déplace seulement la session de `stint-v3-cloud` vers ses propres réglages, pour que la copie `v3/` s'ouvre hors compte. « Effacer cet appareil » efface tout, à la demande de la personne.

## Format du journal

`{ v, extra, items, plans, days, cycle, profile }`. Une séance : `s` (0 musculation, 1 course, 2 natation), `day`, `minutes`, `rpe`, `blocks`. Ajouts récents, tous facultatifs : `prep: true` sur une séance de musculation (préparation physique), `mt` (date de modification), `profile.goals`, `from` (routine d’origine d’une séance), `profile.week` (programme, voir `weekProgram` dans `core.js`). Les anciennes sauvegardes JSON restent lisibles.

## Tests

| Commande | Vérifie |
| --- | --- |
| `node --test tests/*.test.js` | Calculs, import Hevy, fusion, indicateurs |
| `tests/e2e.py`, `hevy.py`, `live.py`, `walk.py`, `weeks.py`, `nav.py`, `figures.py`, `intro.py` | Parcours, largeurs de 320 à 1360 px, français et anglais |
| `tests/perf.py` | Bilan comparé à un calcul séparé, objectifs, corbeille |
| `tests/train.py` | Séance gardée après fermeture, pavé et saisie souple, records, programme et demande du programme |
| `tests/sync.py`, `duo.py` | Deux appareils, course, comptes, partage, suppression (faux Supabase) |
| `tests/feed.py` | Fil, photo après séance, bravo, routines du binôme et copie, journées |
| `tests/upgrade.py` | Passage de la vraie version précédente à celle-ci : données, session, binôme, clé du sommeil, photos |
| `tests/pwa.py` | Hors ligne, mise à jour, dossiers `v3/` et `v4/` |
| `tests/coach.py`, `deno test tests/assistant.test.ts` | Assistant et fonction serveur (fausse API) |
| `tests/compte_sql.py`, `coach_sql.py`, `sleep_sql.py` | Règles d'accès sur un PostgreSQL 16 local |

Rien ici ne prouve le comportement du projet Supabase en ligne ni d'un vrai iPhone.
