// What an account stores, and the rules for changing it. Pure functions that
// return new objects, so React state and the encrypted store stay in step.

export class AccountError extends Error {
  constructor(code, message = code) {
    super(message);
    this.name = 'AccountError';
    this.code = code;
  }
}

/** The most private choices: nothing is on until the user turns it on. */
export const DEFAULT_PREFERENCES = Object.freeze({
  healthData: false, // store diet plan, diary and weigh-ins
  camera: 'ask', // 'ask' | 'allowed' | 'never'
  barcodeLookup: false, // send barcodes to Open Food Facts
});

const CAMERA_CHOICES = ['ask', 'allowed', 'never'];

export function emptyAccountData() {
  return { version: 1, preferences: { ...DEFAULT_PREFERENCES }, profile: null, plan: null, diary: [], weighIns: [] };
}

/** Fill in anything missing from older saved data. */
export function normalizeAccountData(data) {
  const base = emptyAccountData();
  return { ...base, ...data, preferences: { ...base.preferences, ...data?.preferences } };
}

export function setPreference(data, name, value) {
  if (!(name in DEFAULT_PREFERENCES)) throw new AccountError('unknown-preference');
  if (name === 'camera' && !CAMERA_CHOICES.includes(value)) throw new AccountError('invalid-preference');
  if (name !== 'camera' && typeof value !== 'boolean') throw new AccountError('invalid-preference');

  const next = { ...data, preferences: { ...data.preferences, [name]: value } };
  if (name === 'healthData' && !value) {
    // Withdrawing consent removes the health data, not just hides it.
    Object.assign(next, { profile: null, plan: null, diary: [], weighIns: [] });
  }
  return next;
}

function requireHealthConsent(data) {
  if (!data.preferences.healthData) throw new AccountError('health-consent-required');
}

export function saveDietPlan(data, { profile, plan }) {
  requireHealthConsent(data);
  return { ...data, profile: profile ?? data.profile, plan: { ...plan, savedAt: new Date().toISOString() } };
}

/** One weigh-in per day; a second one on the same date replaces the first. */
export function addWeighIn(data, { date, kg }) {
  requireHealthConsent(data);
  if (!(kg > 20 && kg < 400)) throw new AccountError('invalid-weight');
  const weighIns = data.weighIns.filter((w) => w.date !== date).concat({ date, kg });
  weighIns.sort((a, b) => a.date.localeCompare(b.date));
  return { ...data, weighIns };
}

/** What "Snap a meal" does. The browser's own permission still has the final say. */
export function cameraAction(preferences) {
  if (preferences.camera === 'never') return 'offer-photo-upload';
  if (preferences.camera === 'allowed') return 'open-camera';
  return 'ask-first';
}
