# Synchronisation

## Principe

Chaque appareil garde le journal complet et la dernière version commune (« base »). Une synchronisation lit le journal en ligne avec son numéro de révision, fusionne base, local et distant, puis écrit en précisant la révision remplacée. Si un autre appareil a écrit entre-temps, aucune ligne n'est modifiée : l'appli relit et recommence, 5 fois au plus. Un déclencheur côté serveur refuse aussi toute révision sautée et impose sa propre date.

## Fusion (`src/merge.js`)

| Situation | Résultat |
| --- | --- |
| Un seul côté a changé | Ce changement est pris |
| Champs différents d'une même séance | Les deux changements sont gardés |
| Même champ modifié des deux côtés | La modification la plus récente gagne ; le journal d'avant est gardé dans Copies et corbeille, et un message le dit |
| Supprimé d'un côté, inchangé de l'autre | Supprimé |
| Supprimé d'un côté, modifié de l'autre | Gardé |
| Pas de base commune | Union, rien n'est supprimé |
| Résultat invalide, ou journal en ligne illisible | Rien n'est remplacé |

## Garde-fous

- Le journal d'un appareil appartient à un compte. Se connecter avec un autre compte pose une question, met l'ancien journal de côté et n'envoie rien avant la réponse.
- Hors ligne, tout est enregistré sur l'appareil et part au retour du réseau.
- Deux onglets ouverts fusionnent leurs écritures.
- Avant une fusion avec conflit, une restauration ou un changement de compte : copie automatique.
- Une mise à jour de l'application ne touche jamais au stockage du journal.

## Lien avec l'ancienne version

La version 4 a ses propres tables. Au premier lancement, puis à la première connexion, elle copie le journal d'origine. Ensuite, « Ajouter les nouveautés de l'ancienne version » (Mes données) refait cette copie à la demande, sans rien supprimer. Rien ne repart dans l'autre sens. Un binôme resté sur l'ancienne version ne voit donc pas les séances saisies dans la version 4.
