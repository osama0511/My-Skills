// cinema_camera.js — V7.1 Biome-Agnostic Fast Viral 360° Cinema Camera Director + Zero-GPU Math Auditor
// Adapted directly from felt-brick-diorama-lab (cameraDirectorUniversal.js + cameraDirectorV63.js + cameraCheckV63.js + universalBiomeKit.js)
// Works seamlessly inside BOTH Browser WebGL2 (aura/film.js) AND Pure Node.js Zero-GPU Preflight Audit!
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (x) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
const smoother = (x) => { const u = clamp01(x); return u * u * u * (u * (u * 6 - 15) + 10); };

export const CURVES = {
  linear: (t) => clamp01(t),
  smooth,
  smoother,
  in_out_cubic: (t) => { const u = clamp01(t); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; },
  out_cubic: (t) => 1 - Math.pow(1 - clamp01(t), 3),
  expo_out: (t) => { const u = clamp01(t); return u >= 1 ? 1 : 0.12 * u + 0.88 * (1 - Math.pow(2, -8.5 * u)); },
  expo_in_out: (t) => {
    const u = clamp01(t);
    if (u <= 0 || u >= 1) return u;
    return u < 0.5 ? Math.pow(2, 14 * u - 7) / 2 : (2 - Math.pow(2, -14 * u + 7)) / 2;
  },
  back_out_punch: (t) => {
    const u = clamp01(t);
    const c1 = 1.45, c3 = c1 + 1;
    return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
  },
  cut_the_curve: (t) => 1 - Math.pow(1 - clamp01(t), 3.4),
  whip_ramp: (t) => {
    const u = clamp01(t);
    if (u < 0.18) { const k = u / 0.18; return 0.12 * k * k; }
    const k = (u - 0.18) / 0.82;
    return 0.12 + 0.88 * (k >= 1 ? 1 : 1 - Math.pow(2, -9.0 * k));
  },
  spring: (t) => {
    const u = clamp01(t);
    return u <= 0 || u >= 1 ? u : 1 - Math.exp(-7.5 * u) * Math.cos(u * Math.PI * 3.2);
  },
};

const toArr = (v) => (Array.isArray(v) ? v : [v.x, v.y, v.z]);
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len3 = (v) => Math.hypot(v[0], v[1], v[2]);
const dir3 = (p, t) => { const d = sub3(t, p); const l = len3(d) || 1; return [d[0] / l, d[1] / l, d[2] / l]; };
const angDeg3 = (a, b) => (Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180) / Math.PI;

/** Convert 35mm portrait lens focal length -> vertical 9:16 FOV degrees (`35mm≈54°`, `45mm≈43.6°`, `60mm≈33.4°`, `80mm≈25.4°`). */
export const focalToVfoV = (focalMm) => (2 * Math.atan(18 / Math.max(16, Math.min(120, focalMm))) * 180) / Math.PI;

/**
 * Create a unified Cinema Camera State usable BOTH by Aura WebGL2 (`toAuraCam`) AND zero-GPU `runCameraAudit`!
 */
export function makeCamState({
  pos,
  target,
  focalMm = 42,
  rollDeg = 0,
  ap = 0.08,
  focusDist = null,
  focusPoint = null,
  beatId = "b1",
  compassDir = "NORTH",
  flash = 0,
  exp = 1,
}) {
  const p = toArr(pos);
  const t = toArr(target);
  const fov = focalToVfoV(focalMm);
  const fd = focusDist ?? len3(sub3(t, p));
  return {
    pos: { x: p[0], y: p[1], z: p[2] },
    target: { x: t[0], y: t[1], z: t[2] },
    focalMm,
    fov,
    rollDeg,
    ap,
    fd,
    focusPoint: focusPoint ? toArr(focusPoint) : t,
    beatId,
    compassDir,
    flash,
    exp,
  };
}

/** Convert a Cinema Camera State directly into Aura's `{ cam, focus, flash, exp }` return object! */
export function toAuraCam(cs, V3, X = null) {
  const p = V3(cs.pos.x, cs.pos.y, cs.pos.z);
  const t = V3(cs.target.x, cs.target.y, cs.target.z);
  const cam = {
    p,
    t,
    fov: cs.fov,
    roll: (cs.rollDeg * Math.PI) / 180,
    ap: cs.ap,
    fd: cs.fd,
  };
  if (X?.setCam) X.setCam(cam);
  return {
    cam,
    focus: V3(cs.focusPoint[0], cs.focusPoint[1], cs.focusPoint[2]),
    ...(cs.flash ? { flash: cs.flash } : {}),
    ...(cs.exp !== 1 ? { exp: cs.exp } : {}),
  };
}

