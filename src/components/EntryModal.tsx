import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Camera, Flame, Search, Utensils, X } from 'lucide-react';
import {
  EXERCISE_PRESETS,
  FOOD_PRESETS,
  estimateExerciseBurn,
  getFoodEmoji,
  getNutritionRating,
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
  onTriggerAI: () => void;
}

const QUICK_KEYWORDS = ['鸡胸肉', '米饭', '鸡蛋', '红薯', '燕麦', '牛奶', '西兰花'];

function RatingBars({
  score,
  tone,
}: {
  score: number;
  tone: 'green' | 'amber';
}) {
  const activeColor = tone === 'green' ? 'bg-[#4CAF50]' : 'bg-[#F59E0B]';
  return (
    <div className="mt-1.5 flex items-center gap-1" aria-label={`营养评分 ${score}/5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          className={`h-2.5 w-1 rounded-full ${
            i <= score ? activeColor : 'bg-zinc-200'
          }`}
        />
      ))}
    </div>
  );
}

export function EntryModal({
  state,
  selectedDate,
  weightKg,
  onClose,
  onSaveFood,
  onSaveExercise,
  onTriggerAI,
}: EntryModalProps) {
  const [mode, setMode] = useState<'food' | 'exercise'>(state?.mode ?? 'food');

  useEffect(() => {
    if (state) {
      setMode(state.mode);
    }
  }, [state]);

  if (!state) return null;

  const isEditing = Boolean(state.initial);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 backdrop-blur-xs sm:items-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] bg-[#F6F7F9] text-zinc-900 shadow-2xl sm:rounded-[28px]"
      >
        {/* Top Centered Mode Switcher + Close */}
        <div className="relative flex items-center justify-center bg-white px-5 pt-4 pb-3">
          {isEditing ? (
            <h2 className="text-base font-bold text-zinc-900">
              {state.mode === 'food' ? '修改饮食记录' : '修改运动消耗'}
            </h2>
          ) : (
            <div className="inline-flex items-center rounded-full bg-[#F2F3F5] p-1">
              <button
                type="button"
                onClick={() => setMode('food')}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  mode === 'food'
                    ? 'bg-[#4CAF50] text-white shadow-xs'
                    : 'text-zinc-600'
                }`}
              >
                <Utensils className="h-3.5 w-3.5" />
                <span>饮食</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('exercise')}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  mode === 'exercise'
                    ? 'bg-[#4CAF50] text-white shadow-xs'
                    : 'text-zinc-600'
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                <span>运动</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="absolute right-4 flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 transition active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {mode === 'food' ? (
          <FoodSheetBody
            initial={state.mode === 'food' ? state.initial : undefined}
            selectedDate={selectedDate}
            onClose={onClose}
            onSave={onSaveFood}
            onTriggerAI={onTriggerAI}
          />
        ) : (
          <ExerciseSheetBody
            initial={state.mode === 'exercise' ? state.initial : undefined}
            selectedDate={selectedDate}
            weightKg={weightKg}
            onClose={onClose}
            onSave={onSaveExercise}
          />
        )}
      </div>
    </div>
  );
}

