import {
  callDeepSeek,
  getFallbackResult,
  readJsonBody,
  sendJson,
} from '../lib/deepseek.mjs'

export default async function handler(request, response) {
  if (request.method === 'OPTIONS') {
    sendJson(response, 204, {})
    return
  }

  if (request.method !== 'POST') {
    sendJson(response, 405, { ok: false, error: 'Method not allowed.' })
    return
  }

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
}
