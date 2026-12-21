import { expect } from 'vitest';
import { runFeature } from './support/gherkin.js';
import { rankForDiet } from '../src/lib/nutrition/dietRanking.js';

runFeature('features/diet-recipes.feature', [
  [
    'each of my meals should have about {int} kcal and {int} g protein',
    (w, kcal, proteinG) => (w.meal = { kcal, proteinG }),
  ],
  [
    'these recipes with per-serving estimates',
    (w, table) => {
      w.recipes = table.slice(1).map(([name, kcal, protein, confidence, fridge]) => ({
        name,
        perServing: { kcal: +kcal, proteinG: +protein },
        confidence: +confidence,
        fridgeScore: +fridge,
      }));
    },
  ],
  ['I have {int} kcal left today', (w, kcal) => (w.remainingKcal = kcal)],
  [
    /^I rank the recipes for my diet(?: showing only "([^"]+)")?$/,
    (w, filter) =>
      (w.ranked = rankForDiet(w.recipes, w.meal, { filter, remainingKcal: w.remainingKcal })),
  ],
  ['the order is {string}', (w, names) => expect(w.ranked.map((r) => r.name).join(', ')).toBe(names)],
]);
