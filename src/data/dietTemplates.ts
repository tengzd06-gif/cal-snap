import type { DietPlanFoodItem, DietPlanMeal, MealType } from '../types';
import { FOOD_PRESETS, type FoodPreset } from './presets';

export function presetToDietItem(preset: FoodPreset, amount = preset.defaultAmount): DietPlanFoodItem {
  return {
    name: preset.name,
    unitType: preset.unitType,
    unitLabel: preset.unitLabel,
    defaultAmount: amount,
    baseAmount: preset.baseAmount,
    calories: preset.calories,
    carbs: preset.carbs,
    protein: preset.protein,
    fat: preset.fat,
    fiber: preset.fiber ?? 0,
    sodiumMg: preset.sodiumMg ?? 0,
    potassiumMg: preset.potassiumMg ?? 0,
  };
}

export type DietModeId = 'if16_8' | 'bulk' | 'carb_cycle';

export interface DietDayVariant {
  id: string;
  label: string;
  macroNote: string;
  summary: string;
  meals: DietPlanMeal[];
}

export interface DietTemplate {
  id: DietModeId;
  title: string;
  subtitle: string;
  variants: DietDayVariant[];
}

function fromPreset(presetId: string, amount: number): DietPlanFoodItem {
  const preset = FOOD_PRESETS.find((p) => p.id === presetId);
  if (!preset) {
    throw new Error(`Missing FoodPreset: ${presetId}`);
  }
  return {
    name: preset.name,
    unitType: preset.unitType,
    unitLabel: preset.unitLabel,
    defaultAmount: amount,
    baseAmount: preset.baseAmount,
    calories: preset.calories,
    carbs: preset.carbs,
    protein: preset.protein,
    fat: preset.fat,
    fiber: preset.fiber ?? 0,
    sodiumMg: preset.sodiumMg ?? 0,
    potassiumMg: preset.potassiumMg ?? 0,
  };
}

function meal(
  id: string,
  mealType: MealType,
  title: string,
  time: string,
  items: DietPlanFoodItem[],
): DietPlanMeal {
  return { id, mealType, title, time, items };
}

export function calcDietItemMacros(item: DietPlanFoodItem, amount: number) {
  const ratio = item.baseAmount > 0 ? Math.max(0, amount) / item.baseAmount : 0;
  const suffix = item.unitType === 'g' ? `${Math.round(amount)}g` : `${amount}${item.unitLabel}`;
  return {
    name: `${item.name} (${suffix})`,
    calories: Math.round(item.calories * ratio),
    carbs: Math.round(item.carbs * ratio),
    protein: Math.round(item.protein * ratio),
    fat: Math.round(item.fat * ratio),
    fiber: Math.round(item.fiber * ratio),
    sodiumMg: Math.round(item.sodiumMg * ratio),
    potassiumMg: Math.round(item.potassiumMg * ratio),
  };
}

export function sumDietMealCalories(items: DietPlanFoodItem[]): number {
  return items.reduce((sum, item) => sum + calcDietItemMacros(item, item.defaultAmount).calories, 0);
}

