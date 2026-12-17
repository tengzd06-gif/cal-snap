import { useEffect, useState, type ChangeEvent } from 'react';
import {
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Database,
  Download,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  Sparkles,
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
import { testAIConnection } from '../lib/ai';
import { exportAllLogs, replaceAllLogs } from '../lib/db';
import {
  PROVIDER_PRESETS,
  getTodayDateString,
  saveAISettings,
  saveMacroTargets,
  saveUserWeight,
} from '../lib/storage';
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

  // Default collapsed if user already has an API key configured
  const [aiExpanded, setAiExpanded] = useState(() => !initialSettings.apiKey.trim());
  const [showTdee, setShowTdee] = useState(false);

  // Connection test state
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);

  // Local data counts
  const [logCounts, setLogCounts] = useState({ food: 0, exercise: 0, weight: 0 });
  const [backupMsg, setBackupMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [gender, setGender] = useState<Gender>('male');
  const [age, setAge] = useState(26);
  const [heightCm, setHeightCm] = useState(175);
  const [weightKg, setWeightKg] = useState(initialWeightKg);
  const [activity, setActivity] = useState<ActivityLevel>('moderate');
  const [goal, setGoal] = useState<GoalMode>('cut');

  useEffect(() => {
    if (!isOpen) return;
    void exportAllLogs().then(({ foodLogs, exerciseLogs, weightLogs }) => {
      setLogCounts({
        food: foodLogs.length,
        exercise: exerciseLogs.length,
        weight: weightLogs.length,
      });
    });
  }, [isOpen]);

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

  // Compute macro calorie split percentages for visual ratio bar
  const totalMacroKcal = Math.max(
    1,
    targets.carbs * 4 + targets.protein * 4 + targets.fat * 9,
  );
  const carbsPct = Math.round(((targets.carbs * 4) / totalMacroKcal) * 100);
  const proteinPct = Math.round(((targets.protein * 4) / totalMacroKcal) * 100);
  const fatPct = Math.max(0, 100 - carbsPct - proteinPct);

  const hasApiKey = settings.apiKey.trim().length > 0;

  const handlePresetChange = (presetId: ProviderPresetId) => {
    const preset = PROVIDER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setTestResult(null);
    setSettings((prev) => ({
      ...prev,
      presetId,
      baseUrl: preset.id === 'custom' ? prev.baseUrl : preset.baseUrl,
      model: preset.id === 'custom' ? prev.model : preset.defaultModel,
    }));
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const msg = await testAIConnection(settings);
      setTestResult({ ok: true, text: msg });
    } catch (err) {
      setTestResult({
        ok: false,
        text: err instanceof Error ? err.message : '连接失败',
      });
    } finally {
      setTesting(false);
    }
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
        text: `已导出 ${foodLogs.length} 条饮食、${exerciseLogs.length} 条运动与 ${weightLogs.length} 条体重`,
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
      setLogCounts({
        food: parsed.foodLogs.length,
        exercise: parsed.exerciseLogs.length,
        weight: parsed.weightLogs?.length ?? 0,
      });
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
    <div className="fixed inset-0 z-50 flex flex-col bg-[#F7F5F0] text-stone-900">
      <div className="mx-auto flex h-full w-full max-w-md flex-col">
        <header className="flex items-center justify-between px-5 pt-[max(1rem,calc(0.5rem+env(safe-area-inset-top)))] pb-3">
          <div>
            <p className="text-[11px] font-medium text-stone-400">个人档案与偏好</p>
            <h2 className="text-xl font-bold tracking-tight text-stone-900">我的与设置</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭设置"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-stone-500 shadow-[0_1px_6px_rgba(35,40,32,0.05)] transition active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-2 pb-6">
          {/* 1. Personal Health Profile & Macro Targets Card */}
          <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_16px_rgba(35,40,32,0.035)]">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-stone-400">每日目标预算</p>
                <div className="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-2xl font-bold text-[#234E3E]">
                    {targets.calories}
                  </span>
                  <span className="text-xs text-stone-400">kcal</span>
                  <span className="mx-1 text-stone-200">·</span>
                  <span className="text-sm font-semibold text-stone-700">{weightKg} kg</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowTdee((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full bg-[#F7F5F0] px-3 py-1.5 text-xs font-semibold text-[#234E3E] transition active:scale-95"
              >
                <Calculator className="h-3.5 w-3.5" />
                <span>TDEE 推算</span>
                {showTdee ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {/* Visual Macro Split Ratio Bar */}
            <div className="mt-3.5 space-y-1.5">
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#F1EFE9]">
                <div className="bg-[#5B8291]" style={{ width: `${carbsPct}%` }} />
                <div className="bg-[#234E3E]" style={{ width: `${proteinPct}%` }} />
                <div className="bg-[#D97745]" style={{ width: `${fatPct}%` }} />
              </div>
              <div className="flex items-center justify-between text-[11px] text-stone-500 tabular-nums">
                <span className="text-[#5B8291]">碳水 {carbsPct}%</span>
                <span className="text-[#234E3E]">蛋白 {proteinPct}%</span>
                <span className="text-[#D97745]">脂肪 {fatPct}%</span>
              </div>
            </div>

            {showTdee && (
              <div className="mt-4 space-y-3 rounded-2xl bg-[#F7F5F0] p-3.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-stone-500">性别</span>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value as Gender)}
                      className="w-full rounded-xl bg-white px-3 py-2 text-xs font-medium text-stone-900 outline-none"
                    >
                      <option value="male">男</option>
                      <option value="female">女</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-stone-500">年龄</span>
                    <input
                      type="number"
                      value={age}
                      onChange={(e) => setAge(Number(e.target.value))}
                      className="w-full rounded-xl bg-white px-3 py-2 text-xs font-medium text-stone-900 outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-stone-500">身高 (cm)</span>
                    <input
                      type="number"
                      value={heightCm}
                      onChange={(e) => setHeightCm(Number(e.target.value))}
                      className="w-full rounded-xl bg-white px-3 py-2 text-xs font-medium text-stone-900 outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-stone-500">体重 (kg)</span>
                    <input
                      type="number"
                      value={weightKg}
                      onChange={(e) => setWeightKg(Number(e.target.value))}
                      className="w-full rounded-xl bg-white px-3 py-2 text-xs font-medium text-stone-900 outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-stone-500">日常活动</span>
                    <select
                      value={activity}
                      onChange={(e) => setActivity(e.target.value as ActivityLevel)}
                      className="w-full rounded-xl bg-white px-3 py-2 text-xs font-medium text-stone-900 outline-none"
                    >
                      <option value="sedentary">久坐少动</option>
                      <option value="light">轻度 (每周1-3练)</option>
                      <option value="moderate">中度 (每周3-5练)</option>
                      <option value="active">活跃 (每周6-7练)</option>
                      <option value="very_active">高强度运动</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-stone-500">目标</span>
                    <select
                      value={goal}
                      onChange={(e) => setGoal(e.target.value as GoalMode)}
                      className="w-full rounded-xl bg-white px-3 py-2 text-xs font-medium text-stone-900 outline-none"
                    >
                      <option value="cut">减脂 (-400 kcal)</option>
                      <option value="maintain">维持体重</option>
                      <option value="bulk">增肌 (+300 kcal)</option>
                    </select>
                  </label>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs">
                  <span className="text-stone-500">
                    BMR {tdeeResult.bmr} · TDEE {tdeeResult.tdee}
                  </span>
                  <span className="font-semibold text-[#234E3E]">
                    建议 {tdeeResult.targets.calories} kcal
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleApplyTdee}
                  className="w-full rounded-xl bg-[#234E3E] py-2.5 text-xs font-semibold text-white active:scale-[0.99]"
                >
                  应用到下方目标
                </button>
              </div>
            )}

            <div className="mt-4 divide-y divide-[#F1EFE9] border-t border-[#F1EFE9]">
              <label className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-xs text-stone-500">当前体重 (kg)</span>
                <input
                  type="number"
                  step="0.1"
                  value={weightKg}
                  onChange={(e) => setWeightKg(Number(e.target.value))}
                  className="w-24 text-right text-sm font-semibold tabular-nums text-stone-900 outline-none"
                />
              </label>
              <label className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-xs text-stone-500">每日热量 (kcal)</span>
                <input
                  type="number"
                  value={targets.calories}
                  onChange={(e) =>
                    setTargets({ ...targets, calories: Number(e.target.value) })
                  }
                  className="w-24 text-right text-sm font-semibold tabular-nums text-stone-900 outline-none"
                />
              </label>
              <div className="grid grid-cols-3 gap-2 pt-3">
                <label className="rounded-xl bg-[#F7F5F0] px-3 py-2">
                  <span className="block text-[10px] font-semibold text-[#5B8291]">
                    碳水 (g)
                  </span>
                  <input
                    type="number"
                    value={targets.carbs}
                    onChange={(e) =>
                      setTargets({ ...targets, carbs: Number(e.target.value) })
                    }
                    className="mt-0.5 w-full bg-transparent text-sm font-bold tabular-nums text-stone-900 outline-none"
                  />
                </label>
                <label className="rounded-xl bg-[#F7F5F0] px-3 py-2">
                  <span className="block text-[10px] font-semibold text-[#234E3E]">
                    蛋白 (g)
                  </span>
                  <input
                    type="number"
                    value={targets.protein}
                    onChange={(e) =>
                      setTargets({ ...targets, protein: Number(e.target.value) })
                    }
                    className="mt-0.5 w-full bg-transparent text-sm font-bold tabular-nums text-stone-900 outline-none"
                  />
                </label>
                <label className="rounded-xl bg-[#F7F5F0] px-3 py-2">
                  <span className="block text-[10px] font-semibold text-[#D97745]">
                    脂肪 (g)
                  </span>
                  <input
                    type="number"
                    value={targets.fat}
                    onChange={(e) =>
                      setTargets({ ...targets, fat: Number(e.target.value) })
                    }
                    className="mt-0.5 w-full bg-transparent text-sm font-bold tabular-nums text-stone-900 outline-none"
                  />
                </label>
              </div>
            </div>
          </section>

          {/* 2. Collapsible AI Engine Card (Hidden Key by default) */}
          <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_16px_rgba(35,40,32,0.035)]">
            <button
              type="button"
              onClick={() => setAiExpanded((v) => !v)}
              className="flex w-full items-center justify-between text-left"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EEF4F1] text-[#234E3E]">
                  <Cpu className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-stone-900">
                      AI 识图引擎
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        hasApiKey
                          ? 'bg-[#EEF4F1] text-[#234E3E]'
                          : 'bg-[#FDF3EC] text-[#D97745]'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          hasApiKey ? 'bg-[#234E3E]' : 'bg-[#D97745]'
                        }`}
                      />
                      {hasApiKey ? '已就绪' : '待配置'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-stone-400">
                    {hasApiKey
                      ? `${settings.model || '未填模型'} · 点击展开修改`
                      : '填入你自己的 API Key 即可开启拍照识图'}
                  </p>
                </div>
              </div>
              {aiExpanded ? (
                <ChevronUp className="h-4 w-4 text-stone-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-stone-400" />
              )}
            </button>

            {aiExpanded && (
              <div className="mt-4 space-y-3 border-t border-[#F1EFE9] pt-3.5">
                <label className="flex items-center justify-between gap-3 rounded-xl bg-[#F7F5F0] px-3.5 py-2.5">
                  <span className="shrink-0 text-xs text-stone-500">服务商</span>
                  <select
                    value={settings.presetId}
                    onChange={(e) => handlePresetChange(e.target.value as ProviderPresetId)}
                    className="max-w-[68%] bg-transparent text-right text-xs font-semibold text-[#234E3E] outline-none"
                  >
                    {PROVIDER_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F7F5F0] px-3.5 py-2.5">
                  <span className="shrink-0 text-xs text-stone-500">API Key</span>
                  <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
                    <input
                      type={showKey ? 'text' : 'password'}
                      value={settings.apiKey}
                      onChange={(e) => {
                        setTestResult(null);
                        setSettings({ ...settings, apiKey: e.target.value });
                      }}
                      placeholder="粘贴你的 Key"
                      className="w-full bg-transparent text-right text-xs text-stone-900 placeholder:text-stone-400 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      className="shrink-0 text-stone-400"
                      aria-label={showKey ? '隐藏 Key' : '显示 Key'}
                    >
                      {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <label className="flex items-center justify-between gap-3 rounded-xl bg-[#F7F5F0] px-3.5 py-2.5">
                  <span className="shrink-0 text-xs text-stone-500">Base URL</span>
                  <input
                    type="url"
                    value={settings.baseUrl}
                    onChange={(e) => {
                      setTestResult(null);
                      setSettings({ ...settings, baseUrl: e.target.value });
                    }}
                    placeholder="https://.../v1"
                    className="w-full bg-transparent text-right text-xs text-stone-900 placeholder:text-stone-400 outline-none"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 rounded-xl bg-[#F7F5F0] px-3.5 py-2.5">
                  <span className="shrink-0 text-xs text-stone-500">视觉模型</span>
                  <input
                    type="text"
                    value={settings.model}
                    onChange={(e) => {
                      setTestResult(null);
                      setSettings({ ...settings, model: e.target.value });
                    }}
                    placeholder="gemini-2.5-flash"
                    className="w-full bg-transparent text-right text-xs text-stone-900 placeholder:text-stone-400 outline-none"
                  />
                </label>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <p className="text-[11px] leading-relaxed text-stone-400">
                    {activePreset.hint}
                  </p>
                  <button
                    type="button"
                    disabled={testing}
                    onClick={() => void handleTestConnection()}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#EEF4F1] px-3 py-2 text-xs font-semibold text-[#234E3E] transition active:scale-95 disabled:opacity-50"
                  >
                    {testing ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>测试中</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>测试连接</span>
                      </>
                    )}
                  </button>
                </div>

                {testResult && (
                  <p
                    className={`flex items-center gap-1.5 text-xs font-medium ${
                      testResult.ok ? 'text-[#234E3E]' : 'text-[#C85A32]'
                    }`}
                  >
                    {testResult.ok && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                    <span>{testResult.text}</span>
                  </p>
                )}
              </div>
            )}
          </section>

          {/* 3. Local Data Assets & Backup Card */}
          <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_16px_rgba(35,40,32,0.035)] space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F7F5F0] text-stone-700">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-stone-900">本地数据资产</h3>
                <p className="text-xs text-stone-400 tabular-nums">
                  已保存 {logCounts.food} 条饮食 · {logCounts.exercise} 条运动 ·{' '}
                  {logCounts.weight} 条体重
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExport}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-[#F7F5F0] py-2.5 text-xs font-semibold text-[#234E3E] active:scale-95"
              >
                <Download className="h-4 w-4" />
                <span>导出 JSON</span>
              </button>
              <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#F7F5F0] py-2.5 text-xs font-semibold text-[#234E3E] active:scale-95">
                <Upload className="h-4 w-4" />
                <span>导入恢复</span>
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
                className={`text-xs ${
                  backupMsg.type === 'ok' ? 'text-[#234E3E]' : 'text-[#C85A32]'
                }`}
              >
                {backupMsg.text}
              </p>
            )}
          </section>

          {/* 4. About CalSnap Card */}
          <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_16px_rgba(35,40,32,0.035)]">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FDF3EC] text-[#D97745]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-stone-900">
                  关于拍卡 CalSnap · v1.2
                </h3>
                <p className="text-xs leading-relaxed text-stone-500">
                  纯前端零后端架构，所有饮食记录、照片缩略图与 API Key 均保存在当前设备本地，不经过任何第三方中转服务器。
                </p>
              </div>
            </div>
          </section>
        </div>

        <footer className="border-t border-stone-200/70 bg-white px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={handleSave}
            className="w-full rounded-2xl bg-[#234E3E] py-3.5 text-sm font-semibold text-white transition active:scale-[0.99]"
          >
            保存设置
          </button>
        </footer>
      </div>
    </div>
  );
}
