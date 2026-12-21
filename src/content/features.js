// The three features introduced on the home page.

export const HOME_FEATURES = [
  {
    id: 'recipe-builder',
    name: 'Recipe builder',
    icon: '🥕',
    tagline: 'Cook what’s already in your fridge.',
    points: [
      'Add ingredients with their use-by dates',
      'Get recipes that use the most of them, soonest-to-expire first',
      'See how much food you’ve saved from the bin',
    ],
    route: '/fridge',
    cta: 'Open My Fridge',
    guide: 'recipe-builder',
  },
  {
    id: 'diet-planner',
    name: 'Diet planner',
    icon: '💪',
    tagline: 'Lose fat while keeping or building muscle.',
    points: [
      'Daily calorie and protein targets with built-in safety limits',
      'Recipes ranked for one meal of your plan',
      'A food diary and weight trend, with suggestions you choose to apply',
    ],
    route: '/plan',
    cta: 'Set up My Plan',
    guide: 'diet-planner',
  },
  {
    id: 'calorie-counter',
    name: 'Calorie counter',
    icon: '📷',
    tagline: 'Log a meal from a photo or a barcode.',
    points: [
      'Computer vision finds your plate and estimates the portion',
      'Scan a packet’s barcode for its nutrition',
      'Photos are analysed on your device and never uploaded',
    ],
    route: '/diary',
    cta: 'Open the Food Diary',
    guide: 'calorie-counter',
  },
];
