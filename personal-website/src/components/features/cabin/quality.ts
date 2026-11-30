// When the cabin drops to Lo-Fi (fewer, bigger pixels, no shadows, no
// outlines). Every visit starts on the full look unless the device is plainly
// low-end. Otherwise the first few seconds of play decide: Lo-Fi only if the
// device can't keep up.
// No three.js imports here: the tests load this file.

/**
 * Lo-Fi from the start: under about 3 GB of memory. Only Chromium browsers
 * report it; Safari and Firefox don't, so they start on the full look.
 *
 * Core counts aren't used. WebKit reports 4 for any device with fewer than 8
 * cores, so every iPhone (and every iOS browser) would look low-end.
 */
export function startsLofi(deviceMemory: number | undefined): boolean {
  return deviceMemory !== undefined && deviceMemory < 4
}

/** Seconds of play skipped first: shaders compiling and models uploading make the first frames slow everywhere. */
export const WARMUP_S = 2
/** Seconds of play after that the frame rate is judged on. */
export const SAMPLE_S = 4
/**
 * The typical frame slower than this (under 25 a second) and the device can't
 * keep up with the full look. 30 a second is fine: phones in low-power mode
 * cap there.
 */
export const SLOW_FRAME_S = 1 / 25
/** A gap this long is the tab hidden or the phone asleep, not a slow frame. */
export const GAP_S = 1

export type Verdict = 'judging' | 'fine' | 'slow'

/** Judges the first few seconds of play, a frame at a time. */
export function createFrameJudge() {
  let played = 0
  const frames: number[] = []
  let verdict: Verdict = 'judging'
  return {
    /** One frame, `dt` seconds after the last. Says the verdict so far. */
    add(dt: number): Verdict {
      if (verdict !== 'judging' || !(dt > 0) || dt >= GAP_S) return verdict
      played += dt
      if (played <= WARMUP_S) return verdict
      frames.push(dt)
      if (played < WARMUP_S + SAMPLE_S) return verdict
      // The median, so a few hitches (a model coming into view) don't count.
      const sorted = [...frames].sort((a, b) => a - b)
      verdict = sorted[Math.floor(sorted.length / 2)] > SLOW_FRAME_S ? 'slow' : 'fine'
      return verdict
    },
  }
}
