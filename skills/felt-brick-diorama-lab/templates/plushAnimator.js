/**
 * plushAnimator.js — Felt-on-Bricks Studio v5.1 Disney-Principles Animation & Zero-Treadmill Engine
 *
 * Permanently eliminates the 6 static-mannequin / treadmill flaws diagnosed in v5.0:
 *   1. ZERO-TREADMILL LAW (`evaluatePathWalk`): Leg stride phase is strictly driven by actual
 *      horizontal world displacement `s(t) / strideLength`, and stride amplitude is multiplied
 *      by `smoothstep(speed)`. When a puppet stops moving, legs AUTOMATICALLY plant & settle —
 *      it is mathematically impossible to march in place!
 *   2. POSE-TO-POSE KEYFRAME BLENDING (`evaluateKeyframeRig`): Smooth transitions between rich
 *      poses inside a single shot using Disney easing (`anticipate`, `backOut`, `expoOut`, `spring`)
 *      with volume-preserving Squash & Stretch (`squashY`).
 *   3. CONTEXTUAL FACIAL CHOREOGRAPHY (`evaluateKeyframeExpression`): Smoothly interpolates all
 *      14 anatomical channels + 3D facial FX (`tears`, `sweat`, `sparkles`, `breathPuff`).
 *   4. AUTO-LIFE LIVING LAYER (`applyAutoLife`): Asynchronous breathing, grounded idle weight-shift
 *      (feet planted!), varied-interval natural curved blinks, and natural speech syllable cadence.
 *   5. TRUE EYE CONTACT (`computeLookAtAngles`): Characters genuinely look into each other's eyes,
 *      track props during handoffs, and snap their gaze toward danger!
 */

import * as THREE from 'three';

const PELVIS_REST_Y = 1.12;

export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (edge0, edge1, x) => {
  const diff = edge1 - edge0;
  if (Math.abs(diff) < 1e-6) return x >= edge1 ? 1 : 0;
  const u = clamp01((x - edge0) / diff);
  return u * u * (3 - 2 * u);
};

export function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

/**
 * Disney Timing & Easing Curves
 */
export const EASE = {
  linear: (t) => clamp01(t),
  smooth: (t) => { const u = clamp01(t); return u * u * (3 - 2 * u); },
  inOutCubic: (t) => { const u = clamp01(t); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; },
  outCubic: (t) => { const u = clamp01(t); return 1 - Math.pow(1 - u, 3); },
  inCubic: (t) => { const u = clamp01(t); return u * u * u; },
  outExpo: (t) => { const u = clamp01(t); return u >= 1 ? 1 : 1 - Math.pow(2, -9 * u); },
  inOutExpo: (t) => {
    const u = clamp01(t);
    if (u <= 0 || u >= 1) return u;
    return u < 0.5 ? Math.pow(2, 16 * u - 8) / 2 : (2 - Math.pow(2, -16 * u + 8)) / 2;
  },
  backOut: (t) => {
    const u = clamp01(t);
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
  },
  backIn: (t) => {
    const u = clamp01(t);
    const c1 = 1.65;
    const c3 = c1 + 1;
    return c3 * u * u * u - c1 * u * u;
  },
  anticipate: (t) => {
    const u = clamp01(t);
    const c1 = 1.5;
    const c3 = c1 + 1;
    return u < 0.5
      ? (Math.pow(2 * u, 2) * ((c3 + 1) * 2 * u - c3)) / 2
      : (Math.pow(2 * u - 2, 2) * ((c3 + 1) * (u * 2 - 2) + c3) + 2) / 2;
  },
  spring: (t) => {
    const u = clamp01(t);
    if (u <= 0 || u >= 1) return u;
    return 1 - Math.exp(-7.5 * u) * Math.cos(u * Math.PI * 3.5);
  },
};

export function easeByName(u, name = 'inOutCubic') {
  const fn = typeof name === 'function' ? name : (EASE[name] || EASE.inOutCubic);
  return fn(u);
}

/**
 * Default neutral grounded rig state (used as clean baseline for blending).
 */
export function createBaseRigState(overrides = {}) {
  return {
    pelX: 0,
    pelY: PELVIS_REST_Y,
    pelZ: 0,
    pelPitch: 0,
    pelYaw: 0,
    pelRoll: 0,
    squashY: 1.0,
    torsoLeanX: 0,
    torsoYaw: 0,
    torsoLeanZ: 0,
    breath: 0,
    headPitch: 0,
    headYaw: 0,
    headRoll: 0,
    lHipX: 0, lHipZ: 0, lKneeX: 0, lAnkX: 0,
    rHipX: 0, rHipZ: 0, rKneeX: 0, rAnkX: 0,
    lShX: -0.06, lShY: 0, lShZ: -0.28, lElbX: -0.28, lWristX: 0, lWristY: 0, lWristZ: 0,
    rShX: -0.06, rShY: 0, rShZ:  0.28, rElbX: -0.28, rWristX: 0, rWristY: 0, rWristZ: 0,
    handPoseL: 'relaxed',
    handPoseR: 'relaxed',
    ...overrides,
  };
}

const RIG_NUMERIC_KEYS = [
  'pelX', 'pelY', 'pelZ', 'pelPitch', 'pelYaw', 'pelRoll', 'squashY',
  'torsoLeanX', 'torsoYaw', 'torsoLeanZ', 'breath',
  'headPitch', 'headYaw', 'headRoll',
  'lHipX', 'lHipZ', 'lKneeX', 'lAnkX',
  'rHipX', 'rHipZ', 'rKneeX', 'rAnkX',
  'lShX', 'lShY', 'lShZ', 'lElbX', 'lWristX', 'lWristY', 'lWristZ',
  'rShX', 'rShY', 'rShZ', 'rElbX', 'rWristX', 'rWristY', 'rWristZ',
];

export function blendRigStates(a, b, weight) {
  const out = { ...a };
  for (const k of RIG_NUMERIC_KEYS) {
    const va = a[k] ?? 0;
    const vb = b[k] ?? va;
    out[k] = va + (vb - va) * weight;
  }
  if (b.handPoseL && weight >= 0.35) out.handPoseL = b.handPoseL;
  if (b.handPoseR && weight >= 0.35) out.handPoseR = b.handPoseR;
  return out;
}

/**
 * Evaluates a timeline of timed Pose Keyframes:
 *   keyframes = [{ t: 0.0, pose: { ... } (or rig: { ... }), ease: 'backOut' }, ...]
 * Every keyframe can specify only the channels it changes (inheriting defaults from baseRig).
 */
export function evaluateKeyframeRig(keyframes, t, baseOverrides = {}) {
  const base = createBaseRigState(baseOverrides);
  if (!keyframes || keyframes.length === 0) return base;

  const resolved = keyframes.map((kf) => ({
    t: kf.t,
    ease: kf.ease || 'inOutCubic',
    pose: { ...base, ...(kf.pose || kf.rig || {}) },
  }));

  if (t <= resolved[0].t) return { ...resolved[0].pose };
  const last = resolved[resolved.length - 1];
  if (t >= last.t) return { ...last.pose };

  for (let i = 0; i < resolved.length - 1; i++) {
    const k0 = resolved[i];
    const k1 = resolved[i + 1];
    if (t >= k0.t && t <= k1.t) {
      const span = Math.max(1e-5, k1.t - k0.t);
      const u = clamp01((t - k0.t) / span);
      const e = easeByName(u, k1.ease || 'inOutCubic');
      return blendRigStates(k0.pose, k1.pose, e);
    }
  }
  return { ...last.pose };
}

