import type { ExerciseEntry, FoodEntry } from '../types';

export interface StreakWeekDay {
  date: string;
  label: string;
  isToday: boolean;
  isFuture: boolean;
  checked: boolean;
}

export interface StreakSummary {
  currentStreak: number;
  bestStreak: number;
  totalDays: number;
  todayChecked: boolean;
  weekDays: StreakWeekDay[];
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

export function computeStreakSummary(
  foodLogs: FoodEntry[],
  exerciseLogs: ExerciseEntry[],
  todayDate: string,
): StreakSummary {
  const activeDates = new Set<string>();
  for (const f of foodLogs) activeDates.add(f.date);
  for (const e of exerciseLogs) activeDates.add(e.date);

  const todayChecked = activeDates.has(todayDate);

  // Duolingo-style streak: if today is not yet logged, preserve streak from yesterday
  let currentStreak = 0;
  let cursor = todayChecked ? todayDate : addDays(todayDate, -1);
  while (activeDates.has(cursor)) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  // Best streak across all recorded dates
  const sortedDates = [...activeDates].filter((d) => d <= todayDate).sort();
  let bestStreak = 0;
  let run = 0;
  let prevDate: string | null = null;
  for (const d of sortedDates) {
    if (prevDate && addDays(prevDate, 1) === d) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > bestStreak) bestStreak = run;
    prevDate = d;
  }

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
      checked: activeDates.has(date),
    };
  });

  return {
    currentStreak,
    bestStreak,
    totalDays: sortedDates.length,
    todayChecked,
    weekDays,
  };
}
