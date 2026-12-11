import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { chromium, firefox } from 'playwright-core'
import { homedir } from 'node:os'
import path from 'node:path'
import fs from 'node:fs'

// End-to-end test: serves the production build with `vite preview`, drives
// it in a real headless browser, and walks the whole Demo Mode flow.
// Run:  npm run test:e2e
// (Unit tests live in tests/ and need no browser.)

const PREVIEW_PORT = 4173
const BASE = `http://localhost:${PREVIEW_PORT}/`
const FIREFOX_BIN = path.join(homedir(), '.cache', 'ms-playwright', 'firefox-1572', 'firefox', 'firefox')

let preview
let browser

async function waitForServer(url, tries = 30) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error(`preview server did not come up at ${url}`)
}

test.before(async () => {
  // Serves dist/ + fake /api/* handlers (see tests/e2e-server.mjs). `vite
  // preview` alone cannot serve the API routes, so the live-path test
  // would see a 404 instead of the real 503 CLOTHSY_API_KEY_NOT_CONFIGURED.
  preview = spawn('node', ['tests/e2e-server.mjs', String(PREVIEW_PORT)], {
    cwd: process.cwd(),
    stdio: 'pipe'
  })
  await waitForServer(BASE)
  const launchOpts = fs.existsSync(FIREFOX_BIN)
    ? { executablePath: FIREFOX_BIN }
    : {}
  try {
    browser = await firefox.launch({ headless: true, ...launchOpts })
  } catch {
    browser = await chromium.launch({ headless: true })
  }
})

test.after(async () => {
  if (browser) await browser.close()
  if (preview) preview.kill('SIGTERM')
})

test('rack renders 12 garments and the demo banner', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(BASE, { waitUntil: 'networkidle' })
  await page.waitForSelector('.card', { timeout: 10000 })
  assert.equal(await page.locator('.grid .card').count(), 12, '12 garment cards')
  assert.match(await page.textContent('body'), /Demo Mode is (free|fully working)/)
  assert.deepEqual(errors, [], `no console/page errors: ${errors.join(' | ')}`)
  await page.screenshot({ path: 'tests-e2e-shot-rack.png', fullPage: true })
  await page.close()
})

test('full demo flow: measurements -> verdict -> consent -> simulated try-on -> lookbook', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1400 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(`${BASE}#/fitting-room`, { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-garment="white-tee"]', { timeout: 10000 })

  // Measurements for an Ideal M on the white tee (chest 86, waist 70).
  await page.fill('#f-chest', '86')
  await page.fill('#f-waist', '70')
  await page.click('[data-garment="white-tee"]')
  await page.waitForSelector('.verdict', { timeout: 10000 })
  const verdictText = await page.textContent('.verdict')
  assert.match(verdictText, /Ideal/, 'verdict is Ideal for M')
  assert.match(verdictText, /Best size: M/, 'best size M')
  assert.match(verdictText, /Fit score 100\/100/, 'fit score 100')
  assert.match(verdictText, /Waist: 4 cm ease/, 'waist measurement survived the form re-render and scored')

  // Consent is required: buttons disabled until ticked.
  assert.equal(await page.isDisabled('#try-demo'), true, 'demo disabled before consent')
  await page.check('#f-consent')
  assert.equal(await page.isDisabled('#try-demo'), false, 'demo enabled after consent')

  // Demo try-on: Maya + white tee has a REAL pre-generated Clothsy
  // result (11 Dec 2026), so Demo Mode serves the saved API image with
  // the honest AI badge — not the simulation.
  await page.click('#try-demo')
  await page.waitForSelector('.result', { timeout: 15000 })
  const resultText = await page.textContent('.result')
  assert.match(resultText, /AI-generated try-on \(Clothsy API\)/, 'result is labelled a real AI try-on')
  assert.match(
    resultText,
    /Generated in 22\.0 s by the live Clothsy API on 11 Dec 2026/,
    'latency is the real measured generation time'
  )
  assert.ok(await page.locator('#compare-slider').count(), 'before/after slider exists')
  const afterSrc = await page.getAttribute('.compare-after img', 'src')
  assert.equal(afterSrc, 'assets/demo/maya-white-tee.jpg', 'pre-generated result is the saved API image')
  await page.screenshot({ path: 'tests-e2e-shot-result.png', fullPage: true })

  // Add to look, save, and find it in the Lookbook — labelled as a
  // Demo look with a real AI result, not 'Live' (it cost 0 credits).
  await page.click('#result-add-look')
  await page.click('#save-look')
  await page.waitForSelector('.look-card', { timeout: 10000 })
  assert.match(await page.textContent('body'), /Classic White Tee/, 'look saved with the garment')
  assert.match(await page.textContent('body'), /Demo \(AI pre-generated\)/, 'look labelled AI pre-generated')
  // The look card's main image is the try-on result, not Maya's original photo.
  assert.equal(
    await page.getAttribute('.look-card .look-hero', 'src'),
    'assets/demo/maya-white-tee.jpg',
    'look card shows the pre-generated try-on image'
  )
  assert.match(await page.textContent('.look-card'), /AI pre-generated \(Clothsy API, Demo Mode\)/, 'per-piece source label')
  assert.deepEqual(errors, [], `no console/page errors: ${errors.join(' | ')}`)

  // Simulation fallback: Maya + sage tee has NO pre-generated result, so
  // Demo Mode falls back to the labelled canvas composite.
  await page.goto(`${BASE}#/fitting-room`, { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-garment="sage-tee"]', { timeout: 10000 })
  await page.click('[data-garment="sage-tee"]')
  await page.click('#try-demo')
  await page.waitForSelector('.result', { timeout: 15000 })
  const simText = await page.textContent('.result')
  assert.match(simText, /SIMULATED PREVIEW/, 'fallback result is labelled simulated')
  assert.match(simText, /Simulated in \d+ ms — demo only/, 'fallback latency is labelled demo-only')
  const simSrc = await page.getAttribute('.compare-after img', 'src')
  assert.ok(simSrc.startsWith('data:image/jpeg'), 'simulated result is a generated image')
  await page.close()
})

test('live try-on fails cleanly while the key is missing', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.goto(`${BASE}#/fitting-room`, { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-garment="white-tee"]', { timeout: 10000 })
  await page.click('[data-garment="white-tee"]')
  await page.check('#f-consent')
  await page.click('#try-live')
  await page.waitForSelector('.error-box', { timeout: 15000 })
  assert.match(
    await page.textContent('.error-box'),
    /not available on this deployment/,
    'live path explains the key is missing and points at Demo Mode'
  )
  await page.close()
})

test('how-it-works and lookbook routes render', async () => {
  const page = await browser.newPage()
  await page.goto(`${BASE}#/how-it-works`, { waitUntil: 'networkidle' })
  await page.waitForSelector('.how', { timeout: 10000 })
  assert.match(await page.textContent('body'), /Fit Verdict Engine/)
  await page.goto(`${BASE}#/lookbook`, { waitUntil: 'networkidle' })
  await page.waitForSelector('h2', { timeout: 10000 })
  assert.match(await page.textContent('body'), /Lookbook/)
  await page.close()
})
