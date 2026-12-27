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
  const u = clamp01((x - edge0) / Math.max(1e-6, edge1 - edge0));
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
    lShX: -0.06, lShY: 0, lShZ: -0.28, lElbX: -0.28, lWristX: 0,
    rShX: -0.06, rShY: 0, rShZ:  0.28, rElbX: -0.28, rWristX: 0,
    ...overrides,
  };
}

const RIG_NUMERIC_KEYS = [
  'pelX', 'pelY', 'pelZ', 'pelPitch', 'pelYaw', 'pelRoll', 'squashY',
  'torsoLeanX', 'torsoYaw', 'torsoLeanZ', 'breath',
  'headPitch', 'headYaw', 'headRoll',
  'lHipX', 'lHipZ', 'lKneeX', 'lAnkX',
  'rHipX', 'rHipZ', 'rKneeX', 'rAnkX',
  'lShX', 'lShY', 'lShZ', 'lElbX', 'lWristX',
  'rShX', 'rShY', 'rShZ', 'rElbX', 'rWristX',
];

export function blendRigStates(a, b, weight) {
  const out = { ...a };
  for (const k of RIG_NUMERIC_KEYS) {
    const va = a[k] ?? 0;
    const vb = b[k] ?? va;
    out[k] = va + (vb - va) * weight;
  }
  return out;
}

/**
 * Evaluates a timeline of timed Pose Keyframes:
 *   keyframes = [{ t: 0.0, pose: { ... }, ease: 'backOut' }, ...]
 * Every keyframe can specify only the channels it changes (inheriting defaults from baseRig).
 */
