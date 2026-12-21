# 🥕 FridgeSaver

Cook what's already in your fridge, plan what you eat, and count it, all in your browser.

**Live app:** https://prakgov.github.io/RescueRecipeBuilder/

![FridgeSaver home page with the recipe builder, diet planner and calorie counter](docs/images/home/home.png)

FridgeSaver is a free, open-source web app with three parts:

| Feature | What it does |
|---|---|
| 🥕 **Recipe builder** | Add what's in your fridge with use-by dates. Get recipes that use the most of it, soonest-to-expire first, and see how much food you've saved from the bin. |
| 💪 **Diet planner** | Daily calorie and protein targets for losing fat while keeping or building muscle, with built-in safety limits, recipes ranked for your plan, and a weight trend. |
| 📷 **Calorie counter** | A food diary you fill by typing, from a recipe, by scanning a barcode, or from a photo of your plate (on-device computer vision). Add your own foods when one isn't listed. |

Also included: an encrypted **on-device account** with **offline recovery codes**, a **guide book**, a **feedback form**, and **light and dark themes**.

## Contents

- [Using the app](#using-the-app)
- [Installation](#installation)
- [Privacy](#privacy)
- [Notes and limits](#notes-and-limits)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [License](#license)
- [Credits](#credits)

## Using the app

No installation is needed: open the [live app](https://prakgov.github.io/RescueRecipeBuilder/) in a modern browser.

1. **Cook from your fridge.** Open **My Fridge**, add ingredients and their use-by dates, then open **Recipe Matches**. Pick a recipe, tick off the steps as you cook, and press **I cooked this** to log it under **Saved from Waste**.
2. **Plan your diet.** Open **Account**, create an account and **save your 8 recovery codes** somewhere safe. Turn on *Store my health data*, then fill in **Diet → My Plan**.
3. **Count calories.** In **Diet → Food Diary**, add food by name and grams, or use **Snap a meal** (photo) or **Scan a barcode**. If a food isn't listed, add it with **Food not listed? Add it** or under **My foods**. Weigh in under **Progress**; after two weeks the app may suggest adjusting your plan.
4. **Get help.** **Help → Guide book** explains every screen. **Help → Send feedback** drafts an email to us.
5. **Switch theme.** Use the ☀️/🌙 menu for *Light*, *Dark* or *Same as device*.

Forgot your password? **Account → Forgot password** and enter one of your recovery codes. Each code works once and is replaced with a new one.

More detail on every feature: [docs/FEATURES.md](docs/FEATURES.md).

## Installation

To run your own copy, you need [Node.js](https://nodejs.org/) 20 or newer (CI uses Node 24) and npm.

```bash
git clone https://github.com/prakgov/RescueRecipeBuilder.git
cd RescueRecipeBuilder
npm install
npm run dev        # open http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm test` | Run unit tests and BDD scenarios |
| `npm run lint` | Check the code with ESLint |
| `npm run build` | Build static files into `dist/` |
| `npm run preview` | Serve the build at http://localhost:4173 |

No API keys or environment variables are needed. The `dist/` folder can be hosted on any static host; this repository deploys it to GitHub Pages from `main`. See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for the project structure, testing and deployment.

## Privacy

- There is **no server of our own**. Your data stays in your browser.
- Account data (plan, diary, weigh-ins, permission choices) is **encrypted** on your device. Only your password or a recovery code can unlock it, so if you lose both, the data can't be recovered.
- *Keep me signed in* (on by default) keeps you signed in until you sign out or don't use the app for a week. Untick it on a shared device.
- Health data is stored only if you agree. Photos are analysed on your device and never uploaded.
- The app contacts TheMealDB for recipes, and Open Food Facts for barcodes **only if you allow it**. Feedback is sent by you, from your own mail app.

## Notes and limits

- FridgeSaver gives **general nutrition estimates, not medical advice**. Diet plans aren't offered to under-18s, during pregnancy or breastfeeding, with a history of eating disorders, or when underweight.
- Accounts are **per device**; there's no sync between devices yet.
- TheMealDB has about 300 recipes, so some fridges get few matches. If it can't be reached, a small offline sample is shown.
- Photo portions are estimates (shown with a range); pale food on a white plate is hard to measure, so check the grams.
- The feedback address is a placeholder (`feedback@example.com`) until a real inbox is set up.
- No CO₂ or money-saved claims are made: the app only counts ingredients you actually used.

## Documentation

| Document | What's in it |
|---|---|
| [docs/FEATURES.md](docs/FEATURES.md) | Every screen in detail, the recipe matching algorithm, screenshots, data sources |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | Tech stack, project structure, testing (BDD and browser smoke tests), deployment, contributing |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the app is put together, with diagrams |
| [docs/DESIGN-DIET.md](docs/DESIGN-DIET.md) | Design of the diet planner, calorie counter, accounts and password recovery |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Planned work: installable offline app, sign-in and sync |
| [docs/DESIGN.md](docs/DESIGN.md) | Full design for the planned full-stack version |
| [docs/TECHNICAL_OVERVIEW.md](docs/TECHNICAL_OVERVIEW.md), [docs/PROJECT_REPORT.md](docs/PROJECT_REPORT.md) | Course project write-ups |

## Contributing

Issues and pull requests are welcome. In short: one branch per issue, [Conventional Commits](https://www.conventionalcommits.org/), scenarios for behaviour changes, and `npm run lint && npm test && npm run build` passing. Details: [docs/DEVELOPMENT.md → Contributing](docs/DEVELOPMENT.md#contributing).

## License

Copyright (C) 2026 Prakirth Govardhanam

FridgeSaver is free software: you can redistribute it and/or modify it under the terms of the **GNU Affero General Public License, version 3 or (at your option) any later version** ([`LICENSE`](LICENSE)). It is distributed WITHOUT ANY WARRANTY; see the license for details.

If you run a modified version as a network service, the AGPL requires you to offer its users the corresponding source code. The app's footer links to this repository for that reason.

## Credits

- Recipes: [TheMealDB](https://www.themealdb.com/api.php) (free public test key).
- Nutrition: USDA FoodData Central SR Legacy (public domain), via [tempo-food-db](https://www.npmjs.com/package/tempo-food-db) by TempoLife (CC-BY-4.0).
- Barcode products: [Open Food Facts](https://world.openfoodfacts.org/) (Open Database License).
- Computer vision: [OpenCV.js](https://opencv.org/) (Apache 2.0).
- Built with React, Vite, React-Bootstrap, Recharts and date-fns.