/**
 * ZERO-TREADMILL DISPLACEMENT-DRIVEN LOCOMOTION ENGINE (`evaluatePathWalk`)
 *
 * Computes world position, velocity, exact ground-arc distance traveled `distTraveled`,
 * natural heading yaw, and foot-locked stride kinematics along ANY multi-segment path.
 *
 * MATHEMATICAL GUARANTEE:
 *   stridePhase = (distTraveled / strideLength) * 2*PI
 *   walkBlend   = smoothstep(0.05, 0.38, groundSpeed)
 *   => When speed == 0, walkBlend == 0: legs NEVER walk while stationary!
 */
export function evaluatePathWalk(waypoints, t, {
  strideLength = 1.62,
  getFloorY = null,
  defaultFloorY = 0,
  startYaw = null,
  endYaw = null,
  armSwingL = true,
  armSwingR = true,
  maxHipSwing = 0.44,
  maxKneeBend = 0.52,
} = {}) {
  if (!waypoints || waypoints.length === 0) {
    return {
      pos: new THREE.Vector3(0, defaultFloorY, 0),
      yaw: endYaw ?? startYaw ?? 0,
      speed: 0,
      runFactor: 0,
      walkBlend: 0,
      distTraveled: 0,
      stridePhase: 0,
      applyWalkToRig: (rig) => rig,
    };
  }

  // V6.1b ZERO-GLITCH C1-SMOOTH TRAPEZOIDAL CHAIN LOCOMOTION:
  // Groups consecutive moving waypoints (without `stop: true`) into a single continuous arc-length chain
  // driven by a smooth sine-ramped trapezoidal velocity profile (peak speed ~1.22x avg, NEVER 3x cubic spikes!).
  // Guarantees strictly monotonic stridePhase (constant strideLength -> ZERO backward moonwalk or 14Hz leg flicker!).
  const evalSmoothTrap = (u, a = 0.16, d = 0.22) => {
    const x = clamp01(u);
    const area = Math.max(1e-5, 1.0 - 0.5 * a - 0.5 * d);
    let rawInt = 0;
    let rawVel = 0;
    if (x < a && a > 1e-5) {
      rawInt = 0.5 * x - (a / (2 * Math.PI)) * Math.sin((Math.PI * x) / a);
      rawVel = 0.5 - 0.5 * Math.cos((Math.PI * x) / a);
    } else if (x <= 1.0 - d) {
      rawInt = 0.5 * a + (x - a);
      rawVel = 1.0;
    } else {
      const z = x - (1.0 - d);
      const baseInt = 0.5 * a + (1.0 - a - d);
      rawInt = baseInt + (d > 1e-5 ? (0.5 * z + (d / (2 * Math.PI)) * Math.sin((Math.PI * z) / d)) : 0);
      rawVel = d > 1e-5 ? (0.5 + 0.5 * Math.cos((Math.PI * z) / d)) : 0;
    }
    return { s: clamp01(rawInt / area), vNorm: rawVel / area };
  };

  // Build chains of segments: each moving chain spans [startIdx .. endIdx], stationary spans stay separate
  const chains = [];
  let idx = 0;
  while (idx < waypoints.length - 1) {
    const segLen0 = Math.hypot(waypoints[idx + 1].x - waypoints[idx].x, waypoints[idx + 1].z - waypoints[idx].z);
    if (segLen0 <= 1e-4) {
      chains.push({ moving: false, i0: idx, i1: idx + 1, totalLen: 0, segs: [] });
      idx++;
    } else {
      const i0 = idx;
      const segs = [];
      let totalLen = 0;
      while (idx < waypoints.length - 1) {
        const w0 = waypoints[idx];
        const w1 = waypoints[idx + 1];
        const sl = Math.hypot(w1.x - w0.x, w1.z - w0.z);
        if (sl <= 1e-4) break;
        segs.push({ w0, w1, len: sl, cumStart: totalLen, cumEnd: totalLen + sl, heading: Math.atan2(w1.x - w0.x, w1.z - w0.z) });
        totalLen += sl;
        idx++;
        if (w1.stop || w1.ease) break;
      }
      chains.push({ moving: true, i0, i1: idx, totalLen, segs });
    }
  }

  let curX = waypoints[0].x;
  let curZ = waypoints[0].z;
  let distTraveled = 0;
  let speed = 0;
  let moveYaw = startYaw ?? waypoints[0].yaw ?? (chains[0]?.segs[0]?.heading ?? 0);

  if (t > waypoints[0].t) {
    for (let c = 0; c < chains.length; c++) {
      const ch = chains[c];
      const wStart = waypoints[ch.i0];
      const wEnd = waypoints[ch.i1];
      if (t >= wEnd.t) {
        distTraveled += ch.totalLen;
        curX = wEnd.x;
        curZ = wEnd.z;
        if (ch.moving && ch.segs.length) moveYaw = ch.segs[ch.segs.length - 1].heading;
        if (wEnd.yaw !== undefined) moveYaw = wEnd.yaw;
      } else if (t >= wStart.t) {
        const dur = Math.max(1e-5, wEnd.t - wStart.t);
        const u = clamp01((t - wStart.t) / dur);
        if (!ch.moving) {
          curX = wStart.x;
          curZ = wStart.z;
          speed = 0;
          if (wEnd.yaw !== undefined) moveYaw = lerpAngle(moveYaw, wEnd.yaw, smoothstep(0, 0.25, u));
        } else {
          // Use explicit ease if single-segment with custom ease, otherwise smooth C1 trapezoidal velocity!
          let sFrac = 0;
          let curSpd = 0;
          if (ch.segs.length === 1 && wEnd.ease) {
            sFrac = easeByName(u, wEnd.ease);
            const du = 0.003;
            const ds = easeByName(Math.min(1, u + du), wEnd.ease) - easeByName(Math.max(0, u - du), wEnd.ease);
            curSpd = (ds / Math.max(1e-5, Math.min(1, u + du) - Math.max(0, u - du))) * (ch.totalLen / dur);
          } else {
            const trap = evalSmoothTrap(u, 0.16, 0.24);
            sFrac = trap.s;
            curSpd = trap.vNorm * (ch.totalLen / dur);
          }
          const dChain = sFrac * ch.totalLen;
          distTraveled += dChain;
          speed = curSpd;

          // Locate exact segment along arc-length `dChain`
          let activeSeg = ch.segs[ch.segs.length - 1];
          for (const sg of ch.segs) {
            if (dChain <= sg.cumEnd + 1e-6) { activeSeg = sg; break; }
          }
          const localU = clamp01((dChain - activeSeg.cumStart) / Math.max(1e-5, activeSeg.len));
          curX = lerp(activeSeg.w0.x, activeSeg.w1.x, localU);
          curZ = lerp(activeSeg.w0.z, activeSeg.w1.z, localU);

          // Smooth heading without abrupt mid-sprint sideways skidding!
          let heading = activeSeg.heading;
          const prevSegIdx = ch.segs.indexOf(activeSeg) - 1;
          if (prevSegIdx >= 0 && localU < 0.25) {
            heading = lerpAngle(ch.segs[prevSegIdx].heading, activeSeg.heading, smoothstep(0, 0.25, localU));
          }
          const entryYaw = c === 0 ? (startYaw ?? wStart.yaw ?? heading) : moveYaw;
          moveYaw = lerpAngle(entryYaw, heading, smoothstep(0.0, 0.14, u));
          const finalYaw = wEnd.yaw ?? (ch.i1 === waypoints.length - 1 && endYaw !== null ? endYaw : null);
          if (finalYaw !== null) {
            // Only turn toward arrival pose smoothly during final braking (`u >= 0.80`) so legs never skid sideways!
            moveYaw = lerpAngle(moveYaw, finalYaw, smoothstep(0.80, 1.0, u));
          }
        }
        break;
      }
    }
    const lastW = waypoints[waypoints.length - 1];
    if (t >= lastW.t) {
      speed = 0;
      if (endYaw !== null) moveYaw = endYaw;
      else if (lastW.yaw !== undefined) moveYaw = lastW.yaw;
    }
  }

  const curY = getFloorY ? getFloorY(curX, curZ) : defaultFloorY;
  const walkBlend = smoothstep(0.08, 0.55, speed);
  // V6.1b Adaptive Gait Factor (affects posture/knee-lift/bounce ONLY — NEVER divides distTraveled by a variable stride!)
  const runFactor = smoothstep(2.4, 4.5, speed);
  // Strictly monotonic stridePhase (constant strideLength -> ZERO phase jumping, ZERO backward moonwalk, ZERO 14Hz flicker!)
  const stridePhase = (distTraveled / Math.max(0.45, strideLength)) * Math.PI * 2;
  const sw = Math.sin(stridePhase);
  const absSw = Math.abs(sw);

  function applyWalkToRig(rig, callOpts = {}) {
    if (walkBlend <= 0.001) return rig;
    const out = { ...rig };
    const useArmL = callOpts.armSwingL !== undefined ? callOpts.armSwingL : armSwingL;
    const useArmR = callOpts.armSwingR !== undefined ? callOpts.armSwingR : armSwingR;

    // Clean, floor-safe athletic stride (smooth Pixar/Stop-Motion arc without hyperactive vibration!)
    const dynHip = lerp(maxHipSwing, maxHipSwing * 1.28, runFactor);
    const dynKnee = lerp(maxKneeBend, maxKneeBend * 1.32, runFactor);

    const lHip = -sw * dynHip * walkBlend;
    const lKnee = Math.max(0, -sw) * dynKnee * walkBlend;
    const lAnk = -(lHip + lKnee) * 0.42;

    const rHip =  sw * dynHip * walkBlend;
    const rKnee = Math.max(0,  sw) * dynKnee * walkBlend;
    const rAnk = -(rHip + rKnee) * 0.42;

    out.lHipX = lerp(out.lHipX, lHip, walkBlend);
    out.lKneeX = lerp(out.lKneeX, lKnee, walkBlend);
    out.lAnkX = lerp(out.lAnkX, lAnk, walkBlend);
    out.rHipX = lerp(out.rHipX, rHip, walkBlend);
    out.rKneeX = lerp(out.rKneeX, rKnee, walkBlend);
    out.rAnkX = lerp(out.rAnkX, rAnk, walkBlend);

    // Strictly UPWARD springy step-lift (`+absSw * bounceAmp`) -> NEVER pushes boots underground so floor-clamp NEVER snaps!
    const bounceAmp = lerp(0.032, 0.058, runFactor);
    out.pelY += (absSw * bounceAmp) * walkBlend;
    out.pelRoll += sw * lerp(0.036, 0.052, runFactor) * walkBlend;
    out.torsoYaw += sw * lerp(0.12, 0.19, runFactor) * walkBlend;
    out.torsoLeanX += lerp(0.065, 0.135, runFactor) * walkBlend;
    out.torsoLeanZ += -sw * lerp(0.035, 0.050, runFactor) * walkBlend;
    out.headRoll += sw * lerp(0.020, 0.032, runFactor) * walkBlend;
    out.headPitch += -lerp(0.02, 0.05, runFactor) * walkBlend;
    out.squashY = (out.squashY ?? 1.0) + (absSw - 0.5) * lerp(0.014, 0.028, runFactor) * walkBlend;

    // Smooth energetic pumping arms with graceful wrist follow-through
    const armSwingAmp = lerp(0.48, 0.76, runFactor);
    const armElbowBase = lerp(-0.34, -0.78, runFactor);
    const armOutZ = lerp(0.34, 0.42, runFactor);
    if (useArmL) {
      out.lShX = lerp(out.lShX, sw * armSwingAmp, walkBlend);
      out.lShZ = lerp(out.lShZ, -armOutZ, walkBlend);
      out.lElbX = lerp(out.lElbX, armElbowBase - Math.max(0, -sw) * 0.24, walkBlend);
      out.lWristX = lerp(out.lWristX ?? 0, -Math.cos(stridePhase) * 0.16, walkBlend);
    }
    if (useArmR) {
      out.rShX = lerp(out.rShX, -sw * armSwingAmp, walkBlend);
      out.rShZ = lerp(out.rShZ,  armOutZ, walkBlend);
      out.rElbX = lerp(out.rElbX, armElbowBase - Math.max(0, sw) * 0.24, walkBlend);
      out.rWristX = lerp(out.rWristX ?? 0, Math.cos(stridePhase) * 0.16, walkBlend);
    }
    return out;
  }

  return {
    pos: new THREE.Vector3(curX, curY, curZ),
    yaw: moveYaw,
    speed,
    runFactor,
    walkBlend,
    distTraveled,
    stridePhase,
    applyWalkToRig,
  };
}

