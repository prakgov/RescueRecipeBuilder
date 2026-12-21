import { expect } from 'vitest';
import { runFeature } from './support/gherkin.js';
import { createMemoryStorage } from './support/memoryStorage.js';
import { createLocalAccountStore } from '../src/lib/accounts/localAccountStore.js';
import { emptyAccountData, saveDietPlan, setPreference } from '../src/lib/accounts/accountData.js';
import { deriveKeys, encryptJson, randomBytes, toBase64 } from '../src/lib/accounts/crypto.js';

// Few PBKDF2 rounds keep the scenarios fast; the app uses the real defaults.
const ITERATIONS = 1000;

async function attempt(w, fn) {
  w.error = null;
  try {
    return await fn();
  } catch (e) {
    w.error = e;
    return null;
  }
}

const withPlan = (data, kcal) => saveDietPlan(setPreference(data, 'healthData', true), { plan: { kcal } });

/** Writes an account the way the first version of the store did (data key made from the password). */
async function writeVersion1Account(storage, username, password, data) {
  const salt = randomBytes(16);
  const { verifier, key } = await deriveKeys(password, salt, ITERATIONS);
  const box = await encryptJson(key, data);
  const record = { version: 1, salt: toBase64(salt), iterations: ITERATIONS, verifier, createdAt: new Date().toISOString(), ...box };
  storage.setItem(`fs-account:${username}`, JSON.stringify(record));
}

function codeFor(w, phrase) {
  const m = phrase.match(/^(old )?recovery code (\d+)(?: typed (.+))?$/);
  if (phrase === 'the new recovery code') return w.newCodes[0];
  if (phrase === 'a made-up code') return 'AAAA-BBBB-CCCC-DDDD';
  if (!m) throw new Error(`Unknown code phrase: ${phrase}`);
  const code = (m[1] ? w.oldCodes : w.codes)[Number(m[2]) - 1];
  switch (m[3]) {
    case 'in lower case':
      return code.toLowerCase();
    case 'without dashes':
      return code.replace(/-/g, '');
    case 'with extra spaces':
      return `  ${code.replace(/-/g, ' - ')}  `;
    default:
      return code;
  }
}

/** Remember codes the store hands out, as the app would show them. */
function collect(w, session) {
  if (!session) return;
  w.session = session;
  w.newCodes = session.newRecoveryCodes ?? [];
  if (w.newCodes.length === 8) w.codes = w.newCodes;
}

runFeature('features/account-recovery.feature', [
  [
    'a fresh device',
    (w) => {
      w.storage = createMemoryStorage();
      w.store = createLocalAccountStore({ storage: w.storage, iterations: ITERATIONS, recoveryIterations: ITERATIONS });
    },
  ],
  [
    'I create an account {string} with password {string}',
    async (w, n, p) => collect(w, await w.store.create(n, p)),
  ],
  [
    'an account {string} with password {string}',
    async (w, n, p) => collect(w, await w.store.create(n, p)),
  ],
  [
    'an account {string} with password {string} and a saved plan of {int} kcal',
    async (w, n, p, kcal) => {
      collect(w, await w.store.create(n, p));
      w.session = await w.store.save(w.session, withPlan(w.session.data, kcal));
    },
  ],
  [
    'an older account {string} with password {string} and a saved plan of {int} kcal',
    (w, n, p, kcal) => writeVersion1Account(w.storage, n, p, withPlan(emptyAccountData(), kcal)),
  ],
  ['I sign out', (w) => (w.session = null)],
  ['I sign in as {string} with password {string}', async (w, n, p) => collect(w, await w.store.signIn(n, p))],
  [
    /^I (?:try to )?recover "([^"]+)" with (.+) and new password "([^"]+)"$/,
    async (w, name, phrase, password) => {
      w.session = null;
      collect(w, await attempt(w, () => w.store.recover(name, codeFor(w, phrase), password)));
    },
  ],
  [
    'I make a new set of recovery codes',
    async (w) => {
      w.oldCodes = w.codes;
      collect(w, await w.store.regenerateRecoveryCodes(w.session));
    },
  ],

  ['I am given {int} recovery codes', (w, n) => expect(w.newCodes).toHaveLength(n)],
  ['I am given 1 new recovery code', (w) => expect(w.newCodes).toHaveLength(1)],
  ['the codes are all different', (w) => expect(new Set(w.codes).size).toBe(w.codes.length)],
  [
    'browser storage does not contain any of my recovery codes',
    (w) => {
      const dump = w.storage.dump();
      for (const code of w.codes) {
        expect(dump).not.toContain(code);
        expect(dump).not.toContain(code.replace(/-/g, ''));
      }
    },
  ],
  ['I am signed in as {string}', (w, n) => expect(w.session?.username).toBe(n)],
  ['my diet plan has a calorie target of {int} kcal', (w, kcal) => expect(w.session.data.plan.kcal).toBe(kcal)],
  ['the account has {int} recovery codes', (w, n) => expect(w.store.recoveryCodeCount('alex')).toBe(n)],
  ['recovery fails with {string}', (w, code) => expect(w.error?.code).toBe(code)],
  [
    'signing in as {string} with password {string} fails with {string}',
    async (w, n, p, code) => {
      await attempt(w, () => w.store.signIn(n, p));
      expect(w.error?.code).toBe(code);
    },
  ],
  [
    'signing in as {string} with password {string} works',
    async (w, n, p) => expect((await w.store.signIn(n, p)).username).toBe(n),
  ],
]);
