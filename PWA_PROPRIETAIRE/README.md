# ELIMU — Portail propriétaire

Dépôt autonome du tableau propriétaire ELIMU.

Le portail s’ouvre depuis `index.html`, utilise son propre dossier `assets/` et consulte les données publiées par Apps Script en lecture seule. L’accès commence par un scan QR : le contenu décodé est placé dans le champ du code, puis l’utilisateur valide manuellement. La saisie manuelle reste disponible.

Le portail appelle d’abord la fonction Supabase `portal-api` avec l’action
`ownerDashboard`. La fonction vérifie la propriété secrète `OWNER_TOKEN` et
lit les données dans Supabase. Le script Apps Script reste uniquement le
secours si Supabase est momentanément indisponible. Le QR doit contenir
exactement le code propriétaire (ou une URL/JSON contenant `ownerToken`,
`token` ou `code`).

Le fichier `config.js` contient l’URL Supabase, l’URL de la fonction
`portal-api` et l’URL Apps Script de secours.

Le portail est installable comme PWA. Avant chaque hébergement client,
remplacer `../assets/school-logo.png` par le logo de l’établissement : ce fichier
sert de favicon, d’icône PWA, d’icône d’en-tête et de logo de connexion.

Après la connexion, le tableau de bord est actualisé automatiquement à 06:00,
12:00 et 18:00 lorsque le portail est ouvert. Une ouverture du portail provoque
une lecture immédiate ou un rattrapage du dernier créneau du jour.
