import { formatNum, round1 } from '../lib/nutrition';

export interface FoodPreset {
  id: string;
  name: string;
  emoji?: string;
  category: '蛋白' | '主食' | '蔬果' | '饮品油脂';
  unitType: 'g' | 'serving';
  unitLabel: string; // e.g. 'g' or '个' / '勺' / '杯'
  gramsPerServing?: number; // approx grams per 1 serving for g<->serving toggle
  baseAmount: number; // 100 for 'g', 1 for 'serving'
  defaultAmount: number; // e.g. 150g or 2个
  calories: number; // per baseAmount
  carbs: number;
  protein: number;
  fat: number;
  fiber?: number; // g per baseAmount
  sodiumMg?: number; // mg per baseAmount
  potassiumMg?: number; // mg per baseAmount
}

const FOOD_EMOJI_MAP: Record<string, string> = {
  'chicken-breast': '🍗',
  'boiled-egg': '🥚',
  'egg-white': '🥚',
  'whey-protein': '🥤',
  'lean-beef': '🥩',
  shrimp: '🦐',
  salmon: '🐟',
  tofu: '🧈',
  'skim-milk': '🥛',
  'greek-yogurt': '🥣',
  'cooked-rice': '🍚',
  'brown-rice': '🌾',
  oats: '🥣',
  'sweet-potato': '🍠',
  'whole-wheat-bread': '🍞',
  corn: '🌽',
  'soba-noodles': '🍜',
  broccoli: '🥦',
  banana: '🍌',
  apple: '🍎',
  'tomato-cucumber': '🥗',
  americano: '☕',
  latte: '🥛',
  almonds: '🥜',
  avocado: '🥑',
  'olive-oil': '🫒',
};

export function getFoodEmoji(id: string): string {
  return FOOD_EMOJI_MAP[id] ?? '🍽️';
}

/**
 * Compute a 1..5 nutrition score & color ('green' | 'amber') from real macros.
 */
export function getNutritionRating(item: {
  calories: number;
  protein: number;
  fat: number;
}): { score: number; tone: 'green' | 'amber' } {
  const cal = Math.max(1, item.calories);
  const proteinRatio = (item.protein * 4) / cal;
  const fatRatio = (item.fat * 9) / cal;

  if (fatRatio > 0.55) {
    return { score: 2, tone: 'amber' };
  }
  if (proteinRatio >= 0.45 && fatRatio < 0.3) {
    return { score: 5, tone: 'green' };
  }
  if (proteinRatio >= 0.2 || cal <= 120) {
    return { score: 4, tone: 'green' };
  }
  if (fatRatio > 0.35) {
    return { score: 3, tone: 'amber' };
  }
  return { score: 4, tone: 'green' };
}

export interface ExercisePreset {
  id: string;
  name: string;
  category: '有氧' | '力量' | '日常';
  kcalPerMinAt68kg: number;
  defaultMinutes: number;
}

