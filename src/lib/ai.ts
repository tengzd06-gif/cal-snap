import type { AISettings } from '../types';
import { recordAIUsage } from './storage';

export interface FoodEstimation {
  name: string;
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  fiber: number;
  sodiumMg: number;
  potassiumMg: number;
  note?: string;
}

const SYSTEM_PROMPT = `你是一位专业的健身营养师与食物热量估算助手。
请根据用户提供的食物照片、食品包装袋/营养成分表，或一句话食物描述，识别食物内容并计算热量（kcal）、三大营养素（碳水、蛋白质、脂肪，单位g）及微营养素（膳食纤维g、钠mg、钾mg）：
1. 如果是日常食物或文字描述：估算整份食物的总热量、三大营养素以及膳食纤维、钠、钾。
2. 如果照片中有多道菜（如几菜一汤或拼盘）：将所有可见菜品合并估算为一餐总和，name 用 "+" 简短串联主要菜名（如：炒青菜+番茄蛋汤+蛋炒饭），各营养素为之和。
3. 如果是食品包装袋或营养成分表：优先读取标签真实数据（含“钠”mg）；若能量单位为千焦（kJ），必须除以 4.184 换算为千卡（kcal）；若能看清净含量则按整包/整瓶折算，看不清则按标签基准（如每100g/每份）返回并在 note 中写明。
必须只返回纯 JSON 对象，不要包含任何多余文字或解释，字段格式严格如下：
{
  "name": "简短中文食物名称（如：照烧鸡腿饭）",
  "calories": 620,
  "carbs": 72,
  "protein": 34,
  "fat": 19,
  "fiber": 4,
  "sodiumMg": 850,
  "potassiumMg": 420,
  "note": "简短份量或换算依据（15字以内）"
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

async function requestFoodEstimation(
  userContent: unknown,
  settings: AISettings,
): Promise<FoodEstimation> {
  const baseUrl = settings.baseUrl.trim().replace(/\/+$/, '');
  const apiKey = settings.apiKey.trim();
  const model = settings.model.trim();

  if (!baseUrl || !apiKey || !model) {
    throw new Error('请先在右上角设置中填写 Base URL、API Key 和模型名');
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
        max_tokens: 1500,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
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
      throw new Error('模型思考内容过长被截断，请重试或单盘近拍（finish_reason: length）');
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

  return {
    name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : '识别食物',
    calories: Math.max(0, Math.round(Number(parsed.calories) || 0)),
    carbs: Math.max(0, Math.round(Number(parsed.carbs) || 0)),
    protein: Math.max(0, Math.round(Number(parsed.protein) || 0)),
    fat: Math.max(0, Math.round(Number(parsed.fat) || 0)),
    fiber: Math.max(0, Math.round(Number(parsed.fiber) || 0)),
    sodiumMg: Math.max(0, Math.round(Number(parsed.sodiumMg) || 0)),
    potassiumMg: Math.max(0, Math.round(Number(parsed.potassiumMg) || 0)),
    note: typeof parsed.note === 'string' && parsed.note.trim() ? parsed.note.trim() : undefined,
  };
}

export function estimateFoodFromImage(
  imageDataUrl: string,
  settings: AISettings,
  extraNote?: string,
): Promise<FoodEstimation> {
  const note = extraNote?.trim();
  const promptText = note
    ? `请严格结合用户补充的做法或份量说明「${note}」，识别这张照片里的食物并计算总热量和碳水、蛋白质、脂肪克数，仅返回 JSON。`
    : '请识别这张照片里的食物并估算总热量和碳水、蛋白质、脂肪克数，仅返回 JSON。';

  return requestFoodEstimation(
    [
      {
        type: 'text',
        text: promptText,
      },
      {
        type: 'image_url',
        image_url: { url: imageDataUrl },
      },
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
