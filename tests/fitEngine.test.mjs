import test from 'node:test'
import assert from 'node:assert/strict'
import {
  scoreRegion,
  scoreSize,
  fitVerdict,
  estimateMeasurements,
  costPerWear,
  versatilityScore,
  validateBodyInputs,
  returnRiskBand
} from '../src/fitEngine.js'
import { GARMENTS, garmentById } from '../src/data/catalogue.js'

const whiteTee = garmentById('white-tee') // fitted top; M = chest 90, waist 74

test('scoreRegion: inside the ideal ease range scores 100', () => {
  assert.equal(scoreRegion(4, [2, 8]), 100)
  assert.equal(scoreRegion(2, [2, 8]), 100)
  assert.equal(scoreRegion(8, [2, 8]), 100)
})

test('scoreRegion: more than 2 cm too small is unwearable (0)', () => {
  assert.equal(scoreRegion(-3, [2, 8]), 0)
  assert.equal(scoreRegion(-10, [2, 8]), 0)
})

test('scoreRegion: snug and loose degrade gradually, never below the floor', () => {
  assert.equal(scoreRegion(0, [2, 8]), 50) // halfway from -2 to idealLow 2
  assert.ok(scoreRegion(10, [2, 8]) < 100 && scoreRegion(10, [2, 8]) >= 40)
})

test('fitVerdict: measurements matching size M give Ideal / M', () => {
  // chest 86 -> ease 4 (ideal 2..8); waist 70 -> ease 4 (ideal 1..6)
  const v = fitVerdict(whiteTee, { chest: 86, waist: 70 })
  assert.equal(v.bestSize, 'M')
  assert.equal(v.bestScore, 100)
  assert.equal(v.verdict, 'Ideal')
})

test('fitVerdict: just outside the ideal range gets Slightly snug on the edge size', () => {
  // chest 101, waist 86: only XL is wearable; chest ease 1 (score 75),
  // waist ease 0 (score 67) -> best XL, score 71, snug side of ideal.
  const v = fitVerdict(whiteTee, { chest: 101, waist: 86 })
  assert.equal(v.bestSize, 'XL')
  assert.equal(v.bestScore, 71)
  assert.equal(v.verdict, 'Slightly snug')
})

test('fitVerdict: well outside the range on the tight side gets Too snug', () => {
  // chest 102, waist 87: XL chest ease 0 (50), waist ease -1 (33) -> 42
  const v = fitVerdict(whiteTee, { chest: 102, waist: 87 })
  assert.equal(v.bestSize, 'XL')
  assert.equal(v.verdict, 'Too snug — try another cut')
})

test('fitVerdict: body larger than every size gets Too small', () => {
  const v = fitVerdict(whiteTee, { chest: 110, waist: 95 })
  assert.match(v.verdict, /Too small/)
})

test('fitVerdict: much smaller body gets Loose', () => {
  const v = fitVerdict(whiteTee, { chest: 70, waist: 58 })
  assert.equal(v.verdict, 'Loose')
})

test('fitVerdict: bottoms use waist-first ease (0..2 ideal)', () => {
  const jeans = garmentById('light-jeans') // M = waist 70, hips 94
  const v = fitVerdict(jeans, { waist: 69, hips: 92 })
  assert.equal(v.bestSize, 'M')
  assert.equal(v.verdict, 'Ideal')
})

test('fitVerdict: every garment returns a verdict for sane measurements', () => {
  for (const g of GARMENTS) {
    const v = fitVerdict(g, { chest: 88, waist: 72, hips: 94 })
    assert.ok(v.bestSize, `${g.id} has a best size`)
    assert.ok(v.verdict.length > 0, `${g.id} has a verdict`)
    assert.ok(v.perSize.length === g.sizes.length, `${g.id} scores every size`)
  }
})

// Audit finding F5: 'Good fit' was dead code — a region scoring < 100 is
// always snug or loose, and all-100 regions score 100 and take 'Ideal'.
// Brute force over the full measurement grid (step 2 cm, all 12 garments =
// 357,492 combinations) must never produce it.
test("fitVerdict: 'Good fit' never appears (brute force, 357,492 combinations)", () => {
  let count = 0
  for (const g of GARMENTS) {
    for (let chest = 60; chest <= 120; chest += 2) {
      for (let waist = 50; waist <= 110; waist += 2) {
        for (let hips = 70; hips <= 130; hips += 2) {
          const v = fitVerdict(g, { chest, waist, hips })
          assert.notEqual(v.verdict, 'Good fit')
          count += 1
        }
      }
    }
  }
  assert.equal(count, 357492)
})

