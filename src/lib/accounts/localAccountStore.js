// On-device accounts. Implements the account store interface
//   create(username, password)          -> session (with newRecoveryCodes)
//   signIn(username, password)          -> session
//   save(session, data)                 -> session
//   recover(username, code, password)   -> session (with one replacement code)
//   regenerateRecoveryCodes(session)    -> session (with a new set of codes)
//   recoveryCodeCount(username)         -> number
//   remove(username, password)
//   remember(session) / resume() / touch() / signOut()   "keep me signed in"
// so a cloud backend can replace it later (docs/DESIGN-DIET.md).
//
// Keys (version 2): a random 256-bit data key encrypts the account's data.
// Copies of the data key are encrypted ("wrapped") by a key made from the
// password and by a key made from each recovery code, so a code can unlock
// the data and set a new password. Codes themselves are never stored; each
// slot keeps only a salt, a short hash to find it, and the wrapped key.
// Version 1 accounts (data key made straight from the password) are upgraded
// at their next sign-in.
//
// A session is { username, data, newRecoveryCodes? } plus the data key, kept
// in memory.
//
// Keep me signed in: the data key is wrapped by a device key, a
// non-extractable AES-GCM key held in a key vault (IndexedDB in the browser),
// so no script can read its bytes. localStorage keeps only the username, the
// wrapped key and when the app was last used. After REMEMBER_IDLE_MS without
// use, both are deleted and the password is needed again. Signing out,
// deleting the account or recovering its password forgets the device too.

import { AccountError, emptyAccountData, normalizeAccountData } from './accountData.js';
import {
  DEFAULT_ITERATIONS,
  decryptBytes,
  decryptJson,
  deriveKeys,
  encryptBytes,
  encryptJson,
  fromBase64,
  importDataKey,
  randomBytes,
  sameText,
  sha256Hex,
  toBase64,
} from './crypto.js';
import { CODE_COUNT, generateCodes, normalizeCode } from './recoveryCodes.js';

const PREFIX = 'fs-account:';
const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;
export const MIN_PASSWORD_LENGTH = 8;
/** Codes carry 80 random bits, so fewer rounds than for passwords are enough. */
export const DEFAULT_RECOVERY_ITERATIONS = 100_000;

const KEY = Symbol('key');
const REMEMBERED = 'fs-remembered';
const DEVICE_KEY = 'fs-device-key';
/** A remembered sign-in ends after a week without using the app. */
export const REMEMBER_IDLE_MS = 7 * 24 * 60 * 60 * 1000;

export function normalizeUsername(name) {
  return String(name ?? '').trim().toLowerCase();
}

const codeId = async (normalized) => (await sha256Hex(`fs-recovery:${normalized}`)).slice(0, 16);

