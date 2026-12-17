import { useState } from 'react';
import { Camera, Settings } from 'lucide-react';
import { SettingsModal } from './components/SettingsModal';
import { loadAISettings, loadMacroTargets } from './lib/storage';
import type { AISettings, MacroTargets } from './types';

export default function App() {
  const [aiSettings, setAiSettings] = useState<AISettings>(() => loadAISettings());
  const [targets, setTargets] = useState<MacroTargets>(() => loadMacroTargets());
  const [settingsOpen, setSettingsOpen] = useState(false);

  const hasApiKey = aiSettings.apiKey.trim().length > 0;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-zinc-950 text-zinc-50">
      <header className="flex items-center justify-between px-5 pt-4 pb-2">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">拍卡 CalSnap</h1>
          <p className="text-xs text-zinc-400">极简 AI 热量与营养记录</p>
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

      <main className="flex flex-1 flex-col justify-center gap-4 px-5">
        <div className="rounded-3xl border border-zinc-800/80 bg-zinc-900/60 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-400">每日目标</span>
            <span className="text-sm font-semibold text-emerald-400">
              {targets.calories} kcal
            </span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-xl bg-zinc-950/80 py-2">
              <div className="text-zinc-400">碳水</div>
              <div className="mt-0.5 font-semibold">{targets.carbs}g</div>
            </div>
            <div className="rounded-xl bg-zinc-950/80 py-2">
              <div className="text-zinc-400">蛋白</div>
              <div className="mt-0.5 font-semibold">{targets.protein}g</div>
            </div>
            <div className="rounded-xl bg-zinc-950/80 py-2">
              <div className="text-zinc-400">脂肪</div>
              <div className="mt-0.5 font-semibold">{targets.fat}g</div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 px-4 py-3 text-left text-xs transition active:scale-[0.99]"
        >
          <span className="text-zinc-400">AI 识图状态：</span>
          {hasApiKey ? (
            <span className="font-medium text-emerald-400">
              已配置（{aiSettings.model || '未填模型'}）
            </span>
          ) : (
            <span className="font-medium text-amber-400">
              尚未填写 API Key，点此前往设置
            </span>
          )}
        </button>
      </main>

      <footer className="sticky bottom-0 flex justify-center bg-gradient-to-t from-zinc-950 via-zinc-950/95 to-transparent px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          className="flex h-14 items-center gap-2.5 rounded-full bg-emerald-500 px-7 font-semibold text-zinc-950 shadow-lg shadow-emerald-500/25 transition active:scale-95"
        >
          <Camera className="h-5 w-5" />
          <span>拍照记一餐</span>
        </button>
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
          }}
        />
      )}
    </div>
  );
}
