// Daily calorie and macro targets for losing fat while keeping or building
// muscle. Pure functions: no storage, no React. See docs/DESIGN-DIET.md.

export const ACTIVITY_FACTORS = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
};

export const LIMITS = {
  deficitPct: { min: 10, max: 20, default: 15 },
  proteinPerKg: { min: 1.6, max: 2.2, default: 1.8 },
  minAge: 18,
  minBmi: 18.5,
  // 7700 kcal per kg of body fat; 1 % of body weight per week at most.
  kcalPerKgFat: 7700,
  maxWeeklyLossPct: 1,
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const roundTo = (value, step) => Math.round(value / step) * step;

/** Mifflin-St Jeor resting energy in kcal per day. */
export function bmr({ sex, age, heightCm, weightKg }) {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === 'female' ? base - 161 : base + 5;
}

export function bmi({ heightCm, weightKg }) {
  const m = heightCm / 100;
  return weightKg / (m * m);
}

/** Largest daily deficit that keeps weekly loss within 1 % of body weight. */
export function maxDailyDeficit(weightKg) {
  return Math.floor(((LIMITS.maxWeeklyLossPct / 100) * weightKg * LIMITS.kcalPerKgFat) / 7);
}

export function applyLossCap(deficitKcal, weightKg) {
  return Math.min(deficitKcal, maxDailyDeficit(weightKg));
}

const SCREENING_REASONS = {
  pregnant: 'pregnancy',
  breastfeeding: 'breastfeeding',
  'eating-disorder': 'eating-disorder',
};

/**
 * A plan is not offered to minors, during pregnancy or breastfeeding, with a
 * history of eating disorders, or when already underweight.
 */
export function checkEligibility(profile) {
  const reasons = [];
  if (profile.age < LIMITS.minAge) reasons.push('under-18');
  for (const answer of profile.screening ?? []) {
    const reason = SCREENING_REASONS[answer];
    if (reason && !reasons.includes(reason)) reasons.push(reason);
  }
  if (bmi(profile) < LIMITS.minBmi) reasons.push('underweight');
  return { eligible: reasons.length === 0, reasons };
}

export function calculateTargets(profile, options = {}) {
  const { weightKg } = profile;
  const factor = ACTIVITY_FACTORS[profile.activity] ?? ACTIVITY_FACTORS.sedentary;
  const deficitPct = clamp(
    options.deficitPct ?? LIMITS.deficitPct.default,
    LIMITS.deficitPct.min,
    LIMITS.deficitPct.max,
  );
  const proteinPerKg = clamp(
    options.proteinPerKg ?? LIMITS.proteinPerKg.default,
    LIMITS.proteinPerKg.min,
    LIMITS.proteinPerKg.max,
  );
  const mealsPerDay = options.mealsPerDay ?? 3;
  const notes = [];

  const restingKcal = bmr(profile);
  const tdee = Math.round(restingKcal * factor);

  let deficit = tdee * (deficitPct / 100);
  const capped = applyLossCap(deficit, weightKg);
  if (capped < deficit) notes.push('loss-cap');
  deficit = capped;

  let kcal = roundTo(tdee - deficit, 10);
  if (kcal < restingKcal) {
    kcal = Math.ceil(restingKcal / 10) * 10;
    notes.push('bmr-floor');
  }

  const proteinG = Math.round(proteinPerKg * weightKg);
  const fatG = Math.round(Math.max((0.25 * kcal) / 9, 0.6 * weightKg));
  const carbsG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4));
  const actualDeficit = Math.max(0, tdee - kcal);

  return {
    bmr: Math.round(restingKcal),
    tdee,
    kcal,
    proteinG,
    fatG,
    carbsG,
    deficitPct,
    proteinPerKg,
    mealsPerDay,
    perMealKcal: Math.round(kcal / mealsPerDay),
    expectedWeeklyLossKg: Math.round(((actualDeficit * 7) / LIMITS.kcalPerKgFat) * 100) / 100,
    notes,
  };
}
