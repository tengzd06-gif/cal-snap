import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Calculator, Camera, Loader2, Minus, Plus, RefreshCw, X } from 'lucide-react';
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
  onRetake?: () => void;
  onSave: (entry: FoodEntry) => Promise<void>;
  onOpenSettings: () => void;
}

const COOKING_CHIPS = ['无油/空气炸锅', '水煮/清蒸', '少油', '重油外卖'];

function stepValue(current: string, delta: number): string {
  const num = Number(current);
  const base = Number.isFinite(num) ? num : 0;
  return String(round1(Math.max(0, base + delta)));
}

export function SnapReviewModal({
  images: initialImages,
  aiSettings,
  selectedDate,
  onClose,
  onRetake,
  onSave,
  onOpenSettings,
}: SnapReviewModalProps) {
  const [images, setImages] = useState<ProcessedImage[]>(initialImages.slice(0, 3));
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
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
    setActivePhotoIdx(nextImages.length - 1);
    void runEstimation(nextImages, extraNote);
  };

  const handleRemoveImage = (idx: number) => {
    const next = images.filter((_, i) => i !== idx);
    setImages(next);
    if (activePhotoIdx >= next.length) {
      setActivePhotoIdx(Math.max(0, next.length - 1));
    }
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

  const heroImage = images[activePhotoIdx] ?? images[0];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-3 sm:items-center"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92dvh] w-full max-w-md flex-col rounded-ticket border-2 border-ink bg-ticket text-ink shadow-ticket animate-[modal-slide-up_220ms_cubic-bezier(0.2,0.8,0.2,1)_both]"
      >
        {/* Scrollable Ticket Body */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden rounded-t-[20px]">
          {/* Top Hero Food Photo (~38-40% of modal height) */}
          <div className="relative p-3 pb-2.5">
            <div className="relative h-[30dvh] min-h-[168px] max-h-[240px] w-full overflow-hidden rounded-inner border-[1.5px] border-line bg-track">
              {heroImage && (
                <img
                  src={heroImage.aiDataUrl}
                  alt={`食物照片 ${activePhotoIdx + 1}`}
                  className="h-full w-full object-cover"
                />
              )}

              {/* Close button */}
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭"
                className="absolute top-2.5 right-2.5 flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink bg-ticket text-ink transition duration-150 active:scale-[0.97]"
              >
                <X className="h-4 w-4 stroke-[2.4]" />
              </button>

              {/* Multi-photo thumbnails + add button (bottom-left) */}
              <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5">
                {images.length > 1 &&
                  images.map((img, idx) => (
                    <div key={idx} className="relative">
                      <button
                        type="button"
                        onClick={() => setActivePhotoIdx(idx)}
                        className={`block h-10 w-10 overflow-hidden rounded-inner border-2 bg-ticket transition duration-150 active:scale-[0.97] ${
                          idx === activePhotoIdx ? 'border-stamp' : 'border-ink'
                        }`}
                      >
                        <img
                          src={img.aiDataUrl}
                          alt={`缩略图 ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(idx)}
                        aria-label="移除图片"
                        className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-ticket bg-ink text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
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
                      className="inline-flex h-9 items-center gap-1 rounded-full border-2 border-ink bg-ticket/95 px-2.5 text-xs font-bold text-ink transition duration-150 active:scale-[0.97]"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
                      <span>补拍背面</span>
                    </button>
                  </>
                )}
              </div>

              {/* Tilted 4° stamp red badge (bottom-right) */}
              <div className="pointer-events-none absolute right-2.5 bottom-2.5 rotate-[4deg] rounded-stamp border-2 border-stamp bg-ticket/95 px-2 py-0.5 text-xs font-extrabold tracking-wide text-stamp">
                AI 估算
              </div>
            </div>

            {/* Inline Status Banner */}
            {status === 'analyzing' && (
              <div className="mt-2.5 flex items-center gap-2 rounded-inner border-[1.5px] border-line bg-paper px-3 py-2 text-xs font-bold text-ink">
                <Loader2 className="h-4 w-4 animate-spin text-stamp" />
                <span>
                  正在{images.length > 1 ? `联合识别 ${images.length} 张照片` : '识别食物与估算营养'}...
                </span>
              </div>
            )}

            {status === 'ready' && (
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-ink">
                    识别完成{images.length > 1 ? `（已联合 ${images.length} 图）` : ''}
                  </p>
                  {note && <p className="mt-0.5 text-xs text-muted">{note}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => setShowScale((v) => !v)}
                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-full border-[1.5px] border-line bg-paper px-3 py-1 text-xs font-bold text-ink transition duration-150 active:scale-[0.97]"
                >
                  <Calculator className="h-3.5 w-3.5 text-stamp" />
                  <span>份量折算</span>
                </button>
              </div>
            )}

            {status === 'error' && (
              <div className="mt-2.5 space-y-2 rounded-inner border-[1.5px] border-stamp bg-paper px-3 py-2.5">
                <p className="text-xs font-semibold leading-relaxed text-stamp">{errorMsg}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void runEstimation(images, extraNote)}
                    className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-ticket px-3 py-1 text-xs font-bold text-ink transition duration-150 active:scale-[0.97]"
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
                      className="rounded-full border-[1.5px] border-stamp bg-ticket px-3 py-1 text-xs font-bold text-stamp transition duration-150 active:scale-[0.97]"
                    >
                      去配置 API Key
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Quick label portion converter */}
            {showScale && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-inner border-[1.5px] border-line bg-paper px-3 py-2 text-xs">
                <div className="flex items-center gap-1.5 font-medium text-ink">
                  <span className="text-muted">按</span>
                  <input
                    type="number"
                    step="any"
                    value={basePortion}
                    onChange={(e) => setBasePortion(e.target.value)}
                    className="w-14 rounded-lg border-[1.5px] border-line bg-ticket px-1.5 py-1 text-center font-bold tabular-nums text-ink outline-none"
                  />
                  <span className="text-muted">→ 实吃</span>
                  <input
                    type="number"
                    step="any"
                    value={actualPortion}
                    onChange={(e) => setActualPortion(e.target.value)}
                    className="w-14 rounded-lg border-[1.5px] border-line bg-ticket px-1.5 py-1 text-center font-bold tabular-nums text-ink outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleApplyPortionScale}
                  className="rounded-full border-[1.5px] border-ink bg-ink px-3 py-1 text-xs font-bold text-white transition duration-150 active:scale-[0.97]"
                >
                  等比折算
                </button>
              </div>
            )}
          </div>

          {/* Ticket Perforated Divider */}
          <div className="relative my-1 flex items-center">
            <span
              aria-hidden="true"
              className="h-5 w-2.5 shrink-0 rounded-r-full border-y-2 border-r-2 border-ink bg-paper"
            />
            <div className="mx-2 flex-1 border-t-2 border-dashed border-dash" />
            <span
              aria-hidden="true"
              className="h-5 w-2.5 shrink-0 rounded-l-full border-y-2 border-l-2 border-ink bg-paper"
            />
          </div>

          {/* Lower Ticket Details */}
          <div className="space-y-4 px-4 pt-3 pb-4">
            {/* Editable Food Name (20px/900) */}
            <label className="block">
              <span className="sr-only">食物名称</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={status === 'analyzing' ? '识别中...' : '输入食物名称'}
                className="w-full border-b-2 border-line bg-transparent pb-1.5 text-[20px] font-black tracking-tight text-ink placeholder:text-muted/60 focus:border-ink outline-none"
              />
            </label>

            {/* Hero Calorie Display (40px/900) + ink-bordered circular steppers */}
            <div className="flex flex-col items-center gap-2 rounded-inner border-[1.5px] border-line bg-paper/60 px-3 py-3">
              <div className="flex w-full items-center justify-between gap-2">
                <button
                  type="button"
                  aria-label="减少热量"
                  onClick={() => setCalories((prev) => stepValue(prev, -10))}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-ticket text-ink transition duration-150 active:scale-[0.97]"
                >
                  <Minus className="h-4 w-4 stroke-[2.5]" />
                </button>

                <div className="flex min-w-0 items-baseline justify-center gap-1.5 tabular-nums">
                  <input
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={calories}
                    onChange={(e) => setCalories(e.target.value)}
                    placeholder="0"
                    className="w-28 bg-transparent text-center text-[40px] font-black leading-none tracking-tight text-ink placeholder:text-muted/50 outline-none"
                  />
                  <span className="shrink-0 text-sm font-bold text-muted">{energyUnit}</span>
                </div>

                <button
                  type="button"
                  aria-label="增加热量"
                  onClick={() => setCalories((prev) => stepValue(prev, 10))}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-ticket text-ink transition duration-150 active:scale-[0.97]"
                >
                  <Plus className="h-4 w-4 stroke-[2.5]" />
                </button>
              </div>

              <div className="inline-flex rounded-full border-[1.5px] border-line bg-ticket p-0.5 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => handleSwitchEnergyUnit('kcal')}
                  className={`rounded-full px-3 py-0.5 transition duration-150 ${
                    energyUnit === 'kcal' ? 'bg-ink text-white' : 'text-muted'
                  }`}
                >
                  kcal
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchEnergyUnit('kj')}
                  className={`rounded-full px-3 py-0.5 transition duration-150 ${
                    energyUnit === 'kj' ? 'bg-stamp text-white' : 'text-muted'
                  }`}
                >
                  kJ
                </button>
              </div>
            </div>

            {/* 3-Column Macros (Carbs / Protein / Fat) */}
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-inner border-[1.5px] border-line bg-ticket px-2.5 py-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-yolk" />
                  <span>碳水(g)</span>
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={carbs}
                    onChange={(e) => setCarbs(e.target.value)}
                    className="w-full min-w-0 bg-transparent text-[17px] font-black tabular-nums text-ink outline-none"
                  />
                  <button
                    type="button"
                    aria-label="碳水加1"
                    onClick={() => setCarbs((prev) => stepValue(prev, 1))}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-ink bg-paper text-ink active:scale-[0.97]"
                  >
                    <Plus className="h-3 w-3 stroke-[2.5]" />
                  </button>
                </div>
              </div>

              <div className="rounded-inner border-[1.5px] border-line bg-ticket px-2.5 py-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-protein" />
                  <span>蛋白(g)</span>
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={protein}
                    onChange={(e) => setProtein(e.target.value)}
                    className="w-full min-w-0 bg-transparent text-[17px] font-black tabular-nums text-ink outline-none"
                  />
                  <button
                    type="button"
                    aria-label="蛋白加1"
                    onClick={() => setProtein((prev) => stepValue(prev, 1))}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-ink bg-paper text-ink active:scale-[0.97]"
                  >
                    <Plus className="h-3 w-3 stroke-[2.5]" />
                  </button>
                </div>
              </div>

              <div className="rounded-inner border-[1.5px] border-line bg-ticket px-2.5 py-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-fat" />
                  <span>脂肪(g)</span>
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={fat}
                    onChange={(e) => setFat(e.target.value)}
                    className="w-full min-w-0 bg-transparent text-[17px] font-black tabular-nums text-ink outline-none"
                  />
                  <button
                    type="button"
                    aria-label="脂肪加1"
                    onClick={() => setFat((prev) => stepValue(prev, 1))}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-ink bg-paper text-ink active:scale-[0.97]"
                  >
                    <Plus className="h-3 w-3 stroke-[2.5]" />
                  </button>
                </div>
              </div>
            </div>

            {/* Micronutrients (min 12px muted labels) */}
            <div className="grid grid-cols-4 gap-2">
              <label className="rounded-inner border-[1.5px] border-line bg-ticket px-2.5 py-2">
                <span className="block text-xs font-medium text-stamp">糖(g)</span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={sugar}
                  onChange={(e) => setSugar(e.target.value)}
                  className="mt-0.5 w-full bg-transparent text-[14px] font-bold tabular-nums text-ink outline-none"
                />
              </label>
              <label className="rounded-inner border-[1.5px] border-line bg-ticket px-2.5 py-2">
                <span className="block text-xs font-medium text-muted">钠(mg)</span>
                <input
                  type="number"
                  min="0"
                  value={sodiumMg}
                  onChange={(e) => setSodiumMg(e.target.value)}
                  className="mt-0.5 w-full bg-transparent text-[14px] font-bold tabular-nums text-ink outline-none"
                />
              </label>
              <label className="rounded-inner border-[1.5px] border-line bg-ticket px-2.5 py-2">
                <span className="block text-xs font-medium text-muted">钾(mg)</span>
                <input
                  type="number"
                  min="0"
                  value={potassiumMg}
                  onChange={(e) => setPotassiumMg(e.target.value)}
                  className="mt-0.5 w-full bg-transparent text-[14px] font-bold tabular-nums text-ink outline-none"
                />
              </label>
              <label className="rounded-inner border-[1.5px] border-line bg-ticket px-2.5 py-2">
                <span className="block text-xs font-medium text-muted">纤维(g)</span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={fiber}
                  onChange={(e) => setFiber(e.target.value)}
                  className="mt-0.5 w-full bg-transparent text-[14px] font-bold tabular-nums text-ink outline-none"
                />
              </label>
            </div>

            {/* Cooking Method Chips + Refinement */}
            {status !== 'analyzing' && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {COOKING_CHIPS.map((chip) => {
                    const selected = extraNote.includes(chip);
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => handleToggleChip(chip)}
                        className={`rounded-full px-3 py-1.5 text-xs font-bold transition duration-150 active:scale-[0.97] ${
                          selected
                            ? 'border-[1.5px] border-ink bg-ink text-white'
                            : 'border-[1.5px] border-line bg-ticket text-ink'
                        }`}
                      >
                        {chip}
                      </button>
                    );
                  })}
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
                    className="min-w-0 flex-1 rounded-inner border-[1.5px] border-line bg-paper px-3 py-2 text-xs text-ink placeholder:text-muted outline-none focus:border-ink"
                  />
                  <button
                    type="button"
                    onClick={() => void runEstimation(images, extraNote)}
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-inner border-2 border-ink bg-ink px-3 py-2 text-xs font-bold text-white transition duration-150 active:scale-[0.97]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>重算</span>
                  </button>
                </div>
              </div>
            )}

            <MealTimeBar
              mealType={mealType}
              onChangeMealType={setMealType}
              timeValue={timeValue}
              onChangeTime={setTimeValue}
            />
          </div>
        </div>

        {/* Persistent Footer */}
        <div className="space-y-2.5 rounded-b-[20px] border-t-[1.5px] border-line bg-ticket px-4 pt-2.5 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <p className="text-center text-xs font-medium text-muted">
            AI 估算，仅供参考
          </p>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onRetake ?? onClose}
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-ticket px-5 py-3 text-[15px] font-bold text-ink transition duration-150 active:scale-[0.97]"
            >
              <Camera className="h-4 w-4" strokeWidth={2.2} />
              <span>重拍</span>
            </button>

            <button
              type="submit"
              disabled={saving || status === 'analyzing' || !name.trim()}
              className="min-h-[48px] flex-1 rounded-full border-2 border-ink bg-stamp py-3 text-[16px] font-extrabold text-white shadow-btn transition duration-150 active:scale-[0.97] disabled:opacity-40"
            >
              {saving ? '保存中...' : '记入今日'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
