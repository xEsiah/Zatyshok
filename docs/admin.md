# Page Admin (Monitoring) — Zatyshok

> Feature doc — tableau de bord d'administration sur
> `https://api-zatyshok.esiah.dev/admin`.

## Vue d'ensemble

Une page **server-rendered** servie par le backend Express (même origine que
l'API, aucune dépendance front) permettant de monitorer les comptes, les
connexions, les **mises à jour des clients**, les actions d'administration et
les **messages du formulaire de contact** de la landing.
Elle tient dans **une seule hauteur de viewport** : les tableaux défilent
verticalement, les libellés longs sont tronqués.

L'interface est organisée en **onglets** (navigation par clic ou flèches
`‹ ›` quand la barre déborde) :

| Onglet | Graphique | Tableau |
| --- | --- | --- |
| Comptes | approuvés / en attente / admins | thème, badges admin/actif/en attente, version, dernière connexion / activité, inscription + actions |
| Mises à jour | volume quotidien sur 14 j | `app_updates` : user, `from → to`, date |
| Connexions | volume quotidien sur 14 j | `login_events` : user, IP, version, date |
| Contacts | non lus / lus | `contact_messages` : nom, email, sujet, statut, date + aperçu (modale), marquage lu, suppression |
| Audit | actions les plus fréquentes | `admin_audit` : acteur, action, cible, date |
| Système | comptages par table | tables + versions installées, uptime, taille de la base |

Des **cartes de stats** (comptes, actifs 7/30 j, connexions et MAJ des 7
derniers jours, messages de contact non lus, dernière release GitHub, taux
d'adoption) restent visibles
au-dessus des onglets. Auto-refresh toutes les 60 s (fetch des API JSON),
bouton **Actualiser**, bouton **Vérifier la release** (interroge GitHub sans
emailer), **Déconnexion**.

## Authentification

L'admin est **réservé au compte `esiah.dev@gmail.com`** (seul compte avec
`users.is_admin = 1`) ; les mêmes identifiants que l'application sont utilisés
(aucun secret séparé).

```mermaid
sequenceDiagram
    actor A as Admin (navigateur)
    participant P as GET /admin
    participant L as POST /admin/login
    participant V as POST /admin/security/verify
    participant API as /admin/api/*
    participant DB as MariaDB

    A->>P: /admin
    P-->>A: 302 → /admin/login (pas de cookie)
    A->>L: username + mot de passe
    L->>DB: SELECT users, bcrypt.compare
    alt aucune question configurée
        L-->>A: { requiresSetup } + cookie zatyshok_admin_2fa (purpose="security-setup")
        A->>V: POST /admin/security/setup (10 réponses)
    else questions existantes
        L->>DB: SELECT admin_security_questions
        L-->>A: { requiresQuestions, questions: 2 tirées au hasard } + cookie (purpose="security-verify")
        A->>V: POST /admin/security/verify (2 réponses)
    end
    V->>DB: bcrypt.compare des réponses
    V->>DB: INSERT admin_audit (admin_login)
    V-->>A: Set-Cookie zatyshok_admin (JWT purpose="admin", httpOnly, 12 h)
    A->>P: /admin (cookie)
    P-->>A: HTML du dashboard
    A->>API: fetch périodique (cookie)
    API->>DB: requireAdmin → SELECT users, contrôle is_admin
    API-->>A: JSON
```

- **Questions de sécurité** (migration `006`, remplace le code email 2FA) :
  à la première connexion, l'admin répond aux **10 questions** du pool ; les
  réponses sont **hachées bcrypt** (`admin_security_questions`). À chaque
  connexion, **2 questions tirées au sort** sont demandées.
- Le cookie temporaire `zatyshok_admin_2fa` porte `purpose="security-setup"`
  (30 min) ou `purpose="security-verify"` (10 min, avec les 2 clés tirées) ;
  `requireAdmin` exige `purpose="admin"` sur le cookie final.
- Cookies : `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` hors localhost,
  expiration 12 h (session).
