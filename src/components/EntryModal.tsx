import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { History, Search, X } from 'lucide-react';
import {
  EXERCISE_PRESETS,
  FOOD_PRESETS,
  estimateExerciseBurn,
  scaleFoodPreset,
  type ExercisePreset,
  type FoodPreset,
} from '../data/presets';
import { getRecentFoods } from '../lib/db';
import type { ExerciseEntry, FoodEntry } from '../types';

export type EntryModalState =
  | { mode: 'food'; initial?: FoodEntry }
  | { mode: 'exercise'; initial?: ExerciseEntry }
  | null;

interface EntryModalProps {
  state: EntryModalState;
  selectedDate: string;
  weightKg: number;
  onClose: () => void;
  onSaveFood: (entry: FoodEntry) => Promise<void>;
  onSaveExercise: (entry: ExerciseEntry) => Promise<void>;
}

const FOOD_CATEGORIES: Array<'全部' | FoodPreset['category']> = [
  '全部',
  '蛋白',
  '主食',
  '蔬果',
  '饮品油脂',
];

export function EntryModal({
  state,
  selectedDate,
  weightKg,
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
      weightKg={weightKg}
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

  // Recent & preset search state (only for new entry)
  const [recentFoods, setRecentFoods] = useState<FoodEntry[]>([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'全部' | FoodPreset['category']>('全部');
  const [activePreset, setActivePreset] = useState<FoodPreset | null>(null);
  const [amount, setAmount] = useState<string>('');

  useEffect(() => {
    if (initial) return;
    void getRecentFoods(6).then(setRecentFoods);
  }, [initial]);

  const filteredPresets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FOOD_PRESETS.filter((item) => {
      if (category !== '全部' && item.category !== category) return false;
      if (!q) return true;
      return item.name.toLowerCase().includes(q) || item.category.includes(q);
    });
  }, [query, category]);

  const applyPresetAmount = (preset: FoodPreset, nextAmount: number) => {
    const scaled = scaleFoodPreset(preset, nextAmount);
    setName(scaled.name);
    setCalories(String(scaled.calories));
    setCarbs(String(scaled.carbs));
    setProtein(String(scaled.protein));
    setFat(String(scaled.fat));
  };

  const handleSelectPreset = (preset: FoodPreset) => {
    setActivePreset(preset);
    setAmount(String(preset.defaultAmount));
    applyPresetAmount(preset, preset.defaultAmount);
  };

  const handleAmountChange = (val: string) => {
    setAmount(val);
    if (!activePreset) return;
    const num = Number(val);
    if (Number.isFinite(num) && num >= 0) {
      applyPresetAmount(activePreset, num);
    }
  };

  const handleSelectRecent = (item: FoodEntry) => {
    setActivePreset(null);
    setName(item.name);
    setCalories(String(item.calories));
    setCarbs(String(item.carbs));
    setProtein(String(item.protein));
    setFat(String(item.fat));
  };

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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/85 backdrop-blur-sm sm:items-center">
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-3xl border border-zinc-800 bg-zinc-900 sm:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-zinc-800/80 px-5 py-4">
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

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Recent foods */}
          {!initial && recentFoods.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                <History className="h-3.5 w-3.5 text-emerald-400" />
                <span>最近常吃（点击填入）</span>
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {recentFoods.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectRecent(item)}
                    className="shrink-0 rounded-full border border-zinc-700/80 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200 active:scale-95"
                  >
                    {item.name} ·{' '}
                    <span className="text-emerald-400">{Math.round(item.calories)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Curated food library */}
          {!initial && (
            <div className="space-y-2.5 rounded-2xl border border-zinc-800/80 bg-zinc-950/60 p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="搜常见健身食物（如：鸡胸肉、米饭、鸡蛋）"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-2 pr-3 pl-8 text-xs text-zinc-100 outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                {FOOD_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                      category === cat
                        ? 'bg-emerald-500 text-zinc-950'
                        : 'bg-zinc-900 text-zinc-400'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                {filteredPresets.map((preset) => {
                  const isSelected = activePreset?.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                        isSelected
                          ? 'border-emerald-500/60 bg-emerald-500/10'
                          : 'border-zinc-800/70 bg-zinc-900/60 active:scale-[0.99]'
                      }`}
                    >
                      <div>
                        <span className="font-medium text-zinc-100">{preset.name}</span>
                        <span className="ml-1.5 text-[11px] text-zinc-500">
                          /{preset.baseAmount}
                          {preset.unitLabel}
                        </span>
                      </div>
                      <span className="tabular-nums text-emerald-400">
                        {preset.calories} kcal
                      </span>
                    </button>
                  );
                })}
                {filteredPresets.length === 0 && (
                  <p className="py-3 text-center text-xs text-zinc-500">
                    未找到匹配食物，可直接在下方手动输入
                  </p>
                )}
              </div>

              {activePreset && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2">
                  <span className="text-xs text-emerald-300">
                    份量 ({activePreset.unitLabel})
                  </span>
                  <div className="flex items-center gap-1.5">
                    {(activePreset.unitType === 'g'
                      ? [100, 150, 200]
                      : [0.5, 1, 2]
                    ).map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => handleAmountChange(String(val))}
                        className="rounded-lg bg-zinc-900/90 px-2 py-1 text-[11px] text-zinc-200 active:scale-95"
                      >
                        {val}
                      </button>
                    ))}
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={amount}
                      onChange={(e) => handleAmountChange(e.target.value)}
                      className="w-16 rounded-lg border border-emerald-500/40 bg-zinc-950 px-2 py-1 text-right text-xs text-zinc-100 outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Form fields */}
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs text-zinc-400">食物名称</span>
              <input
                type="text"
                required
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
                <span className="text-xs text-sky-400">碳水 (g)</span>
                <input
                  type="number"
                  min="0"
                  value={carbs}
                  onChange={(e) => setCarbs(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-sky-400"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-violet-400">蛋白 (g)</span>
                <input
                  type="number"
                  min="0"
                  value={protein}
                  onChange={(e) => setProtein(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-violet-400"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-amber-400">脂肪 (g)</span>
                <input
                  type="number"
                  min="0"
                  value={fat}
                  onChange={(e) => setFat(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-amber-400"
                />
              </label>
            </div>
          </div>
        </div>

        <div className="border-t border-zinc-800/80 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-2xl bg-emerald-500 py-3.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 active:scale-[0.99] disabled:opacity-50"
          >
            {saving ? '保存中...' : '记入今日'}
          </button>
        </div>
      </form>
    </div>
  );
}

function ExerciseFormModal({
  initial,
  selectedDate,
  weightKg,
  onClose,
  onSave,
}: {
  initial?: ExerciseEntry;
  selectedDate: string;
  weightKg: number;
  onClose: () => void;
  onSave: (entry: ExerciseEntry) => Promise<void>;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [calories, setCalories] = useState(initial ? String(initial.calories) : '');
  const [saving, setSaving] = useState(false);

  const [query, setQuery] = useState('');
  const [activePreset, setActivePreset] = useState<ExercisePreset | null>(null);
  const [minutes, setMinutes] = useState('30');

  const filteredPresets = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return EXERCISE_PRESETS;
    return EXERCISE_PRESETS.filter(
      (item) => item.name.toLowerCase().includes(q) || item.category.includes(q),
    );
  }, [query]);

  const applyExerciseDuration = (preset: ExercisePreset, mins: number) => {
    const est = estimateExerciseBurn(preset, mins, weightKg);
    setName(est.name);
    setCalories(String(est.calories));
  };

  const handleSelectPreset = (preset: ExercisePreset) => {
    setActivePreset(preset);
    setMinutes(String(preset.defaultMinutes));
    applyExerciseDuration(preset, preset.defaultMinutes);
  };

  const handleMinutesChange = (val: string) => {
    setMinutes(val);
    if (!activePreset) return;
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) {
      applyExerciseDuration(activePreset, num);
    }
  };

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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/85 backdrop-blur-sm sm:items-center">
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-3xl border border-zinc-800 bg-zinc-900 sm:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-zinc-800/80 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold">
              {initial ? '修改运动消耗' : '记一笔运动消耗'}
            </h2>
            {!initial && (
              <p className="text-[11px] text-zinc-400">
                按当前体重 {weightKg} kg 自动换算消耗
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-800 text-zinc-400 active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {!initial && (
            <div className="space-y-2.5 rounded-2xl border border-zinc-800/80 bg-zinc-950/60 p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="搜常见运动（如：慢跑、力量、游泳、羽毛球）"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-2 pr-3 pl-8 text-xs text-zinc-100 outline-none focus:border-cyan-500"
                />
              </div>

              <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                {filteredPresets.map((preset) => {
                  const isSelected = activePreset?.id === preset.id;
                  const estDefault = estimateExerciseBurn(
                    preset,
                    preset.defaultMinutes,
                    weightKg,
                  );
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                        isSelected
                          ? 'border-cyan-500/60 bg-cyan-500/10'
                          : 'border-zinc-800/70 bg-zinc-900/60 active:scale-[0.99]'
                      }`}
                    >
                      <div>
                        <span className="font-medium text-zinc-100">{preset.name}</span>
                        <span className="ml-1.5 text-[11px] text-zinc-500">
                          {preset.defaultMinutes}分钟
                        </span>
                      </div>
                      <span className="tabular-nums text-cyan-400">
                        -{estDefault.calories} kcal
                      </span>
                    </button>
                  );
                })}
              </div>

              {activePreset && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2">
                  <span className="text-xs text-cyan-300">时长 (分钟)</span>
                  <div className="flex items-center gap-1.5">
                    {[15, 30, 45, 60].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handleMinutesChange(String(m))}
                        className="rounded-lg bg-zinc-900/90 px-2 py-1 text-[11px] text-zinc-200 active:scale-95"
                      >
                        {m}
                      </button>
                    ))}
                    <input
                      type="number"
                      min="1"
                      value={minutes}
                      onChange={(e) => handleMinutesChange(e.target.value)}
                      className="w-14 rounded-lg border border-cyan-500/40 bg-zinc-950 px-2 py-1 text-right text-xs text-zinc-100 outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs text-zinc-400">运动项目</span>
              <input
                type="text"
                required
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
        </div>

        <div className="border-t border-zinc-800/80 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-2xl bg-cyan-400 py-3.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-cyan-500/20 active:scale-[0.99] disabled:opacity-50"
          >
            {saving ? '保存中...' : '记入消耗'}
          </button>
        </div>
      </form>
    </div>
  );
}
