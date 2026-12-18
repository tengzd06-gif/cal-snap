import type {
  AISettings,
  DietPlanFoodItem,
  DietPlanMeal,
  MacroTargets,
  MealType,
  SavedDietPlan,
} from '../types';
import { round1 } from './nutrition';
import { getTodayDateString, recordAIUsage } from './storage';

export interface FoodEstimation {
  name: string;
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodiumMg: number;
  potassiumMg: number;
  note?: string;
}

const SYSTEM_PROMPT = `你是一位专业的健身营养师与食物热量估算助手。
请根据用户提供的一张或多张照片（例如正面包装净含量 + 背面营养成分表，或多角度菜品），或一句话食物描述，识别食物内容并计算热量（kcal）、三大营养素（碳水、蛋白质、脂肪，单位g）及微营养素（膳食纤维g、糖g、钠mg、钾mg）：
1. 如果是日常食物或文字描述：估算整份食物的总热量、三大营养素以及膳食纤维、糖、钠、钾（支持保留 1 位小数）。
2. 如果提供了多张照片（如同时有包装正面净含量和背面营养成分表）：务必结合正面净含量与背面成分表基准（如每100g或每30g）精确换算出整包/实际份量的总数值，并在 note 中写出换算过程（如“68g÷30g×595kJ÷4.184”）。
3. 如果照片中有多道菜（如几菜一汤或拼盘）：将所有可见菜品合并估算为一餐总和，name 用 "+" 简短串联主要菜名，各营养素为之和。
4. 如果是食品包装袋或营养成分表：优先读取标签真实数据（含“碳水化合物”“糖”“钠”mg）；若能量单位为千焦（kJ），必须除以 4.184 换算为千卡（kcal），保留 1 位小数。
必须只返回纯 JSON 对象，不要包含任何多余文字或解释，字段格式严格如下：
{
  "name": "简短中文食物名称（如：照烧鸡腿饭）",
  "calories": 322.3,
  "carbs": 49.5,
  "protein": 6.2,
  "fat": 8.1,
  "fiber": 2.0,
  "sugar": 3.5,
  "sodiumMg": 550,
  "potassiumMg": 90,
  "note": "简短份量或换算依据（20字以内）"
}`;

function extractJsonObject(raw: string): Record<string, unknown> {
  const cleaned = raw
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();

  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) {
      throw new Error('模型未返回有效的 JSON 结果');
    }
    return JSON.parse(match[0]) as Record<string, unknown>;
  }
}

