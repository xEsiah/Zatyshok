# Things to add

- Make spotify integration fully automatic (purchase spotify for developpers maybe so i dont have to put email of users manually)), add Deezer/Apple music integration
  Mettre à jour la doc (notamment mentions de Gitea qui n'est plus du tot le dépot officiel de l'app)

Feuille de route mobile (Capacitor)
Étape 0 — Setup Capacitor (cohabite avec Electron)

- Ajouter @capacitor/core, @capacitor/cli, @capacitor/ios, @capacitor/android dans frontend/.
- capacitor.config.ts : appId: com.zatyshok.app, webDir pointant sur out/renderer (déjà produit par electron-vite).
- Les deux cibles (Electron desktop + natif mobile) continuent de se build depuis le même renderer React.
  Étape 1 — Abstraire window.api (le point clé)
- Créer un module services/native.ts qui expose getStoreValue/setStoreValue/deleteStoreValue, minimizeWindow/closeWindow, avec deux implémentations : Electron (actuel) et Capacitor (@capacitor/preferences, no-op fenêtre).
- Détection de plateforme (window.api présent → Electron, sinon Capacitor).
- Remplacer les ~30 occurrences de window.api.\* (App, Login, UserContext, ProfileView, WriteView, NotificationCenter, AppShell, Header, apiClient, spotify.service).
  Étape 2 — Fonctionnalités natives
- Stockage : @capacitor/preferences.
- Micro / enregistrement audio : remplacer l'enregistrement Electron par @capacitor-community/audio-recorder (ou MediaRecorder web) + description de permission.
- Avatar : @capacitor/camera (prendre/choisir une photo) au lieu de <input type=file> (capricieux sur iOS).
- Fenêtre : masquer minimize/close sur mobile.
  Étape 3 — Responsive / tactile (dont tes 2 fixes)
- Boutons d'action : passer invisible group-hover:visible / opacity-0 hover:opacity-100 en visible sur pointer-coarse: (variant tactile Tailwind v4). Fichiers : DailyView, ProfileView, CalendarWidget (ce dernier en « tap pour ouvrir » plutôt qu'en toujours visible).
- Profil : empiler mdp + micro (grid-cols-2 → 1 colonne sur mobile).
- Touch targets ≥ 44px, safe-area (encoche), scroll, dropdowns.
  Étape 4 — Préparation boutique
- Icône 1024, splash screens, signatures (Apple Developer + keystore Android), Info.plist/AndroidManifest (micro, caméra, photo), politique de confidentialité + déclaration de collecte (micro), TestFlight / track interne.
  Étape 5 — Backend pour mobile
- VITE_API_URL → prod, CORS pour les origines Capacitor (capacitor://localhost, https://localhost), HTTPS.
  Par où commencer
  Tes 2 fixes (hover tactile + empilement profil) sont du pur frontend : je peux les faire immédiatement, sans attendre Capacitor. Ensuite je pose la fondation (Étape 0 + 1 : Capacitor + abstraction window.api), qui débloque tout le reste.
  Deux précisions à trancher au passage :

1. Profil mdp + micro : les empiler partout, ou seulement sur mobile (garder 2 colonnes sur grand écran) ?
2. Je confirme que la variante pointer-coarse: existe bien dans ta version de Tailwind (v4) au moment de coder — sinon je poserai un fallback matchMedia('(pointer: coarse)').
