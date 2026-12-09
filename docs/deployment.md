# Déploiement — Zatyshok

## Démarrer (dev)

```sh
cp .env.example .env    # renseigner toutes les clés
make up                 # stack Docker + frontend Electron (foreground)
make migrate            # migrations idempotentes (si nouvelles)
```

API sur `http://localhost:3000`, base sur `localhost:3306`.

## Variables (`.env` à la racine, jamais versionné)

| Variable                                                               | Rôle                                                                |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `DB_HOST` / `DB_USER` / `DB_PASSWORD` / `DB_NAME`                      | base applicative (`db` = hôte Docker)                               |
| `DB_ROOT_PASSWORD`                                                     | root MariaDB (healthcheck, sauvegardes)                             |
| `API_TOKEN`                                                            | jeton applicatif (`X-App-Token`), aussi `VITE_API_TOKEN` côté front |
| `API_URL`                                                              | URL publique de l'API (liens email : approbation, ouverture app)    |
| `JWT_SECRET`                                                           | signature des JWT (app **et** cookie admin)                         |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS`                  | envoi d'emails                                                      |
| `WEATHER_API_KEY`                                                      | météo                                                               |
| `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` / `SPOTIFY_REDIRECT_URI` | Spotify OAuth                                                       |
| `VITE_API_URL` / `VITE_API_TOKEN`                                      | build front                                                         |
| `GH_TOKEN`                                                             | publication locale d'une release (`electron-builder`, CI fournit `GITHUB_TOKEN`) |

> Le backend charge `.env` **depuis la racine du repo** (relatif à `dist/` ou
> `src/`). Les variables déjà présentes dans l'environnement (ex. overrides de
> test) ne sont pas écrasées.

## Services

Deux composes : `docker-compose.yml` (dev, projet `zatyshok-dev`) et
`docker-compose.prod.yml` (serveur, projet `zatyshok-prod`). Le Makefile les
pilote avec les mêmes cibles ; `COMPOSE_FILE` choisit le fichier.

| Compose | Service   | Port             | Rôle                                              |
| ------- | --------- | ---------------- | ------------------------------------------------- |
| dev     | `db`      | `3306:3306`      | MariaDB 10.11, bind mount `./zatyshok-db-data`    |
| dev     | `backend` | `3000:3000`      | build local, `env_file: .env`, uploads montés     |
| prod    | `db`      | `127.0.0.1:3306` | idem, bind mount `../zatyshok-db-data`            |
| prod    | `backend` | `3000:3000`      | image `ghcr.io/xesiah/zatyshok-backend:latest`    |

Le backend refuse de démarrer sans base saine (`depends_on: service_healthy`).

## Commandes Makefile

```sh
make help             # toutes les cibles (défaut : make sans argument)
make up               # TOUT en une commande : stack dev + frontend Electron (foreground)
make serve            # stack seule (dev ; prod avec COMPOSE_FILE=docker-compose.prod.yml)
make web              # frontend dans le navigateur (sans Electron, HMR pur)

make down             # arrêter
make backend          # rebuild de l'API après un changement TS
make build            # construire l'image localement
make pull             # pull de l'image GHCR (prod)
make logs / restart / ps

