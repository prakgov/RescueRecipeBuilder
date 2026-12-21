// Product lookup in Open Food Facts (data under the Open Database License).
// Only runs when the user has turned on online barcode lookup; otherwise
// nothing is sent.

import { isValidBarcode } from './barcode.js';

const BASE = 'https://world.openfoodfacts.org/api/v2/product';
const FIELDS = 'product_name,brands,nutriments,serving_quantity,serving_size';

export class LookupError extends Error {
  constructor(code) {
    super(code);
    this.name = 'LookupError';
    this.code = code;
  }
}

const num = (v) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

export function parseProduct(code, product) {
  const n = product.nutriments ?? {};
  // Some products only list kJ; 1 kcal = 4.184 kJ.
  const kcal = num(n['energy-kcal_100g']) ?? (num(n.energy_100g) != null ? Math.round(num(n.energy_100g) / 4.184) : null);
  return {
    barcode: code,
    name: product.product_name || 'Unnamed product',
    brand: product.brands || '',
    per100g: {
      kcal,
      proteinG: num(n.proteins_100g),
      fatG: num(n.fat_100g),
      carbsG: num(n.carbohydrates_100g),
    },
    servingG: num(product.serving_quantity),
    servingLabel: product.serving_size || '',
    source: 'Open Food Facts (ODbL)',
  };
}

export async function fetchProduct(code, { enabled, fetchImpl = globalThis.fetch } = {}) {
  if (!enabled) throw new LookupError('lookup-disabled');
  if (!isValidBarcode(code)) throw new LookupError('invalid-barcode');
  let res;
  try {
    res = await fetchImpl(`${BASE}/${code}.json?fields=${FIELDS}`);
  } catch {
    throw new LookupError('offline');
  }
  if (res.status === 404) throw new LookupError('not-found');
  if (!res.ok) throw new LookupError('offline');
  const body = await res.json();
  if (body.status !== 1 || !body.product) throw new LookupError('not-found');
  const product = parseProduct(code, body.product);
  if (product.per100g.kcal == null) throw new LookupError('no-nutrition');
  return product;
}

export function portionNutrition(per100g, grams) {
  const scale = grams / 100;
  return {
    kcal: Math.round((per100g.kcal ?? 0) * scale),
    proteinG: Math.round((per100g.proteinG ?? 0) * scale * 10) / 10,
    fatG: Math.round((per100g.fatG ?? 0) * scale * 10) / 10,
    carbsG: Math.round((per100g.carbsG ?? 0) * scale * 10) / 10,
  };
}
