import { useState, type ChangeEvent } from 'react';
import {
  Calculator,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  Upload,
  X,
} from 'lucide-react';
import type {
  ActivityLevel,
  AISettings,
  BackupPayload,
  Gender,
  GoalMode,
  MacroTargets,
  ProviderPresetId,
} from '../types';
import {
  PROVIDER_PRESETS,
  getTodayDateString,
  saveAISettings,
  saveMacroTargets,
  saveUserWeight,
} from '../lib/storage';
import { exportAllLogs, replaceAllLogs } from '../lib/db';
import { calculateTDEE } from '../lib/tdee';

interface SettingsModalProps {
  isOpen: boolean;
  initialSettings: AISettings;
  initialTargets: MacroTargets;
  initialWeightKg: number;
  onClose: () => void;
  onSave: (settings: AISettings, targets: MacroTargets, weightKg: number) => void;
  onRestored: () => void;
}

export function SettingsModal({
  isOpen,
  initialSettings,
  initialTargets,
  initialWeightKg,
  onClose,
  onSave,
  onRestored,
}: SettingsModalProps) {
  const [settings, setSettings] = useState<AISettings>(initialSettings);
  const [targets, setTargets] = useState<MacroTargets>(initialTargets);
  const [showKey, setShowKey] = useState(false);
  const [showTdee, setShowTdee] = useState(false);
  const [backupMsg, setBackupMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [gender, setGender] = useState<Gender>('male');
  const [age, setAge] = useState(26);
  const [heightCm, setHeightCm] = useState(175);
  const [weightKg, setWeightKg] = useState(initialWeightKg);
  const [activity, setActivity] = useState<ActivityLevel>('moderate');
  const [goal, setGoal] = useState<GoalMode>('cut');

  if (!isOpen) return null;

  const activePreset =
    PROVIDER_PRESETS.find((p) => p.id === settings.presetId) ?? PROVIDER_PRESETS[3];

  const tdeeResult = calculateTDEE({
    gender,
    age: Math.max(12, age || 25),
    heightCm: Math.max(100, heightCm || 170),
    weightKg: Math.max(30, weightKg || 65),
    activity,
    goal,
  });

  const handlePresetChange = (presetId: ProviderPresetId) => {
    const preset = PROVIDER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSettings((prev) => ({
      ...prev,
      presetId,
      baseUrl: preset.id === 'custom' ? prev.baseUrl : preset.baseUrl,
      model: preset.id === 'custom' ? prev.model : preset.defaultModel,
    }));
  };

  const handleApplyTdee = () => {
    setTargets(tdeeResult.targets);
    setShowTdee(false);
  };

  const handleSave = () => {
    const cleanedSettings: AISettings = {
      ...settings,
      baseUrl: settings.baseUrl.trim().replace(/\/+$/, ''),
      apiKey: settings.apiKey.trim(),
      model: settings.model.trim(),
    };
    const cleanedTargets: MacroTargets = {
      calories: Math.max(500, Math.round(Number(targets.calories) || 2000)),
      carbs: Math.max(0, Math.round(Number(targets.carbs) || 0)),
      protein: Math.max(0, Math.round(Number(targets.protein) || 0)),
      fat: Math.max(0, Math.round(Number(targets.fat) || 0)),
    };
    const cleanedWeight = Math.min(300, Math.max(30, Number(weightKg) || 68));
    saveAISettings(cleanedSettings);
    saveMacroTargets(cleanedTargets);
    saveUserWeight(cleanedWeight);
    onSave(cleanedSettings, cleanedTargets, cleanedWeight);
    onClose();
  };

  const handleExport = async () => {
    try {
      const { foodLogs, exerciseLogs, weightLogs } = await exportAllLogs();
      const payload: BackupPayload = {
        version: 1,
        exportedAt: new Date().toISOString(),
        settings,
        targets,
        foodLogs,
        exerciseLogs,
        weightLogs,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `calsnap-backup-${getTodayDateString()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupMsg({
        type: 'ok',
        text: `已导出 ${foodLogs.length} 条饮食与 ${exerciseLogs.length} 条运动记录`,
      });
    } catch {
      setBackupMsg({ type: 'err', text: '导出失败，请重试' });
    }
  };

  const handleImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<BackupPayload>;
      if (
        parsed.version !== 1 ||
        !Array.isArray(parsed.foodLogs) ||
        !Array.isArray(parsed.exerciseLogs)
      ) {
        setBackupMsg({ type: 'err', text: '备份文件格式无效' });
        return;
      }

      if (parsed.settings) {
        setSettings(parsed.settings);
        saveAISettings(parsed.settings);
      }
      if (parsed.targets) {
        setTargets(parsed.targets);
        saveMacroTargets(parsed.targets);
      }
      await replaceAllLogs(parsed.foodLogs, parsed.exerciseLogs, parsed.weightLogs ?? []);
      onRestored();
      setBackupMsg({
        type: 'ok',
        text: `已恢复 ${parsed.foodLogs.length} 条饮食与 ${parsed.exerciseLogs.length} 条运动记录`,
      });
    } catch {
      setBackupMsg({ type: 'err', text: '解析 JSON 失败，请检查文件' });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#F2F2F7] text-zinc-900">
      <div className="mx-auto flex h-full w-full max-w-md flex-col">
        <header className="flex items-center justify-between px-5 pt-[max(1rem,calc(0.5rem+env(safe-area-inset-top)))] pb-3">
          <h2 className="text-xl font-bold tracking-tight text-zinc-900">设置与目标</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭设置"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-200/80 text-zinc-600 transition active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-2 pb-6">
          {/* AI Config */}
          <section className="space-y-2">
            <h3 className="px-1 text-xs font-medium text-zinc-500">AI 识图接口（自带 Key）</h3>
            <div className="divide-y divide-zinc-100 overflow-hidden rounded-2xl bg-white">
              <label className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="shrink-0 text-sm text-zinc-600">服务商</span>
                <select
                  value={settings.presetId}
                  onChange={(e) => handlePresetChange(e.target.value as ProviderPresetId)}
                  className="max-w-[65%] text-right text-sm font-medium text-[#007AFF] outline-none"
                >
                  {PROVIDER_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="shrink-0 text-sm text-zinc-600">API Key</span>
                <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={settings.apiKey}
                    onChange={(e) => setSettings({ ...settings, apiKey: e.target.value })}
                    placeholder="粘贴你的 Key"
                    className="w-full text-right text-sm text-zinc-900 placeholder:text-zinc-300 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    className="shrink-0 text-zinc-400"
                    aria-label={showKey ? '隐藏 Key' : '显示 Key'}
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="shrink-0 text-sm text-zinc-600">Base URL</span>
                <input
                  type="url"
                  value={settings.baseUrl}
                  onChange={(e) => setSettings({ ...settings, baseUrl: e.target.value })}
                  placeholder="https://.../v1"
                  className="w-full text-right text-sm text-zinc-900 placeholder:text-zinc-300 outline-none"
                />
              </label>

              <label className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="shrink-0 text-sm text-zinc-600">视觉模型</span>
                <input
                  type="text"
                  value={settings.model}
                  onChange={(e) => setSettings({ ...settings, model: e.target.value })}
                  placeholder="gemini-2.5-flash"
                  className="w-full text-right text-sm text-zinc-900 placeholder:text-zinc-300 outline-none"
                />
              </label>
            </div>
            <p className="px-1 text-[11px] leading-relaxed text-zinc-400">
              {activePreset.hint}（Key 仅保存在本地浏览器）
            </p>
          </section>

          {/* Daily Targets + Weight + TDEE */}
          <section className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-medium text-zinc-500">每日营养目标与体重</h3>
              <button
                type="button"
                onClick={() => setShowTdee((v) => !v)}
                className="flex items-center gap-1 text-xs font-semibold text-[#007AFF] active:opacity-70"
              >
                <Calculator className="h-3.5 w-3.5" />
                <span>TDEE 计算器</span>
                {showTdee ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {showTdee && (
              <div className="space-y-3 rounded-2xl bg-white p-4">
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-zinc-400">性别</span>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value as Gender)}
                      className="w-full rounded-xl bg-[#F2F2F7] px-3 py-2 text-xs font-medium text-zinc-900 outline-none"
                    >
                      <option value="male">男</option>
                      <option value="female">女</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-zinc-400">年龄</span>
                    <input
                      type="number"
                      value={age}
                      onChange={(e) => setAge(Number(e.target.value))}
                      className="w-full rounded-xl bg-[#F2F2F7] px-3 py-2 text-xs font-medium text-zinc-900 outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-zinc-400">身高 (cm)</span>
                    <input
                      type="number"
                      value={heightCm}
                      onChange={(e) => setHeightCm(Number(e.target.value))}
                      className="w-full rounded-xl bg-[#F2F2F7] px-3 py-2 text-xs font-medium text-zinc-900 outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-zinc-400">体重 (kg)</span>
                    <input
                      type="number"
                      value={weightKg}
                      onChange={(e) => setWeightKg(Number(e.target.value))}
                      className="w-full rounded-xl bg-[#F2F2F7] px-3 py-2 text-xs font-medium text-zinc-900 outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-zinc-400">日常活动</span>
                    <select
                      value={activity}
                      onChange={(e) => setActivity(e.target.value as ActivityLevel)}
                      className="w-full rounded-xl bg-[#F2F2F7] px-3 py-2 text-xs font-medium text-zinc-900 outline-none"
                    >
                      <option value="sedentary">久坐少动</option>
                      <option value="light">轻度 (每周1-3练)</option>
                      <option value="moderate">中度 (每周3-5练)</option>
                      <option value="active">活跃 (每周6-7练)</option>
                      <option value="very_active">高强度运动</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-zinc-400">目标</span>
                    <select
                      value={goal}
                      onChange={(e) => setGoal(e.target.value as GoalMode)}
                      className="w-full rounded-xl bg-[#F2F2F7] px-3 py-2 text-xs font-medium text-zinc-900 outline-none"
                    >
                      <option value="cut">减脂 (-400 kcal)</option>
                      <option value="maintain">维持体重</option>
                      <option value="bulk">增肌 (+300 kcal)</option>
                    </select>
                  </label>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-[#F2F2F7] px-3 py-2 text-xs">
                  <span className="text-zinc-500">
                    BMR {tdeeResult.bmr} · TDEE {tdeeResult.tdee}
                  </span>
                  <span className="font-semibold text-[#34C759]">
                    建议 {tdeeResult.targets.calories} kcal
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleApplyTdee}
                  className="w-full rounded-xl bg-[#34C759]/12 py-2.5 text-xs font-semibold text-[#34C759] active:scale-[0.99]"
                >
                  应用计算结果到下方目标
                </button>
              </div>
            )}

            <div className="divide-y divide-zinc-100 overflow-hidden rounded-2xl bg-white">
              <label className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="text-sm text-zinc-600">当前体重 (kg)</span>
                <input
                  type="number"
                  value={weightKg}
                  onChange={(e) => setWeightKg(Number(e.target.value))}
                  className="w-24 text-right text-sm font-semibold tabular-nums text-zinc-900 outline-none"
                />
              </label>
              <label className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="text-sm text-zinc-600">每日热量 (kcal)</span>
                <input
                  type="number"
                  value={targets.calories}
                  onChange={(e) =>
                    setTargets({ ...targets, calories: Number(e.target.value) })
                  }
                  className="w-24 text-right text-sm font-semibold tabular-nums text-zinc-900 outline-none"
                />
              </label>
              <label className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="text-sm text-[#007AFF]">碳水化合物 (g)</span>
                <input
                  type="number"
                  value={targets.carbs}
                  onChange={(e) =>
                    setTargets({ ...targets, carbs: Number(e.target.value) })
                  }
                  className="w-24 text-right text-sm font-semibold tabular-nums text-zinc-900 outline-none"
                />
              </label>
              <label className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="text-sm text-[#AF52DE]">蛋白质 (g)</span>
                <input
                  type="number"
                  value={targets.protein}
                  onChange={(e) =>
                    setTargets({ ...targets, protein: Number(e.target.value) })
                  }
                  className="w-24 text-right text-sm font-semibold tabular-nums text-zinc-900 outline-none"
                />
              </label>
              <label className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="text-sm text-[#FF9500]">脂肪 (g)</span>
                <input
                  type="number"
                  value={targets.fat}
                  onChange={(e) =>
                    setTargets({ ...targets, fat: Number(e.target.value) })
                  }
                  className="w-24 text-right text-sm font-semibold tabular-nums text-zinc-900 outline-none"
                />
              </label>
            </div>
          </section>

          {/* Backup & Restore */}
          <section className="space-y-2">
            <h3 className="px-1 text-xs font-medium text-zinc-500">数据备份（纯本地存储）</h3>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleExport}
                className="flex items-center justify-center gap-1.5 rounded-2xl bg-white py-3 text-xs font-semibold text-[#007AFF] active:scale-95"
              >
                <Download className="h-4 w-4" />
                <span>导出 JSON</span>
              </button>
              <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-white py-3 text-xs font-semibold text-[#007AFF] active:scale-95">
                <Upload className="h-4 w-4" />
                <span>导入 JSON</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImport}
                  className="hidden"
                />
              </label>
            </div>
            {backupMsg && (
              <p
                className={`px-1 text-xs ${
                  backupMsg.type === 'ok' ? 'text-[#34C759]' : 'text-rose-500'
                }`}
              >
                {backupMsg.text}
              </p>
            )}
          </section>
        </div>

        <footer className="border-t border-black/[0.06] bg-white/80 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-md">
          <button
            type="button"
            onClick={handleSave}
            className="w-full rounded-2xl bg-[#007AFF] py-3.5 text-sm font-semibold text-white active:scale-[0.99]"
          >
            保存设置
          </button>
        </footer>
      </div>
    </div>
  );
}
