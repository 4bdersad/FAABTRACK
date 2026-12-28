# Espace coach : conception

Rien de ceci n'est dans l'application. Le schéma proposé est `docs/coach/coach-brouillon.sql`, vérifié en local par `tests/coach_sql.py`. Ne pas le lancer en production.

## Pour qui

Coachs indépendants, studios privés, centres de préparation physique, académies.

## Principes

1. L'athlète reste propriétaire de son journal. Quitter une organisation ne lui retire rien.
2. Son accord est donné par catégorie (séances, objectifs, sommeil, nutrition, corps, notes) et se retire à tout moment. Le cycle menstruel n'est pas proposé.
3. Le coach voit des résumés hebdomadaires publiés par l'athlète, jamais le journal complet.
4. Gérer une organisation ne donne pas accès aux données de santé.

## Rôles

| Rôle | Peut |
| --- | --- |
| Propriétaire, administrateur | Gérer les membres et l'attribution des athlètes |
| Coach | Voir les athlètes attribués, dans la limite de leur accord ; programmes, objectifs |
| Athlète | Voir ses programmes et objectifs, choisir ce qu'il partage, partir |

Une personne peut avoir des rôles différents dans plusieurs organisations. Chaque ligne porte l'identifiant de l'organisation et chaque règle d'accès le vérifie.

## Étapes

| Étape | Contenu | Condition de passage |
| --- | --- | --- |
| 1 | Entretiens avec 5 à 10 coachs, maquette | Un besoin répété et un prix accepté |
| 2 | Organisation, invitation à usage unique, accord de l'athlète, liste des athlètes | Règles testées, avis juridique sur les données de santé |
| 3 | Lecture des résumés, objectifs | Un pilote avec un coach réel |
| 4 | Programmes : création, attribution, prévu et réalisé | Usage hebdomadaire réel |
| 5 | Rapports PDF, facturation | Pilote payant |

À décider avant l'étape 2 : qui répond juridiquement des données (le coach ou FAABTRACK), mineurs dans les académies, durée de conservation après un départ.

Données importées : le contrat de l'API Strava limite l'affichage des données d'une personne à cette même personne. Une vue coach ne peut donc pas s'appuyer dessus sans accord particulier.
