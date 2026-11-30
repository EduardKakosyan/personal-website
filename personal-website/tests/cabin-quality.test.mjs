import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs } from './helpers/load-ts.mjs'

// When the cabin drops to Lo-Fi (quality.ts): only plainly low-end devices
// start there; everyone else starts on the full look, and Lo-Fi comes on only
// if the first few seconds of play are too slow.

const Q = loadTs(new URL('../src/components/features/cabin/quality.ts', import.meta.url))

/** Feeds the judge `seconds` of frames at `fps`; says the last verdict. */
function play(judge, fps, seconds) {
  let verdict = 'judging'
  for (let i = 0; i < Math.round(fps * seconds); i++) verdict = judge.add(1 / fps)
  return verdict
}

const judgingTime = Q.WARMUP_S + Q.SAMPLE_S + 0.5

test('only devices reporting under 4 GB of memory start on Lo-Fi', () => {
  // Safari and Firefox don't report memory: an iPhone starts on the full look
  assert.equal(Q.startsLofi(undefined), false)
  assert.equal(Q.startsLofi(8), false)
  // Chromium reports a 6 GB phone as 4
  assert.equal(Q.startsLofi(4), false)
  assert.equal(Q.startsLofi(2), true)
  assert.equal(Q.startsLofi(1), true)
  assert.equal(Q.startsLofi(0.5), true)
})

test('a device that keeps up stays on the full look', () => {
  assert.equal(play(Q.createFrameJudge(), 60, judgingTime), 'fine')
  assert.equal(play(Q.createFrameJudge(), 120, judgingTime), 'fine')
  // a phone in low-power mode, capped at 30 a second
  assert.equal(play(Q.createFrameJudge(), 30, judgingTime), 'fine')
})

test('a device that can not keep up drops to Lo-Fi', () => {
  assert.equal(play(Q.createFrameJudge(), 20, judgingTime), 'slow')
  assert.equal(play(Q.createFrameJudge(), 12, judgingTime), 'slow')
})

test('nothing is decided before the warm-up and the sample are over', () => {
  const judge = Q.createFrameJudge()
  assert.equal(play(judge, 10, Q.WARMUP_S + Q.SAMPLE_S - 0.5), 'judging')
})

test('slow frames while the scene warms up do not count', () => {
  const judge = Q.createFrameJudge()
  play(judge, 5, Q.WARMUP_S)
  assert.equal(play(judge, 60, Q.SAMPLE_S + 0.5), 'fine')
})

test('a few hitches among quick frames do not count', () => {
  const judge = Q.createFrameJudge()
  let verdict = 'judging'
  for (let i = 0; verdict === 'judging'; i++) verdict = judge.add(i % 10 === 0 ? 0.25 : 1 / 60)
  assert.equal(verdict, 'fine')
})

test('a hidden tab is not a slow frame', () => {
  const judge = Q.createFrameJudge()
  play(judge, 60, Q.WARMUP_S + 1)
  // the guest switches tabs for half a minute, then comes back
  assert.equal(judge.add(30), 'judging')
  assert.equal(play(judge, 60, Q.SAMPLE_S), 'fine')
})

test('once decided, the verdict stays', () => {
  const judge = Q.createFrameJudge()
  assert.equal(play(judge, 60, judgingTime), 'fine')
  assert.equal(play(judge, 5, judgingTime), 'fine')
})
