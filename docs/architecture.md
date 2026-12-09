# Architecture — Zatyshok

Application desktop « cozy » de gestion du quotidien : Planner (goals / events /
thoughts), Mood Tracker, Budget, Hub multimédia (Spotify / Météo). Une app
Electron, une API Node/Express, une base MariaDB, des releases auto-uploadées
sur GitHub, et une page d'administration monitorée sur l'API.

## Pile

| Élément | Où |
| --- | --- |
| Electron 39 + React 19 + Vite 7 (electron-vite) + Tailwind 4 + react-router-dom 7 | `frontend` |
| Express 5 + TypeScript (module Node16) | `backend/src` |
| MariaDB (`mysql2`) | `backend/src/config/db.ts` |
| JWT (`jsonwebtoken`) + bcrypt | `backend/src/middlewares/auth.ts` |
| Nodemailer | `backend/src/routes/auth.ts` |
| Google OAuth + Calendar (fetch) | `backend/src/routes/google.ts`, `backend/src/services/calendarSync/` |
| Apple CalDAV (`tsdav`) | `backend/src/routes/apple.ts`, `backend/src/services/calendarSync/` |
| electron-updater | `frontend/src/main` (auto-update) |
| cloudflared (tunnel) | stack séparé `/srv/apps/tunnel` (réseau `zatyshok-prod_app-network`) |

## Découpage

```
frontend/src/main/          process Electron (fenêtre, updater, IPC)
frontend/src/preload/       pont renderer ↔ Electron (seule porte d'accès OS)
frontend/src/renderer/      React (pages, services/apiClient.ts, locales, contexts)
backend/src/index.ts        bootstrap Express (middlewares, montage routeurs, statiques)
backend/src/pages/          vues HTML server-rendered : landing, pages légales, layout partagé
backend/src/routes/         API métier : auth, user, calendar, moods, weather, spotify, budget, admin, contact, google, apple
backend/src/middlewares/    auth (app + JWT + tracking), admin (cookie admin + throttling)
backend/src/services/       releaseService (GitHub → emails), calendarSync (ETL Google/Apple),
                            adminSecurity (questions), adminAudit, contact (formulaire)
backend/src/lib/            utilitaires transverses (clé client/IP)
backend/src/config/         db (pool), emailTemplates.json
backend/public/             statiques des pages publiques servis sous /static (icônes)
migrations/                 SQL idempotent appliqué par make migrate / deploy.yml
init.sql                    schéma complet pour une base vierge
docs/                       documentation (source de vérité avec agents.md)
.github/workflows/          release.yml (MAJ), deploy.yml (CD), auto-pr.yml
```

Tout le backend tient dans un seul paquet, sans workspace. `backend/dist` est
gitignoré : le Dockerfile compile via `npm run build` (tsc) en multi-stage.

## Schéma global

```mermaid
flowchart LR
    subgraph Client
        E[App Electron<br/>renderer React]
    end
    subgraph Serveur["Serveur (home server)"]
        T[cloudflared<br/>api-zatyshok.esiah.dev]
        B[backend Express :3000]
        DB[(MariaDB)]
        O[uploads/]
    end
    subgraph "GitHub (xEsiah/Zatyshok)"
        R[Releases + assets]
        F[feed latest*.yml]
    end
    M[SMTP]

    E -- "X-App-Token + X-App-Version + JWT" --> T --> B
    B --> DB
    B --> O
    B -- "polling horaire" --> R
    B -- "emails release" --> M
    E -- "electron-updater" --> F
    E --> R
```

## Chaîne de démarrage

Deux composes : `docker-compose.yml` (dev) et `docker-compose.prod.yml`
(serveur) ; le Makefile expose les mêmes cibles et sélectionne le fichier via
`COMPOSE_FILE`.

```mermaid
flowchart LR
    db[db :3306<br/>127.0.0.1] --> backend[backend :3000]
```

- `db` (mariadb:10.11) : healthcheck `mysqladmin ping`, bind mount
  `./zatyshok-db-data` (dev) ou `../zatyshok-db-data` (prod).
- `backend` : build local (`make up/backend`) ou image GHCR (`make pull serve`),
  `node dist/index.js`, `depends_on db healthy`.
- Le tunnel Cloudflare est dans un stack indépendant (`/srv/apps/tunnel`) et
  rejoint le réseau externe `zatyshok-prod_app-network`.
- Déploiement : `deploy.yml` (runner self-hosted) → `git pull` + `make migrate`
  + `make pull serve` avec `COMPOSE_FILE=docker-compose.prod.yml`.

