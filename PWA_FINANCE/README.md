# ELIMU Finance PWA

Pour un nouvel établissement, remplacer uniquement `MOBILE/assets/school-logo.png`,
puis lancer `scripts/sync-pwa-branding.ps1`.
Le nom de l’établissement, la devise et les opérations sont lus depuis
Supabase ou, sur demande, depuis le PC en Wi‑Fi ; aucune école n’est codée en
dur dans cette PWA.

PWA d'encaissement et de saisie financière locale, alignée sur l'application Finance et le logiciel ELIMU PC.

- Supabase est la source de lecture normale.
- « Envoyer au PC (Wi‑Fi) » transmet les opérations saisies localement au logiciel PC, sans écrire directement dans Supabase.
- La PWA GitHub Pages reçoit `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY` dans `config.js`.
- Le QR affiché par ELIMU PC ne contient que l'adresse locale du PC et le jeton Wi‑Fi.
- Les paiements, recettes, dépenses et salaires peuvent être saisis dans le PWA hors connexion.
- Les opérations restent dans une file locale jusqu'à leur transmission au PC ; ELIMU PC reste l'autorité qui les valide et les pousse vers Supabase.
- Un cache local permet de consulter le dernier état connu hors connexion.

Lancer `START_PWA.bat`, puis ouvrir `http://127.0.0.1:4175`. Les paramètres se trouvent dans l'onglet Réglages.
