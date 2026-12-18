import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Camera,
  ChevronLeft,
  Flame,
  Loader2,
  Minus,
  Plus,
  Scale,
  Search,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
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
import { estimateFoodFromText } from '../lib/ai';
import { getRecentFoods } from '../lib/db';
import {
  buildTimestampForDate,
  formatTimeHHMM,
  inferMealTypeFromTimestamp,
  resolveMealType,
} from '../lib/mealTime';
import { formatNum, kjToKcal, round1 } from '../lib/nutrition';
import { loadAISettings } from '../lib/storage';
import type { ExerciseEntry, FoodEntry, MealType } from '../types';
import { MealTimeBar } from './MealTimeBar';

export type EntryModalState =
  | { mode: 'food'; initial?: FoodEntry }
  | { mode: 'exercise'; initial?: ExerciseEntry }
  | { mode: 'weight' }
  | null;

interface EntryModalProps {
  state: EntryModalState;
  selectedDate: string;
  weightKg: number;
  onClose: () => void;
  onSaveFood: (entry: FoodEntry) => Promise<void>;
  onSaveExercise: (entry: ExerciseEntry) => Promise<void>;
  onSaveWeight: (weightKg: number) => Promise<void>;
  onTriggerAI: () => void;
}

const FOOD_TABS: Array<'全部' | '最近' | FoodPreset['category']> = [
  '全部',
  '最近',
  '蛋白',
  '主食',
  '蔬果',
  '饮品油脂',
];

function getGentleTag(preset: FoodPreset): string {
  if (preset.protein >= 15) return '高蛋白';
  if (preset.category === '主食') return '碳水';
  if (preset.category === '蔬果') return '轻负担';
  return preset.category;
}

export function EntryModal({
  state,
  selectedDate,
  weightKg,
  onClose,
  onSaveFood,
  onSaveExercise,
  onSaveWeight,
  onTriggerAI,
}: EntryModalProps) {
  const [mode, setMode] = useState<'food' | 'exercise' | 'weight'>(state?.mode ?? 'food');

  useEffect(() => {
    if (state) {
      setMode(state.mode);
    }
  }, [state]);

  if (!state) return null;

  const isEditing = 'initial' in state && Boolean(state.initial);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/25 backdrop-blur-xs sm:items-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] bg-[#EDEDED] text-stone-900 shadow-2xl sm:rounded-[28px]"
      >
        <div className="relative flex items-center justify-center px-5 pt-4 pb-3">
          {isEditing ? (
            <h2 className="text-base font-bold text-stone-900">
              {state.mode === 'food' ? '编辑饮食卡片' : '编辑运动卡片'}
            </h2>
          ) : (
            <div className="inline-flex items-center rounded-full bg-[#E5E5E5] p-1">
              <button
                type="button"
                onClick={() => setMode('food')}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  mode === 'food'
                    ? 'bg-[#234E3E] text-white shadow-xs'
                    : 'text-stone-600'
                }`}
              >
                <Utensils className="h-3.5 w-3.5" />
                <span>食卡</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('exercise')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  mode === 'exercise'
                    ? 'bg-[#D97745] text-white shadow-xs'
                    : 'text-stone-600'
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                <span>运动</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('weight')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  mode === 'weight'
                    ? 'bg-[#5B8291] text-white shadow-xs'
                    : 'text-stone-600'
                }`}
              >
                <Scale className="h-3.5 w-3.5" />
                <span>体重</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="absolute right-4 flex h-8 w-8 items-center justify-center rounded-full bg-white text-stone-500 shadow-xs transition active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {mode === 'food' ? (
          <FoodDeckBody
            initial={state.mode === 'food' ? state.initial : undefined}
            selectedDate={selectedDate}
            onClose={onClose}
            onSave={onSaveFood}
            onTriggerAI={onTriggerAI}
          />
        ) : mode === 'exercise' ? (
          <ExerciseDeckBody
            initial={state.mode === 'exercise' ? state.initial : undefined}
            selectedDate={selectedDate}
            weightKg={weightKg}
            onClose={onClose}
            onSave={onSaveExercise}
          />
        ) : (
          <WeightDeckBody
            selectedDate={selectedDate}
            initialWeightKg={weightKg}
            onClose={onClose}
            onSave={onSaveWeight}
          />
        )}
      </div>
    </div>
  );
}

