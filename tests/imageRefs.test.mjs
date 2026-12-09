import test from 'node:test'
import assert from 'node:assert/strict'
import {
  classifyImageRef,
  resolveImageRef,
  uploadImageToClothsy,
  resolveImageRefsForTryon,
  ImageRefError
} from '../api/imageRefs.js'
import tryonHandler from '../api/tryon.js'

const ORIGIN = 'https://fitting-room.example.com'
const TINY_JPEG = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]).toString('base64')}`
const TINY_PNG = `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString('base64')}`

test('classifyImageRef: https URL, relative path, data URL, invalid', () => {
  assert.equal(classifyImageRef('https://cdn.example.com/a.jpg'), 'https-url')
  assert.equal(classifyImageRef('assets/models/maya.jpg'), 'relative-path')
  assert.equal(classifyImageRef('/assets/models/maya.jpg'), 'relative-path')
  assert.equal(classifyImageRef(TINY_JPEG), 'data-url')
  assert.equal(classifyImageRef(TINY_PNG), 'data-url')
  assert.equal(classifyImageRef('http://cdn.example.com/a.jpg'), 'invalid')
  assert.equal(classifyImageRef('data:image/gif;base64,AAAA'), 'invalid')
  assert.equal(classifyImageRef('data:text/plain,hello'), 'invalid')
  assert.equal(classifyImageRef(''), 'invalid')
  assert.equal(classifyImageRef(null), 'invalid')
})

test('resolveImageRef: HTTPS URL passes through untouched', () => {
  const r = resolveImageRef('https://cdn.example.com/a.jpg', ORIGIN)
  assert.deepEqual(r, { mode: 'url', url: 'https://cdn.example.com/a.jpg' })
})

test('resolveImageRef: relative path becomes an absolute deployment URL', () => {
  const r = resolveImageRef('assets/models/maya.jpg', ORIGIN)
  assert.deepEqual(r, { mode: 'url', url: 'https://fitting-room.example.com/assets/models/maya.jpg' })
  const r2 = resolveImageRef('assets/garments/white-tee.jpg', 'https://shop.example.com/app/')
  assert.equal(r2.url, 'https://shop.example.com/app/assets/garments/white-tee.jpg')
})

test('resolveImageRef: relative path refuses localhost / private / http origins', () => {
  for (const origin of ['http://localhost:5173', 'https://localhost:3000', 'https://127.0.0.1:4173', 'https://192.168.1.5', 'http://fitting-room.example.com', null]) {
    assert.throws(() => resolveImageRef('assets/models/maya.jpg', origin), ImageRefError, `origin ${origin}`)
  }
})

test('resolveImageRef: data URL becomes an upload (JPEG/PNG only, ≤ 4 MB)', () => {
  const r = resolveImageRef(TINY_JPEG, ORIGIN)
  assert.equal(r.mode, 'upload')
  assert.equal(r.mimeType, 'image/jpeg')
  assert.equal(resolveImageRef(TINY_PNG, ORIGIN).mimeType, 'image/png')
  const big = `data:image/jpeg;base64,${Buffer.alloc(4 * 1024 * 1024 + 1).toString('base64')}`
  assert.throws(() => resolveImageRef(big, ORIGIN), (e) => e instanceof ImageRefError && e.code === 'IMAGE_TOO_LARGE')
  assert.throws(() => resolveImageRef('data:image/gif;base64,AAAA', ORIGIN), ImageRefError)
  assert.throws(() => resolveImageRef('', ORIGIN), ImageRefError)
})

test('uploadImageToClothsy: multipart upload returns the image id', async () => {
  let seenUrl
  let seenAuth
  let seenBody
  const fakeFetch = async (url, opts) => {
    seenUrl = url
    seenAuth = opts.headers.Authorization
    seenBody = opts.body
    return {
      ok: true,
      status: 201,
      json: async () => ({ id: 'img_test123', expiresAt: '2026-12-10T00:00:00.000Z' })
    }
  }
  const out = await uploadImageToClothsy({
    apiKey: 'clothsy_live_test',
    mimeType: 'image/jpeg',
    base64: Buffer.from([0xff, 0xd8]).toString('base64'),
    fetchImpl: fakeFetch
  })
  assert.equal(out.id, 'img_test123')
  assert.equal(seenUrl, 'https://api.clothsyai.fabricvton.com/api/v1/images')
  assert.equal(seenAuth, 'Bearer clothsy_live_test')
  assert.ok(seenBody instanceof FormData, 'multipart form body')
  assert.equal(seenBody.get('file').type, 'image/jpeg')
})

test('uploadImageToClothsy: upstream errors pass their status/code through', async () => {
  const fakeFetch = async () => ({
    ok: false,
    status: 413,
    json: async () => ({ code: 'IMAGE_TOO_LARGE', message: 'too big' })
  })
  await assert.rejects(
    () => uploadImageToClothsy({ apiKey: 'k', mimeType: 'image/jpeg', base64: 'AAAA', fetchImpl: fakeFetch }),
    (e) => e.status === 413 && e.code === 'IMAGE_TOO_LARGE'
  )
})

test('resolveImageRefsForTryon: mixes URL + uploaded id in one call', async () => {
  const calls = []
  const fakeFetch = async (url, opts) => {
    calls.push(url)
    return {
      ok: true,
      status: 201,
      json: async () => ({ id: 'img_person1', expiresAt: '2026-12-10T00:00:00.000Z' })
    }
  }
  const out = await resolveImageRefsForTryon({
    personImage: TINY_JPEG,
    garmentImage: 'assets/garments/white-tee.jpg',
    origin: ORIGIN,
    apiKey: 'clothsy_live_test',
    fetchImpl: fakeFetch
  })
  assert.deepEqual(out, {
    personImageId: 'img_person1',
    garmentImageUrl: 'https://fitting-room.example.com/assets/garments/white-tee.jpg'
  })
  assert.deepEqual(calls, ['https://api.clothsyai.fabricvton.com/api/v1/images'])
})

// ---- tryon handler: no-key behaviour (the state until the key arrives) ----

function mockRes() {
  const res = { statusCode: null, body: null, headers: {} }
  res.setHeader = (k, v) => {
    res.headers[k] = v
  }
  res.status = (code) => {
    res.statusCode = code
    return res
  }
  res.json = (body) => {
    res.body = body
    return res
  }
  return res
}

test('tryon handler: 405 for non-POST, 503 while the key is missing', async () => {
  delete process.env.CLOTHSY_API_KEY
  const get = mockRes()
  await tryonHandler({ method: 'GET', headers: {}, body: {}, query: {} }, get)
  assert.equal(get.statusCode, 405)

  const post = mockRes()
  await tryonHandler(
    { method: 'POST', headers: { host: 'fitting-room.example.com' }, body: { personImage: 'assets/models/maya.jpg', garmentImage: 'assets/garments/white-tee.jpg', consent: true } },
    post
  )
  assert.equal(post.statusCode, 503)
  assert.equal(post.body.code, 'CLOTHSY_API_KEY_NOT_CONFIGURED')
})
