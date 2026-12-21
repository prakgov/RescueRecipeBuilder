import { expect } from 'vitest';
import { runFeature } from './support/gherkin.js';
import { lookupFood, measureToGrams } from '../src/lib/nutrition/measures.js';
import { estimateRecipe } from '../src/lib/nutrition/recipeNutrition.js';
import { SAMPLE_MEALS } from '../src/data/sampleMeals.js';

runFeature('features/recipe-nutrition.feature', [
  [
    'I weigh {string} of {string}',
    (w, measure, name) => (w.weight = measureToGrams(measure, lookupFood(name)?.food)),
  ],
  ['I look up {string}', (w, name) => (w.match = lookupFood(name))],
  [
    'a recipe for {int} servings with',
    (w, servings, table) => {
      const meal = { idMeal: 't1', strMeal: 'Test' };
      table.slice(1).forEach(([ing, measure], i) => {
        meal[`strIngredient${i + 1}`] = ing;
        meal[`strMeasure${i + 1}`] = measure;
      });
      w.meal = meal;
      w.servings = servings;
    },
  ],
  ['I estimate its nutrition', (w) => (w.estimate = estimateRecipe(w.meal, { servings: w.servings }))],
  ['I estimate every offline sample recipe', (w) => (w.estimates = SAMPLE_MEALS.map((m) => estimateRecipe(m)))],

  ['it weighs about {float} g', (w, g) => expect(Math.abs(w.weight.grams - g)).toBeLessThan(0.1)],
  [
    'the amount is vague',
    (w) => {
      expect(w.weight.vague).toBe(true);
      expect(w.weight.grams).toBe(0);
    },
  ],
  ['it matches {string}', (w, key) => expect(w.match?.key).toBe(key)],
  ['nothing matches', (w) => expect(w.match).toBeNull()],
  ['the whole recipe is about {int} kcal', (w, kcal) => expect(Math.round(w.estimate.total.kcal)).toBe(kcal)],
  [
    'one serving is about {int} kcal with {int} g protein',
    (w, kcal, protein) => {
      expect(Math.round(w.estimate.perServing.kcal)).toBe(kcal);
      expect(Math.round(w.estimate.perServing.proteinG)).toBe(protein);
    },
  ],
  ['the estimate is {int} % confident', (w, pct) => expect(Math.round(w.estimate.confidence * 100)).toBe(pct)],
  ['it is marked as a rough estimate', (w) => expect(w.estimate.rough).toBe(true)],
  ['{string} is listed as not found', (w, name) => expect(w.estimate.notFound).toContain(name)],
  [
    'every sample recipe is at least {int} % confident',
    (w, pct) => {
      for (const e of w.estimates) expect(e.confidence * 100, e.name).toBeGreaterThanOrEqual(pct);
    },
  ],
]);
