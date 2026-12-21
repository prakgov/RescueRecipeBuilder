// Curated map from common recipe ingredient names to USDA SR Legacy foods.
//
// usda:    exact USDA description; the build script copies its per-100 g values
// cooked:  USDA description to use when the measure says "cooked"
// each:    grams for one medium item ("2 onions")
// units:   grams for food-specific units ("3 cloves", "2 slices")
// gPerMl:  density, to turn cups and spoons into grams (default 1)
// zero:    no calories (salt, water); no USDA row is needed
//
// Gram weights and densities are typical household values rounded from USDA
// portion data. They are estimates, so recipes show "about" figures.

export const SOURCES = [
  // Meat and fish
  { key: 'chicken breast', aliases: ['chicken breasts', 'chicken fillet', 'chicken fillets', 'chicken'], usda: 'Chicken, breast, skinless, boneless, meat only', each: 170 },
  { key: 'chicken thigh', aliases: ['chicken thighs', 'boneless chicken thighs'], usda: 'Chicken, dark meat, thigh, meat only, raw', each: 100 },
  { key: 'whole chicken', usda: 'Chicken, breast, meat and skin, raw', each: 1500 },
  { key: 'minced beef', aliases: ['beef mince', 'ground beef', 'lean minced beef'], usda: 'Beef, ground, 85% lean meat / 15% fat, raw' },
  { key: 'beef', aliases: ['stewing beef', 'beef brisket', 'braising steak', 'beef fillet', 'sirloin steak', 'steak'], usda: 'Beef, loin, top sirloin cap steak, boneless, raw', each: 225 },
  { key: 'lamb', aliases: ['lamb leg', 'lamb shoulder'], usda: 'Lamb, leg, shank half, raw' },
  { key: 'minced lamb', aliases: ['lamb mince', 'ground lamb'], usda: 'Lamb, ground, raw' },
  { key: 'pork', aliases: ['pork loin', 'pork chops', 'pork shoulder'], usda: 'Pork, fresh, loin, country-style ribs, raw', each: 200 },
  { key: 'minced pork', aliases: ['pork mince', 'ground pork'], usda: 'Pork, fresh, ground, raw' },
  { key: 'bacon', aliases: ['streaky bacon', 'bacon rashers', 'smoked bacon', 'pancetta'], usda: 'Pork, cured, bacon, pre-sliced, cooked', each: 10, units: { rasher: 10, slice: 10, strip: 10 } },
  { key: 'sausage', aliases: ['sausages', 'pork sausages', 'italian sausage'], usda: 'Sausage, Italian, pork, mild, raw', each: 70 },
  { key: 'ham', usda: 'Ham, sliced, regular (approximately 11% fat)', units: { slice: 28 } },
  { key: 'turkey mince', aliases: ['ground turkey', 'minced turkey'], usda: 'Turkey, ground, 93% lean, 7% fat, raw' },
  { key: 'salmon', aliases: ['salmon fillet', 'salmon fillets'], usda: 'Fish, salmon, Atlantic, farmed, raw', each: 140 },
  { key: 'cod', aliases: ['cod fillet', 'cod fillets', 'white fish', 'haddock'], usda: 'Fish, cod, Atlantic, raw', each: 140 },
  { key: 'tuna', aliases: ['tinned tuna', 'canned tuna'], usda: 'Fish, tuna, light, canned in water, drained solids', units: { can: 120, tin: 120 } },
  { key: 'prawns', aliases: ['prawn', 'king prawns', 'shrimp', 'tiger prawns'], usda: 'Crustaceans, shrimp, cooked', each: 12 },

  // Eggs and dairy
  { key: 'egg', aliases: ['eggs', 'free-range eggs', 'large eggs', 'egg yolks', 'egg whites'], usda: 'Egg, whole, raw, fresh', each: 50 },
  { key: 'milk', aliases: ['whole milk', 'semi-skimmed milk', 'full fat milk'], usda: 'Milk, whole, 3.25% milkfat, with added vitamin D', gPerMl: 1.03 },
  { key: 'butter', aliases: ['unsalted butter', 'salted butter'], usda: 'Butter, salted', gPerMl: 0.96, units: { stick: 113, knob: 15 } },
  { key: 'cheddar cheese', aliases: ['cheddar', 'cheese', 'grated cheese', 'mature cheddar'], usda: 'Cheese, cheddar', gPerMl: 0.47, units: { slice: 20 } },
  { key: 'parmesan', aliases: ['parmesan cheese', 'parmigiano reggiano', 'grated parmesan'], usda: 'Cheese, parmesan, grated', gPerMl: 0.42 },
  { key: 'mozzarella', aliases: ['mozzarella cheese', 'mozzarella balls'], usda: 'Cheese, mozzarella, low moisture, part-skim', each: 125, gPerMl: 0.47 },
  { key: 'feta', aliases: ['feta cheese'], usda: 'Cheese, feta', gPerMl: 0.6 },
  { key: 'cream cheese', aliases: ['soft cheese'], usda: 'Cheese, cream', gPerMl: 0.98 },
  { key: 'greek yogurt', aliases: ['greek yoghurt', 'natural yogurt', 'natural yoghurt', 'plain yogurt'], usda: 'Yogurt, Greek, plain, whole milk', gPerMl: 1.04 },
  { key: 'yogurt', aliases: ['yoghurt'], usda: 'Yogurt, plain, whole milk', gPerMl: 1.04 },
  { key: 'double cream', aliases: ['heavy cream', 'whipping cream', 'cream', 'single cream'], usda: 'Cream, fluid, heavy whipping', gPerMl: 1.0 },
  { key: 'sour cream', aliases: ['soured cream', 'creme fraiche'], usda: 'Cream, sour, cultured', gPerMl: 1.0 },

  // Grains, pasta and bread (raw by default; recipes list dry weights)
  { key: 'rice', aliases: ['white rice', 'long grain rice', 'basmati rice', 'jasmine rice', 'risotto rice', 'arborio rice'], usda: 'Rice, white, long-grain, raw', cooked: 'Rice, white, long-grain, cooked', gPerMl: 0.79 },
  { key: 'brown rice', usda: 'Rice, brown, long-grain, raw', cooked: 'Rice, brown, long-grain, cooked', gPerMl: 0.79 },
  { key: 'pasta', aliases: ['spaghetti', 'penne', 'penne rigate', 'fusilli', 'linguine', 'tagliatelle', 'macaroni', 'lasagne sheets', 'farfalle', 'rigatoni'], usda: 'Pasta, dry', cooked: 'Pasta, cooked, without added salt', gPerMl: 0.42 },
  { key: 'egg noodles', aliases: ['noodles'], usda: 'Noodles, egg, cooked', units: { nest: 125 } },
  { key: 'plain flour', aliases: ['flour', 'all purpose flour', 'self-raising flour', 'self raising flour'], usda: 'Wheat flour, white, all-purpose', gPerMl: 0.53 },
  { key: 'bread', aliases: ['white bread', 'bread slices'], usda: 'Bread, white', units: { slice: 30, loaf: 800 } },
  { key: 'breadcrumbs', aliases: ['panko breadcrumbs'], usda: 'Bread, crumbs, dry, grated, plain', gPerMl: 0.46 },
  { key: 'oats', aliases: ['rolled oats', 'porridge oats'], usda: 'Cereals, oats, regular and quick, not fortified, dry', gPerMl: 0.34 },
  { key: 'quinoa', usda: 'Quinoa, uncooked', cooked: 'Quinoa, cooked', gPerMl: 0.72 },
  { key: 'couscous', usda: 'Couscous, dry', cooked: 'Couscous, cooked', gPerMl: 0.73 },
  { key: 'flour tortillas', aliases: ['tortillas', 'tortilla wraps', 'wraps'], usda: 'Tortillas, ready-to-bake or -fry, flour, shelf stable', each: 45 },
  { key: 'cornflour', aliases: ['cornstarch', 'corn starch'], usda: 'Cornstarch', gPerMl: 0.54 },

  // Vegetables
  { key: 'potato', aliases: ['potatoes', 'floury potatoes', 'new potatoes', 'baby potatoes', 'king edward potatoes', 'maris piper potatoes'], usda: 'Potatoes, flesh and skin, raw', each: 213 },
  { key: 'sweet potato', aliases: ['sweet potatoes'], usda: 'Sweet potato, raw, unprepared', each: 130 },
  { key: 'onion', aliases: ['onions', 'red onion', 'red onions', 'white onion', 'brown onion', 'shallots', 'shallot'], usda: 'Onions, raw', each: 110, gPerMl: 0.68 },
  { key: 'spring onions', aliases: ['spring onion', 'scallions', 'green onions'], usda: 'Onions, spring or scallions, raw', each: 15 },
  { key: 'garlic', aliases: ['garlic clove', 'garlic cloves', 'cloves garlic'], usda: 'Garlic, raw', each: 3, units: { clove: 3, bulb: 40, head: 40 }, gPerMl: 0.57 },
  { key: 'ginger', aliases: ['fresh ginger', 'root ginger', 'ginger root'], usda: 'Ginger root, raw', each: 15, units: { piece: 15, thumb: 15 }, gPerMl: 0.4 },
  { key: 'carrot', aliases: ['carrots'], usda: 'Carrots, raw', each: 61, gPerMl: 0.54 },
  { key: 'celery', aliases: ['celery sticks'], usda: 'Celery, raw', each: 40, units: { stick: 40, stalk: 40 } },
  { key: 'tomato', aliases: ['tomatoes', 'cherry tomatoes', 'plum tomatoes', 'vine tomatoes'], usda: 'Tomatoes, red, ripe, canned, packed in tomato juice', each: 123, gPerMl: 1.0 },
  { key: 'chopped tomatoes', aliases: ['tinned tomatoes', 'canned tomatoes', 'plum tomatoes tinned'], usda: 'Tomatoes, red, ripe, canned, packed in tomato juice', units: { can: 400, tin: 400 }, gPerMl: 1.02 },
  { key: 'tomato puree', aliases: ['tomato paste'], usda: 'Tomato products, canned, paste, without salt added', gPerMl: 1.05 },
  { key: 'passata', aliases: ['tomato sauce'], usda: 'Tomato products, canned, puree, without salt added', gPerMl: 1.03 },
  { key: 'spinach', aliases: ['baby spinach', 'fresh spinach'], usda: 'Spinach, raw', gPerMl: 0.13 },
  { key: 'broccoli', aliases: ['tenderstem broccoli'], usda: 'Broccoli, raw', units: { head: 350, floret: 10 }, gPerMl: 0.38 },
  { key: 'peas', aliases: ['frozen peas', 'garden peas'], usda: 'Peas, green, frozen, unprepared', gPerMl: 0.6 },
  { key: 'mushrooms', aliases: ['mushroom', 'button mushrooms', 'chestnut mushrooms'], usda: 'Mushrooms, white, raw', each: 18, gPerMl: 0.3 },
  { key: 'red pepper', aliases: ['red peppers', 'bell pepper', 'bell peppers', 'yellow pepper', 'peppers', 'red bell pepper'], usda: 'Peppers, sweet, red, raw', each: 119 },
  { key: 'green pepper', aliases: ['green peppers', 'green bell pepper'], usda: 'Peppers, sweet, green, raw', each: 119 },
  { key: 'courgette', aliases: ['courgettes', 'zucchini'], usda: 'Squash, summer, zucchini, cooked, boiled', each: 196 },
  { key: 'aubergine', aliases: ['aubergines', 'eggplant'], usda: 'Eggplant, raw', each: 458 },
  { key: 'cabbage', aliases: ['white cabbage', 'savoy cabbage'], usda: 'Cabbage, raw', units: { head: 900 }, gPerMl: 0.38 },
  { key: 'lettuce', aliases: ['romaine lettuce', 'little gem lettuce'], usda: 'Lettuce, cos or romaine, raw', units: { head: 540, leaf: 10 } },
  { key: 'cucumber', usda: 'Cucumber, with peel, raw', each: 300 },
  { key: 'avocado', aliases: ['avocados'], usda: 'Avocados, raw', each: 150 },
  { key: 'leek', aliases: ['leeks'], usda: 'Leeks, (bulb and lower leaf-portion), raw', each: 89 },
  { key: 'chilli', aliases: ['red chilli', 'green chilli', 'chillies', 'chili', 'red chili'], usda: 'Peppers, hot chili, red, raw', each: 45 },
  { key: 'sweetcorn', aliases: ['corn', 'sweet corn'], usda: 'Corn, sweet, yellow, canned, drained solids', gPerMl: 0.69, units: { can: 200, tin: 200 } },
  { key: 'green beans', aliases: ['french beans'], usda: 'Beans, snap, green, raw', gPerMl: 0.46 },
  { key: 'cauliflower', usda: 'Cauliflower, raw', units: { head: 575, floret: 13 } },

  // Fruit
  { key: 'lemon', aliases: ['lemons'], usda: 'Lemons, raw, without peel', each: 58 },
  { key: 'lemon juice', usda: 'Lemon juice, raw', gPerMl: 1.0 },
  { key: 'lime', aliases: ['limes'], usda: 'Limes, raw', each: 67 },
  { key: 'lime juice', usda: 'Lime juice, raw', gPerMl: 1.0 },
  { key: 'banana', aliases: ['bananas'], usda: 'Bananas, raw', each: 118 },
  { key: 'apple', aliases: ['apples', 'bramley apples'], usda: 'Apples, raw, with skin', each: 182 },
  { key: 'orange', aliases: ['oranges'], usda: 'Oranges, raw', each: 131 },
  { key: 'strawberries', aliases: ['strawberry'], usda: 'Strawberries, raw', each: 12, gPerMl: 0.6 },
  { key: 'blueberries', usda: 'Blueberries, raw', gPerMl: 0.62 },
  { key: 'raisins', aliases: ['sultanas'], usda: 'Raisins, dark, seedless', gPerMl: 0.69 },

  // Pulses, nuts and soy
  { key: 'chickpeas', aliases: ['chick peas', 'garbanzo beans'], usda: 'Chickpeas (garbanzo beans, bengal gram), mature seeds, canned, drained solids', units: { can: 240, tin: 240 }, gPerMl: 0.7 },
  { key: 'kidney beans', aliases: ['red kidney beans'], usda: 'Beans, kidney, red, mature seeds, canned', units: { can: 240, tin: 240 }, gPerMl: 0.75 },
  { key: 'black beans', usda: 'Beans, black, mature seeds, cooked, boiled', units: { can: 240, tin: 240 }, gPerMl: 0.75 },
  { key: 'lentils', aliases: ['red lentils', 'green lentils', 'puy lentils'], usda: 'Lentils, raw', cooked: 'Lentils, mature seeds, cooked, boiled, without salt', gPerMl: 0.81 },
  { key: 'tofu', aliases: ['firm tofu'], usda: 'Tofu, raw, firm, prepared with calcium sulfate', units: { block: 400 } },
  { key: 'peanut butter', usda: 'Peanut butter, smooth style, with salt', gPerMl: 1.09 },
  { key: 'almonds', aliases: ['flaked almonds', 'ground almonds'], usda: 'Nuts, almonds', gPerMl: 0.6 },
  { key: 'walnuts', usda: 'Nuts, walnuts, english', gPerMl: 0.5 },
  { key: 'cashew nuts', aliases: ['cashews'], usda: 'Nuts, cashew nuts, raw', gPerMl: 0.55 },
  { key: 'sesame seeds', usda: 'Seeds, sesame seeds, whole, dried', gPerMl: 0.6 },
  { key: 'coconut milk', usda: 'Nuts, coconut milk, canned (liquid expressed from grated meat and water)', units: { can: 400, tin: 400 }, gPerMl: 0.96 },

  // Oils, sauces and sweeteners
  { key: 'olive oil', aliases: ['extra virgin olive oil'], usda: 'Oil, olive, salad or cooking', gPerMl: 0.92 },
  { key: 'vegetable oil', aliases: ['sunflower oil', 'rapeseed oil', 'canola oil', 'oil'], usda: 'Oil, canola', gPerMl: 0.92 },
  { key: 'sesame oil', usda: 'Oil, sesame, salad or cooking', gPerMl: 0.92 },
  { key: 'soy sauce', aliases: ['dark soy sauce', 'light soy sauce'], usda: 'Soy sauce made from soy and wheat (shoyu)', gPerMl: 1.08 },
  { key: 'honey', usda: 'Honey', gPerMl: 1.42 },
  { key: 'maple syrup', usda: 'Syrups, maple', gPerMl: 1.32 },
  { key: 'sugar', aliases: ['caster sugar', 'granulated sugar', 'white sugar', 'icing sugar'], usda: 'Sugars, granulated', gPerMl: 0.85 },
  { key: 'brown sugar', aliases: ['light brown sugar', 'dark brown sugar', 'muscovado sugar'], usda: 'Sugars, brown', gPerMl: 0.93 },
  { key: 'dark chocolate', aliases: ['chocolate', 'plain chocolate'], usda: 'Chocolate, dark, 70-85% cacao solids' },
  { key: 'cocoa', aliases: ['cocoa powder'], usda: 'Cocoa, dry powder, unsweetened', gPerMl: 0.36 },
  { key: 'mustard', aliases: ['dijon mustard', 'english mustard', 'wholegrain mustard'], usda: 'Mustard, prepared, yellow', gPerMl: 1.05 },
  { key: 'ketchup', aliases: ['tomato ketchup'], usda: 'Catsup', gPerMl: 1.1 },
  { key: 'mayonnaise', aliases: ['mayo'], usda: 'Mayonnaise dressing, no cholesterol', gPerMl: 0.93 },
  { key: 'vinegar', aliases: ['white wine vinegar', 'red wine vinegar', 'cider vinegar'], usda: 'Vinegar, red wine', gPerMl: 1.0 },
  { key: 'balsamic vinegar', usda: 'Vinegar, balsamic', gPerMl: 1.06 },
  { key: 'baking powder', usda: 'Leavening agents, baking powder, double-acting, straight phosphate', gPerMl: 0.9 },

  // Stocks
  { key: 'chicken stock', aliases: ['chicken broth'], usda: 'Soup, chicken broth, canned, prepared with equal volume water', gPerMl: 1.0 },
  { key: 'vegetable stock', aliases: ['vegetable broth', 'stock'], usda: 'Soup, chicken broth cubes, dry, prepared with water', gPerMl: 1.0 },
  { key: 'beef stock', aliases: ['beef broth'], usda: 'Soup, beef broth, bouillon, consomme, prepared with equal volume water', gPerMl: 1.0 },
  { key: 'stock cube', aliases: ['chicken stock cube', 'vegetable stock cube', 'beef stock cube'], usda: 'Soup, chicken broth cubes, dry', each: 10, units: { cube: 10 } },

  // Herbs and spices (small amounts, but counted)
  { key: 'basil', aliases: ['fresh basil', 'basil leaves'], usda: 'Basil, fresh', gPerMl: 0.09, units: { leaf: 0.5, bunch: 25, sprig: 1 } },
  { key: 'parsley', aliases: ['fresh parsley', 'flat leaf parsley', 'chopped parsley'], usda: 'Parsley, fresh', gPerMl: 0.25, units: { bunch: 25, sprig: 1 } },
  { key: 'coriander', aliases: ['fresh coriander', 'coriander leaves', 'cilantro'], usda: 'Coriander (cilantro) leaves, raw', gPerMl: 0.07, units: { bunch: 25, sprig: 1 } },
  { key: 'cumin', aliases: ['ground cumin', 'cumin seeds'], usda: 'Spices, cumin seed', gPerMl: 0.45 },
  { key: 'paprika', aliases: ['smoked paprika', 'sweet paprika'], usda: 'Spices, paprika', gPerMl: 0.45 },
  { key: 'dried basil', aliases: ['dried oregano', 'oregano', 'dried herbs', 'mixed herbs', 'thyme', 'dried thyme'], usda: 'Spices, basil, dried', gPerMl: 0.15 },
  { key: 'black pepper', aliases: ['pepper', 'ground black pepper'], usda: 'Spices, pepper, black', gPerMl: 0.49 },

  // No calories
  { key: 'salt', aliases: ['sea salt', 'table salt'], zero: true, gPerMl: 1.2 },
  { key: 'water', aliases: ['cold water', 'boiling water', 'hot water', 'ice'], zero: true, gPerMl: 1.0 },
];
