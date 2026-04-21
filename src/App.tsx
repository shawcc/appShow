import { useEffect, useMemo, useState, type ChangeEvent, type CSSProperties } from 'react'
import './App.css'

type UploadedShot = {
  fileName: string
  url: string
}

type GeneratedCopy = {
  title: string
  subtitle: string
  shortDescription: string
  longDescription: string
  features: string[]
  searchTerms: string[]
  releaseNotes: string[]
  requirements: string[]
}

type GeneratedAsset = {
  label: string
  size: string
  theme: string
}

type LocalePack = {
  locale: string
  tagline: string
  summary: string
}

type GeneratedResult = {
  copy: GeneratedCopy
  locales: LocalePack[]
}

type HealthResponse = {
  ok: boolean
  model: string
  hasKey: boolean
}

const assetBlueprints: GeneratedAsset[] = [
  { label: 'Hero Banner', size: '2400 x 1200', theme: 'Launch-ready gradient + value prop' },
  { label: 'Store Spotlight', size: '1920 x 1080', theme: 'Product UI + short marketing hook' },
  { label: 'Square Promo', size: '1080 x 1080', theme: 'Brand-first graphic for collections' },
  { label: 'Store Logo', size: '300 x 300', theme: 'Flat mark with palette extracted from icon' },
]

const workflowSteps = [
  '导入项目资料',
  '上传产品截图',
  '分析品牌与卖点',
  '生成文案与素材',
  '导出 listing 数据',
]

function hashColorSeed(input: string) {
  let hash = 0

  for (let index = 0; index < input.length; index += 1) {
    hash = input.charCodeAt(index) + ((hash << 5) - hash)
  }

  return Math.abs(hash)
}

function getBrandPalette(input: string) {
  const seed = hashColorSeed(input || 'store-listing-studio')
  const hue = seed % 360

  return {
    primary: `hsl(${hue} 80% 58%)`,
    secondary: `hsl(${(hue + 46) % 360} 84% 62%)`,
    accent: `hsl(${(hue + 92) % 360} 88% 70%)`,
    surface: `hsl(${(hue + 8) % 360} 70% 97%)`,
  }
}

function createCopy(
  appName: string,
  category: string,
  audience: string,
  summary: string,
  locales: string,
): GeneratedCopy {
  const audienceLine = audience || '独立开发者与小团队'
  const categoryLine = category || 'Developer Tools'
  const productLine = appName || 'Store Listing Studio'
  const summaryLine =
    summary ||
    '用 AI 辅助生成商店素材、营销文案与 Partner Center 所需的上架内容。'

  return {
    title: `${productLine} for Microsoft Store`,
    subtitle: `从项目资料到商店上架页，一次生成 ${categoryLine} 营销资产`,
    shortDescription: `${productLine} 帮助 ${audienceLine} 在几分钟内生成商店素材、卖点文案、搜索词与导出数据。`,
    longDescription: `${productLine} 是一个面向 ${categoryLine} 场景的 AI 上架工作台。它会根据你的项目简介、目标用户与截图素材，自动整理卖点、输出营销文案，并生成适配 Microsoft Store 的视觉素材建议。${summaryLine} 首版 MVP 聚焦在“更快产出可提交内容”，让你从手动整理资产、逐项填写元数据，切换为基于统一工作流的批量生成。`,
    features: [
      '从项目简介中提炼 3-5 个核心卖点并生成商店文案',
      '上传产品截图后自动编排 Hero、Square 与 Spotlight 视觉方案',
      '生成 Search Terms、Release Notes 与硬件要求建议',
      `按 ${locales || 'en-US, zh-CN, ja-JP'} 输出多语言 listing 草稿`,
    ],
    searchTerms: [
      appName || 'store listing',
      'microsoft store',
      'asset generator',
      'marketing copy',
      'partner center',
      categoryLine.toLowerCase(),
    ],
    releaseNotes: [
      '新增项目导入与截图工作台',
      '新增 AI 文案草稿生成能力',
      '新增商店素材版式预览与导出',
    ],
    requirements: [
      'Windows 10/11 for packaging workflow',
      'At least 8 GB RAM for batch asset generation',
      'DeepSeek API key for live AI mode',
    ],
  }
}

