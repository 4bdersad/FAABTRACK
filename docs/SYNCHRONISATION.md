# Synchronisation

## Principe

Chaque appareil garde le journal complet et la dernière version commune (« base »). Une synchronisation lit la ligne `journals` et sa date, fusionne base, local et distant, puis écrit à condition que la date soit toujours la même (`PATCH … &updated_at=eq.<date lue>`). Si un autre appareil a écrit entre-temps, aucune ligne n'est modifiée : l'appli relit et recommence, 5 fois au plus. La nouvelle date est toujours postérieure à la précédente, même si l'horloge du téléphone retarde.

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

## Coexistence avec la version précédente

La version précédente remplaçait tout le journal en ligne à chaque envoi. Un téléphone pas encore à jour peut donc encore le faire. Chaque écriture de cette version porte `sync.at`, égal à la date de la ligne. Si les deux diffèrent, l'écriture vient de l'ancienne version : une absence n'est alors jamais prise pour une suppression, un état plus ancien ne remplace pas un état plus récent, et l'union est renvoyée. Contrepartie : une séance supprimée dans l'ancienne version peut revenir.

Au premier contact avec le compte, le journal en ligne d'avant est gardé tel quel sur l'appareil. Une séance ajoutée dans la copie `v3/` est reprise à l'ouverture suivante de l'application. Un binôme pas encore à jour voit les nouvelles séances.
