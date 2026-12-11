# ELIMU Mobile PWA — expérimentation

Pour un nouvel établissement, remplacer uniquement `MOBILE/assets/school-logo.png`,
puis lancer `scripts/sync-pwa-branding.ps1`.
Le nom de l’établissement, l’année, les élèves, matricules et autres données
sont chargés depuis la synchronisation Wi‑Fi/Supabase ; ils ne sont pas codés
dans cette PWA.

Cette version PWA est séparée de l’application Android : l’APK reste intact.
Elle reprend le périmètre réel de l’application mobile : fiches élèves, photos,
recherche, solde, statut de recouvrement, présences et consultation des salaires
enseignants. Les écritures financières restent réservées au logiciel ELIMU PC.

## Modes de synchronisation

- **Wi‑Fi local** : adresse du PC + jeton `mobile_api.token`, mêmes routes que l’APK.
- **Supabase** : URL du projet + `MOBILE_PWA_TOKEN`, via la fonction `portal-api`.
- En mode `Auto`, le Wi‑Fi est essayé en premier, puis Supabase.
- Les élèves reçus sont conservés dans le navigateur ; la consultation reste
  possible hors connexion. Les photos sont mises en cache par le navigateur.

## Essai local

Depuis ce dossier, lancer un serveur statique (un fichier ouvert directement en
`file://` ne permet pas toujours le service worker) :

```powershell
py -m http.server 4174
```

Puis ouvrir `http://127.0.0.1:4174`.

Le service worker nécessite HTTPS en production, ou `localhost`/`127.0.0.1` en test.
