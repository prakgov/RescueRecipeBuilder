---
type: hld
project: FridgeSaver
feature: diet-plan-calorie-vision
status: implemented
date: 2026-12-20
tags: [design, hld]
---
# HLD: Diet planning, diet recipes and camera calorie counter

> **Built and merged into `main`** on 2026-12-21 ([PR #13](https://github.com/prakgov/RescueRecipeBuilder/pull/13)), except the AI food classifier and the accuracy study on real meals. See [Implementation status](#implementation-status) for what's done and where the build differs from this design. This is the high-level design for a FridgeSaver upgrade. It builds on the current app and on the full-stack plan in [DESIGN.md](DESIGN.md), but doesn't need that plan's backend to ship.
>
> FridgeSaver gives general nutrition estimates, not medical advice. The safety rules in this design are part of the feature, not an add-on.

## Contents

- [Goal and scope](#goal-and-scope)
- [Current state (explored)](#current-state-explored)
- [Components](#components)
- [Structure and data flow](#structure-and-data-flow)
- [Diet targets](#diet-targets)
- [Diet recipes](#diet-recipes)
- [Camera calorie counter](#camera-calorie-counter)
  - [Your own foods](#your-own-foods)
- [Accounts and permission preferences](#accounts-and-permission-preferences)
  - [Password recovery](#password-recovery)
  - [Keep me signed in](#keep-me-signed-in)
- [Key interactions](#key-interactions)
- [Interfaces and data](#interfaces-and-data)
- [Safety, privacy and licensing](#safety-privacy-and-licensing)
- [File-level change plan](#file-level-change-plan)
- [Delivery phases](#delivery-phases)
- [Risks and open questions](#risks-and-open-questions)
- [Implementation status](#implementation-status)
  - [Planned calorie-counter patch](#planned-calorie-counter-patch)
- [Related](#related)
- [Changelog](#changelog)

## Goal and scope

**Goals**
1. **Diet planning for fat loss with muscle gain** (body recomposition): from a short profile, calculate daily calorie and macro targets (protein, fat, carbs) and track progress against them.
2. **Diet recipes:** estimate calories and macros for TheMealDB recipes and rank them by how well they fit the user's targets, while still favouring recipes that use expiring fridge items.
3. **Camera calorie counter:** with the user's permission, estimate a meal's calories from the phone camera using on-device computer vision (OpenCV.js plus a small food classifier). A barcode scanner covers packaged food, where it is far more accurate.
4. **Accounts:** a user can create an account and sign in to save their diet plan, food diary, weigh-ins and **permission preferences** (camera, health data, online barcode lookup), and track progress over time. See [Accounts and permission preferences](#accounts-and-permission-preferences).

**Non-goals**
- Medical or clinical nutrition advice, meal plans for health conditions, or anything for under-18s.
- Training or workout plans. The app reminds users that muscle gain needs resistance training, but doesn't program it.
- Sending meal photos to a server or cloud AI service.
- Exact calorie counts from a photo. Single-image estimates are approximations, and the design treats them that way.

**Constraints**
- **Stays a static site:** everything runs in the browser, like today. No API keys can ship in the bundle, so any keyed data source is used only at build time.
- **Free and open data only:** USDA FoodData Central (public domain, CC0), Open Food Facts (ODbL) and TheMealDB's free test key.
- **Phone-friendly:** computer-vision code and the model are downloaded only when the camera screen opens, and the work runs off the main thread.

## Current state (explored)

| Area | Today | What the upgrade needs |
|---|---|---|
| Recipes | TheMealDB search and details, with no nutrition data | A nutrition source and a way to turn "2 cloves" or "200g" into grams |
| State | `FridgeContext` → `localStorage` (`fs-fridge`, `fs-log`) | New profile, targets, food diary and weigh-ins, kept on the device |
| Cooking log | "I cooked this" logs rescued items | Can also log servings to the food diary |
| Logic | Pure, unit-tested modules in `src/lib/` | Same pattern for targets, measures, nutrition and ranking |
| Hosting | Static GitHub Pages build | Works as-is; the PWA phase in [DESIGN.md](DESIGN.md) would cache the large camera assets |
| Dependencies | React, React-Bootstrap, Router, Recharts, date-fns, react-hot-toast | Adds OpenCV.js, ONNX Runtime Web and a barcode decoder, loaded only on the camera screen |

## Components

| Component | Responsibility | Owns (data/state) |
|---|---|---|
| Profile and targets engine | Calculate BMR, daily energy use, calorie and macro targets; apply safety limits | Profile, targets |
| Food diary | Log foods and meals from recipes, barcodes, photos or manual entry; daily totals | Diary entries, weigh-ins |
| Nutrition database (static) | Calories and macros per 100 g, plus gram weights for household measures, for about 600 ingredient names | Bundled JSON from USDA FoodData Central |
| Measure parser | Turn TheMealDB measures ("1 tbsp", "2 cloves", "200g") into grams | Unit and default-weight tables |
| Recipe nutrition estimator | Estimate per-serving calories and macros for a recipe, with a confidence score | Precomputed recipe nutrition JSON |
| Diet recipe ranker | Score recipes by fit to the meal's calorie budget, protein per calorie and fridge/expiry match | Nothing (pure function) |
| Camera module (lazy-loaded) | Camera permission, capture, barcode scan, photo pipeline in a Web Worker | Frames in memory only |
| Vision worker | OpenCV.js scale, segmentation and area; ONNX food classifier | Loaded model and OpenCV runtime |

## Structure and data flow

The diet features run in the browser like the rest of the app. The heavy camera code sits behind a lazy-loaded module and a Web Worker, so it only costs download time and memory for people who open the camera screen.

```mermaid
flowchart LR
  U([User]) --> UI[Plan, Diary, Diet Recipes, Snap screens]
  UI <-->|profile, targets, entries| ST[(Device storage)]
  UI -->|targets + fridge| RK[Diet recipe ranker]
  RK -->|recipe macros| NUT[(Nutrition + recipe macro JSON)]
  RK -->|recipe text| MDB[TheMealDB API]
  UI -->|frames, after permission| CAM[Camera module]
  CAM -->|photo| VW[Vision worker: OpenCV.js + ONNX model]
  CAM -->|barcode| OFF[Open Food Facts API]
```

The nutrition data is prepared at build time, so no API key or rate limit affects users:

```mermaid
flowchart LR
  FDC[USDA FoodData Central bulk download] -->|nutrients + gram weights| B[Build script]
  MI[TheMealDB ingredient list + recipes] -->|names, measures| B
  B -->|about 600 ingredients| NJ[(nutrition.json)]
  B -->|IDs + per-serving macros only| RJ[(recipe-macros.json)]
  NJ --> APP[App bundle]
  RJ --> APP
```

## Diet targets

The targets engine is a pure module with unit tests, following the existing `src/lib/` pattern. All numbers below are app defaults the user can see and adjust within safe limits.

| Step | Method | Default |
|---|---|---|
| Resting energy (BMR) | Mifflin-St Jeor equation from sex, age, height, weight | — |
| Daily energy use (TDEE) | BMR × activity factor | 1.2 (sedentary) to 1.725 (very active) |
| Calorie target | TDEE minus a moderate deficit | 15% below TDEE (range 10–20%) |
| Protein | Grams per kg of body weight; needs resistance training to support muscle gain | 1.8 g/kg (range 1.6–2.2 g/kg) |
| Fat | Share of calories, with a minimum | 25% of calories, at least 0.6 g/kg |
| Carbs | Whatever calories remain | — |
| Per meal | Daily target split across the user's meals | 3 meals + optional snack |

**Safety limits** (applied by the engine, not just shown in the UI):
- The calorie target never goes below the estimated BMR.
- Planned weight loss is capped at 1% of body weight per week; the default aims for about 0.5%.
- Profile setup requires age 18+ and screens out pregnancy, breastfeeding and a history of eating disorders, pointing those users to a professional instead.

**Adaptive targets (later phase):** after two or more weeks of weigh-ins and diary entries, the app compares the real weight trend with the expected one and suggests (never silently applies) a small calorie adjustment.

## Diet recipes

TheMealDB has no nutrition data, so FridgeSaver estimates it:

1. **Parse each measure into grams.** Units (g, kg, ml, tbsp, tsp, cup, oz, lb) convert directly. Count units ("2 cloves", "1 large onion") use gram weights from USDA's household portion data. Vague amounts ("to taste", "pinch") count as zero and lower the confidence score.
2. **Look up nutrients per 100 g** for each ingredient in the bundled table.
3. **Sum the recipe and divide by servings.** TheMealDB doesn't list servings, so the estimate assumes 4 by default, and the user can change it in the recipe modal.
4. **Confidence score:** the share of the recipe's weight that was matched and parsed. Low-confidence recipes are marked "rough estimate".

To avoid one API call per recipe on the user's device, a build script precomputes per-serving macros for TheMealDB's whole recipe set (about 300 recipes). The app stores only recipe IDs and the computed numbers, and still fetches the recipe text live.

**Ranking** combines three things:
- **Calorie fit:** how close a serving is to the meal's calorie budget.
- **Protein density:** grams of protein per 100 kcal (higher is better for recomposition).
- **Fridge score:** today's expiry-weighted match score, so "use it up" still counts.

Filters: high protein (for example, at least 30 g per serving), under the meal's calorie budget, and "uses my fridge".

## Camera calorie counter

### Two ways in

| Path | How | Accuracy |
|---|---|---|
| **Barcode** (packaged food) | Built-in `BarcodeDetector` where the browser has it, otherwise a WebAssembly decoder (ZXing). Looks up the product on Open Food Facts. | Good: uses the label's nutrition data |
| **Photo** (plated meal) | On-device OpenCV.js pipeline plus a small food classifier. The user confirms each item and its amount. | Rough: shown as a range |

### Photo pipeline

All steps run in a Web Worker. Frames stay in memory and are discarded after the estimate.

```mermaid
flowchart LR
  F[Still frame] -->|resize, normalise light| P[Preprocess]
  P -->|plate ellipse or reference card| S[Scale: pixels per cm]
  P -->|GrabCut + colour clustering| G[Food regions]
  G -->|crops| C[Classifier: top-3 labels]
  S -->|cm²| A[Area per region]
  C --> E[Grams = area × depth × density]
  A --> E
  E -->|editable estimate + range| R[User confirms]
```

| Stage | Technique (OpenCV.js unless noted) | Why |
|---|---|---|
| Preprocess | Resize to about 640 px, grey-world white balance, light blur | Consistent colour and fast processing |
| Scale | Canny edges + `findContours` + `fitEllipse` to find the plate (user sets plate diameter, default 26 cm). Fallback: a bank-card-sized reference card (85.6 × 54 mm) next to the plate. The ellipse's shape also corrects for camera tilt. | A photo has no size information without a known object |
| Segmentation | GrabCut seeded inside the plate, then k-means colour clustering in Lab colour space and watershed to split touching foods. The user can tap to merge or split regions. | Separates each food so it can be named and measured |
| Classification | Small CNN (MobileNetV3 or EfficientNet-Lite class) in ONNX Runtime Web, WebGPU when available, otherwise WebAssembly | Classic OpenCV can find regions but can't reliably say what food they are |
| Portion | Region area (cm²) × typical depth for that food (cm) × density (g/cm³), from a small table | One photo can't measure volume, so this uses typical values |
| Calories | Grams × nutrients per 100 g from the bundled table | Same data as the recipe estimates |

**Honesty in the UI:** the result is shown as a range (for example "420–560 kcal"), each item is editable, and nothing is logged until the user confirms it. Research shows that portion size from a single image is fundamentally ambiguous, so the app never presents a photo estimate as exact.

**Model:** the first camera release can ship without a classifier: the user picks the food from a searchable list, and OpenCV still does scale, regions and grams. The classifier comes in a later phase, once a dataset with a suitable licence is chosen (see Risks).

### Your own foods

Added 2026-12-21. Without a classifier the user names the food, so a meal the table doesn't list would get the wrong calories. Users can add their own foods, which the photo estimate and the diary then treat like built-in ones.

| Decision | Choice | Why |
|---|---|---|
| Where they live | `customFoods` in the account data, encrypted with the rest | They describe what the user eats, so they get the same protection as the diary |
| What is asked | Name, kcal and macros per 100 g, and a plate shape | Matches the bundled table, so the same estimate code works |
| Plate shape | heap, flat, chunky or leafy, mapped to the existing depth and density table in `portion.js` | One photo can't measure height; a shape the user picks beats guessing |
| Name clashes | Refused if the name matches a built-in food, an alias or another of their foods | Keeps typed diary lookups unambiguous |
| Limits | kcal 0–900, each macro 0–100 g, macros total at most 100 g | Physically possible values only (fat is about 900 kcal per 100 g) |
| Editing or removing | Changes future lookups only | Logged meals keep the numbers they were logged with |

```mermaid
flowchart LR
  S[Snap a meal: food not listed] -->|name, kcal, macros, shape| V[addCustomFood: validate]
  M[My foods card] --> V
  V -->|encrypted save| A[(Account data: customFoods)]
  A --> T[foodTableWith: built-in + custom]
  T -->|shape gives depth and density| P[Photo estimate]
  T -->|name lookup| D[Typed diary entry]
```

## Accounts and permission preferences

Added after approval (2026-12-20): users create an account to save their plan and track progress, and the account also stores their permission preferences.

**First release: accounts on this device.** The app is still a static site, so the first account system runs entirely in the browser:

| Part | How |
|---|---|
| Create account | Display name, email (used only as the sign-in name) and a password of at least 8 characters |
| Password check | PBKDF2-SHA-256 with a random salt (Web Crypto API); only the salt and a verifier are stored, never the password |
| Data protection | Each account's data (profile, plan, diary, weigh-ins, permission preferences) is encrypted with AES-GCM using a random data key. The data key is stored only in encrypted ("wrapped") copies: one by a key derived from the password, one by each recovery code. Another person using the same browser can't read it |
| Session | The key stays in memory for the open tab. With "Keep me signed in" (on by default) the device reopens it until the user signs out or a week passes without use; see [Keep me signed in](#keep-me-signed-in). Otherwise closing the tab locks the data again |
| Forgotten password | Recover with one of 8 offline recovery codes and set a new password; see [Password recovery](#password-recovery) |

### Password recovery

Added 2026-12-21 ([issue #14](https://github.com/prakgov/RescueRecipeBuilder/issues/14)).

| Part | How |
|---|---|
| Codes | 8 one-time codes per account, 16 characters of Crockford base32 (80 random bits), shown as `XXXX-XXXX-XXXX-XXXX`. Case, dashes, spaces and look-alike letters (O, I, L) don't matter |
| Shown once | When the account is made (or upgraded); the user must tick "I've saved these" and can copy or download them |
| Stored | Never in readable form: each code slot keeps a salt, a short SHA-256 tag to find the slot, and the data key wrapped by a PBKDF2 key from the code (100,000 rounds; codes carry far more entropy than passwords) |
| Recover | Account name + one code + a new password. The code unwraps the data key, the new password wraps it again, and the data itself is untouched |
| Replenish | The used code's slot is removed and a fresh code is added in its place, shown once, so 8 stay available |
| New set | From Account while signed in; all old codes stop working |
| Failures | A wrong name or wrong code gives the same answer. A too-short new password is refused before anything is written, so it never uses up a code |
| Older accounts | Version 1 accounts (data key made straight from the password) move to the new format at their next sign-in and get codes then |

```mermaid
flowchart LR
  P[Password] -->|PBKDF2| KP[Password key]
  C1[Recovery code 1] -->|PBKDF2| K1[Code key 1]
  C8[Recovery code ... 8] -->|PBKDF2| K8[Code key 8]
  KP -->|unwraps| DK[(Random data key)]
  K1 -->|unwraps| DK
  K8 -->|unwraps| DK
  DK -->|AES-GCM| D[Plan, diary, weigh-ins, preferences]
```

### Keep me signed in

Added 2026-12-21 ([issue #23](https://github.com/prakgov/RescueRecipeBuilder/issues/23)).

| Part | How |
|---|---|
| Choice | "Keep me signed in on this device" on sign-in and account creation, ticked by default with a note to untick it on shared devices; a switch in Account turns it on or off later |
| Device key | A random AES-GCM key made with `extractable: false` and kept in IndexedDB (`fridgesaver-keys`). The browser can use it, but no script can read its bytes, so it can't be copied out of the page |
| Stored in `localStorage` | `fs-remembered`: the account name, the data key wrapped by the device key, and when the app was last used. No password, no readable data key |
| Reopening | On start, the device key unwraps the data key and the account opens without the password |
| Activity | Opening the app, clicks and key presses (recorded at most once a minute) move "last used" forward |
| Expiry | After **7 days** without use, the remembered sign-in is deleted (both the `localStorage` entry and the device key) and the user is told why. A tab left open for a week signs out when the user comes back to it |
| Forgetting | Signing out, turning the switch off, deleting the account, or recovering its password on this device |
| Fallback | Without IndexedDB (some private windows) the app says it can't keep the user signed in and works as before |
| Trade-off | Anyone who can open this browser profile within the week can open the account, as with any "remember me". That is why it can be turned off and why shared devices should untick it |

```mermaid
flowchart LR
  DEV[Device key<br/>non-extractable, IndexedDB] -->|unwraps| W[Wrapped data key<br/>localStorage, with last-used time]
  W --> DK[(Data key)]
  DK -->|AES-GCM| D[Account data]
  T{{Unused for 7 days?<br/>Signed out? Password recovered?}} -.->|yes: delete both| DEV
```

**Permission preferences saved with the account**

| Preference | Default | Effect |
|---|---|---|
| Health data | Off until accepted at setup | Required to save a diet plan, diary or weigh-ins |
| Camera | "Ask each time" | "Ask each time", "Allowed" (open the camera straight away; the browser may still ask) or "Never" (hide the camera and offer photo upload or manual entry) |
| Online barcode lookup | Off | When on, scanned barcodes are sent to Open Food Facts to look up the product; when off, the user types nutrition in by hand |

The browser's own camera permission always has the final say: the saved preference only decides whether FridgeSaver asks.

**Later: cloud accounts.** The account code talks to storage through one small interface (`create`, `signIn`, `load`, `save`, `delete`), so the cloud backend from [DESIGN.md](DESIGN.md) (Azure Static Web Apps sign-in + Functions + Azure SQL) can replace the device store without changing the screens. Cross-device sync needs that backend and the user's Azure set-up.

## Key interactions

Happy path: snap a meal, confirm and log it. Failure paths: camera permission denied, and the plate can't be found for scale.

```mermaid
sequenceDiagram
  actor U as User
  participant S as Snap screen
  participant W as Vision worker
  participant D as Food diary
  U->>S: tap "Snap a meal"
  S->>U: browser asks for camera permission
  alt permission granted
    U->>S: capture photo
    S->>W: still frame + plate diameter
    alt plate or reference card found
      W-->>S: regions with labels, grams and kcal ranges
      S->>U: editable estimate
      U->>S: confirm or edit items
      S->>D: save entry (source: photo)
    else no scale found
      W-->>S: no plate or card detected
      S->>U: ask for a reference card, or enter grams by hand
    end
  else permission denied
    S->>U: explain, offer photo upload or manual entry
  end
```

## Interfaces and data

**Storage** (on the device; `localStorage` at first, IndexedDB once the PWA phase lands)

| Key / store | Shape |
|---|---|
| `fs-profile` | `{ sex, birthYear, heightCm, weightKg, activity, goal: "recomp", mealsPerDay, plateDiameterCm, consents: { health, camera } }` |
| `fs-targets` | `{ kcal, proteinG, fatG, carbsG, perMeal: {...}, method: "mifflin-st-jeor", computedAt }` |
| `fs-diary` | `[{ id, date, meal, source: "recipe" \| "barcode" \| "photo" \| "manual", items: [{ name, grams, kcal, proteinG, fatG, carbsG, kcalRange? }] }]` |
| `fs-weights` | `[{ date, kg }]` |

**Static data** (built at build time, shipped with the app)

| File | Shape | Source |
|---|---|---|
| `src/data/nutrition.json` | `{ "<ingredient>": { per100g: { kcal, protein, fat, carbs }, portions: { "<unit>": grams }, density?, typicalDepthCm? } }` | USDA FoodData Central (CC0) |
| `src/data/recipe-macros.json` | `{ "<idMeal>": { servings, perServing: { kcal, protein, fat, carbs }, confidence } }` | Computed from TheMealDB recipes |

**External calls (from the browser)**
- TheMealDB: unchanged.
- Open Food Facts: `GET /api/v2/product/{barcode}` with a descriptive `User-Agent` and attribution, cached on the device.

**If cloud sync from [DESIGN.md](DESIGN.md) is built later:** add `profiles`, `diary_entries` and `weigh_ins` tables scoped by `user_id`. Health data syncs only with separate, explicit consent.

## Safety, privacy and licensing

| Area | Rule |
|---|---|
| Medical | Clear "not medical advice" notice on setup; 18+ only; screen out pregnancy, breastfeeding and eating-disorder history; calorie floor at BMR; 1%-per-week loss cap; neutral wording (no "good" or "bad" foods) |
| Camera | Permission asked only after the user taps the camera button; a clear explanation first; works over HTTPS (GitHub Pages is HTTPS); a file-upload fallback (`capture="environment"`) for browsers that block live video |
| Photos | Processed on the device only; never uploaded or stored unless the user chooses to save one |
| Health data | Kept on the device by default; easy "delete all my data" button; no analytics on it |
| USDA FoodData Central | Public domain (CC0); credit it in the app's About section |
| Open Food Facts | ODbL: credit it, and keep any derived product database under the same licence; product images are CC BY-SA |
| TheMealDB | Store only recipe IDs and computed numbers, not their recipe text |
| Food photo datasets | Food-101 images are for research use only; any model trained for the app needs a dataset whose licence allows it (open question) |
| App licence | All of the above is compatible with the project's AGPL-3.0-or-later licence |

## File-level change plan

| Phase | Files | Change |
|---|---|---|
| A. Targets + diary | `src/lib/nutrition/targets.js` (+ tests) | BMR, TDEE, calorie and macro targets, safety limits |
| | `src/context/HealthContext.jsx` | Profile, targets, diary, weigh-ins with device storage |
| | `src/pages/PlanPage.jsx`, `DiaryPage.jsx`, `App.jsx` | Setup flow with safety screening; targets view; daily diary with progress rings |
| B. Diet recipes | `scripts/build-nutrition-db.mjs`, `scripts/build-recipe-macros.mjs` | Build-time data preparation (run by hand, output committed) |
| | `src/data/nutrition.json`, `src/data/recipe-macros.json` | Generated data |
| | `src/lib/nutrition/measures.js`, `estimate.js`, `rank.js` (+ tests) | Measure parsing, recipe estimates, diet ranking |
| | `src/pages/DietRecipesPage.jsx`, `RecipeModal.jsx` | Diet recipe list and filters; macros, servings and "log to diary" in the modal |
| C. Barcode | `src/camera/CameraView.jsx`, `src/camera/barcode.js`, `src/api/openfoodfacts.js` | Permission flow, barcode scan with fallback decoder, product lookup |
| D. Photo v1 | `src/camera/vision.worker.js`, `src/camera/pipeline/*.js`, `src/data/food-geometry.json` | OpenCV.js scale, segmentation, area and grams; user picks food labels |
| | `src/pages/SnapPage.jsx` | Snap screen with editable estimate |
| E. Classifier | `ml/` (training notebook, export script), `public/models/food.onnx`, `src/camera/classify.js` | Train and evaluate a small food classifier; ONNX Runtime Web inference |
| F. Progress | `src/pages/ProgressPage.jsx`, `src/lib/nutrition/adaptive.js` (+ tests) | Weight trend chart; suggested target adjustments |
| All | `docs/ARCHITECTURE.md`, `README.md`, `docs/TECHNICAL_OVERVIEW.md` | Document the new features and their limits |

## Delivery phases

| Phase | Outcome | Rough effort | Depends on |
|---|---|---|---|
| A. Targets + diary | Profile setup with safety screening; daily targets; manual food diary | 3–4 days | — |
| B. Diet recipes | Recipe calorie and macro estimates; Diet Recipes screen; log meals from recipes | 4–6 days | A |
| C. Barcode | Scan packaged food and log it | 2 days | A |
| D. Photo v1 | Camera estimate with OpenCV.js scale, regions and grams; user names each food | 5–7 days | A, B (nutrition table) |
| E. Classifier | Automatic food suggestions from a trained model; measured accuracy | 1–2 weeks | D, a licensed dataset |
| F. Progress | Weight trend and suggested target adjustments | 2–3 days | A |

The PWA phase from [DESIGN.md](DESIGN.md) is recommended before D, so OpenCV.js (several MB of WebAssembly) and the model download once and are then cached.

**Measuring the camera's accuracy (phase D and E):** weigh 30–50 home meals on a kitchen scale, photograph them, and compare the app's estimates with the true values (mean absolute percentage error for grams and for calories). Publish the result in the docs, as the project already does with its "Honest measurement" section.

## Risks and open questions

- **Photo estimates are inaccurate:** volume from one photo is ill-posed, and mixed or hidden foods (stews, sauces, rice under curry) are hard. → Show ranges, require confirmation, offer barcode and manual entry, and publish measured error.
- **Unsafe diet use:** calorie targets can harm some people. → Hard limits in the engine, screening at setup, neutral language, and pointing people to professionals; reviewed before release.
- **Download size and speed on phones:** OpenCV.js WebAssembly is several MB, plus the model. → Load only on the Snap screen, use a reduced OpenCV build, run in a Web Worker, cache with the service worker.
- **Barcode support varies:** `BarcodeDetector` is missing in Safari and Firefox. → Feature-detect it and fall back to a WebAssembly decoder.
- **Classifier training data licence:** Food-101 images are for research use only. → **You decide**: ship without a classifier, find a permissively licensed food dataset, or train on photos you take yourself.
- **Recipe servings unknown:** TheMealDB has no servings field. → Default to 4, let the user change it, show a confidence score.
- **Ingredient matching gaps:** some TheMealDB ingredients won't map cleanly to USDA foods. → Hand-checked mapping for the most common ingredients; unmapped ones lower the confidence score.
- **Scope vs FridgeSaver's identity:** the app moves from "waste less food" towards fitness. → **You decide**: keep it inside FridgeSaver (recommended: "use it up" and "eat to your targets" work well together) or make a separate app.
- **Where users are:** health data rules (for example GDPR in the EU) matter if sync is added later. → Device-only storage by default; revisit before any sync.

## Implementation status

Built and merged into `main` on 2026-12-21, test-first with Gherkin scenarios in `features/`: the diet planner, camera counter and accounts in [PR #13](https://github.com/prakgov/RescueRecipeBuilder/pull/13), password recovery in [PR #17](https://github.com/prakgov/RescueRecipeBuilder/pull/17), "Keep me signed in" in [PR #25](https://github.com/prakgov/RescueRecipeBuilder/pull/25) and your own foods in [PR #26](https://github.com/prakgov/RescueRecipeBuilder/pull/26).

| Area | Status | Where |
|---|---|---|
| Targets and safety rules | Done | `src/lib/nutrition/targets.js`, `features/diet-targets.feature` |
| Accounts, encryption, permission preferences | Done | `src/lib/accounts/`, `features/accounts.feature` |
| Diary, progress, suggested adjustment | Done | `src/lib/nutrition/diary.js`, `adaptive.js`, `features/diary-progress.feature` |
| Nutrition table, measure parser, recipe estimates | Done | `scripts/build-nutrition.mjs`, `src/lib/nutrition/measures.js`, `recipeNutrition.js`, `features/recipe-nutrition.feature` |
| Diet ranking | Done | `src/lib/nutrition/dietRanking.js`, `features/diet-recipes.feature` |
| Camera flow, barcode, Open Food Facts, portion geometry | Done | `src/lib/camera/`, `features/camera.feature` |
| OpenCV plate and food detection | Done, checked on synthetic photos | `src/lib/camera/opencv.js`, `scripts/verify-opencv.cjs` |
| Your own foods | Done | `src/lib/nutrition/customFoods.js`, `src/components/{CustomFoodForm,MyFoods}.jsx`, `features/custom-foods.feature`, `scripts/smoke-custom-foods.cjs` |
| Screens | Done | `src/pages/{Account,Plan,Diary,Progress,DietRecipes}Page.jsx`, `src/components/SnapMealModal.jsx` |
| AI food classifier (phase E) | Not started | Food-101 is research-only; needs a licensed dataset |
| Accuracy study on real meals | Not started | Needs 30–50 weighed home meals |

**Where the build differs from the design:**

- **Nutrition source:** the USDA SR Legacy rows come from the `tempo-food-db` dataset (CC-BY-4.0, TempoLife), because the USDA download hosts weren't reachable from the build environment. It has no household portions, so gram weights and densities are a curated table (`scripts/nutrition-sources.mjs`).
- **Food mask:** GrabCut was tried first, but with bare plate filling most of its seed region it learned the plate's colour as food. The build instead measures the plate's colour on its rim and marks clearly different pixels (Lab distance) as food, cleaned up with morphology. On a synthetic photo, the plate measured within 1 % and the food area within 1 %.
- **OpenCV.js** loads from jsDelivr (`@techstark/opencv-js@4.10.0-release.1`, Apache-2.0), not docs.opencv.org.
- **BDD runner:** a small Gherkin runner on Vitest (`features/support/gherkin.js`) instead of a Cucumber package, so no new dependencies were added. UI behaviour is checked by `scripts/smoke-diet.cjs` in headless Chromium (12 Given/When/Then steps).
- **Servings:** TheMealDB has no serving counts; recipes are assumed to serve 4.

### Planned calorie-counter patch

Designed above but not built yet. Planned as a follow-up patch to the existing calorie counter.

- [ ] **Web Worker:** run the photo analysis off the main thread. Today it runs on the page itself, which can pause the screen while it works.
- [ ] **Bank-card scale:** use a bank-card-sized reference card when no plate is found. Today the app asks the user to enter the grams.
- [ ] **Backup barcode decoder (ZXing):** scan in browsers without `BarcodeDetector`. Today the user types the barcode number.

## Related

- [DESIGN.md](DESIGN.md): full-stack plan (PWA, Azure backend, sync)
- [ARCHITECTURE.md](ARCHITECTURE.md): current architecture
- ADRs to write: nutrition data source (bundled USDA vs a keyed API), in-browser model runtime (ONNX Runtime Web vs TensorFlow.js), classifier training data
- LLDs to write: measure parser and recipe estimator; vision worker pipeline

## Changelog

- 2026-12-20: created (draft)
- 2026-12-20: approved; added accounts that save the diet plan, progress and permission preferences
- 2026-12-21: built on `feat/diet-planner`; added implementation status and the differences from this design
- 2026-12-21: added your own foods for the photo estimate and the diary
- 2026-12-21: added password recovery with offline codes
- 2026-12-21: added "Keep me signed in on this device" for up to a week without use
- 2026-12-21: marked as built and merged into `main`; listed the unbuilt camera items as a planned patch
