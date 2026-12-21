/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { createLocalAccountStore } from '../lib/accounts/localAccountStore.js';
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

/**
 * The signed-in account. The session (with its encryption key) lives only in
 * memory, so closing or reloading the tab signs out.
 */
export function AccountProvider({ children, store: injected }) {
  const storeRef = useRef(injected ?? createLocalAccountStore());
  const [session, setSessionState] = useState(null);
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

  const create = useCallback(
    (name, password) => run(async () => setSession(await storeRef.current.create(name, password))),
    [run, setSession],
  );
  const signIn = useCallback(
    (name, password) => run(async () => setSession(await storeRef.current.signIn(name, password))),
    [run, setSession],
  );
  const signOut = useCallback(() => setSession(null), [setSession]);
  const recover = useCallback(
    (name, code, password) => run(async () => setSession(await storeRef.current.recover(name, code, password))),
    [run, setSession],
  );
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
      }),
    [run, setSession],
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
  }, [busy, session, create, signIn, signOut, remove, update, recover, regenerateCodes, dismissCodes]);

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount() {
  const ctx = useContext(AccountContext);
  if (!ctx) throw new Error('useAccount must be used inside <AccountProvider>');
  return ctx;
}
