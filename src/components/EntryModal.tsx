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
  const [tab, setTab] = useState<'library' | 'custom'>(initial ? 'custom' : 'library');
  const [name, setName] = useState(initial?.name ?? '');
  const [calories, setCalories] = useState(initial ? String(initial.calories) : '');
  const [carbs, setCarbs] = useState(initial ? String(initial.carbs) : '0');
  const [protein, setProtein] = useState(initial ? String(initial.protein) : '0');
  const [fat, setFat] = useState(initial ? String(initial.fat) : '0');
  const [saving, setSaving] = useState(false);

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
    setTab('custom');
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
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 backdrop-blur-xs sm:items-center"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-[28px] bg-[#F2F2F7] text-zinc-900 shadow-2xl sm:rounded-[28px]"
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-3">
          <h2 className="text-lg font-bold tracking-tight text-zinc-900">
            {initial ? '修改饮食记录' : '记一餐'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-200/80 text-zinc-600 transition active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* iOS Segmented Control */}
        {!initial && (
          <div className="px-5 pb-3">
            <div className="grid grid-cols-2 rounded-xl bg-zinc-200/75 p-1">
              <button
                type="button"
                onClick={() => setTab('library')}
                className={`rounded-[10px] py-1.5 text-xs font-semibold transition ${
                  tab === 'library'
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'text-zinc-500'
                }`}
              >
                速查库点选
              </button>
              <button
                type="button"
                onClick={() => setTab('custom')}
                className={`rounded-[10px] py-1.5 text-xs font-semibold transition ${
                  tab === 'custom'
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'text-zinc-500'
                }`}
              >
                自定义填写
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-4">
          {tab === 'library' && !initial ? (
            <>
              {recentFoods.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 px-1 text-xs font-medium text-zinc-500">
                    <History className="h-3.5 w-3.5" />
                    <span>最近常吃</span>
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-0.5">
                    {recentFoods.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectRecent(item)}
                        className="shrink-0 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 shadow-[0_1px_3px_rgba(0,0,0,0.04)] active:scale-95"
                      >
                        {item.name}{' '}
                        <span className="text-zinc-400">{Math.round(item.calories)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="搜索食物（如：鸡胸肉、米饭、鸡蛋）"
                    className="w-full rounded-xl bg-white py-2.5 pr-3 pl-9 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none"
                  />
                </div>

                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                  {FOOD_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                        category === cat
                          ? 'bg-zinc-900 text-white'
                          : 'bg-white text-zinc-600'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {activePreset && (
                <div className="rounded-2xl bg-white p-3.5 ring-2 ring-[#34C759]/40">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-zinc-900">
                      {name}
                    </span>
                    <span className="text-sm font-bold tabular-nums text-[#34C759]">
                      {calories} kcal
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs text-zinc-500">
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
                          className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                            Number(amount) === val
                              ? 'bg-[#34C759] text-white'
                              : 'bg-[#F2F2F7] text-zinc-700'
                          }`}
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
                        className="w-16 rounded-lg bg-[#F2F2F7] px-2 py-1 text-right text-xs font-semibold text-zinc-900 outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="divide-y divide-zinc-100 overflow-hidden rounded-2xl bg-white">
                {filteredPresets.map((preset) => {
                  const isSelected = activePreset?.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset)}
                      className={`flex w-full items-center justify-between px-4 py-3 text-left transition active:bg-zinc-50 ${
                        isSelected ? 'bg-[#34C759]/[0.08]' : ''
                      }`}
                    >
                      <div>
                        <span className="text-sm font-medium text-zinc-900">
                          {preset.name}
                        </span>
                        <span className="ml-1.5 text-xs text-zinc-400">
                          /{preset.baseAmount}
                          {preset.unitLabel}
                        </span>
                      </div>
                      <span className="text-xs font-semibold tabular-nums text-zinc-500">
                        {preset.calories} kcal
                      </span>
                    </button>
                  );
                })}
                {filteredPresets.length === 0 && (
                  <p className="py-6 text-center text-xs text-zinc-400">
                    未找到匹配食物，可切换到「自定义填写」
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="divide-y divide-zinc-100 overflow-hidden rounded-2xl bg-white">
                <label className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="shrink-0 text-sm text-zinc-500">名称</span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="如：鸡胸肉沙拉"
                    className="w-full text-right text-sm font-medium text-zinc-900 placeholder:text-zinc-300 outline-none"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="shrink-0 text-sm text-zinc-500">热量 (kcal)</span>
                  <input
                    type="number"
                    min="0"
                    required
                    value={calories}
                    onChange={(e) => setCalories(e.target.value)}
                    placeholder="450"
                    className="w-28 text-right text-sm font-semibold tabular-nums text-zinc-900 placeholder:text-zinc-300 outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="rounded-2xl bg-white px-3.5 py-2.5">
                  <span className="block text-[11px] font-semibold text-[#007AFF]">
                    碳水 (g)
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={carbs}
                    onChange={(e) => setCarbs(e.target.value)}
                    className="mt-1 w-full text-base font-bold tabular-nums text-zinc-900 outline-none"
                  />
                </label>
                <label className="rounded-2xl bg-white px-3.5 py-2.5">
                  <span className="block text-[11px] font-semibold text-[#AF52DE]">
                    蛋白 (g)
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={protein}
                    onChange={(e) => setProtein(e.target.value)}
                    className="mt-1 w-full text-base font-bold tabular-nums text-zinc-900 outline-none"
                  />
                </label>
                <label className="rounded-2xl bg-white px-3.5 py-2.5">
                  <span className="block text-[11px] font-semibold text-[#FF9500]">
                    脂肪 (g)
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={fat}
                    onChange={(e) => setFat(e.target.value)}
                    className="mt-1 w-full text-base font-bold tabular-nums text-zinc-900 outline-none"
                  />
                </label>
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-black/[0.06] bg-white/80 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-md">
          <button
            type="submit"
            disabled={saving || !name.trim()}
            className="w-full rounded-2xl bg-[#34C759] py-3.5 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-40"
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
  const [tab, setTab] = useState<'library' | 'custom'>(initial ? 'custom' : 'library');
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
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 backdrop-blur-xs sm:items-center"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-[28px] bg-[#F2F2F7] text-zinc-900 shadow-2xl sm:rounded-[28px]"
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-zinc-900">
              {initial ? '修改运动消耗' : '记运动'}
            </h2>
            {!initial && (
              <p className="text-[11px] text-zinc-500">按 {weightKg} kg 体重换算</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-200/80 text-zinc-600 transition active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!initial && (
          <div className="px-5 pb-3">
            <div className="grid grid-cols-2 rounded-xl bg-zinc-200/75 p-1">
              <button
                type="button"
                onClick={() => setTab('library')}
                className={`rounded-[10px] py-1.5 text-xs font-semibold transition ${
                  tab === 'library'
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'text-zinc-500'
                }`}
              >
                运动速查库
              </button>
              <button
                type="button"
                onClick={() => setTab('custom')}
                className={`rounded-[10px] py-1.5 text-xs font-semibold transition ${
                  tab === 'custom'
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'text-zinc-500'
                }`}
              >
                自定义填写
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-4">
          {tab === 'library' && !initial ? (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="搜索运动（如：慢跑、力量、游泳）"
                  className="w-full rounded-xl bg-white py-2.5 pr-3 pl-9 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none"
                />
              </div>

              {activePreset && (
                <div className="rounded-2xl bg-white p-3.5 ring-2 ring-[#007AFF]/40">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-zinc-900">{name}</span>
                    <span className="text-sm font-bold tabular-nums text-[#007AFF]">
                      -{calories} kcal
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs text-zinc-500">时长 (分钟)</span>
                    <div className="flex items-center gap-1.5">
                      {[15, 30, 45, 60].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => handleMinutesChange(String(m))}
                          className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                            Number(minutes) === m
                              ? 'bg-[#007AFF] text-white'
                              : 'bg-[#F2F2F7] text-zinc-700'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                      <input
                        type="number"
                        min="1"
                        value={minutes}
                        onChange={(e) => handleMinutesChange(e.target.value)}
                        className="w-14 rounded-lg bg-[#F2F2F7] px-2 py-1 text-right text-xs font-semibold text-zinc-900 outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="divide-y divide-zinc-100 overflow-hidden rounded-2xl bg-white">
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
                      className={`flex w-full items-center justify-between px-4 py-3 text-left transition active:bg-zinc-50 ${
                        isSelected ? 'bg-[#007AFF]/[0.08]' : ''
                      }`}
                    >
                      <div>
                        <span className="text-sm font-medium text-zinc-900">
                          {preset.name}
                        </span>
                        <span className="ml-1.5 text-xs text-zinc-400">
                          {preset.defaultMinutes}分钟
                        </span>
                      </div>
                      <span className="text-xs font-semibold tabular-nums text-[#007AFF]">
                        -{estDefault.calories} kcal
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="divide-y divide-zinc-100 overflow-hidden rounded-2xl bg-white">
              <label className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="shrink-0 text-sm text-zinc-500">运动项目</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="如：慢跑 30 分钟"
                  className="w-full text-right text-sm font-medium text-zinc-900 placeholder:text-zinc-300 outline-none"
                />
              </label>

              <label className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="shrink-0 text-sm text-zinc-500">消耗 (kcal)</span>
                <input
                  type="number"
                  min="0"
                  required
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  placeholder="260"
                  className="w-28 text-right text-sm font-semibold tabular-nums text-zinc-900 placeholder:text-zinc-300 outline-none"
                />
              </label>
            </div>
          )}
        </div>

        <div className="border-t border-black/[0.06] bg-white/80 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-md">
          <button
            type="submit"
            disabled={saving || !name.trim()}
            className="w-full rounded-2xl bg-[#007AFF] py-3.5 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-40"
          >
            {saving ? '保存中...' : '记入消耗'}
          </button>
        </div>
      </form>
    </div>
  );
}
