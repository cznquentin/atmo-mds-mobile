# Site : page de téléchargement d'Atmo

Page statique (un seul `index.html`, sans étape de build) pour présenter l'app et télécharger l'APK Android.
Couleurs et logo repris de l'app : `mobile/src/theme.ts` et `mobile/src/Logo.tsx`.

## Voir la page en local

```sh
python -m http.server 8090 --directory site
```

Puis ouvrir http://localhost:8090.

## Publier l'APK

Le bouton et le QR code pointent vers la dernière Release GitHub du dépôt :

```
https://github.com/cznquentin/atmo-mds-mobile/releases/latest/download/atmo.apk
```

1. Construire l'APK avec EAS (`npx eas-cli build -p android --profile preview`, dans `mobile/`).
2. Le télécharger, le renommer **`atmo.apk`**.
3. Sur GitHub : *Releases → Draft a new release*, créer un tag (ex. `v1.0.0`), joindre `atmo.apk`, publier.

À chaque nouvelle version, publier une nouvelle Release avec un fichier du même nom : le lien de la page
ne change pas. Pour pointer ailleurs, modifier la constante `APK` en bas de `index.html`.

## Mettre la page en ligne

N'importe quel hébergeur de site statique, gratuitement :

- **GitHub Pages** : *Settings → Pages*, source « GitHub Actions » ou branche avec le dossier `site/`.
- **Netlify** ou **Vercel** : importer le dépôt, dossier de publication `site`, pas de commande de build.

## Dépendances externes

- Police IBM Plex Sans (Google Fonts).
- [qrcodejs](https://github.com/davidshimjs/qrcodejs) 1.0.0 (cdnjs), pour dessiner le QR code. Sans elle,
  la page s'affiche quand même, sans QR code.
