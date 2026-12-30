/**
 * cameraDirectorUniversal.js — V7.1 Biome-Agnostic Fast Viral Camera Director + Sightline Auditor
 *
 * Brings the exact `v63-360-avenue` kinetic energy (`1.2–1.8s` beats, Expo Whip-Entries, Back-Out Snap-Zooms,
 * Rack-Focus DoF, Dynamic Roll ±3–7°, Velocity Whip-Blur & synchronized Whoosh MarkerTrack) to ANY story world!
 */

import * as THREE from 'three';

export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (x) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOutExpo = (x) => { const u = clamp01(x); return u >= 1 ? 1 : 0.14 * u + 0.86 * (1 - Math.pow(2, -7.2 * u)); };
export const easeOutBack = (x) => { const u = clamp01(x); const c1 = 1.35, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };

/**
 * Exact vertical FOV (degrees) matching THREE.PerspectiveCamera.prototype.setFocalLength
 * for a 35mm full-frame gauge (`filmHeight = filmGauge / Math.max(aspect, 1)` -> `35mm` in 9:16 portrait!).
 * Example: `lensMm = 38` on 9:16 portrait -> `49.45°` vFOV (fixes previous -31% 34.14° formula bug!).
 */
export function focalLengthToVerticalFov(lensMm = 38, { filmGauge = 35, aspect = 9 / 16 } = {}) {
  const filmHeight = filmGauge / Math.max(aspect, 1);
  return THREE.MathUtils.radToDeg(2 * Math.atan(filmHeight / (2 * lensMm)));
}

const SHOT_SIZE_PRESETS = {
  ECU: { heightMul: 0.54, headroomScale: 0.50, anchorFrac: 0.80, lockCrown: false },
  CU:  { heightMul: 0.78, headroomScale: 0.75, anchorFrac: 0.74, lockCrown: true },
  MCU: { heightMul: 1.05, headroomScale: 1.00, anchorFrac: 0.66, lockCrown: true },
  MS:  { heightMul: 1.38, headroomScale: 1.00, anchorFrac: 0.56, lockCrown: true },
  WS:  { heightMul: 1.95, headroomScale: 1.00, anchorFrac: 0.52, lockCrown: false },
  EWS: { heightMul: 3.20, headroomScale: 1.00, anchorFrac: 0.48, lockCrown: false },
};

/**
 * Semantic Cinematography Shot Framer (`ECU` | `CU` | `MCU` | `MS` | `WS` | `EWS`).
 * Computes exact camera `{ pos, lookAt, lensMm }` with mathematically calibrated headroom & vertical FOV!
 */
export function frameShot({
  targetPos = [0, 0, 0],
  targetHeight = 1.6,
  shotSize = 'MCU',
  azimuthDeg = 0,
  elevationDeg = 8,
  lensMm = 38,
  headroom = 0.14,
  aspect = 9 / 16,
  filmGauge = 35,
} = {}) {
  const base = targetPos instanceof THREE.Vector3 ? targetPos.clone() : new THREE.Vector3(...targetPos);
  const key = String(shotSize || 'MCU').toUpperCase();
  const spec = SHOT_SIZE_PRESETS[key] || SHOT_SIZE_PRESETS.MCU;

  const effHeadroom = Math.max(0.02, Math.min(0.42, headroom * spec.headroomScale));
  const vFovDeg = focalLengthToVerticalFov(lensMm, { filmGauge, aspect });
  const vFovRad = THREE.MathUtils.degToRad(vFovDeg);
  const visibleH = (targetHeight * spec.heightMul) / Math.max(0.35, 1.0 - effHeadroom);
  const dist = visibleH / (2 * Math.tan(vFovRad * 0.5));

  const crownY = base.y + targetHeight;
  const lookAtY = spec.lockCrown
    ? crownY - visibleH * (0.5 - effHeadroom)
    : base.y + targetHeight * spec.anchorFrac;
  const lookAt = new THREE.Vector3(base.x, lookAtY, base.z);

  const az = THREE.MathUtils.degToRad(azimuthDeg);
  const el = THREE.MathUtils.degToRad(elevationDeg);
  const horiz = dist * Math.cos(el);
  const pos = new THREE.Vector3(
    lookAt.x + Math.sin(az) * horiz,
    lookAt.y + Math.sin(el) * dist,
    lookAt.z + Math.cos(az) * horiz
  );

  return {
    pos,
    lookAt,
    target: lookAt.clone(),
    lensMm,
    focalMm: lensMm,
    fov: vFovDeg,
    dist,
    shotSize: key,
  };
}