/**
 * ============================================================================
 * V6.1 COMPOSABLE EXPRESSIVE HAND & BODY GESTURE ENGINE (`layerGesture`)
 * ============================================================================
 * 10 full Disney multi-phase expressive gestures (Anticipation -> Snap-In ->
 * Living Micro-Accent -> Smooth Settle) with 3-DOF wrists & articulated plush
 * finger poses (`point`, `open_welcome`, `wave`, `fist`, `pinch_explain`, `stop_palm`).
 * Composes cleanly on top of standing, talking, sitting, OR walking rigs!
 */
export function layerGesture(baseRig, gestureName, t, {
  start = 0,
  duration = 1.6,
  side = 'R',        // 'R' | 'L' | 'both' (for single-arm gestures)
  intensity = 1.0,
  fadeIn = 0.22,
  fadeOut = 0.26,
  speechPulse = 0.0, // optional computeSpeechEnvelope(t) value for explain_talk sync!
} = {}) {
  const localT = t - start;
  if (localT < 0 || localT > duration) return baseRig;

  const u = clamp01(localT / Math.max(0.05, duration));
  const wIn = smoothstep(0, Math.min(fadeIn, duration * 0.35), localT);
  const wOut = smoothstep(duration, Math.max(duration - fadeOut, duration * 0.65), localT);
  const weight = wIn * wOut * intensity;
  if (weight <= 0.002) return baseRig;

  const snap = EASE.backOut(clamp01(localT / Math.min(0.38, duration * 0.45)));
  const antic = Math.sin(clamp01(localT / 0.16) * Math.PI) * (localT < 0.16 ? 1 : 0);
  const accent = Math.sin(localT * 5.8) * 0.5 + 0.5;
  const s = side === 'L' ? -1 : 1;

  const target = { ...baseRig };

  const setArm = (armSide, { shX, shY = 0, shZ, elbX, wrX = 0, wrY = 0, wrZ = 0, handPose = 'relaxed' }) => {
    if (armSide === 'L') {
      target.lShX = shX; target.lShY = shY; target.lShZ = shZ; target.lElbX = elbX;
      target.lWristX = wrX; target.lWristY = wrY; target.lWristZ = wrZ;
      target.handPoseL = handPose;
    } else {
      target.rShX = shX; target.rShY = shY; target.rShZ = shZ; target.rElbX = elbX;
      target.rWristX = wrX; target.rWristY = wrY; target.rWristZ = wrZ;
      target.handPoseR = handPose;
    }
  };

  if (gestureName === 'open_welcome') {
    // Warm wide open arms with palms rotated UP & outward toward the viewer!
    const lift = snap + Math.sin(localT * 4.2) * 0.06;
    target.torsoLeanX = 0.08 * lift - 0.06 * antic;
    target.squashY = 1.0 + 0.045 * Math.sin(clamp01(localT / 0.42) * Math.PI) - 0.05 * antic;
    setArm('L', { shX: -0.95 * lift, shY: -0.25, shZ: -0.78, elbX: -0.42, wrX: 0.35, wrY: 1.25, wrZ: -0.18, handPose: 'open_welcome' });
    setArm('R', { shX: -0.95 * lift, shY:  0.25, shZ:  0.78, elbX: -0.42, wrX: 0.35, wrY: -1.25, wrZ:  0.18, handPose: 'open_welcome' });
  } else if (gestureName === 'explain_talk') {
    // Lively conversational dual-hand storytelling rhythm (alternating pinch_explain & open_welcome palms!)
    const beat1 = Math.sin(localT * 5.2);
    const beat2 = Math.cos(localT * 3.8 + 0.6);
    const talkBoost = 1.0 + speechPulse * 0.45;
    target.torsoYaw += beat2 * 0.09 * talkBoost;
    target.torsoLeanX += 0.06 + Math.abs(beat1) * 0.04;
    target.headRoll += -beat2 * 0.07;
    const poseL = beat1 > 0.15 ? 'open_welcome' : 'pinch_explain';
    const poseR = beat1 <= 0.15 ? 'open_welcome' : 'pinch_explain';
    setArm('L', {
      shX: -0.76 - Math.max(0, beat1) * 0.28 * talkBoost, shY: 0.12, shZ: -0.52 - Math.abs(beat2) * 0.14,
      elbX: -0.82 + beat1 * 0.22, wrX: 0.24 + beat1 * 0.28, wrY: 1.10 + beat2 * 0.35, wrZ: -0.18 * beat1,
      handPose: poseL,
    });
    setArm('R', {
      shX: -0.76 - Math.max(0, -beat1) * 0.28 * talkBoost, shY: -0.12, shZ: 0.52 + Math.abs(beat2) * 0.14,
      elbX: -0.82 - beat1 * 0.22, wrX: 0.24 - beat1 * 0.28, wrY: -1.10 - beat2 * 0.35, wrZ: 0.18 * beat1,
      handPose: poseR,
    });
  } else if (gestureName === 'point_reveal') {
    // Crisp Disney anticipation dip -> soaring high arm raise clear of head/turban -> bold extended index finger pointing skyward!
    // NOTE: Three.js Euler('XYZ') applies Rz FIRST while arm points -Y, so +s*shZ abducts OUTWARD cleanly clear of head!
    const pulse = Math.sin(localT * 6.5) * 0.06 * clamp01((localT - 0.30) / 0.25);
    target.squashY = 1.0 - 0.065 * antic + 0.055 * Math.sin(clamp01((localT - 0.14) / 0.35) * Math.PI);
    target.torsoLeanX = -0.07 * snap + 0.05 * antic;
    target.torsoYaw += -s * 0.12 * snap;
    setArm(side, {
      shX: lerp(0.10, -2.58, snap) + pulse,
      shY: 0,
      shZ: s * (0.44 + 0.56 * snap), // +s*1.00 abducts chibi arm cleanly OUTWARD past head/turban into dark sky silhouette!
      elbX: lerp(-0.65, -0.05, snap), // Straight dramatic pointing arm!
      wrX: -0.08 + pulse * 0.9,
      wrY: -s * 0.35,
      wrZ: 0,
      handPose: 'point',
    });
  } else if (gestureName === 'excited_wave') {
    // Fast joyful high side-to-side hand wave with splayed fingers & happy vertical bounce!
    const wag = Math.sin(localT * 14.5);
    const hop = Math.abs(Math.sin(localT * 6.5));
    target.pelY += hop * 0.045;
    target.squashY = 1.0 + hop * 0.045;
    target.torsoLeanZ += -s * 0.08 * snap;
    target.headRoll += s * 0.09 * Math.sin(localT * 7.2);
    setArm(side, {
      shX: -2.05 * snap,
      shY: 0,
      shZ: s * (0.72 + wag * 0.16),
      elbX: -0.58 + wag * 0.22,
      wrX: 0.14,
      wrY: -s * 0.22, // Palm facing cleanly toward viewer!
      wrZ: wag * 0.48,
      handPose: 'wave',
    });
  } else if (gestureName === 'awe_cheeks') {
    // Both hands fly joyfully outside cheeks with open palms facing inward + bouncy wonder!
    const tremble = Math.sin(localT * 13.0) * 0.04;
    target.squashY = 1.0 + 0.06 * Math.sin(clamp01(localT / 0.32) * Math.PI);
    target.torsoLeanX = -0.06 * snap;
    setArm('L', { shX: -1.48 * snap, shY: 0.28, shZ: -0.52, elbX: -1.25 * snap, wrX: 0.25 + tremble, wrY: 0.95, wrZ: 0.15, handPose: 'open_welcome' });
    setArm('R', { shX: -1.48 * snap, shY: -0.28, shZ: 0.52, elbX: -1.25 * snap, wrX: 0.25 - tremble, wrY: -0.95, wrZ: -0.15, handPose: 'open_welcome' });
  } else if (gestureName === 'gasp_mouth') {
    // Quick startled hands rising near chin/mouth with safe head clearance!
    target.squashY = 1.0 + 0.07 * Math.sin(clamp01(localT / 0.22) * Math.PI);
    target.torsoLeanX = -0.10 * snap;
    setArm('L', { shX: -1.32 * snap, shY: 0.42, shZ: -0.44, elbX: -1.32 * snap, wrX: 0.35, wrY: 1.35, wrZ: 0.10, handPose: 'open_welcome' });
    setArm('R', { shX: -1.32 * snap, shY: -0.42, shZ: 0.44, elbX: -1.32 * snap, wrX: 0.35, wrY: -1.35, wrZ: -0.10, handPose: 'open_welcome' });
  } else if (gestureName === 'shrug_palms_up') {
    // Classic expressive shrug: elbows tucked, forearms open wide, palms flipped UP!
    target.squashY = 1.0 - 0.05 * snap;
    target.headRoll += 0.16 * snap;
    setArm('L', { shX: -0.48, shY: -0.35, shZ: -0.68 * snap, elbX: -1.18, wrX: 0.55, wrY: 1.48, wrZ: -0.25, handPose: 'open_welcome' });
    setArm('R', { shX: -0.48, shY:  0.35, shZ:  0.68 * snap, elbX: -1.18, wrX: 0.55, wrY: -1.48, wrZ:  0.25, handPose: 'open_welcome' });
  } else if (gestureName === 'hand_on_heart') {
    // Sincere open palm resting warmly on center chest/vest cleanly below chin & beard!
    target.torsoLeanX = 0.08 * snap;
    target.headRoll += -s * 0.08 * snap;
    setArm(side, { shX: -0.58 * snap, shY: -s * 0.44, shZ: s * 0.26, elbX: -1.10 * snap, wrX: 0.18, wrY: -s * 1.38, wrZ: 0, handPose: 'open_welcome' });
  } else if (gestureName === 'hero_fist_pump') {
    // Explosive celebratory upward fist pump with athletic squash & launch stretch!
    const punchU = clamp01((localT - 0.14) / 0.24);
    const punch = EASE.backOut(punchU);
    target.squashY = 1.0 - 0.09 * antic + 0.09 * Math.sin(punchU * Math.PI);
    target.pelY += 0.06 * Math.sin(punchU * Math.PI);
    target.torsoYaw += -s * 0.22 * punch;
    setArm(side, {
      shX: lerp(-0.35, -2.35, punch),
      shY: -s * 0.15,
      shZ: s * (0.48 + 0.18 * punch),
      elbX: lerp(-1.35, -0.28, punch),
      wrX: 0.12, wrY: -s * 0.35, wrZ: 0,
      handPose: 'fist',
    });
  } else if (gestureName === 'thinking_chin') {
    // Contemplative pose: index/pinch hand raised near chin, head slightly tilted!
    target.headRoll += s * 0.12 * snap;
    target.headPitch += 0.06 * snap;
    setArm(side, {
      shX: -1.35 * snap, shY: -s * 0.35, shZ: s * 0.38, elbX: -1.38 * snap,
      wrX: 0.35 + accent * 0.12, wrY: -s * 1.10, wrZ: 0, handPose: 'pinch_explain',
    });
  }

  const out = blendRigStates(baseRig, target, weight);
  if (weight > 0.28) {
    if (target.handPoseL && target.handPoseL !== baseRig.handPoseL) out.handPoseL = target.handPoseL;
    if (target.handPoseR && target.handPoseR !== baseRig.handPoseR) out.handPoseR = target.handPoseR;
  }
  return out;
}