async function requestJsonCompletion(
  systemPrompt: string,
  userContent: unknown,
  settings: AISettings,
  maxTokens?: number,
): Promise<Record<string, unknown>> {
  const baseUrl = settings.baseUrl.trim().replace(/\/+$/, '');
  const apiKey = settings.apiKey.trim();
  const model = settings.model.trim();

  if (!baseUrl || !apiKey || !model) {
    throw new Error('请先在设置 → AI 识图引擎中填写 Base URL、API Key 和模型名');
  }

  const endpoint = `${baseUrl}/chat/completions`;

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        ...(maxTokens !== undefined ? { max_tokens: maxTokens } : {}),
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userContent },
        ],
      }),
    });
  } catch {
    throw new Error('网络请求失败，请检查网络或接口域名是否支持浏览器跨域（CORS）');
  }

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new Error(`API Key 无效或无权限（HTTP ${res.status}）`);
    }
    if (res.status === 429) {
      throw new Error('请求过于频繁或额度不足（HTTP 429）');
    }
    const errText = await res.text().catch(() => '');
    throw new Error(`AI 请求失败（HTTP ${res.status}）${errText ? `: ${errText.slice(0, 120)}` : ''}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{
      finish_reason?: string | null;
      message?: {
        content?: string | Array<{ type?: string; text?: string }> | null;
        reasoning_content?: string | null;
      };
    }>;
    usage?: {
      prompt_tokens?: number;
      completion_tokens?: number;
      total_tokens?: number;
    };
  };

  const choice = data.choices?.[0];
  const rawContent = choice?.message?.content;
  let content = '';

  if (typeof rawContent === 'string') {
    content = rawContent.trim();
  } else if (Array.isArray(rawContent)) {
    content = rawContent
      .map((part) => (typeof part?.text === 'string' ? part.text : ''))
      .join('')
      .trim();
  }

  if (!content && typeof choice?.message?.reasoning_content === 'string') {
    const match = choice.message.reasoning_content.match(/\{[\s\S]*\}/);
    if (match) {
      content = match[0];
    }
  }

  if (!content) {
    const reason = choice?.finish_reason;
    if (reason === 'length') {
      throw new Error('模型思考内容过长被截断，请重试（finish_reason: length）');
    }
    throw new Error(
      reason ? `模型返回内容为空（finish_reason: ${reason}）` : '模型返回内容为空，请重试',
    );
  }

  const parsed = extractJsonObject(content);
  recordAIUsage({
    promptTokens: data.usage?.prompt_tokens,
    completionTokens: data.usage?.completion_tokens,
    totalTokens: data.usage?.total_tokens,
  });
  return parsed;
}

async function requestFoodEstimation(
  userContent: unknown,
  settings: AISettings,
): Promise<FoodEstimation> {
  const parsed = await requestJsonCompletion(SYSTEM_PROMPT, userContent, settings);
  return {
    name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : '识别食物',
    calories: round1(Number(parsed.calories) || 0),
    carbs: round1(Number(parsed.carbs) || 0),
    protein: round1(Number(parsed.protein) || 0),
    fat: round1(Number(parsed.fat) || 0),
    fiber: round1(Number(parsed.fiber) || 0),
    sugar: round1(Number(parsed.sugar) || 0),
    sodiumMg: Math.max(0, Math.round(Number(parsed.sodiumMg) || 0)),
    potassiumMg: Math.max(0, Math.round(Number(parsed.potassiumMg) || 0)),
    note: typeof parsed.note === 'string' && parsed.note.trim() ? parsed.note.trim() : undefined,
  };
}

export function estimateFoodFromImage(
  images: string | string[],
  settings: AISettings,
  extraNote?: string,
): Promise<FoodEstimation> {
  const imageList = (Array.isArray(images) ? images : [images]).slice(0, 3);
  const note = extraNote?.trim();
  const multiHint = imageList.length > 1 ? `这 ${imageList.length} 张照片属于同一件食物/包装（如正面净含量与背面成分表），请联合读取并精确折算。` : '';
  const promptText = note
    ? `${multiHint}请严格结合用户补充的做法或份量说明「${note}」，识别并计算总热量和碳水、蛋白质、脂肪、糖克数（保留1位小数），仅返回 JSON。`
    : `${multiHint}请识别并估算总热量和碳水、蛋白质、脂肪、糖克数（保留1位小数），仅返回 JSON。`;

  return requestFoodEstimation(
    [
      {
        type: 'text',
        text: promptText,
      },
      ...imageList.map((url) => ({
        type: 'image_url',
        image_url: { url },
      })),
    ],
    settings,
  );
}

export function estimateFoodFromText(
  description: string,
  settings: AISettings,
): Promise<FoodEstimation> {
  return requestFoodEstimation(
    `请根据以下饮食描述估算总热量和碳水、蛋白质、脂肪克数，仅返回 JSON：${description.trim()}`,
    settings,
  );
}

export async function testAIConnection(settings: AISettings): Promise<string> {
  const baseUrl = settings.baseUrl.trim().replace(/\/+$/, '');
  const apiKey = settings.apiKey.trim();
  const model = settings.model.trim();

  if (!baseUrl || !apiKey || !model) {
    throw new Error('请先填写完整的 Base URL、API Key 和模型名');
  }

  let res: Response;
  try {
    res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        max_tokens: 16,
        messages: [{ role: 'user', content: 'hi' }],
      }),
    });
  } catch {
    throw new Error('网络请求失败，请检查域名或跨域设置');
  }

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new Error(`API Key 无效或无权限（HTTP ${res.status}）`);
    }
    throw new Error(`连接失败（HTTP ${res.status}）`);
  }

  return `连接成功（${model}）`;
}

export interface DailyAnalysisRequest {
  date: string;
  foodNames: string[];
  intake: number;
  burn: number;
  carbs: number;
  protein: number;
  fat: number;
  fiber: number;
  sodiumMg: number;
  potassiumMg: number;
  waterMl: number;
  targets: {
    calories: number;
    carbs: number;
    protein: number;
    fat: number;
    fiber: number;
    sodiumMg: number;
    potassiumMg: number;
    waterMl: number;
  };
}

const DAILY_STREAM_PROMPT = `你是一位温和、务实的运动营养顾问。请简短思考，直接用中文输出今日饮食点评与下一餐建议（不要输出 JSON，不要使用 Markdown # 标题）：
第一行：一句话总评（15字以内）
接下来用“• ”开头写出2条具体可执行的微调建议（每条30字以内）。`;

export interface ChatTurnMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

async function streamChatCompletion(
  messages: ChatTurnMessage[],
  settings: AISettings,
  onChunk: (accumulatedText: string) => void,
  options: { temperature?: number; maxTokens?: number; thinkingMode?: boolean } = {},
): Promise<string> {
  const baseUrl = settings.baseUrl.trim().replace(/\/+$/, '');
  const apiKey = settings.apiKey.trim();
  const model = settings.model.trim();

  if (!baseUrl || !apiKey || !model) {
    throw new Error('请先在设置 → AI 识图引擎中填写 Base URL、API Key 和模型名');
  }

  const buildBody = (stream: boolean, includeReasoningHint: boolean) => {
    const body: Record<string, unknown> = {
      model,
      temperature: options.temperature ?? 0.4,
      max_tokens: options.maxTokens ?? 8192,
      stream,
      messages,
    };
    if (includeReasoningHint && typeof options.thinkingMode === 'boolean') {
      body.reasoning_effort = options.thinkingMode ? 'high' : 'low';
    }
    return JSON.stringify(body);
  };

  let res: Response;
  try {
    res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: buildBody(true, typeof options.thinkingMode === 'boolean'),
    });
    // Fallback without reasoning_effort if a custom relay rejects extra fields with 400
    if (res.status === 400 && typeof options.thinkingMode === 'boolean') {
      res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: buildBody(true, false),
      });
    }
  } catch {
    throw new Error('网络请求失败，请检查网络或跨域设置');
  }

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new Error(`API Key 无效或无权限（HTTP ${res.status}）`);
    }
    throw new Error(`AI 请求失败（HTTP ${res.status}）`);
  }

  const contentType = res.headers.get('content-type') ?? '';
  if (!res.body || contentType.includes('application/json')) {
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    };
    const text = data.choices?.[0]?.message?.content?.trim() ?? '';
    if (!text) throw new Error('模型返回内容为空，请重试');
    onChunk(text);
    recordAIUsage({
      promptTokens: data.usage?.prompt_tokens,
      completionTokens: data.usage?.completion_tokens,
      totalTokens: data.usage?.total_tokens,
    });
    return text;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let rawFull = '';
  let accumulated = '';
  let recordedUsage = false;

  const processLine = (rawLine: string) => {
    const line = rawLine.trim();
    if (!line.startsWith('data:')) return;
    const payload = line.slice(5).trim();
    if (!payload || payload === '[DONE]') return;

    try {
      const chunk = JSON.parse(payload) as {
        choices?: Array<{
          delta?: { content?: string };
          message?: { content?: string };
        }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
      };
      const delta = chunk.choices?.[0]?.delta?.content ?? chunk.choices?.[0]?.message?.content;
      if (typeof delta === 'string' && delta.length > 0) {
        accumulated += delta;
        onChunk(accumulated);
      }
      if (chunk.usage && !recordedUsage) {
        recordedUsage = true;
        recordAIUsage({
          promptTokens: chunk.usage.prompt_tokens,
          completionTokens: chunk.usage.completion_tokens,
          totalTokens: chunk.usage.total_tokens,
        });
      }
    } catch {
      // Ignore partial/malformed SSE chunk
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const textChunk = decoder.decode(value, { stream: true });
    rawFull += textChunk;
    buffer += textChunk;

    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const rawLine of lines) {
      processLine(rawLine);
    }
  }
  if (buffer.trim()) {
    processLine(buffer);
  }

  // Some proxies send plain JSON without `data:` prefix even when stream=true
  if (!accumulated.trim() && rawFull.trim().startsWith('{')) {
    try {
      const data = JSON.parse(rawFull) as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
      };
      const fallbackText = data.choices?.[0]?.message?.content?.trim() ?? '';
      if (fallbackText) {
        accumulated = fallbackText;
        onChunk(accumulated);
        if (data.usage && !recordedUsage) {
          recordedUsage = true;
          recordAIUsage({
            promptTokens: data.usage.prompt_tokens,
            completionTokens: data.usage.completion_tokens,
            totalTokens: data.usage.total_tokens,
          });
        }
      }
    } catch {
      // ignore
    }
  }

  // Automatic non-streaming fallback if stream returned empty (e.g. thinking models / proxy quirks)
  if (!accumulated.trim()) {
    const fallbackRes = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: options.temperature ?? 0.4,
        max_tokens: Math.max(8192, options.maxTokens ?? 8192),
        stream: false,
        messages,
      }),
    });
    if (fallbackRes.ok) {
      const data = (await fallbackRes.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
      };
      const fallbackText = data.choices?.[0]?.message?.content?.trim() ?? '';
      if (fallbackText) {
        accumulated = fallbackText;
        onChunk(accumulated);
        if (data.usage && !recordedUsage) {
          recordedUsage = true;
          recordAIUsage({
            promptTokens: data.usage.prompt_tokens,
            completionTokens: data.usage.completion_tokens,
            totalTokens: data.usage.total_tokens,
          });
        }
      }
    }
  }

  if (!accumulated.trim()) {
    throw new Error('模型返回内容为空，请检查模型额度或稍后重试');
  }
  if (!recordedUsage) {
    recordAIUsage();
  }
  return accumulated;
}

export async function streamDailyNutritionAnalysis(
  req: DailyAnalysisRequest,
  settings: AISettings,
  onChunk: (accumulatedText: string) => void,
): Promise<void> {
  const userPrompt = `日期：${req.date}
今日已吃食物：${req.foodNames.length > 0 ? req.foodNames.join('、') : '暂未记录饮食'}
热量：摄入 ${Math.round(req.intake)} kcal / 运动消耗 ${Math.round(req.burn)} kcal / 净摄入 ${Math.round(req.intake - req.burn)} kcal（目标 ${req.targets.calories} kcal）
三大营养素：碳水 ${Math.round(req.carbs)}/${req.targets.carbs}g，蛋白 ${Math.round(req.protein)}/${req.targets.protein}g，脂肪 ${Math.round(req.fat)}/${req.targets.fat}g
微营养素：钠 ${Math.round(req.sodiumMg)}/${req.targets.sodiumMg}mg，钾 ${Math.round(req.potassiumMg)}/${req.targets.potassiumMg}mg，纤维 ${Math.round(req.fiber)}/${req.targets.fiber}g
饮水：${req.waterMl}/${req.targets.waterMl}ml

请直接输出简评与建议。`;

  await streamChatCompletion(
    [
      { role: 'system', content: DAILY_STREAM_PROMPT },
      { role: 'user', content: userPrompt },
    ],
    settings,
    onChunk,
    { temperature: 0.3, maxTokens: 8192 },
  );
}

const AI_CHAT_SYSTEM_PROMPT = `你是「拍卡 CalSnap」内置的私人健身与营养顾问，像一位懂行又亲切的朋友在微信里聊天一样回答。
要求：
1. 如果系统附带了用户的「全站共享上下文」（包含用户已设定的长短期目标、当前饮食方案、今日已吃记录、剩余营养缺口、饮水与体重），请直接基于这些真实数据回答，不要反问用户已经提供过的信息，也不要重复让用户重新做计划。
2. 说话自然口语化，先直接回答问题，再补充必要的理由；不要使用 emoji 表情，不要使用 # 标题、表格、分隔线，尽量少用加粗，必要时用简单的「1. 2. 3.」或「- 」列点；整体篇幅适中，手机上读起来轻松，不堆砌废话。`;

export async function streamAIChat(
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
  sharedContext: string | null,
  settings: AISettings,
  onChunk: (accumulatedText: string) => void,
  thinkingMode = false,
): Promise<string> {
  const modeHint = thinkingMode
    ? '\n3. 【当前为深度思考模式】请先系统推演用户的热量缺口/盈余、三大营养素比例、钠钾纤维平衡与训练恢复需求，再给出分步可执行的精细建议。'
    : '\n3. 【当前为极速直答模式】请直接给出简洁明了、可立刻照做的答案，无需长篇大论推导。';

  const baseSystem = `${AI_CHAT_SYSTEM_PROMPT}${modeHint}`;
  const systemContent = sharedContext
    ? `${baseSystem}\n\n【当前用户全站共享上下文（无需重新询问）】\n${sharedContext}`
    : baseSystem;

  const messages: ChatTurnMessage[] = [
    { role: 'system', content: systemContent },
    ...history.slice(-12),
  ];

  return streamChatCompletion(messages, settings, onChunk, {
    temperature: thinkingMode ? 0.5 : 0.35,
    maxTokens: 8192,
    thinkingMode,
  });
}

const DIET_PLAN_SYSTEM_PROMPT = `你是一位专业的中国健身营养师。请根据用户的每日营养目标、当前体重及饮食条件，快速定制一套「真买得到、吃得下」的一日结构化餐单。
必须只返回纯 JSON 对象，字段精简如下：
{
  "summary": "简短说明今日搭配思路（35字以内）",
  "macroNote": "碳 X% · 蛋 Y% · 脂 Z%",
  "meals": [
    {
      "mealType": "breakfast",
      "title": "高蛋白快手早餐",
      "time": "08:00",
      "items": [
        { "name": "水煮全蛋", "amount": 2, "unit": "个", "calories": 150, "carbs": 2, "protein": 12, "fat": 10 }
      ]
    }
  ]
}
注意：
1. mealType 仅能为 "breakfast" | "lunch" | "dinner" | "snack"；若选 16+8 或省早饭可不安排 breakfast；
2. 严格贴合用户的就餐/购买条件（如食堂/便利店/宿舍无厨房）与忌口；
3. items 中 amount 为建议数量，unit 为单位（如 "g" / "个" / "杯" / "份"），calories/carbs/protein/fat 为按该 amount 算好的整份总营养素，不要过多字段；
4. 直接输出 JSON，不要输出多余文字。`;

export async function generateCustomDietPlan(
  targets: MacroTargets,
  weightKg: number,
  preference: string,
  settings: AISettings,
): Promise<SavedDietPlan> {
  const userText = [
    `当前体重：${weightKg} kg`,
    `每日目标：热量 ${targets.calories} kcal，碳水 ${targets.carbs} g，蛋白质 ${targets.protein} g，脂肪 ${targets.fat} g`,
    preference.trim() ? `用户饮食偏好/限制：${preference.trim()}` : '用户饮食偏好：常规家常或方便准备的健身餐',
  ].join('\n');

  const parsed = await requestJsonCompletion(DIET_PLAN_SYSTEM_PROMPT, userText, settings);
  const rawMeals = Array.isArray(parsed.meals) ? parsed.meals : [];
  const validMealTypes: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

  const meals: DietPlanMeal[] = rawMeals
    .map((m, idx): DietPlanMeal | null => {
      if (!m || typeof m !== 'object') return null;
      const obj = m as Record<string, unknown>;
      const rawType = String(obj.mealType ?? 'snack') as MealType;
      const mealType = validMealTypes.includes(rawType) ? rawType : 'snack';
      const rawItems = Array.isArray(obj.items) ? obj.items : [];
      const items: DietPlanFoodItem[] = rawItems
        .map((it): DietPlanFoodItem | null => {
          if (!it || typeof it !== 'object') return null;
          const item = it as Record<string, unknown>;
          const unitLabel = String(item.unit ?? item.unitLabel ?? 'g').trim() || 'g';
          const unitType = unitLabel === 'g' || unitLabel === '克' ? 'g' : 'serving';
          const amount = Math.max(1, Number(item.amount ?? item.defaultAmount) || (unitType === 'g' ? 100 : 1));
          // Support both compact format (total macros for `amount`) and baseAmount format
          const hasLegacyBase = item.baseAmount !== undefined;
          const baseAmount = hasLegacyBase
            ? Math.max(1, Number(item.baseAmount) || 1)
            : amount;
          return {
            name: String(item.name ?? '定制餐食').trim() || '定制餐食',
            unitType,
            unitLabel: unitLabel === '克' ? 'g' : unitLabel,
            defaultAmount: amount,
            baseAmount,
            calories: Math.max(0, Math.round(Number(item.calories) || 0)),
            carbs: Math.max(0, Math.round(Number(item.carbs) || 0)),
            protein: Math.max(0, Math.round(Number(item.protein) || 0)),
            fat: Math.max(0, Math.round(Number(item.fat) || 0)),
            fiber: Math.max(0, Math.round(Number(item.fiber) || 0)),
            sodiumMg: Math.max(0, Math.round(Number(item.sodiumMg) || 0)),
            potassiumMg: Math.max(0, Math.round(Number(item.potassiumMg) || 0)),
          };
        })
        .filter((x): x is DietPlanFoodItem => Boolean(x));

      if (items.length === 0) return null;
      return {
        id: `ai-meal-${idx}`,
        mealType,
        title: String(obj.title ?? '定制餐次').trim() || '定制餐次',
        time: /^\d{2}:\d{2}$/.test(String(obj.time ?? '')) ? String(obj.time) : '12:00',
        items,
      };
    })
    .filter((x): x is DietPlanMeal => Boolean(x));

  if (meals.length === 0) {
    throw new Error('AI 生成的餐单结构为空，请重试');
  }

  return {
    preference: preference.trim(),
    summary: String(parsed.summary ?? '按当前热量与蛋白质目标为你生成的一日餐单'),
    macroNote: String(parsed.macroNote ?? `目标 ${targets.calories} kcal`),
    meals,
    generatedAt: getTodayDateString(),
  };
}