function FoodSheetBody({
  initial,
  selectedDate,
  onClose,
  onSave,
  onTriggerAI,
}: {
  initial?: FoodEntry;
  selectedDate: string;
  onClose: () => void;
  onSave: (entry: FoodEntry) => Promise<void>;
  onTriggerAI: () => void;
}) {
  const [subTab, setSubTab] = useState<'recent' | 'library' | 'custom'>(
    initial ? 'custom' : 'library',
  );
  const [recentFoods, setRecentFoods] = useState<FoodEntry[]>([]);
  const [query, setQuery] = useState('');

  // Selected preset for portion confirmation
  const [selectedPreset, setSelectedPreset] = useState<FoodPreset | null>(null);
  const [amount, setAmount] = useState('100');

  // Custom / Edit form state
  const [name, setName] = useState(initial?.name ?? '');
  const [calories, setCalories] = useState(initial ? String(initial.calories) : '');
  const [carbs, setCarbs] = useState(initial ? String(initial.carbs) : '0');
  const [protein, setProtein] = useState(initial ? String(initial.protein) : '0');
  const [fat, setFat] = useState(initial ? String(initial.fat) : '0');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initial) return;
    void getRecentFoods(10).then((items) => {
      setRecentFoods(items);
      if (items.length > 0 && !query) {
        setSubTab('recent');
      }
    });
  }, [initial, query]);

  const filteredPresets = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return FOOD_PRESETS;
    return FOOD_PRESETS.filter(
      (item) => item.name.toLowerCase().includes(q) || item.category.includes(q),
    );
  }, [query]);

  const handleSelectPreset = (preset: FoodPreset) => {
    setSelectedPreset(preset);
    setAmount(String(preset.defaultAmount));
  };

  const handleConfirmPreset = async () => {
    if (!selectedPreset) return;
    const num = Math.max(0, Number(amount) || 0);
    const scaled = scaleFoodPreset(selectedPreset, num);
    setSaving(true);
    try {
      await onSave({
        id: crypto.randomUUID(),
        date: selectedDate,
        name: scaled.name,
        calories: scaled.calories,
        carbs: scaled.carbs,
        protein: scaled.protein,
        fat: scaled.fat,
        source: 'manual',
        createdAt: Date.now(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleQuickLogRecent = async (item: FoodEntry) => {
    setSaving(true);
    try {
      await onSave({
        id: crypto.randomUUID(),
        date: selectedDate,
        name: item.name,
        calories: item.calories,
        carbs: item.carbs,
        protein: item.protein,
        fat: item.fat,
        thumbnail: item.thumbnail,
        source: item.source,
        createdAt: Date.now(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleCustomSubmit = async (e: FormEvent) => {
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

  const previewScaled = selectedPreset
    ? scaleFoodPreset(selectedPreset, Math.max(0, Number(amount) || 0))
    : null;

  return (
    <>
      {!initial && (
        <div className="bg-white">
          {/* Quick keyword pills */}
          <div className="flex gap-2 overflow-x-auto px-4 pt-1 pb-2.5">
            {QUICK_KEYWORDS.map((kw) => {
              const active = query === kw;
              return (
                <button
                  key={kw}
                  type="button"
                  onClick={() => {
                    setQuery(active ? '' : kw);
                    setSubTab('library');
                    setSelectedPreset(null);
                  }}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs transition ${
                    active
                      ? 'bg-[#E8F5E9] font-semibold text-[#2E7D32]'
                      : 'bg-[#F4F5F7] text-zinc-600'
                  }`}
                >
                  {kw}
                </button>
              );
            })}
          </div>

          {/* Underline tabs */}
          <div className="grid grid-cols-3 border-b border-zinc-100 px-4">
            <button
              type="button"
              onClick={() => {
                setSubTab('recent');
                setSelectedPreset(null);
              }}
              className={`relative py-2.5 text-xs font-semibold transition ${
                subTab === 'recent' ? 'text-[#2E9E5B]' : 'text-zinc-500'
              }`}
            >
              最近常用
              {subTab === 'recent' && (
                <span className="absolute bottom-0 left-1/2 h-0.5 w-6 -translate-x-1/2 rounded-full bg-[#4CAF50]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setSubTab('library')}
              className={`relative py-2.5 text-xs font-semibold transition ${
                subTab === 'library' ? 'text-[#2E9E5B]' : 'text-zinc-500'
              }`}
            >
              精选食物库
              {subTab === 'library' && (
                <span className="absolute bottom-0 left-1/2 h-0.5 w-6 -translate-x-1/2 rounded-full bg-[#4CAF50]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setSubTab('custom');
                setSelectedPreset(null);
              }}
              className={`relative py-2.5 text-xs font-semibold transition ${
                subTab === 'custom' ? 'text-[#2E9E5B]' : 'text-zinc-500'
              }`}
            >
              自定义
              {subTab === 'custom' && (
                <span className="absolute bottom-0 left-1/2 h-0.5 w-6 -translate-x-1/2 rounded-full bg-[#4CAF50]" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {subTab === 'recent' && !initial && (
          <div className="space-y-2.5">
            {recentFoods.length === 0 ? (
              <div className="rounded-2xl bg-white px-4 py-10 text-center">
                <p className="text-sm text-zinc-500">暂无最近常吃记录</p>
                <button
                  type="button"
                  onClick={() => setSubTab('library')}
                  className="mt-2 text-xs font-semibold text-[#2E9E5B]"
                >
                  去精选食物库挑选 →
                </button>
              </div>
            ) : (
              recentFoods.map((item) => {
                const rating = getNutritionRating(item);
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={saving}
                    onClick={() => void handleQuickLogRecent(item)}
                    className="flex w-full items-center gap-3 rounded-2xl bg-white p-3.5 text-left transition active:scale-[0.99]"
                  >
                    {item.thumbnail ? (
                      <img
                        src={item.thumbnail}
                        alt={item.name}
                        className="h-12 w-12 shrink-0 rounded-xl object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F4F5F7] text-xl">
                        🍽️
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold text-zinc-900">
                        {item.name}
                      </p>
                      <RatingBars score={rating.score} tone={rating.tone} />
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[15px] font-semibold tabular-nums text-[#2E9E5B]">
                        {Math.round(item.calories)}{' '}
                        <span className="text-xs font-normal">千卡</span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-zinc-400">点击快记</p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}

        {subTab === 'library' && !initial && (
          <div className="space-y-2.5">
            {filteredPresets.map((preset) => {
              const rating = getNutritionRating(preset);
              const isSelected = selectedPreset?.id === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`flex w-full items-center gap-3 rounded-2xl bg-white p-3.5 text-left transition active:scale-[0.99] ${
                    isSelected ? 'ring-2 ring-[#4CAF50]' : ''
                  }`}
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F4F5F7] text-2xl">
                    {getFoodEmoji(preset.id)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-zinc-900">
                      {preset.name}
                    </p>
                    <RatingBars score={rating.score} tone={rating.tone} />
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[15px] font-semibold tabular-nums text-[#2E9E5B]">
                      {preset.calories} <span className="text-xs font-normal">千卡</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-400">
                      每{preset.baseAmount}
                      {preset.unitLabel === 'g' ? '克' : preset.unitLabel}
                    </p>
                  </div>
                </button>
              );
            })}
            {filteredPresets.length === 0 && (
              <div className="rounded-2xl bg-white px-4 py-10 text-center">
                <p className="text-sm text-zinc-500">未找到“{query}”</p>
                <button
                  type="button"
                  onClick={() => {
                    setName(query);
                    setSubTab('custom');
                  }}
                  className="mt-2 text-xs font-semibold text-[#2E9E5B]"
                >
                  自定义添加“{query}” →
                </button>
              </div>
            )}
          </div>
        )}

        {(subTab === 'custom' || initial) && (
          <form id="custom-food-form" onSubmit={handleCustomSubmit} className="space-y-3">
            <div className="divide-y divide-zinc-100 overflow-hidden rounded-2xl bg-white">
              <label className="flex items-center justify-between gap-3 px-4 py-3.5">
                <span className="shrink-0 text-sm text-zinc-500">食物名称</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="如：鸡胸肉沙拉"
                  className="w-full text-right text-sm font-medium text-zinc-900 placeholder:text-zinc-300 outline-none"
                />
              </label>

              <label className="flex items-center justify-between gap-3 px-4 py-3.5">
                <span className="shrink-0 text-sm text-zinc-500">热量 (千卡)</span>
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
              <label className="rounded-2xl bg-white px-3.5 py-3">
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
              <label className="rounded-2xl bg-white px-3.5 py-3">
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
              <label className="rounded-2xl bg-white px-3.5 py-3">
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
          </form>
        )}
      </div>

      {/* Selected Food Portion Bar OR Custom Save Button OR Bottom AI+Search Bar */}
      {selectedPreset && previewScaled && subTab === 'library' && !initial ? (
        <div className="border-t border-black/[0.06] bg-white px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-zinc-900">{previewScaled.name}</p>
              <p className="text-[11px] text-zinc-400">
                碳 {previewScaled.carbs}g · 蛋 {previewScaled.protein}g · 脂 {previewScaled.fat}g
              </p>
            </div>
            <span className="text-base font-bold tabular-nums text-[#2E9E5B]">
              {previewScaled.calories} 千卡
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(selectedPreset.unitType === 'g' ? [100, 150, 200] : [0.5, 1, 2]).map(
                (val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAmount(String(val))}
                    className={`rounded-xl px-2.5 py-1.5 text-xs font-medium ${
                      Number(amount) === val
                        ? 'bg-[#E8F5E9] text-[#2E7D32]'
                        : 'bg-[#F4F5F7] text-zinc-600'
                    }`}
                  >
                    {val}
                    {selectedPreset.unitLabel === 'g' ? 'g' : selectedPreset.unitLabel}
                  </button>
                ),
              )}
              <input
                type="number"
                step="any"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-16 rounded-xl bg-[#F4F5F7] px-2.5 py-1.5 text-right text-xs font-semibold text-zinc-900 outline-none"
              />
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleConfirmPreset()}
              className="rounded-xl bg-[#4CAF50] px-5 py-2 text-xs font-semibold text-white active:scale-95 disabled:opacity-50"
            >
              {saving ? '保存中' : '记入今日'}
            </button>
          </div>
        </div>
      ) : subTab === 'custom' || initial ? (
        <div className="border-t border-black/[0.06] bg-white px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="submit"
            form="custom-food-form"
            disabled={saving || !name.trim()}
            className="w-full rounded-2xl bg-[#4CAF50] py-3.5 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-40"
          >
            {saving ? '保存中...' : '记入今日'}
          </button>
        </div>
      ) : (
        <div className="px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-2 rounded-full bg-white p-1.5 shadow-[0_2px_16px_rgba(0,0,0,0.06)]">
            <button
              type="button"
              onClick={() => {
                onClose();
                onTriggerAI();
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#E8F5E9] px-3.5 py-2 text-xs font-semibold text-[#2E7D32] transition active:scale-95"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>AI识别</span>
            </button>
            <div className="relative flex-1 pr-3">
              <Search className="pointer-events-none absolute top-1/2 left-1 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (subTab !== 'library') setSubTab('library');
                }}
                placeholder="搜索食物..."
                className="w-full py-1.5 pl-6 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function ExerciseSheetBody({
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
  const [subTab, setSubTab] = useState<'library' | 'custom'>(initial ? 'custom' : 'library');
  const [query, setQuery] = useState('');
  const [selectedPreset, setSelectedPreset] = useState<ExercisePreset | null>(null);
  const [minutes, setMinutes] = useState('30');

  const [name, setName] = useState(initial?.name ?? '');
  const [calories, setCalories] = useState(initial ? String(initial.calories) : '');
  const [saving, setSaving] = useState(false);

  const filteredPresets = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return EXERCISE_PRESETS;
    return EXERCISE_PRESETS.filter(
      (item) => item.name.toLowerCase().includes(q) || item.category.includes(q),
    );
  }, [query]);

  const handleConfirmPreset = async () => {
    if (!selectedPreset) return;
    const est = estimateExerciseBurn(selectedPreset, Number(minutes) || 30, weightKg);
    setSaving(true);
    try {
      await onSave({
        id: crypto.randomUUID(),
        date: selectedDate,
        name: est.name,
        calories: est.calories,
        createdAt: Date.now(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleCustomSubmit = async (e: FormEvent) => {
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

  const previewExercise = selectedPreset
    ? estimateExerciseBurn(selectedPreset, Number(minutes) || 30, weightKg)
    : null;

  return (
    <>
      {!initial && (
        <div className="grid grid-cols-2 border-b border-zinc-100 bg-white px-4">
          <button
            type="button"
            onClick={() => setSubTab('library')}
            className={`relative py-2.5 text-xs font-semibold transition ${
              subTab === 'library' ? 'text-[#2E9E5B]' : 'text-zinc-500'
            }`}
          >
            运动库（按 {weightKg}kg）
            {subTab === 'library' && (
              <span className="absolute bottom-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-[#4CAF50]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('custom');
              setSelectedPreset(null);
            }}
            className={`relative py-2.5 text-xs font-semibold transition ${
              subTab === 'custom' ? 'text-[#2E9E5B]' : 'text-zinc-500'
            }`}
          >
            自定义消耗
            {subTab === 'custom' && (
              <span className="absolute bottom-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-[#4CAF50]" />
            )}
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 py-3">
        {subTab === 'library' && !initial ? (
          <div className="space-y-2.5">
            {filteredPresets.map((preset) => {
              const est = estimateExerciseBurn(preset, preset.defaultMinutes, weightKg);
              const isSelected = selectedPreset?.id === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setSelectedPreset(preset);
                    setMinutes(String(preset.defaultMinutes));
                  }}
                  className={`flex w-full items-center gap-3 rounded-2xl bg-white p-3.5 text-left transition active:scale-[0.99] ${
                    isSelected ? 'ring-2 ring-[#4CAF50]' : ''
                  }`}
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-600">
                    <Flame className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-zinc-900">
                      {preset.name}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-400">{preset.category}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[15px] font-semibold tabular-nums text-cyan-600">
                      -{est.calories} <span className="text-xs font-normal">千卡</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-400">
                      每{preset.defaultMinutes}分钟
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <form id="custom-ex-form" onSubmit={handleCustomSubmit} className="space-y-3">
            <div className="divide-y divide-zinc-100 overflow-hidden rounded-2xl bg-white">
              <label className="flex items-center justify-between gap-3 px-4 py-3.5">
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

              <label className="flex items-center justify-between gap-3 px-4 py-3.5">
                <span className="shrink-0 text-sm text-zinc-500">消耗 (千卡)</span>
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
          </form>
        )}
      </div>

      {selectedPreset && previewExercise && subTab === 'library' && !initial ? (
        <div className="border-t border-black/[0.06] bg-white px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-zinc-900">{previewExercise.name}</p>
            <span className="text-base font-bold tabular-nums text-cyan-600">
              -{previewExercise.calories} 千卡
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {[15, 30, 45, 60].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMinutes(String(m))}
                  className={`rounded-xl px-2.5 py-1.5 text-xs font-medium ${
                    Number(minutes) === m
                      ? 'bg-cyan-50 text-cyan-700'
                      : 'bg-[#F4F5F7] text-zinc-600'
                  }`}
                >
                  {m}分
                </button>
              ))}
              <input
                type="number"
                min="1"
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                className="w-14 rounded-xl bg-[#F4F5F7] px-2 py-1.5 text-right text-xs font-semibold text-zinc-900 outline-none"
              />
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleConfirmPreset()}
              className="rounded-xl bg-[#4CAF50] px-5 py-2 text-xs font-semibold text-white active:scale-95 disabled:opacity-50"
            >
              {saving ? '保存中' : '记入消耗'}
            </button>
          </div>
        </div>
      ) : subTab === 'custom' || initial ? (
        <div className="border-t border-black/[0.06] bg-white px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="submit"
            form="custom-ex-form"
            disabled={saving || !name.trim()}
            className="w-full rounded-2xl bg-[#4CAF50] py-3.5 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-40"
          >
            {saving ? '保存中...' : '记入消耗'}
          </button>
        </div>
      ) : (
        <div className="px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-2 rounded-full bg-white px-4 py-2 shadow-[0_2px_16px_rgba(0,0,0,0.06)]">
            <Search className="h-4 w-4 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索运动..."
              className="w-full py-1 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none"
            />
          </div>
        </div>
      )}
    </>
  );
}
