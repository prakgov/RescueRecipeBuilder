// Turn recipe measures ("1 1/2 cups", "3 cloves", "200g") into grams and
// match ingredient names to the bundled USDA-based nutrition table.

import TABLE from '../../data/nutrition.json';

const FRACTIONS = { '½': '1/2', '¼': '1/4', '¾': '3/4', '⅓': '1/3', '⅔': '2/3', '⅛': '1/8' };

const MASS = { g: 1, gram: 1, kg: 1000, oz: 28.35, ounce: 28.35, lb: 453.6, lbs: 453.6, pound: 453.6 };
const VOLUME_ML = {
  ml: 1, cl: 10, l: 1000, litre: 1000, liter: 1000,
  tsp: 5, teaspoon: 5, tbsp: 15, tbs: 15, tbls: 15, tablespoon: 15,
  cup: 240, pint: 568, floz: 29.57,
};
const SIZE = { small: 0.75, medium: 1, large: 1.25, whole: 1, big: 1.25 };
/** Generic weights for units a food does not define itself. */
const GENERIC_UNITS = { handful: 30, can: 400, tin: 400, slice: 30, bunch: 25, sprig: 1, cube: 10, knob: 15 };
const COUNT_UNITS = ['clove', 'stick', 'stalk', 'slice', 'can', 'tin', 'head', 'bunch', 'sprig', 'handful', 'piece',
  'thumb', 'rasher', 'strip', 'cube', 'nest', 'block', 'knob', 'leaf', 'floret', 'bulb', 'loaf'];

const VAGUE_RE = /^(to taste|to serve|for frying|for greasing|for dusting|to garnish|garnish|as needed|as required|optional|drizzle|splash|some|a little)\b/;
const NEGLIGIBLE_RE = /^(a )?(pinch|dash|sprinkle|sprinkling|zest)\b/;

function singular(word) {
  if (word === 'leaves') return 'leaf';
  if (/(ch|sh|x)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

function parseNumber(text) {
  // "2-3" or "2 to 3" -> average; "1 1/2" -> 1.5; "1/2"; "0.5"
  let m = text.match(/^(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)/);
  if (m) return { value: (Number(m[1]) + Number(m[2])) / 2, rest: text.slice(m[0].length) };
  m = text.match(/^(\d+)\s+(\d+)\/(\d+)/);
  if (m) return { value: Number(m[1]) + Number(m[2]) / Number(m[3]), rest: text.slice(m[0].length) };
  m = text.match(/^(\d+)\/(\d+)/);
  if (m) return { value: Number(m[1]) / Number(m[2]), rest: text.slice(m[0].length) };
  m = text.match(/^(\d+(?:\.\d+)?)/);
  if (m) return { value: Number(m[1]), rest: text.slice(m[0].length) };
  return null;
}

/** Parse a measure into { quantity, unit, kind, cooked, vague, negligible }. */
export function parseMeasure(measure) {
  let t = String(measure ?? '').toLowerCase().trim();
  for (const [f, r] of Object.entries(FRACTIONS)) t = t.replace(f, ` ${r}`);
  t = t.replace(/fl\.?\s*oz/g, 'floz').replace(/\s+/g, ' ').trim();
  const cooked = /\bcooked\b/.test(t);

  if (!t || VAGUE_RE.test(t)) return { vague: true, cooked };
  if (NEGLIGIBLE_RE.test(t)) return { negligible: true, cooked };

  const num = parseNumber(t);
  const quantity = num ? num.value : 1;
  const rest = (num ? num.rest : t).trim().replace(/^of\s+/, '');
  const word = singular((rest.match(/^[a-z]+/) ?? [''])[0]);

  if (!num && !COUNT_UNITS.includes(word)) return { vague: true, cooked };
  if (word in MASS) return { quantity, unit: word, kind: 'mass', cooked };
  if (word in VOLUME_ML) return { quantity, unit: word, kind: 'volume', cooked };
  if (word in SIZE) return { quantity: quantity * SIZE[word], unit: 'each', kind: 'count', cooked };
  if (COUNT_UNITS.includes(word)) return { quantity, unit: word, kind: 'unit', cooked };
  return { quantity, unit: 'each', kind: 'count', cooked };
}

/**
 * Grams for a measure of a food from the nutrition table.
 * Returns { grams, vague, cooked }; grams is null when it can't be worked out.
 */
export function measureToGrams(measure, food) {
  const p = parseMeasure(measure);
  if (p.vague) return { grams: 0, vague: true, cooked: p.cooked };
  if (p.negligible) return { grams: 0.5, vague: false, cooked: p.cooked };

  let perUnit = null;
  if (p.kind === 'mass') perUnit = MASS[p.unit];
  else if (p.kind === 'volume') perUnit = VOLUME_ML[p.unit] * (food?.gPerMl ?? 1);
  else if (p.kind === 'unit') perUnit = food?.units?.[p.unit] ?? GENERIC_UNITS[p.unit] ?? food?.each ?? null;
  else perUnit = food?.each ?? null;

  const grams = perUnit == null ? null : Math.round(p.quantity * perUnit * 100) / 100;
  return { grams, vague: false, cooked: p.cooked };
}

function clean(name) {
  return String(name ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Find an ingredient in the table: exact name, alias, singular, then by dropping leading words. */
export function lookupFood(name, table = TABLE) {
  const words = clean(name).split(' ').filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    const phrase = words.slice(i).join(' ');
    for (const candidate of [phrase, words.slice(i, -1).concat(singular(words.at(-1))).join(' ')]) {
      const key = table.foods[candidate] ? candidate : table.aliases[candidate];
      if (key) return { key, food: table.foods[key] };
    }
  }
  return null;
}
