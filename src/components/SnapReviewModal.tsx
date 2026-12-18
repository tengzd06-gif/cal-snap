import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Calculator, Loader2, Plus, RefreshCw, Sparkles, X } from 'lucide-react';
import { estimateFoodFromImage } from '../lib/ai';
import { processFoodImage, type ProcessedImage } from '../lib/image';
import {
  buildTimestampForDate,
  formatTimeHHMM,
  inferMealTypeFromTimestamp,
} from '../lib/mealTime';
import { kjToKcal, round1 } from '../lib/nutrition';
import type { AISettings, FoodEntry, MealType } from '../types';
import { MealTimeBar } from './MealTimeBar';

interface SnapReviewModalProps {
  images: ProcessedImage[];
  aiSettings: AISettings;
  selectedDate: string;
  onClose: () => void;
  onSave: (entry: FoodEntry) => Promise<void>;
  onOpenSettings: () => void;
}

const COOKING_CHIPS = ['无油/空气炸锅', '水煮/清蒸', '少油', '重油外卖'];

export function SnapReviewModal({
  images: initialImages,
  aiSettings,
  selectedDate,
  onClose,
  onSave,
  onOpenSettings,
}: SnapReviewModalProps) {
  const [images, setImages] = useState<ProcessedImage[]>(initialImages.slice(0, 3));
  const [status, setStatus] = useState<'analyzing' | 'ready' | 'error'>('analyzing');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [note, setNote] = useState<string | undefined>(undefined);
  const [extraNote, setExtraNote] = useState('');

  const [name, setName] = useState('');
  const [energyUnit, setEnergyUnit] = useState<'kcal' | 'kj'>('kcal');
  const [calories, setCalories] = useState('');
  const [carbs, setCarbs] = useState('0');
  const [protein, setProtein] = useState('0');
  const [fat, setFat] = useState('0');
  const [sugar, setSugar] = useState('0');
  const [fiber, setFiber] = useState('0');
  const [sodiumMg, setSodiumMg] = useState('0');
  const [potassiumMg, setPotassiumMg] = useState('0');

  // Portion ratio helper (e.g., label per 30g -> actual eaten 68g)
  const [showScale, setShowScale] = useState(false);
  const [basePortion, setBasePortion] = useState('100');
  const [actualPortion, setActualPortion] = useState('100');

  const [mealType, setMealType] = useState<MealType>(() =>
    inferMealTypeFromTimestamp(Date.now()),
  );
  const [timeValue, setTimeValue] = useState(() => formatTimeHHMM(Date.now()));
  const [saving, setSaving] = useState(false);

  const addImgInputRef = useRef<HTMLInputElement>(null);
  const hasInitialRunRef = useRef(false);

  const runEstimation = useCallback(
    async (targetImages: ProcessedImage[], customNote?: string) => {
      setStatus('analyzing');
      setErrorMsg(null);
      try {
        const result = await estimateFoodFromImage(
          targetImages.map((img) => img.aiDataUrl),
          aiSettings,
          customNote,
        );
        setName(result.name);
        setEnergyUnit('kcal');
        setCalories(String(result.calories));
        setCarbs(String(result.carbs));
        setProtein(String(result.protein));
        setFat(String(result.fat));
        setSugar(String(result.sugar));
        setFiber(String(result.fiber));
        setSodiumMg(String(result.sodiumMg));
        setPotassiumMg(String(result.potassiumMg));
        setNote(result.note);
        setStatus('ready');
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'AI 识别失败，可手动填写或重试');
        setStatus('error');
      }
    },
    [aiSettings],
  );

  useEffect(() => {
    if (hasInitialRunRef.current) return;
    hasInitialRunRef.current = true;
    void runEstimation(images);
  }, [images, runEstimation]);

  const handleAddMoreImages = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const remaining = Math.max(0, 3 - images.length);
    const picked = files.slice(0, remaining);
    const processed = await Promise.all(picked.map((f) => processFoodImage(f)));
    const nextImages = [...images, ...processed].slice(0, 3);
    setImages(nextImages);
    void runEstimation(nextImages, extraNote);
  };

  const handleToggleChip = (chip: string) => {
    setExtraNote((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return chip;
      if (trimmed.includes(chip)) return trimmed;
      return `${trimmed} ${chip}`;
    });
  };

  const handleSwitchEnergyUnit = (nextUnit: 'kcal' | 'kj') => {
    if (nextUnit === energyUnit) return;
    const raw = Number(calories);
    if (calories.trim() !== '' && Number.isFinite(raw)) {
      if (nextUnit === 'kj') {
        setCalories(String(round1(raw * 4.184)));
      } else {
        setCalories(String(kjToKcal(raw)));
      }
    }
    setEnergyUnit(nextUnit);
  };

  const handleApplyPortionScale = () => {
    const base = Number(basePortion);
    const actual = Number(actualPortion);
    if (!Number.isFinite(base) || base <= 0 || !Number.isFinite(actual) || actual <= 0) return;
    const ratio = actual / base;
    const scaleStr = (s: string, intOnly = false) => {
      const val = (Number(s) || 0) * ratio;
      return intOnly ? String(Math.round(val)) : String(round1(val));
    };
    setCalories(scaleStr(calories));
    setCarbs(scaleStr(carbs));
    setProtein(scaleStr(protein));
    setFat(scaleStr(fat));
    setSugar(scaleStr(sugar));
    setFiber(scaleStr(fiber));
    setSodiumMg(scaleStr(sodiumMg, true));
    setPotassiumMg(scaleStr(potassiumMg, true));
    setShowScale(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const rawEnergy = Number(calories) || 0;
      const finalCalories = energyUnit === 'kj' ? kjToKcal(rawEnergy) : round1(rawEnergy);
      await onSave({
        id: crypto.randomUUID(),
        date: selectedDate,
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
        thumbnail: images[0]?.thumbnailDataUrl,
        source: 'ai',
        createdAt: buildTimestampForDate(selectedDate, timeValue),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/25 backdrop-blur-xs sm:items-center"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-[28px] bg-[#F7F5F0] text-stone-900 shadow-2xl sm:rounded-[28px]"
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#234E3E]" />
            <h2 className="text-lg font-bold tracking-tight text-stone-900">AI 识图确认</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-stone-500 shadow-xs transition active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-5 pb-4">
          {/* Multi-image preview + add photo */}
          <div className="space-y-2.5 rounded-[22px] bg-white p-3 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              {images.map((img, idx) => (
                <div key={idx} className="relative shrink-0">
                  <img
                    src={img.aiDataUrl}
                    alt={`食物照片 ${idx + 1}`}
                    className="h-16 w-16 rounded-xl object-cover"
                  />
                  {images.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="移除图片"
                      className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-stone-900/75 text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}

              {images.length < 3 && status !== 'analyzing' && (
                <>
                  <input
                    ref={addImgInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => void handleAddMoreImages(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => addImgInputRef.current?.click()}
                    className="flex h-16 w-16 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-dashed border-stone-300 bg-[#F7F5F0] text-stone-500 transition active:scale-95"
                  >
                    <Plus className="h-4 w-4" />
                    <span className="text-[9px] font-medium">补拍背面</span>
                  </button>
                </>
              )}
            </div>

            {status === 'analyzing' && (
              <div className="flex items-center gap-2 text-xs font-medium text-[#234E3E]">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>
                  正在{images.length > 1 ? `联合识别 ${images.length} 张照片` : '识别食物与估算营养'}...
                </span>
              </div>
            )}

            {status === 'ready' && (
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#234E3E]">
                    识别完成{images.length > 1 ? `（已联合 ${images.length} 图）` : ''}
                  </p>
                  {note && <p className="mt-0.5 text-[11px] text-stone-500">{note}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => setShowScale((v) => !v)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#EEF4F1] px-2.5 py-1 text-[11px] font-semibold text-[#234E3E] active:scale-95"
                >
                  <Calculator className="h-3 w-3" />
                  <span>份量折算</span>
                </button>
              </div>
            )}

            {status === 'error' && (
              <div className="space-y-1.5">
                <p className="text-xs leading-relaxed text-[#C85A32]">{errorMsg}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void runEstimation(images, extraNote)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#F7F5F0] px-2.5 py-1 text-[11px] font-medium text-stone-700 active:scale-95"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>重试</span>
                  </button>
                  {!aiSettings.apiKey.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSettings();
                      }}
                      className="rounded-lg bg-[#234E3E]/10 px-2.5 py-1 text-[11px] font-semibold text-[#234E3E] active:scale-95"
                    >
                      去配置 API Key
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Quick label portion converter (e.g. 30g -> 68g) */}
            {showScale && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1EFE9] pt-2.5 text-[11px]">
                <div className="flex items-center gap-1 text-stone-600">
                  <span>按</span>
                  <input
                    type="number"
                    step="any"
                    value={basePortion}
                    onChange={(e) => setBasePortion(e.target.value)}
                    className="w-12 rounded-lg bg-[#F7F5F0] px-1.5 py-1 text-center font-bold text-stone-900 outline-none"
                  />
                  <span>→ 实吃</span>
                  <input
                    type="number"
                    step="any"
                    value={actualPortion}
                    onChange={(e) => setActualPortion(e.target.value)}
                    className="w-12 rounded-lg bg-[#F7F5F0] px-1.5 py-1 text-center font-bold text-stone-900 outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleApplyPortionScale}
                  className="rounded-lg bg-[#234E3E] px-2.5 py-1 font-semibold text-white active:scale-95"
                >
                  等比折算
                </button>
              </div>
            )}
          </div>

          {/* Refinement */}
          {status !== 'analyzing' && (
            <div className="space-y-2 rounded-[22px] bg-white p-3.5 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              <div className="flex flex-wrap gap-1.5">
                {COOKING_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleToggleChip(chip)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition active:scale-95 ${
                      extraNote.includes(chip)
                        ? 'bg-[#234E3E] text-white'
                        : 'bg-[#F7F5F0] text-stone-600'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={extraNote}
                  onChange={(e) => setExtraNote(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void runEstimation(images, extraNote);
                    }
                  }}
                  placeholder="补充重量或做法（如：整包68g、无油）"
                  className="min-w-0 flex-1 rounded-xl bg-[#F7F5F0] px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 outline-none"
                />
                <button
                  type="button"
                  onClick={() => void runEstimation(images, extraNote)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#234E3E] px-3 py-2 text-xs font-semibold text-white transition active:scale-95"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>重算</span>
                </button>
              </div>
            </div>
          )}

          <div className="divide-y divide-[#F1EFE9] overflow-hidden rounded-[22px] bg-white shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
            <label className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="shrink-0 text-sm text-stone-500">食物名称</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={status === 'analyzing' ? '识别中...' : '输入食物名称'}
                className="w-full text-right text-sm font-medium text-stone-900 placeholder:text-stone-300 outline-none"
              />
            </label>

            <div className="flex items-center justify-between gap-2 px-4 py-3">
              <div className="flex items-center gap-1.5">
                <span className="text-sm text-stone-500">热量</span>
                <div className="inline-flex rounded-full bg-[#F7F5F0] p-0.5 text-[10px] font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSwitchEnergyUnit('kcal')}
                    className={`rounded-full px-2 py-0.5 transition ${
                      energyUnit === 'kcal' ? 'bg-[#234E3E] text-white' : 'text-stone-500'
                    }`}
                  >
                    kcal
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchEnergyUnit('kj')}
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
                step="0.1"
                min="0"
                required
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                placeholder="0"
                className="w-28 text-right text-sm font-bold tabular-nums text-stone-900 placeholder:text-stone-300 outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="rounded-[20px] bg-white px-3.5 py-2.5 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              <span className="block text-[11px] font-semibold text-[#5B8291]">
                碳水 (g)
              </span>
              <input
                type="number"
                step="0.1"
                min="0"
                value={carbs}
                onChange={(e) => setCarbs(e.target.value)}
                className="mt-1 w-full text-base font-bold tabular-nums text-stone-900 outline-none"
              />
            </label>
            <label className="rounded-[20px] bg-white px-3.5 py-2.5 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              <span className="block text-[11px] font-semibold text-[#234E3E]">
                蛋白 (g)
              </span>
              <input
                type="number"
                step="0.1"
                min="0"
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
                className="mt-1 w-full text-base font-bold tabular-nums text-stone-900 outline-none"
              />
            </label>
            <label className="rounded-[20px] bg-white px-3.5 py-2.5 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              <span className="block text-[11px] font-semibold text-[#D97745]">
                脂肪 (g)
              </span>
              <input
                type="number"
                step="0.1"
                min="0"
                value={fat}
                onChange={(e) => setFat(e.target.value)}
                className="mt-1 w-full text-base font-bold tabular-nums text-stone-900 outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-4 gap-2">
            <label className="rounded-[18px] bg-white px-3 py-2 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              <span className="block text-[10px] font-medium text-[#C85A32]">糖 (g)</span>
              <input
                type="number"
                step="0.1"
                min="0"
                value={sugar}
                onChange={(e) => setSugar(e.target.value)}
                className="mt-0.5 w-full text-sm font-bold tabular-nums text-stone-800 outline-none"
              />
            </label>
            <label className="rounded-[18px] bg-white px-3 py-2 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              <span className="block text-[10px] font-medium text-stone-400">钠 (mg)</span>
              <input
                type="number"
                min="0"
                value={sodiumMg}
                onChange={(e) => setSodiumMg(e.target.value)}
                className="mt-0.5 w-full text-sm font-bold tabular-nums text-stone-800 outline-none"
              />
            </label>
            <label className="rounded-[18px] bg-white px-3 py-2 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              <span className="block text-[10px] font-medium text-stone-400">钾 (mg)</span>
              <input
                type="number"
                min="0"
                value={potassiumMg}
                onChange={(e) => setPotassiumMg(e.target.value)}
                className="mt-0.5 w-full text-sm font-bold tabular-nums text-stone-800 outline-none"
              />
            </label>
            <label className="rounded-[18px] bg-white px-3 py-2 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              <span className="block text-[10px] font-medium text-stone-400">纤维 (g)</span>
              <input
                type="number"
                step="0.1"
                min="0"
                value={fiber}
                onChange={(e) => setFiber(e.target.value)}
                className="mt-0.5 w-full text-sm font-bold tabular-nums text-stone-800 outline-none"
              />
            </label>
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
            type="submit"
            disabled={saving || status === 'analyzing' || !name.trim()}
            className="w-full rounded-2xl bg-[#234E3E] py-3.5 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-40"
          >
            {saving ? '保存中...' : '确认记入今日'}
          </button>
        </div>
      </form>
    </div>
  );
}
