# ELIMU Finance PWA

Pour un nouvel établissement, remplacer uniquement `MOBILE/assets/school-logo.png`,
puis lancer `scripts/sync-pwa-branding.ps1`.
Le nom de l’établissement, la devise et les opérations sont lus depuis
Supabase ou, sur demande, depuis le PC en Wi‑Fi ; aucune école n’est codée en
dur dans cette PWA.

PWA de consultation financière, alignée sur l'application Finance et le logiciel ELIMU PC.

- Supabase est la source de lecture normale.
- « Lire le PC (Wi‑Fi) » lit l'état présent dans la base locale du PC, sans écrire dans Supabase.
- La PWA GitHub Pages reçoit `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY` dans `config.js`.
- Le QR affiché par ELIMU PC ne contient que l'adresse locale du PC et le jeton Wi‑Fi.
- Les opérations financières restent saisies et validées dans ELIMU PC.
- Un cache local permet de consulter le dernier état connu hors connexion.

Lancer `START_PWA.bat`, puis ouvrir `http://127.0.0.1:4175`. Les paramètres se trouvent dans l'onglet Réglages.
