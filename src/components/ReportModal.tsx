import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Flame, X } from 'lucide-react';
import { getLogsInDateRange } from '../lib/db';
import { getTodayDateString } from '../lib/storage';
import type { ExerciseEntry, FoodEntry, MacroTargets } from '../types';

interface ReportModalProps {
  isOpen: boolean;
  targets: MacroTargets;
  onClose: () => void;
  onSelectDate: (date: string) => void;
}

interface DaySummary {
  ymd: string;
  intake: number;
  burn: number;
  net: number;
  hasLog: boolean;
  onTarget: boolean;
}

function formatYmd(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseYmd(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function getMondayOfWeek(ymd: string): Date {
  const dt = parseYmd(ymd);
  const day = dt.getDay(); // 0 Sun..6 Sat
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  return dt;
}

const WEEKDAYS_MON = ['一', '二', '三', '四', '五', '六', '日'];
const KCAL_PER_RICE_BOWL = 174; // 150g cooked rice

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

export function ReportModal({
  isOpen,
  targets,
  onClose,
  onSelectDate,
}: ReportModalProps) {
  const todayStr = getTodayDateString();
  const [tab, setTab] = useState<'week' | 'month'>('month');
  const [monthOffset, setMonthOffset] = useState(0);
  const [weekOffset, setWeekOffset] = useState(0);

  const [foodLogs, setFoodLogs] = useState<FoodEntry[]>([]);
  const [exerciseLogs, setExerciseLogs] = useState<ExerciseEntry[]>([]);
  const [exporting, setExporting] = useState(false);

  const period = useMemo(() => {
    if (tab === 'month') {
      const base = parseYmd(todayStr);
      const target = new Date(base.getFullYear(), base.getMonth() + monthOffset, 1);
      const year = target.getFullYear();
      const month = target.getMonth() + 1;
      const daysInMonth = new Date(year, month, 0).getDate();
      const start = formatYmd(new Date(year, month - 1, 1));
      const end = formatYmd(new Date(year, month - 1, daysInMonth));
      const firstWeekdayMon = (new Date(year, month - 1, 1).getDay() + 6) % 7; // 0=Mon..6=Sun
      return {
        label: `${year}年${month}月`,
        start,
        end,
        daysInMonth,
        firstWeekdayMon,
        year,
        month,
      };
    }

    const mon = getMondayOfWeek(todayStr);
    mon.setDate(mon.getDate() + weekOffset * 7);
    const sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    const start = formatYmd(mon);
    const end = formatYmd(sun);
    const label = `${mon.getMonth() + 1}/${mon.getDate()} - ${sun.getMonth() + 1}/${sun.getDate()}`;
    return {
      label,
      start,
      end,
      daysInMonth: 7,
      firstWeekdayMon: 0,
      year: mon.getFullYear(),
      month: mon.getMonth() + 1,
    };
  }, [tab, monthOffset, weekOffset, todayStr]);

  useEffect(() => {
    if (!isOpen) return;
    void getLogsInDateRange(period.start, period.end).then(({ foodLogs: f, exerciseLogs: e }) => {
      setFoodLogs(f);
      setExerciseLogs(e);
    });
  }, [isOpen, period.start, period.end]);

  const { dayMap, stats, daysList } = useMemo(() => {
    const map = new Map<string, DaySummary>();
    const list: DaySummary[] = [];

    const startDt = parseYmd(period.start);
    for (let i = 0; i < period.daysInMonth; i += 1) {
      const dt = new Date(startDt);
      dt.setDate(startDt.getDate() + i);
      const ymd = formatYmd(dt);
      const entry: DaySummary = {
        ymd,
        intake: 0,
        burn: 0,
        net: 0,
        hasLog: false,
        onTarget: false,
      };
      map.set(ymd, entry);
      list.push(entry);
    }

    for (const f of foodLogs) {
      const item = map.get(f.date);
      if (item) {
        item.intake += f.calories;
        item.hasLog = true;
      }
    }
    for (const e of exerciseLogs) {
      const item = map.get(e.date);
      if (item) {
        item.burn += e.calories;
        item.hasLog = true;
      }
    }

    let loggedDays = 0;
    let onTargetDays = 0;
    let totalNet = 0;
    let totalBurn = 0;

    for (const item of list) {
      item.net = item.intake - item.burn;
      item.onTarget = item.hasLog && item.net <= targets.calories;
      if (item.hasLog) {
        loggedDays += 1;
        totalNet += item.net;
        if (item.onTarget) onTargetDays += 1;
      }
      totalBurn += item.burn;
    }

    const avgNet = loggedDays > 0 ? Math.round(totalNet / loggedDays) : 0;
    const riceBowls = Math.round(totalBurn / KCAL_PER_RICE_BOWL);

    return {
      dayMap: map,
      daysList: list,
      stats: {
        loggedDays,
        onTargetDays,
        avgNet,
        totalBurn: Math.round(totalBurn),
        riceBowls,
      },
    };
  }, [period.start, period.daysInMonth, foodLogs, exerciseLogs, targets.calories]);

  if (!isOpen) return null;

  const canGoNext = tab === 'month' ? monthOffset < 0 : weekOffset < 0;

  const handleSaveCardImage = async () => {
    setExporting(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 750;
      canvas.height = 960;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Warm sand paper background
      ctx.fillStyle = '#F7F5F0';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Soft dawn glow
      const grad = ctx.createRadialGradient(375, 0, 20, 375, 0, 480);
      grad.addColorStop(0, 'rgba(217,119,69,0.12)');
      grad.addColorStop(1, 'rgba(247,245,240,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 750, 500);

      // Header
      ctx.fillStyle = '#78716C';
      ctx.font = '600 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(`拍卡 CalSnap · ${tab === 'month' ? '月度复盘' : '每周复盘'}`, 48, 72);

      ctx.fillStyle = '#1C1917';
      ctx.font = '700 44px system-ui, -apple-system, sans-serif';
      ctx.fillText(period.label, 48, 130);

      // White summary card
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, 44, 168, 662, 290, 32);
      ctx.fill();

      const metricItems = [
        { label: '打卡天数', val: `${stats.loggedDays} 天`, color: '#1C1917' },
        { label: '达标天数', val: `${stats.onTargetDays} 天`, color: '#234E3E' },
        { label: '日均净摄入', val: `${stats.avgNet} kcal`, color: '#5B8291' },
        { label: '累计运动消耗', val: `${stats.totalBurn} kcal`, color: '#D97745' },
      ];

      metricItems.forEach((m, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = 84 + col * 320;
        const y = 230 + row * 120;
        ctx.fillStyle = '#78716C';
        ctx.font = '500 20px system-ui, -apple-system, sans-serif';
        ctx.fillText(m.label, x, y);

        ctx.fillStyle = m.color;
        ctx.font = '700 38px system-ui, -apple-system, sans-serif';
        ctx.fillText(m.val, x, y + 48);
      });

      // Rice bowl equivalence pill
      ctx.fillStyle = '#F7F5F0';
      drawRoundedRect(ctx, 44, 484, 662, 74, 24);
      ctx.fill();
      ctx.fillStyle = '#234E3E';
      ctx.font = '600 24px system-ui, -apple-system, sans-serif';
      ctx.fillText(
        `累计运动消耗 ≈ 少吃了 ${stats.riceBowls} 碗米饭（150g/碗）`,
        84,
        529,
      );

      // Mini calendar / week dots card
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, 44, 584, 662, 300, 32);
      ctx.fill();

      ctx.fillStyle = '#78716C';
      ctx.font = '600 20px system-ui, -apple-system, sans-serif';
      ctx.fillText('每日记录足迹（深绿达标 · 焦糖略超）', 84, 634);

      if (tab === 'month') {
        const cellW = 78;
        const startX = 96;
        const startY = 670;
        daysList.forEach((d, idx) => {
          const pos = period.firstWeekdayMon + idx;
          const col = pos % 7;
          const row = Math.floor(pos / 7);
          const cx = startX + col * cellW;
          const cy = startY + row * 40;

          ctx.fillStyle = d.hasLog
            ? d.onTarget
              ? '#234E3E'
              : '#D97745'
            : '#E7E5E4';
          ctx.beginPath();
          ctx.arc(cx + 14, cy + 12, 13, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = d.hasLog ? '#FFFFFF' : '#A8A29E';
          ctx.font = '600 14px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(idx + 1), cx + 14, cy + 17);
          ctx.textAlign = 'left';
        });
      } else {
        daysList.forEach((d, idx) => {
          const y = 678 + idx * 28;
          ctx.fillStyle = '#57534E';
          ctx.font = '500 18px system-ui, -apple-system, sans-serif';
          ctx.fillText(`周${WEEKDAYS_MON[idx]} (${d.ymd.slice(5)})`, 84, y);
          ctx.fillStyle = d.hasLog
            ? d.onTarget
              ? '#234E3E'
              : '#D97745'
            : '#A8A29E';
          ctx.fillText(
            d.hasLog ? `净 ${Math.round(d.net)} kcal · 运动 -${Math.round(d.burn)}` : '未记录',
            260,
            y,
          );
        });
      }

      ctx.fillStyle = '#A8A29E';
      ctx.font = '500 18px system-ui, -apple-system, sans-serif';
      ctx.fillText('拍卡 CalSnap · 极简饮食与运动手账', 48, 926);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/png'),
      );
      if (!blob) return;

      const file = new File([blob], `calsnap-report-${period.start}.png`, {
        type: 'image/png',
      });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: `拍卡复盘 ${period.label}` });
        return;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `calsnap-report-${period.start}.png`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/25 backdrop-blur-xs sm:items-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] bg-[#F7F5F0] text-stone-900 shadow-2xl sm:rounded-[28px]"
      >
        {/* Top Switcher */}
        <div className="relative flex items-center justify-center px-5 pt-4 pb-3">
          <div className="inline-flex items-center rounded-full bg-[#ECE9E0] p-1">
            <button
              type="button"
              onClick={() => setTab('week')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                tab === 'week' ? 'bg-[#234E3E] text-white shadow-xs' : 'text-stone-600'
              }`}
            >
              周报
            </button>
            <button
              type="button"
              onClick={() => setTab('month')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                tab === 'month' ? 'bg-[#234E3E] text-white shadow-xs' : 'text-stone-600'
              }`}
            >
              月报
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭复盘"
            className="absolute right-4 flex h-8 w-8 items-center justify-center rounded-full bg-white text-stone-500 shadow-xs active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Period Nav */}
        <div className="flex items-center justify-between px-5 pb-3">
          <button
            type="button"
            aria-label="上一周期"
            onClick={() =>
              tab === 'month' ? setMonthOffset((v) => v - 1) : setWeekOffset((v) => v - 1)
            }
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-stone-600 active:scale-95"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <span className="text-sm font-bold text-stone-900">{period.label}</span>

          <button
            type="button"
            aria-label="下一周期"
            disabled={!canGoNext}
            onClick={() =>
              tab === 'month' ? setMonthOffset((v) => v + 1) : setWeekOffset((v) => v + 1)
            }
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-stone-600 active:scale-95 disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3.5 overflow-y-auto px-4 pb-4">
          {/* Summary Metrics Card */}
          <div className="rounded-[24px] bg-white p-4 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
            <div className="grid grid-cols-2 gap-3.5">
              <div className="rounded-2xl bg-[#F7F5F0] p-3">
                <p className="text-[11px] text-stone-500">打卡 / 达标</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-stone-900">
                  {stats.loggedDays}
                  <span className="text-xs font-normal text-stone-400"> 天</span>
                  <span className="mx-1 text-stone-300">·</span>
                  <span className="text-[#234E3E]">{stats.onTargetDays}</span>
                  <span className="text-xs font-normal text-stone-400"> 达标</span>
                </p>
              </div>

              <div className="rounded-2xl bg-[#F7F5F0] p-3">
                <p className="text-[11px] text-stone-500">日均净摄入</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-[#5B8291]">
                  {stats.avgNet}{' '}
                  <span className="text-xs font-normal text-stone-400">kcal</span>
                </p>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-2xl bg-[#FDF3EC] px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-[#D97745]" />
                <span className="text-xs font-medium text-stone-700">
                  累计运动 <strong className="tabular-nums text-[#D97745]">{stats.totalBurn}</strong> kcal
                </span>
              </div>
              <span className="text-xs font-semibold text-[#234E3E]">
                🍚 ≈ {stats.riceBowls} 碗米饭
              </span>
            </div>
          </div>

          {/* Calendar or Weekly Breakdown */}
          {tab === 'month' ? (
            <div className="rounded-[24px] bg-white p-4 shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              <div className="grid grid-cols-7 pb-2 text-center text-[11px] font-medium text-stone-400">
                {WEEKDAYS_MON.map((w) => (
                  <span key={w}>{w}</span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: period.firstWeekdayMon }).map((_, i) => (
                  <span key={`pad-${i}`} />
                ))}
                {daysList.map((d, idx) => {
                  const isFuture = d.ymd > todayStr;
                  return (
                    <button
                      key={d.ymd}
                      type="button"
                      disabled={isFuture}
                      onClick={() => {
                        onSelectDate(d.ymd);
                        onClose();
                      }}
                      className={`flex flex-col items-center justify-center rounded-xl py-1.5 transition ${
                        isFuture
                          ? 'opacity-30'
                          : 'active:scale-95 active:bg-[#F7F5F0]'
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                          d.hasLog
                            ? d.onTarget
                              ? 'bg-[#234E3E] text-white'
                              : 'bg-[#D97745] text-white'
                            : 'text-stone-700'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="mt-0.5 h-3 text-[9px] tabular-nums text-stone-400">
                        {d.burn > 0 ? `-${Math.round(d.burn)}` : d.hasLog ? `${Math.round(d.net)}` : ''}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center justify-center gap-4 border-t border-[#F1EFE9] pt-2.5 text-[11px] text-stone-400">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#234E3E]" /> 达标
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#D97745]" /> 略超
                </span>
                <span>点击日期可跳转查看</span>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[#F1EFE9] overflow-hidden rounded-[24px] bg-white shadow-[0_2px_12px_rgba(35,40,32,0.03)]">
              {daysList.map((d, idx) => {
                const isFuture = d.ymd > todayStr;
                const summary = dayMap.get(d.ymd);
                return (
                  <button
                    key={d.ymd}
                    type="button"
                    disabled={isFuture}
                    onClick={() => {
                      onSelectDate(d.ymd);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between px-4 py-3 text-left transition active:bg-[#F7F5F0] disabled:opacity-35"
                  >
                    <div>
                      <span className="text-sm font-semibold text-stone-900">
                        周{WEEKDAYS_MON[idx]}
                      </span>
                      <span className="ml-2 text-xs text-stone-400">
                        {d.ymd.slice(5)}
                      </span>
                    </div>

                    {summary?.hasLog ? (
                      <div className="text-right tabular-nums">
                        <span
                          className={`text-sm font-bold ${
                            summary.onTarget ? 'text-[#234E3E]' : 'text-[#D97745]'
                          }`}
                        >
                          净 {Math.round(summary.net)} kcal
                        </span>
                        {summary.burn > 0 && (
                          <span className="ml-2 text-xs text-[#D97745]">
                            运动 -{Math.round(summary.burn)}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-stone-300">未记录</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-stone-200/70 bg-white px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleSaveCardImage()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#234E3E] py-3.5 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>{exporting ? '生成中...' : '保存打卡卡片图'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
