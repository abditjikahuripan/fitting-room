/**
 * Fitting Room — AI Virtual Try-On Web Prototype
 * HackTheFashion Global'26 · Team Pangeran Benawa (solo — Abdilla Al Amin)
 * Track: Try-On Commerce
 *
 * Single-page app, hash routing, no framework. All state lives in this
 * module; the lookbook persists in localStorage; uploaded photos never
 * leave the browser.
 */
import { GARMENTS, MODELS, CATEGORIES, CREDIT_COST_PER_GARMENT, CREDIT_BUDGET, garmentById, modelById } from './data/catalogue.js'
import { fitVerdict, estimateMeasurements, costPerWear, versatilityScore, validateBodyInputs, returnRiskBand } from './fitEngine.js'
import { simulateTryOn, pregeneratedResult, pregeneratedEntry, readUploadAsDataUrl } from './demoMode.js'
import { ApiNotConfiguredError, ApiError, startTryon, waitForTryon, getCredits } from './apiClient.js'
import {
  loadLooks, addLook, removeLook, lookById, looksUsingGarment, MAX_GARMENTS_PER_LOOK,
  addGarmentToLook, findDuplicateLook
} from './lookbook.js'

const app = document.getElementById('app')

const state = {
  route: 'rack',
  category: 'All',
  modelId: 'maya',
  modelChosen: false, // Maya is the stated default until the shopper picks
  uploadedPhoto: null, // data URL, in-memory only
  uploadedName: '',
  gender: 'women',
  heightCm: '',
  weightKg: '',
  chest: '',
  waist: '',
  hips: '',
  estimated: false,
  garmentId: null,
  sizeOverride: null,
  sizeManual: false, // true only when the shopper picked a size themselves
  estimateError: '',
  notice: '', // transient feedback (look swaps, saves, duplicates…)
  confirmDeleteId: null,
  deletedLook: null, // for Undo after delete
  consent: false,
  currentLook: [], // garment ids, max 3, one per slot
  result: null, // { garmentId, modelSrc, beforeSrc, afterSrc, simulated, pregenerated, latencyMs, generatedAt, verdict, cpw, versatility }
  // `${modelId}:${garmentId}` -> { source: 'live'|'pregenerated'|'simulated', src }
  // Provenance per piece, so a saved look can show the real try-on image
  // and label each garment's source honestly (bug hunt 11 Dec).
  tryResults: {},
  busy: false,
  progress: '',
  liveError: '',
  compare: [], // look ids selected for compare (max 2)
  liveStatus: 'unknown', // 'unknown' | 'unavailable' | 'ready'
  liveCredits: null // real remaining balance from GET /api/account; null = not loaded
}

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

const fmtMoney = (n) => `$${Number(n).toFixed(2)}`

function currentModel() {
  if (state.uploadedPhoto) return { id: 'upload', name: 'Your photo', image: state.uploadedPhoto }
  return modelById(state.modelId) || MODELS[0]
}

function bodyValidation() {
  return validateBodyInputs(state)
}

function measurements() {
  const { valid } = bodyValidation()
  const m = {}
  for (const k of ['chest', 'waist', 'hips']) if (valid[k] != null) m[k] = valid[k]
  return Object.keys(m).length > 0 ? m : null
}

/**
 * Add a garment to the current look (one per slot; a dress replaces
 * top+bottom). Always leaves visible feedback in state.notice — a slot
 * swap must never happen silently (bug hunt 11 Dec).
 */
function addToLook(garmentId) {
  const g = garmentById(garmentId)
  if (!g) return null
  const { next, replacedIds, alreadyIn } = addGarmentToLook(state.currentLook, g, garmentById)
  state.currentLook = next
  if (alreadyIn) {
    state.notice = `${g.name} is already in your current look (${next.length}/${MAX_GARMENTS_PER_LOOK}).`
  } else if (replacedIds.length > 0) {
    const replaced = replacedIds.map((id) => garmentById(id)?.name).filter(Boolean).join(' and ')
    state.notice = `${g.name} replaced ${replaced} in your look (${next.length}/${MAX_GARMENTS_PER_LOOK} pieces).`
  } else {
    state.notice = `Added ${g.name} to your look (${next.length}/${MAX_GARMENTS_PER_LOOK} pieces).`
  }
  return { replacedIds, alreadyIn }
}

function noticeHTML() {
  if (!state.notice) return ''
  return `<p class="notice-inline" role="status">${esc(state.notice)} <button class="btn small" data-dismiss-notice>Dismiss</button></p>`
}

function lookCreditCost() {
  return state.currentLook.length * CREDIT_COST_PER_GARMENT
}

/* ---------------- router ---------------- */

const ROUTES = {
  rack: renderRack,
  'fitting-room': renderFittingRoom,
  lookbook: renderLookbook,
  'how-it-works': renderHowItWorks
}

function go(route) {
  location.hash = `#/${route}`
}

