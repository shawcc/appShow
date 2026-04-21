import { getConfig, sendJson } from '../lib/deepseek.mjs'

export default async function handler(request, response) {
  if (request.method === 'OPTIONS') {
    sendJson(response, 204, {})
    return
  }

  if (request.method !== 'GET') {
    sendJson(response, 405, { ok: false, error: 'Method not allowed.' })
    return
  }

  const { apiKey, model } = getConfig(process.env)

  sendJson(response, 200, {
    ok: true,
    model,
    hasKey: Boolean(apiKey),
  })
}