make migrate          # migrations/ → base
make seed             # init.sql + datas.sql → base
make reset-db         # ⚠ réinitialise complètement la base dev
make db-shell         # shell mariadb
make test             # Vitest backend + frontend
make typecheck        # build tsc backend + typecheck frontend
make lint             # ESLint frontend
make check            # typecheck + lint + tests (identique à la CI)
make release          # gh workflow run deploy.yml
```

En prod, les mêmes cibles reçoivent le compose serveur :

```sh
make pull serve COMPOSE_FILE=docker-compose.prod.yml
make migrate COMPOSE_FILE=docker-compose.prod.yml
```

`migrate` boucle sur `migrations/*.sql` et s'appuie sur des fichiers
**idempotents** (`IF NOT EXISTS`) : rejeu sûr à chaque exécution. Les
identifiants sont lus depuis `.env` par le Makefile (jamais dans la commande
ni dans le dépôt).

## Intégration continue / déploiement continu

Le dépôt vit uniquement sur **GitHub** (`xEsiah/Zatyshok`) et n'utilise que
GitHub Actions. Les workflows sont dans `.github/workflows/` :

```mermaid
flowchart LR
    subgraph "release.yml (tag vX.Y.Z)"
        B[matrix build<br/>win / mac / linux] --> P[release GitHub<br/>assets + latest*.yml]
    end
    subgraph "deploy.yml (push main)"
        C[build image backend<br/>→ GHCR] --> D1[runner self-hosted<br/>git pull origin main]
        D1 --> D2["make migrate<br/>COMPOSE_FILE=prod"] --> D3["make pull"] --> D4["make serve<br/>COMPOSE_FILE=prod"]
    end
    U[Client electron-updater] --> P
```

| Workflow      | Déclencheur                                                                        | Rôle                                                                                                                       |
| ------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `release.yml` | tag `v*`                                                                           | build win/mac/linux puis publication des assets sur la release GitHub (`GITHUB_TOKEN`) — le feed `latest*.yml` est inclus |
| `deploy.yml`  | push `main` (`backend/**`, `migrations/**`, compose, Makefile, workflow) ou manuel | build + push de l'image backend sur GHCR, puis runner self-hosted : `git pull origin main` → migrations → `make pull serve` sur le compose prod → prune |
| `auto-pr.yml` | push hors `main`                                                                   | ouverture automatique de PR (`GITHUB_TOKEN`)                                                                                |

### Serveur d'application

- Chemin : `/srv/apps/zatyshok/Zatyshok` (runner self-hosted installé dessus).
- Le `git pull` de `deploy.yml` utilise le remote **`origin`** du serveur,
  pointé vers GitHub (`github.com/xEsiah/Zatyshok`).
- `.env` et Docker sont présents sur le serveur ; aucun secret de base de
  données dans les workflows (le Makefile lit `.env` sur place).

### Secrets GitHub

| Secret                                   | Workflow          | Usage                                          |
| ---------------------------------------- | ----------------- | ---------------------------------------------- |
| `GITHUB_TOKEN`                           | tous              | automatique : release, PR, push GHCR           |
| `VITE_API_URL` / `VITE_API_TOKEN`        | `release.yml`     | build front (API et jeton applicatif embarqués) |

> Un tag `vX.Y.Z` doit être poussé uniquement quand `VITE_API_URL` et
> `VITE_API_TOKEN` sont configurés dans les secrets du dépôt.

## Exposition — Cloudflare Tunnel

- Le tunnel est géré par un stack indépendant (`/srv/apps/tunnel`), pas par ce
  compose. Il rejoint le réseau externe `zatyshok-prod_app-network`.
- L'ingress (`api-zatyshok.esiah.dev` → `zatyshok-backend:3000`) se configure dans le
  dashboard Cloudflare (Zero Trust → Tunnels).
- `TUNNEL_TOKEN` vit uniquement dans le `.env` du stack tunnel, jamais ici.
- L'API lit l'IP réelle via `CF-Connecting-IP` (CORS, throttle admin,
  `login_events`, météo) : indispensable de garder Cloudflare en frontal.
- Le certificat TLS et le cache sont assurés par Cloudflare ; ne pas exposer
  autre chose publiquement. `db` n'est publié que sur `127.0.0.1` (prod).

## Sauvegardes

Pas de cible dédiée : dump manuel via la base dev/prod, ex. sur le serveur :

```sh
docker exec -i zatyshok-db sh -c 'exec mariadb-dump -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"' > zatyshok-$(date +%F).sql.gz
```

`make seed` et `make reset-db` (dev) **détruisent** des données : `reset-db`
supprime le dossier `./zatyshok-db-data` (sudo requis) avant de repartir de
`init.sql` + `datas.sql`.

## Migrations en production

1. Changer le schéma = nouveau `migrations/00N_*.sql` idempotent (+ miroir
   `init.sql`).
2. Push `main` → `deploy.yml` l'applique (`make migrate`) avant le
   redéploiement, à chaque déploiement.
3. Vérifier : sur le serveur,
   `docker exec -i zatyshok-db mariadb -u "$DB_USER" -p"$DB_PASSWORD" "$DB_NAME" -e "SHOW COLUMNS FROM users LIKE 'is_admin'"`.
4. En dev : `make migrate` (déjà joué sur la base de test).

## Dépannage production

### `getaddrinfo EAI_AGAIN` (GitHub, Spotify, Weather…)

Le conteneur backend n'arrive pas à résoudre les noms de domaine sortants.
Ce n'est pas une erreur applicative ni CORS : toutes les API externes
appelées **depuis le backend** échouent en même temps. Depuis le split du
tunnel dans un stack séparé, le réseau externe
`zatyshok-prod_app-network` peut ne plus offrir de sortie Internet ou de DNS
exploitable.

Diagnostic sur le serveur :

```sh
docker network inspect zatyshok-prod_app-network
docker exec zatyshok-backend cat /etc/resolv.conf
docker exec zatyshok-backend node -e "require('dns').lookup('api.github.com',(e,a)=>console.log(e||a))"
docker exec zatyshok-backend node -e "fetch('https://api.github.com').then(r=>console.log(r.status)).catch(console.error)"
```

- `"Internal": true` dans le réseau → aucun accès sortant. Recréer le réseau
  sans `internal`, ou attacher le backend à un second réseau avec sortie.
- Résolveur injoignable (souvent `127.0.0.53` ou une IP LAN absente) → le
  compose prod force désormais `1.1.1.1` / `8.8.8.8` pour le backend.

```mermaid
flowchart LR
    B[backend] -->|app-network| T[tunnel cloudflared]
    B -->|egress requis| I((Internet))
    I --> GH[api.github.com]
    I --> SP[api.spotify.com]
    I --> W[api.weatherapi.com]
    T --> CF[Cloudflare]
```

### `JsonWebTokenError: invalid signature`

La signature du JWT ne correspond pas au `JWT_SECRET` courant. Ce n'est pas
une expiration : le jeton a été signé par un autre secret (rotation de
`.env`, jeton d'un autre environnement, plusieurs backends avec des secrets
différents). Les clients doivent se reconnecter pour obtenir un nouveau
jeton : supprimer `user_token` du store Electron ou relancer l'application.
Garder un `JWT_SECRET` stable en production ; ne jamais le régénérer sans
accepter de déconnecter toutes les sessions (durée 30 j).

### Weather indisponible en production

`/weather` est appelé **côté backend** vers `https://api.weatherapi.com` :
le CORS du navigateur/Electron n'intervient donc pas. Vérifier dans l'ordre :

1. `WEATHER_API_KEY` présent dans le `.env` du conteneur ;
2. logs `[WEATHER ERROR]` (statut API, message WeatherAPI ou erreur réseau) ;
3. DNS/egress du conteneur (même cause que `EAI_AGAIN` ci-dessus).

La route applique un timeout de 8 s et journalise désormais les échecs.
