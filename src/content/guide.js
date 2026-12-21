// The guide book. Each section lists the routes it explains, so a test can
// check that every screen in the menu is covered.

export const GUIDE_SECTIONS = [
  {
    id: 'getting-started',
    title: 'Getting started',
    icon: '👋',
    routes: [],
    summary: 'FridgeSaver helps you cook what you already have and, if you want, eat to a diet plan.',
    steps: [
      'Add a few ingredients to My Fridge, with their use-by dates if you know them.',
      'Open Recipe Matches to see what you can cook with them.',
      'For diet features, create an account, turn on “Store my health data” and set up My Plan.',
    ],
    tips: ['Everything is stored in this browser. Nothing is sent to a server except recipe and barcode lookups.'],
  },
  {
    id: 'recipe-builder',
    title: 'Recipe builder: My Fridge and Recipe Matches',
    icon: '🥕',
    routes: ['/fridge', '/matches'],
    summary: 'Recipes ranked by how many of your fridge items they use, with soon-to-expire items counting extra.',
    steps: [
      'In My Fridge, type an ingredient (suggestions come from TheMealDB) and add its use-by date.',
      'Items are sorted by date and marked Use now, Use soon, Fresh or Expired.',
      'Recipe Matches shows recipes using the most of your items. Open one for the ingredients you have and lack.',
      'Tick the instruction steps as you cook, then press “I cooked this” to log the meal and remove the used items.',
    ],
    tips: ['If TheMealDB can’t be reached, a small set of sample recipes is shown instead.'],
  },
  {
    id: 'saved-from-waste',
    title: 'Saved from Waste',
    icon: '♻️',
    routes: ['/saved'],
    summary: 'How much food you’ve rescued, over time.',
    steps: [
      'Every “I cooked this” adds the used items to your log.',
      'The chart shows items rescued per day or week, with your most-rescued items and the full cooking log.',
    ],
    tips: [],
  },
  {
    id: 'account',
    title: 'Account and recovery codes',
    icon: '👤',
    routes: ['/account'],
    summary: 'An account keeps your plan, diary, weigh-ins and permission choices, encrypted on this device.',
    steps: [
      'Create an account with a name and a password of at least 8 characters.',
      'You’ll be shown 8 recovery codes once. Copy or download them and keep them offline.',
      'Choose your permissions: store health data, how the camera is used, and online barcode lookup.',
      'Forgot your password? On the Account page choose “Forgot password”, enter a recovery code and a new password.',
      'Each code works once. After you use one you get a fresh code to replace it, so you always have 8.',
      'Lost your codes? While signed in, make a new set; the old ones stop working.',
      '“Keep me signed in on this device” (on by default) saves you typing your password. You stay signed in until you sign out or don’t use the app for a week. Turn it off in Account at any time.',
    ],
    tips: [
      'On a shared device, untick “Keep me signed in”. Then signing out or closing the tab locks your data again.',
      'Without your password or a recovery code, the data can’t be opened, not even by the app’s makers.',
    ],
  },
  {
    id: 'diet-planner',
    title: 'Diet planner: My Plan and Progress',
    icon: '💪',
    routes: ['/plan', '/progress'],
    summary: 'Daily calorie and macro targets for losing fat while keeping or building muscle.',
    steps: [
      'Enter your sex (for the formula), age, height, weight and how active you are.',
      'Pick a calorie deficit (10–20 %) and protein (1.6–2.2 g per kg). Smaller deficits make it easier to keep muscle.',
      'Save the plan. Pair it with strength training 2–4 times a week.',
      'In Progress, weigh in regularly. After two weeks, the app compares your trend with the plan and may suggest a 100 kcal change, which you choose whether to apply.',
    ],
    tips: [
      'Targets never go below your resting energy, and planned loss is capped at 1 % of body weight a week.',
      'Plans aren’t offered to under-18s, during pregnancy or breastfeeding, with a history of eating disorders, or when underweight. Please talk to a professional instead.',
      'These are estimates, not medical advice.',
    ],
  },
  {
    id: 'calorie-counter',
    title: 'Calorie counter: Food Diary, photos and barcodes',
    icon: '📷',
    routes: ['/diary'],
    summary: 'Log what you eat and see each day against your targets.',
    steps: [
      'Type a food and its grams; USDA values fill in, and you can edit them.',
      '“Snap a meal”: photograph your plate from above or at a slight angle, or upload a photo.',
      'Choose what the food is and your plate’s size, then “Estimate portion”. The app finds the plate for scale and the food by its colour.',
      'Food not in the list? Choose “Food not listed? Add it”, enter its calories (and macros if you know them) per 100 g and how it sits on a plate. It is chosen straight away and saved under “My foods”.',
      'Check the grams (shown with a range) and add it to your diary.',
      '“Scan a barcode”: point the camera at the barcode or type the number. Online lookup must be turned on in Account.',
    ],
    tips: [
      'The vision library (about 10 MB) loads the first time you estimate a portion.',
      'Pale food on a white plate is hard to separate; correct the grams if needed.',
      'Change or remove your own foods under “My foods” on the Food Diary. Meals you already logged keep their numbers.',
      'Photos stay on your device. Only a barcode number is ever sent, and only if you allow it.',
    ],
  },
  {
    id: 'diet-recipes',
    title: 'Diet Recipes',
    icon: '🍽️',
    routes: ['/diet-recipes'],
    summary: 'Recipes ranked for one meal of your plan.',
    steps: [
      'Each recipe shows estimated calories, protein, fat and carbs per serving.',
      'The fit score weighs protein, calories, how much of your fridge it uses, and how confident the estimate is.',
      'Filter to “High protein” or “Fits what’s left today”, and log a serving straight to your diary.',
    ],
    tips: ['TheMealDB doesn’t list servings, so each recipe is assumed to serve 4.'],
  },
  {
    id: 'privacy',
    title: 'Privacy and your data',
    icon: '🔒',
    routes: [],
    summary: 'Your data stays on this device unless you choose otherwise.',
    steps: [
      'Fridge items and the cooking log are stored in this browser.',
      'Account data is encrypted with keys only your password or recovery codes can unlock.',
      'Health data is only stored after you agree; turning it off deletes it.',
      'Camera photos are analysed on the device and never uploaded.',
      'Recipe searches go to TheMealDB, and barcode numbers to Open Food Facts only if you allow it.',
    ],
    tips: ['Clearing your browser’s site data deletes everything, including accounts.'],
  },
  {
    id: 'help-and-feedback',
    title: 'Help and feedback',
    icon: '💬',
    routes: ['/guide', '/feedback'],
    summary: 'This guide, and a short form to tell us what to improve.',
    steps: [
      'Open Send feedback from the Help menu, pick a type and write your message.',
      'The app drafts an email in your mail app; you review and send it yourself.',
      'Technical details (page and browser) are only added if you tick the box. Account details are never included.',
    ],
    tips: [],
  },
];

export const FAQ = [
  {
    q: 'Do I need an account?',
    a: 'No for the fridge and recipe features. Yes for the diet plan, diary and progress, so that health data is encrypted.',
  },
  {
    q: 'Can I use my account on another device?',
    a: 'Not yet. Accounts live on one device. Syncing across devices is on the roadmap.',
  },
  {
    q: 'How accurate are the calorie estimates?',
    a: 'They’re estimates: recipe values depend on typical gram weights, and photo portions on a typical food depth. Check and adjust the grams when you can.',
  },
  {
    q: 'Why does my browser ask about the camera again?',
    a: 'The app’s camera setting decides whether to offer the camera; your browser always has its own permission on top.',
  },
];