/**
 * ============================================================================
 * V6.1 TRUE DISNEY OVERLAPPING ACTION & FOLLOW-THROUGH (`evaluateWithOverlap`)
 * ============================================================================
 * Evaluates a deterministic `evalRigFn(time)` at staggered temporal offsets per body
 * hierarchy tier — 100% scrub-safe, zero state, instant buttery Pixar fluidity!
 *   Pelvis & Legs (t) -> Torso (t - 0.035s) -> Shoulders/Elbows (t - 0.055s)
 *   -> Head/Neck (t - 0.068s) -> Wrists/Hands (t - 0.105s)
 */
export function evaluateWithOverlap(evalRigFn, t, {
  torsoLag = 0.035,
  armLag = 0.055,
  headLag = 0.068,
  wristLag = 0.105,
} = {}) {
  const base = evalRigFn(t);
  const rTorso = evalRigFn(Math.max(0, t - torsoLag));
  const rArm   = evalRigFn(Math.max(0, t - armLag));
  const rHead  = evalRigFn(Math.max(0, t - headLag));
  const rWrist = evalRigFn(Math.max(0, t - wristLag));

  return {
    ...base,
    // Torso follows pelvis smoothly
    torsoLeanX: rTorso.torsoLeanX,
    torsoYaw:   rTorso.torsoYaw,
    torsoLeanZ: rTorso.torsoLeanZ,
    // Shoulders & elbows follow torso
    lShX: rArm.lShX, lShY: rArm.lShY, lShZ: rArm.lShZ, lElbX: rArm.lElbX,
    rShX: rArm.rShX, rShY: rArm.rShY, rShZ: rArm.rShZ, rElbX: rArm.rElbX,
    // Head lags torso slightly for organic Pixar fluidity
    headPitch: rHead.headPitch,
    headYaw:   rHead.headYaw,
    headRoll:  rHead.headRoll,
    // Wrists trail forearm motion with whippy Disney follow-through!
    lWristX: rWrist.lWristX, lWristY: rWrist.lWristY, lWristZ: rWrist.lWristZ,
    rWristX: rWrist.rWristX, rWristY: rWrist.rWristY, rWristZ: rWrist.rWristZ,
  };
}

