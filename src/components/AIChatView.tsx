import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, Brain, ChevronLeft, RotateCcw, Sparkles } from 'lucide-react';
import { streamAIChat } from '../lib/ai';
import {
  buildSharedAIContext,
  loadAIChatHistory,
  saveAIChatHistory,
  type AIChatMessage,
} from '../lib/aiContext';
import type { AISettings, ExerciseEntry, FoodEntry, MacroTargets } from '../types';
import { EdgeSwipeBack } from './EdgeSwipeBack';
import { MarkdownText } from './MarkdownText';

interface AIChatViewProps {
  selectedDate: string;
  weightKg: number;
  targets: MacroTargets;
  foodLogs: FoodEntry[];
  exerciseLogs: ExerciseEntry[];
  waterMl: number;
  aiSettings: AISettings;
  onBack: () => void;
  onOpenAISettings: () => void;
}

const QUICK_PROMPTS = [
  '结合我今天的剩余额度，晚上吃什么合适？',
  '按我设定的目标，点评今天吃得均衡吗？',
  '外卖/食堂怎么点能补够今天剩余蛋白？',
  '我今天需要加练或补充喝水吗？',
];

export function AIChatView({
  selectedDate,
  weightKg,
  targets,
  foodLogs,
  exerciseLogs,
  waterMl,
  aiSettings,
  onBack,
  onOpenAISettings,
}: AIChatViewProps) {
  const [messages, setMessages] = useState<AIChatMessage[]>(() => loadAIChatHistory());
  const [input, setInput] = useState('');
  const [useSharedContext, setUseSharedContext] = useState(true);
  const [thinkingMode, setThinkingMode] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const listRef = useRef<HTMLDivElement>(null);
  const autoFollowRef = useRef(true);

  const sharedContext = useMemo(
    () =>
      buildSharedAIContext({
        date: selectedDate,
        weightKg,
        targets,
        foodLogs,
        exerciseLogs,
        waterMl,
      }),
    [selectedDate, weightKg, targets, foodLogs, exerciseLogs, waterMl],
  );

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    saveAIChatHistory(messages);
  }, [messages]);

  useEffect(() => {
    const el = listRef.current;
    if (!el || !autoFollowRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, streaming]);

  const handleListScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    autoFollowRef.current = distanceFromBottom < 64;
  };

  const sendPrompt = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || streaming) return;

    setErrorMsg(null);
    const userMsg: AIChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: Date.now(),
    };
    const assistantId = `a-${Date.now() + 1}`;
    const placeholderMsg: AIChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      createdAt: Date.now() + 1,
    };

    const nextHistory = [...messages, userMsg];
    autoFollowRef.current = true;
    setMessages([...nextHistory, placeholderMsg]);
    setInput('');
    setStreaming(true);

    try {
      await streamAIChat(
        nextHistory.map((m) => ({ role: m.role, content: m.content })),
        useSharedContext ? sharedContext.text : null,
        aiSettings,
        (accumulated) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, content: accumulated } : m)),
          );
        },
        thinkingMode,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI 回复失败，请稍后重试';
      setErrorMsg(msg);
      setMessages((prev) => prev.filter((m) => m.id !== assistantId || m.content.length > 0));
    } finally {
      setStreaming(false);
    }
  };

  const handleReset = () => {
    if (streaming) return;
    setMessages([]);
    setErrorMsg(null);
  };

  const hasApiKey = Boolean(aiSettings.apiKey.trim());

  return (
    <EdgeSwipeBack
      onBack={onBack}
      className="fixed inset-0 z-50 mx-auto flex h-dvh max-w-md flex-col overflow-hidden bg-[#EDEDED] text-stone-900"
    >
      {/* WeChat-style Top Header */}
      <header className="border-b border-[#E0E0E0] bg-[#EDEDED]/95 px-4 pt-[max(0.875rem,calc(0.5rem+env(safe-area-inset-top)))] pb-2.5 backdrop-blur-md">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-0.5 rounded-full py-1 pr-2 text-sm font-semibold text-stone-800 active:opacity-60"
          >
            <ChevronLeft className="h-5 w-5" />
            <span>返回</span>
          </button>

          <div className="flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-[#234E3E]" />
            <h1 className="text-[15px] font-bold text-stone-900">问 AI 营养助手</h1>
          </div>

          <button
            type="button"
            disabled={streaming || messages.length === 0}
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-600 shadow-2xs transition active:scale-95 disabled:opacity-40"
          >
            <RotateCcw className="h-3 w-3" />
            <span>新对话</span>
          </button>
        </div>

        {/* Shared Context Indicator */}
        <button
          type="button"
          onClick={() => setUseSharedContext((v) => !v)}
          className="mt-2 flex w-full items-center justify-between rounded-xl border border-[#E5E5E5] bg-white px-3 py-1.5 text-left text-[11px] transition active:opacity-80"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                useSharedContext ? 'bg-[#234E3E]' : 'bg-stone-300'
              }`}
            />
            <span className="font-semibold text-stone-700">
              {useSharedContext ? '已共享全站记忆' : '未携带个人数据'}
            </span>
            {useSharedContext && (
              <span className="truncate text-[10px] text-stone-400">
                {sharedContext.badges.join(' · ')}
              </span>
            )}
          </div>
          <span className="shrink-0 text-[10px] font-semibold text-[#234E3E]">
            {useSharedContext ? '已开启' : '开启'}
          </span>
        </button>
      </header>

      {/* Message List */}
      <div
        ref={listRef}
        onScroll={handleListScroll}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain touch-pan-y px-4 py-4 [-webkit-overflow-scrolling:touch]"
      >
        {!hasApiKey && (
          <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4 text-xs leading-relaxed text-stone-600">
            <p className="font-bold text-stone-900">尚未配置 AI API Key</p>
            <p className="mt-1 text-stone-500">
              配置后即可结合你的今日热量、目标规划与饮食方案直接提问。
            </p>
            <button
              type="button"
              onClick={onOpenAISettings}
              className="mt-2.5 rounded-xl bg-[#234E3E] px-3 py-1.5 text-[11px] font-semibold text-white active:scale-95"
            >
              去设置 API Key
            </button>
          </div>
        )}

        {messages.length === 0 ? (
          <div className="space-y-4 pt-4">
            <div className="rounded-[22px] border border-[#E5E5E5] bg-white p-4 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
              <p className="text-xs font-bold text-stone-900">
                我已经同步了你的今日数据与目标
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-stone-500">
                不用重新报体重和餐单，直接点下面的问题或打字提问，我会直接按你今天的实际情况给你建议：
              </p>
            </div>

            <div className="space-y-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={!hasApiKey || streaming}
                  onClick={() => void sendPrompt(q)}
                  className="flex w-full items-center justify-between rounded-2xl border border-[#E5E5E5] bg-white px-4 py-3 text-left text-xs font-medium text-stone-800 shadow-[0_1px_4px_rgba(0,0,0,0.02)] transition active:scale-[0.99] disabled:opacity-50"
                >
                  <span>{q}</span>
                  <ArrowUp className="h-3.5 w-3.5 shrink-0 rotate-45 text-stone-400" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[14px] leading-relaxed ${
                    isUser
                      ? 'rounded-br-md bg-[#234E3E] whitespace-pre-wrap text-white'
                      : 'rounded-bl-md border border-[#E5E5E5] bg-white text-stone-800 shadow-[0_1px_4px_rgba(0,0,0,0.025)]'
                  }`}
                >
                  {msg.content ? (
                    isUser ? (
                      msg.content
                    ) : (
                      <MarkdownText text={msg.content} />
                    )
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs text-stone-400">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#234E3E]" />
                      <span>正在思考中...</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}

        {errorMsg && (
          <div className="rounded-2xl border border-[#F5D3C6] bg-[#FDF1EC] px-3.5 py-2.5 text-xs text-[#C85A32]">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Bottom Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendPrompt(input);
        }}
        className="border-t border-[#E0E0E0] bg-[#F7F7F7] px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="mb-2 flex items-center justify-between px-0.5">
          <button
            type="button"
            disabled={streaming}
            onClick={() => setThinkingMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition active:scale-95 disabled:opacity-50 ${
              thinkingMode
                ? 'border-[#234E3E]/30 bg-[#EEF4F1] text-[#234E3E]'
                : 'border-[#E5E5E5] bg-white text-stone-500'
            }`}
          >
            <Brain className="h-3.5 w-3.5" />
            <span>深度思考 {thinkingMode ? '已开启' : '关闭'}</span>
          </button>
          <span className="text-[10px] text-stone-400">
            {thinkingMode ? '深度推演 · 耗时略长' : '极速直答 · 省额度'}
          </span>
        </div>

        <div className="flex items-end gap-2">
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendPrompt(input);
              }
            }}
            placeholder={hasApiKey ? '问问营养师：比如晚上吃什么、怎么练...' : '请先配置 API Key'}
            disabled={!hasApiKey || streaming}
            className="max-h-28 min-h-[40px] flex-1 resize-none rounded-2xl border border-[#E5E5E5] bg-white px-3.5 py-2.5 text-[13px] text-stone-900 outline-none placeholder:text-stone-400 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!hasApiKey || streaming || !input.trim()}
            aria-label="发送"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#234E3E] text-white transition active:scale-95 disabled:bg-stone-300"
          >
            <ArrowUp className="h-4.5 w-4.5 stroke-[2.4]" />
          </button>
        </div>
      </form>
    </EdgeSwipeBack>
  );
}
