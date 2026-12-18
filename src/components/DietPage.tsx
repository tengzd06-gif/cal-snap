import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  BookmarkPlus,
  CalendarPlus,
  Camera,
  Check,
  ChevronDown,
  FolderHeart,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  DIET_TEMPLATES,
  calcDietItemMacros,
  presetToDietItem,
  sumDietMealCalories,
  type DietModeId,
} from '../data/dietTemplates';
import { FOOD_PRESETS } from '../data/presets';
import { estimateFoodFromImage } from '../lib/ai';
import { getRecentFoods } from '../lib/db';
import { processFoodImage } from '../lib/image';
import { MEAL_LABELS, buildTimestampForDate, formatTimeHHMM, resolveMealType } from '../lib/mealTime';
import {
  getTodayDateString,
  loadCustomDietPlans,
  saveCustomDietPlans,
} from '../lib/storage';
import type {
  AISettings,
  CustomDietPlan,
  DietPlanFoodItem,
  DietPlanMeal,
  FoodEntry,
  MacroTargets,
  MealType,
  SavedDietPlan,
} from '../types';
import { MealTimeBar } from './MealTimeBar';

interface DietPageProps {
  selectedDate: string;
  targets: MacroTargets;
  aiSettings: AISettings;
  foodLogs: FoodEntry[];
  aiPlan: SavedDietPlan | null;
  generating: boolean;
  elapsedSec: number;
  aiError: string | null;
  onGenerateAIPlan: (structuredPrompt: string) => void;
  onImportEntries: (entries: FoodEntry[], label: string) => Promise<void>;
  onNotify: (msg: string) => void;
  onOpenAISettings: () => void;
}

const GOAL_OPTIONS = ['减脂', '增肌', '增减同步（重组）', '塑形紧致', '日常维持'];
const SCENE_OPTIONS = ['学校/公司食堂', '点外卖', '便利店', '自己做饭', '宿舍无厨房'];
const SCHEDULE_OPTIONS = ['三餐 + 加餐', '一日三餐', '16+8 轻断食（省早饭）', '少食多餐'];
const TRAINING_OPTIONS = ['力量/高强度训练', '轻度有氧/散步', '今日休息不练'];
const AVOID_OPTIONS = [
  '不吃牛羊',
  '不吃海鲜',
  '乳糖不耐受',
  '不吃香菜葱蒜',
  '清淡控钠',
  '偏爱吃辣',
];

