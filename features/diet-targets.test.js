import { expect } from 'vitest';
import { runFeature } from './support/gherkin.js';
import { bmr, calculateTargets, applyLossCap, checkEligibility } from '../src/lib/nutrition/targets.js';

runFeature('features/diet-targets.feature', [
  [
    'a {word} profile aged {int} years, {int} cm tall and weighing {int} kg',
    (w, sex, age, heightCm, weightKg) => {
      w.profile = { sex, age, heightCm, weightKg, activity: 'sedentary' };
      w.options = {};
    },
  ],
  ['my activity level is {string}', (w, activity) => (w.profile.activity = activity)],
  ['I choose a {int} % calorie deficit', (w, pct) => (w.options.deficitPct = pct)],
  ['I choose {float} g of protein per kg', (w, g) => (w.options.proteinPerKg = g)],
  [
    'my screening answers are {string}',
    (w, answers) => (w.profile.screening = answers === 'none' ? [] : answers.split(',')),
  ],

  ['I calculate my resting energy', (w) => (w.bmr = bmr(w.profile))],
  ['I calculate my diet targets', (w) => (w.targets = calculateTargets(w.profile, w.options))],
  ['I check whether a plan is suitable', (w) => (w.eligibility = checkEligibility(w.profile))],
  [
    'a planned deficit of {int} kcal per day for a person weighing {int} kg',
    (w, deficit, weightKg) => Object.assign(w, { deficit, weightKg }),
  ],
  ['the weekly loss cap is applied', (w) => (w.capped = applyLossCap(w.deficit, w.weightKg))],

  ['my BMR is {int} kcal per day', (w, kcal) => expect(Math.round(w.bmr)).toBe(kcal)],
  ['my daily energy use is {int} kcal', (w, kcal) => expect(w.targets.tdee).toBe(kcal)],
  ['my calorie target is {int} kcal', (w, kcal) => expect(w.targets.kcal).toBe(kcal)],
  ['my protein target is {int} g', (w, g) => expect(w.targets.proteinG).toBe(g)],
  ['my fat target is {int} g', (w, g) => expect(w.targets.fatG).toBe(g)],
  ['my carbs target is {int} g', (w, g) => expect(w.targets.carbsG).toBe(g)],
  [
    'each of my {int} meals is about {int} kcal',
    (w, meals, kcal) => {
      expect(w.targets.mealsPerDay).toBe(meals);
      expect(w.targets.perMealKcal).toBe(kcal);
    },
  ],
  [
    'the plan expects a loss of about {float} kg per week',
    (w, kg) => expect(w.targets.expectedWeeklyLossKg).toBeCloseTo(kg, 1),
  ],
  ['the target notes it was raised to my resting energy', (w) => expect(w.targets.notes).toContain('bmr-floor')],
  ['the deficit is {int} kcal per day', (w, kcal) => expect(w.capped).toBe(kcal)],
  [
    'the plan uses a {int} % deficit and {float} g of protein per kg',
    (w, pct, g) => {
      expect(w.targets.deficitPct).toBe(pct);
      expect(w.targets.proteinPerKg).toBe(g);
    },
  ],
  [
    'a plan is not offered because of {string}',
    (w, reason) => {
      expect(w.eligibility.eligible).toBe(false);
      expect(w.eligibility.reasons).toContain(reason);
    },
  ],
  ['a plan is offered', (w) => expect(w.eligibility).toEqual({ eligible: true, reasons: [] })],
]);