function FoodDeckBody({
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
  const [customMode, setCustomMode] = useState(Boolean(initial));
  const [activeTab, setActiveTab] = useState<'全部' | '最近' | FoodPreset['category']>('全部');
  const [recentFoods, setRecentFoods] = useState<FoodEntry[]>([]);
  const [query, setQuery] = useState('');

  const [selectedPreset, setSelectedPreset] = useState<FoodPreset | null>(null);
  const [amountInput, setAmountInput] = useState('150');
  const [amountUnit, setAmountUnit] = useState<'g' | 'serving'>('g');

  const [name, setName] = useState(initial?.name ?? '');
  const [energyUnit, setEnergyUnit] = useState<'kcal' | 'kj'>('kcal');
  const [calories, setCalories] = useState(initial ? String(initial.calories) : '');
  const [carbs, setCarbs] = useState(initial ? String(initial.carbs) : '0');
  const [protein, setProtein] = useState(initial ? String(initial.protein) : '0');
  const [fat, setFat] = useState(initial ? String(initial.fat) : '0');
  const [sugar, setSugar] = useState(initial?.sugar !== undefined ? String(initial.sugar) : '0');
  const [fiber, setFiber] = useState(initial?.fiber !== undefined ? String(initial.fiber) : '0');
  const [sodiumMg, setSodiumMg] = useState(
    initial?.sodiumMg !== undefined ? String(initial.sodiumMg) : '0',
  );
  const [potassiumMg, setPotassiumMg] = useState(
    initial?.potassiumMg !== undefined ? String(initial.potassiumMg) : '0',
  );
  const [mealType, setMealType] = useState<MealType>(() =>
    initial ? resolveMealType(initial) : inferMealTypeFromTimestamp(Date.now()),
  );
  const [timeValue, setTimeValue] = useState(() =>
    formatTimeHHMM(initial?.createdAt ?? Date.now()),
  );
  const [saving, setSaving] = useState(false);

  // 1-line AI text estimation helper
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const handleAiEstimate = async () => {
    const text = aiPrompt.trim();
    if (!text) return;
    setAiLoading(true);
    setAiError(null);
    setAiNote(null);
    try {
      const est = await estimateFoodFromText(text, loadAISettings());
      setName(est.name);
      setEnergyUnit('kcal');
      setCalories(String(est.calories));
      setCarbs(String(est.carbs));
      setProtein(String(est.protein));
      setFat(String(est.fat));
      setSugar(String(est.sugar));
      setFiber(String(est.fiber));
      setSodiumMg(String(est.sodiumMg));
      setPotassiumMg(String(est.potassiumMg));
      setAiNote(est.note ?? 'AI 已自动填入，可直接微调后记入');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI 估算失败，请重试');
    } finally {
      setAiLoading(false);
    }
  };

  useEffect(() => {
    if (initial) return;
    void getRecentFoods(8).then(setRecentFoods);
  }, [initial]);

  const filteredPresets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FOOD_PRESETS.filter((item) => {
      if (activeTab !== '全部' && activeTab !== '最近' && item.category !== activeTab) {
        return false;
      }
      if (!q) return true;
      return item.name.toLowerCase().includes(q) || item.category.includes(q);
    });
  }, [query, activeTab]);

  const handleSelectPreset = (preset: FoodPreset) => {
    setSelectedPreset(preset);
    setAmountUnit(preset.unitType);
    setAmountInput(String(preset.defaultAmount));
  };

  const handleTogglePresetUnit = (nextUnit: 'g' | 'serving') => {
    if (!selectedPreset || !selectedPreset.gramsPerServing || nextUnit === amountUnit) return;
    const cur = Math.max(0, Number(amountInput) || 0);
    if (nextUnit === 'g') {
      setAmountInput(String(Math.round(cur * selectedPreset.gramsPerServing)));
    } else {
      setAmountInput(String(round1(cur / selectedPreset.gramsPerServing)));
    }
    setAmountUnit(nextUnit);
  };

  const amount = Math.max(0, Number(amountInput) || 0);

  const handleConfirmPreset = async () => {
    if (!selectedPreset) return;
    const scaled = scaleFoodPreset(selectedPreset, amount, amountUnit);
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
        fiber: scaled.fiber,
        sodiumMg: scaled.sodiumMg,
        potassiumMg: scaled.potassiumMg,
        mealType,
        source: 'manual',
        createdAt: buildTimestampForDate(selectedDate, timeValue),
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
        fiber: item.fiber,
        sodiumMg: item.sodiumMg,
        potassiumMg: item.potassiumMg,
        mealType,
        thumbnail: item.thumbnail,
        source: item.source,
        createdAt: buildTimestampForDate(selectedDate, timeValue),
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
      const rawEnergy = Number(calories) || 0;
      const finalCalories = energyUnit === 'kj' ? kjToKcal(rawEnergy) : round1(rawEnergy);
      await onSave({
        id: initial?.id ?? crypto.randomUUID(),
        date: initial?.date ?? selectedDate,
        name: name.trim(),
        calories: finalCalories,
        carbs: round1(Number(carbs) || 0),
        protein: round1(Number(protein) || 0),
        fat: round1(Number(fat) || 0),
        sugar: round1(Number(sugar) || 0),
        fiber: round1(Number(fiber) || 0),
        sodiumMg: Math.max(0, Math.round(Number(sodiumMg) || 0)),
        potassiumMg: Math.max(0, Math.round(Number(potassiumMg) || 0)),
        mealType,
        thumbnail: initial?.thumbnail,
        source: initial?.source ?? 'manual',
        createdAt: buildTimestampForDate(
          initial?.date ?? selectedDate,
          timeValue,
          initial?.createdAt,
        ),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const previewScaled = selectedPreset
    ? scaleFoodPreset(selectedPreset, amount, amountUnit)
    : null;

  // Focused 2nd-step view when a preset food is selected (clean, hierarchical, non-cluttered)
  if (selectedPreset && previewScaled && !customMode && !initial) {
    const rating = getNutritionRating(selectedPreset);
    const cCal = previewScaled.carbs * 4;
    const pCal = previewScaled.protein * 4;
    const fCal = previewScaled.fat * 9;
    const macroCalSum = Math.max(0.1, cCal + pCal + fCal);
    const cPct = Math.round((cCal / macroCalSum) * 100);
    const pPct = Math.round((pCal / macroCalSum) * 100);
    const fPct = Math.max(0, 100 - cPct - pPct);
    const stepDelta = amountUnit === 'g' ? 10 : 0.5;
    const quickValues = amountUnit === 'g' ? [50, 100, 150, 200] : [0.5, 1, 1.5, 2];

    return (
      <>
        <div className="flex items-center justify-between px-4 pb-2">
          <button
            type="button"
            onClick={() => setSelectedPreset(null)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#234E3E] active:opacity-70"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>返回选食材</span>
          </button>
          <span className="text-[11px] text-stone-400">
            基准 {selectedPreset.calories} kcal/{selectedPreset.baseAmount}
            {selectedPreset.unitLabel}
          </span>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 pt-2 pb-4">
          {/* 1. Food Macro Breakdown Card (matches clean visual hierarchy) */}
          <div className="rounded-[24px] bg-white p-4 shadow-[0_2px_16px_rgba(35,40,32,0.04)]">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EDEDED] text-2xl">
                {getFoodEmoji(selectedPreset.id)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-bold text-stone-900">
                  {selectedPreset.name}
                </p>
                <div className="mt-1.5 flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <span
                      key={i}
                      className={`h-2.5 w-1.5 rounded-full ${
                        i <= rating.score
                          ? rating.tone === 'green'
                            ? 'bg-[#234E3E]'
                            : 'bg-[#D97745]'
                          : 'bg-stone-200'
                      }`}
                    />
                  ))}
                  <span className="ml-1.5 text-[10px] font-medium text-stone-400">
                    {getGentleTag(selectedPreset)}
                  </span>
                </div>
              </div>
            </div>

            {/* 3-segment macro energy ratio bar */}
            <div className="mt-4 flex h-1.5 w-full overflow-hidden rounded-full bg-[#ECECEC]">
              {cPct > 0 && <div className="bg-[#5B8291]" style={{ width: `${cPct}%` }} />}
              {pPct > 0 && <div className="bg-[#234E3E]" style={{ width: `${pPct}%` }} />}
              {fPct > 0 && <div className="bg-[#D97745]" style={{ width: `${fPct}%` }} />}
            </div>

            <div className="mt-2.5 flex items-center justify-between text-[11px] font-medium tabular-nums">
              <span className="text-[#5B8291]">
                碳水 {formatNum(previewScaled.carbs)}g · {cPct}%
              </span>
              <span className="text-[#234E3E]">
                蛋白 {formatNum(previewScaled.protein)}g · {pPct}%
              </span>
              <span className="text-[#D97745]">
                脂肪 {formatNum(previewScaled.fat)}g · {fPct}%
              </span>
            </div>
          </div>

          {/* 2. Hero Calorie / Weight Readout */}
          <div className="text-center">
            <p className="text-2xl font-bold tracking-tight tabular-nums text-stone-900">
              <span className="text-[#234E3E]">{formatNum(previewScaled.calories)}</span> 千卡
              <span className="mx-1.5 font-normal text-stone-300">/</span>
              <span className="text-lg font-semibold text-stone-600">
                {previewScaled.grams
                  ? `${formatNum(previewScaled.grams)}克`
                  : `${formatNum(amount)}${selectedPreset.unitLabel}`}
              </span>
            </p>
          </div>

          {/* 3. Centered Stepper + Direct Input */}
          <div className="flex flex-col items-center space-y-4">
            <div className="flex items-center gap-5">
              <button
                type="button"
                aria-label="减少"
                onClick={() =>
                  setAmountInput(String(round1(Math.max(0, amount - stepDelta))))
                }
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[#EEF4F1] text-[#234E3E] transition active:scale-95"
              >
                <Minus className="h-4 w-4" />
              </button>

              <div className="relative flex min-w-[104px] items-center justify-center rounded-full bg-[#234E3E] px-5 py-2.5 text-white shadow-sm">
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-16 bg-transparent text-center text-lg font-bold tabular-nums text-white outline-none"
                />
              </div>

              <button
                type="button"
                aria-label="增加"
                onClick={() => setAmountInput(String(round1(amount + stepDelta)))}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[#EEF4F1] text-[#234E3E] transition active:scale-95"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {/* Dual Unit Switcher (克 / 个) when gramsPerServing exists */}
            {selectedPreset.gramsPerServing && (
              <div className="inline-flex items-center gap-6 text-sm">
                <button
                  type="button"
                  onClick={() => handleTogglePresetUnit('g')}
                  className={`pb-0.5 transition ${
                    amountUnit === 'g'
                      ? 'border-b-2 border-[#234E3E] font-bold text-[#234E3E]'
                      : 'text-stone-400'
                  }`}
                >
                  克
                </button>
                <button
                  type="button"
                  onClick={() => handleTogglePresetUnit('serving')}
                  className={`pb-0.5 transition ${
                    amountUnit === 'serving'
                      ? 'border-b-2 border-[#234E3E] font-bold text-[#234E3E]'
                      : 'text-stone-400'
                  }`}
                >
                  {selectedPreset.unitLabel}
                </button>
              </div>
            )}

            {/* Size presets (小/中/大参考克重) OR Quick amount pills */}
            {selectedPreset.sizePresets && selectedPreset.sizePresets.length > 0 ? (
              <div className="flex flex-wrap justify-center gap-2">
                {selectedPreset.sizePresets.map((sz) => {
                  const active = amountUnit === 'g' && Number(amountInput) === sz.grams;
                  return (
                    <button
                      key={sz.label}
                      type="button"
                      onClick={() => {
                        setAmountUnit('g');
                        setAmountInput(String(sz.grams));
                      }}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                        active
                          ? 'bg-[#234E3E] text-white'
                          : 'bg-white text-stone-600 shadow-[0_1px_4px_rgba(35,40,32,0.03)]'
                      }`}
                    >
                      {sz.label} ({sz.grams}g)
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-wrap justify-center gap-2">
                {quickValues.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAmountInput(String(val))}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                      Number(amountInput) === val
                        ? 'bg-[#234E3E] text-white'
                        : 'bg-white text-stone-500 shadow-[0_1px_4px_rgba(35,40,32,0.03)]'
                    }`}
                  >
                    {val}
                    {amountUnit === 'g' ? 'g' : selectedPreset.unitLabel}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-3 border-t border-stone-200/70 bg-white px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <MealTimeBar
            mealType={mealType}
            onChangeMealType={setMealType}
            timeValue={timeValue}
            onChangeTime={setTimeValue}
          />
          <button
            type="button"
            disabled={saving || amount <= 0}
            onClick={() => void handleConfirmPreset()}
            className="w-full rounded-2xl bg-[#234E3E] py-3.5 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-50"
          >
            {saving ? '记入中...' : '记入今日'}
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      {!initial && (
        <div className="space-y-2.5 px-4 pb-2">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (customMode) setCustomMode(false);
                }}
                placeholder="搜食材，或直接点右侧手写..."
                className="w-full rounded-2xl bg-white py-2.5 pr-3 pl-9 text-sm text-stone-900 placeholder:text-stone-400 shadow-[0_1px_4px_rgba(35,40,32,0.03)] outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setCustomMode((v) => !v);
                setSelectedPreset(null);
              }}
              className={`shrink-0 rounded-2xl px-3.5 py-2.5 text-xs font-semibold transition ${
                customMode
                  ? 'bg-[#234E3E] text-white'
                  : 'bg-white text-stone-700 shadow-[0_1px_4px_rgba(35,40,32,0.03)]'
              }`}
            >
              {customMode ? '看食卡' : '手写'}
            </button>
          </div>

          {!customMode && (
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              {FOOD_TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab);
                    setSelectedPreset(null);
                  }}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                    activeTab === tab
                      ? 'bg-[#234E3E] text-white'
                      : 'bg-white/80 text-stone-500'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 py-2">
        {customMode || initial ? (
          <form id="custom-food-form" onSubmit={handleCustomSubmit} className="space-y-3 pt-1">
            <div className="divide-y divide-[#ECECEC] overflow-hidden rounded-[22px] bg-white shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              <label className="flex items-center justify-between gap-3 px-4 py-3.5">
                <span className="shrink-0 text-sm text-stone-500">名称</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="如：手冲拿铁 + 全麦贝果"
                  className="w-full text-right text-sm font-medium text-stone-900 placeholder:text-stone-300 outline-none"
                />
              </label>

              <div className="flex items-center justify-between gap-2 px-4 py-3.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm text-stone-500">热量</span>
                  <div className="inline-flex rounded-full bg-[#EDEDED] p-0.5 text-[10px] font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        if (energyUnit === 'kcal') return;
                        const raw = Number(calories);
                        if (calories.trim() !== '' && Number.isFinite(raw)) {
                          setCalories(String(kjToKcal(raw)));
                        }
                        setEnergyUnit('kcal');
                      }}
                      className={`rounded-full px-2 py-0.5 transition ${
                        energyUnit === 'kcal' ? 'bg-[#234E3E] text-white' : 'text-stone-500'
                      }`}
                    >
                      kcal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (energyUnit === 'kj') return;
                        const raw = Number(calories);
                        if (calories.trim() !== '' && Number.isFinite(raw)) {
                          setCalories(String(round1(raw * 4.184)));
                        }
                        setEnergyUnit('kj');
                      }}
                      className={`rounded-full px-2 py-0.5 transition ${
                        energyUnit === 'kj' ? 'bg-[#D97745] text-white' : 'text-stone-500'
                      }`}
                    >
                      kJ
                    </button>
                  </div>
                </div>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  placeholder="380"
                  className="w-28 text-right text-sm font-bold tabular-nums text-stone-900 placeholder:text-stone-300 outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <label className="rounded-[20px] bg-white px-3.5 py-3 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
                <span className="block text-[11px] font-semibold text-[#5B8291]">
                  碳水 (g)
                </span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={carbs}
                  onChange={(e) => setCarbs(e.target.value)}
                  className="mt-1 w-full text-base font-bold tabular-nums text-stone-900 outline-none"
                />
              </label>
              <label className="rounded-[20px] bg-white px-3.5 py-3 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
                <span className="block text-[11px] font-semibold text-[#234E3E]">
                  蛋白 (g)
                </span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={protein}
                  onChange={(e) => setProtein(e.target.value)}
                  className="mt-1 w-full text-base font-bold tabular-nums text-stone-900 outline-none"
                />
              </label>
              <label className="rounded-[20px] bg-white px-3.5 py-3 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
                <span className="block text-[11px] font-semibold text-[#D97745]">
                  脂肪 (g)
                </span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={fat}
                  onChange={(e) => setFat(e.target.value)}
                  className="mt-1 w-full text-base font-bold tabular-nums text-stone-900 outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-4 gap-2">
              <label className="rounded-[18px] bg-white px-3 py-2.5 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
                <span className="block text-[10px] font-medium text-[#C85A32]">
                  糖 (g)
                </span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={sugar}
                  onChange={(e) => setSugar(e.target.value)}
                  className="mt-0.5 w-full text-sm font-bold tabular-nums text-stone-800 outline-none"
                />
              </label>
              <label className="rounded-[20px] bg-white px-3.5 py-2.5 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
                <span className="block text-[10px] font-medium text-stone-400">
                  钠 (mg)
                </span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={sodiumMg}
                  onChange={(e) => setSodiumMg(e.target.value)}
                  className="mt-0.5 w-full text-sm font-bold tabular-nums text-stone-800 outline-none"
                />
              </label>
              <label className="rounded-[20px] bg-white px-3.5 py-2.5 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
                <span className="block text-[10px] font-medium text-stone-400">
                  钾 (mg)
                </span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={potassiumMg}
                  onChange={(e) => setPotassiumMg(e.target.value)}
                  className="mt-0.5 w-full text-sm font-bold tabular-nums text-stone-800 outline-none"
                />
              </label>
              <label className="rounded-[20px] bg-white px-3.5 py-2.5 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
                <span className="block text-[10px] font-medium text-stone-400">
                  纤维 (g)
                </span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={fiber}
                  onChange={(e) => setFiber(e.target.value)}
                  className="mt-0.5 w-full text-sm font-bold tabular-nums text-stone-800 outline-none"
                />
              </label>
            </div>

            {!initial && (
              <div className="space-y-3 rounded-[22px] bg-white p-4 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#234E3E]">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>懒得自己算？一句话让 AI 帮你填</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onTriggerAI();
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-[#EDEDED] px-2.5 py-1 text-[11px] font-medium text-stone-600 active:scale-95"
                  >
                    <Camera className="h-3 w-3" />
                    <span>拍照识别</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleAiEstimate();
                      }
                    }}
                    placeholder="如：两个水煮蛋加一杯无糖拿铁"
                    className="min-w-0 flex-1 rounded-xl bg-[#EDEDED] px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 outline-none"
                  />
                  <button
                    type="button"
                    disabled={aiLoading || !aiPrompt.trim()}
                    onClick={() => void handleAiEstimate()}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#234E3E] px-3.5 py-2 text-xs font-semibold text-white transition active:scale-95 disabled:opacity-40"
                  >
                    {aiLoading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>估算中</span>
                      </>
                    ) : (
                      <span>AI 填表</span>
                    )}
                  </button>
                </div>

                {aiNote && (
                  <p className="text-[11px] text-[#234E3E]">{aiNote}</p>
                )}
                {aiError && (
                  <p className="text-[11px] text-[#C85A32]">{aiError}</p>
                )}
              </div>
            )}
          </form>
        ) : activeTab === '最近' ? (
          recentFoods.length === 0 ? (
            <div className="rounded-[22px] bg-white px-4 py-10 text-center">
              <p className="text-sm text-stone-500">还没有历史食卡记录</p>
              <button
                type="button"
                onClick={() => setActiveTab('全部')}
                className="mt-2 text-xs font-semibold text-[#234E3E]"
              >
                去全部食卡看看 →
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {recentFoods.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={saving}
                  onClick={() => void handleQuickLogRecent(item)}
                  className="flex flex-col justify-between rounded-[20px] bg-white p-3.5 text-left shadow-[0_1px_8px_rgba(35,40,32,0.03)] transition active:scale-[0.98]"
                >
                  <div className="flex items-start justify-between gap-2">
                    {item.thumbnail ? (
                      <img
                        src={item.thumbnail}
                        alt={item.name}
                        className="h-9 w-9 rounded-xl object-cover"
                      />
                    ) : (
                      <span className="text-xl leading-none">🍽️</span>
                    )}
                    <span className="rounded-full bg-[#EDEDED] px-2 py-0.5 text-[10px] text-stone-500">
                      一键复记
                    </span>
                  </div>
                  <p className="mt-2.5 line-clamp-1 text-sm font-semibold text-stone-900">
                    {item.name}
                  </p>
                  <p className="mt-1 text-xs font-bold tabular-nums text-[#234E3E]">
                    {Math.round(item.calories)}{' '}
                    <span className="font-normal text-stone-400">kcal</span>
                  </p>
                </button>
              ))}
            </div>
          )
        ) : (
          <div className="grid grid-cols-2 gap-2.5 pb-4">
            {filteredPresets.map((preset) => {
              const isSelected = selectedPreset?.id === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`flex flex-col justify-between rounded-[20px] bg-white p-3.5 text-left shadow-[0_1px_8px_rgba(35,40,32,0.03)] transition active:scale-[0.98] ${
                    isSelected ? 'ring-2 ring-[#234E3E]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xl leading-none">{getFoodEmoji(preset.id)}</span>
                    <span className="rounded-full bg-[#EDEDED] px-2 py-0.5 text-[10px] font-medium text-stone-500">
                      {getGentleTag(preset)}
                    </span>
                  </div>
                  <p className="mt-2.5 truncate text-sm font-semibold text-stone-900">
                    {preset.name}
                  </p>
                  <p className="mt-1 text-xs tabular-nums">
                    <span className="font-bold text-[#234E3E]">{preset.calories}</span>{' '}
                    <span className="text-stone-400">
                      kcal/{preset.baseAmount}
                      {preset.unitLabel}
                      {preset.unitType === 'serving' && preset.gramsPerServing
                        ? ` · 约${preset.gramsPerServing}g`
                        : ''}
                    </span>
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Custom Save Footer (Preset selection now opens focused 2nd step) */}
      {(customMode || initial) && (
        <div className="space-y-3 border-t border-stone-200/70 bg-white px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <MealTimeBar
            mealType={mealType}
            onChangeMealType={setMealType}
            timeValue={timeValue}
            onChangeTime={setTimeValue}
          />
          <button
            type="submit"
            form="custom-food-form"
            disabled={saving || !name.trim()}
            className="w-full rounded-2xl bg-[#234E3E] py-3.5 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-40"
          >
            {saving ? '保存中...' : '记入今日'}
          </button>
        </div>
      )}
    </>
  );
}

function WeightDeckBody({
  selectedDate,
  initialWeightKg,
  onClose,
  onSave,
}: {
  selectedDate: string;
  initialWeightKg: number;
  onClose: () => void;
  onSave: (weightKg: number) => Promise<void>;
}) {
  const [weight, setWeight] = useState(initialWeightKg);
  const [saving, setSaving] = useState(false);

  const adjust = (delta: number) => {
    setWeight((prev) => Math.min(300, Math.max(30, Number((prev + delta).toFixed(1)))));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(Math.min(300, Math.max(30, Number(weight) || initialWeightKg)));
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-1 flex-col justify-between px-5 pt-4">
      <div className="space-y-4">
        <div className="rounded-[26px] bg-white p-6 text-center shadow-[0_2px_16px_rgba(35,40,32,0.03)]">
          <p className="text-xs font-medium text-stone-400">{selectedDate} 体重记录</p>
          <div className="mt-3 flex items-baseline justify-center gap-1.5">
            <input
              type="number"
              step="0.1"
              min="30"
              max="300"
              value={weight}
              onChange={(e) => setWeight(Number(e.target.value))}
              className="w-28 text-center text-4xl font-bold tracking-tight tabular-nums text-stone-900 outline-none"
            />
            <span className="text-sm font-semibold text-stone-400">kg</span>
          </div>

          <div className="mt-5 flex items-center justify-center gap-2">
            {[-0.5, -0.1, 0.1, 0.5].map((delta) => (
              <button
                key={delta}
                type="button"
                onClick={() => adjust(delta)}
                className="rounded-xl bg-[#EDEDED] px-3 py-2 text-xs font-semibold tabular-nums text-stone-700 transition active:scale-95"
              >
                {delta > 0 ? `+${delta}` : delta}
              </button>
            ))}
          </div>
        </div>

        <p className="px-1 text-center text-xs text-stone-400">
          记录后将自动同步用于运动消耗换算，并在周报/月报中生成体重变化折线。
        </p>
      </div>

      <div className="border-t border-stone-200/70 bg-white -mx-5 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-2xl bg-[#5B8291] py-3.5 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-50"
        >
          {saving ? '保存中...' : '保存今日体重'}
        </button>
      </div>
    </form>
  );
}

function ExerciseDeckBody({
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
  const [customMode, setCustomMode] = useState(Boolean(initial));
  const [query, setQuery] = useState('');
  const [selectedPreset, setSelectedPreset] = useState<ExercisePreset | null>(null);
  const [minutesInput, setMinutesInput] = useState('30');
  const minutes = Math.max(1, Math.round(Number(minutesInput) || 30));

  const [name, setName] = useState(initial?.name ?? '');
  const [calories, setCalories] = useState(initial ? String(initial.calories) : '');
  const [timeValue, setTimeValue] = useState(() =>
    formatTimeHHMM(initial?.createdAt ?? Date.now()),
  );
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
    const est = estimateExerciseBurn(selectedPreset, minutes, weightKg);
    setSaving(true);
    try {
      await onSave({
        id: crypto.randomUUID(),
        date: selectedDate,
        name: est.name,
        calories: est.calories,
        createdAt: buildTimestampForDate(selectedDate, timeValue),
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
        createdAt: buildTimestampForDate(
          initial?.date ?? selectedDate,
          timeValue,
          initial?.createdAt,
        ),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const previewExercise = selectedPreset
    ? estimateExerciseBurn(selectedPreset, minutes, weightKg)
    : null;

  if (selectedPreset && previewExercise && !customMode && !initial) {
    return (
      <>
        <div className="flex items-center justify-between px-4 pb-2">
          <button
            type="button"
            onClick={() => setSelectedPreset(null)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#D97745] active:opacity-70"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>返回选运动</span>
          </button>
          <span className="text-[11px] text-stone-400">按体重 {weightKg}kg 估算</span>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 pt-4 pb-4">
          <div className="flex items-center gap-3.5 rounded-[24px] bg-white p-4 shadow-[0_2px_16px_rgba(35,40,32,0.04)]">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FDF3EC] text-[#D97745]">
              <Flame className="h-6 w-6" />
            </div>
            <div>
              <p className="text-base font-bold text-stone-900">{selectedPreset.name}</p>
              <p className="mt-0.5 text-xs text-stone-400">{selectedPreset.category}类运动</p>
            </div>
          </div>

          <div className="text-center">
            <p className="text-2xl font-bold tracking-tight tabular-nums text-stone-900">
              <span className="text-[#D97745]">-{previewExercise.calories}</span> 千卡
              <span className="mx-1.5 font-normal text-stone-300">/</span>
              <span className="text-lg font-semibold text-stone-600">{minutes} 分钟</span>
            </p>
          </div>

          <div className="flex flex-col items-center space-y-4">
            <div className="flex items-center gap-5">
              <button
                type="button"
                aria-label="减少分钟"
                onClick={() => setMinutesInput(String(Math.max(5, minutes - 5)))}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FDF3EC] text-[#D97745] transition active:scale-95"
              >
                <Minus className="h-4 w-4" />
              </button>

              <div className="flex min-w-[104px] items-center justify-center rounded-full bg-[#D97745] px-5 py-2.5 text-white shadow-sm">
                <input
                  type="number"
                  min="1"
                  value={minutesInput}
                  onChange={(e) => setMinutesInput(e.target.value)}
                  className="w-16 bg-transparent text-center text-lg font-bold tabular-nums text-white outline-none"
                />
              </div>

              <button
                type="button"
                aria-label="增加分钟"
                onClick={() => setMinutesInput(String(minutes + 5))}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FDF3EC] text-[#D97745] transition active:scale-95"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <div className="flex justify-center gap-2">
              {[15, 30, 45, 60].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMinutesInput(String(m))}
                  className={`rounded-full px-3.5 py-1 text-xs font-medium transition ${
                    Number(minutesInput) === m
                      ? 'bg-[#D97745] text-white'
                      : 'bg-white text-stone-500 shadow-[0_1px_4px_rgba(35,40,32,0.03)]'
                  }`}
                >
                  {m}分
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-3 border-t border-stone-200/70 bg-white px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <MealTimeBar timeValue={timeValue} onChangeTime={setTimeValue} accent="amber" />
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleConfirmPreset()}
            className="w-full rounded-2xl bg-[#D97745] py-3.5 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-50"
          >
            {saving ? '记入中...' : '记入消耗'}
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      {!initial && (
        <div className="flex items-center gap-2 px-4 pb-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (customMode) setCustomMode(false);
              }}
              placeholder={`搜运动（按 ${weightKg}kg 换算）`}
              className="w-full rounded-2xl bg-white py-2.5 pr-3 pl-9 text-sm text-stone-900 placeholder:text-stone-400 shadow-[0_1px_4px_rgba(35,40,32,0.03)] outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setCustomMode((v) => !v);
              setSelectedPreset(null);
            }}
            className={`shrink-0 rounded-2xl px-3.5 py-2.5 text-xs font-semibold transition ${
              customMode
                ? 'bg-[#D97745] text-white'
                : 'bg-white text-stone-700 shadow-[0_1px_4px_rgba(35,40,32,0.03)]'
            }`}
          >
            {customMode ? '看运动卡' : '手写'}
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 py-2">
        {customMode || initial ? (
          <form id="custom-ex-form" onSubmit={handleCustomSubmit} className="space-y-3 pt-1">
            <div className="divide-y divide-[#ECECEC] overflow-hidden rounded-[22px] bg-white shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              <label className="flex items-center justify-between gap-3 px-4 py-3.5">
                <span className="shrink-0 text-sm text-stone-500">运动项目</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="如：户外慢跑 30 分钟"
                  className="w-full text-right text-sm font-medium text-stone-900 placeholder:text-stone-300 outline-none"
                />
              </label>

              <label className="flex items-center justify-between gap-3 px-4 py-3.5">
                <span className="shrink-0 text-sm text-stone-500">消耗 (kcal)</span>
                <input
                  type="number"
                  min="0"
                  required
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  placeholder="260"
                  className="w-28 text-right text-sm font-bold tabular-nums text-stone-900 placeholder:text-stone-300 outline-none"
                />
              </label>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 pb-4">
            {filteredPresets.map((preset) => {
              const est = estimateExerciseBurn(preset, preset.defaultMinutes, weightKg);
              const isSelected = selectedPreset?.id === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setSelectedPreset(preset);
                    setMinutesInput(String(preset.defaultMinutes));
                  }}
                  className={`flex flex-col justify-between rounded-[20px] bg-white p-3.5 text-left shadow-[0_1px_8px_rgba(35,40,32,0.03)] transition active:scale-[0.98] ${
                    isSelected ? 'ring-2 ring-[#D97745]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Flame className="h-4 w-4 text-[#D97745]" />
                    <span className="rounded-full bg-[#EDEDED] px-2 py-0.5 text-[10px] font-medium text-stone-500">
                      {preset.category}
                    </span>
                  </div>
                  <p className="mt-2.5 truncate text-sm font-semibold text-stone-900">
                    {preset.name}
                  </p>
                  <p className="mt-1 text-xs tabular-nums">
                    <span className="font-bold text-[#D97745]">-{est.calories}</span>{' '}
                    <span className="text-stone-400">kcal/{preset.defaultMinutes}分</span>
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {(customMode || initial) && (
        <div className="space-y-3 border-t border-stone-200/70 bg-white px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <MealTimeBar
            timeValue={timeValue}
            onChangeTime={setTimeValue}
            accent="amber"
          />
          <button
            type="submit"
            form="custom-ex-form"
            disabled={saving || !name.trim()}
            className="w-full rounded-2xl bg-[#D97745] py-3.5 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-40"
          >
            {saving ? '保存中...' : '记入消耗'}
          </button>
        </div>
      )}
    </>
  );
}
