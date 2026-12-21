// The app's menu, shared by the navbar and the guide tests, so every screen
// in the menu is checked to have a guide section.

export const MENU = [
  { to: '/fridge', label: 'My Fridge' },
  { to: '/matches', label: 'Recipe Matches' },
  { to: '/saved', label: 'Saved from Waste' },
  {
    label: 'Diet',
    id: 'diet-nav',
    items: [
      { to: '/plan', label: 'My Plan' },
      { to: '/diary', label: 'Food Diary' },
      { to: '/progress', label: 'Progress' },
      { to: '/diet-recipes', label: 'Diet Recipes' },
    ],
  },
  {
    label: 'Help',
    id: 'help-nav',
    items: [
      { to: '/guide', label: 'Guide book' },
      { to: '/feedback', label: 'Send feedback' },
    ],
  },
  { to: '/account', label: 'Account' },
];

/** Every top-level route the app has (sub-routes like /matches/:id excluded). */
export const ROUTES = ['/', ...MENU.flatMap((m) => (m.items ? m.items : [m])).map((m) => m.to)];
