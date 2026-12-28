# FAABTRACK

Journal d'entraînement multisport (musculation, course, natation, nutrition, sommeil), à ajouter à l'écran d'accueil de l'iPhone depuis Safari : Partager → « Sur l'écran d'accueil ».

Ce dépôt ne contient que le code de l'appli, aucune donnée. Les journaux sont enregistrés sur chaque téléphone et, après connexion, dans un projet Supabase privé protégé par des règles d'accès par compte.

## Adresses

| Adresse | Contenu |
| --- | --- |
| https://4bdersad.github.io/FAABTRACK/ | L'application. Produite à la racine et dans `app/` depuis `src/`. |
| https://4bdersad.github.io/FAABTRACK/v3/ | Copie exacte de la version précédente, hors compte. Ne pas modifier. |
| https://4bdersad.github.io/FAABTRACK/v4/ | Ancienne adresse d'essai, renvoie à l'application. |

## Travailler sur l'application

```
python3 tools/build.py            # src/ → racine, app/ et fonction serveur
python3 -m http.server 8090 --bind 127.0.0.1   # puis http://127.0.0.1:8090/src/index.html
node --test tests/*.test.js       # calculs et fusion
STINT_CHROME=/usr/bin/google-chrome python3 tests/e2e.py
```

- [Architecture](docs/ARCHITECTURE.md) : fichiers, données, ordre de chargement, tests
- [Indicateurs](docs/INDICATEURS.md) : définition de chaque chiffre affiché
- [Synchronisation](docs/SYNCHRONISATION.md) : fusion, conflits, hors ligne
- [Sécurité et confidentialité](docs/SECURITE.md) : droits, conservation, suppression
- [Déploiement](docs/DEPLOIEMENT.md) : mise en ligne, Supabase, assistant, retour en arrière
- [Espace coach](docs/ESPACE-COACH.md) : conception, non construit
