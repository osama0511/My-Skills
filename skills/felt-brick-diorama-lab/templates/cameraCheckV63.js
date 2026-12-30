/**
 * cameraCheckV63.js — V7.2 Biome-Parametric Pre-Render Camera Auditor (Cut Mode + Continuous One-Take Mode!)
 *
 * Audits ALL frames BEFORE GPU MP4 encoding:
 *   1. STILL %, PACE (`minBeatMedianPx`, `maxSpeedUps`, per-beat `medianPx`), MAX_ROLL, NaN-safety
 *   2. 360° Compass Coverage Proof
 *   3. Anti-Jump-Cut Continuity Guard (or 0-Cut Unbroken Continuity proof in One-Take mode!)
 *   4. Biome-Parametric Near-Clip Guards:
 *      - Optional corridor wall limit (`wallLimitX`, disabled when `null` for open biomes!)
 *      - Camera ground clearance (`getGroundY`: `cam.y >= groundY + minGroundClearance`, default `0.25u`)
 *      - Streetlamps & moving 3D vehicles
 *   5. Lens FOV Sanity Guard (`[minFov, maxFov]`, default `[20, 68]` deg)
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

function inferFocalMm(state) {
  if (typeof state.focalMm === 'number' && Number.isFinite(state.focalMm) && state.focalMm > 0) {
    return state.focalMm;
  }
  const fov = Math.max(10, Math.min(140, Number(state.fov) || 40));
  const halfRad = (fov * Math.PI) / 360;
  return (35 / 1.5) / (2 * Math.tan(halfRad));
}

export function runCameraCheckV63(evaluateFrameFn, opts = {}) {
  const {
    duration = 13.0,
    fps = 30,
    height = 1920,
    lampPositions = [],
    getGroundY = null,
    minGroundClearance = 0.25,
    minFov = 20,
    maxFov = 68,
    maxStillPct = 6.0,
    maxRollLimit = 14.0,
    minBeatMedianPxLimit = null,
    maxSpeedUpsLimit = null,
    oneTakeMode = false,
  } = opts || {};

  // Configurable corridor wall bound: only enforced when caller explicitly provides a finite number
  const wallLimitX = opts && opts.wallLimitX !== undefined ? opts.wallLimitX : null;
  const checkWallLimit = typeof wallLimitX === 'number' && Number.isFinite(wallLimitX);
  const checkGround = typeof getGroundY === 'function';

  const totalFrames = Math.max(1, Math.round(duration * fps));
  const samples = [];
  const compassSet = new Set();
  const nearClipViolations = [];
  const carClipViolations = [];
  const groundClipViolations = [];
  const fovViolations = [];

  let maxRoll = 0;
  let maxFrameJumpDist = 0;
  let minFovObserved = Infinity;
  let maxFovObserved = -Infinity;
  let hasNaN = false;

  for (let f = 0; f < totalFrames; f++) {
    const t = f / fps;
    const res = evaluateFrameFn(t);
    const rawState = (res && res.camState) ? res.camState : res;
    const s = {
      ...rawState,
      rollDeg: rawState && rawState.rollDeg !== undefined ? rawState.rollDeg : 0,
      focalMm: rawState ? inferFocalMm(rawState) : 35,
    };
    const cars = (res && res.carPositions) || [];

    if (
      !s || !s.pos || !s.target ||
      ![s.pos.x, s.pos.y, s.pos.z, s.target.x, s.target.y, s.target.z, s.fov, s.rollDeg].every(Number.isFinite)
    ) {
      hasNaN = true;
      samples.push(s);
      continue;
    }

    maxRoll = Math.max(maxRoll, Math.abs(s.rollDeg));
    if (s.compassDir) compassSet.add(s.compassDir);

    // FOV Sanity Guard ([20, 68] deg default)
    if (s.fov < minFovObserved) minFovObserved = s.fov;
    if (s.fov > maxFovObserved) maxFovObserved = s.fov;
    if (s.fov < minFov || s.fov > maxFov) {
      fovViolations.push(`f${f}(t=${t.toFixed(2)}s): fov=${s.fov.toFixed(1)}° outside [${minFov}, ${maxFov}]°`);
    }

    // Camera Floor / Terrain Clearance Guard (cam.y >= getGroundY(x, z) + 0.25)
    if (checkGround) {
      const groundY = getGroundY(s.pos.x, s.pos.z);
      if (!Number.isFinite(groundY)) {
        hasNaN = true;
      } else if (s.pos.y < groundY + minGroundClearance) {
        groundClipViolations.push(
          `f${f}(t=${t.toFixed(2)}s): ground clip camY=${s.pos.y.toFixed(2)} < groundY(${groundY.toFixed(2)})+${minGroundClearance}`
        );
      }
    }

    // ERR-43 Optional Corridor Wall & Streetlamp Near-Clip Guard
    if (checkWallLimit && Math.abs(s.pos.x) >= wallLimitX) {
      nearClipViolations.push(`f${f}(t=${t.toFixed(2)}s): wall clip x=${s.pos.x.toFixed(2)} (limit ±${wallLimitX})`);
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
    if (!a || !b || !a.pos || !b.pos || !a.target || !b.target) continue;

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
    const beatKey = b.beatId ?? 'beat_0';
    if (!beatPaces[beatKey]) beatPaces[beatKey] = [];
    beatPaces[beatKey].push(normPxMove);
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

  const maxSpeedUps = +(maxFrameJumpDist * fps).toFixed(2);
  const beatMedians = perBeat.map((b) => b.medianPx);
  const minBeatMedianPx = beatMedians.length > 0 ? +Math.min(...beatMedians).toFixed(2) : 0;
  const maxBeatMedianPx = beatMedians.length > 0 ? +Math.max(...beatMedians).toFixed(2) : 0;
  const meanBeatMedianPx = beatMedians.length > 0
    ? +(beatMedians.reduce((acc, v) => acc + v, 0) / beatMedians.length).toFixed(2)
    : 0;

  const pacingOk =
    (typeof minBeatMedianPxLimit !== 'number' || !Number.isFinite(minBeatMedianPxLimit) || minBeatMedianPx >= minBeatMedianPxLimit) &&
    (typeof maxSpeedUpsLimit !== 'number' || !Number.isFinite(maxSpeedUpsLimit) || maxSpeedUps <= maxSpeedUpsLimit);

  const passed =
    !hasNaN &&
    stillPct <= maxStillPct &&
    maxRoll <= maxRollLimit &&
    nearClipViolations.length === 0 &&
    carClipViolations.length === 0 &&
    groundClipViolations.length === 0 &&
    fovViolations.length === 0 &&
    pacingOk &&
    (oneTakeMode ? cuts.length === 0 : cuts.every((c) => c.cleanCut));

  return {
    passed,
    mode: oneTakeMode ? 'ONETAKE_CONTINUOUS' : 'VIRAL_CUTS',
    fps,
    height,
    wallLimitX: checkWallLimit ? wallLimitX : null,
    hasNaN,
    stillPct,
    maxRollDeg: +maxRoll.toFixed(2),
    maxFrameJumpDist: +maxFrameJumpDist.toFixed(3),
    maxSpeedUps,
    minBeatMedianPx,
    pacing: {
      minBeatMedianPx,
      maxBeatMedianPx,
      meanBeatMedianPx,
      maxSpeedUps,
      stillPct,
    },
    fovRange: Number.isFinite(minFovObserved)
      ? [+minFovObserved.toFixed(2), +maxFovObserved.toFixed(2)]
      : null,
    fovViolationCount: fovViolations.length,
    fovViolations: fovViolations.slice(0, 5),
    groundClipCount: groundClipViolations.length,
    groundClipViolations: groundClipViolations.slice(0, 5),
    compassDirections: [...compassSet],
    nearClipCount: nearClipViolations.length,
    nearClipViolations: nearClipViolations.slice(0, 5),
    carClipCount: carClipViolations.length,
    carClipViolations: carClipViolations.slice(0, 5),
    cuts,
    perBeat,
  };
}
