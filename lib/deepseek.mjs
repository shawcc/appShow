export const DEFAULT_MODEL = 'deepseek-chat'

export function getConfig(env = process.env) {
  return {
    apiKey: env.DEEPSEEK_API_KEY,
    model: env.DEEPSEEK_MODEL || DEFAULT_MODEL,
  }
}

export function sendJson(response, statusCode, payload) {
  response.statusCode = statusCode
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.setHeader('Access-Control-Allow-Origin', '*')
  response.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  response.end(JSON.stringify(payload))
}

export function getFallbackResult(input = {}) {
  const {
    appName = 'Store Listing Studio',
    category = 'Developer Tools',
    audience = '独立开发者、小团队、ISV',
    summary = '自动生成 Microsoft Store 所需的营销视觉素材、卖点文案与 listing 数据。',
    locales = 'en-US, zh-CN, ja-JP',
  } = input

  return {
    copy: {
      title: `${appName} for Microsoft Store`,
      subtitle: `从项目资料到商店上架页，一次生成 ${category} 营销资产`,
      shortDescription: `${appName} 帮助 ${audience} 在几分钟内生成商店素材、卖点文案、搜索词与导出数据。`,
      longDescription: `${appName} 是一个面向 ${category} 场景的 AI 上架工作台。它会根据你的项目简介、目标用户与截图素材，自动整理卖点、输出营销文案，并生成适配 Microsoft Store 的视觉素材建议。${summary}`,
      features: [
        '从项目简介中提炼 3-5 个核心卖点并生成商店文案',
        '上传产品截图后自动编排 Hero、Square 与 Spotlight 视觉方案',
        '生成 Search Terms、Release Notes 与硬件要求建议',
        `按 ${locales} 输出多语言 listing 草稿`,
      ],
      searchTerms: [appName, 'microsoft store', 'asset generator', 'marketing copy', 'partner center'],
      releaseNotes: ['新增 DeepSeek 文案生成接入', '新增真实模型生成按钮', '优化导出前数据结构'],
      requirements: [
        'Windows 10/11 for packaging workflow',
        'At least 8 GB RAM for batch asset generation',
        'DeepSeek API key for live generation',
      ],
    },
    locales: [
      {
        locale: 'en-US',
        tagline: `${appName} ships your store page faster`,
        summary: `${appName} turns product context into store-ready copy in minutes.`,
      },
      {
        locale: 'zh-CN',
        tagline: `${appName} 让上架素材生成更快`,
        summary: '自动整理卖点、生成文案与商店视觉素材，减少手动整理时间。',
      },
      {
        locale: 'ja-JP',
        tagline: `${appName} でストア掲載を高速化`,
        summary: 'スクリーンショット、説明文、検索語をまとめて生成できる上架支援ツール。',
      },
    ],
  }
}

export function buildPrompt(input = {}) {
  const { appName, category, audience, summary, locales, screenshotNames } = input

  return `
你是一个 Microsoft Store 上架优化专家。请基于以下产品信息，输出严格 JSON，不要输出 Markdown，不要输出解释。

产品信息:
- App 名称: ${appName}
- 分类: ${category}
- 目标用户: ${audience}
- 产品摘要: ${summary}
- 目标语言: ${locales}
- 已上传截图文件名: ${(screenshotNames || []).join(', ') || '无'}

请返回 JSON，结构必须严格匹配:
{
  "copy": {
    "title": "string",
    "subtitle": "string",
    "shortDescription": "string",
    "longDescription": "string",
    "features": ["string", "string", "string", "string"],
    "searchTerms": ["string", "string", "string", "string", "string", "string"],
    "releaseNotes": ["string", "string", "string"],
    "requirements": ["string", "string", "string"]
  },
  "locales": [
    { "locale": "en-US", "tagline": "string", "summary": "string" },
    { "locale": "zh-CN", "tagline": "string", "summary": "string" },
    { "locale": "ja-JP", "tagline": "string", "summary": "string" }
  ]
}

要求:
- 用更像真实商店文案的表达，而不是模板句。
- 输出内容要适合 Microsoft Store 上架页。
- 保持专业、简洁、可营销。
- title 不要超过 60 个字符。
- shortDescription 尽量控制在 80 个汉字或等效长度内。
- features 必须正好 4 条。
- searchTerms 必须正好 6 条。
- releaseNotes 必须正好 3 条。
- requirements 必须正好 3 条。
`.trim()
}

export function extractJson(content) {
  const start = content.indexOf('{')
  const end = content.lastIndexOf('}')

  if (start === -1 || end === -1 || end <= start) {
    throw new Error('Model did not return JSON.')
  }

  return JSON.parse(content.slice(start, end + 1))
}

export async function callDeepSeek(input, env = process.env) {
  const { apiKey, model } = getConfig(env)

  if (!apiKey) {
    throw new Error('Missing DEEPSEEK_API_KEY in environment variables')
  }

  const response = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.7,
      messages: [
        {
          role: 'system',
          content:
            'You generate Microsoft Store marketing copy and must always return valid JSON only.',
        },
        {
          role: 'user',
          content: buildPrompt(input),
        },
      ],
      response_format: {
        type: 'json_object',
      },
    }),
  })

  if (!response.ok) {
    const message = await response.text()
    throw new Error(`DeepSeek request failed: ${response.status} ${message}`)
  }

  const data = await response.json()
  const content = data?.choices?.[0]?.message?.content

  if (!content || typeof content !== 'string') {
    throw new Error('DeepSeek response did not include message content.')
  }

  return {
    model,
    result: extractJson(content),
  }
}

export async function readJsonBody(request) {
  const chunks = []

  for await (const chunk of request) {
    chunks.push(chunk)
  }

  const raw = Buffer.concat(chunks).toString('utf8')
  return raw ? JSON.parse(raw) : {}
}
