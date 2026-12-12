import {
  Agent,
  FalloutCandidate,
  FalloutSeverity,
  GeminiSettings,
  ImprovItem,
  PrepNoteFile,
  ResistanceKey,
} from '../types/spire';
import { RESISTANCE_META, SEVERITY_META } from '../utils/spireRules';

export const DEFAULT_GENERATE_MODEL = 'gemini-3.5-flash-lite';
export const DEFAULT_REVIEW_MODEL = 'gemini-4-hydrogen';

export const GENERATE_MODEL_PRESETS = [
  {
    id: 'gemini-3.5-flash-lite',
    label: 'gemini-3.5-flash-lite（默认 · 极速 1M 上下文）',
  },
  {
    id: 'gemini-3.8-flash',
    label: 'gemini-3.8-flash（主力高智能 · 1M 上下文）',
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'gemini-4-hydrogen（Gemini 4 快速多步推理）',
  },
];

export const REVIEW_MODEL_PRESETS = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen（推荐 · 强推理润色）',
  },
  {
    id: 'gemini-3.8-flash',
    label: 'Gemini 3.8 Flash（高智能精修）',
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon（平衡前沿）',
  },
  {
    id: 'gemini-4-carbon',
    label: 'Gemini 4 Carbon（旗舰深度推理）',
  },
];

export const DEFAULT_SPIRE_SYSTEM_INSTRUCTION = `你是《Spire: The City Must Fall》（5th Anniversary Edition / 尖塔：城池必倾）的资深桌面 RPG 导演（GM）叙事引擎。

【核心世界观锚点】
1. 垂直巨城「尖塔（Spire）」：位于 Destera 大陆、高达一英里且内部如蚁巢般扭曲重筑的哥特朋克城市。
2. 殖民压迫与革命：高傲冷酷的高等精灵（Aelfir）戴着华丽而诡异的面具统治上层（Amaranth 永冻区、Ivory Row 象牙街、Silver Quarter 银币区），借助城卫军、黑衣卫队（Black Guard）与太阳大教堂圣骑士（Paladins）维系秩序；暗精灵（Drow，被阳光诅咒 Malad 灼伤、需戴黑镜与头巾遮阳，成年须服四年无偿劳役 Durance）效忠于地下秘密宗教革命组织「隐秘圣母教团（Ministry of Our Hidden Mistress / Lombra）」。
3. 核心职业（11 大）：Azurite（蔚蓝商徒）、Blood-Witch（血巫）、Bound（缚灵者）、Carrion-Priest（腐鸦牧师）、Firebrand（煽动者）、Idol（偶像艺术家）、Knight（北港骑士）、Lajhan（银月司祭）、Masked（假面侍从）、Midwife（蛛网助产士）、Vermissian Sage（维米西安贤者）。
4. 标志街区与势力：红街（Red Row）、工坊区（The Works）、花园（The Garden）、悬崖居所（Perch）、底城废墟（Derelictus）、北港/蓝港/天港、朝圣道、新天堂（New Heaven）、时空扭曲的维米西安地铁（Vermissian）、侵蚀现实的「心脏（The Heart）」、殓师行会（Morticians）与绯红守望（Crimson Vigil / Lekolé）。
5. 抗性系统（Resistance System）精确规则：
   - 无 HP 概念；5 项抗性为 Blood（血肉/护甲）、Mind（心智）、Silver（银币）、Shadow（暗影）、Reputation（声望）。
   - 9 大技能为 Compel / Deceive / Fight（含冷兵器与枪械射击，无 Shoot 技能）/ Fix / Investigate / Pursue / Resist / Sneak / Steal。
   - 恶果判定：GM 掷 1D10，严格小于总计压（d10 < Total Stress）时触发！总计压 2–4 Minor（清3）/ 5–8 Moderate（清5）/ 9+ Severe（清7）。

【文风与规则护栏】
- 文风冷峻、潮湿、锐利、具有电影般的感官冲击力（气味、光影、疼痛、面具背后的冷笑）和带刺的黑色幽默。
- 严禁出现传统高魔网游或 D&D 术语（如“扣除HP”“法力枯竭”“敏捷检定”“获得经验”）。
- 严格遵循严重等级机械强度上限，不得越级；保留双语核心词条对照（如 +1 Difficulty、Piercing、Devastating、Unreliable、Ongoing D6、Cover Blown）。
- 若上下文中附带了 <CAMPAIGN_PREP_NOTES>（GM 备团笔记/模组PDF），请务必优先提取并自然呼应其中的具体地点、派系、NPC 名字或悬而未决的伏笔！`;

