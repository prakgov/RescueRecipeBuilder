/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { createLocalAccountStore } from '../lib/accounts/localAccountStore.js';
import { createIndexedDbKeyVault } from '../lib/accounts/keyVault.js';
import * as rules from '../lib/accounts/accountData.js';
import * as foods from '../lib/nutrition/customFoods.js';

const AccountContext = createContext(null);

/** Plain-English messages for the error codes the account rules throw. */
export const ACCOUNT_MESSAGES = {
  'invalid-credentials': 'That name and password don’t match an account on this device.',
  'username-taken': 'That name is already used on this device.',
  'invalid-username': 'Use 3–32 letters, numbers, dots, dashes or underscores.',
  'weak-password': 'Use at least 8 characters.',
  'health-consent-required': 'Turn on “Store my health data” in Account first.',
  'invalid-weight': 'Enter a weight between 20 and 400 kg.',
  'signed-out': 'You’ve been signed out. Sign in again to save.',
  'invalid-recovery': 'That name and recovery code don’t match an account on this device. Each code works once.',
  'food-name-required': 'Give the food a name.',
  'food-name-too-long': `Keep the name under ${foods.MAX_NAME} characters.`,
  'food-exists': 'There’s already a food with that name. Pick it from the list, or use a different name.',
  'invalid-kcal': `Calories per 100 g should be between 0 and ${foods.MAX_KCAL}.`,
  'invalid-macros': 'Protein, fat and carbs are grams per 100 g, so each is 0–100 and together at most 100.',
  'invalid-shape': 'Choose how the food sits on a plate.',
};

export function accountMessage(error) {
  return ACCOUNT_MESSAGES[error?.code] ?? 'Something went wrong. Please try again.';
}

/** Activity is recorded at most this often, so clicks don't write to storage constantly. */
const TOUCH_EVERY_MS = 60_000;

/**
 * The signed-in account. The session (with its encryption key) lives in
 * memory; with "keep me signed in", the store can reopen it after a reload
 * until a week passes without use.
 */
