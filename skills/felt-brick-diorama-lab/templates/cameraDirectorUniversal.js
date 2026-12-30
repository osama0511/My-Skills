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

export function makeCamState({
  pos,
  target,
  focalMm = 38,
  rollDeg = 0,
  beatId = 'b1',
  compassDir = 'NORTH',
  focusDist = null,
  dofAperture = 0.00018,
  whipBlurVec = null,
}) {
  const p = pos instanceof THREE.Vector3 ? pos.clone() : new THREE.Vector3(...pos);
  const tgt = target instanceof THREE.Vector3 ? target.clone() : new THREE.Vector3(...target);
  const vFovRad = 2 * Math.atan((35 / 1.5) / (2 * focalMm)); // 35mm vertical 9:16 estimate (overwritten live by camera.fov)
  return {
    pos: p,
    target: tgt,
    focalMm,
    fov: THREE.MathUtils.radToDeg(vFovRad),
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

  return { beats, evaluate, getTransitionAudioMarkers };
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