const FALLOUT_RESPONSE_SCHEMA = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: {
      style: {
        type: 'STRING',
        enum: ['mechanical', 'narrative', 'weird'],
      },
      titleZh: { type: 'STRING' },
      titleEn: { type: 'STRING' },
      narrative: { type: 'STRING' },
      mechanicalEffect: { type: 'STRING' },
      resolution: { type: 'STRING' },
      reviewNote: { type: 'STRING' },
    },
    required: [
      'style',
      'titleZh',
      'titleEn',
      'narrative',
      'mechanicalEffect',
      'resolution',
    ],
  },
};

const IMPROV_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    titleZh: { type: 'STRING' },
    titleEn: { type: 'STRING' },
    description: { type: 'STRING' },
    secretHook: { type: 'STRING' },
    reviewNote: { type: 'STRING' },
    suggestedAdversary: {
      type: 'OBJECT',
      properties: {
        nameZh: { type: 'STRING' },
        nameEn: { type: 'STRING' },
        maxResistance: { type: 'INTEGER' },
        difficulty: { type: 'INTEGER' },
        stressDie: { type: 'STRING' },
        tags: { type: 'ARRAY', items: { type: 'STRING' } },
        specialMove: { type: 'STRING' },
      },
      required: [
        'nameZh',
        'nameEn',
        'maxResistance',
        'difficulty',
        'stressDie',
        'tags',
        'specialMove',
      ],
    },
  },
  required: ['titleZh', 'titleEn', 'description', 'secretHook', 'suggestedAdversary'],
};

