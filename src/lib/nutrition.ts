/**
 * Round a number to at most 1 decimal place (avoids floating point drift).
 */
export function round1(val: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.round(n * 10) / 10);
}

/**
 * Format a number with up to 1 decimal place (omits `.0` for integers).
 */
export function formatNum(val: number): string {
  const rounded = round1(val);
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/**
 * Convert kilojoules (kJ) to kilocalories (kcal) keeping 1 decimal place.
 */
export function kjToKcal(kj: number): number {
  return round1(Math.max(0, Number(kj) || 0) / 4.184);
}

/**
 * Compute daily recommended free-sugar limit (WHO 5% of total calories, 4 kcal/g).
 */
export function computeSugarTargetG(calories: number): number {
  const cal = Math.max(800, Number(calories) || 2000);
  return Math.max(15, Math.round((cal * 0.05) / 4));
}
