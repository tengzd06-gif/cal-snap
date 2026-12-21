import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, ChevronLeft, RotateCcw } from 'lucide-react';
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
  const inputRef = useRef<HTMLTextAreaElement>(null);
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
    if (!el || !autoFollowRef.current || messages.length === 0) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, streaming]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  }, [input]);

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
  const canSend = hasApiKey && !streaming && Boolean(input.trim());

  return (
    <EdgeSwipeBack
      onBack={onBack}
      className="fixed inset-0 z-50 mx-auto flex h-dvh max-w-md flex-col overflow-hidden bg-paper text-ink"
    >
      {/* Ticket-style Top Header */}
      <header className="border-b-[1.5px] border-line bg-paper px-5 pt-[max(0.875rem,calc(0.5rem+env(safe-area-inset-top)))] pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold tracking-[0.14em]">
            <span className="text-ink">拍卡</span>
            <span className="text-stamp">CAL-SNAP</span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              disabled={streaming || messages.length === 0}
              onClick={handleReset}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-full border-[1.5px] border-line bg-ticket px-2.5 py-1 text-xs font-bold text-ink transition duration-150 active:scale-[0.97] disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>新对话</span>
            </button>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex min-h-[34px] items-center gap-0.5 rounded-full border-[1.5px] border-ink bg-ticket py-1 pr-2.5 pl-1.5 text-xs font-bold text-ink transition duration-150 active:scale-[0.97]"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>返回</span>
            </button>
          </div>
        </div>

        <h1 className="mt-2 text-[34px] font-black leading-none tracking-tight text-ink">
          问 AI<span className="text-stamp">。</span>
        </h1>
        <p className="mt-1.5 text-[13px] font-medium text-muted">
          它知道你今天吃了什么
        </p>

        {/* Shared Context Status Mini-Ticket */}
        <button
          type="button"
          onClick={() => setUseSharedContext((v) => !v)}
          className="mt-3 flex min-h-[40px] w-full items-center justify-between gap-2 rounded-inner border-[1.5px] border-line bg-ticket px-3 py-2 text-left transition duration-150 active:scale-[0.985]"
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span
              aria-hidden="true"
              className={`h-2.5 w-2.5 shrink-0 ${
                useSharedContext ? 'bg-stamp' : 'bg-line'
              }`}
            />
            <span className="truncate text-xs text-muted tabular-nums">
              {useSharedContext
                ? sharedContext.badges.join(' · ')
                : '未携带今日饮食与目标数据'}
            </span>
          </div>
          <span className="shrink-0 text-xs font-extrabold text-ink">
            {useSharedContext ? '已共享' : '开启'}
          </span>
        </button>
      </header>

      {/* Message List */}
      <div
        ref={listRef}
        onScroll={handleListScroll}
        className="min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain touch-pan-y px-5 py-4 [-webkit-overflow-scrolling:touch]"
      >
        {!hasApiKey && (
          <div className="rounded-inner border-[1.5px] border-dashed border-stamp/60 bg-ticket p-4 text-[14px] leading-relaxed text-ink">
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-stamp" />
              <p className="font-extrabold text-ink">尚未配置 AI API Key</p>
            </div>
            <p className="mt-1 text-xs text-muted">
              配置后即可结合你的今日热量、目标规划与饮食方案直接提问。
            </p>
            <button
              type="button"
              onClick={onOpenAISettings}
              className="mt-3 inline-flex min-h-[38px] items-center rounded-full border-2 border-ink bg-stamp px-4 py-1.5 text-xs font-extrabold text-white shadow-btn transition duration-150 active:scale-[0.97]"
            >
              去设置 API Key
            </button>
          </div>
        )}

        {messages.length === 0 ? (
          <div className="flex flex-col items-center pt-5 text-center">
            <div className="flex h-20 w-20 -rotate-6 items-center justify-center rounded-full border-2 border-dashed border-stamp">
              <span className="text-xs font-extrabold tracking-widest text-stamp">待提问</span>
            </div>

            <h2 className="mt-4 text-[26px] font-black leading-tight tracking-tight text-ink">
              下一餐吃什么？
            </h2>
            <p className="mt-1.5 text-xs text-muted">
              不用重报体重和餐单，点按下面问题填入或直接输入。
            </p>

            <div className="mt-5 flex w-full flex-col gap-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    setInput(q);
                    inputRef.current?.focus();
                  }}
                  className="min-h-[44px] w-full rounded-full border-[1.5px] border-line bg-ticket px-4 py-2.5 text-center text-[14px] font-semibold text-ink transition duration-150 active:scale-[0.97]"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            const prevMsg = idx > 0 ? messages[idx - 1] : null;
            const showAvatar = !isUser && (!prevMsg || prevMsg.role !== 'assistant');
            const isLastStreamingAssistant =
              !isUser && streaming && idx === messages.length - 1;

            return (
              <div
                key={msg.id}
                className={`flex items-start gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="w-9 shrink-0">
                    {showAvatar && (
                      <div
                        aria-hidden="true"
                        className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-stamp text-[15px] font-black text-white"
                      >
                        拍
                      </div>
                    )}
                  </div>
                )}

                <div
                  className={`max-w-[82%] px-4 py-3 tabular-nums ${
                    isUser
                      ? 'whitespace-pre-wrap rounded-[18px] rounded-br-[6px] bg-ink text-[15px] leading-[1.6] text-white'
                      : 'rounded-[18px] rounded-bl-[6px] border-[1.5px] border-line bg-ticket text-[15px] leading-[1.7] text-ink'
                  }`}
                >
                  {msg.content ? (
                    isUser ? (
                      msg.content
                    ) : (
                      <div className="relative">
                        <MarkdownText text={msg.content} />
                        {isLastStreamingAssistant && (
                          <span
                            aria-hidden="true"
                            className="ml-1 inline-block h-3.5 w-2 align-middle bg-stamp animate-[cursor-blink_0.9s_steps(1,end)_infinite]"
                          />
                        )}
                      </div>
                    )
                  ) : (
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-muted">
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 rounded-full bg-stamp animate-[cursor-blink_0.9s_ease-in-out_infinite]"
                      />
                      <span>正在思考中</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}

        {errorMsg && (
          <div className="rounded-inner border-[1.5px] border-stamp bg-ticket px-3.5 py-2.5 text-xs font-semibold text-stamp">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Fixed Bottom Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendPrompt(input);
        }}
        className="border-t-2 border-ink bg-paper px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        {/* Depth Thinking Segmented Control */}
        <div className="mb-2.5">
          <div className="grid grid-cols-2 gap-1 rounded-inner border-2 border-ink bg-ticket p-1 shadow-btn">
            <button
              type="button"
              disabled={streaming}
              onClick={() => setThinkingMode(false)}
              className={`min-h-[38px] rounded-[12px] text-[13px] font-extrabold transition duration-150 active:scale-[0.97] disabled:opacity-50 ${
                !thinkingMode ? 'bg-ink text-white' : 'text-muted'
              }`}
            >
              极速直答
            </button>
            <button
              type="button"
              disabled={streaming}
              onClick={() => setThinkingMode(true)}
              className={`min-h-[38px] rounded-[12px] text-[13px] font-extrabold transition duration-150 active:scale-[0.97] disabled:opacity-50 ${
                thinkingMode ? 'bg-ink text-white' : 'text-muted'
              }`}
            >
              深度思考
            </button>
          </div>
          <p className="mt-1.5 px-1 text-xs font-medium text-muted">
            {thinkingMode ? '深度推演·耗时略长' : '极速直答·省额度'}
          </p>
        </div>

        <div className="flex items-end gap-2.5">
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendPrompt(input);
              }
            }}
            placeholder={hasApiKey ? '问问营养师：晚上吃什么、怎么练...' : '请先配置 API Key'}
            disabled={!hasApiKey || streaming}
            className="no-scrollbar max-h-28 min-h-[46px] flex-1 resize-none overflow-y-auto rounded-inner border-2 border-ink bg-ticket px-3.5 py-2.5 text-[15px] leading-[1.45] text-ink outline-none placeholder:text-muted disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!canSend}
            aria-label="发送"
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 transition duration-150 active:scale-[0.97] ${
              canSend
                ? 'border-ink bg-stamp text-white shadow-btn'
                : 'border-line bg-line text-muted shadow-none'
            }`}
          >
            <ArrowUp className="h-5 w-5 stroke-[2.5]" />
          </button>
        </div>
      </form>
    </EdgeSwipeBack>
  );
}