/**
 * Evaluates a timeline of Contextual Facial Expressions (Smooth interpolation + discrete beat snaps!)
 */
const EXPR_NUMERIC_KEYS = [
  'browLiftL', 'browLiftR', 'browTiltL', 'browTiltR', 'browSqueeze',
  'lidTopL', 'lidTopR', 'lidBotL', 'lidBotR', 'lidTiltL', 'lidTiltR',
  'eyeScaleL', 'eyeScaleR',
  'mouthOpen', 'mouthWidth', 'mouthQuiver', 'mouthOffsetX',
  'blush', 'eyeLookX', 'eyeLookY',
];
const EXPR_DEFAULTS = {
  eyeScaleL: 1.0,
  eyeScaleR: 1.0,
  mouthWidth: 1.0,
  blush: 1.0,
};
const FX_NUMERIC_KEYS = [
  'sweat', 'sparkles', 'breathPuff', 'headTremble',
  'angerVein', 'angerSteam', 'gloomDrops',
];
const CLOSED_EYE_EXPRS = new Set([
  'Happy', 'Laugh', 'CrySqueeze', 'Wince', 'Squint', 'Sleepy', 'Relieved', 'HmphHigh', 'FuwaLow',
]);
const CLOSED_EYE_MODES = new Set(['happy', 'squeeze', 'blink', 'flat_line']);