function toggleMultiOption(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

interface CustomMacroDraft {
  calories?: string;
  carbs?: string;
  protein?: string;
  fat?: string;
}

function sumMealsTotals(meals: DietPlanMeal[]) {
  let calories = 0;
  let carbs = 0;
  let protein = 0;
  let fat = 0;
  for (const m of meals) {
    for (const item of m.items) {
      const scaled = calcDietItemMacros(item, item.defaultAmount);
      calories += scaled.calories;
      carbs += scaled.carbs;
      protein += scaled.protein;
      fat += scaled.fat;
    }
  }
  return { calories, carbs, protein, fat };
}

function scaleDietMeals(
  meals: DietPlanMeal[],
  baseTotals: { calories: number; carbs: number; protein: number; fat: number },
  draft: CustomMacroDraft | undefined,
): DietPlanMeal[] {
  if (!draft) return meals;
  const parseNum = (v?: string) => {
    if (v === undefined || v.trim() === '') return null;
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  const targetKcal = parseNum(draft.calories);
  const targetCarbs = parseNum(draft.carbs);
  const targetProtein = parseNum(draft.protein);
  const targetFat = parseNum(draft.fat);

  if (targetKcal === null && targetCarbs === null && targetProtein === null && targetFat === null) {
    return meals;
  }

  const clampRatio = (r: number) => Math.max(0.25, Math.min(4, r));
  const kcalRatio =
    targetKcal !== null && baseTotals.calories > 0 ? clampRatio(targetKcal / baseTotals.calories) : 1;
  const cRatio =
    targetCarbs !== null && baseTotals.carbs > 0 ? clampRatio(targetCarbs / baseTotals.carbs) : kcalRatio;
  const pRatio =
    targetProtein !== null && baseTotals.protein > 0
      ? clampRatio(targetProtein / baseTotals.protein)
      : kcalRatio;
  const fRatio =
    targetFat !== null && baseTotals.fat > 0 ? clampRatio(targetFat / baseTotals.fat) : kcalRatio;

  return meals.map((m) => ({
    ...m,
    items: m.items.map((item) => {
      const baseItem = calcDietItemMacros(item, item.defaultAmount);
      const cCal = baseItem.carbs * 4;
      const pCal = baseItem.protein * 4;
      const fCal = baseItem.fat * 9;
      let ratio = kcalRatio;
      if (pCal >= cCal && pCal >= fCal && pCal > 0) ratio = pRatio;
      else if (cCal >= pCal && cCal >= fCal && cCal > 0) ratio = cRatio;
      else if (fCal > 0) ratio = fRatio;

      const scaledAmt =
        item.unitType === 'g'
          ? Math.max(5, Math.round((item.defaultAmount * ratio) / 5) * 5)
          : Math.max(0.5, Math.round(item.defaultAmount * ratio * 2) / 2);
      return { ...item, defaultAmount: scaledAmt };
    }),
  }));
}

export function DietPage({
  selectedDate,
  targets,
  aiSettings,
  foodLogs,
  aiPlan,
  generating,
  elapsedSec,
  aiError,
  onGenerateAIPlan,
  onImportEntries,
  onNotify,
  onOpenAISettings,
}: DietPageProps) {
  const [section, setSection] = useState<'templates' | 'custom' | 'ai'>('templates');
  const [modeId, setModeId] = useState<DietModeId>(() =>
    targets.calories >= 2400 ? 'bulk' : 'if16_8',
  );
  const [variantIdxMap, setVariantIdxMap] = useState<Record<DietModeId, number>>({
    if16_8: 0,
    bulk: 0,
    carb_cycle: 0,
  });

  // Custom user plans
  const [customPlans, setCustomPlans] = useState<CustomDietPlan[]>(() => loadCustomDietPlans());
  const [selectedCustomId, setSelectedCustomId] = useState<string>(
    () => loadCustomDietPlans()[0]?.id ?? '',
  );
  const [editingPlanTitle, setEditingPlanTitle] = useState(false);
  const [planTitleDraft, setPlanTitleDraft] = useState('');

  // AI Diet Plan Wizard state
  const [wizardOpen, setWizardOpen] = useState(() => !aiPlan);
  const [goalChoice, setGoalChoice] = useState('减脂');
  const [sceneChoices, setSceneChoices] = useState<string[]>(['学校/公司食堂']);
  const [scheduleChoice, setScheduleChoice] = useState('三餐 + 加餐');
  const [trainingChoice, setTrainingChoice] = useState('力量/高强度训练');
  const [avoidChoices, setAvoidChoices] = useState<string[]>([]);
  const [extraNote, setExtraNote] = useState('');

  // Editable meal modal state (used for all tabs!)
  const [editingMeal, setEditingMeal] = useState<DietPlanMeal | null>(null);
  const [editingCustomPlanId, setEditingCustomPlanId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftItems, setDraftItems] = useState<DietPlanFoodItem[]>([]);
  const [draftMealType, setDraftMealType] = useState<MealType>('lunch');
  const [draftTime, setDraftTime] = useState('12:00');
  const [addFoodOpen, setAddFoodOpen] = useState(false);
  const [foodQuery, setFoodQuery] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualKcal, setManualKcal] = useState('');
  const [manualCarbs, setManualCarbs] = useState('');
  const [manualProtein, setManualProtein] = useState('');
  const [manualFat, setManualFat] = useState('');
  const [recentFoods, setRecentFoods] = useState<FoodEntry[]>([]);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoErr, setPhotoErr] = useState<string | null>(null);
  const mealPhotoInputRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (!editingMeal) return;
    void getRecentFoods(10).then(setRecentFoods);
  }, [editingMeal]);

  const handleMealPhotoSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!aiSettings.apiKey.trim()) {
      setPhotoErr('请先到「我的 → AI 识图引擎」填写 API Key');
      return;
    }
    setPhotoLoading(true);
    setPhotoErr(null);
    try {
      const processed = await processFoodImage(file);
      const est = await estimateFoodFromImage(processed.aiDataUrl, aiSettings);
      setDraftItems((prev) => [
        ...prev,
        {
          name: est.name,
          unitType: 'serving',
          unitLabel: '份',
          defaultAmount: 1,
          baseAmount: 1,
          calories: est.calories,
          carbs: est.carbs,
          protein: est.protein,
          fat: est.fat,
          fiber: est.fiber,
          sodiumMg: est.sodiumMg,
          potassiumMg: est.potassiumMg,
        },
      ]);
      onNotify(`已识别并加入：${est.name}`);
    } catch (err) {
      setPhotoErr(err instanceof Error ? err.message : '识图失败，请重试');
    } finally {
      setPhotoLoading(false);
    }
  };

  // Target total kcal & macros scaling override (auto-syncs to current targets unless reset)
  const [customDraftMap, setCustomDraftMap] = useState<Record<string, CustomMacroDraft>>({});
  const [unalignedMap, setUnalignedMap] = useState<Record<string, boolean>>({});

  const activeTemplate = useMemo(
    () => DIET_TEMPLATES.find((t) => t.id === modeId) ?? DIET_TEMPLATES[0],
    [modeId],
  );
  const activeVariantIdx = variantIdxMap[modeId] ?? 0;
  const activeVariant =
    activeTemplate.variants[activeVariantIdx] ?? activeTemplate.variants[0];

  const activeCustomPlan = useMemo(
    () => customPlans.find((p) => p.id === selectedCustomId) ?? customPlans[0] ?? null,
    [customPlans, selectedCustomId],
  );

  const planScopeKey =
    section === 'templates'
      ? `tpl-${activeVariant.id}`
      : section === 'custom'
        ? `custom-${activeCustomPlan?.id ?? 'none'}`
        : 'ai-plan';

  const rawMeals =
    section === 'templates'
      ? activeVariant.meals
      : section === 'custom'
        ? (activeCustomPlan?.meals ?? [])
        : (aiPlan?.meals ?? []);

  const baseTotals = useMemo(() => sumMealsTotals(rawMeals), [rawMeals]);
  const isUnaligned = Boolean(unalignedMap[planScopeKey]);

  // Distinct calorie multiplier per template goal so Cut < Low-Carb < Bulk < High-Carb
  const recommendedCaloriesForScope = useMemo(() => {
    const base = targets.calories;
    if (section !== 'templates') return base;
    if (modeId === 'if16_8') return Math.max(1200, Math.round(base * 0.78));
    if (modeId === 'bulk') return Math.round(base >= 2600 ? base : base * 1.05);
    if (activeVariant.id === 'cc-high') return Math.round(base * 1.1);
    if (activeVariant.id === 'cc-low') return Math.max(1200, Math.round(base * 0.85));
    if (activeVariant.id === 'cc-zero') return Math.max(1100, Math.round(base * 0.7));
    return base;
  }, [section, modeId, activeVariant.id, targets.calories]);

  // When auto-aligning, scale ONLY by calories to preserve each mode's unique macro ratio!
  const activeDraft: CustomMacroDraft | undefined =
    customDraftMap[planScopeKey] ??
    (isUnaligned || rawMeals.length === 0
      ? undefined
      : { calories: String(recommendedCaloriesForScope) });

  const activeMeals = useMemo(
    () => scaleDietMeals(rawMeals, baseTotals, activeDraft),
    [rawMeals, baseTotals, activeDraft],
  );
  const activeTotals = useMemo(() => sumMealsTotals(activeMeals), [activeMeals]);

  const filteredPresets = useMemo(() => {
    const q = foodQuery.trim().toLowerCase();
    if (!q) return FOOD_PRESETS.slice(0, 8);
    return FOOD_PRESETS.filter(
      (f) => f.name.toLowerCase().includes(q) || f.category.includes(q),
    ).slice(0, 10);
  }, [foodQuery]);

  const persistCustomPlans = (next: CustomDietPlan[]) => {
    setCustomPlans(next);
    saveCustomDietPlans(next);
  };

  const updateMacroField = (field: keyof CustomMacroDraft, value: string) => {
    setUnalignedMap((prev) => {
      if (!prev[planScopeKey]) return prev;
      const next = { ...prev };
      delete next[planScopeKey];
      return next;
    });
    setCustomDraftMap((prev) => ({
      ...prev,
      [planScopeKey]: {
        ...(prev[planScopeKey] ?? {
          calories: String(recommendedCaloriesForScope),
        }),
        [field]: value,
      },
    }));
  };

  const openMealEditor = (meal: DietPlanMeal, customPlanId: string | null = null) => {
    setEditingMeal(meal);
    setEditingCustomPlanId(customPlanId);
    setDraftTitle(meal.title);
    setDraftItems(meal.items.map((it) => ({ ...it })));
    setDraftMealType(meal.mealType);
    setDraftTime(meal.time);
    setAddFoodOpen(false);
    setFoodQuery('');
  };

  const handleSaveMealBackToCustomPlan = () => {
    if (!editingMeal || !editingCustomPlanId) return;
    const updatedMeal: DietPlanMeal = {
      ...editingMeal,
      title: draftTitle.trim() || MEAL_LABELS[draftMealType],
      mealType: draftMealType,
      time: draftTime,
      items: draftItems.filter((it) => it.defaultAmount > 0),
    };

    const next = customPlans.map((plan) => {
      if (plan.id !== editingCustomPlanId) return plan;
      const exists = plan.meals.some((m) => m.id === updatedMeal.id);
      const nextMeals = exists
        ? plan.meals.map((m) => (m.id === updatedMeal.id ? updatedMeal : m))
        : [...plan.meals, updatedMeal];
      return {
        ...plan,
        meals: nextMeals,
        updatedAt: getTodayDateString(),
      };
    });
    persistCustomPlans(next);
    setEditingMeal(null);
    onNotify('已保存餐次修改到「我的方案」');
  };

  const handleConfirmMealImport = async () => {
    if (!editingMeal) return;
    setImporting(true);
    try {
      const ts = buildTimestampForDate(selectedDate, draftTime);
      const entries: FoodEntry[] = draftItems
        .map((item): FoodEntry | null => {
          const amt = Math.max(0, Number(item.defaultAmount) || 0);
          if (amt <= 0) return null;
          const scaled = calcDietItemMacros(item, amt);
          return {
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
            mealType: draftMealType,
            source: 'manual',
            createdAt: ts,
          };
        })
        .filter((e): e is FoodEntry => e !== null);

      if (entries.length > 0) {
        await onImportEntries(entries, `${MEAL_LABELS[draftMealType]}（${entries.length}项）`);
      }
      setEditingMeal(null);
    } finally {
      setImporting(false);
    }
  };

  const handleImportFullDay = async (meals: DietPlanMeal[], titleLabel: string) => {
    if (meals.length === 0) return;
    setImporting(true);
    try {
      const entries: FoodEntry[] = [];
      for (const meal of meals) {
        const ts = buildTimestampForDate(selectedDate, meal.time);
        for (const item of meal.items) {
          const scaled = calcDietItemMacros(item, item.defaultAmount);
          entries.push({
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
            mealType: meal.mealType,
            source: 'manual',
            createdAt: ts,
          });
        }
      }
      if (entries.length === 0) {
        onNotify('当前方案还没有食材，请先点击餐次添加食材');
        return;
      }
      await onImportEntries(entries, `整日「${titleLabel}」`);
    } finally {
      setImporting(false);
    }
  };

  const handleSaveAsCustomPlan = (title: string, summary: string, meals: DietPlanMeal[]) => {
    const clonedMeals: DietPlanMeal[] = meals.map((m, idx) => ({
      ...m,
      id: `cm-${Date.now()}-${idx}`,
      items: m.items.map((it) => ({ ...it })),
    }));
    const newPlan: CustomDietPlan = {
      id: crypto.randomUUID(),
      title,
      summary,
      meals: clonedMeals,
      updatedAt: getTodayDateString(),
    };
    const next = [newPlan, ...customPlans];
    persistCustomPlans(next);
    setSelectedCustomId(newPlan.id);
    setSection('custom');
    onNotify(`已存为我的方案：${title}`);
  };

  const handleSaveTodayLogsAsPlan = () => {
    if (foodLogs.length === 0) {
      onNotify(`${selectedDate} 还没有饮食记录，先去记一餐或新建空白方案吧`);
      return;
    }
    const grouped: Record<MealType, FoodEntry[]> = {
      breakfast: [],
      lunch: [],
      dinner: [],
      snack: [],
    };
    for (const f of foodLogs) {
      grouped[resolveMealType(f)].push(f);
    }

    const order: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
    const meals: DietPlanMeal[] = order
      .filter((t) => grouped[t].length > 0)
      .map((t, idx) => {
        const list = grouped[t];
        const firstTime = formatTimeHHMM(list[list.length - 1].createdAt);
        return {
          id: `today-m-${idx}-${Date.now()}`,
          mealType: t,
          title: `${MEAL_LABELS[t]}组合`,
          time: firstTime,
          items: list.map((f) => ({
            name: f.name,
            unitType: 'serving',
            unitLabel: '份',
            defaultAmount: 1,
            baseAmount: 1,
            calories: Math.round(f.calories),
            carbs: Math.round(f.carbs),
            protein: Math.round(f.protein),
            fat: Math.round(f.fat),
            fiber: Math.round(f.fiber ?? 0),
            sodiumMg: Math.round(f.sodiumMg ?? 0),
            potassiumMg: Math.round(f.potassiumMg ?? 0),
          })),
        };
      });

    handleSaveAsCustomPlan(
      `我的方案 (${selectedDate.slice(5)})`,
      `由 ${selectedDate} 的实际饮食记录一键保存，可随时改克数或增删食物。`,
      meals,
    );
  };

  const handleCreateBlankCustomPlan = () => {
    const newPlan: CustomDietPlan = {
      id: crypto.randomUUID(),
      title: `自定义方案 ${customPlans.length + 1}`,
      summary: '点击各餐次「+ 改食/导入」自由添加食材、调整克数并保存。',
      meals: [
        { id: `b-${Date.now()}`, mealType: 'breakfast', title: '早餐', time: '08:00', items: [] },
        { id: `l-${Date.now()}`, mealType: 'lunch', title: '午餐', time: '12:15', items: [] },
        { id: `d-${Date.now()}`, mealType: 'dinner', title: '晚餐', time: '19:00', items: [] },
      ],
      updatedAt: getTodayDateString(),
    };
    const next = [newPlan, ...customPlans];
    persistCustomPlans(next);
    setSelectedCustomId(newPlan.id);
    setSection('custom');
  };

  const handleDeleteCustomPlan = (id: string) => {
    const next = customPlans.filter((p) => p.id !== id);
    persistCustomPlans(next);
    setSelectedCustomId(next[0]?.id ?? '');
    onNotify('已删除该自定义方案');
  };

  const handleAddMealToCustomPlan = (planId: string) => {
    const newMeal: DietPlanMeal = {
      id: `extra-${Date.now()}`,
      mealType: 'snack',
      title: '加餐',
      time: '16:00',
      items: [],
    };
    const next = customPlans.map((p) =>
      p.id === planId ? { ...p, meals: [...p.meals, newMeal], updatedAt: getTodayDateString() } : p,
    );
    persistCustomPlans(next);
    openMealEditor(newMeal, planId);
  };

  const handleTriggerGenerate = () => {
    if (!aiSettings.apiKey.trim()) {
      onOpenAISettings();
      return;
    }
    const structuredPrompt = [
      `核心目标：${goalChoice}`,
      `就餐与可购买条件：${sceneChoices.join('、') || '灵活'}`,
      `餐次作息习惯：${scheduleChoice}`,
      `今日训练安排：${trainingChoice}`,
      `忌口与口味：${avoidChoices.join('、') || '无忌口'}`,
      extraNote.trim() ? `其他补充要求：${extraNote.trim()}` : '',
    ]
      .filter(Boolean)
      .join('；');

    onGenerateAIPlan(structuredPrompt);
  };

  const renderCalorieScaleBar = () => (
    <div className="mt-2.5 space-y-2 border-t border-[#ECECEC] pt-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
          <span>参考总热量</span>
          <div className="flex items-center gap-1 rounded-xl bg-[#EDEDED] px-2.5 py-1">
            <input
              type="number"
              min="400"
              max="8000"
              value={activeDraft?.calories ?? String(activeTotals.calories)}
              onChange={(e) => updateMacroField('calories', e.target.value)}
              className="w-14 bg-transparent text-right text-xs font-bold tabular-nums text-stone-900 outline-none"
            />
            <span className="text-[10px] text-stone-400">kcal</span>
          </div>
          {activeDraft && (
            <span className="text-[10px] tabular-nums text-[#234E3E]">
              (实际 {activeTotals.calories})
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {(customDraftMap[planScopeKey] || isUnaligned) && (
            <button
              type="button"
              onClick={() => {
                setUnalignedMap((prev) => {
                  const next = { ...prev };
                  delete next[planScopeKey];
                  return next;
                });
                setCustomDraftMap((prev) => {
                  const next = { ...prev };
                  delete next[planScopeKey];
                  return next;
                });
              }}
              className="rounded-full bg-[#EEF4F1] px-2.5 py-1 text-[10px] font-semibold text-[#234E3E] transition active:scale-95"
            >
              对齐目标
            </button>
          )}
          {!isUnaligned && (
            <button
              type="button"
              onClick={() => {
                setCustomDraftMap((prev) => {
                  const next = { ...prev };
                  delete next[planScopeKey];
                  return next;
                });
                setUnalignedMap((prev) => ({ ...prev, [planScopeKey]: true }));
              }}
              className="rounded-full bg-[#EDEDED] px-2.5 py-1 text-[10px] font-medium text-stone-500"
            >
              看原版
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <label className="flex items-center justify-between rounded-xl bg-[#EDEDED] px-2.5 py-1.5 text-[11px]">
          <span className="font-semibold text-[#5B8291]">碳水</span>
          <span className="flex items-baseline gap-0.5">
            <input
              type="number"
              min="0"
              value={activeDraft?.carbs ?? String(activeTotals.carbs)}
              onChange={(e) => updateMacroField('carbs', e.target.value)}
              className="w-10 bg-transparent text-right text-xs font-bold tabular-nums text-stone-900 outline-none"
            />
            <span className="text-[10px] text-stone-400">g</span>
          </span>
        </label>

        <label className="flex items-center justify-between rounded-xl bg-[#EDEDED] px-2.5 py-1.5 text-[11px]">
          <span className="font-semibold text-[#234E3E]">蛋白</span>
          <span className="flex items-baseline gap-0.5">
            <input
              type="number"
              min="0"
              value={activeDraft?.protein ?? String(activeTotals.protein)}
              onChange={(e) => updateMacroField('protein', e.target.value)}
              className="w-10 bg-transparent text-right text-xs font-bold tabular-nums text-stone-900 outline-none"
            />
            <span className="text-[10px] text-stone-400">g</span>
          </span>
        </label>

        <label className="flex items-center justify-between rounded-xl bg-[#EDEDED] px-2.5 py-1.5 text-[11px]">
          <span className="font-semibold text-[#D97745]">脂肪</span>
          <span className="flex items-baseline gap-0.5">
            <input
              type="number"
              min="0"
              value={activeDraft?.fat ?? String(activeTotals.fat)}
              onChange={(e) => updateMacroField('fat', e.target.value)}
              className="w-10 bg-transparent text-right text-xs font-bold tabular-nums text-stone-900 outline-none"
            />
            <span className="text-[10px] text-stone-400">g</span>
          </span>
        </label>
      </div>
    </div>
  );

  const renderMealList = (meals: DietPlanMeal[], customPlanId: string | null = null) => (
    <div className="space-y-2.5">
      {meals.map((meal) => {
        const mealKcal = sumDietMealCalories(meal.items);
        return (
          <div
            key={meal.id}
            className="flex items-center justify-between gap-3 rounded-[22px] border border-[#E5E5E5] bg-white px-4 py-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.025)]"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="rounded-full bg-[#EEF4F1] px-2 py-0.5 text-[10px] font-semibold text-[#234E3E]">
                  {MEAL_LABELS[meal.mealType]}
                </span>
                <span className="text-[11px] tabular-nums text-stone-400">{meal.time}</span>
              </div>
              <p className="mt-1 truncate text-sm font-semibold text-stone-900">{meal.title}</p>
              <p className="mt-0.5 truncate text-[11px] text-stone-400">
                {meal.items.length > 0
                  ? meal.items
                      .map((it) => `${it.name} ${it.defaultAmount}${it.unitLabel}`)
                      .join(' · ')
                  : '暂无食材，点右侧添加'}
              </p>
            </div>

            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <span className="text-sm font-bold tabular-nums text-stone-900">
                {mealKcal} <span className="text-[10px] font-normal text-stone-400">kcal</span>
              </span>
              <button
                type="button"
                onClick={() => openMealEditor(meal, customPlanId)}
                className="inline-flex items-center gap-1 rounded-full bg-[#EDEDED] px-2.5 py-1 text-[11px] font-semibold text-[#234E3E] transition active:scale-95"
              >
                <Plus className="h-3 w-3" />
                <span>改食/导入</span>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="flex flex-1 flex-col pb-24 text-stone-900">
      {/* Header + 3-way Segmented Switcher */}
      <header className="flex items-center justify-between gap-2 px-5 pt-[max(0.875rem,calc(0.5rem+env(safe-area-inset-top)))] pb-3">
        <div>
          <p className="text-[11px] font-medium tracking-wide text-stone-400">
            目标 {targets.calories} kcal · 蛋 {targets.protein}g
          </p>
          <h1 className="mt-0.5 text-[24px] font-bold tracking-tight text-stone-900 leading-none">
            饮食方案
          </h1>
        </div>

        <div className="inline-flex shrink-0 items-center rounded-full bg-[#E5E5E5] p-1">
          <button
            type="button"
            onClick={() => setSection('templates')}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
              section === 'templates' ? 'bg-[#234E3E] text-white shadow-xs' : 'text-stone-600'
            }`}
          >
            <UtensilsCrossed className="h-3 w-3" />
            <span>模板</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('custom')}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
              section === 'custom' ? 'bg-[#234E3E] text-white shadow-xs' : 'text-stone-600'
            }`}
          >
            <FolderHeart className="h-3 w-3" />
            <span>我的</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('ai')}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
              section === 'ai' ? 'bg-[#234E3E] text-white shadow-xs' : 'text-stone-600'
            }`}
          >
            <Sparkles className="h-3 w-3" />
            <span>AI</span>
          </button>
        </div>
      </header>

      <main className="flex-1 space-y-3.5 px-5 pt-1">
        {section === 'templates' && (
          <>
            <div className="flex gap-2 overflow-x-auto pb-0.5">
              {DIET_TEMPLATES.map((tpl) => {
                const active = tpl.id === modeId;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setModeId(tpl.id)}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-[#234E3E] text-white shadow-xs'
                        : 'bg-white text-stone-600 shadow-[0_1px_6px_rgba(35,40,32,0.03)]'
                    }`}
                  >
                    {tpl.title}
                  </button>
                );
              })}
            </div>

            {activeTemplate.variants.length > 1 && (
              <div className="flex gap-1.5">
                {activeTemplate.variants.map((v, idx) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() =>
                      setVariantIdxMap((prev) => ({ ...prev, [modeId]: idx }))
                    }
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      activeVariantIdx === idx
                        ? 'bg-[#FDF3EC] text-[#D97745]'
                        : 'bg-white/75 text-stone-500'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            )}

            <div className="rounded-[24px] border border-[#E5E5E5] bg-white p-4 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold text-[#D97745]">
                    {activeVariant.macroNote}
                  </span>
                  <h2 className="mt-0.5 text-base font-bold text-stone-900">
                    {activeTemplate.title} · {activeVariant.label}
                  </h2>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      handleSaveAsCustomPlan(
                        `${activeTemplate.title}·${activeVariant.label}`,
                        activeVariant.summary,
                        activeMeals,
                      )
                    }
                    title="复制到我的方案自由修改"
                    className="inline-flex items-center gap-1 rounded-full bg-[#EDEDED] px-2.5 py-1.5 text-[11px] font-semibold text-stone-600 transition active:scale-95"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    <span>另存</span>
                  </button>
                  <button
                    type="button"
                    disabled={importing}
                    onClick={() => void handleImportFullDay(activeMeals, activeVariant.label)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#234E3E] px-3 py-1.5 text-[11px] font-semibold text-white transition active:scale-95 disabled:opacity-50"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                    <span>导入整日</span>
                  </button>
                </div>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-500">
                {activeVariant.summary}
              </p>
              {renderCalorieScaleBar()}
            </div>

            {renderMealList(activeMeals)}
          </>
        )}

        {section === 'custom' && (
          <>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSaveTodayLogsAsPlan}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-white py-2.5 text-xs font-semibold text-[#234E3E] shadow-[0_1px_6px_rgba(35,40,32,0.04)] transition active:scale-[0.99]"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                <span>存今日流水为方案</span>
              </button>
              <button
                type="button"
                onClick={handleCreateBlankCustomPlan}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#234E3E] py-2.5 text-xs font-semibold text-white shadow-[0_2px_10px_rgba(35,78,62,0.14)] transition active:scale-[0.99]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>新建空白方案</span>
              </button>
            </div>

            {customPlans.length === 0 ? (
              <div className="rounded-[24px] border border-[#E5E5E5] bg-white p-6 text-center shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                <p className="text-sm font-semibold text-stone-800">还没有自定义方案</p>
                <p className="mt-1 text-xs text-stone-400">
                  点上方「存今日流水为方案」或「新建空白方案」，也可以在模板库/AI 定制里点「另存」。
                </p>
              </div>
            ) : (
              <>
                <div className="flex gap-2 overflow-x-auto pb-0.5">
                  {customPlans.map((p) => {
                    const active = p.id === activeCustomPlan?.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSelectedCustomId(p.id);
                          setEditingPlanTitle(false);
                        }}
                        className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'bg-[#234E3E] text-white shadow-xs'
                            : 'bg-white text-stone-600 shadow-[0_1px_6px_rgba(35,40,32,0.03)]'
                        }`}
                      >
                        {p.title}
                      </button>
                    );
                  })}
                </div>

                {activeCustomPlan && (
                  <>
                    <div className="rounded-[24px] border border-[#E5E5E5] bg-white p-4 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <span className="text-[11px] font-medium text-stone-400">
                            更新于 {activeCustomPlan.updatedAt}
                          </span>
                          {editingPlanTitle ? (
                            <div className="mt-1 flex items-center gap-1.5">
                              <input
                                type="text"
                                value={planTitleDraft}
                                onChange={(e) => setPlanTitleDraft(e.target.value)}
                                className="w-full rounded-xl bg-[#EDEDED] px-2.5 py-1 text-sm font-bold text-stone-900 outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const trimmed = planTitleDraft.trim();
                                  if (trimmed) {
                                    persistCustomPlans(
                                      customPlans.map((p) =>
                                        p.id === activeCustomPlan.id
                                          ? { ...p, title: trimmed }
                                          : p,
                                      ),
                                    );
                                  }
                                  setEditingPlanTitle(false);
                                }}
                                className="shrink-0 rounded-xl bg-[#234E3E] px-2.5 py-1 text-[11px] font-semibold text-white"
                              >
                                确定
                              </button>
                            </div>
                          ) : (
                            <h2
                              onClick={() => {
                                setPlanTitleDraft(activeCustomPlan.title);
                                setEditingPlanTitle(true);
                              }}
                              className="mt-0.5 cursor-pointer truncate text-base font-bold text-stone-900"
                              title="点击重命名"
                            >
                              {activeCustomPlan.title}{' '}
                              <span className="text-[11px] font-normal text-stone-400">改名</span>
                            </h2>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomPlan(activeCustomPlan.id)}
                            aria-label="删除方案"
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FDF3EC] text-[#C85A32]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={importing}
                            onClick={() =>
                              void handleImportFullDay(activeMeals, activeCustomPlan.title)
                            }
                            className="inline-flex items-center gap-1 rounded-full bg-[#234E3E] px-3 py-1.5 text-[11px] font-semibold text-white transition active:scale-95 disabled:opacity-50"
                          >
                            <CalendarPlus className="h-3.5 w-3.5" />
                            <span>导入整日</span>
                          </button>
                        </div>
                      </div>

                      <p className="mt-1.5 text-xs leading-relaxed text-stone-500">
                        {activeCustomPlan.summary}
                      </p>
                      {renderCalorieScaleBar()}
                    </div>

                    {renderMealList(activeMeals, activeCustomPlan.id)}

                    <button
                      type="button"
                      onClick={() => handleAddMealToCustomPlan(activeCustomPlan.id)}
                      className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-stone-300 bg-white/60 py-2.5 text-xs font-semibold text-stone-600 transition active:scale-[0.99]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>给该方案加一餐</span>
                    </button>
                  </>
                )}
              </>
            )}
          </>
        )}

        {section === 'ai' && (
          <>
            <div className="space-y-3 rounded-[24px] border border-[#E5E5E5] bg-white p-4 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
              <button
                type="button"
                onClick={() => setWizardOpen((v) => !v)}
                className="flex w-full items-center justify-between text-left"
              >
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-[#234E3E]" />
                  <span className="text-sm font-bold text-stone-900">AI 定制提问向导</span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-400">
                  <span>{wizardOpen ? '收起' : '调整条件重生成'}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      wizardOpen ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </button>

              {wizardOpen && (
                <div className="space-y-3.5 pt-1">
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-stone-600">1. 当前核心目标</p>
                    <div className="flex flex-wrap gap-1.5">
                      {GOAL_OPTIONS.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setGoalChoice(opt)}
                          className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                            goalChoice === opt
                              ? 'bg-[#234E3E] text-white'
                              : 'bg-[#EDEDED] text-stone-600'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-stone-600">
                      2. 就餐与能买到的条件（可多选）
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {SCENE_OPTIONS.map((opt) => {
                        const active = sceneChoices.includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setSceneChoices((prev) => toggleMultiOption(prev, opt))
                            }
                            className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                              active
                                ? 'bg-[#234E3E] text-white'
                                : 'bg-[#EDEDED] text-stone-600'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-stone-600">3. 餐次与作息习惯</p>
                    <div className="flex flex-wrap gap-1.5">
                      {SCHEDULE_OPTIONS.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setScheduleChoice(opt)}
                          className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                            scheduleChoice === opt
                              ? 'bg-[#234E3E] text-white'
                              : 'bg-[#EDEDED] text-stone-600'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-stone-600">4. 今日训练安排</p>
                    <div className="flex flex-wrap gap-1.5">
                      {TRAINING_OPTIONS.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setTrainingChoice(opt)}
                          className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                            trainingChoice === opt
                              ? 'bg-[#D97745] text-white'
                              : 'bg-[#EDEDED] text-stone-600'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-stone-600">
                      5. 忌口与口味限制（可多选）
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {AVOID_OPTIONS.map((opt) => {
                        const active = avoidChoices.includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setAvoidChoices((prev) => toggleMultiOption(prev, opt))
                            }
                            className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                              active
                                ? 'bg-[#5B8291] text-white'
                                : 'bg-[#EDEDED] text-stone-600'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <input
                    type="text"
                    value={extraNote}
                    onChange={(e) => setExtraNote(e.target.value)}
                    placeholder="其他补充（可选），如：预算25元内、不爱吃水煮鸡胸"
                    className="w-full rounded-2xl bg-[#EDEDED] px-3.5 py-2.5 text-xs text-stone-800 placeholder:text-stone-400 outline-none"
                  />

                  {aiError && <p className="text-xs text-[#C85A32]">{aiError}</p>}

                  {generating && elapsedSec >= 5 && (
                    <div className="rounded-2xl bg-[#EEF4F1] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#234E3E]">
                      AI 正在后台搭配中（已等待 {elapsedSec}s），你可以直接切回「今日」或「周报」先用其他功能，生成完成后会自动保存并提醒你。
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={generating}
                    onClick={handleTriggerGenerate}
                    className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-[#234E3E] py-3 text-xs font-semibold text-white transition active:scale-[0.99] disabled:opacity-60"
                  >
                    {generating ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>
                          {elapsedSec > 0
                            ? `后台定制中（${elapsedSec}s）...`
                            : 'AI 正在结合条件定制...'}
                        </span>
                      </>
                    ) : !aiSettings.apiKey.trim() ? (
                      <span>请先配置 API Key 后使用</span>
                    ) : (
                      <span>{aiPlan ? '按新条件重新生成' : '生成专属一日餐单'}</span>
                    )}
                  </button>
                </div>
              )}
            </div>

            {aiPlan && (
              <>
                <div className="rounded-[24px] border border-[#E5E5E5] bg-white p-4 shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] font-semibold text-[#5B8291]">
                        {aiPlan.macroNote} · {aiPlan.generatedAt}
                      </span>
                      <p className="mt-1 text-xs leading-relaxed text-stone-600">
                        {aiPlan.summary}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          handleSaveAsCustomPlan(
                            `AI 定制 (${aiPlan.generatedAt.slice(5)})`,
                            aiPlan.summary,
                            activeMeals,
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-[#EDEDED] px-2.5 py-1.5 text-[11px] font-semibold text-stone-600"
                      >
                        <BookmarkPlus className="h-3.5 w-3.5" />
                        <span>另存</span>
                      </button>
                      <button
                        type="button"
                        disabled={importing}
                        onClick={() => void handleImportFullDay(activeMeals, 'AI 定制餐单')}
                        className="inline-flex items-center gap-1 rounded-full bg-[#234E3E] px-3 py-1.5 text-[11px] font-semibold text-white transition active:scale-95 disabled:opacity-50"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        <span>导入整日</span>
                      </button>
                    </div>
                  </div>
                  {renderCalorieScaleBar()}
                </div>

                {renderMealList(activeMeals)}
              </>
            )}
          </>
        )}
      </main>

      {/* Editable Meal Sheet (add/remove foods, adjust grams, save to custom plan or log today) */}
      {editingMeal && (
        <div
          onClick={() => setEditingMeal(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/25 backdrop-blur-xs sm:items-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] bg-[#EDEDED] text-stone-900 shadow-2xl sm:rounded-[28px]"
          >
            <div className="flex items-center justify-between px-5 pt-4 pb-2">
              <div className="min-w-0 flex-1 pr-3">
                <p className="text-[11px] text-stone-400">可删减/新增食材并修改份量</p>
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  className="mt-0.5 w-full bg-transparent text-base font-bold text-stone-900 outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setEditingMeal(null)}
                aria-label="关闭"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-stone-500 shadow-xs"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto px-4 py-2">
              {draftItems.map((item, idx) => {
                const scaled = calcDietItemMacros(item, item.defaultAmount);
                return (
                  <div
                    key={`${item.name}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-white px-3.5 py-2.5 shadow-[0_1px_8px_rgba(35,40,32,0.03)]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-stone-900">{item.name}</p>
                      <p className="mt-0.5 text-[11px] tabular-nums text-stone-400">
                        {scaled.calories} kcal · 碳{scaled.carbs} 蛋{scaled.protein} 脂{scaled.fat}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <div className="flex items-center gap-1 rounded-xl bg-[#EDEDED] px-2 py-1">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={item.defaultAmount}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setDraftItems((prev) =>
                              prev.map((it, i) =>
                                i === idx
                                  ? { ...it, defaultAmount: Number.isNaN(val) ? 0 : val }
                                  : it,
                              ),
                            );
                          }}
                          className="w-12 bg-transparent text-right text-sm font-bold tabular-nums text-stone-900 outline-none"
                        />
                        <span className="text-[11px] text-stone-500">{item.unitLabel}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="移除食材"
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FDF3EC] text-[#C85A32]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* Add food toggle & quick picker */}
              <div className="rounded-2xl bg-white p-3 shadow-[0_1px_8px_rgba(35,40,32,0.03)]">
                <button
                  type="button"
                  onClick={() => setAddFoodOpen((v) => !v)}
                  className="flex w-full items-center justify-between text-xs font-semibold text-[#234E3E]"
                >
                  <span className="inline-flex items-center gap-1">
                    <Plus className="h-3.5 w-3.5" />
                    <span>向本餐添加其他食材</span>
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      addFoodOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {addFoodOpen && (
                  <div className="mt-2.5 space-y-3 border-t border-[#ECECEC] pt-2.5">
                    {/* Photo AI quick add */}
                    <div className="space-y-1.5">
                      <input
                        ref={mealPhotoInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleMealPhotoSelected(e)}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={photoLoading}
                        onClick={() => mealPhotoInputRef.current?.click()}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#EEF4F1] py-2 text-xs font-semibold text-[#234E3E] transition active:scale-[0.99] disabled:opacity-60"
                      >
                        {photoLoading ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>AI 识图中...</span>
                          </>
                        ) : (
                          <>
                            <Camera className="h-3.5 w-3.5" />
                            <span>拍照 / 选图识餐加入本餐</span>
                          </>
                        )}
                      </button>
                      {photoErr && <p className="text-[11px] text-[#C85A32]">{photoErr}</p>}
                    </div>

                    {/* Recent foods from '记一笔' */}
                    {recentFoods.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[10px] font-medium text-stone-400">最近常吃</p>
                        <div className="flex flex-wrap gap-1.5">
                          {recentFoods.map((rf) => (
                            <button
                              key={rf.id}
                              type="button"
                              onClick={() => {
                                setDraftItems((prev) => [
                                  ...prev,
                                  {
                                    name: rf.name,
                                    unitType: 'serving',
                                    unitLabel: '份',
                                    defaultAmount: 1,
                                    baseAmount: 1,
                                    calories: Math.round(rf.calories),
                                    carbs: Math.round(rf.carbs),
                                    protein: Math.round(rf.protein),
                                    fat: Math.round(rf.fat),
                                    fiber: Math.round(rf.fiber ?? 0),
                                    sodiumMg: Math.round(rf.sodiumMg ?? 0),
                                    potassiumMg: Math.round(rf.potassiumMg ?? 0),
                                  },
                                ]);
                              }}
                              className="rounded-full bg-[#FDF3EC] px-2.5 py-1 text-[11px] font-medium text-[#D97745] transition active:scale-95"
                            >
                              + {rf.name} ({Math.round(rf.calories)})
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="relative">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                      <input
                        type="text"
                        value={foodQuery}
                        onChange={(e) => setFoodQuery(e.target.value)}
                        placeholder="搜索食卡库添加（如：鸡蛋、米饭、牛肉）"
                        className="w-full rounded-xl bg-[#EDEDED] py-2 pr-3 pl-8 text-xs text-stone-900 placeholder:text-stone-400 outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {filteredPresets.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setDraftItems((prev) => [...prev, presetToDietItem(preset)]);
                          }}
                          className="rounded-full bg-[#EEF4F1] px-2.5 py-1 text-[11px] font-medium text-[#234E3E] transition active:scale-95"
                        >
                          + {preset.name}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-2 border-t border-[#ECECEC] pt-2.5">
                      <p className="text-[10px] font-medium text-stone-400">或手写自添一项</p>
                      <div className="grid grid-cols-5 gap-1.5">
                        <input
                          type="text"
                          value={manualName}
                          onChange={(e) => setManualName(e.target.value)}
                          placeholder="食物名称（如：鸡腿饭）"
                          className="col-span-3 rounded-xl bg-[#EDEDED] px-2.5 py-2 text-[11px] outline-none"
                        />
                        <input
                          type="number"
                          min="0"
                          value={manualKcal}
                          onChange={(e) => setManualKcal(e.target.value)}
                          placeholder="热量 kcal"
                          className="col-span-2 rounded-xl bg-[#EDEDED] px-2.5 py-2 text-[11px] outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        <input
                          type="number"
                          min="0"
                          value={manualCarbs}
                          onChange={(e) => setManualCarbs(e.target.value)}
                          placeholder="碳水 g"
                          className="rounded-xl bg-[#EDEDED] px-2 py-2 text-[11px] outline-none"
                        />
                        <input
                          type="number"
                          min="0"
                          value={manualProtein}
                          onChange={(e) => setManualProtein(e.target.value)}
                          placeholder="蛋白 g"
                          className="rounded-xl bg-[#EDEDED] px-2 py-2 text-[11px] outline-none"
                        />
                        <input
                          type="number"
                          min="0"
                          value={manualFat}
                          onChange={(e) => setManualFat(e.target.value)}
                          placeholder="脂肪 g"
                          className="rounded-xl bg-[#EDEDED] px-2 py-2 text-[11px] outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!manualName.trim()) return;
                            setDraftItems((prev) => [
                              ...prev,
                              {
                                name: manualName.trim(),
                                unitType: 'serving',
                                unitLabel: '份',
                                defaultAmount: 1,
                                baseAmount: 1,
                                calories: Math.max(0, Math.round(Number(manualKcal) || 0)),
                                carbs: Math.max(0, Math.round(Number(manualCarbs) || 0)),
                                protein: Math.max(0, Math.round(Number(manualProtein) || 0)),
                                fat: Math.max(0, Math.round(Number(manualFat) || 0)),
                                fiber: 0,
                                sodiumMg: 0,
                                potassiumMg: 0,
                              },
                            ]);
                            setManualName('');
                            setManualKcal('');
                            setManualCarbs('');
                            setManualProtein('');
                            setManualFat('');
                          }}
                          className="rounded-xl bg-[#234E3E] text-[11px] font-semibold text-white transition active:scale-95"
                        >
                          加入
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-3 border-t border-stone-200/70 bg-white px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <MealTimeBar
                mealType={draftMealType}
                onChangeMealType={setDraftMealType}
                timeValue={draftTime}
                onChangeTime={setDraftTime}
              />

              <div className="flex gap-2">
                {editingCustomPlanId && (
                  <button
                    type="button"
                    onClick={handleSaveMealBackToCustomPlan}
                    className="flex-1 rounded-2xl bg-[#EEF4F1] py-3.5 text-xs font-semibold text-[#234E3E] transition active:scale-[0.99]"
                  >
                    保存修改到方案
                  </button>
                )}
                <button
                  type="button"
                  disabled={importing || draftItems.length === 0}
                  onClick={() => void handleConfirmMealImport()}
                  className="flex flex-[1.4] items-center justify-center gap-1.5 rounded-2xl bg-[#234E3E] py-3.5 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                  <span>{importing ? '记入中...' : '确认记入今日'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
