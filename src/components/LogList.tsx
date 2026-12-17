import { Flame, Plus, Trash2, Utensils, Zap } from 'lucide-react';
import {
  FOOD_PRESETS,
  QUICK_LOG_FOOD_IDS,
  scaleFoodPreset,
  type FoodPreset,
} from '../data/presets';
import type { ExerciseEntry, FoodEntry } from '../types';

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
        <div className="flex items-center gap-1.5 px-1 text-xs text-zinc-400">
          <Zap className="h-3.5 w-3.5 text-emerald-400" />
          <span>今日暂无记录 · 一键快记常用餐食</span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {quickPresets.map((preset) => {
            const scaled = scaleFoodPreset(preset, preset.defaultAmount);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onQuickLogFood(preset)}
                className="flex flex-col justify-between rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-3.5 text-left transition hover:border-emerald-500/40 active:scale-[0.98]"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-medium text-zinc-100 leading-snug">
                    {preset.name}
                  </span>
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                    <Plus className="h-3.5 w-3.5" />
                  </span>
                </div>
                <div className="mt-2.5 flex items-baseline justify-between">
                  <span className="text-xs font-semibold tabular-nums text-emerald-400">
                    {scaled.calories}{' '}
                    <span className="text-[10px] font-normal text-zinc-500">kcal</span>
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    {preset.unitType === 'g'
                      ? `${preset.defaultAmount}g`
                      : `${preset.defaultAmount}${preset.unitLabel}`}
                  </span>
                </div>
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
              className="flex items-center gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-3"
            >
              <button
                type="button"
                onClick={() => onEditFood(f)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left active:opacity-80"
              >
                {f.thumbnail ? (
                  <img
                    src={f.thumbnail}
                    alt={f.name}
                    className="h-12 w-12 shrink-0 rounded-xl object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
                    <Utensils className="h-5 w-5" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-sm font-medium text-zinc-100">{f.name}</p>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-zinc-100">
                      +{Math.round(f.calories)}{' '}
                      <span className="text-[11px] font-normal text-zinc-400">kcal</span>
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-400">
                    <span className="tabular-nums">
                      <span className="text-sky-400/90">碳{Math.round(f.carbs)}g</span> ·{' '}
                      <span className="text-violet-400/90">蛋{Math.round(f.protein)}g</span> ·{' '}
                      <span className="text-amber-400/90">脂{Math.round(f.fat)}g</span>
                    </span>
                    <span>{formatTime(f.createdAt)}</span>
                  </div>
                </div>
              </button>

              <button
                type="button"
                aria-label={`删除 ${f.name}`}
                onClick={() => onDeleteFood(f.id)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-zinc-500 transition hover:bg-zinc-800 hover:text-rose-400 active:scale-95"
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
            className="flex items-center gap-3 rounded-2xl border border-cyan-500/20 bg-cyan-950/20 p-3"
          >
            <button
              type="button"
              onClick={() => onEditExercise(ex)}
              className="flex min-w-0 flex-1 items-center gap-3 text-left active:opacity-80"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
                <Flame className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-sm font-medium text-zinc-100">{ex.name}</p>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-cyan-400">
                    -{Math.round(ex.calories)}{' '}
                    <span className="text-[11px] font-normal text-cyan-400/70">kcal</span>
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
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-zinc-500 transition hover:bg-zinc-800 hover:text-rose-400 active:scale-95"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