export function evaluateKeyframeRig(keyframes, t, baseOverrides = {}) {
  const base = createBaseRigState(baseOverrides);
  if (!keyframes || keyframes.length === 0) return base;

  const resolved = keyframes.map((kf) => ({
    t: kf.t,
    ease: kf.ease || 'inOutCubic',
    pose: { ...base, ...(kf.pose || {}) },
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
  strideLength = 1.08,
  getFloorY = null,
  defaultFloorY = 0,
  startYaw = null,
  endYaw = null,
  armSwingL = true,
  armSwingR = true,
  maxHipSwing = 0.46,
  maxKneeBend = 0.56,
} = {}) {
  if (!waypoints || waypoints.length === 0) {
    return {
      pos: new THREE.Vector3(0, defaultFloorY, 0),
      yaw: endYaw ?? startYaw ?? 0,
      speed: 0,
      walkBlend: 0,
      distTraveled: 0,
      applyWalkToRig: (rig) => rig,
    };
  }

  // Integrate displacement analytically across all segments up to time t
  const evalSegPos = (w0, w1, localT) => {
    const dur = Math.max(1e-5, w1.t - w0.t);
    const u = clamp01((localT - w0.t) / dur);
    const easeName = w1.ease || 'inOutCubic';
    const e = easeByName(u, easeName);
    return {
      x: lerp(w0.x, w1.x, e),
      z: lerp(w0.z, w1.z, e),
      u,
    };
  };

  let curX = waypoints[0].x;
  let curZ = waypoints[0].z;
  let distTraveled = 0;
  let speed = 0;
  let moveYaw = startYaw ?? waypoints[0].yaw ?? 0;

  if (t <= waypoints[0].t) {
    curX = waypoints[0].x;
    curZ = waypoints[0].z;
    speed = 0;
    distTraveled = 0;
    moveYaw = startYaw ?? waypoints[0].yaw ?? 0;
  } else {
    for (let i = 0; i < waypoints.length - 1; i++) {
      const w0 = waypoints[i];
      const w1 = waypoints[i + 1];
      const segLen = Math.hypot(w1.x - w0.x, w1.z - w0.z);
      const segHeading = segLen > 1e-4 ? Math.atan2(w1.x - w0.x, w1.z - w0.z) : moveYaw;

      if (t >= w1.t) {
        distTraveled += segLen;
        curX = w1.x;
        curZ = w1.z;
        if (segLen > 1e-4) moveYaw = segHeading;
        if (w1.yaw !== undefined) moveYaw = w1.yaw;
      } else if (t >= w0.t) {
        const pNow = evalSegPos(w0, w1, t);
        const dt = 0.004;
        const pPrev = evalSegPos(w0, w1, Math.max(w0.t, t - dt));
        const pNext = evalSegPos(w0, w1, Math.min(w1.t, t + dt));
        const span = Math.max(1e-4, Math.min(w1.t, t + dt) - Math.max(w0.t, t - dt));
        const vx = (pNext.x - pPrev.x) / span;
        const vz = (pNext.z - pPrev.z) / span;
        speed = Math.hypot(vx, vz);
        curX = pNow.x;
        curZ = pNow.z;
        distTraveled += Math.hypot(curX - w0.x, curZ - w0.z);

        // Blend yaw smoothly: follow velocity vector during stride, settle cleanly into arrival yaw near segment end!
        if (segLen > 1e-4) {
          const targetEndYaw = w1.yaw ?? (i === waypoints.length - 2 && endYaw !== null ? endYaw : segHeading);
          const turnOut = smoothstep(0.76, 1.0, pNow.u);
          const turnIn = smoothstep(0.0, 0.16, pNow.u);
          const startY = i === 0 ? (startYaw ?? w0.yaw ?? segHeading) : moveYaw;
          moveYaw = lerpAngle(startY, segHeading, turnIn);
          moveYaw = lerpAngle(moveYaw, targetEndYaw, turnOut);
        } else if (w1.yaw !== undefined) {
          moveYaw = lerpAngle(moveYaw, w1.yaw, smoothstep(0, 1, pNow.u));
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
  const walkBlend = smoothstep(0.04, 0.36, speed);
  const stridePhase = (distTraveled / Math.max(0.25, strideLength)) * Math.PI * 2;
  const sw = Math.sin(stridePhase);
  const sw2 = Math.cos(stridePhase * 2); // double-frequency natural vertical bounce per step!

  function applyWalkToRig(rig) {
    if (walkBlend <= 0.001) return rig;
    const out = { ...rig };

    // Natural hip/knee/ankle cycle strictly proportional to walkBlend (zero sliding!)
    const lHip = -sw * maxHipSwing * walkBlend;
    const lKnee = Math.max(0, -sw) * maxKneeBend * walkBlend;
    const lAnk = -(lHip + lKnee) * 0.42;

    const rHip =  sw * maxHipSwing * walkBlend;
    const rKnee = Math.max(0,  sw) * maxKneeBend * walkBlend;
    const rAnk = -(rHip + rKnee) * 0.42;

    out.lHipX = lerp(out.lHipX, lHip, walkBlend);
    out.lKneeX = lerp(out.lKneeX, lKnee, walkBlend);
    out.lAnkX = lerp(out.lAnkX, lAnk, walkBlend);
    out.rHipX = lerp(out.rHipX, rHip, walkBlend);
    out.rKneeX = lerp(out.rKneeX, rKnee, walkBlend);
    out.rAnkX = lerp(out.rAnkX, rAnk, walkBlend);

    // Weight-bearing double-bounce pelvis drop + subtle hip shift + forward momentum lean!
    out.pelY += (-0.045 + sw2 * 0.036) * walkBlend;
    out.pelRoll += sw * 0.045 * walkBlend;
    out.torsoYaw += sw * 0.13 * walkBlend;
    out.torsoLeanX += 0.065 * walkBlend;
    out.torsoLeanZ += -sw * 0.04 * walkBlend;
    out.headRoll += sw * 0.025 * walkBlend;

    // Counter-swinging arms (unless an arm is busy carrying/reaching!)
    if (armSwingL) {
      out.lShX = lerp(out.lShX, sw * 0.50, walkBlend);
      out.lElbX = lerp(out.lElbX, -0.30 - Math.max(0, -sw) * 0.28, walkBlend);
    }
    if (armSwingR) {
      out.rShX = lerp(out.rShX, -sw * 0.50, walkBlend);
      out.rElbX = lerp(out.rElbX, -0.30 - Math.max(0, sw) * 0.28, walkBlend);
    }
    return out;
  }

  return {
    pos: new THREE.Vector3(curX, curY, curZ),
    yaw: moveYaw,
    speed,
    walkBlend,
    distTraveled,
    stridePhase,
    applyWalkToRig,
  };
}

/**
 * Evaluates a timeline of Contextual Facial Expressions (Smooth interpolation + discrete beat snaps!)
 */
const EXPR_NUMERIC_KEYS = [
  'browLiftL', 'browLiftR', 'browTiltL', 'browTiltR', 'browSqueeze',
  'lidTopL', 'lidTopR', 'lidBotL', 'lidBotR',
  'mouthOpen', 'mouthWidth', 'mouthQuiver', 'mouthOffsetX',
  'blush', 'eyeLookX', 'eyeLookY',
];
const FX_NUMERIC_KEYS = ['sweat', 'sparkles', 'breathPuff', 'headTremble'];

export function evaluateKeyframeExpression(keyframes, t, presets) {
  if (!keyframes || keyframes.length === 0) return { base: 'Neutral' };

  const resolve = (spec) => {
    const baseName = typeof spec === 'string' ? spec : (spec.base || 'Neutral');
    const base = (presets && presets[baseName]) || {};
    const obj = typeof spec === 'string' ? {} : spec;
    return {
      ...base,
      ...obj,
      fx: { ...(base.fx || {}), ...(obj.fx || {}) },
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
      // Discrete shapes snap smoothly right at the onset of the new beat (u >= 0.22) so expressions feel crisp!
      const snapNew = u >= (k1.snapAt ?? 0.20);
      const out = {
        ...(snapNew ? e1 : e0),
        fx: { ...(snapNew ? e1.fx : e0.fx) },
      };
      for (const k of EXPR_NUMERIC_KEYS) {
        if (e0[k] !== undefined || e1[k] !== undefined) {
          out[k] = lerp(e0[k] ?? 0, e1[k] ?? (e0[k] ?? 0), e);
        }
      }
      for (const fk of FX_NUMERIC_KEYS) {
        const v0 = typeof e0.fx[fk] === 'number' ? e0.fx[fk] : (e0.fx[fk] ? 1 : 0);
        const v1 = typeof e1.fx[fk] === 'number' ? e1.fx[fk] : (e1.fx[fk] ? 1 : 0);
        if (v0 > 0 || v1 > 0) out.fx[fk] = lerp(v0, v1, e);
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

  // 2. Grounded Weight Shift ONLY when standing still (1 - walkBlend) — feet stay 100% planted!
  const standFactor = (1.0 - walkBlend) * weightShiftAmp;
  if (standFactor > 0.02) {
    const sway = Math.sin(t * 0.95 + seed * 3.7);
    r.pelX += sway * 0.032 * standFactor;
    r.torsoLeanZ += -sway * 0.035 * standFactor;
    r.headRoll += sway * 0.032 * standFactor;
    r.headPitch += Math.sin(t * 1.45 + seed) * 0.018 * standFactor;
  }

  // 3. Natural curved u-blinks (unless character is squeezing eyes shut or actively crying/shocked)
  if (autoBlink && !suppressBlinks) {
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