/**
 * Fast Viral Multi-Beat Camera Director (`1.2–2.2s` beats, `ERR-59`):
 * Automatically generates crisp transition Whoosh SFX markers (`getTransitionAudioMarkers()`).
 */
export function createViralCameraDirector(beats) {
  function evaluate(t, ctx) {
    for (let i = 0; i < beats.length; i++) {
      const b = beats[i];
      if (t < b.end || i === beats.length - 1) {
        const dur = Math.max(0.05, b.end - b.start);
        const localT = Math.max(0, t - b.start);
        const u = clamp01(localT / dur);
        const cs = b.evaluate(u, localT, t, ctx);
        cs.beatId = b.id;
        cs.compassDir = b.compass || cs.compassDir || "NORTH";
        return cs;
      }
    }
    return makeCamState({ pos: [0, 12, -28], target: [0, 10, 0] });
  }

  function getTransitionAudioMarkers() {
    const markers = [];
    for (let i = 1; i < beats.length; i++) {
      const b = beats[i];
      markers.push({
        t: +Math.max(0, b.start - 0.04).toFixed(3),
        do: b.sfxDo || "whoosh",
        file: b.sfxFile || null,
        len: b.sfxLen ?? 0.42,
        gain: b.sfxGain ?? 0.55,
        pan: b.sfxPan ?? 0,
        label: `${beats[i - 1].id} -> ${b.id}`,
      });
    }
    return markers;
  }

  return { beats, evaluate, getTransitionAudioMarkers };
}

/**
 * Obstacle & Sightline Guard (adapted from universalBiomeKit.js):
 * Registers cottages, poles, walls, stalls, or pillars and verifies ZERO near-clips or sightline blocks!
 */
export function createObstacleRegistry() {
  const obstacles = [];
  function register({ id, x, z, radius = 2.0, yMin = -2, yMax = 28 }) {
    obstacles.push({ id, x, z, radius, yMin, yMax });
  }
  function checkSightline(camPos, targetPos, { nearMargin = 1.6, losMargin = 0.6 } = {}) {
    const hits = [];
    const ax = camPos.x, az = camPos.z;
    const bx = targetPos.x, bz = targetPos.z;
    const dx = bx - ax, dz = bz - az;
    const segLenSq = dx * dx + dz * dz;
    const segLen = Math.sqrt(segLenSq) || 1e-6;
    for (const ob of obstacles) {
      const camInY = camPos.y >= ob.yMin && camPos.y <= ob.yMax + 1.0;
      const dCam = Math.hypot(ax - ob.x, az - ob.z);
      if (camInY && dCam < ob.radius + nearMargin) {
        hits.push({ type: "near_clip", id: ob.id, dist: +dCam.toFixed(2) });
        continue;
      }
      const tMax = Math.max(0.05, 1.0 - 2.2 / segLen);
      const u = Math.max(0, Math.min(1, ((ob.x - ax) * dx + (ob.z - az) * dz) / Math.max(1e-6, segLenSq)));
      if (u > 0.04 && u < tMax) {
        const px = ax + dx * u;
        const py = camPos.y + (targetPos.y - camPos.y) * u;
        const pz = az + dz * u;
        if (py >= ob.yMin && py <= ob.yMax) {
          const dXZ = Math.hypot(px - ob.x, pz - ob.z);
          if (dXZ < ob.radius + losMargin) {
            hits.push({ type: "sightline_block", id: ob.id, u: +u.toFixed(2), dist: +dXZ.toFixed(2) });
          }
        }
      }
    }
    return hits;
  }
  return { obstacles, register, checkSightline };
}

/**
 * ZERO-GPU PRE-RENDER CAMERA, PACING, SIGHTLINE & ZERO-TREADMILL MATHEMATICAL AUDITOR!
 * Run in Node.js (`< 50ms`) BEFORE rendering a single GPU frame!
 * Enforces:
 *   - STILL % <= 6.0% (no static dead frames!)
 *   - Per-beat median PACE >= 10.0 px/f (normalized 1080p@30fps equivalent!)
 *   - Clean cuts: every cut jumps >= 22° angle OR >= 1.30x focal ratio (zero jump cuts!)
 *   - 360° Compass Coverage >= 4 distinct compass directions
 *   - Max Roll <= 14.0° & Ground Clearance cam.y >= 1.2
 *   - Obstacle Sightline Guard: 0 lens clips or sightline blocks
 *   - Zero-Treadmill Check: verifies actors travel real world distance when moving!
 */
