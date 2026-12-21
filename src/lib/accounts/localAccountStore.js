// On-device accounts. Implements the account store interface
//   create(username, password) -> session
//   signIn(username, password) -> session
//   save(session, data)        -> session
//   remove(username, password)
// so a cloud backend can replace it later (docs/DESIGN-DIET.md).
// A session is { username, data } plus the AES key, kept only in memory.

import { AccountError, emptyAccountData, normalizeAccountData } from './accountData.js';
import { DEFAULT_ITERATIONS, decryptJson, deriveKeys, encryptJson, randomBytes, sameText, toBase64, fromBase64 } from './crypto.js';

const PREFIX = 'fs-account:';
const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;
export const MIN_PASSWORD_LENGTH = 8;

const KEY = Symbol('key');

export function normalizeUsername(name) {
  return String(name ?? '').trim().toLowerCase();
}

export function createLocalAccountStore({ storage = globalThis.localStorage, iterations = DEFAULT_ITERATIONS } = {}) {
  const read = (username) => {
    const raw = storage.getItem(PREFIX + username);
    return raw ? JSON.parse(raw) : null;
  };

  async function unlock(username, password) {
    const record = read(username);
    // Derive anyway for unknown names so both failures take similar time.
    const salt = record ? fromBase64(record.salt) : randomBytes(16);
    const { verifier, key } = await deriveKeys(password, salt, record?.iterations ?? iterations);
    if (!record || !sameText(verifier, record.verifier)) throw new AccountError('invalid-credentials');
    return { record, key };
  }

  async function write(username, record, key, data) {
    const box = await encryptJson(key, data);
    storage.setItem(PREFIX + username, JSON.stringify({ ...record, ...box }));
  }

  const session = (username, key, data) => ({ username, data, [KEY]: key });

  return {
    listUsernames() {
      const names = [];
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (k?.startsWith(PREFIX)) names.push(k.slice(PREFIX.length));
      }
      return names.sort();
    },

    async create(name, password) {
      const username = normalizeUsername(name);
      if (!USERNAME_RE.test(username)) throw new AccountError('invalid-username');
      if (String(password ?? '').length < MIN_PASSWORD_LENGTH) throw new AccountError('weak-password');
      if (read(username)) throw new AccountError('username-taken');

      const salt = randomBytes(16);
      const { verifier, key } = await deriveKeys(password, salt, iterations);
      const record = { version: 1, salt: toBase64(salt), iterations, verifier, createdAt: new Date().toISOString() };
      const data = emptyAccountData();
      await write(username, record, key, data);
      return session(username, key, data);
    },

    async signIn(name, password) {
      const username = normalizeUsername(name);
      const { record, key } = await unlock(username, password);
      const data = normalizeAccountData(await decryptJson(key, record));
      return session(username, key, data);
    },

    async save(current, data) {
      const record = read(current.username);
      if (!record || !current[KEY]) throw new AccountError('signed-out');
      await write(current.username, record, current[KEY], data);
      return session(current.username, current[KEY], data);
    },

    async remove(name, password) {
      const username = normalizeUsername(name);
      await unlock(username, password);
      storage.removeItem(PREFIX + username);
    },
  };
}