export const DIET_TEMPLATES: DietTemplate[] = [
  {
    id: 'if16_8',
    title: '16+8 轻断食',
    subtitle: '12:00–20:00 进食窗口 · 稳步减脂',
    variants: [
      {
        id: 'if-classic',
        label: '经典减脂日',
        macroNote: '碳 35% · 蛋 40% · 脂 25%',
        summary: '上午黑咖啡/水度过空腹期，12:00 首餐高蛋白高纤稳血糖，20:00 前收口。',
        meals: [
          meal('if-1', 'snack', '上午空腹补水', '09:00', [fromPreset('americano', 1)]),
          meal('if-2', 'lunch', '12:00 首餐 · 高蛋白饱腹', '12:15', [
            fromPreset('chicken-breast', 180),
            fromPreset('brown-rice', 150),
            fromPreset('broccoli', 180),
          ]),
          meal('if-3', 'snack', '下午加餐 · 蛋白控馋', '16:00', [
            fromPreset('greek-yogurt', 150),
            fromPreset('apple', 1),
          ]),
          meal('if-4', 'dinner', '19:30 收口晚餐', '19:15', [
            fromPreset('shrimp', 180),
            fromPreset('tofu', 150),
            fromPreset('tomato-cucumber', 250),
            fromPreset('olive-oil', 1),
          ]),
        ],
      },
      {
        id: 'if-high-sat',
        label: '外食便捷日',
        macroNote: '碳 38% · 蛋 37% · 脂 25%',
        summary: '少加工、易买到的组合，适合工作日快速凑齐高蛋白热量缺口。',
        meals: [
          meal('if2-1', 'lunch', '首餐 · 牛肉荞麦面', '12:30', [
            fromPreset('lean-beef', 150),
            fromPreset('soba-noodles', 200),
            fromPreset('tomato-cucumber', 200),
          ]),
          meal('if2-2', 'snack', '下午加餐', '16:00', [
            fromPreset('whey-protein', 1),
            fromPreset('almonds', 15),
          ]),
          meal('if2-3', 'dinner', '收口晚餐 · 蛋蔬红薯', '19:00', [
            fromPreset('boiled-egg', 2),
            fromPreset('egg-white', 3),
            fromPreset('sweet-potato', 150),
            fromPreset('broccoli', 200),
          ]),
        ],
      },
    ],
  },
  {
    id: 'bulk',
    title: '高蛋白增肌',
    subtitle: '足量碳水供能 · 蛋白 ≥ 1.8g/kg',
    variants: [
      {
        id: 'bulk-train',
        label: '力量训练日',
        macroNote: '碳 52% · 蛋 28% · 脂 20%',
        summary: '练前慢碳稳供能、练后快吸收蛋白 + 香蕉补糖原，全天高蛋白均匀分配。',
        meals: [
          meal('bk-1', 'breakfast', '早餐 · 燕麦牛奶全蛋', '08:00', [
            fromPreset('oats', 70),
            fromPreset('skim-milk', 1),
            fromPreset('boiled-egg', 2),
            fromPreset('egg-white', 2),
          ]),
          meal('bk-2', 'lunch', '午餐 · 双倍鸡胸米饭', '12:15', [
            fromPreset('chicken-breast', 200),
            fromPreset('cooked-rice', 250),
            fromPreset('broccoli', 180),
          ]),
          meal('bk-3', 'snack', '练后加餐 · 快碳快蛋', '16:30', [
            fromPreset('whey-protein', 1),
            fromPreset('banana', 1),
            fromPreset('whole-wheat-bread', 2),
          ]),
          meal('bk-4', 'dinner', '晚餐 · 牛肉土豆/米饭', '19:30', [
            fromPreset('lean-beef', 180),
            fromPreset('cooked-rice', 200),
            fromPreset('tomato-cucumber', 200),
            fromPreset('olive-oil', 1),
          ]),
        ],
      },
    ],
  },
  {
    id: 'carb_cycle',
    title: '碳循环',
    subtitle: '高/低/无碳日交替 · 突破平台期',
    variants: [
      {
        id: 'cc-high',
        label: '高碳日',
        macroNote: '碳 55% · 蛋 30% · 脂 15%',
        summary: '安排在大肌群训练日：高碳水拉满糖原，脂肪压低避免碳脂双高。',
        meals: [
          meal('cch-1', 'breakfast', '早餐 · 燕麦蛋白吐司', '08:00', [
            fromPreset('oats', 70),
            fromPreset('egg-white', 4),
            fromPreset('banana', 1),
          ]),
          meal('cch-2', 'lunch', '午餐 · 鸡胸大米饭', '12:15', [
            fromPreset('chicken-breast', 180),
            fromPreset('cooked-rice', 260),
            fromPreset('broccoli', 150),
          ]),
          meal('cch-3', 'snack', '练后加餐', '16:30', [
            fromPreset('whey-protein', 1),
            fromPreset('sweet-potato', 200),
          ]),
          meal('cch-4', 'dinner', '晚餐 · 虾仁荞麦面', '19:30', [
            fromPreset('shrimp', 180),
            fromPreset('soba-noodles', 220),
            fromPreset('tomato-cucumber', 200),
          ]),
        ],
      },
      {
        id: 'cc-low',
        label: '低碳日',
        macroNote: '碳 25% · 蛋 45% · 脂 30%',
        summary: '中等强度训练或休息日：碳水集中在早餐与午餐，晚餐用优质蛋白+蔬菜收尾。',
        meals: [
          meal('ccl-1', 'breakfast', '早餐 · 全麦鸡蛋拿铁', '08:00', [
            fromPreset('whole-wheat-bread', 2),
            fromPreset('boiled-egg', 2),
            fromPreset('latte', 1),
          ]),
          meal('ccl-2', 'lunch', '午餐 · 牛肉糙米饭', '12:15', [
            fromPreset('lean-beef', 160),
            fromPreset('brown-rice', 120),
            fromPreset('broccoli', 200),
          ]),
          meal('ccl-3', 'snack', '下午加餐', '16:00', [
            fromPreset('whey-protein', 1),
            fromPreset('almonds', 15),
          ]),
          meal('ccl-4', 'dinner', '晚餐 · 鸡胸沙拉', '19:00', [
            fromPreset('chicken-breast', 180),
            fromPreset('tomato-cucumber', 250),
            fromPreset('olive-oil', 1),
          ]),
        ],
      },
      {
        id: 'cc-zero',
        label: '无碳日',
        macroNote: '碳 <10% · 蛋 45% · 脂 45%',
        summary: '纯粹休息日：不吃主食，提高三文鱼/牛油果/坚果等好脂肪与足量绿叶菜维持饱腹。',
        meals: [
          meal('ccz-1', 'breakfast', '早餐 · 全蛋牛油果黑咖', '08:30', [
            fromPreset('boiled-egg', 3),
            fromPreset('avocado', 1),
            fromPreset('americano', 1),
          ]),
          meal('ccz-2', 'lunch', '午餐 · 香煎三文鱼配菜', '12:30', [
            fromPreset('salmon', 180),
            fromPreset('broccoli', 220),
          ]),
          meal('ccz-3', 'snack', '下午加餐', '16:00', [
            fromPreset('greek-yogurt', 150),
            fromPreset('almonds', 20),
          ]),
          meal('ccz-4', 'dinner', '晚餐 · 牛肉豆腐蔬菜', '19:00', [
            fromPreset('lean-beef', 160),
            fromPreset('tofu', 150),
            fromPreset('tomato-cucumber', 250),
            fromPreset('olive-oil', 1),
          ]),
        ],
      },
    ],
  },
];
