import { config as loadEnv } from 'dotenv'
import http from 'node:http'
import {
  callDeepSeek,
  getConfig,
  getFallbackResult,
  readJsonBody,
  sendJson,
} from './lib/deepseek.mjs'

loadEnv({ path: '.env.local' })

const PORT = Number(process.env.API_PORT || 8787)

const server = http.createServer(async (request, response) => {
  if (!request.url) {
    sendJson(response, 400, { error: 'Missing request URL.' })
    return
  }

  if (request.method === 'OPTIONS') {
    sendJson(response, 204, {})
    return
  }

  if (request.method === 'GET' && request.url === '/api/health') {
    const { apiKey, model } = getConfig(process.env)

    sendJson(response, 200, {
      ok: true,
      model,
      hasKey: Boolean(apiKey),
    })
    return
  }

  if (request.method === 'POST' && request.url === '/api/generate-copy') {
    const input = await readJsonBody(request).catch(() => ({}))

    try {
      const { model, result } = await callDeepSeek(input, process.env)

      sendJson(response, 200, {
        ok: true,
        model,
        result,
      })
    } catch (error) {
      sendJson(response, 500, {
        ok: false,
        error: error instanceof Error ? error.message : 'Unknown server error.',
        fallback: getFallbackResult(input),
      })
    }
    return
  }

  sendJson(response, 404, { error: 'Not found.' })
})

server.listen(PORT, () => {
  console.log(`DeepSeek proxy listening on http://localhost:${PORT}`)
})
