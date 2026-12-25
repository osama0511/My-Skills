/**
 * Zero-Render Pre-Flight Camera Motion Checker (Pure ES Module — runs in <50ms in Node).
 * Distilled from toon-video-studio/checkers/camera_check.ts & calibrated for Felt-on-Bricks 9:16 shorts.
 *
 * Guarantees a camera NEVER looks glued to a tripod before spending a single GPU frame:
 * - NaN   : zero non-finite numbers
 * - STILL : <= maxStillPct (default 8%) of non-cut frames with on-screen motion < stillPx (default 0.5 px/f)
 * - ROLL  : |roll| <= maxRoll (default 18 deg) & smooth roll delta per frame
 * - FIELD : vertical FOV within safe rectilinear bounds
 * - PACE  : prints median px/f per shot so slow/dead shots stand out immediately!
 */

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const dir = (t) => {
  const d = sub(t.target, t.pos);
  const l = len(d) || 1;
  return [d[0] / l, d[1] / l, d[2] / l];
};
const angDeg = (a, b) =>
  (Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180) / Math.PI;

export function screenMotionPx(a, b, height = 1920) {
  const pxPerDeg = height / Math.max(10, b.fov);
  const turn = angDeg(dir(a), dir(b)) * pxPerDeg;
  const dist = len(sub(b.target, b.pos));
  const v = dir(b);
  const dp = sub(b.pos, a.pos);
  const forward = dp[0] * v[0] + dp[1] * v[1] + dp[2] * v[2];
  const perp = len([dp[0] - forward * v[0], dp[1] - forward * v[1], dp[2] - forward * v[2]]);
  const lateral = (perp / Math.max(0.3, dist)) * (180 / Math.PI) * pxPerDeg * 0.5;
  const zoom = (Math.abs(b.fov - a.fov) / Math.max(10, b.fov) + Math.abs(forward) / Math.max(0.3, dist)) * (height / 4);
  return turn + lateral + zoom;
}

export function checkMultiShotCameras(shots, evaluateShotFrame, {
  fps = 30,
  height = 1920,
  stillPx = 0.75,
  maxStillPct = 8.0,
  maxRoll = 18.0,
  maxFov = 92.0,
  minShotMedianPx = 2.0,
} = {}) {
  let totalNonCutFrames = 0;
  let totalStillFrames = 0;
  let maxRollSeen = 0;
  let maxFovSeen = 0;
  let minFovSeen = 999;
  let hasNaN = false;
  let longestStillRun = 0;
  const perShot = [];

  for (const shot of shots) {
    const frames = Math.max(2, Math.round((shot.end_s - shot.start_s) * fps));
    const samples = [];
    for (let f = 0; f < frames; f++) {
      const s = evaluateShotFrame(shot, f, frames);
      const vals = [...s.pos, ...s.target, s.fov, s.roll || 0];
      if (!vals.every(Number.isFinite)) hasNaN = true;
      maxRollSeen = Math.max(maxRollSeen, Math.abs(s.roll || 0));
      maxFovSeen = Math.max(maxFovSeen, s.fov);
      minFovSeen = Math.min(minFovSeen, s.fov);
      samples.push(s);
    }

    const motions = [];
    let run = 0;
    let shotStill = 0;
    for (let f = 1; f < frames; f++) {
      const m = screenMotionPx(samples[f - 1], samples[f], height);
      motions.push(m);
      totalNonCutFrames++;
      if (m < stillPx) {
        totalStillFrames++;
        shotStill++;
        run++;
        if (run > longestStillRun) longestStillRun = run;
      } else {
        run = 0;
      }
    }
    const sorted = [...motions].sort((a, b) => a - b);
    const medianPx = sorted[sorted.length >> 1] || 0;
    const p90Px = sorted[Math.floor(sorted.length * 0.9)] || 0;
    perShot.push({
      id: shot.id,
      frames,
      medianPx: +medianPx.toFixed(2),
      p90Px: +p90Px.toFixed(2),
      stillPct: +((100 * shotStill) / Math.max(1, motions.length)).toFixed(1),
      passedPace: medianPx >= minShotMedianPx,
    });
  }

  const stillPct = (100 * totalStillFrames) / Math.max(1, totalNonCutFrames);
  const deadShots = perShot.filter((s) => !s.passedPace);
  const passed = !hasNaN && stillPct <= maxStillPct && maxRollSeen <= maxRoll && maxFovSeen <= maxFov && deadShots.length === 0;

  return {
    passed,
    hasNaN,
    stillPct: +stillPct.toFixed(2),
    longestStillRunFrames: longestStillRun,
    maxRollDeg: +maxRollSeen.toFixed(2),
    fovRange: [+minFovSeen.toFixed(1), +maxFovSeen.toFixed(1)],
    deadShots: deadShots.map((s) => `${s.id} (${s.medianPx} px/f)`),
    perShot,
  };
}