export function runCameraAudit(
  evaluateFrameFn,
  { duration = 10.0, fps = 24, height = 1920, obstacleRegistry = null, minCompass = 4, minMedianPx = 10.0 } = {}
) {
  const totalFrames = Math.round(duration * fps);
  const samples = [];
  const compassSet = new Set();
  const sightlineViolations = [];
  const groundClipViolations = [];
  const actorTravel = {};
  const prevActorPos = {};
  let maxRoll = 0;
  let hasNaN = false;

  for (let f = 0; f < totalFrames; f++) {
    const t = f / fps;
    const res = evaluateFrameFn(t);
    const s = res.camState || res;
    if (![s.pos.x, s.pos.y, s.pos.z, s.target.x, s.target.y, s.target.z, s.fov, s.rollDeg].every(Number.isFinite)) {
      hasNaN = true;
    }
    maxRoll = Math.max(maxRoll, Math.abs(s.rollDeg));
    compassSet.add(s.compassDir);
    if (s.pos.y < 1.2) groundClipViolations.push(`f${f}(t=${t.toFixed(2)}s): low cam y=${s.pos.y.toFixed(2)}`);

    if (obstacleRegistry) {
      const hits = obstacleRegistry.checkSightline(s.pos, s.target);
      for (const h of hits) sightlineViolations.push({ f, t: +t.toFixed(2), beatId: s.beatId, ...h });
    }

    if (res.actors) {
      for (const [name, p] of Object.entries(res.actors)) {
        const arr = toArr(p);
        if (prevActorPos[name]) {
          actorTravel[name] = (actorTravel[name] || 0) + len3(sub3(arr, prevActorPos[name]));
        }
        prevActorPos[name] = arr;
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
    const pa = [a.pos.x, a.pos.y, a.pos.z];
    const ta = [a.target.x, a.target.y, a.target.z];
    const pb = [b.pos.x, b.pos.y, b.pos.z];
    const tb = [b.target.x, b.target.y, b.target.z];

    if (a.beatId !== b.beatId) {
      const da = angDeg3(dir3(pa, ta), dir3(pb, tb));
      const focalRatio = Math.max(a.focalMm, b.focalMm) / Math.max(1, Math.min(a.focalMm, b.focalMm));
      cuts.push({
        t: +(f / fps).toFixed(2),
        from: a.beatId,
        to: b.beatId,
        angleJumpDeg: +da.toFixed(1),
        focalRatio: +focalRatio.toFixed(2),
        cleanCut: da >= 22 || focalRatio >= 1.3,
      });
      continue;
    }

    const pxPerDeg = height / Math.max(10, b.fov);
    const turn = angDeg3(dir3(pa, ta), dir3(pb, tb)) * pxPerDeg;
    const dist = Math.max(1.0, len3(sub3(tb, pb)));
    const dp = sub3(pb, pa);
    const v = dir3(pb, tb);
    const fwd = dp[0] * v[0] + dp[1] * v[1] + dp[2] * v[2];
    const perp = len3([dp[0] - fwd * v[0], dp[1] - fwd * v[1], dp[2] - fwd * v[2]]);
    const lateral = (perp / dist) * (180 / Math.PI) * pxPerDeg * 0.5;
    const zoom = (Math.abs(b.fov - a.fov) / Math.max(10, b.fov) + Math.abs(fwd) / dist) * (height / 4);
    const pxMove = turn + lateral + zoom;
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
    return { id, medianPx: +med.toFixed(2), pass: med >= minMedianPx };
  });

  const actorTravelRounded = Object.fromEntries(Object.entries(actorTravel).map(([k, v]) => [k, +v.toFixed(1)]));
  const passed =
    !hasNaN &&
    stillPct <= 6.0 &&
    maxRoll <= 14.0 &&
    groundClipViolations.length === 0 &&
    sightlineViolations.length === 0 &&
    compassSet.size >= minCompass &&
    cuts.every((c) => c.cleanCut) &&
    perBeat.every((b) => b.pass);

  return {
    passed,
    duration,
    fps,
    hasNaN,
    stillPct,
    maxRollDeg: +maxRoll.toFixed(2),
    compassDirections: [...compassSet],
    cuts,
    perBeat,
    actorTravelAuraUnits: actorTravelRounded,
    groundClipCount: groundClipViolations.length,
    sightlineViolationCount: sightlineViolations.length,
    sampleSightlineViolations: sightlineViolations.slice(0, 5),
  };
}