function createLocales(appName: string, shortDescription: string): LocalePack[] {
  const baseName = appName || 'Store Listing Studio'

  return [
    {
      locale: 'en-US',
      tagline: `${baseName} ships your store page faster`,
      summary: shortDescription,
    },
    {
      locale: 'zh-CN',
      tagline: `${baseName} 让上架素材生成更快`,
      summary: '自动整理卖点、生成文案与商店视觉素材，减少手动整理时间。',
    },
    {
      locale: 'ja-JP',
      tagline: `${baseName} でストア掲載を高速化`,
      summary: 'スクリーンショット、説明文、検索語をまとめて生成できる上架支援ツール。',
    },
  ]
}

function createFallbackResult(
  appName: string,
  category: string,
  audience: string,
  summary: string,
  locales: string,
): GeneratedResult {
  const copy = createCopy(appName, category, audience, summary, locales)

  return {
    copy,
    locales: createLocales(appName, copy.shortDescription),
  }
}

function downloadFile(fileName: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')

  anchor.href = url
  anchor.download = fileName
  anchor.click()
  URL.revokeObjectURL(url)
}

function App() {
  const [appName, setAppName] = useState('Store Listing Studio')
  const [category, setCategory] = useState('Developer Tools')
  const [audience, setAudience] = useState('独立开发者、小团队、ISV')
  const [summary, setSummary] = useState(
    '自动生成 Microsoft Store 所需的营销视觉素材、卖点文案与 listing 数据。',
  )
  const [locales, setLocales] = useState('en-US, zh-CN, ja-JP')
  const [screenshots, setScreenshots] = useState<UploadedShot[]>([])
  const [generatedAt, setGeneratedAt] = useState('')
  const [generatedResult, setGeneratedResult] = useState<GeneratedResult | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [generationError, setGenerationError] = useState('')
  const [backendStatus, setBackendStatus] = useState<'checking' | 'ready' | 'missing-key' | 'offline'>(
    'checking',
  )
  const [activeModel, setActiveModel] = useState('deepseek-chat')

  const palette = useMemo(() => getBrandPalette(`${appName}:${category}:${audience}`), [
    appName,
    category,
    audience,
  ])

  const fallbackResult = useMemo(
    () => createFallbackResult(appName, category, audience, summary, locales),
    [appName, category, audience, summary, locales],
  )

  const displayResult = generatedResult ?? fallbackResult
  const generatedCopy = displayResult.copy
  const localePacks = displayResult.locales

  useEffect(() => {
    setGeneratedResult(null)
  }, [appName, category, audience, summary, locales])

  useEffect(() => {
    return () => {
      screenshots.forEach((shot) => URL.revokeObjectURL(shot.url))
    }
  }, [screenshots])

  useEffect(() => {
    let isMounted = true

    const checkHealth = async () => {
      try {
        const response = await fetch('/api/health')

        if (!response.ok) {
          throw new Error('Health check failed')
        }

        const data = (await response.json()) as HealthResponse

        if (!isMounted) {
          return
        }

        setActiveModel(data.model)
        setBackendStatus(data.hasKey ? 'ready' : 'missing-key')
      } catch {
        if (isMounted) {
          setBackendStatus('offline')
        }
      }
    }

    void checkHealth()

    return () => {
      isMounted = false
    }
  }, [])

  const handleShotUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const files: File[] = Array.from(event.target.files ?? [])

    if (files.length === 0) {
      return
    }

    setScreenshots((currentShots) => {
      currentShots.forEach((shot) => URL.revokeObjectURL(shot.url))

      return files.slice(0, 6).map((file) => ({
        fileName: file.name,
        url: URL.createObjectURL(file),
      }))
    })
  }

  const handleGenerate = async () => {
    setIsGenerating(true)
    setGenerationError('')

    try {
      const response = await fetch('/api/generate-copy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          appName,
          category,
          audience,
          summary,
          locales,
          screenshotNames: screenshots.map((shot) => shot.fileName),
        }),
      })

      const data = (await response.json()) as {
        ok: boolean
        model?: string
        error?: string
        result?: GeneratedResult
        fallback?: GeneratedResult
      }

      if (!response.ok || !data.ok || !data.result) {
        throw new Error(data.error || '生成失败，请检查 API 配置。')
      }

      setGeneratedResult(data.result)
      setGeneratedAt(new Date().toLocaleString())
      setActiveModel(data.model || activeModel)
      setBackendStatus('ready')
    } catch (error) {
      setGenerationError(error instanceof Error ? error.message : '生成失败，请稍后再试。')
    } finally {
      setIsGenerating(false)
    }
  }

  const handleExportCsv = () => {
    const csvRows = [
      ['Locale', 'Title', 'Subtitle', 'ShortDescription', 'SearchTerms'],
      ...localePacks.map((item) => [
        item.locale,
        generatedCopy.title,
        item.tagline,
        item.summary,
        generatedCopy.searchTerms.join('|'),
      ]),
    ]

    const csv = csvRows
      .map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(','))
      .join('\n')

    downloadFile('listing.csv', csv, 'text/csv;charset=utf-8')
  }

  const handleExportJson = () => {
    downloadFile(
      'store-listing-project.json',
      JSON.stringify(
        {
          appName,
          category,
          audience,
          summary,
          locales: localePacks,
          copy: generatedCopy,
          assets: assetBlueprints,
          screenshots: screenshots.map((shot) => shot.fileName),
          generatedAt,
          activeModel,
        },
        null,
        2,
      ),
      'application/json;charset=utf-8',
    )
  }

  return (
    <main className="app-shell">
      <section className="hero-panel">
        <div className="hero-copy">
          <span className="eyebrow">Clone of Store Listing Generator</span>
          <h1>把 Microsoft Store 上架工作流接上真实 DeepSeek 模型</h1>
          <p className="hero-text">
            当前版本通过本地代理安全调用 DeepSeek，浏览器不会直接暴露 API Key。你可以继续输入应用资料，点击“生成完整草稿”，拿到真实模型产出的商店文案。
          </p>
          <div className="hero-actions">
            <button className="primary-button" onClick={handleGenerate} disabled={isGenerating}>
              {isGenerating ? '生成中...' : '生成完整草稿'}
            </button>
            <button className="secondary-button" onClick={handleExportCsv}>
              导出 CSV
            </button>
          </div>
          <div className="status-row">
            <span className={`status-pill status-${backendStatus}`}>
              {backendStatus === 'checking' && '正在检测 DeepSeek 连接'}
              {backendStatus === 'ready' && `DeepSeek 已连接 · ${activeModel}`}
              {backendStatus === 'missing-key' && '本地代理已启动，但还没有配置 API Key'}
              {backendStatus === 'offline' && '本地代理未启动，请运行 npm run dev'}
            </span>
            {generatedAt ? <span className="status-note">最近生成: {generatedAt}</span> : null}
          </div>
          {generationError ? <p className="error-banner">{generationError}</p> : null}
          <div className="step-row">
            {workflowSteps.map((step, index) => (
              <div className="step-chip" key={step}>
                <span>{index + 1}</span>
                {step}
              </div>
            ))}
          </div>
        </div>

        <div
          className="hero-card"
          style={
            {
              '--primary': palette.primary,
              '--secondary': palette.secondary,
              '--accent': palette.accent,
            } as CSSProperties
          }
        >
          <div className="hero-card-top">
            <span className="hero-card-label">Live AI Listing Studio</span>
            <span>{activeModel}</span>
          </div>
          <div className="hero-card-title">{generatedCopy.title}</div>
          <p>{generatedCopy.shortDescription}</p>
          <div className="hero-metrics">
            <div>
              <strong>{screenshots.length || 0}</strong>
              <span>截图</span>
            </div>
            <div>
              <strong>{localePacks.length}</strong>
              <span>语言包</span>
            </div>
            <div>
              <strong>{assetBlueprints.length}</strong>
              <span>素材规格</span>
            </div>
          </div>
        </div>
      </section>

      <section className="workspace-grid">
        <article className="panel">
          <div className="panel-header">
            <div>
              <span className="panel-kicker">Input</span>
              <h2>项目导入</h2>
            </div>
            <span className="panel-meta">提交给 DeepSeek 的上下文</span>
          </div>
          <div className="form-grid">
            <label>
              App 名称
              <input value={appName} onChange={(event) => setAppName(event.target.value)} />
            </label>
            <label>
              分类
              <input value={category} onChange={(event) => setCategory(event.target.value)} />
            </label>
            <label>
              目标用户
              <input value={audience} onChange={(event) => setAudience(event.target.value)} />
            </label>
            <label>
              目标语言
              <input value={locales} onChange={(event) => setLocales(event.target.value)} />
            </label>
            <label className="full-span">
              产品摘要
              <textarea
                rows={4}
                value={summary}
                onChange={(event) => setSummary(event.target.value)}
              />
            </label>
            <label className="full-span upload-box">
              上传产品截图
              <input type="file" accept="image/*" multiple onChange={handleShotUpload} />
              <span>当前先把截图文件名作为提示词上下文传给模型，后续可以再接图像理解。</span>
            </label>
          </div>
        </article>

        <article className="panel">
          <div className="panel-header">
            <div>
              <span className="panel-kicker">Analysis</span>
              <h2>品牌与卖点分析</h2>
            </div>
            <span className="panel-meta">模板兜底 + 模型增强</span>
          </div>
          <div className="palette-card" style={{ background: palette.surface }}>
            <div className="palette-swatch" style={{ background: palette.primary }} />
            <div className="palette-swatch" style={{ background: palette.secondary }} />
            <div className="palette-swatch" style={{ background: palette.accent }} />
          </div>
          <div className="analysis-list">
            <div>
              <strong>核心定位</strong>
              <p>{generatedCopy.subtitle}</p>
            </div>
            <div>
              <strong>主卖点</strong>
              <p>{generatedCopy.features[0]}</p>
            </div>
            <div>
              <strong>模型来源</strong>
              <p>
                {backendStatus === 'ready'
                  ? `当前由 ${activeModel} 生成。`
                  : '当前展示的是本地模板兜底内容。'}
              </p>
            </div>
          </div>
        </article>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="panel-kicker">Copy</span>
            <h2>生成的商店文案</h2>
          </div>
          <span className="panel-meta">点击按钮后会用真实 DeepSeek 覆盖默认草稿</span>
        </div>
        <div className="copy-layout">
          <div className="copy-card">
            <h3>标题与简介</h3>
            <p className="copy-title">{generatedCopy.title}</p>
            <p>{generatedCopy.shortDescription}</p>
            <p>{generatedCopy.longDescription}</p>
          </div>
          <div className="copy-card">
            <h3>Features</h3>
            <ul className="bullet-list">
              {generatedCopy.features.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="copy-card">
            <h3>Search Terms</h3>
            <div className="tag-row">
              {generatedCopy.searchTerms.map((item) => (
                <span className="tag" key={item}>
                  {item}
                </span>
              ))}
            </div>
            <h3>Release Notes</h3>
            <ul className="bullet-list">
              {generatedCopy.releaseNotes.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="panel-kicker">Assets</span>
            <h2>商店素材预览</h2>
          </div>
          <span className="panel-meta">视觉预览仍由前端排版生成</span>
        </div>
        <div className="asset-grid">
          {assetBlueprints.map((asset, index) => {
            const previewShot = screenshots[index % Math.max(screenshots.length, 1)]

            return (
              <article
                className="asset-card"
                key={asset.label}
                style={
                  {
                    '--primary': palette.primary,
                    '--secondary': palette.secondary,
                  } as CSSProperties
                }
              >
                <div className="asset-meta">
                  <span>{asset.label}</span>
                  <span>{asset.size}</span>
                </div>
                <div className="asset-preview">
                  {previewShot ? (
                    <img src={previewShot.url} alt={previewShot.fileName} />
                  ) : (
                    <div className="asset-placeholder">
                      <strong>{appName}</strong>
                      <span>上传截图后会显示真实预览</span>
                    </div>
                  )}
                  <div className="asset-overlay">
                    <strong>{generatedCopy.title}</strong>
                    <span>{asset.theme}</span>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      <section className="workspace-grid bottom-grid">
        <article className="panel">
          <div className="panel-header">
            <div>
              <span className="panel-kicker">Localization</span>
              <h2>多语言输出</h2>
            </div>
            <span className="panel-meta">由模型返回本地化 tagline 与 summary</span>
          </div>
          <div className="locale-list">
            {localePacks.map((item) => (
              <div className="locale-card" key={item.locale}>
                <span>{item.locale}</span>
                <strong>{item.tagline}</strong>
                <p>{item.summary}</p>
              </div>
            ))}
          </div>
        </article>

        <article className="panel">
          <div className="panel-header">
            <div>
              <span className="panel-kicker">Export</span>
              <h2>导出区</h2>
            </div>
            <span className="panel-meta">导出真实模型生成结果</span>
          </div>
          <div className="export-stack">
            <div className="export-card">
              <strong>listing.csv</strong>
              <p>包含标题、摘要、语种、搜索词等字段，可继续接 Partner Center 模板。</p>
              <button className="secondary-button" onClick={handleExportCsv}>
                下载 CSV
              </button>
            </div>
            <div className="export-card">
              <strong>store-listing-project.json</strong>
              <p>保留输入参数、生成文案、素材规格和截图列表，方便继续接真实后端。</p>
              <button className="secondary-button" onClick={handleExportJson}>
                下载 JSON
              </button>
            </div>
            <div className="export-card muted-card">
              <strong>下一步</strong>
              <p>现在已接真实文案模型；如果你愿意，我下一步可以继续接图片理解和素材自动生成。</p>
            </div>
          </div>
        </article>
      </section>
    </main>
  )
}

export default App
