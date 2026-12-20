import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { BarChart3, Camera, Droplets, Flame, Home, Image as ImageIcon, PenLine, Plus, Scale, User, UtensilsCrossed } from 'lucide-react';
import { AIChatView } from './components/AIChatView';
import { CalorieDashboard } from './components/CalorieDashboard';
import { DateNav } from './components/DateNav';
import { DietPage } from './components/DietPage';
import { EntryModal, type EntryModalState } from './components/EntryModal';
import { LockScreen } from './components/LockScreen';
import { LogList, type UnifiedLogItem } from './components/LogList';
import { NutritionDetailModal } from './components/NutritionDetailModal';
import { ReportModal } from './components/ReportModal';
import { SettingsModal } from './components/SettingsModal';
import { SnapReviewModal } from './components/SnapReviewModal';
import { SplashScreen } from './components/SplashScreen';
import { StreakCelebrateModal } from './components/StreakCelebrateModal';
import {
  deleteExerciseLog,
  deleteFoodLog,
  exportAllLogs,
  getExerciseLogsByDate,
  getFoodLogsByDate,
  getWaterLogByDate,
  saveExerciseLog,
  saveFoodLog,
  saveWaterLog,
  saveWeightLog,
} from './lib/db';
import { scaleFoodPreset, type FoodPreset } from './data/presets';
import { generateCustomDietPlan } from './lib/ai';
import { processFoodImage, type ProcessedImage } from './lib/image';
import { inferMealTypeFromTimestamp } from './lib/mealTime';
import { computeStreakSummary, type StreakMilestone, type StreakSummary } from './lib/streak';
import {
  getTodayDateString,
  loadAISettings,
  loadMacroTargets,
  loadPrivacyLock,
  loadSavedDietPlan,
  loadUserWeight,
  saveDietPlan,
  saveUserWeight,
} from './lib/storage';
import type {
  AISettings,
  ExerciseEntry,
  FoodEntry,
  MacroTargets,
  SavedDietPlan,
} from './types';

