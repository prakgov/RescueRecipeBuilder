import { expect } from 'vitest';
import { runFeature } from './support/gherkin.js';
import { resolveTheme, loadThemeChoice, saveThemeChoice, chartColors, contrastRatio } from '../src/lib/theme.js';

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
  };
}

const blockedStorage = {
  getItem() { throw new Error('SecurityError'); },
  setItem() { throw new Error('SecurityError'); },
  removeItem() { throw new Error('SecurityError'); },
};

runFeature(
  'features/color-themes.feature',
  [
    ['my theme choice is {string}', (w, c) => (w.choice = c)],
    ['my device prefers {word} colours', (w, d) => (w.prefersDark = d === 'dark')],
    ['the app shows the {string} theme', (w, t) => expect(resolveTheme(w.choice, w.prefersDark)).toBe(t)],

    ['I have never chosen a theme', (w) => (w.storage = memoryStorage())],
    ['my theme choice is read as {string}', (w, c) => expect(loadThemeChoice(w.storage)).toBe(c)],
    [
      'I choose the {string} theme',
      (w, c) => {
        w.storage ??= memoryStorage();
        try { saveThemeChoice(w.storage, c); } catch (e) { w.error = e; }
      },
    ],
    ['I come back later', () => {}],
    [
      'the saved theme choice is {string}',
      (w, v) => {
        w.storage = memoryStorage();
        w.storage.setItem('fs-theme', v);
      },
    ],
    ['the browser blocks storage', (w) => (w.storage = blockedStorage)],
    ['no error is shown', (w) => expect(w.error).toBeUndefined()],

    ['the {string} theme', (w, t) => (w.colors = chartColors(t))],
    [
      'chart labels have a contrast of at least {float} to 1 with the background',
      (w, min) => expect(contrastRatio(w.colors.text, w.colors.background)).toBeGreaterThanOrEqual(min),
    ],
    [
      'chart bars and lines have a contrast of at least {int} to 1 with the background',
      (w, min) => {
        expect(contrastRatio(w.colors.bar, w.colors.background)).toBeGreaterThanOrEqual(min);
        expect(contrastRatio(w.colors.line, w.colors.background)).toBeGreaterThanOrEqual(min);
      },
    ],
  ],
  { world: () => ({}) },
);
