import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  BookmarkPlus,
  CalendarPlus,
  Camera,
  Check,
  ChevronDown,
  Loader2,
  Plus,
  Search,
  Trash2,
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

const MEAL_TILE_META: Record<MealType, { char: string; style: string }> = {
  breakfast: { char: '早', style: 'bg-ink text-white' },
  lunch: { char: '午', style: 'bg-stamp text-white' },
  dinner: { char: '晚', style: 'bg-ink text-white' },
  snack: { char: '加', style: 'bg-line text-ink' },
};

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

function TicketPerforation() {
  return (
    <div className="relative flex items-center py-0.5">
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
  );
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
      summary: '点击各餐次「改食/导入」自由添加食材、调整克数并保存。',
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

  const renderPlanTicket = ({
    badgeLabel,
    titleNode,
    metaLine,
    summary,
    meals,
    customPlanId = null,
    secondaryAction,
    deleteAction,
    importLabel,
    onImportAll,
    extraFooter,
  }: {
    badgeLabel: string;
    titleNode: React.ReactNode;
    metaLine: string;
    summary: string;
    meals: DietPlanMeal[];
    customPlanId?: string | null;
    secondaryAction?: React.ReactNode;
    deleteAction?: React.ReactNode;
    importLabel: string;
    onImportAll: () => void;
    extraFooter?: React.ReactNode;
  }) => {
    const totalGrams = Math.max(
      1,
      activeTotals.carbs + activeTotals.protein + activeTotals.fat,
    );
    const carbsPct = (activeTotals.carbs / totalGrams) * 100;
    const proteinPct = (activeTotals.protein / totalGrams) * 100;
    const fatPct = (activeTotals.fat / totalGrams) * 100;

    return (
      <div className="rounded-ticket border-2 border-ink bg-ticket shadow-ticket">
        {/* Upper Ticket */}
        <div className="px-4 pt-4 pb-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-muted">{metaLine}</p>
              {titleNode}
            </div>

            <span className="shrink-0 rotate-[4deg] rounded-stamp border-2 border-stamp bg-ticket px-2 py-0.5 text-xs font-extrabold text-stamp">
              {badgeLabel}
            </span>
          </div>

          <p className="mt-1.5 text-xs leading-relaxed text-muted">{summary}</p>

          {/* Reference Calorie Hero */}
          <div className="mt-3.5 flex flex-wrap items-end justify-between gap-2">
            <div className="flex items-baseline gap-1.5 tabular-nums">
              <span className="text-[40px] font-black leading-none tracking-tight text-ink transition-all duration-150">
                {activeTotals.calories.toLocaleString('en-US')}
              </span>
              <span className="text-sm font-bold text-muted">kcal</span>
            </div>

            <div className="flex items-center gap-1.5 pb-1">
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
                  className="rounded-full border-[1.5px] border-ink bg-paper px-2.5 py-1 text-xs font-bold text-ink transition duration-150 active:scale-[0.97]"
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
                  className="rounded-full border-[1.5px] border-line bg-ticket px-2.5 py-1 text-xs font-semibold text-muted transition duration-150 active:scale-[0.97]"
                >
                  看原版
                </button>
              )}
              {deleteAction}
            </div>
          </div>

          {/* 12px 3-segment macro ratio bar */}
          <div className="mt-3 space-y-2.5">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-track">
              {activeTotals.carbs > 0 && (
                <div
                  style={{ width: `${carbsPct}%` }}
                  className="h-full bg-yolk transition-all duration-150"
                />
              )}
              {activeTotals.protein > 0 && (
                <div
                  style={{ width: `${proteinPct}%` }}
                  className="h-full bg-protein transition-all duration-150"
                />
              )}
              {activeTotals.fat > 0 && (
                <div
                  style={{ width: `${fatPct}%` }}
                  className="h-full bg-fat transition-all duration-150"
                />
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
              <div className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-yolk" />
                <span className="font-semibold text-muted">碳</span>
                <span className="font-black text-ink transition-all duration-150">
                  {activeTotals.carbs}g
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-protein" />
                <span className="font-semibold text-muted">蛋</span>
                <span className="font-black text-ink transition-all duration-150">
                  {activeTotals.protein}g
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-fat" />
                <span className="font-semibold text-muted">脂</span>
                <span className="font-black text-ink transition-all duration-150">
                  {activeTotals.fat}g
                </span>
              </div>
            </div>
          </div>

          {/* Restrained Proportional Scaling Inputs */}
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-muted">等比缩放 · 目标热量</label>
              <div className="flex items-center gap-1 rounded-inner border-[1.5px] border-line bg-paper/50 px-3 py-1.5">
                <input
                  type="number"
                  min="400"
                  max="8000"
                  value={activeDraft?.calories ?? String(activeTotals.calories)}
                  onChange={(e) => updateMacroField('calories', e.target.value)}
                  className="w-16 bg-transparent text-right text-[17px] font-black tabular-nums text-ink outline-none transition-all duration-150"
                />
                <span className="text-xs font-semibold text-muted">kcal</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <label className="rounded-inner border-[1.5px] border-line bg-ticket px-2.5 py-2">
                <span className="block text-xs font-medium text-muted">碳水(g)</span>
                <input
                  type="number"
                  min="0"
                  value={activeDraft?.carbs ?? String(activeTotals.carbs)}
                  onChange={(e) => updateMacroField('carbs', e.target.value)}
                  className="mt-0.5 w-full bg-transparent text-[17px] font-black tabular-nums text-ink outline-none transition-all duration-150"
                />
              </label>
              <label className="rounded-inner border-[1.5px] border-line bg-ticket px-2.5 py-2">
                <span className="block text-xs font-medium text-muted">蛋白(g)</span>
                <input
                  type="number"
                  min="0"
                  value={activeDraft?.protein ?? String(activeTotals.protein)}
                  onChange={(e) => updateMacroField('protein', e.target.value)}
                  className="mt-0.5 w-full bg-transparent text-[17px] font-black tabular-nums text-ink outline-none transition-all duration-150"
                />
              </label>
              <label className="rounded-inner border-[1.5px] border-line bg-ticket px-2.5 py-2">
                <span className="block text-xs font-medium text-muted">脂肪(g)</span>
                <input
                  type="number"
                  min="0"
                  value={activeDraft?.fat ?? String(activeTotals.fat)}
                  onChange={(e) => updateMacroField('fat', e.target.value)}
                  className="mt-0.5 w-full bg-transparent text-[17px] font-black tabular-nums text-ink outline-none transition-all duration-150"
                />
              </label>
            </div>
          </div>
        </div>

        <TicketPerforation />

        {/* Lower Ticket: Meal Details */}
        <div className="divide-y divide-line px-4 pt-1 pb-2">
          {meals.map((meal) => {
            const mealKcal = sumDietMealCalories(meal.items);
            const tile = MEAL_TILE_META[meal.mealType];
            return (
              <button
                key={meal.id}
                type="button"
                onClick={() => openMealEditor(meal, customPlanId)}
                className="flex w-full items-center gap-3 py-3 text-left transition duration-150 active:scale-[0.985]"
              >
                <div
                  aria-hidden="true"
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-inner text-[17px] font-black ${tile.style}`}
                >
                  {tile.char}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <p className="text-[15px] font-extrabold leading-snug text-ink">
                      {meal.title}
                    </p>
                    <span className="shrink-0 text-xs font-medium tabular-nums text-muted">
                      {meal.time}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted">
                    {meal.items.length > 0
                      ? meal.items
                          .map((it) => `${it.name} ${it.defaultAmount}${it.unitLabel}`)
                          .join(' · ')
                      : '暂无食材，点此添加'}
                  </p>
                </div>

                <div className="shrink-0 text-right tabular-nums">
                  <p className="text-[17px] font-black leading-none text-ink transition-all duration-150">
                    {mealKcal}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-muted">kcal</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Ticket Actions Footer */}
        <div className="space-y-2.5 px-4 pt-2 pb-4">
          {extraFooter}
          <div className="flex items-center gap-2.5">
            {secondaryAction}
            <button
              type="button"
              disabled={importing}
              onClick={onImportAll}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-stamp px-4 py-3 text-[15px] font-extrabold text-white shadow-btn transition duration-150 active:scale-[0.97] disabled:opacity-50"
            >
              <CalendarPlus className="h-4 w-4" strokeWidth={2.3} />
              <span>{importLabel}</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-1 flex-col bg-paper pb-28 text-ink">
      {/* Header matching Home language */}
      <header className="px-5 pt-[max(1rem,calc(0.5rem+env(safe-area-inset-top)))] pb-3">
        <div className="flex items-center gap-1.5 text-xs font-extrabold tracking-[0.14em]">
          <span className="text-ink">拍卡</span>
          <span className="text-stamp">CAL-SNAP</span>
        </div>
        <h1 className="mt-2 text-[34px] font-black leading-none tracking-tight text-ink">
          饮食<span className="text-stamp">。</span>
        </h1>
        <p className="mt-1.5 text-[13px] font-medium tabular-nums text-muted">
          参考目标 {targets.calories.toLocaleString('en-US')} kcal · 蛋白 {targets.protein}g
        </p>

        {/* Top 3-way Segmented Control */}
        <div className="mt-4 grid grid-cols-3 gap-1 rounded-inner border-2 border-ink bg-ticket p-1 shadow-btn">
          <button
            type="button"
            onClick={() => setSection('templates')}
            className={`min-h-[44px] rounded-[12px] text-[14px] font-extrabold transition duration-150 active:scale-[0.97] ${
              section === 'templates' ? 'bg-ink text-white' : 'text-muted'
            }`}
          >
            模板库
          </button>
          <button
            type="button"
            onClick={() => setSection('custom')}
            className={`min-h-[44px] rounded-[12px] text-[14px] font-extrabold transition duration-150 active:scale-[0.97] ${
              section === 'custom' ? 'bg-ink text-white' : 'text-muted'
            }`}
          >
            我的方案
          </button>
          <button
            type="button"
            onClick={() => setSection('ai')}
            className={`min-h-[44px] rounded-[12px] text-[14px] font-extrabold transition duration-150 active:scale-[0.97] ${
              section === 'ai' ? 'bg-ink text-white' : 'text-muted'
            }`}
          >
            AI 定制
          </button>
        </div>
      </header>

      <main className="flex-1 space-y-4 px-5 pt-1">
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
                    className={`min-h-[40px] shrink-0 rounded-full px-4 py-1.5 text-[14px] font-bold transition duration-150 active:scale-[0.97] ${
                      active
                        ? 'border-2 border-ink bg-ink text-white'
                        : 'border-[1.5px] border-line bg-ticket text-ink'
                    }`}
                  >
                    {tpl.title}
                  </button>
                );
              })}
            </div>

            {activeTemplate.variants.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {activeTemplate.variants.map((v, idx) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() =>
                      setVariantIdxMap((prev) => ({ ...prev, [modeId]: idx }))
                    }
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition duration-150 active:scale-[0.97] ${
                      activeVariantIdx === idx
                        ? 'border-[1.5px] border-stamp bg-stamp/10 text-stamp'
                        : 'border-[1.5px] border-line bg-ticket text-muted'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            )}

            {renderPlanTicket({
              badgeLabel: '模板',
              metaLine: activeVariant.macroNote,
              titleNode: (
                <h2 className="mt-0.5 text-[20px] font-black leading-tight tracking-tight text-ink">
                  {activeTemplate.title} · {activeVariant.label}
                </h2>
              ),
              summary: activeVariant.summary,
              meals: activeMeals,
              secondaryAction: (
                <button
                  type="button"
                  onClick={() =>
                    handleSaveAsCustomPlan(
                      `${activeTemplate.title}·${activeVariant.label}`,
                      activeVariant.summary,
                      activeMeals,
                    )
                  }
                  className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-ticket px-4 py-3 text-[14px] font-bold text-ink transition duration-150 active:scale-[0.97]"
                >
                  <BookmarkPlus className="h-4 w-4" />
                  <span>存为我的方案</span>
                </button>
              ),
              importLabel: '导入今日',
              onImportAll: () => void handleImportFullDay(activeMeals, activeVariant.label),
            })}
          </>
        )}

        {section === 'custom' && (
          <>
            {customPlans.length === 0 ? (
              <div className="flex flex-col items-center rounded-ticket border-2 border-ink bg-ticket px-6 py-9 text-center shadow-ticket">
                <div className="flex h-20 w-20 -rotate-6 items-center justify-center rounded-full border-2 border-dashed border-stamp">
                  <span className="text-xs font-extrabold tracking-widest text-stamp">待盖章</span>
                </div>

                <h2 className="mt-4 text-[24px] font-black leading-tight tracking-tight text-ink">
                  还没有自己的方案
                </h2>
                <p className="mt-1.5 text-[14px] text-muted">
                  把今天吃得顺手的一餐存成食票，下次一键导入。
                </p>

                <button
                  type="button"
                  onClick={handleSaveTodayLogsAsPlan}
                  className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-stamp px-6 py-3 text-[15px] font-extrabold text-white shadow-btn transition duration-150 active:scale-[0.97]"
                >
                  <BookmarkPlus className="h-4 w-4" strokeWidth={2.3} />
                  <span>从今日流水存一份</span>
                </button>

                <button
                  type="button"
                  onClick={handleCreateBlankCustomPlan}
                  className="mt-2.5 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-ticket px-6 py-2.5 text-[14px] font-bold text-ink transition duration-150 active:scale-[0.97]"
                >
                  <Plus className="h-4 w-4" strokeWidth={2.4} />
                  <span>新建空白方案</span>
                </button>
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
                        className={`min-h-[40px] shrink-0 rounded-full px-4 py-1.5 text-[14px] font-bold transition duration-150 active:scale-[0.97] ${
                          active
                            ? 'border-2 border-ink bg-ink text-white'
                            : 'border-[1.5px] border-line bg-ticket text-ink'
                        }`}
                      >
                        {p.title}
                      </button>
                    );
                  })}
                </div>

                {activeCustomPlan &&
                  renderPlanTicket({
                    badgeLabel: '我的',
                    metaLine: `更新于 ${activeCustomPlan.updatedAt}`,
                    titleNode: editingPlanTitle ? (
                      <div className="mt-1 flex items-center gap-1.5">
                        <input
                          type="text"
                          value={planTitleDraft}
                          onChange={(e) => setPlanTitleDraft(e.target.value)}
                          className="w-full rounded-inner border-[1.5px] border-line bg-paper px-3 py-1.5 text-[15px] font-bold text-ink outline-none focus:border-ink"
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
                          className="min-h-[36px] shrink-0 rounded-full border-2 border-ink bg-ink px-3 text-xs font-bold text-white"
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
                        className="mt-0.5 cursor-pointer truncate text-[20px] font-black leading-tight tracking-tight text-ink"
                        title="点击重命名"
                      >
                        {activeCustomPlan.title}
                      </h2>
                    ),
                    summary: activeCustomPlan.summary,
                    meals: activeMeals,
                    customPlanId: activeCustomPlan.id,
                    deleteAction: (
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomPlan(activeCustomPlan.id)}
                        aria-label="删除方案"
                        className="flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-stamp/40 bg-ticket text-stamp transition duration-150 active:scale-[0.97]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ),
                    secondaryAction: (
                      <button
                        type="button"
                        onClick={() => {
                          setPlanTitleDraft(activeCustomPlan.title);
                          setEditingPlanTitle(true);
                        }}
                        className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-full border-2 border-ink bg-ticket px-5 py-3 text-[14px] font-bold text-ink transition duration-150 active:scale-[0.97]"
                      >
                        编辑
                      </button>
                    ),
                    extraFooter: (
                      <button
                        type="button"
                        onClick={() => handleAddMealToCustomPlan(activeCustomPlan.id)}
                        className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-inner border-[1.5px] border-dashed border-line bg-paper/50 py-2 text-xs font-bold text-ink transition duration-150 active:scale-[0.97]"
                      >
                        <Plus className="h-3.5 w-3.5 text-stamp" strokeWidth={2.5} />
                        <span>给该方案加一餐</span>
                      </button>
                    ),
                    importLabel: '导入今日',
                    onImportAll: () =>
                      void handleImportFullDay(activeMeals, activeCustomPlan.title),
                  })}

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleSaveTodayLogsAsPlan}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-inner border-2 border-ink bg-ticket px-3 py-2.5 text-xs font-bold text-ink transition duration-150 active:scale-[0.97]"
                  >
                    <BookmarkPlus className="h-4 w-4" />
                    <span>存今日流水</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateBlankCustomPlan}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-inner border-2 border-ink bg-ink px-3 py-2.5 text-xs font-bold text-white transition duration-150 active:scale-[0.97]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>新建空白方案</span>
                  </button>
                </div>
              </>
            )}
          </>
        )}

        {section === 'ai' && (
          <>
            {/* AI Wizard Ticket */}
            <div className="rounded-ticket border-2 border-ink bg-ticket p-4 shadow-ticket">
              <button
                type="button"
                onClick={() => setWizardOpen((v) => !v)}
                className="flex w-full items-center justify-between gap-2 text-left"
              >
                <div className="flex items-center gap-2.5">
                  <span className="shrink-0 rotate-[4deg] rounded-stamp border-2 border-stamp bg-ticket px-2 py-0.5 text-xs font-extrabold text-stamp">
                    AI 定制
                  </span>
                  <span className="text-[16px] font-black text-ink">定制一日餐单</span>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted">
                  <span>{wizardOpen ? '收起' : '调整条件'}</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${
                      wizardOpen ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </button>

              {wizardOpen && (
                <div className="mt-4 space-y-4 border-t-[1.5px] border-line pt-4">
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-muted">1. 当前核心目标</p>
                    <div className="flex flex-wrap gap-2">
                      {GOAL_OPTIONS.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setGoalChoice(opt)}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition duration-150 active:scale-[0.97] ${
                            goalChoice === opt
                              ? 'border-[1.5px] border-ink bg-ink text-white'
                              : 'border-[1.5px] border-line bg-ticket text-ink'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-bold text-muted">
                      2. 就餐与能买到的条件（可多选）
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {SCENE_OPTIONS.map((opt) => {
                        const active = sceneChoices.includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setSceneChoices((prev) => toggleMultiOption(prev, opt))
                            }
                            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition duration-150 active:scale-[0.97] ${
                              active
                                ? 'border-[1.5px] border-ink bg-ink text-white'
                                : 'border-[1.5px] border-line bg-ticket text-ink'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-bold text-muted">3. 餐次与作息习惯</p>
                    <div className="flex flex-wrap gap-2">
                      {SCHEDULE_OPTIONS.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setScheduleChoice(opt)}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition duration-150 active:scale-[0.97] ${
                            scheduleChoice === opt
                              ? 'border-[1.5px] border-ink bg-ink text-white'
                              : 'border-[1.5px] border-line bg-ticket text-ink'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-bold text-muted">4. 今日训练安排</p>
                    <div className="flex flex-wrap gap-2">
                      {TRAINING_OPTIONS.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setTrainingChoice(opt)}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition duration-150 active:scale-[0.97] ${
                            trainingChoice === opt
                              ? 'border-[1.5px] border-ink bg-ink text-white'
                              : 'border-[1.5px] border-line bg-ticket text-ink'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-bold text-muted">
                      5. 忌口与口味限制（可多选）
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {AVOID_OPTIONS.map((opt) => {
                        const active = avoidChoices.includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setAvoidChoices((prev) => toggleMultiOption(prev, opt))
                            }
                            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition duration-150 active:scale-[0.97] ${
                              active
                                ? 'border-[1.5px] border-ink bg-ink text-white'
                                : 'border-[1.5px] border-line bg-ticket text-ink'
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
                    className="w-full rounded-inner border-[1.5px] border-line bg-ticket px-3.5 py-2.5 text-[14px] text-ink placeholder:text-muted outline-none focus:border-ink"
                  />

                  {aiError && <p className="text-xs font-semibold text-stamp">{aiError}</p>}

                  <button
                    type="button"
                    disabled={generating}
                    onClick={handleTriggerGenerate}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-stamp py-3 text-[15px] font-extrabold text-white shadow-btn transition duration-150 active:scale-[0.97] disabled:opacity-60"
                  >
                    {generating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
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

            {/* Generating perforated ticket with breathing red stamp */}
            {generating && (
              <div className="rounded-ticket border-2 border-ink bg-ticket shadow-ticket">
                <div className="flex flex-col items-center px-6 py-7 text-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-dashed border-stamp animate-[stamp-pulse_1.8s_ease-in-out_infinite]">
                    <span className="text-xs font-extrabold tracking-widest text-stamp">
                      搭配中
                    </span>
                  </div>
                  <p className="mt-4 text-[18px] font-black text-ink">
                    正在为你排布今日食票
                  </p>
                </div>
                <TicketPerforation />
                <div className="px-5 py-4 text-center text-xs font-medium text-muted">
                  已等待 {elapsedSec}s · 切回「今日」不影响后台生成，完成后自动保存并提醒。
                </div>
              </div>
            )}

            {aiPlan &&
              !generating &&
              renderPlanTicket({
                badgeLabel: 'AI 定制',
                metaLine: `${aiPlan.macroNote} · ${aiPlan.generatedAt}`,
                titleNode: (
                  <h2 className="mt-0.5 text-[20px] font-black leading-tight tracking-tight text-ink">
                    AI 专属一日餐单
                  </h2>
                ),
                summary: aiPlan.summary,
                meals: activeMeals,
                secondaryAction: (
                  <button
                    type="button"
                    onClick={() =>
                      handleSaveAsCustomPlan(
                        `AI 定制 (${aiPlan.generatedAt.slice(5)})`,
                        aiPlan.summary,
                        activeMeals,
                      )
                    }
                    className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-ticket px-4 py-3 text-[14px] font-bold text-ink transition duration-150 active:scale-[0.97]"
                  >
                    <BookmarkPlus className="h-4 w-4" />
                    <span>存为我的方案</span>
                  </button>
                ),
                importLabel: '导入今日',
                onImportAll: () => void handleImportFullDay(activeMeals, 'AI 定制餐单'),
              })}
          </>
        )}
      </main>

      {/* Editable Meal Sheet */}
      {editingMeal && (
        <div
          onClick={() => setEditingMeal(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-3 sm:items-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-ticket border-2 border-ink bg-ticket text-ink shadow-ticket animate-[modal-slide-up_220ms_cubic-bezier(0.2,0.8,0.2,1)_both]"
          >
            <div className="flex items-center justify-between border-b-[1.5px] border-line px-4 pt-4 pb-3">
              <div className="min-w-0 flex-1 pr-3">
                <p className="text-xs font-medium text-muted">可删减/新增食材并修改份量</p>
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  className="mt-0.5 w-full bg-transparent text-[18px] font-black text-ink outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setEditingMeal(null)}
                aria-label="关闭"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-ticket text-ink transition duration-150 active:scale-[0.97]"
              >
                <X className="h-4 w-4 stroke-[2.4]" />
              </button>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
              {draftItems.map((item, idx) => {
                const scaled = calcDietItemMacros(item, item.defaultAmount);
                return (
                  <div
                    key={`${item.name}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-inner border-[1.5px] border-line bg-ticket px-3.5 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-bold text-ink">{item.name}</p>
                      <p className="mt-0.5 text-xs tabular-nums text-muted">
                        {scaled.calories} kcal · 碳{scaled.carbs} 蛋{scaled.protein} 脂{scaled.fat}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <div className="flex items-center gap-1 rounded-inner border-[1.5px] border-line bg-paper/60 px-2 py-1">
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
                          className="w-12 bg-transparent text-right text-[14px] font-bold tabular-nums text-ink outline-none"
                        />
                        <span className="text-xs font-medium text-muted">{item.unitLabel}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="移除食材"
                        className="flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-stamp/40 bg-ticket text-stamp transition duration-150 active:scale-[0.97]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* Add food toggle & quick picker */}
              <div className="rounded-inner border-[1.5px] border-line bg-paper/40 p-3">
                <button
                  type="button"
                  onClick={() => setAddFoodOpen((v) => !v)}
                  className="flex min-h-[36px] w-full items-center justify-between text-xs font-extrabold text-ink"
                >
                  <span className="inline-flex items-center gap-1">
                    <Plus className="h-4 w-4 text-stamp" strokeWidth={2.5} />
                    <span>向本餐添加其他食材</span>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-muted transition-transform ${
                      addFoodOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {addFoodOpen && (
                  <div className="mt-2.5 space-y-3 border-t-[1.5px] border-line pt-2.5">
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
                        className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-inner border-[1.5px] border-ink bg-ticket py-2 text-xs font-bold text-ink transition duration-150 active:scale-[0.97] disabled:opacity-60"
                      >
                        {photoLoading ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-stamp" />
                            <span>AI 识图中...</span>
                          </>
                        ) : (
                          <>
                            <Camera className="h-3.5 w-3.5 text-stamp" />
                            <span>拍照 / 选图识餐加入本餐</span>
                          </>
                        )}
                      </button>
                      {photoErr && <p className="text-xs font-semibold text-stamp">{photoErr}</p>}
                    </div>

                    {recentFoods.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-muted">最近常吃</p>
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
                              className="rounded-full border-[1.5px] border-stamp/40 bg-ticket px-2.5 py-1 text-xs font-bold text-stamp transition duration-150 active:scale-[0.97]"
                            >
                              + {rf.name} ({Math.round(rf.calories)})
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="relative">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                      <input
                        type="text"
                        value={foodQuery}
                        onChange={(e) => setFoodQuery(e.target.value)}
                        placeholder="搜索食卡库添加（如：鸡蛋、米饭、牛肉）"
                        className="w-full rounded-inner border-[1.5px] border-line bg-ticket py-2 pr-3 pl-8 text-xs text-ink placeholder:text-muted outline-none focus:border-ink"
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
                          className="rounded-full border-[1.5px] border-line bg-ticket px-2.5 py-1 text-xs font-semibold text-ink transition duration-150 active:scale-[0.97]"
                        >
                          + {preset.name}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-2 border-t-[1.5px] border-line pt-2.5">
                      <p className="text-xs font-semibold text-muted">或手写自添一项</p>
                      <div className="grid grid-cols-5 gap-1.5">
                        <input
                          type="text"
                          value={manualName}
                          onChange={(e) => setManualName(e.target.value)}
                          placeholder="食物名称"
                          className="col-span-3 rounded-inner border-[1.5px] border-line bg-ticket px-2.5 py-2 text-xs text-ink placeholder:text-muted outline-none focus:border-ink"
                        />
                        <input
                          type="number"
                          min="0"
                          value={manualKcal}
                          onChange={(e) => setManualKcal(e.target.value)}
                          placeholder="热量 kcal"
                          className="col-span-2 rounded-inner border-[1.5px] border-line bg-ticket px-2.5 py-2 text-xs text-ink placeholder:text-muted outline-none focus:border-ink"
                        />
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        <input
                          type="number"
                          min="0"
                          value={manualCarbs}
                          onChange={(e) => setManualCarbs(e.target.value)}
                          placeholder="碳水 g"
                          className="rounded-inner border-[1.5px] border-line bg-ticket px-2.5 py-2 text-xs text-ink placeholder:text-muted outline-none focus:border-ink"
                        />
                        <input
                          type="number"
                          min="0"
                          value={manualProtein}
                          onChange={(e) => setManualProtein(e.target.value)}
                          placeholder="蛋白 g"
                          className="rounded-inner border-[1.5px] border-line bg-ticket px-2.5 py-2 text-xs text-ink placeholder:text-muted outline-none focus:border-ink"
                        />
                        <input
                          type="number"
                          min="0"
                          value={manualFat}
                          onChange={(e) => setManualFat(e.target.value)}
                          placeholder="脂肪 g"
                          className="rounded-inner border-[1.5px] border-line bg-ticket px-2.5 py-2 text-xs text-ink placeholder:text-muted outline-none focus:border-ink"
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
                          className="rounded-inner border-2 border-ink bg-ink text-xs font-bold text-white transition duration-150 active:scale-[0.97]"
                        >
                          加入
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-3 border-t-[1.5px] border-line bg-ticket px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <MealTimeBar
                mealType={draftMealType}
                onChangeMealType={setDraftMealType}
                timeValue={draftTime}
                onChangeTime={setDraftTime}
              />

              <div className="flex gap-2.5">
                {editingCustomPlanId && (
                  <button
                    type="button"
                    onClick={handleSaveMealBackToCustomPlan}
                    className="min-h-[48px] flex-1 rounded-full border-2 border-ink bg-ticket py-3 text-xs font-bold text-ink transition duration-150 active:scale-[0.97]"
                  >
                    保存修改到方案
                  </button>
                )}
                <button
                  type="button"
                  disabled={importing || draftItems.length === 0}
                  onClick={() => void handleConfirmMealImport()}
                  className="inline-flex min-h-[48px] flex-[1.4] items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-stamp py-3 text-[15px] font-extrabold text-white shadow-btn transition duration-150 active:scale-[0.97] disabled:opacity-40"
                >
                  <Check className="h-4 w-4" strokeWidth={2.5} />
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