export function AccountProvider({ children, store: injected }) {
  const storeRef = useRef(null);
  storeRef.current ??= injected ?? createLocalAccountStore({ vault: createIndexedDbKeyVault() });
  const [session, setSessionState] = useState(null);
  const [restoring, setRestoring] = useState(true);
  const [rememberedUntil, setRememberedUntil] = useState(null);
  const lastTouch = useRef(0);
  const sessionRef = useRef(null); // latest session, so quick successive updates build on each other
  const setSession = useCallback((s) => {
    sessionRef.current = s;
    setSessionState(s);
  }, []);
  const [busy, setBusy] = useState(false);
  const queue = useRef(Promise.resolve());

  const run = useCallback(async (fn) => {
    setBusy(true);
    try {
      return await fn();
    } finally {
      setBusy(false);
    }
  }, []);

  const refreshRemembered = useCallback(() => setRememberedUntil(storeRef.current.rememberedUntil?.() ?? null), []);

  /** Keep (or stop keeping) the current session signed in on this device. */
  const setRemember = useCallback(
    async (keep, s = sessionRef.current) => {
      if (keep) {
        const ok = await storeRef.current.remember(s);
        if (!ok) toast('This browser can’t keep you signed in, so you’ll need your password next time.', { icon: 'ℹ️' });
      } else {
        await storeRef.current.signOut();
      }
      refreshRemembered();
    },
    [refreshRemembered],
  );

  const startSession = useCallback(
    async (s, remember) => {
      setSession(s);
      if (remember) await setRemember(true, s);
      else refreshRemembered();
    },
    [setSession, setRemember, refreshRemembered],
  );

  const create = useCallback(
    (name, password, { remember = false } = {}) =>
      run(async () => startSession(await storeRef.current.create(name, password), remember)),
    [run, startSession],
  );
  const signIn = useCallback(
    (name, password, { remember = false } = {}) =>
      run(async () => startSession(await storeRef.current.signIn(name, password), remember)),
    [run, startSession],
  );
  const signOut = useCallback(async () => {
    await storeRef.current.signOut();
    setSession(null);
    refreshRemembered();
  }, [setSession, refreshRemembered]);
  const recover = useCallback(
    (name, code, password) => run(async () => startSession(await storeRef.current.recover(name, code, password), false)),
    [run, startSession],
  );

  // Reopen a remembered sign-in when the app starts.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { session: s, reason } = (await storeRef.current.resume?.()) ?? { session: null };
      if (cancelled) return;
      if (s) setSession(s);
      if (reason === 'expired') toast('You were signed out after a week without using FridgeSaver.', { icon: '🔒' });
      lastTouch.current = Date.now();
      refreshRemembered();
      setRestoring(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [setSession, refreshRemembered]);

  // Using the app pushes back the automatic sign-out; coming back to a tab
  // left open for over a week signs out first.
  useEffect(() => {
    if (!rememberedUntil || !session) return undefined;
    const onActivity = async () => {
      if (document.visibilityState === 'hidden') return;
      if (Date.now() > (storeRef.current.rememberedUntil?.() ?? Infinity)) {
        await storeRef.current.signOut();
        setSession(null);
        refreshRemembered();
        toast('You were signed out after a week without using FridgeSaver.', { icon: '🔒' });
        return;
      }
      if (Date.now() - lastTouch.current < TOUCH_EVERY_MS) return;
      lastTouch.current = Date.now();
      await storeRef.current.touch();
      refreshRemembered();
    };
    const events = ['pointerdown', 'keydown', 'visibilitychange'];
    events.forEach((e) => document.addEventListener(e, onActivity, { passive: true }));
    return () => events.forEach((e) => document.removeEventListener(e, onActivity));
  }, [rememberedUntil, session, setSession, refreshRemembered]);
  const regenerateCodes = useCallback(
    () => run(async () => setSession(await storeRef.current.regenerateRecoveryCodes(sessionRef.current))),
    [run, setSession],
  );
  /** Codes are shown once; this forgets them after the user has saved them. */
  const dismissCodes = useCallback(() => {
    const current = sessionRef.current;
    if (current) setSession({ ...current, newRecoveryCodes: undefined });
  }, [setSession]);
  const remove = useCallback(
    (password) =>
      run(async () => {
        await storeRef.current.remove(sessionRef.current.username, password);
        setSession(null);
        refreshRemembered();
      }),
    [run, setSession, refreshRemembered],
  );

  /** Apply a rule (data -> data) and save. Saves run one at a time, in order. */
  const update = useCallback(
    (change) => {
      const current = sessionRef.current;
      if (!current) return Promise.reject(new rules.AccountError('signed-out'));
      const next = { ...current, data: change(current.data) }; // throws on a broken rule
      setSession(next);
      const saving = queue.current.then(() => storeRef.current.save(next, next.data));
      queue.current = saving.catch(() => {});
      return saving;
    },
    [setSession],
  );

  const value = useMemo(() => {
    const data = session?.data ?? null;
    return {
      busy,
      restoring,
      rememberedUntil,
      setRemember,
      username: session?.username ?? null,
      signedIn: Boolean(session),
      newRecoveryCodes: session?.newRecoveryCodes ?? null,
      recoveryCodeCount: session ? storeRef.current.recoveryCodeCount(session.username) : 0,
      recover,
      regenerateCodes,
      dismissCodes,
      data,
      preferences: data?.preferences ?? rules.DEFAULT_PREFERENCES,
      listUsernames: () => storeRef.current.listUsernames(),
      create,
      signIn,
      signOut,
      remove,
      setPreference: (name, v) => update((d) => rules.setPreference(d, name, v)),
      saveDietPlan: (plan) => update((d) => rules.saveDietPlan(d, plan)),
      updatePlan: (patch) => update((d) => ({ ...d, plan: { ...d.plan, ...patch } })),
      addWeighIn: (w) => update((d) => rules.addWeighIn(d, w)),
      addDiaryEntry: (e) => update((d) => rules.addDiaryEntry(d, e)),
      removeDiaryEntry: (id) => update((d) => rules.removeDiaryEntry(d, id)),
      customFoods: data?.customFoods ?? [],
      addCustomFood: (food) => update((d) => foods.addCustomFood(d, food)),
      updateCustomFood: (id, food) => update((d) => foods.updateCustomFood(d, id, food)),
      removeCustomFood: (id) => update((d) => foods.removeCustomFood(d, id)),
    };
  }, [busy, restoring, rememberedUntil, setRemember, session, create, signIn, signOut, remove, update, recover, regenerateCodes, dismissCodes]);

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount() {
  const ctx = useContext(AccountContext);
  if (!ctx) throw new Error('useAccount must be used inside <AccountProvider>');
  return ctx;
}
