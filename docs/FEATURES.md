# FridgeSaver features

How each part of FridgeSaver works, screen by screen. For a short summary see the [README](../README.md); for help written for users, open the app's **Guide book** (`#/guide`).

> FridgeSaver gives general nutrition estimates, not medical advice.

## Contents

- [Screens at a glance](#screens-at-a-glance)
- [Home, guide book and feedback](#home-guide-book-and-feedback)
- [Recipe builder](#recipe-builder)
  - [The matching algorithm](#the-matching-algorithm)
- [Install and offline use](#install-and-offline-use)
- [Diet planner](#diet-planner)
- [Calorie counter](#calorie-counter)
- [Accounts and password recovery](#accounts-and-password-recovery)
- [Light and dark themes](#light-and-dark-themes)
- [Privacy](#privacy)
- [Known limits](#known-limits)
- [Data sources](#data-sources)

## Screens at a glance

| Route | Screen | Feature |
|---|---|---|
| `#/` | Home | Introduction |
| `#/fridge` | My Fridge | Recipe builder |
| `#/matches`, `#/matches/:mealId` | Recipe Matches, recipe details | Recipe builder |
| `#/saved` | Saved from Waste | Recipe builder |
| `#/plan` | My Plan | Diet planner |
| `#/progress` | Progress | Diet planner |
| `#/diet-recipes`, `#/diet-recipes/:mealId` | Diet Recipes | Diet planner |
| `#/diary` | Food Diary (with *Snap a meal* and *Scan a barcode*) | Calorie counter |
| `#/account` | Account (sign in, create, forgot password) | Accounts |
| `#/guide` | Guide book | Help |
| `#/feedback` | Send feedback | Help |

The menu is defined once in [`src/content/menu.js`](../src/content/menu.js); a test fails if a menu screen has no guide-book section.

## Home, guide book and feedback

| Home | Guide book | Send feedback |
|---|---|---|
| ![Home page with the three features](images/home/home.png) | ![Guide book open at the diet planner](images/home/guide.png) | ![Feedback form with a drafted email](images/home/feedback.png) |

- **Home** introduces the recipe builder, diet planner and calorie counter. Each card links to its screen and to its guide section (`#/guide#<section>`). Content: [`src/content/features.js`](../src/content/features.js).
- **Guide book** has step-by-step help for every screen, recovery codes and privacy, plus common questions. Content: [`src/content/guide.js`](../src/content/guide.js).
- **Send feedback** asks for a type (bug, idea, question, other), a message (up to 2,000 characters), an optional 1–5 rating and an optional reply address. There's no backend, so it drafts an email in your mail app to **`feedback@example.com`**, a placeholder until a real inbox exists (change `FEEDBACK_EMAIL` in [`src/lib/feedback.js`](../src/lib/feedback.js)). Page and browser details are added only if you tick the box; account and health data never are. If no mail app opens, the draft is shown with *Copy message* and *Open email again* buttons.

## Recipe builder

| My Fridge | Recipe Matches | Saved from Waste |
|---|---|---|
| ![My Fridge](images/report/fridge.png) | ![Recipe Matches](images/report/matches.png) | ![Saved from Waste](images/report/saved.png) |

- **My Fridge**: add ingredients (autocomplete from TheMealDB's ingredient list) with use-by dates. Items are sorted by date and marked *Use now*, *Use soon*, *Fresh* or *Expired*.
- **Recipe Matches**: recipes ranked by how many fridge items they use, with soon-to-expire items counting extra.
- **Recipe details**: used and missing ingredients, the instructions as a tickable step checklist (the original text is one click away), and **I cooked this**, which logs the meal and removes the used items.
- **Saved from Waste**: stat tiles, a chart of items rescued per day or week, the most-rescued items and the cooking log. No CO₂ or money-saved claims are made; the app only counts ingredients you actually used.

### The matching algorithm

Code: [`src/lib/matching.js`](../src/lib/matching.js), [`src/lib/expiry.js`](../src/lib/expiry.js). The free tier of TheMealDB can only filter by **one** ingredient, so multi-ingredient matching happens in the browser:

1. **Fan out**: call `filter.php?i=<item>` once per fridge item, in parallel.
2. **Merge and count**: key results by `idMeal` and record which fridge items each recipe matched (`rankRecipes`).
3. **Weight by expiry**: each matched item adds a weight: use now (≤ 2 days) = 3, use soon (3–5 days) = 2, expired = 2, fresh = 1. Sort by score, then match count, then name.
4. **Fetch details for the top few only**: `lookup.php?i=` runs for the top 6, to show the missing count while keeping API calls low.

Edge cases:
- An empty search returns `{ "meals": null }`, treated as `[]`, with a friendly message when nothing matches.
- If no recipe uses more than one item, a **closest matches** notice is shown.
- Responses are cached in `localStorage` for 24 hours, because the shared test key may be rate-limited.
- If TheMealDB can't be reached, the app uses a small **offline sample** ([`src/data/sampleMeals.js`](../src/data/sampleMeals.js)) and shows a banner.

## Install and offline use

- FridgeSaver can be **installed** from the browser and opens in its own window.
- After the first visit it **opens offline**, including screens you have not visited yet. Recipes and photos you have already seen stay available for up to 30 days.
- When a new version is ready, a message offers to **reload**; it never reloads by itself.
- Barcode lookups and the photo estimate (OpenCV) still need a connection.

## Diet planner

Requires an account with *Store my health data* turned on. Design and rationale: [DESIGN-DIET.md](DESIGN-DIET.md).

| My Plan | Progress | Diet Recipes |
|---|---|---|
| ![My Plan with targets](images/diet/02-plan.png) | ![Progress](images/diet/05-progress.png) | ![Diet Recipes](images/diet/06-diet-recipes.png) |

- **My Plan**: daily calorie and macro targets for losing fat while keeping or building muscle. Mifflin-St Jeor resting energy × activity, a 10–20 % deficit, and 1.6–2.2 g protein per kg.
- **Safety rules**: targets never go below resting energy; planned loss is capped at 1 % of body weight a week; no plan is offered to under-18s, during pregnancy or breastfeeding, with a history of eating disorders, or with a BMI under 18.5.
- **Progress**: weigh-ins and a weight chart. After two weeks, the trend is compared with the plan and a 100 kcal change may be **suggested**, never applied automatically.
- **Diet Recipes**: recipes ranked for one meal of your plan by protein fit, calorie fit, fridge use and how confident the estimate is, with *High protein* and *Fits what's left today* filters. Recipe nutrition comes from parsing each ingredient's measure ("2 tbsp", "1/2 cup") into grams.

## Calorie counter

| Food Diary | Snap a meal |
|---|---|
| ![Food Diary](images/diet/04-diary.png) | ![Photo estimate with the plate outlined](images/diet/03-snap-meal.png) |

- **Food Diary**: log food by hand (USDA values fill in from the grams), from a recipe, a barcode or a photo, with daily totals against your targets.
- **Snap a meal (computer vision)**: [OpenCV.js](https://docs.opencv.org/4.x/d5/d10/tutorial_js_root.html) loads on first use (about 10 MB). It fits an ellipse to the plate, which gives the scale (from the plate size you enter) and the camera tilt, then finds the food by its colour difference from the plate's rim. Area × typical depth × density gives grams, shown as a ±30 % range for you to confirm. Photos never leave the device. Code: [`src/lib/camera/portion.js`](../src/lib/camera/portion.js).
- **Your own foods**: if a food isn't in the list, *Food not listed? Add it* in Snap a meal (or *+ Add a food* under **My foods** on the diary) saves its calories and macros per 100 g and how it sits on a plate (heaped, flat, chunky or leafy, which sets the depth and density for the photo estimate). It is chosen at once, appears under *My foods* in the photo list, and is used when you type its name in the diary. Names can't clash with built-in foods; calories must be 0–900 and macros 0–100 g with a total of at most 100 g. Your foods are stored in your encrypted account. Editing or removing one leaves meals already logged unchanged. Code: [`src/lib/nutrition/customFoods.js`](../src/lib/nutrition/customFoods.js); scenarios: [`features/custom-foods.feature`](../features/custom-foods.feature).
- **Scan a barcode**: read with the browser's `BarcodeDetector` where available (otherwise typed), and looked up in [Open Food Facts](https://world.openfoodfacts.org/) only if you turn online lookup on.
- **Camera permission**: the app's own setting (*ask*, *allowed*, *never*) is checked first; the browser always asks for its own permission on top.

## Accounts and password recovery

![Recovery codes shown once after creating an account](images/account/recovery-codes.png)

- Accounts live **on this device only**. The plan, diary, weigh-ins and permission choices are encrypted with AES-GCM; keys come from PBKDF2-SHA-256 (600,000 rounds for passwords).
- **Permission choices** saved per account: store health data (turning it off deletes it), camera use, and online barcode lookup.
- **Recovery codes**: a new account gets **8 one-time codes** (`XXXX-XXXX-XXXX-XXXX`, 80 bits each), shown once to copy or download. If you forget your password, *Forgot password* takes your name, a code and a new password. Your data is kept, the used code is deleted and **one fresh code replaces it**, so you always have 8. Codes are accepted in any case, with or without dashes. A wrong code or a weak new password changes nothing and doesn't use up the code. While signed in, you can make a new set; the old set stops working.
- **Keep me signed in**: ticked by default when you sign in or create an account. The device remembers you until you sign out or **a week passes without using the app**; then it signs you out and says why. Untick it on a shared device, or turn it off later with the switch in Account. The key that reopens the account is a non-extractable browser key kept in IndexedDB, so your password and readable keys are never stored. Details: [DESIGN-DIET.md → Keep me signed in](DESIGN-DIET.md#keep-me-signed-in).
- **How it works**: a random data key encrypts the account; copies of that key are wrapped by your password and by each code. Details and a diagram: [DESIGN-DIET.md → Password recovery](DESIGN-DIET.md#password-recovery). Accounts created before recovery codes existed get codes at their next sign-in.

## Light and dark themes

| Dark | Light |
|---|---|
| ![Saved from Waste in dark mode](images/theme/dark-saved.png) | ![Saved from Waste in light mode](images/theme/light-saved.png) |

- The 🌙/☀️ menu in the navbar offers *Light*, *Dark* and *Same as device* (the default), remembered on this device (`fs-theme`).
- A small script in `index.html` applies the theme before the first paint, so dark mode doesn't flash white.
- Colours use Bootstrap's `data-bs-theme` plus tokens in [`src/index.css`](../src/index.css). Chart colours come from [`src/lib/theme.js`](../src/lib/theme.js) and are tested for WCAG contrast in both themes (labels ≥ 4.5:1, bars and lines ≥ 3:1).

## Privacy

- Fridge items, the cooking log and the theme choice are stored in this browser (`localStorage`).
- Account data is encrypted; only your password or a recovery code can unlock it, so a lost password **and** lost codes means the data can't be recovered.
- With *Keep me signed in*, anyone who can open this browser within the week can open the account, so untick it on shared devices.
- Health data is stored only after you agree.
- Photos are analysed on the device and never uploaded.
- Network requests: recipe searches to TheMealDB, and barcode numbers to Open Food Facts only if you allow it. Feedback is sent by you, from your own mail app.
- Clearing the browser's site data deletes everything, including accounts.

## Known limits

- TheMealDB has a small curated set (~300 recipes), so some fridges get few matches.
- TheMealDB has no serving counts, so recipes are assumed to serve 4.
- Pale food on a white plate is hard to separate by colour; correct the grams if needed.
- Accounts are per device; there's no sync yet (see the [roadmap](ROADMAP.md)).

## Data sources

| Source | Used for | Terms |
|---|---|---|
| [TheMealDB](https://www.themealdb.com/api.php) | Recipes and ingredient list (public test key `1`) | Free API, test key for development and education |
| USDA FoodData Central SR Legacy, via [tempo-food-db](https://www.npmjs.com/package/tempo-food-db) by TempoLife | Nutrition for 120 common ingredients ([`scripts/build-nutrition.mjs`](../scripts/build-nutrition.mjs)) | USDA data is public domain; dataset CC-BY-4.0 |
| [Open Food Facts](https://world.openfoodfacts.org/) | Barcode lookups (opt-in) | Open Database License |
| [OpenCV.js](https://opencv.org/) (`@techstark/opencv-js`) | Plate and food detection | Apache 2.0 |
