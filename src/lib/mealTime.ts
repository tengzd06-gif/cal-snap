import type { FoodEntry, MealType } from '../types';

export const MEAL_OPTIONS: Array<{ id: MealType; label: string }> = [
  { id: 'breakfast', label: '早餐' },
  { id: 'lunch', label: '午餐' },
  { id: 'dinner', label: '晚餐' },
  { id: 'snack', label: '加餐' },
];

export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '加餐',
};

export function inferMealTypeFromTimestamp(ts: number): MealType {
  const d = new Date(ts);
  const mins = d.getHours() * 60 + d.getMinutes();
  if (mins >= 5 * 60 && mins < 10 * 60 + 30) return 'breakfast';
  if (mins >= 10 * 60 + 30 && mins < 14 * 60 + 30) return 'lunch';
  if (mins >= 17 * 60 && mins < 21 * 60) return 'dinner';
  return 'snack';
}

export function resolveMealType(entry: Pick<FoodEntry, 'mealType' | 'createdAt'>): MealType {
  return entry.mealType ?? inferMealTypeFromTimestamp(entry.createdAt);
}

export type DisplayMealSlot =
  | 'breakfast'
  | 'snack_morning'
  | 'lunch'
  | 'snack_afternoon'
  | 'dinner'
  | 'snack_night';

export const DISPLAY_MEAL_SLOTS: DisplayMealSlot[] = [
  'breakfast',
  'snack_morning',
  'lunch',
  'snack_afternoon',
  'dinner',
  'snack_night',
];

export const DISPLAY_MEAL_LABELS: Record<DisplayMealSlot, string> = {
  breakfast: '早餐',
  snack_morning: '上午加餐',
  lunch: '午餐',
  snack_afternoon: '下午加餐',
  dinner: '晚餐',
  snack_night: '夜间加餐',
};

function getMinutesOfDay(ts: number): number {
  const d = new Date(ts);
  return d.getHours() * 60 + d.getMinutes();
}

export function resolveDisplayMealSlot(
  entry: Pick<FoodEntry, 'mealType' | 'createdAt'>,
  lunchBoundaryMins: number,
  dinnerBoundaryMins: number,
): DisplayMealSlot {
  const meal = resolveMealType(entry);
  if (meal !== 'snack') return meal;

  const mins = getMinutesOfDay(entry.createdAt);
  // 00:00–04:59 熬夜夜宵归入夜间加餐
  if (mins < 5 * 60) return 'snack_night';
  if (mins < lunchBoundaryMins) return 'snack_morning';
  if (mins < dinnerBoundaryMins) return 'snack_afternoon';
  return 'snack_night';
}

export function computeMealBoundaries(foods: FoodEntry[]): {
  lunchBoundaryMins: number;
  dinnerBoundaryMins: number;
} {
  const lunchTimes = foods
    .filter((f) => resolveMealType(f) === 'lunch')
    .map((f) => getMinutesOfDay(f.createdAt));
  const dinnerTimes = foods
    .filter((f) => resolveMealType(f) === 'dinner')
    .map((f) => getMinutesOfDay(f.createdAt));

  const lunchBoundaryMins =
    lunchTimes.length > 0 ? Math.min(...lunchTimes) : 11 * 60 + 30;
  const rawDinnerMins =
    dinnerTimes.length > 0 ? Math.min(...dinnerTimes) : 17 * 60;
  const dinnerBoundaryMins = Math.max(lunchBoundaryMins + 60, rawDinnerMins);

  return { lunchBoundaryMins, dinnerBoundaryMins };
}

export function formatTimeHHMM(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function buildTimestampForDate(
  dateStr: string,
  hhmm: string,
  fallbackTs = Date.now(),
): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = hhmm.split(':').map(Number);
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) {
    return fallbackTs;
  }
  const fallbackSec = new Date(fallbackTs).getSeconds();
  return new Date(y, m - 1, d, hh, mm, fallbackSec).getTime();
}