export function createLocalAccountStore({
  storage = globalThis.localStorage,
  iterations = DEFAULT_ITERATIONS,
  recoveryIterations = DEFAULT_RECOVERY_ITERATIONS,
  vault = null,
  now = () => Date.now(),
  maxIdleMs = REMEMBER_IDLE_MS,
} = {}) {
  const read = (username) => {
    const raw = storage.getItem(PREFIX + username);
    return raw ? JSON.parse(raw) : null;
  };
  const write = (username, record) => storage.setItem(PREFIX + username, JSON.stringify(record));

  async function passwordSlot(password, rawKey) {
    const salt = randomBytes(16);
    const { verifier, key } = await deriveKeys(password, salt, iterations);
    return { salt: toBase64(salt), iterations, verifier, wrapped: await encryptBytes(key, rawKey) };
  }

  async function recoverySlots(rawKey, count = CODE_COUNT) {
    const codes = generateCodes(count);
    const slots = [];
    for (const code of codes) {
      const n = normalizeCode(code);
      const salt = randomBytes(16);
      const { key } = await deriveKeys(n, salt, recoveryIterations);
      slots.push({ id: await codeId(n), salt: toBase64(salt), iterations: recoveryIterations, wrapped: await encryptBytes(key, rawKey) });
    }
    return { slots, codes };
  }

  async function session(username, rawKey, data, newRecoveryCodes) {
    const dataKey = await importDataKey(rawKey);
    const s = { username, data, [KEY]: { rawKey, dataKey } };
    if (newRecoveryCodes) s.newRecoveryCodes = newRecoveryCodes;
    return s;
  }

  // --- Keep me signed in -------------------------------------------------

  const readRemembered = () => {
    try {
      return JSON.parse(storage.getItem(REMEMBERED) ?? 'null');
    } catch {
      return null;
    }
  };

  async function forgetDevice() {
    storage.removeItem(REMEMBERED);
    await vault?.delete(DEVICE_KEY).catch(() => {});
  }

  /** Forget the device if it remembers this account. */
  async function forgetIfRemembered(username) {
    if (readRemembered()?.username === username) await forgetDevice();
  }

  // ------------------------------------------------------------------------

  function checkPassword(password) {
    if (String(password ?? '').length < MIN_PASSWORD_LENGTH) throw new AccountError('weak-password');
  }

  /** Check the password. Returns the record and the key made from the password. */
  async function unlock(username, password) {
    const record = read(username);
    const slot = record?.version >= 2 ? record.password : record;
    // Derive anyway for unknown names so both failures take similar time.
    const salt = slot ? fromBase64(slot.salt) : randomBytes(16);
    const { verifier, key } = await deriveKeys(password, salt, slot?.iterations ?? iterations);
    if (!slot || !sameText(verifier, slot.verifier)) throw new AccountError('invalid-credentials');
    return { record, key };
  }

  async function newRecord(rawKey, password, data, createdAt) {
    const { slots, codes } = await recoverySlots(rawKey);
    const record = {
      version: 2,
      createdAt,
      password: await passwordSlot(password, rawKey),
      recovery: slots,
      ...(await encryptJson(await importDataKey(rawKey), data)),
    };
    return { record, codes };
  }

  return {
    listUsernames() {
      const names = [];
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (k?.startsWith(PREFIX)) names.push(k.slice(PREFIX.length));
      }
      return names.sort();
    },

    recoveryCodeCount(name) {
      return read(normalizeUsername(name))?.recovery?.length ?? 0;
    },

    async create(name, password) {
      const username = normalizeUsername(name);
      if (!USERNAME_RE.test(username)) throw new AccountError('invalid-username');
      checkPassword(password);
      if (read(username)) throw new AccountError('username-taken');

      const rawKey = randomBytes(32);
      const data = emptyAccountData();
      const { record, codes } = await newRecord(rawKey, password, data, new Date().toISOString());
      write(username, record);
      return session(username, rawKey, data, codes);
    },

    async signIn(name, password) {
      const username = normalizeUsername(name);
      const { record, key } = await unlock(username, password);

      if (record.version >= 2) {
        const rawKey = await decryptBytes(key, record.password.wrapped);
        const data = normalizeAccountData(await decryptJson(await importDataKey(rawKey), record));
        return session(username, rawKey, data);
      }

      // Version 1: the password key encrypted the data directly. Move to a
      // random data key and hand out recovery codes.
      const data = normalizeAccountData(await decryptJson(key, record));
      const rawKey = randomBytes(32);
      const upgraded = await newRecord(rawKey, password, data, record.createdAt);
      write(username, upgraded.record);
      return session(username, rawKey, data, upgraded.codes);
    },

    async save(current, data) {
      const record = read(current.username);
      const keys = current[KEY];
      if (!record || !keys) throw new AccountError('signed-out');
      write(current.username, { ...record, ...(await encryptJson(keys.dataKey, data)) });
      return { ...current, data };
    },

    async recover(name, code, newPassword) {
      checkPassword(newPassword); // before anything else, so a weak password never uses up a code
      const username = normalizeUsername(name);
      const record = read(username);
      const n = normalizeCode(code);
      const id = await codeId(n);
      const slot = record?.recovery?.find((s) => s.id === id);

      // Derive anyway when there's no match so failures take similar time.
      const { key } = await deriveKeys(n, slot ? fromBase64(slot.salt) : randomBytes(16), slot?.iterations ?? recoveryIterations);
      if (!slot) throw new AccountError('invalid-credentials');
      let rawKey;
      try {
        rawKey = await decryptBytes(key, slot.wrapped);
      } catch {
        throw new AccountError('invalid-credentials');
      }

      // Retire the used code and add a fresh one in its place.
      const replacement = await recoverySlots(rawKey, 1);
      const updated = {
        ...record,
        password: await passwordSlot(newPassword, rawKey),
        recovery: record.recovery.filter((s) => s.id !== id).concat(replacement.slots),
      };
      write(username, updated);
      await forgetIfRemembered(username);
      const data = normalizeAccountData(await decryptJson(await importDataKey(rawKey), record));
      return session(username, rawKey, data, replacement.codes);
    },

    async regenerateRecoveryCodes(current) {
      const record = read(current.username);
      const keys = current[KEY];
      if (!record || !keys) throw new AccountError('signed-out');
      const { slots, codes } = await recoverySlots(keys.rawKey);
      write(current.username, { ...record, recovery: slots });
      return { ...current, newRecoveryCodes: codes };
    },

    async remove(name, password) {
      const username = normalizeUsername(name);
      await unlock(username, password);
      storage.removeItem(PREFIX + username);
      await forgetIfRemembered(username);
    },

    /** Keep this session signed in on this device. Resolves false if the browser can't hold the key. */
    async remember(current) {
      const keys = current?.[KEY];
      if (!keys) throw new AccountError('signed-out');
      if (!vault) return false;
      try {
        const deviceKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
        await vault.set(DEVICE_KEY, deviceKey);
        const wrapped = await encryptBytes(deviceKey, keys.rawKey);
        storage.setItem(REMEMBERED, JSON.stringify({ username: current.username, wrapped, lastActive: now() }));
        return true;
      } catch {
        await forgetDevice();
        return false;
      }
    },

    /**
     * Open the remembered session, if there is one and it was used within
     * maxIdleMs. Resolves { session } or { session: null, reason } where
     * reason is 'none', 'expired' or 'unavailable'.
     */
    async resume() {
      const saved = readRemembered();
      if (!saved) return { session: null, reason: 'none' };
      if (!(now() - saved.lastActive <= maxIdleMs)) {
        await forgetDevice();
        return { session: null, reason: 'expired' };
      }
      try {
        const deviceKey = await vault?.get(DEVICE_KEY);
        const record = read(saved.username);
        if (!deviceKey || record?.version !== 2) throw new Error('missing');
        const rawKey = await decryptBytes(deviceKey, saved.wrapped);
        const data = normalizeAccountData(await decryptJson(await importDataKey(rawKey), record));
        storage.setItem(REMEMBERED, JSON.stringify({ ...saved, lastActive: now() }));
        return { session: await session(saved.username, rawKey, data) };
      } catch {
        await forgetDevice();
        return { session: null, reason: 'unavailable' };
      }
    },

    /** Record that the app is being used, which pushes back the automatic sign-out. */
    async touch() {
      const saved = readRemembered();
      if (saved && now() - saved.lastActive <= maxIdleMs) {
        storage.setItem(REMEMBERED, JSON.stringify({ ...saved, lastActive: now() }));
      }
    },

    /** When the remembered sign-in will end if the app isn't used, or null. */
    rememberedUntil() {
      const saved = readRemembered();
      return saved ? saved.lastActive + maxIdleMs : null;
    },

    signOut: forgetDevice,
  };
}