- `is_admin` est **relu en base à chaque requête** : une rétrogradation prend
  effet immédiatement.
- Throttle : 10 échecs (mot de passe ou réponses) → `429` pendant 15 min
  (clé = `CF-Connecting-IP` puis IP socket).
- La table `admin_2fa_codes` (migration `002`) n'est plus utilisée ; elle est
  conservée sans impact.

## Mécanisme de tracking (côté app, zéro changement client)

Le client envoie déjà `X-App-Version` sur chaque requête
(`frontend/src/renderer/src/services/apiClient.ts`). `authenticateToken`
(`backend/src/middlewares/auth.ts`) compare cette valeur à `users.app_version` :

| Cas | Effet |
| --- | --- |
| première version connue (`NULL`) | `users.app_version` + `last_seen_at` renseignés, **pas** d'événement |
| écart détecté | `INSERT INTO app_updates (from_version → to_version)` + mise à jour `users` |
| aucun écart | `last_seen_at` rafraîchi au plus toutes les 5 min |

Le `POST /login` écrit `last_login_at` + une ligne `login_events` (IP =
`CF-Connecting-IP`, version du header).

## Actions admin

| Action | Endpoint | Effet | Garde |
| --- | --- | --- | --- |
| Approuver | `POST /admin/api/users/:id/approve` | `isApproved = 1`, purge du token | — |
| Révoquer | `POST /admin/api/users/:id/revoke` | `isApproved = 0` (bloqué au login) | jamais soi-même |
| Promouvoir | `POST /admin/api/users/:id/admin` | `is_admin = 1` | pas de bouton (curl only) |
| Rétrograder | `POST /admin/api/users/:id/demote` | `is_admin = 0` | jamais soi-même |
| Vérifier la release | `POST /admin/api/check-release` | fetch GitHub (sans email) | journalisé |
| Lire un message | `POST /admin/api/contacts/:id/read` | `status = 'read'`, `read_at` | journalisé |
| Tout marquer lu | `POST /admin/api/contacts/read-all` | tous les `new` → `read` | journalisé |
| Supprimer un message | `POST /admin/api/contacts/:id/delete` | suppression définitive | journalisé |

Toutes les actions sont tracées dans `admin_audit`. L'onglet **Contacts**
ouvre un message dans une modale (nom, email, date, IP, texte intégral) et le
marque lu à l'ouverture.

## Fichiers

| Rôle | Fichier |
| --- | --- |
| Routes et API admin | `backend/src/routes/admin.ts` |
| HTML / styles / libellés FR-EN (login + dashboard) | `backend/src/pages/admin.ts` |
| Session cookie, throttling, `getAdminUser` / `requireAdmin` | `backend/src/middlewares/admin.ts` |
| Questions de sécurité, hachage bcrypt, jetons temporaires | `backend/src/services/adminSecurity.ts` |
| Journal d'audit | `backend/src/services/adminAudit.ts` |
| Tracking des versions | `backend/src/middlewares/auth.ts` (`trackClientState`) |
| Connexions | `backend/src/routes/auth.ts` (POST `/login`) |
| Schéma | `migrations/001_admin_monitoring.sql`, `migrations/006_admin_security_questions.sql`, `init.sql` |
| Montage Express | `backend/src/index.ts` (`app.use("/admin", …)`) |

## Interface

- Thème sombre type Batman : `#0a0a0f / #14141f`, accent jaune `#f5c518`,
  police Quicksand, badges colorés, cartes de stats, barres de graphique.
- Bilingue **FR/EN** via `Accept-Language` (libellés du dashboard, du login et
  des questions de sécurité).
- Aucune donnée utilisateur injectée non échappée (`esc()` côté JS embarqué).
- Layout **une hauteur d'écran** : `header` + stats fixes, onglets à flèches,
  puis graphique et tableau scrollables.

## Dépendances

- Schéma : migrations `001` + `006` appliquées (dev : `make migrate`, prod :
  automatique via `deploy.yml`).
- Releases : affiche la dernière release GitHub publique du dépôt
  (`fetchLatestGitHubRelease`).
