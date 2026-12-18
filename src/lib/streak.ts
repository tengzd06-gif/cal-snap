import type { ExerciseEntry, FoodEntry } from '../types';

export interface StreakWeekDay {
  date: string;
  label: string;
  isToday: boolean;
  isFuture: boolean;
  checked: boolean;
}

export interface StreakMilestone {
  id: string;
  title: string;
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

const MILESTONE_DEFS: Array<{ id: string; title: string; days: number; mode: 'total' | 'streak' }> = [
  { id: 'first', title: '破冰第一天', days: 1, mode: 'total' },
  { id: 'streak3', title: '初燃微火', days: 3, mode: 'streak' },
  { id: 'streak7', title: '一周稳住', days: 7, mode: 'streak' },
  { id: 'streak14', title: '半月节奏', days: 14, mode: 'streak' },
  { id: 'streak21', title: '习惯成型', days: 21, mode: 'streak' },
  { id: 'streak30', title: '月度自律', days: 30, mode: 'streak' },
];

export function computeStreakSummary(
  foodLogs: FoodEntry[],
  exerciseLogs: ExerciseEntry[],
  todayDate: string,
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

  const milestones: StreakMilestone[] = MILESTONE_DEFS.map((def) => {
    let unlockedAt: string | null = null;
    if (def.mode === 'total') {
      unlockedAt = sortedDates.length >= def.days ? sortedDates[def.days - 1] : null;
    } else {
      unlockedAt = firstStreakDate.get(def.days) ?? null;
    }
    return {
      id: def.id,
      title: def.title,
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