export const FOOD_PRESETS: FoodPreset[] = [
  // 蛋白
  {
    id: 'chicken-breast',
    name: '水煮鸡胸肉',
    category: '蛋白',
    unitType: 'g',
    unitLabel: 'g',
    baseAmount: 100,
    defaultAmount: 150,
    calories: 133,
    carbs: 0,
    protein: 24,
    fat: 3,
    fiber: 0,
    sodiumMg: 65,
    potassiumMg: 260,
  },
  {
    id: 'boiled-egg',
    name: '水煮全蛋',
    category: '蛋白',
    unitType: 'serving',
    unitLabel: '个',
    gramsPerServing: 55,
    baseAmount: 1,
    defaultAmount: 2,
    calories: 75,
    carbs: 1,
    protein: 6,
    fat: 5,
    fiber: 0,
    sodiumMg: 62,
    potassiumMg: 63,
  },
  {
    id: 'egg-white',
    name: '鸡蛋白',
    category: '蛋白',
    unitType: 'serving',
    unitLabel: '个',
    gramsPerServing: 35,
    baseAmount: 1,
    defaultAmount: 3,
    calories: 17,
    carbs: 0,
    protein: 4,
    fat: 0,
    fiber: 0,
    sodiumMg: 55,
    potassiumMg: 54,
  },
  {
    id: 'whey-protein',
    name: '乳清蛋白粉',
    category: '蛋白',
    unitType: 'serving',
    unitLabel: '勺',
    gramsPerServing: 30,
    baseAmount: 1,
    defaultAmount: 1,
    calories: 120,
    carbs: 3,
    protein: 24,
    fat: 1.5,
    fiber: 0.5,
    sodiumMg: 90,
    potassiumMg: 150,
  },
  {
    id: 'lean-beef',
    name: '瘦牛肉（熟）',
    category: '蛋白',
    unitType: 'g',
    unitLabel: 'g',
    baseAmount: 100,
    defaultAmount: 150,
    calories: 170,
    carbs: 0,
    protein: 26,
    fat: 7,
    fiber: 0,
    sodiumMg: 60,
    potassiumMg: 310,
  },
  {
    id: 'shrimp',
    name: '白灼虾仁',
    category: '蛋白',
    unitType: 'g',
    unitLabel: 'g',
    baseAmount: 100,
    defaultAmount: 150,
    calories: 93,
    carbs: 0,
    protein: 20,
    fat: 1,
    fiber: 0,
    sodiumMg: 140,
    potassiumMg: 210,
  },
  {
    id: 'salmon',
    name: '香煎三文鱼',
    category: '蛋白',
    unitType: 'g',
    unitLabel: 'g',
    baseAmount: 100,
    defaultAmount: 120,
    calories: 208,
    carbs: 0,
    protein: 20,
    fat: 13,
    fiber: 0,
    sodiumMg: 59,
    potassiumMg: 363,
  },
  {
    id: 'tofu',
    name: '北豆腐',
    category: '蛋白',
    unitType: 'g',
    unitLabel: 'g',
    baseAmount: 100,
    defaultAmount: 150,
    calories: 98,
    carbs: 2,
    protein: 10,
    fat: 5,
    fiber: 0.8,
    sodiumMg: 8,
    potassiumMg: 125,
  },
  {
    id: 'skim-milk',
    name: '脱脂纯牛奶',
    category: '蛋白',
    unitType: 'serving',
    unitLabel: '盒(250ml)',
    gramsPerServing: 250,
    baseAmount: 1,
    defaultAmount: 1,
    calories: 85,
    carbs: 12,
    protein: 8,
    fat: 0.5,
    fiber: 0,
    sodiumMg: 110,
    potassiumMg: 380,
  },
  {
    id: 'greek-yogurt',
    name: '无糖希腊酸奶',
    category: '蛋白',
    unitType: 'g',
    unitLabel: 'g',
    baseAmount: 100,
    defaultAmount: 150,
    calories: 70,
    carbs: 4,
    protein: 10,
    fat: 1.5,
    fiber: 0,
    sodiumMg: 36,
    potassiumMg: 141,
  },

  // 主食
  {
    id: 'cooked-rice',
    name: '熟白米饭',
    category: '主食',
    unitType: 'g',
    unitLabel: 'g',
    baseAmount: 100,
    defaultAmount: 150,
    calories: 116,
    carbs: 26,
    protein: 2.6,
    fat: 0.3,
    fiber: 0.4,
    sodiumMg: 2,
    potassiumMg: 30,
  },
  {
    id: 'brown-rice',
    name: '熟糙米饭',
    category: '主食',
    unitType: 'g',
    unitLabel: 'g',
    baseAmount: 100,
    defaultAmount: 150,
    calories: 111,
    carbs: 23,
    protein: 2.6,
    fat: 0.9,
    fiber: 1.8,
    sodiumMg: 5,
    potassiumMg: 79,
  },
  {
    id: 'oats',
    name: '纯燕麦片（干）',
    category: '主食',
    unitType: 'g',
    unitLabel: 'g',
    baseAmount: 100,
    defaultAmount: 50,
    calories: 377,
    carbs: 66,
    protein: 13,
    fat: 7,
    fiber: 10,
    sodiumMg: 6,
    potassiumMg: 362,
  },
  {
    id: 'sweet-potato',
    name: '蒸红薯',
    category: '主食',
    unitType: 'g',
    unitLabel: 'g',
    baseAmount: 100,
    defaultAmount: 150,
    calories: 86,
    carbs: 20,
    protein: 1.6,
    fat: 0.1,
    fiber: 3,
    sodiumMg: 36,
    potassiumMg: 337,
  },
  {
    id: 'whole-wheat-bread',
    name: '全麦吐司',
    category: '主食',
    unitType: 'serving',
    unitLabel: '片',
    gramsPerServing: 35,
    baseAmount: 1,
    defaultAmount: 2,
    calories: 85,
    carbs: 15,
    protein: 3.5,
    fat: 1.2,
    fiber: 2.2,
    sodiumMg: 145,
    potassiumMg: 75,
  },
  {
    id: 'corn',
    name: '甜玉米（熟）',
    category: '主食',
    unitType: 'serving',
    unitLabel: '根',
    gramsPerServing: 180,
    baseAmount: 1,
    defaultAmount: 1,
    calories: 175,
    carbs: 38,
    protein: 5,
    fat: 2,
    fiber: 4.5,
    sodiumMg: 12,
    potassiumMg: 390,
  },
  {
    id: 'soba-noodles',
    name: '荞麦面（熟）',
    category: '主食',
    unitType: 'g',
    unitLabel: 'g',
    baseAmount: 100,
    defaultAmount: 180,
    calories: 99,
    carbs: 21,
    protein: 4,
    fat: 0.4,
    fiber: 2.1,
    sodiumMg: 60,
    potassiumMg: 88,
  },

  // 蔬果
  {
    id: 'broccoli',
    name: '水煮西兰花',
    category: '蔬果',
    unitType: 'g',
    unitLabel: 'g',
    baseAmount: 100,
    defaultAmount: 150,
    calories: 35,
    carbs: 7,
    protein: 2.4,
    fat: 0.4,
    fiber: 3.3,
    sodiumMg: 33,
    potassiumMg: 293,
  },
  {
    id: 'banana',
    name: '香蕉',
    category: '蔬果',
    unitType: 'serving',
    unitLabel: '根',
    gramsPerServing: 118,
    baseAmount: 1,
    defaultAmount: 1,
    calories: 105,
    carbs: 27,
    protein: 1.3,
    fat: 0.4,
    fiber: 3.1,
    sodiumMg: 1,
    potassiumMg: 422,
  },
  {
    id: 'apple',
    name: '苹果',
    category: '蔬果',
    unitType: 'serving',
    unitLabel: '个',
    gramsPerServing: 182,
    baseAmount: 1,
    defaultAmount: 1,
    calories: 95,
    carbs: 25,
    protein: 0.5,
    fat: 0.3,
    fiber: 4.4,
    sodiumMg: 2,
    potassiumMg: 195,
  },
  {
    id: 'tomato-cucumber',
    name: '黄瓜/番茄沙拉',
    category: '蔬果',
    unitType: 'g',
    unitLabel: 'g',
    baseAmount: 100,
    defaultAmount: 200,
    calories: 18,
    carbs: 4,
    protein: 0.8,
    fat: 0.2,
    fiber: 1.1,
    sodiumMg: 5,
    potassiumMg: 190,
  },

  // 饮品油脂
  {
    id: 'americano',
    name: '冰美式咖啡（无糖）',
    category: '饮品油脂',
    unitType: 'serving',
    unitLabel: '杯',
    gramsPerServing: 350,
    baseAmount: 1,
    defaultAmount: 1,
    calories: 5,
    carbs: 1,
    protein: 0,
    fat: 0,
    fiber: 0,
    sodiumMg: 5,
    potassiumMg: 115,
  },
  {
    id: 'latte',
    name: '拿铁咖啡（无糖）',
    category: '饮品油脂',
    unitType: 'serving',
    unitLabel: '杯',
    gramsPerServing: 350,
    baseAmount: 1,
    defaultAmount: 1,
    calories: 135,
    carbs: 11,
    protein: 7,
    fat: 7,
    fiber: 0,
    sodiumMg: 105,
    potassiumMg: 340,
  },
  {
    id: 'almonds',
    name: '原味巴旦木/杏仁',
    category: '饮品油脂',
    unitType: 'g',
    unitLabel: 'g',
    baseAmount: 100,
    defaultAmount: 20,
    calories: 579,
    carbs: 22,
    protein: 21,
    fat: 50,
    fiber: 12.5,
    sodiumMg: 1,
    potassiumMg: 733,
  },
  {
    id: 'avocado',
    name: '牛油果',
    category: '饮品油脂',
    unitType: 'serving',
    unitLabel: '个',
    gramsPerServing: 150,
    baseAmount: 1,
    defaultAmount: 0.5,
    calories: 240,
    carbs: 13,
    protein: 3,
    fat: 22,
    fiber: 10,
    sodiumMg: 10,
    potassiumMg: 728,
  },
  {
    id: 'olive-oil',
    name: '特级初榨橄榄油',
    category: '饮品油脂',
    unitType: 'g',
    unitLabel: 'g',
    baseAmount: 100,
    defaultAmount: 10,
    calories: 884,
    carbs: 0,
    protein: 0,
    fat: 100,
    fiber: 0,
    sodiumMg: 0,
    potassiumMg: 1,
  },
];

