// Calories and macros for a TheMealDB recipe, with a confidence score.

import { lookupFood, measureToGrams } from './measures.js';

/** TheMealDB has no serving counts, so recipes are assumed to serve 4. */
export const DEFAULT_SERVINGS = 4;
/** Below this share of ingredients worked out, the estimate is "rough". */
export const ROUGH_BELOW = 0.75;

const MACROS = ['kcal', 'proteinG', 'fatG', 'carbsG'];
const zero = () => Object.fromEntries(MACROS.map((m) => [m, 0]));

export function recipeIngredients(meal) {
  const list = [];
  for (let i = 1; i <= 20; i++) {
    const name = meal[`strIngredient${i}`]?.trim();
    if (name) list.push({ name, measure: meal[`strMeasure${i}`]?.trim() ?? '' });
  }
  return list;
}

export function estimateRecipe(meal, { servings = DEFAULT_SERVINGS } = {}) {
  const total = zero();
  const notFound = [];
  let known = 0;

  const items = recipeIngredients(meal).map(({ name, measure }) => {
    const match = lookupFood(name);
    if (!match) {
      notFound.push(name);
      return { name, measure, status: 'not-found' };
    }
    const { food, key } = match;
    if (food.usda === null) {
      known++; // salt, water: no calories whatever the amount
      return { name, measure, key, status: 'ok', grams: 0, ...zero() };
    }
    const { grams, vague, cooked } = measureToGrams(measure, food);
    if (vague || grams == null) return { name, measure, key, status: vague ? 'vague' : 'unknown-amount' };

    const per100 = cooked && food.cooked ? food.cooked : food;
    const values = Object.fromEntries(MACROS.map((m) => [m, (per100[m] * grams) / 100]));
    for (const m of MACROS) total[m] += values[m];
    known++;
    return { name, measure, key, status: 'ok', grams, usda: per100.usda, ...values };
  });

  const perServing = Object.fromEntries(MACROS.map((m) => [m, total[m] / servings]));
  const confidence = items.length ? known / items.length : 0;
  return {
    id: meal.idMeal,
    name: meal.strMeal,
    servings,
    items,
    total,
    perServing,
    confidence,
    rough: confidence < ROUGH_BELOW,
    notFound,
  };
}
