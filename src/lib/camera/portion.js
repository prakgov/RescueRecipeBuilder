// Portion size from a photo: geometry only, so it is testable without OpenCV.
//
// 1. Scale: a round plate seen at an angle is an ellipse. Its long axis is
//    the plate's real diameter, so pixels per cm = long axis / diameter.
// 2. Tilt: the short/long axis ratio is cos(tilt). Flat things on the plate
//    are squashed by the same ratio, so the food's real area is
//    pixel area / (px per cm)² / ratio.
// 3. Grams: area x typical depth x typical density for the kind of food,
//    shown as a range because depth can't be seen from above.

import TABLE from '../../data/nutrition.json';

export class PortionError extends Error {
  constructor(code) {
    super(code);
    this.name = 'PortionError';
    this.code = code;
  }
}

/** Typical depth (cm) and density (g/cm³) by shape of food on a plate. */
export const SHAPES = {
  heap: { depthCm: 2.5, density: 0.8 }, // rice, pasta, mash
  flat: { depthCm: 1.5, density: 1.05 }, // fillets, steaks
  chunky: { depthCm: 3, density: 0.6 }, // roast veg, broccoli, potatoes
  leafy: { depthCm: 3, density: 0.15 }, // salad leaves
};

const SHAPE_OF = {
  rice: 'heap', 'brown rice': 'heap', pasta: 'heap', couscous: 'heap', quinoa: 'heap', lentils: 'heap',
  'egg noodles': 'heap', oats: 'heap', 'black beans': 'heap', chickpeas: 'heap', 'kidney beans': 'heap',
  'chicken breast': 'flat', 'chicken thigh': 'flat', salmon: 'flat', cod: 'flat', beef: 'flat', pork: 'flat',
  tofu: 'flat', bread: 'flat', ham: 'flat', egg: 'flat',
  spinach: 'leafy', lettuce: 'leafy', cabbage: 'leafy', basil: 'leafy',
};

/** Depth is the main unknown, so the range is ±30 %. */
export const UNCERTAINTY = 0.3;

export function shapeFor(foodKey) {
  return SHAPES[SHAPE_OF[foodKey] ?? 'chunky'];
}

/**
 * @param {{ plateDiameterCm: number, plate: { majorPx, minorPx } | null, foodAreaPx: number, foodKey: string }} input
 */
export function estimatePortion({ plateDiameterCm, plate, foodAreaPx, foodKey }, table = TABLE) {
  if (!plate || !plate.majorPx || !plateDiameterCm) throw new PortionError('no-scale');
  const food = table.foods[foodKey];
  if (!food) throw new PortionError('unknown-food');

  const pxPerCm = plate.majorPx / plateDiameterCm;
  const tilt = Math.min(1, plate.minorPx / plate.majorPx);
  const areaCm2 = foodAreaPx / (pxPerCm * pxPerCm) / tilt;
  const plateAreaCm2 = Math.PI * (plateDiameterCm / 2) ** 2;
  if (areaCm2 > plateAreaCm2) throw new PortionError('check-outline');

  // The user's own foods say how they sit on a plate; built-in ones go by name.
  const { depthCm, density } = SHAPES[food.shape] ?? shapeFor(foodKey);
  const estimate = areaCm2 * depthCm * density;
  const grams = {
    estimate: Math.round(estimate),
    low: Math.round(estimate * (1 - UNCERTAINTY)),
    high: Math.round(estimate * (1 + UNCERTAINTY)),
  };
  // Food on a plate is usually cooked; use cooked values when the table has them.
  const per100 = food.cooked ?? food;
  const kcal = {
    estimate: Math.round((per100.kcal * estimate) / 100),
    low: Math.round((per100.kcal * estimate * (1 - UNCERTAINTY)) / 100),
    high: Math.round((per100.kcal * estimate * (1 + UNCERTAINTY)) / 100),
  };
  return { pxPerCm, tilt, areaCm2, grams, kcal, per100g: per100, foodKey };
}
