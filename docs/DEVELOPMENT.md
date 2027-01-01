# Developing FridgeSaver

How the code is organised, how it's tested and how it's deployed. To install and run the app, see the [README](../README.md#installation).

## Contents

- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Scripts](#scripts)
- [Testing](#testing)
- [Deployment](#deployment)
- [Contributing](#contributing)

## Tech stack

| Area | Choice |
|---|---|
| UI | React 19, React-Bootstrap (Bootstrap 5.3), React Router 7 (`HashRouter` for GitHub Pages) |
| Build | Vite 6, relative base (`./`) so the build works under any sub-path |
| Charts and dates | Recharts, date-fns |
| Notifications | react-hot-toast |
| Accounts | Web Crypto (PBKDF2-SHA-256, AES-GCM), on device only |
| Computer vision | OpenCV.js 4.10, loaded from jsDelivr on first use |
| Tests | Vitest, a small Gherkin runner, Playwright smoke scripts |
| Lint | ESLint 9 |

Diagrams of how the pieces fit together: [ARCHITECTURE.md](ARCHITECTURE.md).

## Project structure

```
index.html                 entry page; sets the colour theme before first paint
src/
  main.jsx, App.jsx        providers, navbar (built from content/menu.js) and routes
  pages/                   one file per screen; diet, help and home pages are lazy-loaded
  components/              recipe modal, step checklist, snap-a-meal modal,
                           recovery-codes dialog, theme switcher, account gate
  context/                 FridgeContext (fridge + cooking log), AccountContext, ThemeContext
  content/                 menu, home-page features and guide book as plain data
  api/mealdb.js            TheMealDB calls, 24-hour cache, offline fallback
  lib/
    matching.js, expiry.js, instructions.js   recipe builder logic
    nutrition/             targets, measures, recipe nutrition, diary, adaptive, diet ranking
    camera/                camera flow, barcode, Open Food Facts, OpenCV loader, portion estimate
    accounts/              crypto, encrypted account store, recovery codes, account data
    feedback.js            feedback form → mailto: link
    theme.js               theme choice, chart colours, WCAG contrast
  data/                    nutrition.json (generated), offline sample recipes
features/                  Gherkin scenarios (*.feature) and their steps (*.test.js)
  support/gherkin.js       the scenario runner
scripts/                   nutrition table builder, Playwright smoke tests, OpenCV check
docs/                      design docs, report, screenshots
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server at http://localhost:5173 |
| `npm test` | Unit tests and BDD scenarios (Vitest) |
| `npm run lint` | ESLint |
| `npm run build` | Static build in `dist/` |
| `npm run preview` | Serve `dist/` at http://localhost:4173 |
| `npm run smoke` | Browser smoke tests against `dist/` (build first) |
| `node scripts/build-nutrition.mjs` | Rebuild `src/data/nutrition.json` from the USDA dataset |

If tests run out of memory on a small machine, use `npx vitest run --maxWorkers=2`.

## Testing

**Scenarios first.** Behaviour is written as Gherkin scenarios in [`features/`](../features) and run on Vitest by a small runner ([`features/support/gherkin.js`](../features/support/gherkin.js)). It supports `Feature`, `Rule`, `Background`, `Scenario Outline` with `Examples`, and data tables. Step patterns use Cucumber expressions (`{int}`, `{float}`, `{string}`, `{word}`) or regular expressions.

```gherkin
Scenario: A used code is replaced by a fresh one
  Given an account "alex" with password "correct horse"
  When I sign out
  And I recover "alex" with recovery code 1 and new password "purple staple"
  Then I am given 1 new recovery code
  And the account has 8 recovery codes
```

New features are built red → green: write the scenarios, watch them fail, then implement.

**Browser smoke tests.** Playwright scripts walk the main flows in headless Chromium as Given/When/Then steps and save screenshots. CI runs all of them on every pull request:

```bash
npx playwright install chromium   # once
npm run build && npm run smoke    # all of them; screenshots and logs in smoke-shots/
```

To run one:

```bash
npm run build && npx vite preview --port 4173 &
BASE_URL=http://localhost:4173/ node scripts/smoke-custom-foods.cjs [opencv.js] shots/   # your own foods
BASE_URL=http://localhost:4173/ node scripts/smoke-home.cjs     shots/   # home, guide, feedback
BASE_URL=http://localhost:4173/ node scripts/smoke-pwa.cjs      shots/   # manifest, offline launch, cached recipes
BASE_URL=http://localhost:4173/ node scripts/smoke-themes.cjs   shots/   # light/dark, no flash, contrast
BASE_URL=http://localhost:4173/ node scripts/smoke-recovery.cjs shots/   # recovery codes
BASE_URL=http://localhost:4173/ node scripts/smoke-remember.cjs shots/   # keep me signed in, 7-day expiry
BASE_URL=http://localhost:4173/ node scripts/smoke-diet.cjs [opencv.js] shots/   # diet flow
node scripts/verify-opencv.cjs                                          # vision step on a synthetic photo
```

`smoke-diet.cjs` takes an optional local `opencv.js` path for machines that can't reach the CDN; without it, the photo-estimate step is skipped.

## Deployment

Live site: **https://prakgov.github.io/RescueRecipeBuilder/**

[`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml) runs on GitHub Actions with Node 24:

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
- The relative base and `HashRouter` let the build work under the `/RescueRecipeBuilder/` sub-path.

One-time setup (repository owner): **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Contributing

- One issue per piece of work, one branch per issue (`feat/…`, `fix/…`, `docs/…`).
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/): `<type>(<optional scope>): <summary>`, with types such as `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `ci`; the body explains why.
- Add or update scenarios for any behaviour change, and keep `npm run lint`, `npm test` and `npm run build` passing.
- Update the docs that describe what you changed ([FEATURES.md](FEATURES.md), [ARCHITECTURE.md](ARCHITECTURE.md)).
- By contributing, you agree your contribution is licensed under AGPL-3.0-or-later.
