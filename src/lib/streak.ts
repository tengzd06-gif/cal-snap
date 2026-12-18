import type { ExerciseEntry, FoodEntry, WaterEntry } from '../types';

export interface StreakWeekDay {
  date: string;
  label: string;
  isToday: boolean;
  isFuture: boolean;
  checked: boolean;
}

export interface StreakMilestone {
  id: string;
  code: string;
  category: 'streak' | 'highlight';
  tier: 'bronze' | 'silver' | 'gold' | 'prismatic';
  title: string;
  subtitle: string;
  inscription: string;
  requirementDays: number;
  unlockedAt: string | null; // YYYY-MM-DD when first achieved
}

export interface HeatmapCell {
  date: string;
  count: number;
  isToday: boolean;
  isFuture: boolean;
}

export interface StreakSummary {
  currentStreak: number;
  bestStreak: number;
  totalDays: number;
  todayChecked: boolean;
  weekDays: StreakWeekDay[];
  milestones: StreakMilestone[];
  heatmapWeeks: HeatmapCell[][]; // 12 weeks x 7 days (Mon -> Sun)
}

function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatLocalDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(dateStr: string, delta: number): string {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + delta);
  return formatLocalDate(d);
}

const WEEK_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

interface MilestoneDef {
  id: string;
  code: string;
  category: 'streak' | 'highlight';
  tier: 'bronze' | 'silver' | 'gold' | 'prismatic';
  title: string;
  subtitle: string;
  inscription: string;
  days: number;
}

const MILESTONE_DEFS: MilestoneDef[] = [
  // 系列一：连击征程（7 枚）
  {
    id: 'first',
    code: 'CS·01',
    category: 'streak',
    tier: 'bronze',
    title: '破冰启程',
    subtitle: '累计记录 1 天',
    inscription: '万事开头难，你已迈出最关键的一步。',
    days: 1,
  },
  {
    id: 'streak3',
    code: 'CS·02',
    category: 'streak',
    tier: 'bronze',
    title: '初燃微火',
    subtitle: '连续打卡 3 天',
    inscription: '三日微火不灭，节律正在悄然生根。',
    days: 3,
  },
  {
    id: 'streak7',
    code: 'CS·03',
    category: 'streak',
    tier: 'silver',
    title: '一周稳住',
    subtitle: '连续打卡 7 天',
    inscription: '整整七天清醒记录，轻盈感已在路上。',
    days: 7,
  },
  {
    id: 'streak14',
    code: 'CS·04',
    category: 'streak',
    tier: 'silver',
    title: '半月节奏',
    subtitle: '连续打卡 14 天',
    inscription: '十四天坚持，让关注饮食成为一种呼吸。',
    days: 14,
  },
  {
    id: 'streak21',
    code: 'CS·05',
    category: 'streak',
    tier: 'gold',
    title: '习惯成型',
    subtitle: '连续打卡 21 天',
    inscription: '二十一天的复利，重塑身体的底层秩序。',
    days: 21,
  },
  {
    id: 'streak30',
    code: 'CS·06',
    category: 'streak',
    tier: 'gold',
    title: '月度自律',
    subtitle: '连续打卡 30 天',
    inscription: '三十日如一日，你比想象中更有掌控力。',
    days: 30,
  },
  {
    id: 'streak100',
    code: 'CS·07',
    category: 'streak',
    tier: 'prismatic',
    title: '百日传奇',
    subtitle: '连续打卡 100 天',
    inscription: '百日星辰见证，自律已淬炼为你的徽记。',
    days: 100,
  },
  // 系列二：拍卡高光（7 枚）
  {
    id: 'ai_first',
    code: 'HL·08',
    category: 'highlight',
    tier: 'bronze',
    title: '慧眼识卡',
    subtitle: '使用 AI 识图 ≥ 1 次',
    inscription: '定格一餐光影，读懂食物背后的能量密码。',
    days: 1,
  },
  {
    id: 'ai_10',
    code: 'HL·09',
    category: 'highlight',
    tier: 'prismatic',
    title: '识味大师',
    subtitle: '累计 AI 识图 ≥ 10 次',
    inscription: '十次快门落定，每一口都心中有数。',
    days: 10,
  },
  {
    id: 'water_goal',
    code: 'HL·10',
    category: 'highlight',
    tier: 'silver',
    title: '水润元气',
    subtitle: '单日饮水 ≥ 2000 ml',
    inscription: '清泉灌注活力，代谢与清爽同时在线。',
    days: 1,
  },
  {
    id: 'exercise_5',
    code: 'HL·11',
    category: 'highlight',
    tier: 'silver',
    title: '燃脂先锋',
    subtitle: '累计运动打卡 ≥ 5 次',
    inscription: '流汗是身体最诚实的奖赏。',
    days: 5,
  },
  {
    id: 'breakfast_3',
    code: 'HL·12',
    category: 'highlight',
    tier: 'bronze',
    title: '晨光早安',
    subtitle: '累计记录早餐 ≥ 3 天',
    inscription: '好好吃早饭，是一天温柔的开场白。',
    days: 3,
  },
  {
    id: 'protein_80',
    code: 'HL·13',
    category: 'highlight',
    tier: 'gold',
    title: '高蛋白猎手',
    subtitle: '单日蛋白摄入 ≥ 80 g',
    inscription: '精准补给优质蛋白，守护肌肉与线条。',
    days: 1,
  },
  {
    id: 'full_day',
    code: 'HL·14',
    category: 'highlight',
    tier: 'prismatic',
    title: '三餐自律',
    subtitle: '单日记录完整早午晚餐',
    inscription: '三餐规律落盘，生活从此井井有条。',
    days: 1,
  },
];