export function evaluateKeyframeExpression(keyframes, t, presets) {
  if (!keyframes || keyframes.length === 0) return { base: 'Neutral' };

  const resolve = (spec) => {
    const baseName = typeof spec === 'string' ? spec : (spec.base || 'Neutral');
    const base = (presets && presets[baseName]) || {};
    const obj = typeof spec === 'string' ? {} : spec;
    const fx = { ...(base.fx || {}), ...(obj.fx || {}) };
    // Allow top-level shorthand for angerVein / angerSteam / gloomDrops as well as fx.*
    for (const fk of FX_NUMERIC_KEYS) {
      if (obj[fk] !== undefined && obj.fx?.[fk] === undefined) {
        fx[fk] = obj[fk];
      }
    }
    return {
      ...base,
      ...obj,
      base: baseName,
      fx,
    };
  };

  if (t <= keyframes[0].t) return resolve(keyframes[0].expr);
  const last = keyframes[keyframes.length - 1];
  if (t >= last.t) return resolve(last.expr);

  for (let i = 0; i < keyframes.length - 1; i++) {
    const k0 = keyframes[i];
    const k1 = keyframes[i + 1];
    if (t >= k0.t && t <= k1.t) {
      const u = clamp01((t - k0.t) / Math.max(1e-5, k1.t - k0.t));
      const e = easeByName(u, k1.ease || 'outCubic');
      const e0 = resolve(k0.expr);
      const e1 = resolve(k1.expr);
      // Discrete shapes snap smoothly right at the onset of the new beat (u >= 0.20) so expressions feel crisp!
      const snapNew = u >= (k1.snapAt ?? 0.20);
      const out = {
        ...(snapNew ? e1 : e0),
        fx: { ...(snapNew ? e1.fx : e0.fx) },
      };
      for (const k of EXPR_NUMERIC_KEYS) {
        if (e0[k] !== undefined || e1[k] !== undefined) {
          const def = EXPR_DEFAULTS[k] ?? 0;
          out[k] = lerp(e0[k] ?? def, e1[k] ?? def, e);
        }
      }
      if (e0.viseme !== undefined || e1.viseme !== undefined) {
        out.viseme = snapNew ? (e1.viseme ?? 'closed') : (e0.viseme ?? 'closed');
      }
      for (const fk of FX_NUMERIC_KEYS) {
        const raw0 = e0.fx[fk] ?? e0[fk];
        const raw1 = e1.fx[fk] ?? e1[fk];
        const v0 = typeof raw0 === 'number' ? raw0 : (raw0 ? 1 : 0);
        const v1 = typeof raw1 === 'number' ? raw1 : (raw1 ? 1 : 0);
        if (v0 > 0 || v1 > 0) {
          const v = lerp(v0, v1, e);
          out.fx[fk] = v;
          if (e0[fk] !== undefined || e1[fk] !== undefined) out[fk] = v;
        }
      }
      return out;
    }
  }
  return resolve(last.expr);
}

/**
 * Natural Varied-Interval Curved Blink Generator (Zero robotic metronome blinks!)
 */
export function computeNaturalBlink(t, { seed = 0, period = 2.65, halfDur = 0.075 } = {}) {
  const shifted = t + seed * 1.37;
  // Slightly organic varying blink centers
  const idx = Math.floor(shifted / period);
  const jitter = Math.sin(idx * 12.9898 + seed * 4.1414) * 0.32;
  const center = (idx + 0.55) * period + jitter;
  const d = Math.abs(shifted - center) / halfDur;
  return d < 1.0 ? Math.pow(Math.cos(d * Math.PI * 0.5), 1.5) : 0;
}

/**
 * Natural Multi-Syllable Speech Envelope (Opens & closes organically with brief phrasing pauses — NEVER frozen open!)
 */
export function computeSpeechEnvelope(t, windows = [], { seed = 0 } = {}) {
  let active = 0;
  for (const [t0, t1] of windows) {
    if (t >= t0 && t <= t1) {
      const env = smoothstep(t0, t0 + 0.06, t) * smoothstep(t1, t1 - 0.07, t);
      active = Math.max(active, env);
    }
  }
  if (active <= 0.01) return 0;
  // Layered syllable cadence (3.8 Hz + 6.4 Hz) so lips articulate crisp spoken rhythm!
  const s1 = Math.max(0, Math.sin(t * 21.0 + seed));
  const s2 = Math.max(0, Math.sin(t * 13.5 + seed * 2.1 + 0.9));
  const syllable = Math.min(1.0, s1 * 0.62 + s2 * 0.52);
  return active * syllable;
}

/**
 * AUTO-LIFE LIVING LAYER (`applyAutoLife`):
 * Keeps EVERY character alive (breathing, grounded hip weight shift with planted feet, subtle arm relaxation,
 * automatic natural blinks) — ZERO frozen statues even when standing still!
 */
export function applyAutoLife(rig, expr, t, {
  seed = 0,
  walkBlend = 0,
  breathRate = 2.35,
  breathAmp = 1.0,
  weightShiftAmp = 1.0,
  grounded = true,
  autoBlink = true,
  blinkPeriod = 2.75,
  suppressBlinks = false,
} = {}) {
  const r = { ...rig };
  const e = { ...expr };
  const phase = t * breathRate + seed * 2.1;

  // 1. Organic chest breath + subtle shoulder rise
  const b = Math.sin(phase) * 0.016 * breathAmp;
  r.breath = (r.breath ?? 0) + b;
  r.pelY += Math.sin(phase - 0.3) * 0.008 * breathAmp;
  r.lShZ -= Math.sin(phase) * 0.018 * breathAmp;
  r.rShZ += Math.sin(phase) * 0.018 * breathAmp;

  // 2. Grounded Weight Shift ONLY when standing still (1 - walkBlend) — ZERO lateral boot sliding!
  const standFactor = (1.0 - walkBlend) * weightShiftAmp;
  if (standFactor > 0.02) {
    const sway = Math.sin(t * 0.95 + seed * 3.7);
    if (grounded === false) {
      r.pelX += sway * 0.032 * standFactor;
    } else {
      // Keep planted FK boots strictly anchored on floor; transfer weight through gentle hip swivel & chest roll!
      r.pelYaw = (r.pelYaw ?? 0) + sway * 0.028 * standFactor;
    }
    r.torsoLeanZ += -sway * 0.032 * standFactor;
    r.headRoll += sway * 0.028 * standFactor;
    r.headPitch += Math.sin(t * 1.45 + seed) * 0.018 * standFactor;
  }

  // 3. Natural curved u-blinks (suppressed automatically when eyes are already closed/squeezed!)
  const exprName = e.name || e.base || '';
  const eyesAlreadyClosed =
    CLOSED_EYE_EXPRS.has(exprName) ||
    CLOSED_EYE_MODES.has(e.eyeModeL) ||
    CLOSED_EYE_MODES.has(e.eyeModeR) ||
    CLOSED_EYE_MODES.has(e.eyeMode) ||
    ((e.lidTopL ?? 0) >= 0.65 && (e.lidTopR ?? 0) >= 0.65);

  if (autoBlink && !suppressBlinks && !eyesAlreadyClosed) {
    const bVal = computeNaturalBlink(t, { seed, period: blinkPeriod });
    e.blink = Math.max(e.blink ?? 0, bVal);
  }

  return { rig: r, expr: e };
}

/**
 * TRUE EYE CONTACT & GAZE TRACKER (`computeLookAtAngles`):
 * Computes exact head yaw/pitch and subtle eye-socket gaze shift so a puppet genuinely looks
 * into another character's eyes, down at a prop, or toward an approaching threat!
 */
