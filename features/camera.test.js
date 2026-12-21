import { expect } from 'vitest';
import { runFeature } from './support/gherkin.js';
import { decideBarcodeInput, decideCameraStart } from '../src/lib/camera/cameraFlow.js';
import { isValidBarcode } from '../src/lib/camera/barcode.js';
import { fetchProduct, portionNutrition } from '../src/lib/camera/openFoodFacts.js';
import { estimatePortion } from '../src/lib/camera/portion.js';

/** A fake fetch that records calls and answers like the Open Food Facts API. */
function fakeOpenFoodFacts(products) {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    const code = url.match(/product\/(\d+)/)[1];
    const product = products[code];
    return {
      ok: true,
      json: async () => (product ? { status: 1, code, product } : { status: 0, code, status_verbose: 'product not found' }),
    };
  };
  return { calls, fetchImpl };
}

async function attempt(w, fn) {
  w.error = null;
  try {
    return await fn();
  } catch (e) {
    w.error = e;
    return null;
  }
}

runFeature(
  'features/camera.feature',
  [
    ['my camera choice is {string}', (w, c) => (w.camera.preference = c)],
    ['the browser camera permission is {string}', (w, p) => (w.camera.browserPermission = p)],
    [/^this device (has|does not have) a camera$/, (w, has) => (w.camera.hasCamera = has === 'has')],
    ['I tap "Snap a meal"', (w) => (w.action = decideCameraStart(w.camera))],
    ['this browser cannot detect barcodes', (w) => (w.barcodeSupported = false)],
    [
      'I choose to scan a barcode',
      (w) => (w.action = decideBarcodeInput({ ...w.camera, barcodeDetector: w.barcodeSupported })),
    ],
    ['the app will {string}', (w, action) => expect(w.action).toBe(action)],

    ['I enter the barcode {string}', (w, code) => (w.valid = isValidBarcode(code))],
    [/^the barcode is (valid|invalid)$/, (w, v) => expect(w.valid).toBe(v === 'valid')],
    ['online barcode lookup is {string}', (w, v) => (w.lookupEnabled = v === 'on')],
    [
      'Open Food Facts knows {string} as {string} with {int} kcal, {int} g protein, {int} g fat and {int} g carbs per 100 g',
      (w, code, name, kcal, protein, fat, carbs) => {
        w.products[code] = {
          product_name: name,
          nutriments: { 'energy-kcal_100g': kcal, proteins_100g: protein, fat_100g: fat, carbohydrates_100g: carbs },
        };
      },
    ],
    ['Open Food Facts does not know {string}', (w, code) => delete w.products[code]],
    [
      'I look up the barcode {string}',
      async (w, code) => {
        w.off = fakeOpenFoodFacts(w.products);
        w.product = await attempt(w, () => fetchProduct(code, { enabled: w.lookupEnabled, fetchImpl: w.off.fetchImpl }));
      },
    ],
    ['the lookup fails with {string}', (w, code) => expect(w.error?.code).toBe(code)],
    ['nothing was sent over the network', (w) => expect(w.off.calls).toEqual([])],
    [
      'I get {string} with {int} kcal per 100 g',
      (w, name, kcal) => {
        expect(w.product.name).toBe(name);
        expect(w.product.per100g.kcal).toBe(kcal);
      },
    ],
    ['a {int} g portion is {int} kcal', (w, g, kcal) => expect(portionNutrition(w.product.per100g, g).kcal).toBe(kcal)],

    ['my plate is {int} cm across', (w, cm) => (w.photo.plateDiameterCm = cm)],
    [
      'the plate shows as an ellipse {int} by {int} pixels',
      (w, major, minor) => (w.photo.plate = { majorPx: major, minorPx: minor }),
    ],
    ['no plate was found in the photo', (w) => (w.photo.plate = null)],
    ['the food covers {int} pixels', (w, px) => (w.photo.foodAreaPx = px)],
    [
      'I estimate the portion as {string}',
      (w, food) => (w.estimate = attemptSync(w, () => estimatePortion({ ...w.photo, foodKey: food }))),
    ],
    ['the food covers about {int} square cm', (w, cm2) => expect(Math.round(w.estimate.areaCm2)).toBe(cm2)],
    [
      'the portion is about {int} g, between {int} and {int} g',
      (w, g, low, high) => expect(w.estimate.grams).toEqual({ estimate: g, low, high }),
    ],
    [
      'the calories are between {int} and {int} kcal',
      (w, low, high) => expect([w.estimate.kcal.low, w.estimate.kcal.high]).toEqual([low, high]),
    ],
    ['the estimate fails with {string}', (w, code) => expect(w.error?.code).toBe(code)],
  ],
  {
    world: () => ({
      camera: { preference: 'ask', browserPermission: 'prompt', hasCamera: true },
      barcodeSupported: true,
      products: {},
      photo: {},
    }),
  },
);

function attemptSync(w, fn) {
  w.error = null;
  try {
    return fn();
  } catch (e) {
    w.error = e;
    return null;
  }
}
