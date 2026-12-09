// Tiny static server for the e2e test: serves the production build (dist/)
// AND fake /api/* handlers with the exact 503 CLOTHSY_API_KEY_NOT_CONFIGURED
// responses the Vercel serverless functions return (see api/tryon.js).
// `vite preview` alone cannot do the second half — it has no serverless
// functions — so the live-path e2e test ("fails cleanly while the key is
// missing") needs this server to see the real 503 behaviour.
// Run:  node tests/e2e-server.mjs [port]   (default 4173)

import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const PORT = Number(process.argv[2] || 4173)
const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8'
}

const NOT_CONFIGURED = {
  error: 'Live try-on is not configured yet',
  code: 'CLOTHSY_API_KEY_NOT_CONFIGURED',
  message:
    'Live try-on is not available yet: the Clothsy API key has not arrived (requested 7 Dec 2026). Demo Mode works right now and costs 0 credits.'
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`)
  // Fake /api/* handlers (test doubles) — same 503 contract as api/tryon.js, api/tryon/[id].js, api/account.js.
  if (url.pathname === '/api/tryon' && req.method === 'POST') {
    res.writeHead(503, { 'Content-Type': 'application/json' })
    return res.end(JSON.stringify(NOT_CONFIGURED))
  }
  if (url.pathname.startsWith('/api/tryon/') && req.method === 'GET') {
    res.writeHead(503, { 'Content-Type': 'application/json' })
    return res.end(JSON.stringify(NOT_CONFIGURED))
  }
  if (url.pathname === '/api/account' && req.method === 'GET') {
    res.writeHead(503, { 'Content-Type': 'application/json' })
    return res.end(JSON.stringify(NOT_CONFIGURED))
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'application/json' })
    return res.end(JSON.stringify({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' }))
  }
  // Static files from dist/, SPA fallback to index.html.
  let filePath = path.join(DIST, decodeURIComponent(url.pathname))
  if (!filePath.startsWith(DIST)) filePath = path.join(DIST, 'index.html')
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST, 'index.html')
  }
  const ext = path.extname(filePath)
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' })
  fs.createReadStream(filePath).pipe(res)
})

server.listen(PORT, () => {
  console.log(`e2e server listening on http://localhost:${PORT}/ (serving ${DIST})`)
})
