// Foods the user adds themselves, for when the photo estimate or the diary
// doesn't list what they ate. They are saved in the account (encrypted, like
// the diary) and merged into the nutrition table wherever foods are looked up.

import TABLE from '../../data/nutrition.json';
import { AccountError } from '../accounts/accountData.js';
import { SHAPES } from '../camera/portion.js';

export const CUSTOM_SHAPES = Object.keys(SHAPES); // heap, flat, chunky, leafy
/** How each shape is described to the user. */
export const SHAPE_LABELS = {
  heap: 'Heaped (rice, pasta, mash, porridge)',
  flat: 'Flat (fillets, bread, pancakes, omelette)',
  chunky: 'Chunky (roast veg, stews, curries, fruit)',
  leafy: 'Leafy (salads, greens)',
};

export const MAX_NAME = 40;
export const MAX_KCAL = 900; // pure fat is about 900 kcal per 100 g

const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

/** Lower case with single spaces, matching the built-in table's keys. */
export function normalizeFoodName(name) {
  return String(name ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function validate(input, others, table) {
  const name = normalizeFoodName(input.name);
  if (!name) throw new AccountError('food-name-required');
  if (name.length > MAX_NAME) throw new AccountError('food-name-too-long');
  if (table.foods[name] || table.aliases?.[name] || others.some((f) => f.name === name)) throw new AccountError('food-exists');

  const kcal = Number(input.kcal);
  if (!Number.isFinite(kcal) || kcal < 0 || kcal > MAX_KCAL) throw new AccountError('invalid-kcal');
  const macros = ['proteinG', 'fatG', 'carbsG'].map((k) => Number(input[k] ?? 0));
  if (macros.some((g) => !Number.isFinite(g) || g < 0 || g > 100) || macros.reduce((a, b) => a + b, 0) > 100) {
    throw new AccountError('invalid-macros');
  }
  if (!CUSTOM_SHAPES.includes(input.shape)) throw new AccountError('invalid-shape');

  const [proteinG, fatG, carbsG] = macros;
  return { name, kcal, proteinG, fatG, carbsG, shape: input.shape };
}

/** input: { name, kcal, proteinG, fatG, carbsG (per 100 g), shape: heap | flat | chunky | leafy } */
export function addCustomFood(data, input, table = TABLE) {
  const foods = data.customFoods ?? [];
  const food = validate(input, foods, table);
  return { ...data, customFoods: [...foods, { id: newId(), ...food }] };
}

export function updateCustomFood(data, id, input, table = TABLE) {
  const foods = data.customFoods ?? [];
  const food = validate(input, foods.filter((f) => f.id !== id), table);
  return { ...data, customFoods: foods.map((f) => (f.id === id ? { ...f, ...food } : f)) };
}

/** Past diary entries keep their own copy of the numbers, so they don't change. */
export function removeCustomFood(data, id) {
  return { ...data, customFoods: (data.customFoods ?? []).filter((f) => f.id !== id) };
}

/** The nutrition table with the user's foods added (marked custom: true). */
export function foodTableWith(customFoods = [], table = TABLE) {
  if (!customFoods.length) return table;
  const foods = { ...table.foods };
  for (const { name, kcal, proteinG, fatG, carbsG, shape } of customFoods) {
    foods[name] = { kcal, proteinG, fatG, carbsG, shape, custom: true };
  }
  return { ...table, foods };
}

/** Foods offered in "Snap a meal": the user's own first, then the built-in ones. */
export function photoFoodKeys(customFoods = [], table = TABLE) {
  return [...customFoods.map((f) => f.name), ...Object.keys(table.foods).filter((k) => table.foods[k].usda)];
}
