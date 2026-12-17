import { Flame, Trash2, Utensils } from 'lucide-react';
import {
  FOOD_PRESETS,
  QUICK_LOG_FOOD_IDS,
  scaleFoodPreset,
  type FoodPreset,
} from '../data/presets';
import type { ExerciseEntry, FoodEntry } from '../types';

const QUICK_EMOJI: Record<string, string> = {
  'chicken-breast': '🍗',
  'boiled-egg': '🥚',
  'cooked-rice': '🍚',
  'whey-protein': '🥤',
};

export type UnifiedLogItem =
  | { kind: 'food'; data: FoodEntry }
  | { kind: 'exercise'; data: ExerciseEntry };

interface LogListProps {
  items: UnifiedLogItem[];
  onEditFood: (entry: FoodEntry) => void;
  onDeleteFood: (id: string) => void;
  onEditExercise: (entry: ExerciseEntry) => void;
  onDeleteExercise: (id: string) => void;
  onQuickLogFood: (preset: FoodPreset) => void;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function LogList({
  items,
  onEditFood,
  onDeleteFood,
  onEditExercise,
  onDeleteExercise,
  onQuickLogFood,
}: LogListProps) {
  if (items.length === 0) {
    const quickPresets = QUICK_LOG_FOOD_IDS.map((id) =>
      FOOD_PRESETS.find((f) => f.id === id),
    ).filter((item): item is FoodPreset => Boolean(item));

    return (
      <div className="space-y-2.5">
        <p className="px-1 text-xs font-medium text-zinc-400">常用快记 · 点一下记入今日</p>
        <div className="flex flex-wrap gap-2">
          {quickPresets.map((preset) => {
            const scaled = scaleFoodPreset(preset, preset.defaultAmount);
            const emoji = QUICK_EMOJI[preset.id] ?? '🍽️';
            const portion =
              preset.unitType === 'g'
                ? `${preset.defaultAmount}g`
                : `${preset.defaultAmount}${preset.unitLabel}`;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onQuickLogFood(preset)}
                className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-xs shadow-[0_1px_6px_rgba(0,0,0,0.04)] transition active:scale-95 active:bg-zinc-50"
              >
                <span aria-hidden="true" className="text-sm leading-none">
                  {emoji}
                </span>
                <span className="font-medium text-zinc-800">
                  {preset.name} {portion}
                </span>
                <span className="tabular-nums text-zinc-400">{scaled.calories}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {items.map((item) => {
        if (item.kind === 'food') {
          const f = item.data;
          return (
            <div
              key={`food-${f.id}`}
              className="flex items-center gap-3 rounded-[20px] bg-white p-3.5 shadow-[0_1px_10px_rgba(0,0,0,0.035)]"
            >
              <button
                type="button"
                onClick={() => onEditFood(f)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left active:opacity-75"
              >
                {f.thumbnail ? (
                  <img
                    src={f.thumbnail}
                    alt={f.name}
                    className="h-12 w-12 shrink-0 rounded-xl object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EEF4F1] text-[#234E3E]">
                    <Utensils className="h-5 w-5" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-zinc-900">{f.name}</p>
                    <span className="shrink-0 text-sm font-bold tabular-nums text-zinc-900">
                      +{Math.round(f.calories)}{' '}
                      <span className="text-[11px] font-normal text-zinc-400">kcal</span>
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-stone-400">
                    <span className="tabular-nums">
                      <span className="text-[#5B8291]">碳{Math.round(f.carbs)}g</span> ·{' '}
                      <span className="text-[#234E3E]">蛋{Math.round(f.protein)}g</span> ·{' '}
                      <span className="text-[#D97745]">脂{Math.round(f.fat)}g</span>
                    </span>
                    <span>{formatTime(f.createdAt)}</span>
                  </div>
                </div>
              </button>

              <button
                type="button"
                aria-label={`删除 ${f.name}`}
                onClick={() => onDeleteFood(f.id)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-zinc-300 transition hover:bg-zinc-100 hover:text-rose-500 active:scale-95"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          );
        }

        const ex = item.data;
        return (
          <div
            key={`ex-${ex.id}`}
            className="flex items-center gap-3 rounded-[20px] bg-white p-3.5 shadow-[0_1px_10px_rgba(0,0,0,0.035)]"
          >
            <button
              type="button"
              onClick={() => onEditExercise(ex)}
              className="flex min-w-0 flex-1 items-center gap-3 text-left active:opacity-75"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FDF3EC] text-[#D97745]">
                <Flame className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-stone-900">{ex.name}</p>
                  <span className="shrink-0 text-sm font-bold tabular-nums text-[#D97745]">
                    -{Math.round(ex.calories)}{' '}
                    <span className="text-[11px] font-normal text-[#D97745]/70">kcal</span>
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-400">
                  <span>运动消耗</span>
                  <span>{formatTime(ex.createdAt)}</span>
                </div>
              </div>
            </button>

            <button
              type="button"
              aria-label={`删除 ${ex.name}`}
              onClick={() => onDeleteExercise(ex.id)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-zinc-300 transition hover:bg-zinc-100 hover:text-rose-500 active:scale-95"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
