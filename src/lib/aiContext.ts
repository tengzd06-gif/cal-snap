import { formatNum } from './nutrition';
import { loadGoalPlan, loadSavedDietPlan } from './storage';
import type { ExerciseEntry, FoodEntry, MacroTargets } from '../types';

const CHAT_HISTORY_KEY = 'calsnap_ai_chat_v1';
const DAILY_ANALYSIS_CACHE_KEY = 'calsnap_daily_analysis_cache_v1';

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
}

export function loadAIChatHistory(): AIChatMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AIChatMessage[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAIChatHistory(messages: AIChatMessage[]): void {
  try {
    localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(messages.slice(-40)));
  } catch {
    // ignore storage quota errors
  }
}

export function saveDailyAnalysisCache(date: string, text: string): void {
  try {
    localStorage.setItem(DAILY_ANALYSIS_CACHE_KEY, JSON.stringify({ date, text }));
  } catch {
    // ignore
  }
}

export function loadDailyAnalysisCache(date: string): string | null {
  try {
    const raw = localStorage.getItem(DAILY_ANALYSIS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { date?: string; text?: string };
    return parsed.date === date && parsed.text ? parsed.text : null;
  } catch {
    return null;
  }
}

export function buildSharedAIContext(params: {
  date: string;
  weightKg: number;
  targets: MacroTargets;
  foodLogs: FoodEntry[];
  exerciseLogs: ExerciseEntry[];
  waterMl: number;
}): {
  text: string;
  badges: string[];
} {
  const { date, weightKg, targets, foodLogs, exerciseLogs, waterMl } = params;
  const goalPlan = loadGoalPlan();
  const dietPlan = loadSavedDietPlan();
  const dailyAnalysis = loadDailyAnalysisCache(date);

  const totalIntake = foodLogs.reduce((s, f) => s + f.calories, 0);
  const totalBurn = exerciseLogs.reduce((s, e) => s + e.calories, 0);
  const net = totalIntake - totalBurn;
  const remaining = targets.calories - net;
  const carbs = foodLogs.reduce((s, f) => s + f.carbs, 0);
  const protein = foodLogs.reduce((s, f) => s + f.protein, 0);
  const fat = foodLogs.reduce((s, f) => s + f.fat, 0);
  const sodium = foodLogs.reduce((s, f) => s + (f.sodiumMg ?? 0), 0);

  const badges: string[] = [];
  const sections: string[] = [];

  sections.push(
    `1. 今日实时状态 (${date})：\n` +
      `- 当前体重：${weightKg}kg\n` +
      `- 热量预算：目标 ${targets.calories} kcal，已摄入 ${formatNum(totalIntake)} kcal，运动消耗 ${formatNum(totalBurn)} kcal，净摄入 ${formatNum(net)} kcal，剩余 ${formatNum(remaining)} kcal\n` +
      `- 宏量进度：碳水 ${formatNum(carbs)}/${targets.carbs}g、蛋白 ${formatNum(protein)}/${targets.protein}g、脂肪 ${formatNum(fat)}/${targets.fat}g、钠 ${Math.round(sodium)}/${targets.sodiumMg ?? 2000}mg、饮水 ${waterMl}/${sodium > (targets.sodiumMg ?? 2000) ? 2500 : 2000}ml\n` +
      `- 今日已吃：${foodLogs.length > 0 ? foodLogs.map((f) => `${f.name}(${formatNum(f.calories)}kcal)`).join('、') : '暂未记录'}` +
      (exerciseLogs.length > 0
        ? `\n- 今日运动：${exerciseLogs.map((e) => `${e.name}(-${Math.round(e.calories)}kcal)`).join('、')}`
        : ''),
  );
  badges.push(`今日 ${foodLogs.length} 笔记录`);

  if (goalPlan) {
    sections.push(
      `2. 已设定的身体目标（来自「身体档案与目标」，无需重复提问）：\n` +
        `- 目标体重：${goalPlan.targetWeightKg}kg（周期 ${goalPlan.targetWeeks} 周）\n` +
        `- 长期规划：${goalPlan.longTermSummary}\n` +
        `- 本周短期重点：${goalPlan.shortTermFocus}` +
        (goalPlan.note ? `\n- 用户备注：${goalPlan.note}` : ''),
    );
    badges.push(`目标 ${goalPlan.targetWeightKg}kg`);
  }

  if (dietPlan) {
    const mealSummary = dietPlan.meals
      .map((m) => `${m.time} ${m.title}(${m.items.map((i) => i.name).join('+')})`)
      .join('；');
    sections.push(
      `3. 当前正在执行的 AI 饮食方案（无需重复生成）：\n` +
        `- 方案思路：${dietPlan.summary}（${dietPlan.macroNote}）\n` +
        `- 餐单结构：${mealSummary}`,
    );
    badges.push('已同步饮食方案');
  }

  if (dailyAnalysis) {
    sections.push(`4. 今日微营养 AI 简评缓存：\n${dailyAnalysis}`);
    badges.push('已同步微营养简评');
  }

  return {
    text: sections.join('\n\n'),
    badges,
  };
}
