# Sécurité et confidentialité

## Qui accède à quoi

| Donnée | La personne | Son binôme | Autre compte | Sans compte |
| --- | --- | --- | --- | --- |
| `v4_journals` (journal complet) | lit, écrit, efface | non | non | non |
| `v4_shared` (vue choisie) | lit, écrit, efface | lit, si le lien est réciproque | non | non |
| `v4_links` | lit, écrit, efface la sienne | non | non | non |
| `photos-v4` | lit, écrit, efface | lit, si le partage des photos est activé | non | non |
| `sleep_nights` | lit, efface | lit, si le partage du sommeil est activé | non | non |
| `v4_ai_usage`, `v4_ai_budget` | non | non | non | non (fonction serveur seulement) |

Ces règles sont dans `supabase/v4.sql` et vérifiées par `tests/v4_sql.py` sur une base locale. Leur présence sur le projet réel se contrôle dans Supabase, Authentication → Policies.

## Clés

- Dans le navigateur : l'adresse Supabase et la clé « publishable », prévues pour être publiques.
- Jamais dans le dépôt ni le navigateur : `service_role`, `sb_secret_…`, clé Claude du service. `tools/build.py` refuse de construire s'il en trouve une.
- La clé Claude du service vit dans les secrets de Supabase. La fonction vérifie le compte, impose modèle, consignes et outils, et applique une limite par jour, par minute et un budget mensuel.
- Option « ma propre clé » : elle est enregistrée sans chiffrement sur l'appareil de la personne, à réserver à un usage personnel.

## Réglages indispensables dans Supabase

- « Confirm email » activé : le lien entre binômes repose sur l'adresse e-mail.
- Adresses de redirection limitées aux deux adresses du site.

## Conservation et suppression

| Donnée | Durée |
| --- | --- |
| Journal, partage et photos en ligne | Jusqu'à leur suppression par la personne |
| Corbeille sur l'appareil | 30 jours |
| Copies automatiques sur l'appareil | Les 12 dernières |
| Compteurs de l'assistant | 31 jours |
| Conversations avec l'assistant | Sur l'appareil ; Anthropic applique ses propres durées |

Dans Préférences → Confidentialité : exporter, effacer l'appareil, effacer les données en ligne, supprimer le compte. Supprimer le compte efface aussi les données de l'ancienne version, car c'est le même compte. Un autre appareil garde sa copie locale. Couper le partage prend effet immédiatement. Les sauvegardes internes de Supabase suivent les règles de l'abonnement du projet.

## Avant une commercialisation

Le poids, le sommeil, la nutrition et le cycle peuvent relever des données de santé au sens du RGPD. Il reste à faire, hors du code : identité du responsable, politique de confidentialité et conditions complètes, analyse d'impact, contrats avec Supabase et Anthropic, région d'hébergement, âge minimum, procédure en cas d'incident. À valider avec un juriste.
