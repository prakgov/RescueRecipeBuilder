import { expect } from 'vitest';
import { runFeature } from './support/gherkin.js';
import { createMemoryStorage } from './support/memoryStorage.js';
import { createMemoryKeyVault } from '../src/lib/accounts/keyVault.js';
import { createLocalAccountStore } from '../src/lib/accounts/localAccountStore.js';
import { emptyAccountData, saveDietPlan, setPreference } from '../src/lib/accounts/accountData.js';

// Few PBKDF2 rounds keep the scenarios fast; the app uses the real defaults.
const ITERATIONS = 1000;
const UNIT_MS = { minute: 60_000, hour: 3_600_000, day: 86_400_000 };

/** "6 days 23 hours" → milliseconds. */
function duration(text) {
  let ms = 0;
  for (const [, n, unit] of text.matchAll(/(\d+)\s+(minute|hour|day)s?/g)) ms += Number(n) * UNIT_MS[unit];
  if (!ms) throw new Error(`Can't read the duration "${text}"`);
  return ms;
}

/** A new store over the same storage and key vault: what reopening the app does. */
function openStore(w) {
  w.store = createLocalAccountStore({
    storage: w.storage,
    vault: w.vault,
    now: () => w.clock,
    iterations: ITERATIONS,
    recoveryIterations: ITERATIONS,
  });
}

const withPlan = (data, kcal) => saveDietPlan(setPreference(data, 'healthData', true), { plan: { kcal } });

async function signIn(w, name, password, keep) {
  w.session = await w.store.signIn(name, password);
  w.remembered = keep ? await w.store.remember(w.session) : false;
}

runFeature('features/remember-device.feature', [
  [
    'a fresh device',
    (w) => {
      w.storage = createMemoryStorage();
      w.vault = createMemoryKeyVault();
      w.clock = Date.UTC(2026, 11, 1, 9, 0);
      openStore(w);
    },
  ],
  [
    'an account {string} with password {string} and a {int} kcal plan',
    async (w, name, password, kcal) => {
      const s = await w.store.create(name, password);
      w.codes = s.newRecoveryCodes;
      await w.store.save(s, withPlan(emptyAccountData(), kcal));
    },
  ],
  ['this browser can\'t store keys', (w) => {
    w.vault = null;
    openStore(w);
  }],

  ['I sign in as {string} with {string} and keep me signed in', (w, n, p) => signIn(w, n, p, true)],
  ['I sign in as {string} with {string} without keeping me signed in', (w, n, p) => signIn(w, n, p, false)],
  ['I close the app', (w) => {
    w.session = null;
    openStore(w);
  }],
  [
    /^I open the app (.+) later$/,
    async (w, later) => {
      w.clock += duration(later);
      w.resumed = await w.store.resume();
      w.session = w.resumed.session;
    },
  ],
  [/^I use the app (.+) later$/, async (w, later) => {
    w.clock += duration(later);
    await w.store.touch();
  }],
  ['I change my plan to {int} kcal', async (w, kcal) => {
    w.session = await w.store.save(w.session, withPlan(w.session.data, kcal));
  }],
  ['I sign out', async (w) => {
    await w.store.signOut();
    w.session = null;
  }],
  ['I delete the account {string} with password {string}', async (w, name, password) => {
    await w.store.remove(name, password);
    w.session = null;
  }],
  ['I recover {string} with a recovery code and new password {string}', async (w, name, password) => {
    w.session = null;
    openStore(w); // recovering happens from the sign-in screen
    await w.store.recover(name, w.codes[0], password);
  }],

  ['I am signed in as {string}', (w, name) => expect(w.session?.username).toBe(name)],
  ['my plan is {int} kcal', (w, kcal) => expect(w.session.data.plan.kcal).toBe(kcal)],
  ['I am not signed in', (w) => {
    expect(w.session).toBeNull();
    expect(w.resumed?.reason).not.toBe('expired');
  }],
  ['I am signed out because I was away a week', (w) => {
    expect(w.session).toBeNull();
    expect(w.resumed.reason).toBe('expired');
  }],
  [
    'nothing about the remembered sign-in is left on the device',
    async (w) => {
      expect(w.storage.getItem('fs-remembered')).toBeNull();
      expect(await w.vault.get('fs-device-key')).toBeNull();
    },
  ],
  [
    'the device\'s storage doesn\'t contain my password or my plan',
    (w) => {
      const all = w.storage.dump();
      expect(all).not.toContain('correct horse');
      expect(all).not.toContain('"kcal"');
      expect(w.storage.getItem('fs-remembered')).toBeTruthy();
    },
  ],
  [
    'the key that unlocks the remembered sign-in can\'t be exported',
    async (w) => {
      const key = await w.vault.get('fs-device-key');
      expect(key.extractable).toBe(false);
      await expect(crypto.subtle.exportKey('raw', key)).rejects.toThrow();
    },
  ],
  ['I am told the device can\'t remember me', (w) => expect(w.remembered).toBe(false)],
]);
