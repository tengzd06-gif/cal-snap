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

export interface TDEEResult {
  bmr: number;
  tdee: number;
  targets: MacroTargets;
}

/**
 * Compute BMR (Mifflin-St Jeor), TDEE, and recommended daily macro targets.
 */
export function calculateTDEE(input: TDEEInput): TDEEResult {
  const base = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.age;
  const bmr = Math.round(input.gender === 'male' ? base + 5 : base - 161);
  const tdee = Math.round(bmr * ACTIVITY_MULTIPLIERS[input.activity]);
  const calories = Math.max(1200, tdee + GOAL_CALORIE_DELTA[input.goal]);

  // Balanced fitness macro split: Protein ~1.8g/kg, Fat ~25% kcal, rest Carbs
  const protein = Math.round(input.weightKg * 1.8);
  const fat = Math.round((calories * 0.25) / 9);
  const remainingKcal = Math.max(0, calories - protein * 4 - fat * 9);
  const carbs = Math.round(remainingKcal / 4);

  return {
    bmr,
    tdee,
    targets: {
      calories,
      carbs,
      protein,
      fat,
      fiber: 25,
      sugar: computeSugarTargetG(calories),
      sodiumMg: 2000,
      potassiumMg: 2000,
    },
  };
}
