# Synchro calendrier 2-sens (Google + Apple) — Zatyshok

Moteur de synchronisation des entrées planner (`event` / `goal`) avec Google
Calendar et Apple Calendar (CalDAV), en pipeline ETL. Zatyshok est le **hub** :
un changement entrant d'un fournisseur est répercuté vers l'autre.

## Décisions actées

| Sujet | Décision |
| --- | --- |
| Comptes Google | « Sign in with Google » + flux d'approbation admin conservé |
| Anti-doublon email | `UNIQUE` sur `users.email` + liaison par email au callback Google |
| Périmètre | Seules les catégories `event` et `goal` sont synchronisées |
| Import initial | Google/Apple → Zatyshok : uniquement les événements **à partir d'aujourd'hui** |
| Apple | CalDAV 2-sens direct (iCloud + mot de passe spécifique d'app) |
| Format des événements | Heures réelles (`start_time`/`end_time`, `HH:MM`) si renseignées, sinon créneau dérivé du moment ; **jour entier** (`all_day`, date seule) |
| Round-trip exact | Parser bidirectionnel heure ↔ (`date`, `moment`, `start_time`, `end_time`) + propriétés étendues |
| Moteur | **Pipeline ETL** (extract → transform → load) |

## 1. Mapping temps ↔ moment (parser bidirectionnel)

Une entrée Zatyshok porte une date, un moment (`morning|afternoon|evening|night`),
une **heure de début optionnelle** `start_time` et une **heure de fin optionnelle**
`end_time` (`HH:MM`). Les calendriers externes ont une heure de début/fin.
Règles de conversion :

- **Priorité à `start_time`** quand elle existe : l'événement est poussé à
  cette heure. S'il a une `end_time`, elle est utilisée telle quelle (une fin
  antérieure ou égale au début est interprétée comme le lendemain) ; sinon la
  durée par défaut est d'1 h (passage au lendemain géré pour 23:xx).
- **Sinon**, le moment fournit le créneau par défaut :

| Moment | Heure poussée (début → fin, durée 1 h) | Fenêtre de reconversion (heure de début) |
| --- | --- | --- |
| `morning` | 09:00 → 10:00 | 05:00 – 11:59 |
| `afternoon` | 14:00 → 15:00 | 12:00 – 16:59 |
| `evening` | 19:00 → 20:00 | 17:00 – 20:59 |
| `night` | 21:00 → 22:00 | 21:00 – 04:59 |

À la lecture, le moment reste dérivé de l'heure de début (pour le classement
dans l'app) **et** les heures réelles sont stockées dans `start_time`/`end_time`.
Une entrée importée depuis Google/Apple conserve donc son créneau exact, puis
le repousse tel quel vers l'autre fournisseur.

**Règle de round-trip** : pour qu'une entrée pullée soit strictement identique
à une entrée créée dans l'app, chaque événement poussé embarque ses métadonnées
Zatyshok en **propriétés étendues** :

- Google : `extendedProperties.private` → `zatyshokMoment`, `zatyshokCategory`.
- Apple/CalDAV : propriétés `X-ZATYSHOK-MOMENT`, `X-ZATYSHOK-CATEGORY` dans le VEVENT.

À la lecture (transform) : **priorité aux propriétés étendues** si présentes
(round-trip exact du moment), sinon le parser temporel ci-dessus (événements
créés dans Google/Apple natif). Le fuseau cible est `CALENDAR_TIMEZONE` (défaut
`Europe/Paris`) ; les conversions tiennent compte de l'heure d'été.

Cas limites du parser (documentés) :
- Événements **multi-jours** : seule la date de début est prise, moment dérivé
  de l'heure de début + log d'avertissement.
- `all-day` externe : importé avec `all_day = 1` (date conservée, aucun
  créneau horaire) ; exporté en date seule (`DTSTART;VALUE=DATE` / `start.date`).
- Récurrences complexes non mappables (INTERVAL, COUNT, UNTIL, BYDAY, etc.) :
  l'événement est **ignoré par la synchro** (jamais importé, jamais poussé)
  pour préserver l'intégrité des mappings 1:1 — limitation v1.

## 2. Architecture ETL

`backend/src/services/calendarSync/` :

```
constants.ts      # fuseau, moments, scopes, URLs
timeParser.ts     # moment ↔ heure (conversions de fuseaux via Intl)
recurrence.ts     # daily/weekly/monthly/yearly ↔ RRULE simple
googleClient.ts   # OAuth (fetch) + API Calendar + watch channel
appleClient.ts    # CalDAV (tsdav), AES-256-GCM, génération/parsing iCal
transform.ts      # entrée ↔ événement Google ↔ VEVENT (propriétés étendues)
orchestrator.ts   # pipeline par utilisateur : push, pull, sweep, verrous
triggers.ts       # boucles périodiques (démarrage au boot)
```

