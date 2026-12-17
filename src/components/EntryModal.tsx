import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { ExerciseEntry, FoodEntry } from '../types';

export type EntryModalState =
  | { mode: 'food'; initial?: FoodEntry }
  | { mode: 'exercise'; initial?: ExerciseEntry }
  | null;

interface EntryModalProps {
  state: EntryModalState;
  selectedDate: string;
  onClose: () => void;
  onSaveFood: (entry: FoodEntry) => Promise<void>;
  onSaveExercise: (entry: ExerciseEntry) => Promise<void>;
}

const EXERCISE_PRESETS = [
  { name: '快走 40 分钟', calories: 180 },
  { name: '慢跑 30 分钟', calories: 260 },
  { name: '力量训练 45 分钟', calories: 220 },
  { name: '骑行 30 分钟', calories: 240 },
];

export function EntryModal({
  state,
  selectedDate,
  onClose,
  onSaveFood,
  onSaveExercise,
}: EntryModalProps) {
  if (!state) return null;

  if (state.mode === 'food') {
    return (
      <FoodFormModal
        initial={state.initial}
        selectedDate={selectedDate}
        onClose={onClose}
        onSave={onSaveFood}
      />
    );
  }

  return (
    <ExerciseFormModal
      initial={state.initial}
      selectedDate={selectedDate}
      onClose={onClose}
      onSave={onSaveExercise}
    />
  );
}

function FoodFormModal({
  initial,
  selectedDate,
  onClose,
  onSave,
}: {
  initial?: FoodEntry;
  selectedDate: string;
  onClose: () => void;
  onSave: (entry: FoodEntry) => Promise<void>;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [calories, setCalories] = useState(initial ? String(initial.calories) : '');
  const [carbs, setCarbs] = useState(initial ? String(initial.carbs) : '0');
  const [protein, setProtein] = useState(initial ? String(initial.protein) : '0');
  const [fat, setFat] = useState(initial ? String(initial.fat) : '0');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        id: initial?.id ?? crypto.randomUUID(),
        date: initial?.date ?? selectedDate,
        name: name.trim(),
        calories: Math.max(0, Math.round(Number(calories) || 0)),
        carbs: Math.max(0, Math.round(Number(carbs) || 0)),
        protein: Math.max(0, Math.round(Number(protein) || 0)),
        fat: Math.max(0, Math.round(Number(fat) || 0)),
        thumbnail: initial?.thumbnail,
        source: initial?.source ?? 'manual',
        createdAt: initial?.createdAt ?? Date.now(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/80 backdrop-blur-sm sm:items-center">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-t-3xl border border-zinc-800 bg-zinc-900 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-3xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">
            {initial ? '修改饮食记录' : '手动记一餐'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-800 text-zinc-400 active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <label className="block space-y-1">
            <span className="text-xs text-zinc-400">食物名称</span>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：鸡胸肉沙拉 + 冰美式"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-zinc-400">热量 (kcal)</span>
            <input
              type="number"
              min="0"
              required
              value={calories}
              onChange={(e) => setCalories(e.target.value)}
              placeholder="450"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500"
            />
          </label>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="block space-y-1">
              <span className="text-xs text-zinc-400">碳水 (g)</span>
              <input
                type="number"
                min="0"
                value={carbs}
                onChange={(e) => setCarbs(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-emerald-500"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-zinc-400">蛋白 (g)</span>
              <input
                type="number"
                min="0"
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-emerald-500"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-zinc-400">脂肪 (g)</span>
              <input
                type="number"
                min="0"
                value={fat}
                onChange={(e) => setFat(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-emerald-500"
              />
            </label>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="mt-5 w-full rounded-2xl bg-emerald-500 py-3.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 active:scale-[0.99] disabled:opacity-50"
        >
          {saving ? '保存中...' : '记入今日'}
        </button>
      </form>
    </div>
  );
}

function ExerciseFormModal({
  initial,
  selectedDate,
  onClose,
  onSave,
}: {
  initial?: ExerciseEntry;
  selectedDate: string;
  onClose: () => void;
  onSave: (entry: ExerciseEntry) => Promise<void>;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [calories, setCalories] = useState(initial ? String(initial.calories) : '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        id: initial?.id ?? crypto.randomUUID(),
        date: initial?.date ?? selectedDate,
        name: name.trim(),
        calories: Math.max(0, Math.round(Number(calories) || 0)),
        createdAt: initial?.createdAt ?? Date.now(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/80 backdrop-blur-sm sm:items-center">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-t-3xl border border-zinc-800 bg-zinc-900 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-3xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">
            {initial ? '修改运动消耗' : '记一笔运动消耗'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-800 text-zinc-400 active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!initial && (
          <div className="mt-3 flex flex-wrap gap-2">
            {EXERCISE_PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => {
                  setName(preset.name);
                  setCalories(String(preset.calories));
                }}
                className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs text-cyan-300 active:scale-95"
              >
                {preset.name} (-{preset.calories})
              </button>
            ))}
          </div>
        )}

        <div className="mt-4 space-y-3">
          <label className="block space-y-1">
            <span className="text-xs text-zinc-400">运动项目</span>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：慢跑 30 分钟"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-cyan-500"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-zinc-400">消耗热量 (kcal)</span>
            <input
              type="number"
              min="0"
              required
              value={calories}
              onChange={(e) => setCalories(e.target.value)}
              placeholder="260"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-cyan-500"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="mt-5 w-full rounded-2xl bg-cyan-400 py-3.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-cyan-500/20 active:scale-[0.99] disabled:opacity-50"
        >
          {saving ? '保存中...' : '记入消耗'}
        </button>
      </form>
    </div>
  );
}
