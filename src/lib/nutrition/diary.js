// Daily food diary totals compared with the plan's targets.

const MACROS = ['kcal', 'proteinG', 'fatG', 'carbsG'];
/** Calories within this share of the target count as "on track". */
export const ON_TRACK_TOLERANCE = 0.1;

export function entryTotals(entry) {
  const totals = Object.fromEntries(MACROS.map((m) => [m, 0]));
  for (const item of entry.items ?? []) for (const m of MACROS) totals[m] += Number(item[m]) || 0;
  return totals;
}

export function dailySummary(diary, date, targets) {
  const entries = diary.filter((e) => e.date === date);
  const totals = Object.fromEntries(MACROS.map((m) => [m, 0]));
  for (const e of entries) {
    const t = entryTotals(e);
    for (const m of MACROS) totals[m] += t[m];
  }
  for (const m of MACROS) totals[m] = Math.round(totals[m]);

  const remaining = {};
  const percent = {};
  for (const m of MACROS) {
    remaining[m] = Math.round((targets[m] ?? 0) - totals[m]);
    percent[m] = targets[m] ? Math.round((totals[m] / targets[m]) * 100) : 0;
  }

  let status = 'on-track';
  if (totals.kcal < targets.kcal * (1 - ON_TRACK_TOLERANCE)) status = 'under';
  else if (totals.kcal > targets.kcal * (1 + ON_TRACK_TOLERANCE)) status = 'over';

  return { date, entries, totals, remaining, percent, status };
}