function routeFromHash() {
  const m = location.hash.match(/^#\/([\w-]+)/)
  return m && ROUTES[m[1]] ? m[1] : 'rack'
}

window.addEventListener('hashchange', () => {
  state.route = routeFromHash()
  state.liveError = ''
  state.confirmDeleteId = null
  render()
  window.scrollTo(0, 0) // every tab starts at the top (bug hunt 11 Dec)
})

/* ---------------- shared chrome ---------------- */

function headerHTML() {
  const liveBadge =
    state.liveStatus === 'ready'
      ? '<span class="badge badge-live">Live try-on: ready</span>'
      : state.liveStatus === 'unavailable'
        ? '<span class="badge badge-warn">Live try-on: unavailable</span>'
        : '<span class="badge">Live try-on: checking…</span>'
  // The notice follows liveStatus — it must not keep saying "waiting for
  // the key" once live is ready (audit finding F7).
  const notice =
    state.liveStatus === 'ready'
      ? `<strong>Live Clothsy try-on is ready.</strong>
    Try-ons use the Clothsy API (1 credit per garment). Demo Mode is still free and costs 0 credits.`
      : state.liveStatus === 'unavailable'
        ? `<strong>Demo Mode is fully working right now.</strong>
    Live try-on is currently unavailable on this deployment. Demo Mode shows real pre-generated Clothsy AI results for 6 model+garment pairs and labelled simulations for the rest — all free, 0 credits.`
        : `<strong>Demo Mode is free — 0 credits.</strong>
    It shows real pre-generated Clothsy AI results for 6 model+garment pairs and labelled simulations for the rest. Checking live try-on availability…`
  return `
  <header class="topbar">
    <div class="brand">
      <a href="#/rack" class="brand-name">Fitting Room</a>
      <span class="brand-sub">AI Virtual Try-On · HackTheFashion Global'26</span>
    </div>
    <nav class="nav">
      <a href="#/rack" class="${state.route === 'rack' ? 'active' : ''}">Rack</a>
      <a href="#/fitting-room" class="${state.route === 'fitting-room' ? 'active' : ''}">Fitting Room</a>
      <a href="#/lookbook" class="${state.route === 'lookbook' ? 'active' : ''}">Lookbook ${loadLooks().length ? `(${loadLooks().length})` : ''}</a>
      <a href="#/how-it-works" class="${state.route === 'how-it-works' ? 'active' : ''}">How it works</a>
    </nav>
    <div class="top-meta">${liveBadge}<span class="badge">Demo Mode: free · 0 credits used</span></div>
  </header>
  <div class="notice">
    ${notice}
  </div>`
}

function footerHTML() {
  return `
  <footer class="footer">
    <p><strong>Responsible use:</strong> try on only photos of adults who consented, and only images you have the right to use. No photos of minors, ever. Uploaded photos stay in your browser — Demo Mode sends nothing anywhere.</p>
    <p>Built by Team Pangeran Benawa (solo — Abdilla Al Amin) for HackTheFashion Global'26 · Track: Try-On Commerce · Photos: Unsplash License (see ATTRIBUTION.md) · Code: MIT</p>
  </footer>`
}

function render() {
  const view = ROUTES[state.route] || renderRack
  // Everything below the topbar lives in one centred container, so no
  // tab hugs the left edge of a wide screen (bug hunt 11 Dec).
  const [head, notice] = headerHTML().split('</header>')
  app.innerHTML = `${head}</header><main class="page">${notice}${view()}${footerHTML()}</main>`
  afterRender()
}

/* ---------------- Rack ---------------- */

function garmentCard(g) {
  const cpw = costPerWear(g.price, g.wearsPerMonth)
  const vers = versatilityScore(looksUsingGarment(g.id), g.category)
  return `
  <article class="card">
    <img src="${g.image}" alt="${esc(g.name)}">
    <div class="card-body">
      <div class="card-top"><h3>${esc(g.name)}</h3><span class="price">$${g.price}</span></div>
      <p class="muted">${esc(g.category)} · ${esc(g.fabric)}</p>
      <p>${esc(g.blurb)}</p>
      <p class="stat">Cost per wear: <strong>${fmtMoney(cpw.perWear)}</strong> <span class="muted">(${esc(cpw.formula)})</span></p>
      <p class="stat">Versatility: <strong>${vers.score}/100</strong> <span class="muted">· starts at ${vers.base} for ${esc(g.category)} (staples pair with more), +${vers.perLook} per saved look · in ${vers.looks} saved look${vers.looks === 1 ? '' : 's'}</span></p>
      <div class="card-actions">
        <button class="btn primary" data-try="${g.id}">Try on</button>
        ${state.currentLook.includes(g.id)
          ? `<button class="btn in-look" data-addlook="${g.id}" title="Remove from your current look">✓ In your look — remove</button>`
          : `<button class="btn" data-addlook="${g.id}">+ Add to look</button>`}
      </div>
    </div>
  </article>`
}

function renderRack() {
  const list = state.category === 'All' ? GARMENTS : GARMENTS.filter((g) => g.category === state.category)
  return `
  <section class="hero">
    <img src="assets/hero-rack.jpg" alt="A clothing rack in a shop" class="hero-img">
    <div class="hero-text">
      <h1>A shoppable fitting room, not a demo button.</h1>
      <p>Upload your photo once, try on a curated rack, get a deterministic fit verdict and a size recommendation for every garment — and see what each outfit really costs you per wear.</p>
      <p class="impact-strip"><strong>Why:</strong> industry reporting puts online apparel returns around 20–30% of orders, with fit/size the dominant reason. A try-on image answers “how does it look?” — Fitting Room also answers “which size, at what return risk, for how much per wear?” <em>before</em> anything ships.</p>
      <div class="hero-actions">
        <button class="btn primary big" data-goto="fitting-room">Open the Fitting Room</button>
        <a class="btn big" href="#/how-it-works">How it works</a>
      </div>
      <p class="muted">12 garments · 3 sample models · Fit Verdict Engine · Lookbook · Cost-per-wear · Demo Mode (free)</p>
    </div>
  </section>
  <section>
    ${noticeHTML()}
    <div class="rack-head">
      <h2>The Rack</h2>
      <div class="filters">${CATEGORIES.map((c) => `<button class="chip ${state.category === c ? 'active' : ''}" data-cat="${c}">${c}</button>`).join('')}</div>
    </div>
    <div class="grid">${list.map(garmentCard).join('')}</div>
  </section>`
}

/* ---------------- Fitting Room ---------------- */

function modelPickerHTML() {
  const cards = MODELS.map(
    (m) => `
    <button class="model-card ${!state.uploadedPhoto && state.modelId === m.id ? 'selected' : ''}" data-model="${m.id}">
      <img src="${m.image}" alt="Sample model ${esc(m.name)}">
      <strong>${esc(m.name)}</strong><span class="muted">${esc(m.note)}</span>
    </button>`
  ).join('')
  return `
  <div class="step">
    <h3>1 · Choose a person photo</h3>
    <p class="muted">Sample models are openly licensed stock photos of adults. Or upload your own photo — it stays in your browser and is never sent anywhere in Demo Mode.</p>
    <div class="model-grid">${cards}</div>
    ${state.uploadedPhoto
      ? ''
      : `<p class="ok">Selected model: ${esc(currentModel().name)}${state.modelChosen ? '' : ' (default — pick Daniel or Theo above, or upload your own photo, to change it)'}.</p>`}
    <div class="upload-row">
      <label class="btn">Upload your photo
        <input type="file" id="upload-photo" accept="image/jpeg,image/png" hidden>
      </label>
      ${state.uploadedPhoto ? `<span class="ok">Using: ${esc(state.uploadedName || 'your photo')} <button class="btn small" data-clear-upload>Use a sample model instead</button></span>` : '<span class="muted">JPEG/PNG, max 4 MB, one adult (facing the camera works best).</span>'}
    </div>
  </div>`
}

function measurementsSummaryHTML() {
  const m = measurements()
  const { errors } = bodyValidation()
  const rejected = ['chest', 'waist', 'hips'].filter((k) => errors[k])
  const rejectedNote = rejected.length
    ? ` <span class="warn">Not used: ${rejected.map((k) => `${k} ${esc(state[k])} cm (outside the plausible range)`).join(', ')} — see the message below.</span>`
    : ''
  if (m) {
    return `<span id="measurements-summary" class="ok">Measurements set: ${Object.entries(m).map(([k, v]) => `${k} ${v} cm`).join(' · ')}${rejectedNote}</span>`
  }
  return `<span id="measurements-summary" class="muted">Enter chest / waist / hips directly, or estimate them. The verdict needs at least one valid region.${rejectedNote}</span>`
}

function measurementErrorsHTML() {
  const { errors } = bodyValidation()
  const messages = Object.values(errors)
  if (state.estimateError) messages.push(state.estimateError)
  if (messages.length === 0) return '<div id="measurement-errors"></div>'
  return `<div id="measurement-errors" class="error-box" role="alert">${messages.map((m) => `<p>${esc(m)}</p>`).join('')}</div>`
}

function measurementsHTML() {
  return `
  <div class="step">
    <h3>2 · Your measurements <span class="muted">(for the Fit Verdict Engine — deterministic, 0 credits)</span></h3>
    <div class="form-grid">
      <label>Gender
        <select id="f-gender">
          <option value="women" ${state.gender === 'women' ? 'selected' : ''}>Women</option>
          <option value="men" ${state.gender === 'men' ? 'selected' : ''}>Men</option>
        </select>
      </label>
      <label>Height (cm) <input id="f-height" type="number" min="120" max="220" value="${esc(state.heightCm)}" placeholder="e.g. 168"></label>
      <label>Weight (kg) <input id="f-weight" type="number" min="30" max="200" value="${esc(state.weightKg)}" placeholder="e.g. 62"></label>
      <label>Chest (cm) <input id="f-chest" type="number" min="55" max="160" value="${esc(state.chest)}" placeholder="55–160"></label>
      <label>Waist (cm) <input id="f-waist" type="number" min="45" max="160" value="${esc(state.waist)}" placeholder="45–160"></label>
      <label>Hips (cm) <input id="f-hips" type="number" min="55" max="170" value="${esc(state.hips)}" placeholder="55–170"></label>
    </div>
    ${measurementErrorsHTML()}
    <div class="form-actions">
      <button class="btn" id="estimate-btn">Estimate from height &amp; weight</button>
      ${state.estimated ? '<span class="warn">Measurements below are estimates from height/weight — measure with a tape for the most reliable verdict.</span>' : ''}
      ${measurementsSummaryHTML()}
    </div>
  </div>`
}

function garmentPickerHTML() {
  const list = GARMENTS
  return `
  <div class="step">
    <h3>3 · Pick a garment</h3>
    <div class="mini-grid">
      ${list
        .map(
          (g) => `
        <button class="mini-card ${state.garmentId === g.id ? 'selected' : ''}" data-garment="${g.id}">
          <img src="${g.image}" alt="${esc(g.name)}">
          <strong>${esc(g.name)}</strong><span>$${g.price} · ${esc(g.category)}</span>
        </button>`
        )
        .join('')}
    </div>
    ${state.garmentId ? verdictHTML(garmentById(state.garmentId)) : '<p class="muted">Pick a garment to see its fit verdict, size recommendation and cost per wear.</p>'}
  </div>`
}

function verdictTone(verdict) {
  if (verdict === 'Ideal') return 'good'
  if (verdict === 'Slightly snug' || verdict === 'Loose') return 'warn'
  return 'bad' // Too snug / Too loose / Too small
}

function verdictHTML(g) {
  const m = measurements()
  if (!g) return ''
  const cpw = costPerWear(g.price, g.wearsPerMonth)
  const vers = versatilityScore(looksUsingGarment(g.id), g.category)
  let verdictBlock = '<p class="muted">Add your measurements above to get a fit verdict for this garment.</p>'
  if (m) {
    const v = fitVerdict(g, m)
    const selectedSize = state.sizeManual && state.sizeOverride ? state.sizeOverride : v.bestSize
    const sizeOptions = g.sizes
      .map((s) => `<option value="${s}" ${s === selectedSize ? 'selected' : ''}>${s}</option>`)
      .join('')
    const stepsAway = Math.abs(g.sizes.indexOf(selectedSize) - g.sizes.indexOf(v.bestSize))
    const selectedScore = v.perSize.find((s) => s.size === selectedSize)?.score
    const sizeNotes = []
    if (state.sizeManual && selectedSize !== v.bestSize) {
      sizeNotes.push(`<p class="warn">You picked size ${esc(selectedSize)} yourself — the recommended best size for these measurements is ${esc(v.bestSize)}.</p>`)
    }
    if (stepsAway >= 2) {
      sizeNotes.push(
        `<p class="warn-box">⚠ Size ${esc(selectedSize)} is ${stepsAway} sizes away from the recommended ${esc(v.bestSize)} (fit score ${selectedScore}/100 vs ${v.bestScore}/100) — expect a ${g.sizes.indexOf(selectedSize) > g.sizes.indexOf(v.bestSize) ? 'much looser' : 'much tighter'} fit than intended.</p>`
      )
    }
    const risk = returnRiskBand(v.verdict)
    verdictBlock = `
    <div class="verdict">
      <div class="verdict-head"><span class="verdict-label ${verdictTone(v.verdict)}">${esc(v.verdict)}</span><span>Best size: <strong>${esc(v.bestSize)}</strong> · Fit score <strong>${v.bestScore}/100</strong></span></div>
      <p class="decision-line"><strong>Decision:</strong> order size <strong>${esc(v.bestSize)}</strong> · $${g.price} · ${fmtMoney(cpw.perWear)} per wear · return-risk band <strong>${esc(risk.band)}</strong> <span class="muted">(deterministic heuristic from the verdict — ${esc(risk.note)} Not a measured probability.)</span></p>
      <ul>${v.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
      <p class="muted">All sizes: ${v.perSize.map((s) => `${s.size} ${s.score}`).join(' · ')}</p>
      <label>Size to try on:
        <select id="f-size">${sizeOptions}</select>
      </label>
      ${sizeNotes.join('')}
    </div>`
  }
  return `
  <div class="garment-detail" id="garment-detail">
    <h4>${esc(g.name)} — $${g.price} <span class="muted">· ${esc(g.fabric)}</span></h4>
    ${verdictBlock}
    <p class="stat">Cost per wear: <strong>${fmtMoney(cpw.perWear)}</strong> <span class="muted">(${esc(cpw.formula)})</span></p>
    <p class="stat">Versatility: <strong>${vers.score}/100</strong> <span class="muted">· starts at ${vers.base} for ${esc(g.category)}, +${vers.perLook} per saved look · in ${vers.looks} saved look${vers.looks === 1 ? '' : 's'}</span></p>
  </div>`
}

function tryOnHTML() {
  const g = state.garmentId ? garmentById(state.garmentId) : null
  const model = currentModel()
  const ready = g && model
  const cost = CREDIT_COST_PER_GARMENT
  // The shopper is about to spend 1 credit on the garment selected above
  // if it is not already in the look — count it (audit finding F14).
  const lookCost = lookCreditCost() + (g && !state.currentLook.includes(g.id) ? 1 : 0)
  const lookCostLabel =
    g && !state.currentLook.includes(g.id) ? 'This look, including the garment selected above' : 'This look so far'
  // Real remaining balance when /api/account answered; otherwise say only
  // what is true (the original budget) — never a stale number that could
  // be read as the current balance (fresh-eyes audit 11 Dec).
  const balanceLabel =
    state.liveCredits != null
      ? `Live balance right now: <strong>${state.liveCredits} of ${CREDIT_BUDGET} credits</strong> remaining.`
      : `Original team budget: ${CREDIT_BUDGET} credits.`
  return `
  <div class="step">
    <h3>4 · Consent, then try it on</h3>
    <label class="consent">
      <input type="checkbox" id="f-consent" ${state.consent ? 'checked' : ''}>
      <span>I confirm the person in this photo is an adult who agreed to this try-on, and I have the right to use both the person photo and the garment photo. No photos of minors, ever.</span>
    </label>
    <p class="credit-line">Credit cost, shown before you confirm: <strong>${cost} credit</strong> per garment when live · <strong>0 credits</strong> in Demo Mode. ${lookCostLabel}: <strong>${lookCost} credit${lookCost === 1 ? '' : 's'}</strong> when live. ${balanceLabel}</p>
    <div class="try-actions">
      <button class="btn primary big" id="try-demo" ${ready && state.consent && !state.busy ? '' : 'disabled'}>Try on — Demo Mode (free)</button>
      <button class="btn big" id="try-live" ${ready && state.consent && !state.busy ? '' : 'disabled'}>Try on — Live (Clothsy API)</button>
    </div>
    ${state.busy ? `<p class="progress">${esc(state.progress)}</p><div class="spinner" aria-hidden="true"></div>` : ''}
    ${state.liveError ? `<p class="error-box">${esc(state.liveError)} <a href="#/how-it-works">Why is live unavailable?</a></p>` : ''}
    ${!state.consent ? '<p class="muted">Tick the consent box to enable try-on.</p>' : ''}
    ${!g ? '<p class="muted">Pick a garment in step 3 first.</p>' : ''}
  </div>`
}

function lookBarHTML() {
  if (state.currentLook.length === 0) {
    return `
  <div class="lookbar">
    <p class="muted">Your current look is empty — add garments with “+ Add to look” to build a complete outfit (max 3 pieces: top + bottom + outerwear, or dress + outerwear).</p>
    <div class="lookbar-actions">
      <button class="btn primary" id="save-look" disabled title="Add at least one garment to your current look first">Save look to Lookbook</button>
      <span class="muted">Add at least one garment first — saving never silently includes the garment you merely selected.</span>
    </div>
  </div>`
  }
  return `
  <div class="lookbar">
    <strong>Current look (${state.currentLook.length}/${MAX_GARMENTS_PER_LOOK}) — live cost ${lookCreditCost()} credit${lookCreditCost() === 1 ? '' : 's'} · demo cost 0:</strong>
    <div class="lookbar-items">
      ${state.currentLook
        .map((id) => {
          const g = garmentById(id)
          return `<span class="look-chip"><img src="${g.image}" alt=""><span>${esc(g.name)}</span><button data-remove-look-item="${id}" title="Remove">×</button></span>`
        })
        .join('')}
    </div>
    <div class="lookbar-actions">
      <button class="btn primary" id="save-look">Save look to Lookbook</button>
      <button class="btn" id="clear-look">Clear look</button>
    </div>
  </div>`
}

function resultHTML() {
  const r = state.result
  if (!r) return ''
  const g = garmentById(r.garmentId)
  const badge = r.simulated
    ? '<span class="badge badge-demo">SIMULATED PREVIEW — not a live Clothsy AI result</span>'
    : '<span class="badge badge-live">AI-generated try-on (Clothsy API)</span>'
  const latency = r.simulated
    ? `Simulated in ${r.latencyMs} ms — demo only, not a live API time. Six model+garment pairs already show real pre-generated Clothsy results in Demo Mode.`
    : r.pregenerated
      ? `Generated in ${(r.latencyMs / 1000).toFixed(1)} s by the live Clothsy API on ${r.generatedAt} (pre-generated, measured end to end). Demo Mode shows it for free — 0 credits.`
      : `Generated in ${(r.latencyMs / 1000).toFixed(1)} s (live Clothsy API, measured end to end).`
  const inLook = state.currentLook.includes(g.id)
  return `
  <section class="result">
    <h3>Your try-on result — ${esc(g.name)} on ${esc(currentModel().name)}</h3>
    <div class="result-grid">
    <div class="compare-wrap">
      <div class="compare">
        <img class="compare-before" src="${r.beforeSrc}" alt="Before: ${esc(currentModel().name)}">
        <div class="compare-after" id="compare-after"><img src="${r.afterSrc}" alt="After: ${r.simulated ? 'simulated try-on' : 'AI try-on'} of ${esc(g.name)}"></div>
        <div class="compare-divider" id="compare-divider"></div>
      </div>
      <input type="range" id="compare-slider" min="0" max="100" value="50" aria-label="Before / after slider">
      <div class="compare-labels"><span>Before</span><span>After ${r.simulated ? '(simulated)' : ''}</span></div>
    </div>
    <div class="result-side">
    <p>${badge}</p>
    <p class="stat">${esc(latency)}</p>
    ${r.simulated ? '<p class="muted">How this preview was made: the garment photo was composited over the model photo in your browser with a feathered mask. No AI ran, no photo left your device. Six model+garment pairs already show real pre-generated Clothsy results instead of this simulation.</p>' : ''}
    ${r.pregenerated ? '<p class="muted">How this result was made: generated by the live Clothsy API on 11 Dec 2026 and saved, so Demo Mode can show a real AI try-on for free (0 credits). Other model+garment pairs still use the labelled simulation until they are generated live.</p>' : ''}
    <div class="result-actions">
      ${inLook
        ? '<button class="btn primary in-look" id="result-add-look" disabled>✓ In your current look</button>'
        : '<button class="btn primary" id="result-add-look">+ Add to current look</button>'}
      <button class="btn" id="result-save-look">Save look to Lookbook</button>
      <button class="btn" id="result-again">Try another garment</button>
    </div>
    </div>
    </div>
  </section>`
}

function renderFittingRoom() {
  return `
  <section>
    <h2>Fitting Room</h2>
    ${noticeHTML()}
    <p class="muted">Four steps. The fit verdict is deterministic and free; the try-on itself is Demo Mode (free — real pre-generated Clothsy AI results for 6 model+garment pairs, a labelled simulation for the rest) or the live Clothsy API (1 credit per garment).</p>
    ${modelPickerHTML()}
    ${measurementsHTML()}
    ${garmentPickerHTML()}
    ${tryOnHTML()}
    ${lookBarHTML()}
    ${resultHTML()}
  </section>`
}

/* ---------------- Lookbook ---------------- */

const SOURCE_LABELS = {
  live: 'Live AI try-on (Clothsy API)',
  pregenerated: 'AI pre-generated (Clothsy API, Demo Mode)',
  simulated: 'Simulated preview (composite, not AI)',
  'live-nosrc': 'Live AI try-on (image not saved with this look)',
  'not-tried': 'Not tried on yet — garment photo'
}

/**
 * Per-piece provenance for a saved look. New looks store pieces[]
 * ({garmentId, source, src}); older looks fall back to the pre-generated
 * map and the look-level flags. The label always matches the image.
 */
function pieceInfo(look, garment) {
  const stored = (look.pieces || []).find((pc) => pc.garmentId === garment.id)
  if (stored) return { garment, source: stored.source, src: stored.src || null }
  const pre = look.modelId !== 'upload' ? pregeneratedEntry(look.modelId, garment.id) : null
  if (pre) return { garment, source: 'pregenerated', src: pre.src }
  if (look.simulated === false) return { garment, source: 'live-nosrc', src: null }
  return { garment, source: 'not-tried', src: null }
}

function lookPieces(look) {
  return (look.garmentIds || [])
    .map((id) => garmentById(id))
    .filter(Boolean)
    .map((g) => pieceInfo(look, g))
}

/**
 * The card's main image is a real try-on result — never the model's
 * original photo. Priority: live result, pre-generated AI result,
 * stored simulated preview; otherwise a simulated composite is
 * generated in the browser (labelled as such) for stock models.
 */
function lookHeroHTML(look) {
  const pieces = lookPieces(look)
  const model = look.modelId === 'upload' ? null : modelById(look.modelId)
  const rank = { live: 0, pregenerated: 1, simulated: 2 }
  const withSrc = pieces.filter((pc) => pc.src).sort((a, b) => (rank[a.source] ?? 3) - (rank[b.source] ?? 3))
  if (withSrc.length > 0) {
    const hero = withSrc[0]
    const others = pieces.length > 1 ? ' Other pieces are listed below.' : ''
    return `
      <img class="look-hero" src="${hero.src}" alt="Try-on result: ${esc(hero.garment.name)}${model ? ` on ${esc(model.name)}` : ''}">
      <p class="look-hero-caption">${esc(hero.garment.name)} — ${esc(SOURCE_LABELS[hero.source] || hero.source)}.${others}</p>`
  }
  if (model && pieces.length > 0) {
    const hero = pieces[0]
    return `
      <img class="look-hero" data-sim-hero="${esc(model.id)}:${esc(hero.garment.id)}" src="${hero.garment.image}" alt="Simulated preview of ${esc(hero.garment.name)} on ${esc(model.name)}">
      <p class="look-hero-caption">${esc(hero.garment.name)} on ${esc(model.name)} — Simulated preview (composite generated in your browser, not AI).${pieces.length > 1 ? ' Other pieces are listed below.' : ''}</p>`
  }
  const first = pieces[0]
  return `
      ${first ? `<img class="look-hero" src="${first.garment.image}" alt="${esc(first.garment.name)} (garment photo)">` : '<div class="look-noimg">No image</div>'}
      <p class="look-hero-caption">Garment photo — the try-on used your uploaded photo, which is never stored, so no result image was saved.</p>`
}

function lookSourceSummary(look) {
  const sources = [...new Set(lookPieces(look).map((pc) => pc.source))]
  if (sources.includes('live') || sources.includes('live-nosrc')) {
    return sources.includes('pregenerated') ? 'Live + AI pre-generated' : 'Live'
  }
  if (sources.includes('pregenerated')) return 'Demo (AI pre-generated)'
  if (sources.includes('simulated')) return 'Demo (simulated)'
  return 'Not tried on yet'
}

function lookPiecesHTML(look) {
  return `<ul class="look-piece-list">${lookPieces(look)
    .map(
      (pc) => `<li><img src="${pc.src || pc.garment.image}" alt=""><span><strong>${esc(pc.garment.name)}</strong> — ${esc(SOURCE_LABELS[pc.source] || pc.source)}</span></li>`
    )
    .join('')}</ul>`
}

function renderLookbook() {
  const looks = loadLooks()
  const compareLooks = state.compare.map((id) => lookById(id)).filter(Boolean)
  const cards = looks
    .map((l) => {
      const garments = (l.garmentIds || []).map((id) => garmentById(id)).filter(Boolean)
      const cost = garments.length * CREDIT_COST_PER_GARMENT
      const confirming = state.confirmDeleteId === l.id
      return `
      <article class="card look-card">
        ${lookHeroHTML(l)}
        <div class="card-body">
          <h3>${esc(l.title || 'Untitled look')}</h3>
          <p class="muted">${new Date(l.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} · ${esc(lookSourceSummary(l))} · ${garments.length} piece${garments.length === 1 ? '' : 's'} · live cost ${cost} credit${cost === 1 ? '' : 's'}</p>
          ${lookPiecesHTML(l)}
          <div class="card-actions">
            <button class="btn small" data-compare="${l.id}">${state.compare.includes(l.id) ? '✓ Comparing' : 'Compare'}</button>
            <button class="btn small" data-share="${l.id}">Share</button>
            ${confirming
              ? `<button class="btn small danger" data-delete-look="${l.id}">Confirm delete?</button>
                 <button class="btn small" data-cancel-delete>Cancel</button>`
              : `<button class="btn small danger" data-delete-look="${l.id}">Delete</button>`}
          </div>
        </div>
      </article>`
    })
    .join('')
  const compareBlock =
    compareLooks.length === 2
      ? `
    <section class="compare-looks">
      <h3>Side by side</h3>
      <div class="compare-looks-grid">
        ${compareLooks
          .map((l) => {
            const garments = (l.garmentIds || []).map((id) => garmentById(id)).filter(Boolean)
            return `<div class="compare-look-col">${lookHeroHTML(l)}<h4>${esc(l.title || 'Look')}</h4>${lookPiecesHTML(l)}<p>Total: $${garments.reduce((s, g) => s + g.price, 0)} · live cost ${garments.length} credit${garments.length === 1 ? '' : 's'}</p></div>`
          })
          .join('')}
      </div>
      <button class="btn" id="clear-compare">Clear comparison</button>
    </section>`
      : ''
  const undoBlock = state.deletedLook
    ? `<p class="notice-inline" role="status">Deleted “${esc(state.deletedLook.title || 'look')}”. <button class="btn small" data-undo-delete>Undo</button> <button class="btn small" data-dismiss-notice>Dismiss</button></p>`
    : ''
  return `
  <section>
    <h2>Lookbook</h2>
    <p class="muted">Saved looks live in this browser only. Build a look in the Fitting Room (top + bottom + outerwear, or dress + outerwear), save it here, compare two looks, share one.</p>
    ${noticeHTML()}
    ${undoBlock}
    ${looks.length === 0
      ? `<div class="empty-state">
           <h3>No saved looks yet</h3>
           <p>Your lookbook is empty. Head to the Fitting Room, try something on, add pieces to your look, and save it — it will appear here with its try-on image.</p>
           <p><a class="btn primary big" href="#/fitting-room">Open the Fitting Room</a> <a class="btn big" href="#/rack">Browse the Rack</a></p>
         </div>`
      : `<div class="grid">${cards}</div>`}
    ${compareBlock}
  </section>`
}

/* ---------------- How it works ---------------- */

function renderHowItWorks() {
  return `
  <section class="how">
    <h2>How it works</h2>
    <div class="how-grid">
    <div class="how-card how-wide">
    <h3>The experience</h3>
    <ol>
      <li><strong>Pick a person.</strong> A sample model (Maya is the stated default), or your own photo (stays in your browser).</li>
      <li><strong>Enter measurements.</strong> Chest, waist, hips — or estimate from height and weight. The Fit Verdict Engine is deterministic: same numbers, same verdict, every time.</li>
      <li><strong>Pick a garment.</strong> 12 pieces across tops, bottoms, dresses and outerwear, each with a real size chart, a price and a cost-per-wear.</li>
      <li><strong>Try it on.</strong> Demo Mode (free — real pre-generated AI results for 6 pairs, labelled simulation for the rest) or Live (Clothsy API, 1 credit per garment).</li>
      <li><strong>Build a look.</strong> Chain garments into a complete outfit, see the credit cost up front, save it to your Lookbook, compare looks side by side.</li>
    </ol>
    </div>
    <div class="how-card how-wide">
    <h3>Judge quick path (60 seconds, 0 credits)</h3>
    <ol>
      <li>Open the <strong>Fitting Room</strong> — Maya is the stated default model.</li>
      <li>Enter chest 86, waist 70 (cm), then pick the <strong>Classic White Tee</strong>: read the Fit Verdict (Ideal, size M), decision line and return-risk band.</li>
      <li>Tick consent and run <strong>Demo Mode</strong>: a real Clothsy AI result from 11 Dec 2026, with its measured latency and before/after slider.</li>
      <li>Add the tee plus a bottom to a look, save it, and compare two looks in the <strong>Lookbook</strong> — every piece carries its own source label.</li>
    </ol>
    <p class="muted">Live try-on (1 credit per garment) is also ready for any other pair; the credit cost is always shown before you confirm.</p>
    </div>
    <div class="how-card">
    <h3>The Clothsy API (live path)</h3>
    <p>Live try-on goes through our own serverless proxy (<code>POST /api/tryon</code>, <code>GET /api/tryon/:id</code>). The browser never sees the API key — it lives in the <code>CLOTHSY_API_KEY</code> environment variable on the server. The client sends an idempotency key with every try-on, polls every 2.5 seconds, and maps Clothsy error codes (401 / 402 / 403 / 413 / 422 / 429) to plain-language messages. The proxy routes are real implementations that answer 503 while the key is unset: they resolve each image reference first (relative path → absolute deployment URL, uploaded photo → POST /images, then the returned image id) before calling Clothsy — see <code>api/imageRefs.js</code> and <code>INTEGRATION.md</code> §2. The key arrived 11 Dec 2026; the first live try-on (Maya + Classic White Tee, 22 s, 1 credit) and the 422 bad-photo test both passed — see <code>CREDITS_LOG.md</code>.</p>
    </div>
    <div class="how-card">
    <h3>Demo Mode (what you see today)</h3>
    <p>Six model+garment pairs show real results generated by the live Clothsy API on 11 Dec 2026 (Maya + white tee / floral midi dress / denim trucker; Daniel + navy blazer / white shirt; Theo + grey hoodie) — each carries an <strong>AI-generated try-on (Clothsy API)</strong> badge and the real generation latency, and costs 0 credits in Demo Mode. Any other pair runs as a labelled simulation: the garment photo is composited over the model photo in your browser. No AI runs, no photo leaves your device, and the result carries a <strong>SIMULATED PREVIEW</strong> badge plus the real measured compositing time (labelled as demo-only, not a live API latency). The flow — verdict, slider, lookbook, credit preview — is identical to the live flow, so judges can test everything without spending a credit.</p>
    </div>
    <div class="how-card">
    <h3>Fit Verdict Engine</h3>
    <p>For each size, the engine compares your body measurements to the garment's size chart and scores every region (chest / waist / hips) against the ideal ease range for that garment's cut. Verdicts: Ideal, Slightly snug, Loose, Too snug — try another cut, Too loose — try another cut, and Too small — size up (or pick another cut). The formula is in <code>src/fitEngine.js</code> and covered by unit tests — nothing to take on trust.</p>
    </div>
    <div class="how-card">
    <h3>Credit budget</h3>
    <p>Each team starts with 100 try-on credits, 1 credit per finished try-on, failures refunded automatically. The app shows the credit cost <em>before</em> you confirm, sends a deterministic idempotency key per person+garment combination so a retry is designed not to render or charge twice, and logs every live try-on in <code>CREDITS_LOG.md</code>. Demo Mode costs 0 credits.</p>
    </div>
    <div class="how-card">
    <h3>Responsible use</h3>
    <p>Every try-on requires a consent tick: the person in the photo is an adult who agreed, and you have the right to use both images. No photos of minors, no deceptive or explicit content. Uploaded photos are processed locally in Demo Mode and never uploaded anywhere.</p>
    </div>
    </div>
  </section>`
}

/**
 * Refresh ONLY the verdict block + measurements summary, in place.
 * A full render() here would replace the form inputs while the shopper is
 * typing/tabbing between them — focus is lost and a value typed into the
 * replaced input is silently dropped (caught by e2e: waist 70 vanished).
 * The consent checkbox still uses a full render (its state drives the
 * try-on buttons, and clicking a checkbox is a discrete action).
 */
function refreshVerdict() {
  // The size dropdown follows the new best size after measurements
  // change, unless the shopper picked a size themselves (then the
  // verdict block shows a note instead of silently overriding them).
  if (!state.sizeManual) state.sizeOverride = null
  const errorsEl = document.getElementById('measurement-errors')
  if (errorsEl) {
    const tmp = document.createElement('div')
    tmp.innerHTML = measurementErrorsHTML()
    errorsEl.replaceWith(tmp.firstElementChild)
  }
  const { errors } = bodyValidation()
  const fieldIds = { heightCm: 'f-height', weightKg: 'f-weight', chest: 'f-chest', waist: 'f-waist', hips: 'f-hips' }
  for (const [field, id] of Object.entries(fieldIds)) {
    const input = document.getElementById(id)
    if (input) {
      input.classList.toggle('invalid', Boolean(errors[field]))
      input.setAttribute('aria-invalid', errors[field] ? 'true' : 'false')
    }
  }
  const detail = document.getElementById('garment-detail')
  if (detail && state.garmentId) {
    const g = garmentById(state.garmentId)
    const tmp = document.createElement('div')
    tmp.innerHTML = verdictHTML(g)
    detail.replaceWith(tmp.firstElementChild)
    bindSizeSelect()
  }
  const summary = document.getElementById('measurements-summary')
  if (summary) {
    const tmp = document.createElement('div')
    tmp.innerHTML = measurementsSummaryHTML()
    summary.replaceWith(tmp.firstElementChild)
  }
}

function bindSizeSelect() {
  const sizeEl = document.getElementById('f-size')
  if (sizeEl) {
    sizeEl.addEventListener('change', () => {
      state.sizeOverride = sizeEl.value
      state.sizeManual = true
      refreshVerdict() // show the manual-pick note / far-size warning
    })
  }
}

/* ---------------- events ---------------- */

function bind(el, event, selector, handler) {
  if (!el) return
  el.addEventListener(event, (e) => {
    const t = e.target.closest(selector)
    if (t) handler(t, e)
  })
}

function syncMeasurementsFromForm() {
  const get = (id) => {
    const el = document.getElementById(id)
    return el ? el.value.trim() : ''
  }
  state.gender = get('f-gender') || state.gender
  state.heightCm = get('f-height')
  state.weightKg = get('f-weight')
  state.chest = get('f-chest')
  state.waist = get('f-waist')
  state.hips = get('f-hips')
  // Deliberately NOT reading #f-size here: syncing the form must not pin
  // the previously shown size as an override when measurements change.
  const consentEl = document.getElementById('f-consent')
  if (consentEl) state.consent = consentEl.checked
}

let delegatedBound = false
let validationTimer = null
function bindDelegatedOnce() {
  if (delegatedBound) return
  delegatedBound = true
  bind(app, 'click', '[data-goto]', (t) => go(t.dataset.goto))
  bind(app, 'click', '[data-cat]', (t) => {
    state.category = t.dataset.cat
    render()
  })
  bind(app, 'click', '[data-try]', (t) => {
    state.garmentId = t.dataset.try
    state.result = null
    go('fitting-room')
  })
  bind(app, 'click', '[data-addlook]', (t) => {
    const id = t.dataset.addlook
    if (state.currentLook.includes(id)) {
      state.currentLook = state.currentLook.filter((x) => x !== id)
      state.notice = `Removed ${garmentById(id)?.name || 'garment'} from your look (${state.currentLook.length}/${MAX_GARMENTS_PER_LOOK} pieces).`
    } else {
      addToLook(id) // sets the added/replaced feedback notice
    }
    render()
  })
  bind(app, 'click', '[data-dismiss-notice]', () => {
    state.notice = ''
    state.deletedLook = null
    render()
  })
  bind(app, 'click', '[data-model]', (t) => {
    state.modelId = t.dataset.model
    state.modelChosen = true
    state.uploadedPhoto = null
    state.uploadedName = ''
    state.result = null
    render()
  })
  bind(app, 'click', '[data-garment]', (t) => {
    syncMeasurementsFromForm()
    state.garmentId = t.dataset.garment
    state.sizeOverride = null
    state.sizeManual = false
    state.result = null
    render()
  })
  bind(app, 'click', '[data-clear-upload]', () => {
    state.uploadedPhoto = null
    state.uploadedName = ''
    render()
  })
  bind(app, 'click', '[data-remove-look-item]', (t) => {
    state.currentLook = state.currentLook.filter((id) => id !== t.dataset.removeLookItem)
    render()
  })
  bind(app, 'click', '[data-delete-look]', (t) => {
    const id = t.dataset.deleteLook
    if (state.confirmDeleteId !== id) {
      state.confirmDeleteId = id // first click arms the confirmation
      render()
      return
    }
    state.deletedLook = lookById(id) // kept for Undo
    removeLook(id)
    state.compare = state.compare.filter((x) => x !== id)
    state.confirmDeleteId = null
    state.notice = ''
    render()
  })
  bind(app, 'click', '[data-cancel-delete]', () => {
    state.confirmDeleteId = null
    render()
  })
  bind(app, 'click', '[data-undo-delete]', () => {
    if (state.deletedLook) {
      addLook(state.deletedLook) // same id/createdAt: a true restore
      state.notice = `Restored “${state.deletedLook.title || 'look'}”.`
      state.deletedLook = null
    }
    render()
  })
  bind(app, 'click', '[data-compare]', (t) => {
    const id = t.dataset.compare
    state.compare = state.compare.includes(id)
      ? state.compare.filter((x) => x !== id)
      : [...state.compare.slice(-1), id]
    render()
  })
  bind(app, 'click', '[data-share]', async (t) => {
    const l = lookById(t.dataset.share)
    if (!l) return
    const garments = (l.garmentIds || []).map((id) => garmentById(id)).filter(Boolean)
    const text = `My Fitting Room look: ${garments.map((g) => `${g.name} ($${g.price})`).join(' + ')} — total $${garments.reduce((s, g) => s + g.price, 0)}. Built with Fitting Room (HackTheFashion Global'26, Team Pangeran Benawa).`
    try {
      await navigator.clipboard.writeText(text)
      t.textContent = 'Copied!'
      setTimeout(() => render(), 1200)
    } catch {
      window.prompt('Copy your look:', text)
    }
  })
}

function afterRender() {
  bindDelegatedOnce()

  const upload = document.getElementById('upload-photo')
  if (upload) {
    upload.addEventListener('change', async () => {
      const file = upload.files && upload.files[0]
      if (!file) return
      try {
        state.uploadedPhoto = await readUploadAsDataUrl(file)
        state.uploadedName = file.name
        state.result = null
        render()
      } catch (err) {
        alert(err.message)
      }
    })
  }

  for (const id of ['f-gender', 'f-height', 'f-weight', 'f-chest', 'f-waist', 'f-hips', 'f-size', 'f-consent']) {
    const el = document.getElementById(id)
    if (!el) continue
    el.addEventListener('change', () => {
      syncMeasurementsFromForm()
      // Size: state only (the select already shows the choice).
      // Consent: full render — the try-on buttons depend on it.
      // Measurements: targeted refresh only (see refreshVerdict) so the
      // form inputs are never replaced while the shopper is typing.
      if (id === 'f-size') {
        state.sizeOverride = el.value
        state.sizeManual = true
        refreshVerdict()
      } else if (id === 'f-consent') render()
      else refreshVerdict()
    })
    if (id.startsWith('f-') && el.tagName === 'INPUT') {
      el.addEventListener('input', () => {
        syncMeasurementsFromForm()
        // Validate live (debounced) so the error box appears while
        // typing — not on blur, where inserting it would shift the
        // layout and swallow the shopper's next click.
        clearTimeout(validationTimer)
        validationTimer = setTimeout(refreshVerdict, 350)
      })
    }
  }

  const estimateBtn = document.getElementById('estimate-btn')
  if (estimateBtn) {
    estimateBtn.addEventListener('click', () => {
      syncMeasurementsFromForm()
      const est = estimateMeasurements({ heightCm: state.heightCm, weightKg: state.weightKg, gender: state.gender })
      if (!est) {
        state.estimateError =
          'Estimate needs a valid height (120–220 cm) and weight (30–200 kg) — ' +
          `you entered height “${state.heightCm || '—'}” and weight “${state.weightKg || '—'}”, so nothing was estimated.`
        refreshVerdict()
        return
      }
      state.estimateError = ''
      state.chest = String(est.chest)
      state.waist = String(est.waist)
      state.hips = String(est.hips)
      state.estimated = true
      render()
    })
  }

  const tryDemo = document.getElementById('try-demo')
  if (tryDemo) tryDemo.addEventListener('click', () => runTryOn('demo'))
  const tryLive = document.getElementById('try-live')
  if (tryLive) tryLive.addEventListener('click', () => runTryOn('live'))

  const saveLookBtn = document.getElementById('save-look')
  if (saveLookBtn) saveLookBtn.addEventListener('click', () => saveCurrentLook(false))
  const clearLookBtn = document.getElementById('clear-look')
  if (clearLookBtn) {
    clearLookBtn.addEventListener('click', () => {
      state.currentLook = []
      state.notice = 'Cleared your current look.'
      render()
    })
  }
  const resultAdd = document.getElementById('result-add-look')
  if (resultAdd) {
    resultAdd.addEventListener('click', () => {
      if (state.result) addToLook(state.result.garmentId)
      render()
    })
  }
  const resultSave = document.getElementById('result-save-look')
  if (resultSave) resultSave.addEventListener('click', () => saveCurrentLook(true))
  const resultAgain = document.getElementById('result-again')
  if (resultAgain) {
    resultAgain.addEventListener('click', () => {
      state.result = null
      const el = document.querySelector('.step:nth-of-type(3)')
      if (el) el.scrollIntoView({ behavior: 'smooth' })
      render()
    })
  }
  const clearCompare = document.getElementById('clear-compare')
  if (clearCompare) {
    clearCompare.addEventListener('click', () => {
      state.compare = []
      render()
    })
  }

  const slider = document.getElementById('compare-slider')
  const after = document.getElementById('compare-after')
  const divider = document.getElementById('compare-divider')
  if (slider && after) {
    const update = () => {
      const v = Number(slider.value)
      after.style.clipPath = `inset(0 0 0 ${v}%)`
      if (divider) divider.style.left = `${v}%`
    }
    slider.addEventListener('input', update)
    update()
  }

  hydrateSimulatedHeroes()
}

const simHeroCache = new Map()
/**
 * Look cards whose hero piece has no stored try-on image get a labelled
 * simulated composite generated in the browser (0 credits, nothing
 * uploaded) instead of the model's original photo.
 */
function hydrateSimulatedHeroes() {
  for (const img of document.querySelectorAll('[data-sim-hero]')) {
    const key = img.dataset.simHero
    if (simHeroCache.has(key)) {
      img.src = simHeroCache.get(key)
      continue
    }
    const [modelId, garmentId] = key.split(':')
    const model = modelById(modelId)
    const garment = garmentById(garmentId)
    if (!model || !garment) continue
    simulateTryOn(model.image, garment.image, garment.category, garment.crop)
      .then((sim) => {
        simHeroCache.set(key, sim.thumbDataUrl || sim.dataUrl)
        img.src = simHeroCache.get(key)
      })
      .catch(() => {
        /* garment photo stays, caption already explains the preview */
      })
  }
}

/**
 * Save the current look. includeResult=true is only for the result
 * panel's own "Save look" button (the result garment joins the look
 * explicitly, with any slot swap reported). The look-bar Save never
 * silently includes the merely-selected garment, and an identical
 * look (same model + pieces) is never duplicated.
 */
function saveCurrentLook(includeResult) {
  let swapNote = ''
  if (includeResult && state.result && !state.currentLook.includes(state.result.garmentId)) {
    const { replacedIds } = addToLook(state.result.garmentId)
    if (replacedIds.length > 0) {
      swapNote = ` (${garmentById(state.result.garmentId).name} replaced ${replacedIds.map((id) => garmentById(id)?.name).filter(Boolean).join(' and ')})`
    }
  }
  if (state.currentLook.length === 0) {
    state.notice = 'Your current look is empty — add at least one garment with “+ Add to look” before saving.'
    render()
    return
  }
  const ids = [...state.currentLook]
  const modelId = state.uploadedPhoto ? 'upload' : state.modelId
  const pieces = ids.map((id) => {
    const tried = state.tryResults[`${modelId}:${id}`]
    if (tried) return { garmentId: id, source: tried.source, src: tried.src }
    const pre = modelId !== 'upload' ? pregeneratedEntry(modelId, id) : null
    if (pre) return { garmentId: id, source: 'pregenerated', src: pre.src }
    return { garmentId: id, source: 'not-tried', src: null }
  })
  const candidate = { modelId, garmentIds: ids }
  if (findDuplicateLook(loadLooks(), candidate)) {
    state.notice =
      'This exact look (same model, same pieces) is already in your Lookbook — it was not saved twice, so Versatility stays honest.'
    render()
    return
  }
  const names = ids.map((id) => garmentById(id).name).join(' + ')
  addLook({
    title: names || 'Untitled look',
    modelId,
    garmentIds: ids,
    pieces,
    // Look-level flags kept for older readers: a look counts as Live
    // only if a piece was actually tried live (audit finding F15).
    simulated: !pieces.some((pc) => pc.source === 'live'),
    pregenerated: pieces.some((pc) => pc.source === 'pregenerated')
  })
  state.currentLook = []
  state.notice = `Saved look: ${names}${swapNote}.`
  go('lookbook')
}

async function runTryOn(mode) {
  const g = garmentById(state.garmentId)
  const model = currentModel()
  if (!g || !model || state.busy) return
  syncMeasurementsFromForm()
  if (!state.consent) {
    alert('Please tick the consent box first.')
    return
  }
  state.busy = true
  state.liveError = ''
  state.result = null
  const m = measurements()
  const verdict = m ? fitVerdict(g, m) : null
  const cpw = costPerWear(g.price, g.wearsPerMonth)
  const vers = versatilityScore(looksUsingGarment(g.id), g.category)

  if (mode === 'demo') {
    try {
      state.progress = 'Preparing photos…'
      render()
      await new Promise((r) => setTimeout(r, 350))
      // Real pre-generated Clothsy result when this stock model+garment
      // pair has one (6 pairs, made 11 Dec 2026); otherwise the labelled
      // canvas simulation. Uploaded photos never have a pre-generated
      // result. A failed image load falls back to the simulation too.
      const pre =
        model.id === 'upload' ? null : await pregeneratedResult(model.id, g.id).catch(() => null)
      if (pre) {
        state.progress = 'Loading pre-generated AI try-on…'
        render()
        state.result = {
          garmentId: g.id,
          modelSrc: model.image,
          beforeSrc: model.image,
          afterSrc: pre.src,
          simulated: false,
          pregenerated: true,
          latencyMs: pre.latencyMs,
          generatedAt: pre.generatedAt,
          verdict,
          cpw,
          versatility: vers
        }
        state.tryResults[`${model.id}:${g.id}`] = { source: 'pregenerated', src: pre.src }
      } else {
        state.progress = 'Compositing simulated preview…'
        render()
        const sim = await simulateTryOn(model.image, g.image, g.category, g.crop)
        state.result = {
          garmentId: g.id,
          modelSrc: model.image,
          beforeSrc: model.image,
          afterSrc: sim.dataUrl,
          simulated: true,
          latencyMs: sim.elapsedMs,
          verdict,
          cpw,
          versatility: vers
        }
        state.tryResults[`${model.id}:${g.id}`] = { source: 'simulated', src: sim.thumbDataUrl || sim.dataUrl }
      }
    } catch (err) {
      state.liveError = `Demo preview failed: ${err.message}`
    } finally {
      state.busy = false
      state.progress = ''
      render()
      const res = document.querySelector('.result')
      if (res) res.scrollIntoView({ behavior: 'smooth' })
    }
    return
  }

  // ---- live path (Clothsy API via our proxy) ----
  try {
    state.progress = 'Starting live try-on… (1 credit will be used if it succeeds)'
    render()
    // NOTE: the client sends the person/garment exactly as it has them —
    // a relative asset path for stock photos (assets/models/maya.jpg) or
    // a data URL for an uploaded photo. The proxy resolves them before
    // calling Clothsy (relative path -> absolute deployment URL, data
    // URL -> uploaded via POST /images first) — see api/tryon.js and
    // api/imageRefs.js. Forwarding the raw values verbatim would fail
    // with 400 INVALID_IMAGE_URL (audit finding F1).
    const started = await startTryon({
      personImage: model.image,
      garmentImage: g.image,
      title: g.name,
      consent: true
    })
    state.progress = 'Live try-on running — polling for the result…'
    render()
    const done = await waitForTryon(started.id, {
      onProgress: ({ status, waitedMs }) => {
        state.progress = `Live try-on ${status}… (${Math.round(waitedMs / 1000)} s)`
        render()
      }
    })
    state.result = {
      garmentId: g.id,
      modelSrc: model.image,
      beforeSrc: model.image,
      afterSrc: done.resultUrl,
      simulated: false,
      latencyMs: done.latencyMs,
      verdict,
      cpw,
      versatility: vers
    }
    state.tryResults[`${model.id}:${g.id}`] = { source: 'live', src: done.resultUrl }
    checkLiveStatus() // refresh the displayed remaining balance after spending
  } catch (err) {
    if (err instanceof ApiNotConfiguredError) {
      state.liveStatus = 'unavailable'
      state.liveError =
        'Live try-on is not available on this deployment right now (the server API key is not configured). Demo Mode above works right now and costs 0 credits.'
    } else if (err instanceof ApiError) {
      state.liveError = `Live try-on failed: ${err.message}`
    } else {
      state.liveError = `Live try-on failed: ${err.message}`
    }
  } finally {
    state.busy = false
    state.progress = ''
    render()
    const res = document.querySelector('.result')
    if (res) res.scrollIntoView({ behavior: 'smooth' })
  }
}

/* ---------------- init ---------------- */

async function checkLiveStatus() {
  try {
    const credits = await getCredits()
    state.liveStatus = credits.configured ? 'ready' : 'unavailable'
    state.liveCredits =
      credits.configured && typeof credits.credits === 'number' ? credits.credits : null
  } catch {
    state.liveStatus = 'unavailable'
    state.liveCredits = null
  }
  render()
}

state.route = routeFromHash()
render()
checkLiveStatus()