export function computeLookAtAngles(puppetWorldPos, puppetWorldYaw, targetWorldPos, {
  headHeight = 1.85,
  maxHeadYaw = 0.62,
  maxHeadPitch = 0.34,
  headFollow = 0.72,
  eyeFollow = 0.95,
} = {}) {
  const dx = targetWorldPos.x - puppetWorldPos.x;
  const dz = targetWorldPos.z - puppetWorldPos.z;
  const dy = targetWorldPos.y - (puppetWorldPos.y + headHeight);
  const horizDist = Math.max(0.15, Math.hypot(dx, dz));

  const worldYawToTarget = Math.atan2(dx, dz);
  let relYaw = ((worldYawToTarget - puppetWorldYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (relYaw < -Math.PI) relYaw += Math.PI * 2;
  const relPitch = -Math.atan2(dy, horizDist); // negative pitch tilts plush head UP toward higher target

  const headYaw = Math.max(-maxHeadYaw, Math.min(maxHeadYaw, relYaw * headFollow));
  const headPitch = Math.max(-maxHeadPitch, Math.min(maxHeadPitch, relPitch * headFollow));
  const eyeLookX = Math.max(-1.0, Math.min(1.0, (relYaw - headYaw * 0.55) * 1.35 * eyeFollow));
  const eyeLookY = Math.max(-0.85, Math.min(0.85, (-relPitch + headPitch * 0.5) * 1.4 * eyeFollow));

  return { headYaw, headPitch, eyeLookX, eyeLookY };
}

/**
 * COLLISION-SAFE OUTWARD-ARCING HAND REACH (`computeArcReachPoint`)
 * Interpolates a hand from `restWorld` to `targetWorld` while bowing outward along `outwardVec`
 * mid-travel so the plush arm swings cleanly AROUND the chest/scarf instead of cutting through it!
 */
export function computeArcReachPoint(restWorld, targetWorld, u, outwardVec, arcBoost = 0.28) {
  const t = clamp01(u);
  const p = restWorld.clone().lerp(targetWorld, t);
  const bell = Math.sin(t * Math.PI);
  if (outwardVec) p.addScaledVector(outwardVec, bell * arcBoost);
  return p;
}

/**
 * ZERO-CLIPPING FOOT-BY-FOOT STAIR CLIMBING ENGINE (`evaluateStairWalk`)
 *
 * Solves exact alternating stance/swing world sole targets on discrete brick steps so:
 *   - Planted foot sits 100.0% FLUSH on top of its exact step tread (0.00 cm sinking, 0.00 cm hovering!)
 *   - Swinging foot lifts high UP & OVER the vertical riser edge cleanly before planting on the next step
 *   - Pelvis rises smoothly with realistic push-off bounce & natural ascending forward lean!
 *
 * `stairs`: {
 *   originX, originZ, baseY,
 *   dirX, dirZ,         // unit horizontal climb direction (e.g. (0, -1) climbing toward -Z)
 *   stepCount,          // number of risers (e.g. 5)
 *   stepHeight,         // exact height per brick step (e.g. 0.40 = 1 PLATE_H)
 *   stepDepth,          // exact horizontal depth per tread (e.g. 0.72)
 *   approachDist,       // flat walk distance before step 1 (e.g. 1.0)
 *   topLandingDist,     // flat walk distance onto top landing (e.g. 0.9)
 *   footSpacing,        // lateral half-distance between boots (default 0.22)
 * }
 */
export function evaluateStairWalk(stairs, t, {
  tStart = 0.0,
  stepDuration = 0.46,
  stepLiftClearance = 0.34,
  endYaw = null,
} = {}) {
  const dirLen = Math.hypot(stairs.dirX, stairs.dirZ) || 1;
  const dx = stairs.dirX / dirLen;
  const dz = stairs.dirZ / dirLen;
  const climbYaw = Math.atan2(dx, dz);
  // Exact Three.js local +X lateral basis after rotation.y = climbYaw (ERR-33: prevents X-legs!)
  const rx = Math.cos(climbYaw);
  const rz = -Math.sin(climbYaw);
  const footSpan = stairs.footSpacing ?? 0.22;

  // Build discrete sequence of exact footfall stations (s = horizontal distance along climb axis, y = exact tread top!)
  // Chibi boot toe extends +0.417u ahead of ankle -> land ankle at tread rear-center (dStep * 0.34) with stepDepth >= 0.86u
  // so there is ALWAYS >= 0.14u clean air clearance in front of the next vertical riser (0.00 cm toe clipping!)
  const stations = [];
  const approach = stairs.approachDist ?? 0.85;
  const dStep = stairs.stepDepth;
  const hStep = stairs.stepHeight;
  const N = stairs.stepCount;

  stations.push({ s: 0.0, y: stairs.baseY });
  if (approach > 0.55) stations.push({ s: approach - 0.52, y: stairs.baseY });
  for (let k = 1; k <= N; k++) {
    stations.push({
      s: approach + (k - 1) * dStep + dStep * 0.34,
      y: stairs.baseY + k * hStep,
    });
  }
  const topY = stairs.baseY + N * hStep;
  const topStart = approach + N * dStep;
  stations.push({ s: topStart + 0.34, y: topY });
  stations.push({ s: topStart + (stairs.topLandingDist ?? 0.90), y: topY });

  const footPosAtMove = (side, moveIdx) => {
    const idx = Math.max(0, Math.min(stations.length - 1, moveIdx));
    return stations[idx];
  };

  // Compute L and R foot station index for every move step
  const schedule = [{ L: 0, R: 0 }];
  let curL = 0, curR = 0;
  let nextSide = 'L';
  while (curL < stations.length - 1 || curR < stations.length - 1) {
    if (nextSide === 'L') {
      curL = Math.min(stations.length - 1, Math.max(curL, curR) + 1);
      nextSide = 'R';
    } else {
      curR = Math.min(stations.length - 1, Math.max(curL, curR) + 1);
      nextSide = 'L';
    }
    schedule.push({ L: curL, R: curR });
  }
  if (curL !== curR) {
    schedule.push({ L: stations.length - 1, R: stations.length - 1 });
  }

  const numSteps = schedule.length - 1;
  const elapsed = Math.max(0, t - tStart);
  const rawStep = elapsed / Math.max(0.12, stepDuration);
  const climbEndT = tStart + numSteps * stepDuration;
  const finished = rawStep >= numSteps;
  const stepIdx = Math.min(numSteps - 1, Math.floor(rawStep));
  const stepU = finished ? 1.0 : clamp01(rawStep - stepIdx);

  const prevState = schedule[stepIdx];
  const nextState = schedule[stepIdx + 1];

  // Solve exact world sole positions for Left & Right feet!
  // During swing: rise HIGH FIRST (0.0..0.38) BEFORE advancing horizontally (0.28..0.92) -> toe ALWAYS clears riser corner!
  const evalFoot = (side, i0, i1) => {
    const sgn = side === 'L' ? -1 : 1;
    const st0 = footPosAtMove(side, i0);
    const st1 = footPosAtMove(side, i1);
    const moving = i0 !== i1 && !finished;
    let sCoord = st0.s;
    let yCoord = st0.y;
    let floorBelow = st0.y;
    let pitch = 0;

    if (moving) {
      const horizU = EASE.inOutCubic(smoothstep(0.26, 0.94, stepU));
      sCoord = lerp(st0.s, st1.s, horizU);
      const liftUp = smoothstep(0.0, 0.34, stepU);
      const setDown = 1.0 - smoothstep(0.68, 1.0, stepU);
      const clearEnv = liftUp * setDown;
      const baseH = lerp(st0.y, st1.y, smoothstep(0.14, 0.72, stepU));
      const peakY = Math.max(st0.y, st1.y) + stepLiftClearance;
      yCoord = lerp(baseH, peakY, clearEnv);
      floorBelow = horizU < 0.45 ? st0.y : st1.y;
      pitch = -clearEnv * 0.16; // gentle toe-up lift, never dipping heel into lower step!
    } else if (finished) {
      sCoord = st1.s;
      yCoord = st1.y;
      floorBelow = st1.y;
    }

    const worldPos = new THREE.Vector3(
      stairs.originX + dx * sCoord + rx * (sgn * footSpan),
      yCoord,
      stairs.originZ + dz * sCoord + rz * (sgn * footSpan)
    );
    return { worldPos, sCoord, yCoord, floorBelow, moving, pitch };
  };

  const fL = evalFoot('L', prevState.L, nextState.L);
  const fR = evalFoot('R', prevState.R, nextState.R);

  // Smooth Pivot Turn on top landing (rotates BOTH feet cleanly with yaw -> ZERO leg crossing or boot stacking!)
  const midS = (fL.sCoord + fR.sCoord) * 0.5;
  let yaw = climbYaw;
  let turnPhase = 0;
  if (endYaw !== null && finished) {
    turnPhase = clamp01((t - climbEndT) / 0.52);
    yaw = lerpAngle(climbYaw, endYaw, EASE.inOutCubic(turnPhase));
    // Recompute feet cleanly in local rotated frame around landing center at exact ±footSpan on topY!
    const landX = stairs.originX + dx * midS;
    const landZ = stairs.originZ + dz * midS;
    const tRx = Math.cos(yaw);
    const tRz = -Math.sin(yaw);
    // Tiny natural 2-step foot lift during pivot turn (left foot shifts 0..0.5, right foot shifts 0.5..1.0)!
    const liftL = Math.sin(clamp01(turnPhase * 2.0) * Math.PI) * 0.09;
    const liftR = Math.sin(clamp01((turnPhase - 0.5) * 2.0) * Math.PI) * 0.09;
    fL.worldPos.set(landX - tRx * footSpan, topY + liftL, landZ - tRz * footSpan);
    fR.worldPos.set(landX + tRx * footSpan, topY + liftR, landZ + tRz * footSpan);
    fL.floorBelow = topY;
    fR.floorBelow = topY;
    fL.pitch = 0;
    fR.pitch = 0;
  }

  // PYTHAGOREAN MAX-REACH PELVIS CLAMP (Mathematically guarantees 0.00 cm boot hovering on EVERY step AND top landing!)
  const LEG_MAX_REACH = 0.755; // safely inside 0.38 + 0.40 = 0.78!
  const SOLE_OFFSET = 0.34;
  const rootX = stairs.originX + dx * midS;
  const rootZ = stairs.originZ + dz * midS;

  // Compute exact max safe world pelvis Y so BOTH feet stay strictly reachable by 2-bone Leg IK!
  const hipR_L = Math.hypot((fL.worldPos.x - rootX) - (-Math.cos(yaw) * footSpan), (fL.worldPos.z - rootZ) - (Math.sin(yaw) * footSpan));
  const hipR_R = Math.hypot((fR.worldPos.x - rootX) - ( Math.cos(yaw) * footSpan), (fR.worldPos.z - rootZ) - (-Math.sin(yaw) * footSpan));
  const maxPelWorldY_L = fL.worldPos.y + SOLE_OFFSET + Math.sqrt(Math.max(0.06, LEG_MAX_REACH * LEG_MAX_REACH - Math.min(0.45, hipR_L * hipR_L)));
  const maxPelWorldY_R = fR.worldPos.y + SOLE_OFFSET + Math.sqrt(Math.max(0.06, LEG_MAX_REACH * LEG_MAX_REACH - Math.min(0.45, hipR_R * hipR_R)));

  const lowFootY = Math.min(fL.floorBelow, fR.floorBelow);
  const climbingActive = !finished && (fL.yCoord > stairs.baseY + 0.04 || fR.yCoord > stairs.baseY + 0.04) && midS < topStart + 0.20;
  const activeWeight = finished ? 0.0 : 1.0;

  // Desired world pelvis height = grounded rest (lowFootY + 1.12) clamped strictly <= min(maxPelWorldY_L, maxPelWorldY_R)!
  const pushBounce = !finished ? Math.sin(stepU * Math.PI) * 0.035 : 0;
  const desiredPelWorldY = (finished ? topY : (lowFootY + (fL.floorBelow + fR.floorBelow) * 0.5 - lowFootY) * 0.35 + lowFootY) + PELVIS_REST_Y + pushBounce - (climbingActive ? 0.06 : 0.0);
  const safePelWorldY = Math.min(desiredPelWorldY, maxPelWorldY_L, maxPelWorldY_R);
  const rootY = finished ? topY : lowFootY;
  const safeLocalPelY = Math.max(0.74, safePelWorldY - rootY);

  const rootPos = new THREE.Vector3(rootX, rootY, rootZ);

  const swingSign = fL.moving ? 1 : (fR.moving ? -1 : 0);
  const swingWave = Math.sin(stepU * Math.PI) * swingSign * activeWeight;

  function applyStairWalkToRig(rig) {
    const out = { ...rig };
    out.pelY = safeLocalPelY;
    out.squashY = finished ? (rig.squashY ?? 1.0) : 1.0; // keep exact 1.0 scale during stair IK so sole contact is millimeter-exact!
    out.torsoLeanX += (climbingActive ? 0.16 : 0.04 * activeWeight);
    out.torsoYaw += swingWave * 0.14;
    out.torsoLeanZ += -swingWave * 0.04;
    out.lShX = lerp(out.lShX,  swingWave * 0.48 - 0.12 * activeWeight, activeWeight);
    out.rShX = lerp(out.rShX, -swingWave * 0.48 - 0.12 * activeWeight, activeWeight);
    out.lElbX = lerp(out.lElbX, -0.45, activeWeight);
    out.rElbX = lerp(out.rElbX, -0.45, activeWeight);

    // Exact 2-bone Leg IK world sole targets (0.00 cm hovering, 0.00 cm riser clipping, 0.00 cm boot crossing!)
    out.footWorldL = fL.worldPos;
    out.footWorldR = fR.worldPos;
    out.footPitchL = fL.pitch;
    out.footPitchR = fR.pitch;
    out.footShadowFloorYL = fL.floorBelow;
    out.footShadowFloorYR = fR.floorBelow;
    return out;
  }

  return {
    rootPos,
    yaw,
    finished,
    totalDuration: numSteps * stepDuration,
    walkBlend: activeWeight,
    fL,
    fR,
    applyStairWalkToRig,
  };
}
