# Les Recettes de Maman – De la Tunisie à notre table

Livre de cuisine familial numérique (PWA) : recettes judéo-tunisiennes et d'ailleurs, mode cuisine, menus et listes de courses, livre imprimable.

- **Front** : Next.js (App Router), 100 % en français, installable sur l'écran d'accueil.
- **Données** : Supabase (tables `recettes_*`, fonctions SQL `r_*` qui vérifient un lien personnel ; les tables ne sont pas lisibles directement, RLS activée sans policy).
- **Médias** : bucket Storage `recettes`, envoi via la fonction Edge `recettes-upload`.
- **Accès** : trois niveaux (maman, famille, invité) via un lien personnel `/entrer?t=…`.

Variables d'environnement (facultatives, valeurs publiques par défaut dans `lib/api.ts`) : `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

Déploiement : chaque modification poussée sur la branche main est publiée automatiquement par Vercel.



