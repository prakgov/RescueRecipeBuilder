import { expect } from 'vitest';
import { runFeature } from './support/gherkin.js';
import { createMemoryStorage } from './support/memoryStorage.js';
import { createLocalAccountStore } from '../src/lib/accounts/localAccountStore.js';
import { addWeighIn, cameraAction, saveDietPlan, setPreference } from '../src/lib/accounts/accountData.js';

// Few PBKDF2 rounds keep the scenarios fast; the app uses the real default.
const ITERATIONS = 1000;

const PREFS = { 'health data storage': 'healthData', 'camera access': 'camera', 'online barcode lookup': 'barcodeLookup' };
const toValue = (v) => (v === 'on' ? true : v === 'off' ? false : v);
const fromValue = (v) => (v === true ? 'on' : v === false ? 'off' : v);

async function attempt(w, fn) {
  w.error = null;
  try {
    return await fn();
  } catch (e) {
    w.error = e;
    return null;
  }
}

async function update(w, change) {
  w.session = await w.store.save(w.session, change(w.session.data));
}

const signIn = async (w, name, password) => {
  w.session = (await attempt(w, () => w.store.signIn(name, password))) ?? w.session;
};
const create = async (w, name, password) => {
  w.session = (await attempt(w, () => w.store.create(name, password))) ?? w.session;
};
const expectError = (w, code) => {
  expect(w.error?.code).toBe(code);
};

runFeature('features/accounts.feature', [
  [
    'a fresh device',
    (w) => {
      w.storage = createMemoryStorage();
      w.store = createLocalAccountStore({ storage: w.storage, iterations: ITERATIONS });
      w.session = null;
    },
  ],
  ['an account {string} with password {string}', (w, n, p) => create(w, n, p)],
  ['I create an account {string} with password {string}', (w, n, p) => create(w, n, p)],
  ['I try to create an account {string} with password {string}', (w, n, p) => create(w, n, p)],
  ['I sign out', (w) => (w.session = null)],
  [
    'I sign in as {string} with password {string}',
    async (w, n, p) => {
      w.session = null;
      await signIn(w, n, p);
    },
  ],
  ['I have agreed to store health data', (w) => update(w, (d) => setPreference(d, 'healthData', true))],
  [
    /^I (?:try to )?save a diet plan with a calorie target of (\d+) kcal$/,
    (w, kcal) => attempt(w, () => update(w, (d) => saveDietPlan(d, { plan: { kcal: Number(kcal) } }))),
  ],
  ['I log a weigh-in of {int} kg on {string}', (w, kg, date) => update(w, (d) => addWeighIn(d, { date, kg }))],
  [
    /^I set (health data storage|camera access|online barcode lookup) to "([^"]+)"$/,
    (w, name, value) => update(w, (d) => setPreference(d, PREFS[name], toValue(value))),
  ],
  [
    /^I (?:try to )?delete the account with password "([^"]+)"$/,
    (w, p) => attempt(w, () => w.store.remove(w.session.username, p)),
  ],

  ['I am signed in as {string}', (w, n) => expect(w.session?.username).toBe(n)],
  [/^(?:sign-in|account creation|saving|deleting) fails with "([^"]+)"$/, (w, code) => expectError(w, code)],
  ['browser storage does not contain {string}', (w, text) => expect(w.storage.dump()).not.toContain(text)],
  ['browser storage is empty', (w) => expect(w.storage.length).toBe(0)],
  ['my diet plan has a calorie target of {int} kcal', (w, kcal) => expect(w.session.data.plan.kcal).toBe(kcal)],
  [
    /^(health data storage|camera access|online barcode lookup) is "([^"]+)"$/,
    (w, name, value) => expect(fromValue(w.session.data.preferences[PREFS[name]])).toBe(value),
  ],
  ['I have no diet plan', (w) => expect(w.session.data.plan).toBeNull()],
  ['I have no weigh-ins', (w) => expect(w.session.data.weighIns).toEqual([])],
  ['snapping a meal will {string}', (w, action) => expect(cameraAction(w.session.data.preferences)).toBe(action)],
  [
    'signing in as {string} with password {string} fails with {string}',
    async (w, n, p, code) => {
      await signIn(w, n, p);
      expectError(w, code);
    },
  ],
]);
