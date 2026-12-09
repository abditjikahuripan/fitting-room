/**
 * GET /api/tryon/:id — poll a live try-on's status.
 *
 * REAL IMPLEMENTATION — forwards to Clothsy GET /tryons/{id} once the key
 * is set. Until then (key not arrived) it answers 503
 * CLOTHSY_API_KEY_NOT_CONFIGURED and performs NO call to Clothsy.
 * The key lives only in the Vercel env var CLOTHSY_API_KEY.
 */
const CLOTHSY_API_BASE = 'https://api.clothsyai.fabricvton.com/api/v1'

const NOT_CONFIGURED = {
  error: 'Live try-on is not configured yet',
  code: 'CLOTHSY_API_KEY_NOT_CONFIGURED',
  message:
    'Live try-on is not available yet: the Clothsy API key has not arrived (requested 7 Dec 2026). Demo Mode works right now and costs 0 credits.'
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  }

  const apiKey = process.env.CLOTHSY_API_KEY
  if (!apiKey) return res.status(503).json(NOT_CONFIGURED)

  const { id } = req.query
  if (!id) {
    return res.status(400).json({ error: 'Try-on id is required', code: 'MISSING_TRYON_ID' })
  }
  const upstream = await fetch(`${CLOTHSY_API_BASE}/tryons/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${apiKey}` }
  })
  const body = await upstream.json().catch(() => null)
  return res.status(upstream.status).json(body || { error: 'Upstream error', code: 'UPSTREAM_ERROR' })
}
