/**
 * cameraCheckV63.js — V6.3 Comprehensive Pre-Render Camera Auditor (Cut Mode + Continuous One-Take Mode!)
 *
 * Audits ALL frames BEFORE GPU MP4 encoding:
 *   1. STILL %, PACE (median px/f per beat), MAX_ROLL, NaN-safety
 *   2. 360° Compass Coverage Proof (NORTH -> EAST -> SOUTH -> BALCONY -> CAR ZOOM -> BUMPER-CAM)
 *   3. Anti-Jump-Cut Continuity Guard (or 0-Cut Unbroken Continuity proof in One-Take mode!)
 *   4. ERR-43 Near-Clip Guard: walls (|x| >= wallLimitX), streetlamps, AND moving 3D vintage cars!
 */

const sub = (a, b) => [a.x - b.x, a.y - b.y, a.z - b.z];
const len = (v) => Math.hypot(v[0], v[1], v[2]);
const dirOf = (p, t) => {
  const d = sub(t, p);
  const l = len(d) || 1;
  return [d[0] / l, d[1] / l, d[2] / l];
};
const angDeg = (a, b) =>
  (Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180) / Math.PI;

export function runCameraCheckV63(evaluateFrameFn, {
  duration = 13.0,
  fps = 30,
  height = 1920,
  lampPositions = [],
  wallLimitX = 9.75,
  oneTakeMode = false,
} = {}) {
  const totalFrames = Math.round(duration * fps);
  const samples = [];
  const compassSet = new Set();
  const nearClipViolations = [];
  const carClipViolations = [];
  let maxRoll = 0;
  let maxFrameJumpDist = 0;
  let hasNaN = false;

  for (let f = 0; f < totalFrames; f++) {
    const t = f / fps;
    const res = evaluateFrameFn(t);
    const s = res.camState || res;
    const cars = res.carPositions || [];

    if (![s.pos.x, s.pos.y, s.pos.z, s.target.x, s.target.y, s.target.z, s.fov, s.rollDeg].every(Number.isFinite)) {
      hasNaN = true;
    }
    maxRoll = Math.max(maxRoll, Math.abs(s.rollDeg));
    compassSet.add(s.compassDir);

    // ERR-43 Wall & Streetlamp Near-Clip Guard
    if (Math.abs(s.pos.x) >= wallLimitX) {
      nearClipViolations.push(`f${f}(t=${t.toFixed(2)}s): wall clip x=${s.pos.x.toFixed(2)}`);
    }
    for (const lp of lampPositions) {
      const dXZ = Math.hypot(s.pos.x - lp.x, s.pos.z - lp.z);
      if (dXZ < 0.50 && s.pos.y < 5.7) {
        nearClipViolations.push(`f${f}(t=${t.toFixed(2)}s): lamp clip dist=${dXZ.toFixed(2)}u near (${lp.x},${lp.z})`);
      }
    }

    // ERR-43 Moving Car Interior Collision Guard (exempt heroCar once swooping onto its front bumper!)
    for (const c of cars) {
      if (c.id === 'heroCar' && t >= (duration < 10 ? 6.45 : 10.55)) continue;
      if (s.pos.y < 2.15) {
        const dx = Math.abs(s.pos.x - c.x);
        const dz = Math.abs(s.pos.z - c.z);
        if (dx < c.halfW + 0.22 && dz < c.halfL + 0.22) {
          carClipViolations.push(`f${f}(t=${t.toFixed(2)}s): car clip ${c.id} (dx=${dx.toFixed(2)}, dz=${dz.toFixed(2)}, y=${s.pos.y.toFixed(2)})`);
        }
      }
    }

    samples.push(s);
  }

  let nonCut = 0;
  let still = 0;
  const cuts = [];
  const beatPaces = {};

  for (let f = 1; f < totalFrames; f++) {
    const a = samples[f - 1];
    const b = samples[f];
    const stepDist = len(sub(b.pos, a.pos));
    if (a.beatId !== b.beatId) {
      const da = angDeg(dirOf(a.pos, a.target), dirOf(b.pos, b.target));
      const focalRatio = Math.max(a.focalMm, b.focalMm) / Math.max(1, Math.min(a.focalMm, b.focalMm));
      cuts.push({
        t: +(f / fps).toFixed(2),
        from: a.beatId,
        to: b.beatId,
        angleJumpDeg: +da.toFixed(1),
        focalRatio: +focalRatio.toFixed(2),
        cleanCut: da >= 22 || focalRatio >= 1.30,
      });
      continue;
    }
    if (stepDist > maxFrameJumpDist) maxFrameJumpDist = stepDist;

    const pxPerDeg = height / Math.max(10, b.fov);
    const turn = angDeg(dirOf(a.pos, a.target), dirOf(b.pos, b.target)) * pxPerDeg;
    const dist = Math.max(0.3, len(sub(b.target, b.pos)));
    const dp = sub(b.pos, a.pos);
    const v = dirOf(b.pos, b.target);
    const fwd = dp[0] * v[0] + dp[1] * v[1] + dp[2] * v[2];
    const perp = len([dp[0] - fwd * v[0], dp[1] - fwd * v[1], dp[2] - fwd * v[2]]);
    const lateral = (perp / dist) * (180 / Math.PI) * pxPerDeg * 0.5;
    const zoom = (Math.abs(b.fov - a.fov) / Math.max(10, b.fov) + Math.abs(fwd) / dist) * (height / 4);
    const pxMove = turn + lateral + zoom;
    // Normalize to canonical 1080p@30fps-equivalent px/f so STILL & PACE are invariant across 1080p30, 1080p60 & 2K60!
    const normPxMove = pxMove * (1920 / Math.max(1, height)) * (fps / 30);

    nonCut++;
    if (normPxMove < 0.75) still++;
    if (!beatPaces[b.beatId]) beatPaces[b.beatId] = [];
    beatPaces[b.beatId].push(normPxMove);
  }

  const stillPct = +((100 * still) / Math.max(1, nonCut)).toFixed(2);
  const perBeat = Object.entries(beatPaces).map(([id, arr]) => {
    const sorted = [...arr].sort((x, y) => x - y);
    const med = sorted[sorted.length >> 1] || 0;
    return {
      id,
      medianPx: +med.toFixed(2),
      medianPxPerSec: +(med * 30 * (height / 1920)).toFixed(1),
    };
  });

  const passed =
    !hasNaN &&
    stillPct <= 6.0 &&
    maxRoll <= 14.0 &&
    nearClipViolations.length === 0 &&
    carClipViolations.length === 0 &&
    (oneTakeMode ? cuts.length === 0 : cuts.every((c) => c.cleanCut));

  return {
    passed,
    mode: oneTakeMode ? 'ONETAKE_CONTINUOUS' : 'VIRAL_CUTS',
    fps,
    height,
    hasNaN,
    stillPct,
    maxRollDeg: +maxRoll.toFixed(2),
    maxFrameJumpDist: +maxFrameJumpDist.toFixed(3),
    maxSpeedUps: +(maxFrameJumpDist * fps).toFixed(2),
    compassDirections: [...compassSet],
    nearClipCount: nearClipViolations.length,
    nearClipViolations: nearClipViolations.slice(0, 5),
    carClipCount: carClipViolations.length,
    carClipViolations: carClipViolations.slice(0, 5),
    cuts,
    perBeat,
  };
}