### Déclencheurs

| Déclencheur | Fréquence | Étapes |
| --- | --- | --- |
| CRUD app (`routes/calendar.ts`) | immédiat (fire-and-forget) | Zatyshok → transform → load Google + Apple |
| Webhook Google `POST /google/notifications` | temps réel | extract Google → transform → load Zatyshok → cascade |
| Polling Google (`syncToken`) | 10 min | rattrapage des notifications manquées + sweep |
| Polling Apple CalDAV | 5 min | extract Apple (réconciliation par etag) → load Zatyshok → cascade |
| Renouvellement watch channel | 24 h | `events.watch` re-signé (expire ~7 j) |

### Anti-boucle & conflits

- `calendar_sync_map` (`user_id, zentry_id, provider, external_id,
  external_href, etag, last_synced_at`) = registre idempotent : chaque étape
  est ré-exécutable.
- Pull Google : un item dont l'`etag` correspond au mapping est ignoré ;
  sinon `updated` externe vs `updated_at` local (dernier gagne, marge 2 s).
- Pull Apple : réconciliation par `etag` sur une fenêtre de 2 ans passés →
  5 ans futurs ; un objet absent de la fenêtre et encore daté dedans est
  considéré supprimé.
- Une modification pullée met à jour Zatyshok (hub), puis le sweep cascade
  vers l'autre fournisseur ; l'etag du fournisseur d'origine est mémorisé et
  ignoré en retour.

### Erreurs & observabilité

- Erreurs loguées (`[SYNC] …`) ; le **sweep** (toutes les 5/10 min) rattrape
  les poussées ratées : toute entrée `event/goal` dont
  `updated_at > last_synced_at` (ou sans mapping) est repoussée, sauf les
  entrées antérieures au lien du fournisseur (`google_linked_at` /
  `apple_linked_at`).
- Statuts exposés au front : `GET /google/status`, `GET /apple/status`
  (lié, calendrier choisi, dernière synchro) ; bouton « Synchroniser » =
  pull + sweep immédiats.

## 3. Base de données (migration `003_google_apple_calendar.sql`, idempotente)

`users` : `google_sub`, `google_access_token`, `google_refresh_token`,
`google_calendar_id`, `google_calendar_name`, `google_sync_token`,
`google_channel_id`, `google_channel_expiry`, `google_linked_at`,
`apple_username`, `apple_password_enc`, `apple_calendar_href`,
`apple_calendar_name`, `apple_linked_at`.

- `users.password` → `NULL` autorisé (comptes Google sans mot de passe ; le
  login rejette un hash NULL avec un message dédié).
- `users.email` → index `UNIQUE` après dédoublonnage (conserver le compte le
  plus récent, `NULL` sur les doublons — MariaDB autorise plusieurs NULL).
- `calendar_entries.updated_at` (ON UPDATE) pour la synchro incrémentale.
- `calendar_entries.all_day` (migration `005`) : événement jour entier, sans créneau.
- `calendar_entries.start_time` (migration `008`, `HH:MM`) : heure réelle choisie
  dans l'app ; prioritaire sur le créneau du moment lors de la synchro. Les
  anciens titres préfixés `[HH:MM]` sont convertis en `start_time` par la migration.
- `calendar_entries.end_time` (migration `009`, `HH:MM`) : heure de fin réelle ;
  sans elle, la synchro conserve la durée par défaut d'une heure.

## 4. Anti-doublon email (compte Google vs inscription email)

1. `register` : la vérification existante `WHERE username = ? OR email = ?`
   est doublée structurellement par l'index UNIQUE ; message dédié si l'email
   appartient à un compte Google (« connecte-toi avec Google »).
2. Callback Google : si `google_sub` connu → connexion. Sinon, si l'email est
   vérifié et correspond à un compte existant → **liaison** de `google_sub` +
   tokens à ce compte (jamais de second compte). Statut d'approbation inchangé
   dans tous les cas (un compte en attente reste en attente).

## 5. Apple CalDAV (2-sens)

