/**
 * Lookbook — saved looks live in the browser (localStorage). No account,
 * no database, nothing leaves the device. A look is a model + up to 3
 * garments (top, bottom, outerwear — or a dress + outerwear). Each garment
 * in a look costs 1 Clothsy credit when tried on live, so the UI always
 * shows the credit cost BEFORE the shopper confirms.
 */

const KEY = 'fittingroom.lookbook.v1'
const MAX_GARMENTS_PER_LOOK = 3

export function loadLooks() {
  try {
    const raw = localStorage.getItem(KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveLooks(looks) {
  try {
    localStorage.setItem(KEY, JSON.stringify(looks))
  } catch {
    // Storage full or unavailable (private mode): lookbook just won't persist.
  }
}

export function addLook(look) {
  const looks = loadLooks()
  const entry = {
    id: `look-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    ...look
  }
  looks.unshift(entry)
  saveLooks(looks)
  return entry
}

export function removeLook(id) {
  saveLooks(loadLooks().filter((l) => l.id !== id))
}

export function lookById(id) {
  return loadLooks().find((l) => l.id === id) || null
}

/** How many saved looks use this garment (drives the Versatility Score). */
export function looksUsingGarment(garmentId) {
  return loadLooks().filter((l) => (l.garmentIds || []).includes(garmentId)).length
}

export { MAX_GARMENTS_PER_LOOK }