export const QUICK_LOG_FOOD_IDS = [
  'chicken-breast',
  'boiled-egg',
  'cooked-rice',
  'whey-protein',
];

export function scaleFoodPreset(
  preset: FoodPreset,
  amount: number,
  overrideUnit?: 'g' | 'serving',
) {
  const unit = overrideUnit ?? preset.unitType;
  let ratio = 0;
  if (unit === preset.unitType) {
    ratio = Math.max(0, amount) / preset.baseAmount;
  } else if (unit === 'g' && preset.gramsPerServing) {
    ratio = Math.max(0, amount) / preset.gramsPerServing;
  } else if (unit === 'serving' && preset.gramsPerServing) {
    ratio = (Math.max(0, amount) * preset.gramsPerServing) / preset.baseAmount;
  } else {
    ratio = Math.max(0, amount) / preset.baseAmount;
  }

  const labelAmount =
    unit === 'g' ? `${formatNum(amount)}g` : `${formatNum(amount)}${preset.unitLabel}`;
  const grams =
    unit === 'g'
      ? round1(amount)
      : preset.gramsPerServing
        ? round1(amount * preset.gramsPerServing)
        : undefined;

  return {
    name: `${preset.name} (${labelAmount})`,
    grams,
    calories: round1(preset.calories * ratio),
    carbs: round1(preset.carbs * ratio),
    protein: round1(preset.protein * ratio),
    fat: round1(preset.fat * ratio),
    fiber: round1((preset.fiber ?? 0) * ratio),
    sodiumMg: Math.round((preset.sodiumMg ?? 0) * ratio),
    potassiumMg: Math.round((preset.potassiumMg ?? 0) * ratio),
  };
}