- **Credential** : Apple ID + **mot de passe spécifique d'app**
  (16 caractères, format `xxxx-xxxx-xxxx-xxxx`, généré sur
  <https://appleid.apple.com>). Jamais le mot de passe réel.
- **Chiffrement au repos** : AES-256-GCM, clé dérivée de `APPLE_ENC_KEY`
  (SHA-256), IV aléatoire par utilisateur, stockage `iv.tag.cipher` base64.
- **Serveur** : `https://caldav.icloud.com`, basic auth, lib `tsdav`.
- **Flux** : `POST /apple/connect` (test réel des credentials avant stockage)
  → `GET /apple/calendars` → choix stocké (`apple_calendar_href`) → polling
  5 min (iCloud n'a pas de webhook).
- **Extraction** : `fetchCalendarObjects` avec `time-range` (fenêtre glissante)
  puis réconciliation par etag ; **chargement** : `PUT` / `DELETE` d'objets
  VEVENT avec UID stable (`zatyshok-<id>-<uuid>@zatyshok`).

## 6. Backend — routes

| Route | Auth | Rôle |
| --- | --- | --- |
| `GET /google/login` | publique | OAuth « connexion / inscription » (depuis le login) |
| `GET /google/link` | app | OAuth « lier le calendrier » (depuis le profil) |
| `GET /google/callback` | publique | échange code → compte créé/lié → deep-link `zatyshok://auth?token=…` |
| `POST /google/notifications` | webhook | push Google (validation channel/resource) |
| `GET /google/status` · `GET /google/calendars` | app | état / liste des calendriers |
| `POST /google/select-calendar` | app | calendrier + import initial + watch |
| `POST /google/sync-now` · `POST /google/disconnect` | app | pull immédiat / révocation |
| `POST /apple/connect` · `GET /apple/calendars` | app | credentials chiffrés / liste CalDAV |
| `POST /apple/select-calendar` | app | calendrier + import initial |
| `POST /apple/sync-now` · `POST /apple/disconnect` · `GET /apple/status` | app | pull / purge / état |

## 7. Frontend

- `Login.tsx` : bouton « Continuer avec Google » → `window.open`
  (`${API_URL}/google/login`).
- Deep-links : le main Electron envoie `protocol-link` (`second-instance`,
  `open-url` macOS, argv au démarrage à froid) ; `preload` expose
  `onProtocolLink`. `App.tsx` parse `zatyshok://auth?token=…` (connexion auto)
  et `pending=1` (compte en attente) ; le widget Google écoute
  `zatyshok://google-auth-success`.
- **Connexions dans les widgets du dashboard** (`ApiSlider`, comme Spotify /
  Météo) : `CalendarSyncWidgets.tsx` fournit deux widgets —
  **Google Calendar** (bouton « Lier Google » → navigateur → choix du
  calendrier dans le widget, statut + dernière synchro, synchroniser /
  déconnecter) et **Apple Calendar** (formulaire Apple ID + mot de passe
  spécifique d'app directement dans le widget, avec **bulle d'aide** expliquant
  comment générer ce mot de passe — style du centre de notifications — puis
  choix du calendrier et mêmes actions). Les statuts sont rechargés à
  l'ouverture du widget, après chaque action et toutes les 60 s.

## 7bis. Révocation et multi-appareils

- **Révocation manuelle** (accès retiré dans le compte Google, mot de passe
  spécifique Apple supprimé, token expiré) : le prochain pull marque
  `users.google_auth_error` / `users.apple_auth_error` (détection
  `invalid_grant` / `401` / `403`). Google est détecté sous 10 min (ou via le
  push), Apple sous 5 min, et immédiatement sur « Synchroniser ».
- Le widget concerné affiche alors le message de reconnexion et re-propose le
  bouton de connexion, sans bloquer le reste de l'application. Le drapeau est
  remis à zéro dès qu'un pull réussit.
- **Multi-appareils** : les JWT sont stateless (`{ id }`, 30 j, stockés par
  client), sans table de session ni limite d'appareils — plusieurs PC peuvent
  utiliser le même compte en parallèle. La synchro calendrier est serveur et
  par utilisateur : les appareils partagent le même état, sans doublons.
  `logout` ne supprime que le jeton local ; changer le mot de passe ne révoque
  pas les JWT déjà émis (les sessions restent valides jusqu'à expiration).


## 8. Variables d'environnement

```env
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=https://api-zatyshok.esiah.dev/google/callback
APPLE_ENC_KEY=          # clé de chiffrement AES-256-GCM des credentials CalDAV
CALENDAR_TIMEZONE=      # fuseau de mapping moment ↔ heure (défaut Europe/Paris)
```

## 9. Limites assumées (v1)

- iCloud : pas de temps réel (polling 5 min) ; mot de passe spécifique requis.
- Récurrences complexes : ignorées des deux côtés (intégrité des mappings 1:1).
- Événements multi-jours : réduits au premier jour avec avertissement (sauf jour entier, conservé sans créneau).
- Les notes (texte/audio) ne sont jamais synchronisées.
- Conflits : last-write-wins (comparaison `updated_at` / etag).
