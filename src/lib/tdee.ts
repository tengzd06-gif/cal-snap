import type { ActivityLevel, GoalMode, MacroTargets, TDEEInput } from '../types';
import { computeSugarTargetG } from './nutrition';

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

const GOAL_CALORIE_DELTA: Record<GoalMode, number> = {
  cut: -400,
  maintain: 0,
  bulk: 300,
};

function buildMacroTargets(calories: number, weightKg: number): MacroTargets {
  const protein = Math.round(weightKg * 1.8);
  const fat = Math.round((calories * 0.25) / 9);
  const remainingKcal = Math.max(0, calories - protein * 4 - fat * 9);
  const carbs = Math.round(remainingKcal / 4);

  return {
    calories,
    carbs,
    protein,
    fat,
    fiber: 25,
    sugar: computeSugarTargetG(calories),
    sodiumMg: 2000,
    potassiumMg: 2000,
  };
}

export function calculateTDEE(input: TDEEInput): {
  bmr: number;
  tdee: number;
  targets: MacroTargets;
} {
  // Mifflin-St Jeor equation
  const base = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.age;
  const bmr = Math.round(input.gender === 'male' ? base + 5 : base - 161);
  const tdee = Math.round(bmr * ACTIVITY_MULTIPLIERS[input.activity]);
  const calories = Math.max(1200, tdee + GOAL_CALORIE_DELTA[input.goal]);

  return {
    bmr,
    tdee,
    targets: buildMacroTargets(calories, input.weightKg),
  };
}

export interface GoalBudgetResult {
  bmr: number;
  tdee: number;
  weeklyDeltaKg: number;
  dailyDelta: number;
  safetyWarning?: string;
  targets: MacroTargets;
}

export function calculateGoalBudget(
  input: Omit<TDEEInput, 'goal'>,
  targetWeightKg: number,
  targetWeeks: number,
): GoalBudgetResult {
  const base = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.age;
  const bmr = Math.round(input.gender === 'male' ? base + 5 : base - 161);
  const tdee = Math.round(bmr * ACTIVITY_MULTIPLIERS[input.activity]);

  const safeWeeks = Math.max(1, Math.round(targetWeeks));
  const diffKg = targetWeightKg - input.weightKg;
  const weeklyDeltaKg = Number((diffKg / safeWeeks).toFixed(2));
  const rawDailyDelta = Math.round((weeklyDeltaKg * 7700) / 7);

  let dailyDelta = rawDailyDelta;
  let safetyWarning: string | undefined;

  if (weeklyDeltaKg > 0.35) {
    dailyDelta = 400;
    const suggestedWeeks = Math.max(safeWeeks + 1, Math.ceil(diffKg / 0.3));
    safetyWarning = `每周增重 ${weeklyDeltaKg}kg 偏快，容易伴随体脂增长；建议将周期延长至约 ${suggestedWeeks} 周，当前按稳健增肌盈余 +400 kcal/天推算。`;
  } else if (weeklyDeltaKg < -0.75) {
    dailyDelta = -650;
    const suggestedWeeks = Math.max(safeWeeks + 1, Math.ceil(Math.abs(diffKg) / 0.55));
    safetyWarning = `每周减重 ${Math.abs(weeklyDeltaKg)}kg 偏快，易流失肌肉；建议将周期延长至约 ${suggestedWeeks} 周，当前已为你限制每日最大安全缺口。`;
  }

  const safeFloor = Math.max(1200, Math.round(bmr * 0.95));
  const calories = Math.max(safeFloor, tdee + dailyDelta);

  return {
    bmr,
    tdee,
    weeklyDeltaKg,
    dailyDelta,
    safetyWarning,
    targets: buildMacroTargets(calories, input.weightKg),
  };
}
