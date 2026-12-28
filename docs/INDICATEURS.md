# Indicateurs du Bilan

Règle commune : un chiffre vient uniquement des séances et des jours saisis. Une valeur absente s'affiche « — », jamais zéro ni une estimation. Code : `src/metrics.js`.

| Indicateur | Définition | Limite |
| --- | --- | --- |
| Discipline | Musculation, préparation physique (séance marquée ainsi), course, natation | Choix de la personne |
| Séances | Nombre de séances datées dans la période | |
| Durée | Somme des durées notées. En course et natation, sans durée totale : temps actif et repos | Les séances sans durée sont signalées |
| Volume | Musculation et préparation : charge × répétitions, en kg. Course : km. Natation : m | Jamais additionné entre disciplines |
| Charge interne | Durée en minutes × effort de 0 à 10, en unités arbitraires (UA) | Repère personnel. Sans effort ou sans durée, la séance ne compte pas et l'écran affiche « x séances sur n » |
| Charge habituelle | Moyenne des 4 semaines pleines précédentes, si au moins 3 ont une séance avec effort | Aucun seuil de risque |
| Évolution 7, 28, 90 jours | Période comparée à la précédente de même longueur | Affichée seulement si le journal couvre les deux périodes et si chacune compte au moins 3 séances |
| 1RM estimé | Epley : charge × (1 + répétitions / 30), meilleure série | Estimation, pas un test |
| Allure active | Temps actif / distance, par type de sortie ou par nage | Comparée à type identique, au moins 2 séances de chaque côté |
| Sommeil, énergie, protéines | Moyenne des jours notés, avec leur nombre | Déclaratif |
| Objectifs | Semaine du lundi au dimanche ; charge à atteindre : série la plus lourde notée | Fixés par la personne |

La méthode durée × effort (séance RPE) est décrite dans la littérature, par exemple [Haddad et al., 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5673663/). FAABTRACK n'affiche volontairement ni ratio charge aiguë / chronique, ni score de forme, ni risque de blessure : ces usages sont discutés et l'application n'a rien validé.

La synthèse de la semaine est un ensemble de phrases à règles fixes. Aucune IA n'y participe.
