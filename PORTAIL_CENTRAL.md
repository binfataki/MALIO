# Portail central MOBILE

La page `index.html` sert de lanceur commun :

- Parent et Direction sont visibles directement ;
- Finance et Propriétaire sont affichés après saisie du code défini dans `hub-config.js` ;
- chaque lien ouvre la PWA correspondante dans son propre dossier ;
- l’installation se fait depuis le navigateur de la PWA ouverte.

Cette protection est volontairement légère et locale. Le code est présent dans
le JavaScript livré au navigateur : il ne faut donc pas la considérer comme une
authentification forte. Les droits réels restent ceux prévus par chaque PWA et
son projet Supabase.

Les paramètres Supabase publics communs aux PWAs se trouvent dans
`shared-config.js`. Les réglages propres à une application restent dans son
dossier lorsqu’ils ne peuvent pas être partagés.

Le logo client unique se trouve dans `assets/school-logo.png`. Après son
remplacement, lancer `scripts/sync-pwa-branding.ps1` : chaque paquet PWA reçoit
alors sa copie locale, nécessaire à son installation et à son fonctionnement
hors connexion.
