# FridgeSaver roadmap

> **Planned work, not yet built.** These features come after the course project and are not part of the course submission.

FridgeSaver is planned to grow into a full-stack app: installable, usable offline, and able to sync a signed-in user's data across devices using Azure SQL on a free tier.

- Short overview: [ARCHITECTURE.md → Planned architecture](ARCHITECTURE.md#planned-architecture)
- Full design (components, diagrams, API, database schema, phases and risks): [DESIGN.md](DESIGN.md)

## Target architecture

```mermaid
flowchart LR
  APP[React PWA] <-->|local first| IDB[(IndexedDB + outbox)]
  APP -->|recipes| SW[Service worker] --> MDB[TheMealDB]
  APP -->|/api/sync| SWA[Azure Static Web Apps: hosting + sign-in]
  SWA --> FN[Azure Functions API]
  FN -->|parameterised SQL| SQL[(Azure SQL Database, free offer)]
```

## Phases

| Phase | Planned features |
|---|---|
| **1. Installable PWA** | Web app manifest and icons; service worker (Workbox via `vite-plugin-pwa`) so the app opens offline; cached TheMealDB responses and images; "new version available" prompt; offline indicator. Can stay on GitHub Pages. |
| **2. Backend** | Move hosting to Azure Static Web Apps (Free plan); Azure Functions API in `api/` using `mssql`; Azure SQL Database on the free offer with tables for users, fridge items and the cooking log; SQL migrations in `db/migrations/`; CI deploys the app and API with preview environments for pull requests. |
| **3. Sign-in and sync** | Built-in sign-in (GitHub or Microsoft); local-first storage in IndexedDB with an outbox of pending changes; one `POST /api/sync` round trip to push and pull changes (last write wins per record); import existing local data on first sign-in; anonymous use keeps working locally. |
| **4. Hardening** | API and sync unit tests (including that every query is scoped to the signed-in user); retry with backoff while the database wakes from auto-pause; budget alert and "pause when the free allowance is used up"; setup guide. |

## Smaller follow-ups

- A real feedback inbox to replace the placeholder `feedback@example.com`.
- Syncing the encrypted diet account across devices (it's on-device only today).
- Calorie-counter patch: photo analysis in a Web Worker, a bank card for scale when no plate is found, and a backup barcode decoder. See [DESIGN-DIET.md → Planned calorie-counter patch](DESIGN-DIET.md#planned-calorie-counter-patch).

## Key constraints

- **No database credentials in the browser.** The connection string stays in server-side app settings; the browser only talks to `/api`.
- **Free tiers.** Azure SQL's free offer gives each database 100,000 vCore seconds of compute and 32 GB of data per month and auto-pauses when idle, so the app never waits on the database: it saves locally first and syncs in the background.
- **Not using Static Web Apps "database connections".** That built-in feature has been retired, so the API is our own Azure Functions code.