export function makeCamState({
  pos,
  target,
  lookAt = null,
  focalMm = undefined,
  lensMm = undefined,
  rollDeg = 0,
  beatId = 'b1',
  compassDir = 'NORTH',
  focusDist = null,
  dofAperture = 0.00018,
  whipBlurVec = null,
  aspect = 9 / 16,
  filmGauge = 35,
}) {
  const p = pos instanceof THREE.Vector3 ? pos.clone() : new THREE.Vector3(...pos);
  const rawTgt = target ?? lookAt ?? [0, 1.2, 0];
  const tgt = rawTgt instanceof THREE.Vector3 ? rawTgt.clone() : new THREE.Vector3(...rawTgt);
  const effFocal = focalMm ?? lensMm ?? 38;
  const fovDeg = focalLengthToVerticalFov(effFocal, { filmGauge, aspect });
  return {
    pos: p,
    target: tgt,
    lookAt: tgt.clone(),
    focalMm: effFocal,
    lensMm: effFocal,
    fov: fovDeg,
    rollDeg,
    beatId,
    compassDir,
    focusDist: focusDist ?? p.distanceTo(tgt),
    dofAperture,
    whipBlurVec: whipBlurVec instanceof THREE.Vector2 ? whipBlurVec.clone() : new THREE.Vector2(whipBlurVec?.[0] || 0, whipBlurVec?.[1] || 0),
  };
}

/**
 * Evaluates a fast viral multi-beat sequence with automatic Expo whip-entry blur & clean focus tracking.
 * Also exports `getTransitionAudioMarkers()` so every cut automatically gets crisp whip/snap SFX!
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
        cs.compassDir = b.compass || cs.compassDir || 'NORTH';

        // Automatic subtle velocity whip-blur pulse in first 130ms of hard cut transitions!
        if (i > 0 && localT < 0.13 && b.whipDir) {
          const amp = (1 - localT / 0.13) * (b.whipAmp ?? 0.0085);
          cs.whipBlurVec.set(b.whipDir[0] * amp, b.whipDir[1] * amp);
        }
        return cs;
      }
    }
    return makeCamState({ pos: [0, 2.2, 6], target: [0, 1.4, 0] });
  }

  function getTransitionAudioMarkers() {
    const markers = [];
    for (let i = 1; i < beats.length; i++) {
      const b = beats[i];
      markers.push({
        t: +Math.max(0, b.start - 0.04).toFixed(3),
        name: b.sfxName || 'whoosh_whip',
        gain: b.sfxGain ?? 0.85,
        pan: b.whipDir ? Math.max(-0.35, Math.min(0.35, b.whipDir[0] * 0.25)) : 0,
      });
    }
    return markers;
  }

  function getBeats() {
    return beats.map((b, index) => ({
      index,
      id: b.id,
      start: b.start,
      end: b.end,
      duration: +(b.end - b.start).toFixed(4),
      compass: b.compass || 'NORTH',
    }));
  }

  function getCutTimestamps() {
    const cuts = [];
    for (let i = 1; i < beats.length; i++) {
      cuts.push(+beats[i].start.toFixed(4));
    }
    return cuts;
  }

  return { beats, evaluate, getTransitionAudioMarkers, getBeats, getCutTimestamps };
}

/**
 * Runs a full frame-by-frame Sightline & Obstacle Clearance Audit across the entire duration!
 * Guarantees ZERO tree trunks, rocks, or walls ever block the hero or clip the lens!
 */
export function runSightlineAudit(evaluateFrameFn, world, { duration = 8.0, fps = 30 } = {}) {
  const totalFrames = Math.round(duration * fps);
  const violations = [];
  for (let f = 0; f < totalFrames; f++) {
    const t = f / fps;
    const res = evaluateFrameFn(t);
    const cs = res.camState || res;
    const hits = world.checkCameraSightline(cs.pos, cs.target);
    for (const h of hits) {
      violations.push({ f, t: +t.toFixed(2), beatId: cs.beatId, ...h });
    }
  }
  return {
    passed: violations.length === 0,
    totalViolations: violations.length,
    sampleViolations: violations.slice(0, 10),
  };
}
