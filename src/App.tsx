import { useCallback, useEffect, useMemo, useState } from 'react';
import { Camera, Flame, Plus, Settings } from 'lucide-react';
import { CalorieDashboard } from './components/CalorieDashboard';
import { DateNav } from './components/DateNav';
import { EntryModal, type EntryModalState } from './components/EntryModal';
import { LogList, type UnifiedLogItem } from './components/LogList';
import { SettingsModal } from './components/SettingsModal';
import {
  deleteExerciseLog,
  deleteFoodLog,
  getExerciseLogsByDate,
  getFoodLogsByDate,
  saveExerciseLog,
  saveFoodLog,
} from './lib/db';
import { getTodayDateString, loadAISettings, loadMacroTargets } from './lib/storage';
import type { AISettings, ExerciseEntry, FoodEntry, MacroTargets } from './types';

export default function App() {
  const [aiSettings, setAiSettings] = useState<AISettings>(() => loadAISettings());
  const [targets, setTargets] = useState<MacroTargets>(() => loadMacroTargets());
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayDateString());

  const [foodLogs, setFoodLogs] = useState<FoodEntry[]>([]);
  const [exerciseLogs, setExerciseLogs] = useState<ExerciseEntry[]>([]);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [entryModal, setEntryModal] = useState<EntryModalState>(null);
  const [toast, setToast] = useState<string | null>(null);

  const refreshLogs = useCallback(async (date: string) => {
    const [foods, exercises] = await Promise.all([
      getFoodLogsByDate(date),
      getExerciseLogsByDate(date),
    ]);
    setFoodLogs(foods);
    setExerciseLogs(exercises);
  }, []);

  useEffect(() => {
    void refreshLogs(selectedDate);
  }, [selectedDate, refreshLogs]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const totals = useMemo(() => {
    const totalIntake = foodLogs.reduce((sum, item) => sum + item.calories, 0);
    const totalCarbs = foodLogs.reduce((sum, item) => sum + item.carbs, 0);
    const totalProtein = foodLogs.reduce((sum, item) => sum + item.protein, 0);
    const totalFat = foodLogs.reduce((sum, item) => sum + item.fat, 0);
    const totalBurn = exerciseLogs.reduce((sum, item) => sum + item.calories, 0);
    return { totalIntake, totalBurn, totalCarbs, totalProtein, totalFat };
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
    await refreshLogs(selectedDate);
  };

  const handleDeleteFood = async (id: string) => {
    await deleteFoodLog(id);
    await refreshLogs(selectedDate);
  };

  const handleSaveExercise = async (entry: ExerciseEntry) => {
    await saveExerciseLog(entry);
    await refreshLogs(selectedDate);
  };

  const handleDeleteExercise = async (id: string) => {
    await deleteExerciseLog(id);
    await refreshLogs(selectedDate);
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-zinc-950 text-zinc-50">
      <header className="flex items-center justify-between px-5 pt-4 pb-2">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">拍卡 CalSnap</h1>
          <p className="text-xs text-zinc-400">
            {aiSettings.apiKey ? `AI 已就绪 · ${aiSettings.model}` : '未配置 API Key'}
          </p>
        </div>
        <button
          type="button"
          aria-label="设置"
          onClick={() => setSettingsOpen(true)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-900 text-zinc-300 transition active:scale-95"
        >
          <Settings className="h-5 w-5" />
        </button>
      </header>

      <main className="flex-1 space-y-4 px-5 pt-2 pb-28">
        <DateNav selectedDate={selectedDate} onChangeDate={setSelectedDate} />

        <CalorieDashboard
          targets={targets}
          totalIntake={totals.totalIntake}
          totalBurn={totals.totalBurn}
          totalCarbs={totals.totalCarbs}
          totalProtein={totals.totalProtein}
          totalFat={totals.totalFat}
        />

        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-medium tracking-wide text-zinc-400">
              今日流水 ({unifiedLogs.length})
            </h2>
          </div>

          <LogList
            items={unifiedLogs}
            onEditFood={(entry) => setEntryModal({ mode: 'food', initial: entry })}
            onDeleteFood={(id) => void handleDeleteFood(id)}
            onEditExercise={(entry) => setEntryModal({ mode: 'exercise', initial: entry })}
            onDeleteExercise={(id) => void handleDeleteExercise(id)}
          />
        </div>
      </main>

      {toast && (
        <div className="fixed bottom-24 left-1/2 z-40 -translate-x-1/2 rounded-full border border-zinc-700 bg-zinc-900/95 px-4 py-2 text-xs text-zinc-100 shadow-lg">
          {toast}
        </div>
      )}

      <footer className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md bg-gradient-to-t from-zinc-950 via-zinc-950/95 to-transparent px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setEntryModal({ mode: 'food' })}
            className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900 text-xs font-medium text-zinc-200 transition active:scale-95"
          >
            <Plus className="h-4 w-4 text-emerald-400" />
            <span>手动</span>
          </button>

          <button
            type="button"
            onClick={() => setToast('Step 4 将接入相机拍照与多模态 AI 识图')}
            className="flex h-14 items-center gap-2 rounded-full bg-emerald-500 px-6 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/25 transition active:scale-95"
          >
            <Camera className="h-5 w-5" />
            <span>拍照记一餐</span>
          </button>

          <button
            type="button"
            onClick={() => setEntryModal({ mode: 'exercise' })}
            className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900 text-xs font-medium text-zinc-200 transition active:scale-95"
          >
            <Flame className="h-4 w-4 text-cyan-400" />
            <span>运动</span>
          </button>
        </div>
      </footer>

      {settingsOpen && (
        <SettingsModal
          isOpen={settingsOpen}
          initialSettings={aiSettings}
          initialTargets={targets}
          onClose={() => setSettingsOpen(false)}
          onSave={(nextSettings, nextTargets) => {
            setAiSettings(nextSettings);
            setTargets(nextTargets);
          }}
          onRestored={() => {
            setAiSettings(loadAISettings());
            setTargets(loadMacroTargets());
            void refreshLogs(selectedDate);
          }}
        />
      )}

      <EntryModal
        state={entryModal}
        selectedDate={selectedDate}
        onClose={() => setEntryModal(null)}
        onSaveFood={handleSaveFood}
        onSaveExercise={handleSaveExercise}
      />
    </div>
  );
}
