export type ProviderPresetId = 'gemini' | 'openai' | 'siliconflow' | 'custom';

export interface ProviderPreset {
  id: ProviderPresetId;
  label: string;
  baseUrl: string;
  defaultModel: string;
  hint: string;
}

export interface AISettings {
  presetId: ProviderPresetId;
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface MacroTargets {
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  fiber?: number;
  sodiumMg?: number;
  potassiumMg?: number;
}

export interface FoodEntry {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  fiber?: number;
  sodiumMg?: number;
  potassiumMg?: number;
  thumbnail?: string; // Compressed base64 data URL
  source: 'ai' | 'manual';
  createdAt: number;
}

export interface ExerciseEntry {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  calories: number;
  createdAt: number;
}

export interface WeightEntry {
  id: string; // date YYYY-MM-DD (one entry per day)
  date: string; // YYYY-MM-DD
  weightKg: number;
  createdAt: number;
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  settings: AISettings;
  targets: MacroTargets;
  foodLogs: FoodEntry[];
  exerciseLogs: ExerciseEntry[];
  weightLogs?: WeightEntry[];
}

export type Gender = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type GoalMode = 'cut' | 'maintain' | 'bulk';

export interface TDEEInput {
  gender: Gender;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: ActivityLevel;
  goal: GoalMode;
}

export interface GoalPlan {
  targetWeightKg: number;
  targetWeeks: number;
  note: string;
  longTermSummary: string;
  shortTermFocus: string;
  safetyWarning?: string;
  recommendedTargets: MacroTargets;
  generatedAt: string;
}
