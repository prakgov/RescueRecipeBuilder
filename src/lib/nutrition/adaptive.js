// Compares the real weight trend with the plan's expected loss and suggests
// (never applies) a small calorie change. See docs/DESIGN-DIET.md.

import { differenceInCalendarDays, parseISO } from 'date-fns';
import { LIMITS } from './targets.js';

export const MIN_DAYS = 14;
export const MIN_WEIGH_INS = 3;
export const STEP_KCAL = 100;
const SLOWER_MARGIN = 0.2; // kg/week below the expected loss before eating less
const FASTER_MARGIN = 0.3; // kg/week above the expected loss before eating more

/** Least-squares slope of weight over time, in kg per week (negative = losing). */
export function weightTrend(weighIns) {
  const start = parseISO(weighIns[0].date);
  const pts = weighIns.map((w) => [differenceInCalendarDays(parseISO(w.date), start), w.kg]);
  const mx = pts.reduce((s, [x]) => s + x, 0) / pts.length;
  const my = pts.reduce((s, [, y]) => s + y, 0) / pts.length;
  let num = 0;
  let den = 0;
  for (const [x, y] of pts) {
    num += (x - mx) * (y - my);
    den += (x - mx) ** 2;
  }
  return den ? (num / den) * 7 : 0;
}

export function suggestAdjustment(weighIns, targets) {
  const sorted = [...weighIns].sort((a, b) => a.date.localeCompare(b.date));
  const span = sorted.length
    ? differenceInCalendarDays(parseISO(sorted.at(-1).date), parseISO(sorted[0].date))
    : 0;
  if (sorted.length < MIN_WEIGH_INS || span < MIN_DAYS) {
    return { status: 'not-enough-data', suggestedKcal: targets.kcal, daysNeeded: Math.max(0, MIN_DAYS - span) };
  }

  const trendKgPerWeek = Math.round(weightTrend(sorted) * 100) / 100;
  const lossPerWeek = -trendKgPerWeek;
  const maxLoss = (LIMITS.maxWeeklyLossPct / 100) * sorted.at(-1).kg;
  const expected = targets.expectedWeeklyLossKg ?? 0;
  const result = (status, suggestedKcal) => ({ status, suggestedKcal, trendKgPerWeek, expectedKgPerWeek: expected });

  if (lossPerWeek > maxLoss || lossPerWeek > expected + FASTER_MARGIN) {
    return result('eat-more', targets.kcal + STEP_KCAL);
  }
  if (lossPerWeek < expected - SLOWER_MARGIN) {
    const lower = targets.kcal - STEP_KCAL;
    if (lower < targets.bmr) return result('at-bmr-floor', targets.kcal);
    return result('eat-less', lower);
  }
  return result('keep', targets.kcal);
}
