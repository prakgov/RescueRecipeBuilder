import { expect } from 'vitest';
import { runFeature } from './support/gherkin.js';
import { dailySummary } from '../src/lib/nutrition/diary.js';
import { suggestAdjustment } from '../src/lib/nutrition/adaptive.js';
import { addDiaryEntry, emptyAccountData, removeDiaryEntry, setPreference } from '../src/lib/accounts/accountData.js';

const tableRows = (table) => {
  const [head, ...rows] = table;
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
};

runFeature(
  'features/diary-progress.feature',
  [
    [
      'my targets are {int} kcal, {int} g protein, {int} g fat and {int} g carbs',
      (w, kcal, proteinG, fatG, carbsG) => (w.targets = { ...w.targets, kcal, proteinG, fatG, carbsG }),
    ],
    [
      'my resting energy is {int} kcal and the plan expects {float} kg loss per week',
      (w, bmr, loss) => Object.assign(w.targets, { bmr, expectedWeeklyLossKg: loss }),
    ],
    [
      'I logged these foods',
      (w, table) => {
        for (const r of tableRows(table)) {
          w.data = addDiaryEntry(w.data, {
            date: r.date,
            meal: r.meal,
            source: 'manual',
            items: [{ name: r.name, kcal: +r.kcal, proteinG: +r.protein, fatG: +r.fat, carbsG: +r.carbs }],
          });
        }
      },
    ],
    ['I have not agreed to store health data', (w) => (w.data = setPreference(w.data, 'healthData', false))],
    [
      'I try to log {string} with {int} kcal on {string}',
      (w, name, kcal, date) => {
        try {
          w.data = addDiaryEntry(w.data, { date, meal: 'snack', source: 'manual', items: [{ name, kcal }] });
        } catch (e) {
          w.error = e;
        }
      },
    ],
    [
      'I remove {string} from the diary',
      (w, name) => {
        const entry = w.data.diary.find((e) => e.items.some((i) => i.name === name));
        w.data = removeDiaryEntry(w.data, entry.id);
      },
    ],
    [
      'my weigh-ins are',
      (w, table) => (w.weighIns = tableRows(table).map((r) => ({ date: r.date, kg: +r.kg }))),
    ],
    ['I view the diary for {string}', (w, date) => (w.summary = dailySummary(w.data.diary, date, w.targets))],
    ['I ask for a progress suggestion', (w) => (w.suggestion = suggestAdjustment(w.weighIns, w.targets))],

    [
      'I have eaten {int} kcal, {int} g protein, {int} g fat and {int} g carbs',
      (w, kcal, proteinG, fatG, carbsG) => expect(w.summary.totals).toEqual({ kcal, proteinG, fatG, carbsG }),
    ],
    ['{int} kcal remain', (w, kcal) => expect(w.summary.remaining.kcal).toBe(kcal)],
    ['protein is at {int} % of target', (w, pct) => expect(w.summary.percent.proteinG).toBe(pct)],
    ['the day is {string} target', (w, status) => expect(w.summary.status).toBe(status)],
    ['logging fails with {string}', (w, code) => expect(w.error?.code).toBe(code)],
    ['the suggestion is {string}', (w, s) => expect(w.suggestion.status).toBe(s)],
    [
      'my weight trend is about {float} kg per week',
      (w, kg) => expect(Math.abs(w.suggestion.trendKgPerWeek - kg)).toBeLessThan(0.06),
    ],
    [
      'the suggestion is {string} with a new target of {int} kcal',
      (w, s, kcal) => {
        expect(w.suggestion.status).toBe(s);
        expect(w.suggestion.suggestedKcal).toBe(kcal);
      },
    ],
  ],
  {
    world: () => ({
      targets: {},
      data: setPreference(emptyAccountData(), 'healthData', true),
    }),
  },
);
