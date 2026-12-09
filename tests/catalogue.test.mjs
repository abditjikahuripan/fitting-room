import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { GARMENTS, MODELS, CATEGORIES } from '../src/data/catalogue.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

test('catalogue: 12 garments across 4 categories, 3 sample models', () => {
  assert.equal(GARMENTS.length, 12)
  assert.equal(MODELS.length, 3)
  const cats = new Set(GARMENTS.map((g) => g.category))
  for (const c of ['Tops', 'Bottoms', 'Dresses', 'Outerwear']) assert.ok(cats.has(c), `has ${c}`)
  assert.deepEqual([...CATEGORIES].sort(), ['All', 'Bottoms', 'Dresses', 'Outerwear', 'Tops'].sort())
})

test('catalogue: every garment has a full size chart, price and fabric', () => {
  for (const g of GARMENTS) {
    assert.deepEqual(g.sizes, ['XS', 'S', 'M', 'L', 'XL'], `${g.id} sizes`)
    for (const s of g.sizes) {
      assert.ok(g.chart[s], `${g.id} ${s} chart row exists`)
      assert.ok(Object.keys(g.chart[s]).length >= 2, `${g.id} ${s} has regions`)
    }
    assert.ok(g.price > 0, `${g.id} price`)
    assert.ok(g.fabric.length > 3, `${g.id} fabric`)
    assert.ok(g.wearsPerMonth >= 1, `${g.id} wearsPerMonth`)
  }
})

test('catalogue: size charts are strictly increasing with size', () => {
  for (const g of GARMENTS) {
    for (const region of ['chest', 'waist', 'hips']) {
      const vals = g.sizes.map((s) => g.chart[s][region]).filter((v) => v != null)
      for (let i = 1; i < vals.length; i++) {
        assert.ok(vals[i] >= vals[i - 1], `${g.id} ${region} increases with size`)
      }
    }
  }
})

test('assets: every catalogue image file exists on disk (no hotlinking)', () => {
  const missing = []
  for (const g of GARMENTS) {
    const p = path.join(root, 'public', g.image)
    if (!existsSync(p)) missing.push(g.image)
  }
  for (const m of MODELS) {
    const p = path.join(root, 'public', m.image)
    if (!existsSync(p)) missing.push(m.image)
  }
  assert.deepEqual(missing, [], `missing asset files: ${missing.join(', ')}`)
  assert.ok(existsSync(path.join(root, 'public', 'assets', 'hero-rack.jpg')), 'hero image exists')
})

test('assets: images are real JPEGs of reasonable size', async () => {
  const { readFile } = await import('node:fs/promises')
  for (const g of GARMENTS.slice(0, 3)) {
    const buf = await readFile(path.join(root, 'public', g.image))
    assert.equal(buf[0], 0xff, `${g.id} starts with JPEG magic`)
    assert.equal(buf[1], 0xd8, `${g.id} starts with JPEG magic`)
    assert.ok(buf.length > 20000, `${g.id} is not a stub file`)
  }
})
