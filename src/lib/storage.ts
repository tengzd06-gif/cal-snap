import type {
  AISettings,
  CustomDietPlan,
  GoalPlan,
  MacroTargets,
  ProviderPreset,
  SavedDietPlan,
} from '../types';

const AI_SETTINGS_KEY = 'calsnap_ai_settings_v1';
const MACRO_TARGETS_KEY = 'calsnap_macro_targets_v1';
const USER_WEIGHT_KEY = 'calsnap_user_weight_kg_v1';
const GOAL_PLAN_KEY = 'calsnap_goal_plan_v1';
const DIET_PLAN_KEY = 'calsnap_ai_diet_plan_v1';
const CUSTOM_DIET_PLANS_KEY = 'calsnap_custom_diet_plans_v1';
const AI_USAGE_KEY = 'calsnap_ai_usage_v1';
const PRIVACY_LOCK_KEY = 'calsnap_privacy_lock_v1';
const THEME_MODE_KEY = 'calsnap_theme_mode_v1';
export const DEFAULT_WEIGHT_KG = 68;

export type ThemeMode = 'light' | 'dark' | 'system';

export interface AIUsageStats {
  todayDate: string;
  todayCount: number;
  todayPromptTokens: number;
  todayCompletionTokens: number;
  monthKey: string;
  monthCount: number;
  monthPromptTokens: number;
  monthCompletionTokens: number;
  totalCount: number;
  totalPromptTokens: number;
  totalCompletionTokens: number;
  pricePerMillionCny: number;
  inputPricePerMillionCny?: number;
  outputPricePerMillionCny?: number;
}

export interface PrivacyLockConfig {
  enabled: boolean;
  pin: string;
  biometricEnabled?: boolean;
  biometricCredentialId?: string;
}

export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: 'gemini',
    label: 'Google Gemini（推荐免费额度）',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    defaultModel: 'gemini-2.5-flash',
    hint: '前往 Google AI Studio 申请免费 API Key，粘贴即可使用。',
  },
  {
    id: 'openai',
    label: 'OpenAI 官方',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    hint: '使用支持视觉识图的 gpt-4o-mini 或 gpt-4o 模型。',
  },
  {
    id: 'siliconflow',
    label: '硅基流动 SiliconFlow（国内直连）',
    baseUrl: 'https://api.siliconflow.cn/v1',
    defaultModel: 'Qwen/Qwen2.5-VL-72B-Instruct',
    hint: '国内网络无需代理即可直连，支持 Qwen-VL 等多模态模型。',
  },
  {
    id: 'custom',
    label: '自定义 OpenAI 兼容接口',
    baseUrl: '',
    defaultModel: '',
    hint: '填写任意兼容 /chat/completions 的中转站地址与视觉模型名。',
  },
];

export const DEFAULT_SETTINGS: AISettings = {
  presetId: 'gemini',
  baseUrl: PROVIDER_PRESETS[0].baseUrl,
  apiKey: '',
  model: PROVIDER_PRESETS[0].defaultModel,
};

export const DEFAULT_TARGETS: MacroTargets = {
  calories: 2000,
  carbs: 220,
  protein: 140,
  fat: 60,
  fiber: 25,
  sodiumMg: 2000,
  potassiumMg: 2000,
};