export default function App() {
  const [aiSettings, setAiSettings] = useState<AISettings>(() => loadAISettings());
  const [targets, setTargets] = useState<MacroTargets>(() => loadMacroTargets());
  const [weightKg, setWeightKg] = useState<number>(() => loadUserWeight());
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayDateString());
  const [locked, setLocked] = useState<boolean>(() => loadPrivacyLock().enabled);

  const [foodLogs, setFoodLogs] = useState<FoodEntry[]>([]);
  const [exerciseLogs, setExerciseLogs] = useState<ExerciseEntry[]>([]);
  const [waterMl, setWaterMl] = useState(0);
  const [streakSummary, setStreakSummary] = useState<StreakSummary>(() =>
    computeStreakSummary([], [], getTodayDateString()),
  );

  const [activeTab, setActiveTab] = useState<'today' | 'diet' | 'report' | 'me'>('today');
  const [detailOpen, setDetailOpen] = useState(false);
  const [entryModal, setEntryModal] = useState<EntryModalState>(null);
  const [snapSheetOpen, setSnapSheetOpen] = useState(false);
  const [aiChatOpen, setAiChatOpen] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);
  const [capturedImages, setCapturedImages] = useState<ProcessedImage[] | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [celebrateState, setCelebrateState] = useState<{
    streak: number;
    milestone: StreakMilestone | null;
  } | null>(null);

  // Background AI Diet Plan state (persists across tab switches)
  const [aiDietPlan, setAiDietPlan] = useState<SavedDietPlan | null>(() => loadSavedDietPlan());
  const [aiDietGenerating, setAiDietGenerating] = useState(false);
  const [aiDietElapsedSec, setAiDietElapsedSec] = useState(0);
  const [aiDietError, setAiDietError] = useState<string | null>(null);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const refreshLogs = useCallback(async (date: string, checkCelebrate = false) => {
    const [foods, exercises, water, allLogs] = await Promise.all([
      getFoodLogsByDate(date),
      getExerciseLogsByDate(date),
      getWaterLogByDate(date),
      exportAllLogs(),
    ]);
    setFoodLogs(foods);
    setExerciseLogs(exercises);
    setWaterMl(water);
    const todayStr = getTodayDateString();
    const nextSummary = computeStreakSummary(
      allLogs.foodLogs,
      allLogs.exerciseLogs,
      todayStr,
      allLogs.waterLogs,
    );

    if (checkCelebrate && nextSummary.todayChecked) {
      const celebratedDate = localStorage.getItem('calsnap_celebrated_date');
      if (celebratedDate !== todayStr) {
        localStorage.setItem('calsnap_celebrated_date', todayStr);
        const newlyUnlocked =
          [...nextSummary.milestones]
            .reverse()
            .find((m) => m.unlockedAt === todayStr) ?? null;
        setCelebrateState({
          streak: nextSummary.currentStreak,
          milestone: newlyUnlocked,
        });
      }
    }

    setStreakSummary(nextSummary);
  }, []);

  useEffect(() => {
    void refreshLogs(selectedDate);
  }, [selectedDate, refreshLogs]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!aiDietGenerating) {
      setAiDietElapsedSec(0);
      return;
    }
    const timer = setInterval(() => {
      setAiDietElapsedSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [aiDietGenerating]);

  const handleGenerateAIDietPlan = async (structuredPrompt: string) => {
    if (aiDietGenerating) return;
    setAiDietGenerating(true);
    setAiDietError(null);
    try {
      const plan = await generateCustomDietPlan(targets, weightKg, structuredPrompt, aiSettings);
      saveDietPlan(plan);
      setAiDietPlan(plan);
      setToast('✨ AI 专属一日餐单已生成，可在「饮食」查看');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '生成失败，请重试';
      setAiDietError(msg);
      setToast('AI 定制餐单生成失败，请到「饮食」重试');
    } finally {
      setAiDietGenerating(false);
    }
  };

  const totals = useMemo(() => {
    const totalIntake = foodLogs.reduce((sum, item) => sum + item.calories, 0);
    const totalCarbs = foodLogs.reduce((sum, item) => sum + item.carbs, 0);
    const totalProtein = foodLogs.reduce((sum, item) => sum + item.protein, 0);
    const totalFat = foodLogs.reduce((sum, item) => sum + item.fat, 0);
    const totalFiber = foodLogs.reduce((sum, item) => sum + (item.fiber ?? 0), 0);
    const totalSugar = foodLogs.reduce((sum, item) => sum + (item.sugar ?? 0), 0);
    const totalSodium = foodLogs.reduce((sum, item) => sum + (item.sodiumMg ?? 0), 0);
    const totalPotassium = foodLogs.reduce((sum, item) => sum + (item.potassiumMg ?? 0), 0);
    const totalBurn = exerciseLogs.reduce((sum, item) => sum + item.calories, 0);
    return {
      totalIntake,
      totalBurn,
      totalCarbs,
      totalProtein,
      totalFat,
      totalFiber,
      totalSugar,
      totalSodium,
      totalPotassium,
    };
  }, [foodLogs, exerciseLogs]);

  const unifiedLogs = useMemo<UnifiedLogItem[]>(() => {
    const merged: UnifiedLogItem[] = [
      ...foodLogs.map((data) => ({ kind: 'food' as const, data })),
      ...exerciseLogs.map((data) => ({ kind: 'exercise' as const, data })),
    ];
    return merged.sort((a, b) => b.data.createdAt - a.data.createdAt);
  }, [foodLogs, exerciseLogs]);

  const handleSaveFood = async (entry: FoodEntry) => {
    await saveFoodLog(entry);
    await refreshLogs(selectedDate, true);
    setToast(`已记入：${entry.name}`);
  };

  const handleImportDietEntries = async (entries: FoodEntry[], label: string) => {
    await Promise.all(entries.map((entry) => saveFoodLog(entry)));
    await refreshLogs(selectedDate, true);
    setToast(`已记入：${label}`);
  };

  const handleDeleteFood = async (id: string) => {
    await deleteFoodLog(id);
    await refreshLogs(selectedDate);
  };

  const handleSaveExercise = async (entry: ExerciseEntry) => {
    await saveExerciseLog(entry);
    await refreshLogs(selectedDate, true);
    setToast(`已记入消耗：${entry.name}`);
  };

  const handleDeleteExercise = async (id: string) => {
    await deleteExerciseLog(id);
    await refreshLogs(selectedDate);
  };

  const handleSaveWeight = async (nextWeightKg: number) => {
    await saveWeightLog(selectedDate, nextWeightKg);
    saveUserWeight(nextWeightKg);
    setWeightKg(nextWeightKg);
    setToast(`已记录体重：${nextWeightKg.toFixed(1)} kg`);
  };

  const handleAdjustWater = async (deltaMl: number) => {
    const nextMl = Math.max(0, waterMl + deltaMl);
    await saveWaterLog(selectedDate, nextMl);
    setWaterMl(nextMl);
    setToast(deltaMl > 0 ? `喝水 +250ml（今日 ${nextMl}ml）` : `已撤回 250ml（今日 ${nextMl}ml）`);
  };

  const handleSetWater = async (nextMl: number) => {
    const clamped = Math.max(0, Math.round(nextMl));
    await saveWaterLog(selectedDate, clamped);
    setWaterMl(clamped);
    setToast(`已更新今日饮水：${clamped}ml`);
  };

  const handleQuickLogFood = async (preset: FoodPreset) => {
    const scaled = scaleFoodPreset(preset, preset.defaultAmount);
    const now = Date.now();
    await saveFoodLog({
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
      mealType: inferMealTypeFromTimestamp(now),
      source: 'manual',
      createdAt: now,
    });
    await refreshLogs(selectedDate, true);
    setToast(`已记入：${scaled.name}`);
  };

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 3);
    e.target.value = '';
    setSnapSheetOpen(false);
    if (files.length === 0) return;

    try {
      const processed = await Promise.all(files.map((f) => processFoodImage(f)));
      setCapturedImages(processed);
    } catch {
      setToast('图片读取失败，请换一张重试');
    }
  };

  const headerDateInfo = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    return {
      dateText: `${m}月${d}日`,
      weekdayText: weekdays[dt.getDay()],
    };
  }, [selectedDate]);

  if (locked) {
    return <LockScreen onUnlock={() => setLocked(false)} />;
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-paper text-ink">
      <SplashScreen />

      {activeTab === 'today' && (
        <>
          <header className="px-5 pt-[max(1rem,calc(0.5rem+env(safe-area-inset-top)))] pb-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2 w-2 bg-caramel" />
                <span className="text-xs font-bold tracking-wider text-ink">
                  拍卡 CalSnap
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  aria-label="查看周报"
                  onClick={() => setActiveTab('report')}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface text-ink shadow-card transition duration-150 active:scale-[0.97]"
                >
                  <BarChart3 className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  aria-label="连续打卡记录"
                  onClick={() => setActiveTab('me')}
                  className={`inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-xs font-bold tabular-nums shadow-card transition duration-150 active:scale-[0.97] ${
                    streakSummary.todayChecked
                      ? 'border-caramel/40 bg-surface text-caramel'
                      : 'border-line bg-surface text-muted'
                  }`}
                >
                  <Flame
                    className={`h-3.5 w-3.5 ${
                      streakSummary.currentStreak > 0 ? 'fill-caramel/20 text-caramel' : 'text-muted'
                    }`}
                  />
                  <span>{streakSummary.currentStreak}</span>
                </button>
              </div>
            </div>

            <div className="mt-2 flex items-end justify-between gap-3">
              <div className="flex min-w-0 items-baseline gap-2 whitespace-nowrap">
                <h1 className="text-[30px] font-extrabold leading-none tracking-tight text-ink tabular-nums">
                  {headerDateInfo.dateText}
                </h1>
                <span className="text-xs font-medium text-muted">
                  {headerDateInfo.weekdayText}
                </span>
              </div>

              <div className="shrink-0">
                <DateNav selectedDate={selectedDate} onChangeDate={setSelectedDate} />
              </div>
            </div>
          </header>

          <main className="flex-1 space-y-5 px-5 pt-1 pb-28">
            <div className="space-y-3">
              <CalorieDashboard
                targets={targets}
                totalIntake={totals.totalIntake}
                totalBurn={totals.totalBurn}
                totalCarbs={totals.totalCarbs}
                totalProtein={totals.totalProtein}
                totalFat={totals.totalFat}
                totalSodium={totals.totalSodium}
                waterMl={waterMl}
                onOpenDetail={() => setDetailOpen(true)}
                onQuickDrink={() => void handleAdjustWater(250)}
              />

              {/* Quick Actions Row */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setEntryModal({ mode: 'food' })}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1 whitespace-nowrap rounded-inner border border-line bg-surface px-1.5 py-2.5 text-[14px] font-semibold text-ink shadow-card transition duration-150 active:scale-[0.97]"
                >
                  <PenLine className="h-4 w-4 shrink-0 text-pine" strokeWidth={2} />
                  <span>记一笔</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleAdjustWater(250)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1 whitespace-nowrap rounded-inner border border-line bg-surface px-1.5 py-2.5 text-[14px] font-semibold text-ink shadow-card transition duration-150 active:scale-[0.97]"
                >
                  <Droplets className="h-4 w-4 shrink-0 text-fat" strokeWidth={2} />
                  <span>喝水 +250</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEntryModal({ mode: 'weight' })}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1 whitespace-nowrap rounded-inner border border-line bg-surface px-1.5 py-2.5 text-[14px] font-semibold text-ink shadow-card transition duration-150 active:scale-[0.97]"
                >
                  <Scale className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
                  <span>记体重</span>
                </button>
              </div>
            </div>

            <LogList
              items={unifiedLogs}
              onEditFood={(entry) => setEntryModal({ mode: 'food', initial: entry })}
              onDeleteFood={(id) => void handleDeleteFood(id)}
              onEditExercise={(entry) => setEntryModal({ mode: 'exercise', initial: entry })}
              onDeleteExercise={(id) => void handleDeleteExercise(id)}
              onQuickLogFood={(preset) => void handleQuickLogFood(preset)}
              onSnapFirstMeal={() => setSnapSheetOpen(true)}
            />
          </main>

          {/* Floating Action Button (Speed-Dial) */}
          {fabOpen && (
            <div
              onClick={() => setFabOpen(false)}
              className="fixed inset-0 z-30 bg-stone-950/15 backdrop-blur-[1px]"
            />
          )}
          <div className="pointer-events-none fixed inset-x-0 bottom-[max(6.25rem,calc(5.75rem+env(safe-area-inset-bottom)))] z-40 mx-auto flex max-w-md flex-col items-end gap-2.5 px-5">
            {fabOpen && (
              <div className="pointer-events-auto flex flex-col items-end gap-2 animate-[splash-rise_180ms_cubic-bezier(0.2,0.8,0.2,1)_both]">
                <button
                  type="button"
                  onClick={() => {
                    setFabOpen(false);
                    setEntryModal({ mode: 'weight' });
                  }}
                  className="inline-flex items-center gap-2.5 rounded-2xl border border-[#E5E5E5] bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 shadow-lg transition active:scale-95"
                >
                  <span>记体重</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#F7F7F7] text-stone-700">
                    <Scale className="h-3.5 w-3.5" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFabOpen(false);
                    setEntryModal({ mode: 'exercise' });
                  }}
                  className="inline-flex items-center gap-2.5 rounded-2xl border border-[#E5E5E5] bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 shadow-lg transition active:scale-95"
                >
                  <span>记运动</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#FDF3EC] text-[#D97745]">
                    <Flame className="h-3.5 w-3.5" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFabOpen(false);
                    setEntryModal({ mode: 'food' });
                  }}
                  className="inline-flex items-center gap-2.5 rounded-2xl border border-[#E5E5E5] bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 shadow-lg transition active:scale-95"
                >
                  <span>记饮食</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#F7F7F7] text-[#234E3E]">
                    <UtensilsCrossed className="h-3.5 w-3.5" />
                  </span>
                </button>
              </div>
            )}

            <button
              type="button"
              aria-label={fabOpen ? '收起快捷记录' : '快捷记录'}
              onClick={() => setFabOpen((v) => !v)}
              className={`group pointer-events-auto relative flex h-[54px] w-[54px] items-center justify-center overflow-hidden rounded-full transition duration-200 active:scale-90 ${
                fabOpen
                  ? 'border border-stone-700 bg-stone-900 text-white shadow-[0_12px_28px_-6px_rgba(28,25,23,0.45)]'
                  : 'border border-white/90 bg-white/85 text-[#234E3E] shadow-[0_10px_28px_-6px_rgba(0,0,0,0.16),0_2px_6px_rgba(0,0,0,0.06)] backdrop-blur-xl'
              }`}
            >
              {!fabOpen && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[1px] rounded-full bg-gradient-to-b from-white via-white/30 to-[#E5E5E5]/40"
                />
              )}
              <Plus
                className={`relative z-10 h-[22px] w-[22px] stroke-[2.2] transition-transform duration-200 ${
                  fabOpen ? 'rotate-45 text-white' : 'text-[#234E3E]'
                }`}
              />
            </button>
          </div>
        </>
      )}

      {activeTab === 'diet' && (
        <DietPage
          selectedDate={selectedDate}
          targets={targets}
          aiSettings={aiSettings}
          foodLogs={foodLogs}
          aiPlan={aiDietPlan}
          generating={aiDietGenerating}
          elapsedSec={aiDietElapsedSec}
          aiError={aiDietError}
          onGenerateAIPlan={(promptText) => void handleGenerateAIDietPlan(promptText)}
          onImportEntries={handleImportDietEntries}
          onNotify={(msg) => setToast(msg)}
          onOpenAISettings={() => setActiveTab('me')}
        />
      )}

      {activeTab === 'report' && (
        <ReportModal
          isOpen
          targets={targets}
          onClose={() => setActiveTab('today')}
          onSelectDate={(ymd) => {
            setSelectedDate(ymd);
            setActiveTab('today');
          }}
        />
      )}

      {activeTab === 'me' && (
        <SettingsModal
          isOpen
          initialSettings={aiSettings}
          initialTargets={targets}
          initialWeightKg={weightKg}
          streakSummary={streakSummary}
          onJumpToDate={(ymd) => {
            setSelectedDate(ymd);
            setActiveTab('today');
          }}
          onClose={() => setActiveTab('today')}
          onSave={(nextSettings, nextTargets, nextWeightKg) => {
            setAiSettings(nextSettings);
            setTargets(nextTargets);
            setWeightKg(nextWeightKg);
          }}
          onRestored={() => {
            setAiSettings(loadAISettings());
            setTargets(loadMacroTargets());
            setWeightKg(loadUserWeight());
            void refreshLogs(selectedDate);
          }}
        />
      )}

      {aiChatOpen && (
        <AIChatView
          selectedDate={selectedDate}
          weightKg={weightKg}
          targets={targets}
          foodLogs={foodLogs}
          exerciseLogs={exerciseLogs}
          waterMl={waterMl}
          aiSettings={aiSettings}
          onBack={() => setAiChatOpen(false)}
          onOpenAISettings={() => {
            setAiChatOpen(false);
            setActiveTab('me');
          }}
        />
      )}

      {celebrateState && (
        <StreakCelebrateModal
          currentStreak={celebrateState.streak}
          unlockedMilestone={celebrateState.milestone}
          onClose={() => setCelebrateState(null)}
          onViewDetails={() => {
            setCelebrateState(null);
            setActiveTab('me');
          }}
        />
      )}

      {toast && (
        <div className="fixed bottom-24 left-1/2 z-40 -translate-x-1/2 rounded-full bg-zinc-900 px-4 py-2 text-xs text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* Hidden camera & gallery file inputs */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileSelected}
        className="hidden"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleFileSelected}
        className="hidden"
      />

      <footer className="pointer-events-none fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto max-w-md px-4">
        <div className="pointer-events-auto grid grid-cols-5 items-center gap-1 rounded-[26px] border border-white/90 bg-white/88 px-2 py-1.5 shadow-[0_12px_32px_-8px_rgba(35,40,32,0.14),0_2px_8px_rgba(35,40,32,0.04)] backdrop-blur-2xl">
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[10px] transition active:scale-95 ${
              activeTab === 'today'
                ? 'font-bold text-stone-900'
                : 'font-medium text-stone-400 hover:text-stone-600'
            }`}
          >
            <Home
              className={`h-[19px] w-[19px] ${
                activeTab === 'today' ? 'stroke-[2.3] text-stone-900' : 'stroke-[1.7] text-stone-400'
              }`}
            />
            <span>今日</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('diet')}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[10px] transition active:scale-95 ${
              activeTab === 'diet'
                ? 'font-bold text-stone-900'
                : 'font-medium text-stone-400 hover:text-stone-600'
            }`}
          >
            <UtensilsCrossed
              className={`h-[19px] w-[19px] ${
                activeTab === 'diet' ? 'stroke-[2.3] text-stone-900' : 'stroke-[1.7] text-stone-400'
              }`}
            />
            <span>饮食</span>
          </button>

          <button
            type="button"
            onClick={() => setSnapSheetOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 py-0.5 text-[10px] font-semibold text-stone-800 transition active:scale-95"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-b from-stone-800 to-stone-950 text-white ring-1 ring-inset ring-white/20 shadow-[0_6px_16px_-2px_rgba(28,25,23,0.38)]">
              <Camera className="h-[19px] w-[19px] stroke-[2.1]" />
            </span>
            <span>拍一餐</span>
          </button>

          <button
            type="button"
            onClick={() => setAiChatOpen(true)}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[10px] transition active:scale-95 ${
              aiChatOpen
                ? 'font-bold text-stone-900'
                : 'font-medium text-stone-500 hover:text-stone-700'
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className={`h-[19px] w-[19px] ${
                aiChatOpen ? 'text-stone-900' : 'text-stone-500'
              }`}
            >
              <path
                d="M12 3.5L13.7 8.3L18.5 10L13.7 11.7L12 16.5L10.3 11.7L5.5 10L10.3 8.3L12 3.5Z"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              <path
                d="M18.5 15.5L19.3 17.7L21.5 18.5L19.3 19.3L18.5 21.5L17.7 19.3L15.5 18.5L17.7 17.7L18.5 15.5Z"
                fill="currentColor"
              />
            </svg>
            <span>问 AI</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('me')}
            className={`relative flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[10px] transition active:scale-95 ${
              activeTab === 'me'
                ? 'font-bold text-stone-900'
                : 'font-medium text-stone-400 hover:text-stone-600'
            }`}
          >
            <span className="relative">
              <User
                className={`h-[19px] w-[19px] ${
                  activeTab === 'me' ? 'stroke-[2.3] text-stone-900' : 'stroke-[1.7] text-stone-400'
                }`}
              />
              {!aiSettings.apiKey.trim() && (
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-1 h-2 w-2 rounded-full bg-[#D97745] ring-2 ring-white"
                />
              )}
            </span>
            <span>我的</span>
          </button>
        </div>
      </footer>

      {/* Quick Camera / Gallery Action Sheet */}
      {snapSheetOpen && (
        <div
          onClick={() => setSnapSheetOpen(false)}
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/30 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-2.5 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
          >
            {!aiSettings.apiKey.trim() && (
              <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 text-xs text-amber-600 shadow-lg">
                <span>尚未填 API Key，识图需先配置</span>
                <button
                  type="button"
                  onClick={() => {
                    setSnapSheetOpen(false);
                    setActiveTab('me');
                  }}
                  className="font-semibold text-[#007AFF]"
                >
                  去设置
                </button>
              </div>
            )}

            <div className="divide-y divide-zinc-100 overflow-hidden rounded-2xl bg-white/95 shadow-xl backdrop-blur-xl">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 py-4 text-base font-semibold text-[#007AFF] active:bg-zinc-50"
              >
                <Camera className="h-5 w-5" />
                <span>拍照识别</span>
              </button>

              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 py-4 text-base font-medium text-[#007AFF] active:bg-zinc-50"
              >
                <ImageIcon className="h-5 w-5" />
                <span>从相册选取</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSnapSheetOpen(false)}
              className="w-full rounded-2xl bg-white py-3.5 text-base font-semibold text-[#007AFF] shadow-lg active:bg-zinc-50"
            >
              取消
            </button>
          </div>
        </div>
      )}

      {capturedImages && (
        <SnapReviewModal
          images={capturedImages}
          aiSettings={aiSettings}
          selectedDate={selectedDate}
          onClose={() => setCapturedImages(null)}
          onSave={handleSaveFood}
          onOpenSettings={() => setActiveTab('me')}
        />
      )}

      <NutritionDetailModal
        isOpen={detailOpen}
        selectedDate={selectedDate}
        aiSettings={aiSettings}
        targets={targets}
        foodLogs={foodLogs}
        totalIntake={totals.totalIntake}
        totalBurn={totals.totalBurn}
        totalCarbs={totals.totalCarbs}
        totalProtein={totals.totalProtein}
        totalFat={totals.totalFat}
        totalFiber={totals.totalFiber}
        totalSugar={totals.totalSugar}
        totalSodium={totals.totalSodium}
        totalPotassium={totals.totalPotassium}
        waterMl={waterMl}
        onClose={() => setDetailOpen(false)}
        onSetWater={handleSetWater}
      />

      <EntryModal
        state={entryModal}
        selectedDate={selectedDate}
        weightKg={weightKg}
        onClose={() => setEntryModal(null)}
        onSaveFood={handleSaveFood}
        onSaveExercise={handleSaveExercise}
        onSaveWeight={handleSaveWeight}
        onTriggerAI={() => setSnapSheetOpen(true)}
      />
    </div>
  );
}
