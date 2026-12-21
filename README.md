# 🥕 FridgeSaver

Cook what's already in your fridge and waste less food.

## Overview

FridgeSaver is a React web app for people who want to use up what's in their fridge before it goes off. You add ingredients with their use-by dates, and the app suggests recipes that use as many of them as possible, ranking recipes that rescue soon-to-expire items first. When you cook a meal, it logs what you saved and charts it over time.

- **Live site:** https://prakgov.github.io/RescueRecipeBuilder/
- **Recipes:** the free [TheMealDB](https://www.themealdb.com/api.php) API (public test key `1`, no signup, nothing secret in the bundle)
- **Data:** stays in your browser (`localStorage`); no account needed
- **Status:** working prototype; a full-stack version is [planned](#planned-features)
- **Architecture:** [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (current design + planned overview) and [docs/DESIGN.md](docs/DESIGN.md) (full planned design)

## Table of contents

- [Overview](#overview)
- [Screens](#screens)
- [The matching algorithm](#the-matching-algorithm-srclibmatchingjs)
- [Tech](#tech)
- [Run it](#run-it)
- [Deployment (GitHub Pages)](#deployment-github-pages)
- [Notes](#notes)
- [Diet planning, calorie counter and accounts](#diet-planning-calorie-counter-and-accounts)
- [Planned features](#planned-features)
  - [Roadmap: full-stack FridgeSaver](#roadmap-full-stack-fridgesaver)
- [License](#license)

## Screens

| Route | Screen | What it does |
|---|---|---|
| `#/` | **Home** | A short introduction to the three features (recipe builder, diet planner, calorie counter), each with a link to its screen and its guide section. |
| `#/guide` | **Guide book** | Step-by-step help for every screen, recovery codes and privacy, plus common questions. Sections can be linked to, e.g. `#/guide#diet-planner`. |
| `#/feedback` | **Send feedback** | A short form (type, message, optional rating and reply address) that drafts an email to `feedback@example.com`, a placeholder until a real inbox exists. Technical details are only added if you tick the box; account and health data never are. |
| `#/fridge` | **My Fridge** | Add ingredients (autocomplete from `list.php?i=list`) with use-by dates. Items are sorted by expiry and badged *Use now / Use soon / Fresh / Expired*. |
| `#/matches` | **Recipe Matches** | Recipes ranked by how many fridge items they use, with expiring items weighted higher. |
| `#/matches/:mealId` | Recipe modal | Used vs missing ingredients, instructions as a tickable step checklist (original text unchanged, one click away), and an **I cooked this** button that logs the meal and removes the used items. |
| `#/saved` | **Saved from Waste** | Stat tiles, a Recharts bar chart of items rescued per day/week, most-rescued items and the cooking log. |

## The matching algorithm (`src/lib/matching.js`)

The free tier of TheMealDB can only filter by **one** ingredient, so multi-ingredient matching is done client-side:

1. **Fan out**: call `filter.php?i=<item>` once per fridge item, in parallel (`MatchesPage.jsx`).
2. **Merge and count**: build a `Map` keyed by `idMeal` and record which fridge items each recipe matched (`rankRecipes`).
3. **Weight by expiry**: each matched item adds a weight: use now (≤2 days) = 3, use soon (3–5 days) = 2, expired = 2, fresh = 1 (`src/lib/expiry.js`). Sort by score, then match count, then name.
4. **Fetch details for the top few only**: `lookup.php?i=` runs for the top 6 recipes, to show the "missing" count and keep API calls low.

Edge cases handled:
- An empty search returns `{ "meals": null }`, not an error, so it's treated as `[]`, with a friendly message when nothing matches.
- If no recipe uses more than one item, a **"closest matches"** notice is shown.
- Every response is cached in `localStorage` for 24 hours, because the shared test key may be rate-limited.
- If TheMealDB can't be reached (offline, CORS, rate limit), the app falls back to a small **offline sample** dataset (`src/data/sampleMeals.js`) and shows a banner.

## Tech

React 19 + Vite, React-Bootstrap, React Router (`HashRouter` for GitHub Pages), Recharts, date-fns, react-hot-toast. State lives in `FridgeContext` and persists to `localStorage` (`fs-fridge`, `fs-log`).

```
src/
  api/mealdb.js          TheMealDB calls + cache + offline fallback
  lib/expiry.js          days-left, status buckets, weights
  lib/matching.js        rankRecipes, splitIngredients (pure, unit-tested)
  lib/instructions.js    splitInstructions (recipe text → checklist steps, unit-tested)
  context/FridgeContext  fridge items + cooking log
  pages/                 FridgePage, MatchesPage, SavedPage
  components/            RecipeModal, InstructionChecklist
```

For diagrams of how these pieces fit together, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#current-architecture).

## Run it

Requires [Node.js](https://nodejs.org/) 20 or newer (the CI workflow builds with Node 24) and npm.

```bash
git clone https://github.com/prakgov/RescueRecipeBuilder.git
cd RescueRecipeBuilder
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests and BDD scenarios (features/*.feature)
npm run build    # static build in dist/ (relative base, ready for GitHub Pages)
```

## Deployment (GitHub Pages)

Live site: **https://prakgov.github.io/RescueRecipeBuilder/**

`.github/workflows/deploy.yml` runs on GitHub Actions:

```mermaid
flowchart LR
  PR[Pull request to main] --> B
  M[Push to main] --> B
  W[Manual run] --> B
  B["build: npm ci → lint → test → build"] -->|PR| X[Stop: checks only]
  B -->|main| U[Upload dist/ as Pages artifact] --> D[deploy: actions/deploy-pages] --> L[Live site]
```

- Pull requests are linted, tested and built, but never deployed.
- A push to `main` (for example, merging a PR) publishes the new build.
- The build uses relative asset paths (`base: './'`) and `HashRouter`, so it works under the `/RescueRecipeBuilder/` sub-path.

One-time setup (repo owner): **Settings → Pages → Build and deployment → Source: GitHub Actions**.

| Home | Guide book | Send feedback |
|---|---|---|
| ![Home page with the three features](docs/images/home/home.png) | ![Guide book open at the diet planner](docs/images/home/guide.png) | ![Feedback form with a drafted email](docs/images/home/feedback.png) |

**Light and dark themes.** The 🌙/☀️ menu in the navbar switches between *Light*, *Dark* and *Same as device* (the default). The choice is remembered on this device. A small script in `index.html` applies it before the first paint, so dark mode doesn't flash white. Colours use Bootstrap's `data-bs-theme` plus a few tokens in `src/index.css`. Chart colours come from `src/lib/theme.js` and are checked for WCAG contrast in both themes.

| Dark | Light |
|---|---|
| ![Saved from Waste in dark mode](docs/images/theme/dark-saved.png) | ![Saved from Waste in light mode](docs/images/theme/light-saved.png) |

## Notes

- No CO₂ or money-saved claims are made. The app only counts ingredients you actually used.
- TheMealDB has a small curated recipe set (~300), so some fridges will get few matches.

## Diet planning, calorie counter and accounts

> Design: [docs/DESIGN-DIET.md](docs/DESIGN-DIET.md). FridgeSaver gives general nutrition estimates, not medical advice.

| Route | Screen | What it does |
|---|---|---|
| `#/account` | **Account** | Create an account on this device. Your plan, diary, weigh-ins and permission choices are encrypted (PBKDF2 + AES-GCM). You get 8 one-time offline recovery codes: if you forget your password, a code sets a new one, and the used code is replaced with a fresh one. Choose whether to store health data, how the camera is used (ask / allowed / never) and whether barcodes are looked up online. |
| `#/plan` | **My Plan** | Calorie and macro targets for losing fat while keeping or building muscle (Mifflin-St Jeor, 10–20 % deficit, 1.6–2.2 g protein per kg). Never below resting energy, at most 1 % body weight a week, and no plan for minors, pregnancy, breastfeeding, eating-disorder history or BMI under 18.5. |
| `#/diary` | **Food Diary** | Log food by hand (USDA values fill in from the grams), from a recipe, a barcode or a photo. Daily totals against your targets. |
| `#/progress` | **Progress** | Weigh-ins, a weight chart, and after two weeks a suggested (never automatic) 100 kcal change if the trend is off. |
| `#/diet-recipes` | **Diet Recipes** | Recipes ranked for one meal of your plan: protein fit, calorie fit, fridge use and estimate confidence, with *High protein* and *Fits what's left today* filters. |

**Snap a meal (computer vision).** [OpenCV.js](https://docs.opencv.org/4.x/d5/d10/tutorial_js_root.html) loads on first use (about 10 MB). It fits an ellipse to the plate, which gives the scale (from the plate size you enter) and the camera tilt. It then finds the food by its colour difference from the plate's rim. Area × typical depth × density gives grams, shown as a ±30 % range for you to confirm. Photos never leave the device. Barcodes are read with the browser's `BarcodeDetector` where available (otherwise typed) and looked up in [Open Food Facts](https://world.openfoodfacts.org/) only if you turn that on.

| My Plan | Snap a meal |
|---|---|
| ![My Plan with targets](docs/images/diet/02-plan.png) | ![Photo estimate with the plate outlined](docs/images/diet/03-snap-meal.png) |

**How it's tested.** Behaviour is written as Gherkin scenarios in [`features/`](features) and run by a small runner on Vitest ([`features/support/gherkin.js`](features/support/gherkin.js)). [`scripts/smoke-diet.cjs`](scripts/smoke-diet.cjs), [`smoke-recovery.cjs`](scripts/smoke-recovery.cjs) [`smoke-home.cjs`](scripts/smoke-home.cjs) and [`smoke-themes.cjs`](scripts/smoke-themes.cjs) walk the flows in a real browser, and [`scripts/verify-opencv.cjs`](scripts/verify-opencv.cjs) checks the vision step on a synthetic photo.

**Known limits.** TheMealDB has no serving counts, so recipes are assumed to serve 4. Pale food on a white plate is hard to separate by colour; you can correct the grams. Accounts are per device; a forgotten password needs one of the account's recovery codes.

**Nutrition data.** USDA FoodData Central SR Legacy (public domain), taken from the [tempo-food-db](https://www.npmjs.com/package/tempo-food-db) dataset by TempoLife (CC-BY-4.0) and mapped to 120 common ingredients by [`scripts/build-nutrition.mjs`](scripts/build-nutrition.mjs). Product data from Open Food Facts is under the Open Database License.

## Planned features

> **Planned work, not yet built.** These features are for after the course project and are not part of the course submission.

FridgeSaver is planned to grow into a full-stack app: installable, usable offline, and able to sync a signed-in user's fridge across devices using Azure SQL on a free tier. A short overview is in [docs/ARCHITECTURE.md → Planned architecture](docs/ARCHITECTURE.md#planned-architecture), and the full design (components, diagrams, API, database schema, phases and risks) is in **[docs/DESIGN.md](docs/DESIGN.md)**.

### Roadmap: full-stack FridgeSaver

The goal is an installable app that works offline and keeps a signed-in user's fridge and cooking log in sync across devices, while staying on free cloud tiers.

```mermaid
flowchart LR
  APP[React PWA] <-->|local first| IDB[(IndexedDB + outbox)]
  APP -->|recipes| SW[Service worker] --> MDB[TheMealDB]
  APP -->|/api/sync| SWA[Azure Static Web Apps: hosting + sign-in]
  SWA --> FN[Azure Functions API]
  FN -->|parameterised SQL| SQL[(Azure SQL Database, free offer)]
```

| Phase | Planned features |
|---|---|
| **1. Installable PWA** | Web app manifest and icons; service worker (Workbox via `vite-plugin-pwa`) so the app opens offline; cached TheMealDB responses and images; "new version available" prompt; offline indicator. Can stay on GitHub Pages. |
| **2. Backend** | Move hosting to Azure Static Web Apps (Free plan); Azure Functions API in `api/` using `mssql`; Azure SQL Database on the free offer with tables for users, fridge items and the cooking log; SQL migrations in `db/migrations/`; CI deploys the app and API with preview environments for pull requests. |
| **3. Sign-in and sync** | Built-in sign-in (GitHub or Microsoft); local-first storage in IndexedDB with an outbox of pending changes; one `POST /api/sync` round trip to push and pull changes (last write wins per record); import existing local data on first sign-in; anonymous use keeps working locally. |
| **4. Hardening** | API and sync unit tests (including that every query is scoped to the signed-in user); retry with backoff while the database wakes from auto-pause; budget alert and "pause when the free allowance is used up"; setup guide. |

Key constraints:
- **No database credentials in the browser.** The connection string stays in server-side app settings; the browser only talks to `/api`.
- **Free tiers.** Azure SQL's free offer gives each database 100,000 vCore seconds of compute and 32 GB of data per month and auto-pauses when idle, so the app never waits on the database: it saves locally first and syncs in the background.
- **Not using Static Web Apps "database connections".** That built-in feature has been retired, so the API is our own Azure Functions code.

## License

Copyright (C) 2026 Prakirth Govardhanam

This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.

This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License along with this program (see [`LICENSE`](LICENSE)). If not, see <https://www.gnu.org/licenses/>.

If you run a modified version of FridgeSaver as a network service, the AGPL requires you to offer its users the corresponding source code.