test('estimateMeasurements: plausible values, flagged as estimates', () => {
  const est = estimateMeasurements({ heightCm: 168, weightKg: 62, gender: 'women' })
  assert.equal(est.estimated, true)
  assert.ok(est.chest > 70 && est.chest < 110, `chest ${est.chest}`)
  assert.ok(est.waist > 50 && est.waist < 100, `waist ${est.waist}`)
  assert.ok(est.hips > 70 && est.hips < 120, `hips ${est.hips}`)
  const men = estimateMeasurements({ heightCm: 178, weightKg: 78, gender: 'men' })
  assert.ok(men.chest > est.chest, 'men estimate runs larger than women at same height')
})

test('estimateMeasurements: invalid input returns null', () => {
  assert.equal(estimateMeasurements({ heightCm: 90, weightKg: 62, gender: 'women' }), null)
  assert.equal(estimateMeasurements({ heightCm: 168, weightKg: 0, gender: 'women' }), null)
})

test('costPerWear: formula is shown and the maths checks out', () => {
  const cpw = costPerWear(24, 4, 24)
  assert.equal(cpw.wears, 96)
  assert.equal(cpw.perWear, 0.25)
  assert.match(cpw.formula, /\$0\.25 per wear/)
})

test('versatilityScore: category starting point, +18 per look, caps at 100', () => {
  // Staples start higher than occasion pieces (bug hunt 11 Dec: every
  // garment used to start at 10/100).
  assert.equal(versatilityScore(0, 'Tops').score, 30)
  assert.equal(versatilityScore(0, 'Bottoms').score, 26)
  assert.equal(versatilityScore(0, 'Outerwear').score, 22)
  assert.equal(versatilityScore(0, 'Dresses').score, 14)
  assert.equal(versatilityScore(2, 'Tops').score, 66)
  assert.equal(versatilityScore(10, 'Dresses').score, 100)
  assert.equal(versatilityScore(0, 'Tops').base, 30)
  assert.equal(versatilityScore(0, 'Tops').perLook, 18)
})

test('validateBodyInputs: out-of-range values are rejected with a message, never silently', () => {
  const { valid, errors } = validateBodyInputs({ chest: '86', waist: '180', hips: '200', heightCm: '0', weightKg: '300' })
  assert.deepEqual(valid, { chest: 86 })
  for (const f of ['waist', 'hips', 'heightCm', 'weightKg']) assert.ok(errors[f], `${f} has an error message`)
  assert.match(errors.hips, /200 cm is outside the plausible range 55–170 cm/)
  assert.match(errors.hips, /was not used/)
})

test('validateBodyInputs: empty fields are absent, not errors; boundaries pass', () => {
  const { valid, errors } = validateBodyInputs({ chest: '', waist: '45', hips: '170' })
  assert.deepEqual(valid, { waist: 45, hips: 170 })
  assert.deepEqual(errors, {})
  assert.ok(validateBodyInputs({ waist: 'abc' }).errors.waist)
})

test('scoreSize: unwearable flag is set when a region is >2 cm too small', () => {
  const s = scoreSize(whiteTee, 'M', { chest: 95, waist: 74 })
  assert.equal(s.unwearable, true)
})

test('returnRiskBand: deterministic heuristic band per verdict, never a probability', () => {
  assert.equal(returnRiskBand('Ideal').band, 'Low')
  assert.equal(returnRiskBand('Slightly snug').band, 'Moderate')
  assert.equal(returnRiskBand('Loose').band, 'Moderate')
  assert.equal(returnRiskBand('Too snug — try another cut').band, 'High')
  assert.equal(returnRiskBand('Too loose — try another cut').band, 'High')
  assert.equal(returnRiskBand('Too small — size up (or pick another cut)').band, 'High')
  for (const v of ['Ideal', 'Loose', 'Too small — size up (or pick another cut)']) {
    assert.ok(!/%/.test(returnRiskBand(v).note), 'band note must not claim a measured percentage')
  }
})
