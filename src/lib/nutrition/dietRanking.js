// Rank recipes by how well one serving fits one meal of the diet plan.
// Protein matters most for keeping muscle in a calorie deficit; the fridge
// score keeps "use it up first" in play.

export const WEIGHTS = { protein: 0.4, kcal: 0.3, fridge: 0.2, confidence: 0.1 };
/** "High protein": at least this share of calories from protein. */
export const HIGH_PROTEIN_SHARE = 0.25;

export function dietScore(recipe, meal) {
  const { kcal, proteinG } = recipe.perServing;
  const proteinFit = Math.min(1, proteinG / meal.proteinG);
  const kcalFit = Math.max(0, 1 - Math.abs(kcal - meal.kcal) / meal.kcal);
  return (
    WEIGHTS.protein * proteinFit +
    WEIGHTS.kcal * kcalFit +
    WEIGHTS.fridge * (recipe.fridgeScore ?? 0) +
    WEIGHTS.confidence * (recipe.confidence ?? 0)
  );
}

export function proteinShare({ kcal, proteinG }) {
  return kcal ? (proteinG * 4) / kcal : 0;
}

const FILTERS = {
  'high-protein': (r) => proteinShare(r.perServing) >= HIGH_PROTEIN_SHARE,
  'fits-today': (r, { remainingKcal }) => remainingKcal == null || r.perServing.kcal <= remainingKcal,
};

/**
 * @param recipes [{ name, perServing: { kcal, proteinG }, confidence, fridgeScore }]
 * @param meal    per-meal targets { kcal, proteinG }
 * @param options { filter?: 'high-protein' | 'fits-today', remainingKcal? }
 */
export function rankForDiet(recipes, meal, { filter, remainingKcal } = {}) {
  const keep = filter ? FILTERS[filter] : () => true;
  return recipes
    .filter((r) => keep(r, { remainingKcal }))
    .map((r) => ({ ...r, dietScore: dietScore(r, meal) }))
    .sort((a, b) => b.dietScore - a.dietScore);
}