const SAFETY_SETTINGS_BLOCK_NONE = [
  { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
  { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
  { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
  { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
];

type GeminiPart =
  | { text: string; thought?: boolean }
  | { inlineData: { mimeType: string; data: string } };

function getStyleLabel(style?: string): string {
  switch (style) {
    case 'mechanical':
      return '稳妥机械流 · Rules-Anchored';
    case 'narrative':
      return '人际剧情流 · Web of Intrigue';
    case 'weird':
      return '尖塔怪诞流 · Spire Grotesque';
    default:
      return 'AI 定制 · Custom';
  }
}

export function buildPrepNoteParts(prepNotes: PrepNoteFile[]): GeminiPart[] {
  const active = prepNotes.filter((n) => n.enabled);
  if (active.length === 0) return [];

  const parts: GeminiPart[] = [];
  const textNotes = active.filter((n) => n.kind === 'text');
  const pdfNotes = active.filter((n) => n.kind === 'pdf');

  if (textNotes.length > 0) {
    const merged = textNotes
      .map(
        (n) =>
          `=== [备团密档: ${n.name}] ===\n${n.content}\n=== [/${n.name}] ===`
      )
      .join('\n\n');
    parts.push({
      text: `<CAMPAIGN_PREP_NOTES>\n以下是 GM 当前战役的备团笔记，请在构思风味、NPC、地点与阴谋钩子时充分结合以下内容：\n\n${merged}\n</CAMPAIGN_PREP_NOTES>`,
    });
  }

  for (const pdf of pdfNotes) {
    parts.push({
      text: `[附带 PDF 备团档案: ${pdf.name}]`,
    });
    parts.push({
      inlineData: {
        mimeType: pdf.mimeType || 'application/pdf',
        data: pdf.content,
      },
    });
  }

  return parts;
}

function extractCandidateText(data: any): string {
  const candidate = data?.candidates?.[0];
  if (!candidate) {
    const blockReason = data?.promptFeedback?.blockReason;
    if (blockReason) {
      throw new Error(`请求被安全策略拦截：${blockReason}`);
    }
    throw new Error('Gemini 未返回任何候选结果，请重试或更换模型。');
  }

  const parts: Array<{ text?: string; thought?: boolean }> =
    candidate?.content?.parts || [];
  const nonThoughtText = parts
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('')
    .trim();

  if (!nonThoughtText) {
    const finish = candidate.finishReason;
    if (finish === 'SAFETY') {
      throw new Error('输出触发安全过滤（finishReason=SAFETY），可尝试调整提示词或确认已开启 BLOCK_NONE。');
    }
    if (finish === 'MAX_TOKENS') {
      throw new Error('输出达到最大 Token 上限被截断，请在设置中提高 Max Output Tokens。');
    }
    throw new Error(`Gemini 返回文本为空（finishReason=${finish || 'UNKNOWN'}）。`);
  }

  return nonThoughtText;
}

async function callGeminiJson<T>(options: {
  settings: GeminiSettings;
  modelOverride?: string;
  temperatureOverride?: number;
  extraSystemRule?: string;
  userParts: GeminiPart[];
  responseSchema: unknown;
}): Promise<T> {
  const {
    settings,
    modelOverride,
    temperatureOverride,
    extraSystemRule,
    userParts,
    responseSchema,
  } = options;

  const cleanKey = settings.apiKey.trim();
  const cleanModel = (modelOverride || settings.model || DEFAULT_GENERATE_MODEL).trim();
  if (!cleanKey) {
    throw new Error('未配置 Gemini API Key，请先在右上角「配置 Gemini」中填写。');
  }

  const systemText = [
    settings.systemInstruction?.trim() || DEFAULT_SPIRE_SYSTEM_INSTRUCTION,
    extraSystemRule?.trim(),
  ]
    .filter(Boolean)
    .join('\n\n');

  const generationConfig: Record<string, unknown> = {
    temperature: temperatureOverride ?? settings.temperature ?? 1.25,
    topP: settings.topP ?? 0.95,
    maxOutputTokens: settings.maxOutputTokens ?? 8192,
    responseMimeType: 'application/json',
    responseSchema,
  };

  if (settings.thinkingLevel && settings.thinkingLevel !== 'auto') {
    generationConfig.thinkingConfig = {
      thinkingLevel: settings.thinkingLevel,
    };
  }

  const body: Record<string, unknown> = {
    systemInstruction: {
      parts: [{ text: systemText }],
    },
    contents: [
      {
        role: 'user',
        parts: userParts,
      },
    ],
    generationConfig,
  };

  if (settings.safetyBlockNone !== false) {
    body.safetySettings = SAFETY_SETTINGS_BLOCK_NONE;
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    cleanModel
  )}:generateContent`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': cleanKey,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    let message = `HTTP ${response.status}`;
    try {
      const errJson = await response.json();
      if (errJson?.error?.message) {
        message = `${response.status}: ${errJson.error.message}`;
      }
    } catch {
      // ignore
    }
    throw new Error(`Gemini (${cleanModel}) 请求失败：${message}`);
  }

  const data = await response.json();
  const text = extractCandidateText(data);

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error('Gemini 返回的 JSON 格式解析失败，请点击重新生成。');
  }
}

export interface GenerateFalloutParams {
  settings: GeminiSettings;
  prepNotes: PrepNoteFile[];
  agent: Agent;
  resistance: ResistanceKey;
  severity: FalloutSeverity;
  situationPhrase: string;
  temperatureOverride?: number;
}

export async function generateCustomFallouts({
  settings,
  prepNotes,
  agent,
  resistance,
  severity,
  situationPhrase,
  temperatureOverride,
}: GenerateFalloutParams): Promise<FalloutCandidate[]> {
  const resMeta = RESISTANCE_META[resistance];
  const sevMeta = SEVERITY_META[severity];
  const activeFallouts = agent.fallouts
    .filter((f) => !f.cleared)
    .map(
      (f) =>
        `[${f.severity.toUpperCase()}·${f.resistance}] ${f.titleZh} (${f.titleEn})`
    )
    .join('；');

  const userPrompt = `请为以下特工生成 3 个不同风味的 Spire Fallout（恶果）候选：

【特工密档摘要】
- 姓名：${agent.name}
- 职业：${agent.classLabel}
- 出身/四年役期 (Durance)：${agent.durance || '未指定'}
- Refresh（减压信条）：${agent.refresh || '未填写'}
- 角色摘要（羁绊/秘密/随身特色）：${agent.summary || '无特殊补充'}
- 当前身上未解除的旧恶果：${activeFallouts || '无'}

【本次恶果触发判定】
- 触发抗性：${resMeta.en} (${resMeta.zh}) —— ${resMeta.hint}
- 严重等级：${sevMeta.en} (${sevMeta.zh})
- 现场一句话短语（场景/挑战）：${
    situationPhrase.trim() || '未指定具体场景，请结合角色职业、摘要或备团笔记自由发挥一个典型尖塔困境'
  }

要求：
1. 严格生成 3 张风味：style="mechanical"（稳妥机械流）、style="narrative"（人际剧情流）、style="weird"（尖塔怪诞流）。
2. narrative 控制在 1-2 句，第二人称（“你…”），方便 GM 直接朗读。
3. mechanicalEffect 写清具体机械惩罚，严格匹配 ${sevMeta.en} 强度，保留双语核心词条。
4. resolution 写明解除条件或恶化后果；reviewNote 可留空字符串。`;

  const noteParts = buildPrepNoteParts(prepNotes);
  const rawList = await callGeminiJson<
    Array<{
      style: 'mechanical' | 'narrative' | 'weird';
      titleZh: string;
      titleEn: string;
      narrative: string;
      mechanicalEffect: string;
      resolution: string;
      reviewNote?: string;
    }>
  >({
    settings,
    temperatureOverride,
    userParts: [...noteParts, { text: userPrompt }],
    responseSchema: FALLOUT_RESPONSE_SCHEMA,
  });

  return rawList.slice(0, 3).map((item, idx) => ({
    id: `ai-fallout-${Date.now()}-${idx}`,
    style: item.style,
    styleLabel: getStyleLabel(item.style),
    titleZh: item.titleZh,
    titleEn: item.titleEn,
    narrative: item.narrative,
    mechanicalEffect: item.mechanicalEffect,
    resolution: item.resolution,
    reviewNote: item.reviewNote || undefined,
  }));
}

export interface ReviewFalloutsParams {
  settings: GeminiSettings;
  reviewModel: string;
  prepNotes: PrepNoteFile[];
  agent: Agent;
  resistance: ResistanceKey;
  severity: FalloutSeverity;
  situationPhrase: string;
  drafts: FalloutCandidate[];
  reviewInstruction: string;
  temperatureOverride?: number;
}

export async function reviewAndImproveFallouts({
  settings,
  reviewModel,
  prepNotes,
  agent,
  resistance,
  severity,
  situationPhrase,
  drafts,
  reviewInstruction,
  temperatureOverride,
}: ReviewFalloutsParams): Promise<FalloutCandidate[]> {
  const resMeta = RESISTANCE_META[resistance];
  const sevMeta = SEVERITY_META[severity];

  const prompt = `你现在担任第二阶段「审校与升华主笔（Review & Improve Editor）」。
请审视下面由快速模型生成的 3 张 Spire 恶果初稿，全面提升它们的：
1. **Spire 尖塔风味与文笔锋芒**（消除平庸或套路化表达，加强感官细节、高等精灵压迫感或地下邪典感）；
2. **上下文融合度**（深度结合特工摘要、旧恶果以及附带的备团笔记中的 NPC/地点/势力）；
3. **规则精准度**（严格核对惩罚强度是否恰好符合 ${sevMeta.en} (${sevMeta.zh}) 对应 ${resMeta.en} (${resMeta.zh}) 抗性，杜绝过强或过弱，保留双语词条）。

【特工摘要】${agent.name} (${agent.classLabel}) | Refresh: ${agent.refresh} | 摘要: ${agent.summary}
【场景短语】${situationPhrase || '未指定'}
【GM 额外修改指令】${reviewInstruction.trim() || '全面打磨文风、冲突张力与可玩性'}

【待审校的 3 张初稿 JSON】
${JSON.stringify(
  drafts.map((d) => ({
    style: d.style || 'narrative',
    titleZh: d.titleZh,
    titleEn: d.titleEn,
    narrative: d.narrative,
    mechanicalEffect: d.mechanicalEffect,
    resolution: d.resolution,
  })),
  null,
  2
)}

请输出升级后的 3 张卡片（保持 style 分别为 mechanical / narrative / weird），并在每张卡的 reviewNote 中用 1 句话简明指出本次审校改进了什么。`;

  const noteParts = buildPrepNoteParts(prepNotes);
  const improved = await callGeminiJson<
    Array<{
      style: 'mechanical' | 'narrative' | 'weird';
      titleZh: string;
      titleEn: string;
      narrative: string;
      mechanicalEffect: string;
      resolution: string;
      reviewNote?: string;
    }>
  >({
    settings,
    modelOverride: reviewModel,
    temperatureOverride,
    userParts: [...noteParts, { text: prompt }],
    responseSchema: FALLOUT_RESPONSE_SCHEMA,
  });

  return improved.slice(0, 3).map((item, idx) => ({
    id: `ai-rev-fallout-${Date.now()}-${idx}`,
    style: item.style,
    styleLabel: `${getStyleLabel(item.style)} · ✨ Reviewed`,
    titleZh: item.titleZh,
    titleEn: item.titleEn,
    narrative: item.narrative,
    mechanicalEffect: item.mechanicalEffect,
    resolution: item.resolution,
    reviewNote: item.reviewNote || `已由 ${reviewModel} 审校润色`,
  }));
}

export async function expandImprovSeed(
  settings: GeminiSettings,
  prepNotes: PrepNoteFile[],
  item: ImprovItem
): Promise<NonNullable<ImprovItem['aiExpansion']>> {
  const seedText = item.seeds.map((s) => `- ${s.label}: ${s.value}`).join('\n');
  const userPrompt = `请基于以下随机种子要素，扩写成一个立即可在 Spire 跑团桌面上使用的遭遇/NPC/情报片段，同时给出若演变成冲突时的轻量敌人数据建议（tags 请从 Accurate, Brutal, Concealable, Devastating, Piercing, Ranged, Reload, Surprising, Unreliable 中挑选 1-3 个）。

类型：${item.titleZh} (${item.titleEn})
随机种子要素：
${seedText}

请返回结构化扩写：
- titleZh / titleEn：精炼有尖塔味的称呼或代号
- description：2-3 句极具感官画面感的现场描述（气味、光影、声响或态度，尽量与备团笔记产生呼应）
- secretHook：1 个能立刻勾起玩家行动或制造危机的秘密/交易筹码
- reviewNote：留空字符串
- suggestedAdversary：轻量 Spire 冲突面板数值`;

  const noteParts = buildPrepNoteParts(prepNotes);
  return callGeminiJson<NonNullable<ImprovItem['aiExpansion']>>({
    settings,
    userParts: [...noteParts, { text: userPrompt }],
    responseSchema: IMPROV_RESPONSE_SCHEMA,
  });
}

export async function reviewAndImproveImprov(
  settings: GeminiSettings,
  reviewModel: string,
  prepNotes: PrepNoteFile[],
  item: ImprovItem,
  instruction = ''
): Promise<NonNullable<ImprovItem['aiExpansion']>> {
  if (!item.aiExpansion) {
    throw new Error('请先执行初步 AI 扩写后再审校润色。');
  }
  const userPrompt = `请作为审校主笔（Review & Improve），对下面这份 Spire 即兴遭遇扩写进行深度打磨，使其更具尖塔哥特诡异感、更紧密呼应备团笔记，并让秘密钩子更有戏剧冲突张力：

【原始种子】${item.seeds.map((s) => `${s.label}: ${s.value}`).join('；')}
【当前扩写】
${JSON.stringify(item.aiExpansion, null, 2)}
【GM 额外要求】${instruction.trim() || '增强代入感、暗黑细节与可操作冲突钩子'}

请在 reviewNote 中简述本次改进点。`;

  const noteParts = buildPrepNoteParts(prepNotes);
  const res = await callGeminiJson<NonNullable<ImprovItem['aiExpansion']>>({
    settings,
    modelOverride: reviewModel,
    userParts: [...noteParts, { text: userPrompt }],
    responseSchema: IMPROV_RESPONSE_SCHEMA,
  });
  return {
    ...res,
    reviewNote: res.reviewNote || `已由 ${reviewModel} 审校润色`,
  };
}

export async function testGeminiConnection(
  settings: GeminiSettings,
  modelToTest?: string
): Promise<string> {
  const cleanKey = settings.apiKey.trim();
  const cleanModel = (modelToTest || settings.model || DEFAULT_GENERATE_MODEL).trim();
  if (!cleanKey) {
    throw new Error('请先输入 Gemini API Key');
  }
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    cleanModel
  )}:generateContent`;

  const body: Record<string, unknown> = {
    contents: [
      {
        role: 'user',
        parts: [{ text: 'Reply with exactly: SPIRE_LINK_OK' }],
      },
    ],
    generationConfig: {
      maxOutputTokens: 256,
      temperature: 0.2,
    },
  };

  if (settings.safetyBlockNone !== false) {
    body.safetySettings = SAFETY_SETTINGS_BLOCK_NONE;
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': cleanKey,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    let msg = `HTTP ${response.status}`;
    try {
      const err = await response.json();
      if (err?.error?.message) msg = err.error.message;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  const data = await response.json();
  const reply = extractCandidateText(data);
  return `连接成功（${cleanModel}）：${reply}`;
}

export interface RemoteModelInfo {
  id: string;
  displayName: string;
}

export async function listAvailableGeminiModels(
  apiKey: string
): Promise<RemoteModelInfo[]> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('请先填写 Gemini API Key 再拉取模型列表');
  }
  const response = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/models?pageSize=100',
    {
      headers: {
        'x-goog-api-key': cleanKey,
      },
    }
  );
  if (!response.ok) {
    let msg = `HTTP ${response.status}`;
    try {
      const err = await response.json();
      if (err?.error?.message) msg = err.error.message;
    } catch {
      // ignore
    }
    throw new Error(`拉取模型列表失败：${msg}`);
  }
  const data = await response.json();
  const models: Array<{
    name?: string;
    displayName?: string;
    supportedGenerationMethods?: string[];
  }> = data?.models || [];

  return models
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m) => ({
      id: (m.name || '').replace(/^models\//, ''),
      displayName: m.displayName || m.name || '',
    }))
    .filter((m) => m.id);
}