export function loadAISettings(): AISettings {
  try {
    const raw = localStorage.getItem(AI_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AISettings>;
    return {
      presetId: parsed.presetId ?? DEFAULT_SETTINGS.presetId,
      baseUrl: parsed.baseUrl ?? DEFAULT_SETTINGS.baseUrl,
      apiKey: parsed.apiKey ?? '',
      model: parsed.model ?? DEFAULT_SETTINGS.model,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveAISettings(settings: AISettings): void {
  localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(settings));
}

export function loadMacroTargets(): MacroTargets {
  try {
    const raw = localStorage.getItem(MACRO_TARGETS_KEY);
    if (!raw) return DEFAULT_TARGETS;
    const parsed = JSON.parse(raw) as Partial<MacroTargets>;
    return {
      calories: Number(parsed.calories) || DEFAULT_TARGETS.calories,
      carbs: Number(parsed.carbs) || DEFAULT_TARGETS.carbs,
      protein: Number(parsed.protein) || DEFAULT_TARGETS.protein,
      fat: Number(parsed.fat) || DEFAULT_TARGETS.fat,
      fiber: parsed.fiber !== undefined ? Number(parsed.fiber) || 0 : DEFAULT_TARGETS.fiber,
      sodiumMg:
        parsed.sodiumMg !== undefined ? Number(parsed.sodiumMg) || 0 : DEFAULT_TARGETS.sodiumMg,
      potassiumMg:
        parsed.potassiumMg !== undefined
          ? Number(parsed.potassiumMg) || 0
          : DEFAULT_TARGETS.potassiumMg,
    };
  } catch {
    return DEFAULT_TARGETS;
  }
}

export function saveMacroTargets(targets: MacroTargets): void {
  localStorage.setItem(MACRO_TARGETS_KEY, JSON.stringify(targets));
}

export function loadUserWeight(): number {
  try {
    const raw = localStorage.getItem(USER_WEIGHT_KEY);
    if (!raw) return DEFAULT_WEIGHT_KG;
    const val = Number(raw);
    return Number.isFinite(val) && val >= 30 && val <= 300 ? val : DEFAULT_WEIGHT_KG;
  } catch {
    return DEFAULT_WEIGHT_KG;
  }
}

export function saveUserWeight(weightKg: number): void {
  const clamped = Math.min(300, Math.max(30, Number(weightKg) || DEFAULT_WEIGHT_KG));
  localStorage.setItem(USER_WEIGHT_KEY, String(clamped));
}

export function loadAIUsage(): AIUsageStats {
  const today = getTodayDateString();
  const monthKey = today.slice(0, 7);
  const empty: AIUsageStats = {
    todayDate: today,
    todayCount: 0,
    todayPromptTokens: 0,
    todayCompletionTokens: 0,
    monthKey,
    monthCount: 0,
    monthPromptTokens: 0,
    monthCompletionTokens: 0,
    totalCount: 0,
    totalPromptTokens: 0,
    totalCompletionTokens: 0,
    pricePerMillionCny: 0,
  };
  try {
    const raw = localStorage.getItem(AI_USAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<AIUsageStats>;
    const sameDay = parsed.todayDate === today;
    const sameMonth = parsed.monthKey === monthKey;
    return {
      todayDate: today,
      todayCount: sameDay ? Number(parsed.todayCount) || 0 : 0,
      todayPromptTokens: sameDay ? Number(parsed.todayPromptTokens) || 0 : 0,
      todayCompletionTokens: sameDay ? Number(parsed.todayCompletionTokens) || 0 : 0,
      monthKey,
      monthCount: sameMonth ? Number(parsed.monthCount) || 0 : 0,
      monthPromptTokens: sameMonth ? Number(parsed.monthPromptTokens) || 0 : 0,
      monthCompletionTokens: sameMonth ? Number(parsed.monthCompletionTokens) || 0 : 0,
      totalCount: Number(parsed.totalCount) || 0,
      totalPromptTokens: Number(parsed.totalPromptTokens) || 0,
      totalCompletionTokens: Number(parsed.totalCompletionTokens) || 0,
      pricePerMillionCny: Math.max(0, Number(parsed.pricePerMillionCny) || 0),
      inputPricePerMillionCny:
        parsed.inputPricePerMillionCny !== undefined
          ? Math.max(0, Number(parsed.inputPricePerMillionCny) || 0)
          : Math.max(0, Number(parsed.pricePerMillionCny) || 0),
      outputPricePerMillionCny:
        parsed.outputPricePerMillionCny !== undefined
          ? Math.max(0, Number(parsed.outputPricePerMillionCny) || 0)
          : Math.max(0, Number(parsed.pricePerMillionCny) || 0),
    };
  } catch {
    return empty;
  }
}

export function recordAIUsage(usage?: {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}): void {
  const current = loadAIUsage();
  const p = Math.max(0, Math.round(Number(usage?.promptTokens) || 0));
  const c = Math.max(0, Math.round(Number(usage?.completionTokens) || 0));
  const totalFallback =
    p === 0 && c === 0 ? Math.max(0, Math.round(Number(usage?.totalTokens) || 0)) : 0;

  const next: AIUsageStats = {
    todayDate: current.todayDate,
    todayCount: current.todayCount + 1,
    todayPromptTokens: current.todayPromptTokens + p + totalFallback,
    todayCompletionTokens: current.todayCompletionTokens + c,
    monthKey: current.monthKey,
    monthCount: current.monthCount + 1,
    monthPromptTokens: current.monthPromptTokens + p + totalFallback,
    monthCompletionTokens: current.monthCompletionTokens + c,
    totalCount: current.totalCount + 1,
    totalPromptTokens: current.totalPromptTokens + p + totalFallback,
    totalCompletionTokens: current.totalCompletionTokens + c,
    pricePerMillionCny: current.pricePerMillionCny,
    inputPricePerMillionCny: current.inputPricePerMillionCny,
    outputPricePerMillionCny: current.outputPricePerMillionCny,
  };
  localStorage.setItem(AI_USAGE_KEY, JSON.stringify(next));
}

export function saveAIPrices(inputCny: number, outputCny: number): void {
  const current = loadAIUsage();
  const inVal = Math.max(0, Number(inputCny) || 0);
  const outVal = Math.max(0, Number(outputCny) || 0);
  const next: AIUsageStats = {
    ...current,
    pricePerMillionCny: Number(((inVal + outVal) / 2).toFixed(2)),
    inputPricePerMillionCny: inVal,
    outputPricePerMillionCny: outVal,
  };
  localStorage.setItem(AI_USAGE_KEY, JSON.stringify(next));
}

export function resetAIUsage(): void {
  const current = loadAIUsage();
  const today = getTodayDateString();
  localStorage.setItem(
    AI_USAGE_KEY,
    JSON.stringify({
      todayDate: today,
      todayCount: 0,
      todayPromptTokens: 0,
      todayCompletionTokens: 0,
      monthKey: today.slice(0, 7),
      monthCount: 0,
      monthPromptTokens: 0,
      monthCompletionTokens: 0,
      totalCount: 0,
      totalPromptTokens: 0,
      totalCompletionTokens: 0,
      pricePerMillionCny: current.pricePerMillionCny,
      inputPricePerMillionCny: current.inputPricePerMillionCny,
      outputPricePerMillionCny: current.outputPricePerMillionCny,
    }),
  );
}

export function loadPrivacyLock(): PrivacyLockConfig {
  try {
    const raw = localStorage.getItem(PRIVACY_LOCK_KEY);
    if (!raw) return { enabled: false, pin: '' };
    const parsed = JSON.parse(raw) as Partial<PrivacyLockConfig>;
    const pin = typeof parsed.pin === 'string' ? parsed.pin : '';
    const biometricCredentialId =
      typeof parsed.biometricCredentialId === 'string' ? parsed.biometricCredentialId : '';
    return {
      enabled: Boolean(parsed.enabled) && pin.length === 4,
      pin,
      biometricEnabled: Boolean(parsed.biometricEnabled) && biometricCredentialId.length > 0,
      biometricCredentialId,
    };
  } catch {
    return { enabled: false, pin: '' };
  }
}

export function savePrivacyLock(config: PrivacyLockConfig): void {
  localStorage.setItem(PRIVACY_LOCK_KEY, JSON.stringify(config));
}

export function loadGoalPlan(): GoalPlan | null {
  try {
    const raw = localStorage.getItem(GOAL_PLAN_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as GoalPlan;
  } catch {
    return null;
  }
}

export function saveGoalPlan(plan: GoalPlan): void {
  localStorage.setItem(GOAL_PLAN_KEY, JSON.stringify(plan));
}

export function loadSavedDietPlan(): SavedDietPlan | null {
  try {
    const raw = localStorage.getItem(DIET_PLAN_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedDietPlan;
  } catch {
    return null;
  }
}

export function saveDietPlan(plan: SavedDietPlan): void {
  localStorage.setItem(DIET_PLAN_KEY, JSON.stringify(plan));
}

export function loadCustomDietPlans(): CustomDietPlan[] {
  try {
    const raw = localStorage.getItem(CUSTOM_DIET_PLANS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomDietPlan[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomDietPlans(plans: CustomDietPlan[]): void {
  localStorage.setItem(CUSTOM_DIET_PLANS_KEY, JSON.stringify(plans));
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function loadThemeMode(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_MODE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
    return 'light';
  } catch {
    return 'light';
  }
}

export function saveThemeMode(mode: ThemeMode): void {
  localStorage.setItem(THEME_MODE_KEY, mode);
}

export function resolveEffectiveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }
  return mode;
}

export function applyThemeMode(mode: ThemeMode): 'light' | 'dark' {
  const resolved = resolveEffectiveTheme(mode);
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = resolved;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', resolved === 'dark' ? '#141210' : '#F7F2E7');
    }
  }
  return resolved;
}