**Dev** : `make up` démarre la stack **et** `electron-vite dev` (front hors
Docker, Vite `5173`) ; `make web` lance le renderer dans le navigateur.

## Authentification et en-têtes

Trois couches sur chaque requête protégée (`backend/src/middlewares/auth.ts`) :

1. `X-App-Token` : jeton applicatif partagé (`API_TOKEN`) — `401` sinon.
2. `X-App-Version` : version cliente (`pkg.version` via `apiClient.ts`) — `426`
   si absente ou `< 1.1.0`.
3. `Authorization: Bearer <JWT>` (30 j) — `401/403` sinon.

La session est stockée côté client dans `electron-store`
(`user_token`). Le login (`POST /login`) renvoie aussi `role` (thème visuel) et
`userId`.

> `users.role` est le **thème** (him / her / art / artFR / music / musicFR /
> default), **pas** un rôle de sécurité. L'administration repose sur
> `users.is_admin`.

## Monitoring et administration

Le middleware d'auth charge la ligne `users` à chaque requête et la compare à
`X-App-Version` : tout écart déclenche un enregistrement dans `app_updates`
(« qui a mis à jour, de quelle version vers quelle version ») et un refresh de
`last_seen_at` (throttle 5 min). Le login écrit `last_login_at` + une ligne
`login_events` (IP lue dans `CF-Connecting-IP`).

La page **`/admin`** (server-rendered, même origine que l'API) expose une vue
d'ensemble, des tableaux par onglet (comptes, MAJ, connexions, audit, système)
et un graphique par onglet — voir [`admin.md`](admin.md),
[`api.md`](api.md) et [`security.md`](security.md).

## Releases et auto-update

- Les tags `vX.Y.Z` déclenchent `release.yml` : build win/mac/linux sur GitHub
  Actions, puis `electron-builder --publish always` publie les assets
  directement sur la **release GitHub** (`GITHUB_TOKEN` intégré). Les fichiers
  `latest*.yml` générés servent de feed.
- `electron-builder.yml` configure le provider `github` (`xEsiah/Zatyshok`) :
  `electron-updater` interroge les releases GitHub.
- Côté serveur, `releaseService` interroge `api.github.com` toutes les heures
  et emaille les comptes approuvés quand le minor/major change
  (`system_settings.last_notified_version`).

## Calendriers externes (Google / Apple)

Synchro 2-sens des entrées `event`/`goal` avec Google Calendar (OAuth + API
+ webhook push) et Apple Calendar (CalDAV iCloud, polling 5 min, credentials
chiffrés AES-256-GCM). Le pipeline ETL vit dans
`backend/src/services/calendarSync/` (déclenché au boot par `triggers.ts`) et
les routes OAuth/statut dans `backend/src/routes/{google,apple}.ts`. La
connexion Google sert aussi de création de compte (« Continuer avec Google »,
approbation admin conservée, `users.email` rendu UNIQUE). Détails :
[`calendar-sync.md`](calendar-sync.md).

## Tests

- **Framework** : Vitest, des deux côtés.
  - Backend : tests unitaires colocalisés `backend/src/**/*.test.ts`
    (logique pure du pipeline de synchro : `timeParser`, `recurrence`,
    `transform`, chiffrement/iCal Apple, constantes). `npm test` dans `backend`.
  - Frontend : `frontend/src/renderer/src/**/*.test.{ts,tsx}` — utilitaires
    (`data/localized`), services (fetch simulé, `window.api` simulé) et
    composants (Testing Library + jsdom). `npm test` dans `frontend`.
- **CI** : `.github/workflows/ci.yml` (push `main` + PR) — backend : tests +
  build tsc ; frontend : typecheck + tests + lint + build electron-vite.
- Les fichiers `*.test.ts` et `vitest.config.ts` sont exclus du build tsc
  backend (`tsconfig.json`).

## Limites connues

- `npm run dev` backend (`ts-node-dev` + TS 5.9) ne résout pas les imports
  `./routes/*.js` : utiliser Docker (`make backend`) ou
  `npm run build && node dist/index.js` (voir [`workflow.md`](workflow.md)).
- Les migrations sont **idempotentes** (`IF NOT EXISTS`), rejouées à chaque
  déploiement (pas de framework de migration versionnée).
- Pas de tests d'intégration (routes + MariaDB) ni de couverture : les tests
  unitaires couvrent la logique pure et les services front ; les routes
  s'appuient sur le runbook manuel.
- `docs/` est la référence ; un README de paquet peut décrire un état antérieur.
