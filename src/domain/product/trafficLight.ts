/**
 * Front-of-pack traffic light (FSA / Department of Health, 2013, rev. 2016).
 * Foods per 100 g; drinks per 100 ml use half the thresholds. Values equal to
 * the low limit are "low"; above the high limit, "high".
 */
export type TrafficLevel = 'low' | 'medium' | 'high';
export type TrafficNutrient = 'fat' | 'saturatedFat' | 'sugars' | 'salt';

const FOOD: Record<TrafficNutrient, [number, number]> = {
  fat: [3, 17.5],
  saturatedFat: [1.5, 5],
  sugars: [5, 22.5],
  salt: [0.3, 1.5],
};

const DRINK: Record<TrafficNutrient, [number, number]> = {
  fat: [1.5, 8.75],
  saturatedFat: [0.75, 2.5],
  sugars: [2.5, 11.25],
  salt: [0.3, 0.75],
};

export function trafficLight(
  nutrient: TrafficNutrient,
  value: number | undefined,
  isBeverage = false,
): TrafficLevel | undefined {
  if (value === undefined || !Number.isFinite(value)) return undefined;
  const [low, high] = (isBeverage ? DRINK : FOOD)[nutrient];
  if (value <= low) return 'low';
  if (value > high) return 'high';
  return 'medium';
}