export const EXERCISE_PRESETS: ExercisePreset[] = [
  { id: 'jogging', name: '慢跑', category: '有氧', kcalPerMinAt68kg: 8.5, defaultMinutes: 30 },
  { id: 'brisk-walk', name: '快走', category: '有氧', kcalPerMinAt68kg: 4.5, defaultMinutes: 40 },
  { id: 'cycling', name: '动感单车 / 骑行', category: '有氧', kcalPerMinAt68kg: 7.8, defaultMinutes: 30 },
  { id: 'swimming', name: '游泳', category: '有氧', kcalPerMinAt68kg: 8.2, defaultMinutes: 30 },
  { id: 'jump-rope', name: '跳绳', category: '有氧', kcalPerMinAt68kg: 11.0, defaultMinutes: 15 },
  { id: 'elliptical', name: '椭圆机', category: '有氧', kcalPerMinAt68kg: 6.5, defaultMinutes: 30 },
  { id: 'hiit', name: 'HIIT 高强度间歇', category: '有氧', kcalPerMinAt68kg: 10.5, defaultMinutes: 20 },
  { id: 'strength-upper', name: '上肢力量训练', category: '力量', kcalPerMinAt68kg: 5.0, defaultMinutes: 45 },
  { id: 'strength-lower', name: '下肢深蹲/硬拉', category: '力量', kcalPerMinAt68kg: 6.2, defaultMinutes: 45 },
  { id: 'core-training', name: '核心腹肌训练', category: '力量', kcalPerMinAt68kg: 4.2, defaultMinutes: 20 },
  { id: 'badminton', name: '羽毛球', category: '日常', kcalPerMinAt68kg: 6.8, defaultMinutes: 60 },
  { id: 'basketball', name: '篮球', category: '日常', kcalPerMinAt68kg: 7.5, defaultMinutes: 45 },
  { id: 'yoga', name: '瑜伽 / 拉伸', category: '日常', kcalPerMinAt68kg: 3.0, defaultMinutes: 30 },
  { id: 'stair-climb', name: '爬楼梯 / 爬坡', category: '有氧', kcalPerMinAt68kg: 8.0, defaultMinutes: 20 },
];

export function estimateExerciseBurn(
  preset: ExercisePreset,
  minutes: number,
  weightKg: number,
): { name: string; calories: number } {
  const safeWeight = Math.max(30, weightKg || 68);
  const safeMinutes = Math.max(1, Math.round(minutes));
  const calories = Math.round(preset.kcalPerMinAt68kg * (safeWeight / 68) * safeMinutes);
  return {
    name: `${preset.name} ${safeMinutes} 分钟`,
    calories,
  };
}
