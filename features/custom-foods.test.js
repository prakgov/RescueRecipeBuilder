import { expect } from 'vitest';
import { runFeature } from './support/gherkin.js';
import { createMemoryStorage } from './support/memoryStorage.js';
import { createLocalAccountStore } from '../src/lib/accounts/localAccountStore.js';
import { addDiaryEntry, setPreference } from '../src/lib/accounts/accountData.js';
import { addCustomFood, foodTableWith, photoFoodKeys, removeCustomFood, updateCustomFood } from '../src/lib/nutrition/customFoods.js';
import { estimatePortion } from '../src/lib/camera/portion.js';
import { lookupFood } from '../src/lib/nutrition/measures.js';
import { portionNutrition } from '../src/lib/camera/openFoodFacts.js';

const ITERATIONS = 1000;
const table = (w) => foodTableWith(w.data.customFoods);
const mine = (w, name) => w.data.customFoods.find((f) => f.name === name);

function attempt(w, fn) {
  w.error = null;
  try {
    fn();
  } catch (e) {
    w.error = e;
  }
}

const ADD = /^I (try to )?add the food "([^"]*)" with (-?[\d.]+) kcal, (-?[\d.]+) g protein, (-?[\d.]+) g fat and (-?[\d.]+) g carbs per 100 g, served as a "(\w+)"$/;

runFeature('features/custom-foods.feature', [
  [
    'a signed-in account with health data on',
    async (w) => {
      w.storage = createMemoryStorage();
      w.store = createLocalAccountStore({ storage: w.storage, iterations: ITERATIONS, recoveryIterations: ITERATIONS });
      w.session = await w.store.create('alex', 'correct horse');
      w.data = setPreference(w.session.data, 'healthData', true);
    },
  ],
  [
    ADD,
    (w, tryOnly, name, kcal, proteinG, fatG, carbsG, shape) =>
      attempt(w, () => {
        w.data = addCustomFood(w.data, { name, kcal: Number(kcal), proteinG: Number(proteinG), fatG: Number(fatG), carbsG: Number(carbsG), shape });
      }),
  ],
  [
    /^I have added the food "([^"]+)" with (\d+) kcal per 100 g(?:, served as a "(\w+)")?$/,
    (w, name, kcal, shape = 'heap') => {
      w.data = addCustomFood(w.data, { name, kcal: Number(kcal), proteinG: 3.5, fatG: 4, carbsG: 28, shape });
    },
  ],
  ['I change {string} to {int} kcal per 100 g', (w, name, kcal) => {
    const f = mine(w, name);
    w.data = updateCustomFood(w.data, f.id, { ...f, kcal });
  }],
  ['I remove the food {string}', (w, name) => (w.data = removeCustomFood(w.data, mine(w, name).id))],
  [
    'I have logged {int} g of {string} in my diary',
    (w, grams, name) => {
      const { key, food } = lookupFood(name, table(w));
      w.data = addDiaryEntry(w.data, { date: '2026-12-21', meal: 'lunch', source: 'manual', items: [{ name: key, grams, ...portionNutrition(food, grams) }] });
    },
  ],

  ['my foods list {string}', (w, name) => expect(w.data.customFoods.map((f) => f.name)).toContain(name)],
  ['I have no foods of my own', (w) => expect(w.data.customFoods).toEqual([])],
  ['{string} is offered for {string}', (w, name) => expect(photoFoodKeys(w.data.customFoods)).toContain(name)],
  ['the food is refused with {string}', (w, code) => expect(w.error?.code).toBe(code)],
  ['{string} has {int} kcal per 100 g', (w, name, kcal) => expect(mine(w, name).kcal).toBe(kcal)],
  [
    'my diary still has {int} g of {string} at {int} kcal',
    (w, grams, name, kcal) => {
      const item = w.data.diary.at(-1).items[0];
      expect(item).toMatchObject({ name, grams, kcal });
    },
  ],

  [
    'a photo shows a {int} cm plate {int} pixels across, seen from straight above, with the food covering {int} pixels',
    (w, cm, px, area) => (w.photo = { plateDiameterCm: cm, plate: { majorPx: px, minorPx: px }, foodAreaPx: area }),
  ],
  ['I say the food is {string}', (w, key) => (w.portion = estimatePortion({ ...w.photo, foodKey: key }, table(w)))],
  [
    'the portion is about {int} g, between {int} and {int} g',
    (w, g, low, high) => expect(w.portion.grams).toEqual({ estimate: g, low, high }),
  ],
  ['it is about {int} kcal', (w, kcal) => expect(w.portion.kcal.estimate).toBe(kcal)],

  ['the diary reads {string} as the built-in food {string}', (w, typed, key) => expect(lookupFood(typed, table(w)).key).toBe(key)],
  [
    'the diary reads {string} as my food {string}',
    (w, typed, key) => {
      w.match = lookupFood(typed, table(w));
      expect(w.match.key).toBe(key);
      expect(w.match.food.custom).toBe(true);
    },
  ],
  ['{int} g of it is {int} kcal', (w, grams, kcal) => expect(portionNutrition(w.match.food, grams).kcal).toBe(kcal)],

  [
    'I sign out and sign back in',
    async (w) => {
      await w.store.save(w.session, w.data);
      w.session = await w.store.signIn('alex', 'correct horse');
      w.data = w.session.data;
    },
  ],
  ['the device\'s storage doesn\'t contain {string}', (w, text) => expect(w.storage.dump().toLowerCase()).not.toContain(text)],
]);
