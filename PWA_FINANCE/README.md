# ELIMU Finance PWA

Pour un nouvel établissement, remplacer uniquement `MOBILE/assets/school-logo.png`,
puis lancer `scripts/sync-pwa-branding.ps1`.
Le nom de l’établissement, la devise et les opérations sont lus depuis
Supabase ou, sur demande, depuis le PC en Wi‑Fi ; aucune école n’est codée en
dur dans cette PWA.

PWA d'encaissement et de consultation financière, alignée sur l'application Finance et le logiciel ELIMU PC.

- Supabase est la source de lecture normale.
- « Lire le PC (Wi‑Fi) » lit l'état présent dans la base locale du PC, sans écrire dans Supabase.
- La PWA GitHub Pages reçoit `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY` dans `config.js`.
- Le QR affiché par ELIMU PC ne contient que l'adresse locale du PC et le jeton Wi‑Fi.
- Le QR « Finance Mobile » affiché dans ELIMU PC lie le PWA comme appareil financier autorisé.
- Le PWA peut déposer un paiement signé dans la file Finance Mobile du PC. Le worker du PC
  valide ensuite l'élève, le frais, le solde et génère le reçu officiel.
- Le reçu téléchargé immédiatement depuis le PWA est explicitement marqué PROVISOIRE.
- Le code opérateur n'est jamais conservé : il sert uniquement à ouvrir la session d'encaissement.
- Un cache local permet de consulter le dernier état connu hors connexion.

Lancer `START_PWA.bat`, puis ouvrir `http://127.0.0.1:4175`. Les paramètres se trouvent dans l'onglet Réglages.
