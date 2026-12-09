/**
 * GET /api/account — remaining Clothsy credits.
 *
 * REAL IMPLEMENTATION — forwards to Clothsy GET /account once the key is
 * set (expected: 100 credits for the hackathon key; verify on the first
 * live test, INTEGRATION.md §4). Until then (key not arrived) it answers
 * 503 CLOTHSY_API_KEY_NOT_CONFIGURED and performs NO call to Clothsy.
 * The key lives only in the Vercel env var CLOTHSY_API_KEY.
 */
const CLOTHSY_API_BASE = 'https://api.clothsyai.fabricvton.com/api/v1'

const NOT_CONFIGURED = {
  error: 'Live try-on is not configured yet',
  code: 'CLOTHSY_API_KEY_NOT_CONFIGURED',
  message:
    'Live try-on is not available yet: the Clothsy API key has not arrived (requested 7 Dec 2026).'
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  }

  const apiKey = process.env.CLOTHSY_API_KEY
  if (!apiKey) return res.status(503).json(NOT_CONFIGURED)

  const upstream = await fetch(`${CLOTHSY_API_BASE}/account`, {
    headers: { Authorization: `Bearer ${apiKey}` }
  })
  const body = await upstream.json().catch(() => null)
  return res.status(upstream.status).json(body || { error: 'Upstream error', code: 'UPSTREAM_ERROR' })
}