export function computeStreakSummary(
  foodLogs: FoodEntry[],
  exerciseLogs: ExerciseEntry[],
  todayDate: string,
  waterLogs: WaterEntry[] = [],
): StreakSummary {
  const dateCounts = new Map<string, number>();
  for (const f of foodLogs) {
    dateCounts.set(f.date, (dateCounts.get(f.date) ?? 0) + 1);
  }
  for (const e of exerciseLogs) {
    dateCounts.set(e.date, (dateCounts.get(e.date) ?? 0) + 1);
  }

  const todayChecked = (dateCounts.get(todayDate) ?? 0) > 0;

  // Preserve streak from yesterday if today has not been logged yet
  let currentStreak = 0;
  let cursor = todayChecked ? todayDate : addDays(todayDate, -1);
  while ((dateCounts.get(cursor) ?? 0) > 0) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  // Scan sorted active dates to compute bestStreak & exact milestone unlock dates
  const sortedDates = [...dateCounts.keys()].filter((d) => d <= todayDate).sort();
  let bestStreak = 0;
  let run = 0;
  let prevDate: string | null = null;
  const firstStreakDate = new Map<number, string>();

  for (const d of sortedDates) {
    if (prevDate && addDays(prevDate, 1) === d) {
      run += 1;
    } else {
      run = 1;
    }
    if (!firstStreakDate.has(run)) {
      firstStreakDate.set(run, d);
    }
    if (run > bestStreak) bestStreak = run;
    prevDate = d;
  }

  // Compute highlight milestone unlock dates from historical logs
  const validFoods = foodLogs
    .filter((f) => f.date <= todayDate)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
  const aiFoodDates = validFoods.filter((f) => f.source === 'ai').map((f) => f.date);
  const validExercises = exerciseLogs
    .filter((e) => e.date <= todayDate)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
  const waterGoalDates = waterLogs
    .filter((w) => w.date <= todayDate && w.amountMl >= 2000)
    .map((w) => w.date)
    .sort();

  const breakfastDateSet = new Set<string>();
  const proteinByDate = new Map<string, number>();
  const mealsByDate = new Map<string, Set<string>>();

  for (const f of validFoods) {
    if (f.mealType === 'breakfast') {
      breakfastDateSet.add(f.date);
    }
    proteinByDate.set(f.date, (proteinByDate.get(f.date) ?? 0) + (f.protein || 0));
    if (f.mealType === 'breakfast' || f.mealType === 'lunch' || f.mealType === 'dinner') {
      const set = mealsByDate.get(f.date) ?? new Set<string>();
      set.add(f.mealType);
      mealsByDate.set(f.date, set);
    }
  }

  const breakfastDates = [...breakfastDateSet].sort();
  const protein80Dates = [...proteinByDate.entries()]
    .filter(([, p]) => p >= 80)
    .map(([d]) => d)
    .sort();
  const fullDayDates = [...mealsByDate.entries()]
    .filter(([, set]) => set.size >= 3)
    .map(([d]) => d)
    .sort();

  const highlightDates: Record<string, string | null> = {
    ai_first: aiFoodDates[0] ?? null,
    ai_10: aiFoodDates.length >= 10 ? aiFoodDates[9] : null,
    water_goal: waterGoalDates[0] ?? null,
    exercise_5: validExercises.length >= 5 ? validExercises[4].date : null,
    breakfast_3: breakfastDates.length >= 3 ? breakfastDates[2] : null,
    protein_80: protein80Dates[0] ?? null,
    full_day: fullDayDates[0] ?? null,
  };

  const milestones: StreakMilestone[] = MILESTONE_DEFS.map((def) => {
    let unlockedAt: string | null = null;
    if (def.category === 'highlight') {
      unlockedAt = highlightDates[def.id] ?? null;
    } else if (def.id === 'first') {
      unlockedAt = sortedDates.length >= 1 ? sortedDates[0] : null;
    } else {
      unlockedAt = firstStreakDate.get(def.days) ?? null;
    }
    return {
      id: def.id,
      code: def.code,
      category: def.category,
      tier: def.tier,
      title: def.title,
      subtitle: def.subtitle,
      inscription: def.inscription,
      requirementDays: def.days,
      unlockedAt,
    };
  });

  // Current week Mon -> Sun
  const todayObj = parseLocalDate(todayDate);
  const jsDay = todayObj.getDay(); // 0 (Sun) .. 6 (Sat)
  const offsetFromMon = jsDay === 0 ? 6 : jsDay - 1;
  const mondayDate = addDays(todayDate, -offsetFromMon);

  const weekDays: StreakWeekDay[] = WEEK_LABELS.map((label, idx) => {
    const date = addDays(mondayDate, idx);
    return {
      date,
      label,
      isToday: date === todayDate,
      isFuture: date > todayDate,
      checked: (dateCounts.get(date) ?? 0) > 0,
    };
  });

  // 12-week heatmap ending this week (12 columns x 7 rows)
  const firstGridMonday = addDays(mondayDate, -11 * 7);
  const heatmapWeeks: HeatmapCell[][] = [];
  for (let w = 0; w < 12; w++) {
    const col: HeatmapCell[] = [];
    for (let d = 0; d < 7; d++) {
      const date = addDays(firstGridMonday, w * 7 + d);
      col.push({
        date,
        count: dateCounts.get(date) ?? 0,
        isToday: date === todayDate,
        isFuture: date > todayDate,
      });
    }
    heatmapWeeks.push(col);
  }

  return {
    currentStreak,
    bestStreak,
    totalDays: sortedDates.length,
    todayChecked,
    weekDays,
    milestones,
    heatmapWeeks,
  };
}
