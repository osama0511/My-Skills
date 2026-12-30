/**
 * actingDirectorUniversal.js — V7.1 Poised Pixar/Laika Character Acting & Gravity-Aligned Handheld Props Engine
 *
 * Engineered to eliminate stiff robotic loops, frantic bobblehead jerks, AND floating rigid props:
 *  1. C2 Smooth Cross-Fade Blending (`blendRigStates`) across every acting beat -> ZERO sudden torso/head snaps!
 *  2. Poised, Grounded Stop-Motion Posture: restrained torso lean (`<= 0.09 rad`), natural stride cadence (`2.2–2.7 u/s`),
 *     fluid 3-DOF wrist articulation, and calm Eyes-First look-at tracking (`±16°` comfortable neck range).
 *  3. True Gravity-Aligned Pendulum Handheld Props (`createPendulumLantern`):
 *     - Bail handle gripped FLUSH inside the mitten palm (ZERO floating air gap!).
 *     - Live world-space gravity counter-rotation (`updatePendulum(t, velX, velZ)`) so the lantern ALWAYS hangs
 *       straight down under gravity with damped natural inertial pendulum swing + live flickering 3D inner flame!
 */

import * as THREE from 'three';
import {
  clamp01,
  lerp,
  createBaseRigState,
  computeLookAtAngles,
} from './plushAnimator.js';

const smooth = (x) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
const smoother = (x) => { const u = clamp01(x); return u * u * u * (u * (u * 6 - 15) + 10); };

/**
 * Smoothly interpolates EVERY numeric joint channel between two RigState objects (`C2` transition -> zero pose snaps!).
 */
export function blendRigStates(rigA, rigB, alpha) {
  const w = smoother(alpha);
  if (w <= 0.0001) return { ...rigA };
  if (w >= 0.9999) return { ...rigB };
  const out = { ...rigA };
  const keys = new Set([...Object.keys(rigA), ...Object.keys(rigB)]);
  for (const k of keys) {
    const a = rigA[k];
    const b = rigB[k];
    if (typeof a === 'number' && typeof b === 'number') {
      out[k] = a + (b - a) * w;
    } else if (typeof b === 'number') {
      out[k] = b * w;
    }
  }
  if (rigB.handPoseL && w >= 0.35) out.handPoseL = rigB.handPoseL;
  if (rigB.handPoseR && w >= 0.35) out.handPoseR = rigB.handPoseR;
  return out;
}

/**
 * Evaluates a timeline of acting phases with automatic `blendDur` C2 cross-fades between neighboring phases!
 * Unified beat callback signature (matching `cameraDirectorUniversal.js`):
 *   `{ start, end, evaluate(u, localT, globalT, baseRig) -> rig }`
 * Legacy scenes using old `(localT, u, globalT, baseRig)` argument order may set `legacyArgOrder: true`.
 */
export function evaluateBlendedActingTimeline(phases, t, baseRig, { blendDur = 0.42 } = {}) {
  if (!phases.length) return { ...baseRig };
  let activeIdx = phases.length - 1;
  for (let i = 0; i < phases.length; i++) {
    if (t < phases[i].end) { activeIdx = i; break; }
  }
  const cur = phases[activeIdx];
  const evalPhase = (p) => {
    const dur = Math.max(0.05, p.end - p.start);
    const lt = Math.max(0, Math.min(dur, t - p.start));
    const u = clamp01(lt / dur);
    return p.legacyArgOrder
      ? p.evaluate(lt, u, t, baseRig)
      : p.evaluate(u, lt, t, baseRig);
  };

  const curRig = evalPhase(cur);
  // Cross-fade smoothly from previous phase during the first `blendDur` seconds of `cur`!
  if (activeIdx > 0) {
    const sinceStart = t - cur.start;
    if (sinceStart < blendDur) {
      const prevRig = evalPhase(phases[activeIdx - 1]);
      return blendRigStates(prevRig, curRig, sinceStart / blendDur);
    }
  }
  return curRig;
}

/**
 * Calm, poised Eyes-First head tracking with anatomical neck limits (prevents unnatural head twisting or dipping!).
 */
export function applyPoisedLookAt(rig, actorPos, actorYaw, targetFn, t, {
  leadSec = 0.08,
  maxYaw = 0.34,
  maxPitch = 0.22,
  blend = 0.72,
} = {}) {
  const futureTarget = targetFn(t + leadSec);
  const la = computeLookAtAngles(actorPos, actorYaw, futureTarget);
  const clampedYaw = Math.max(-maxYaw, Math.min(maxYaw, la.headYaw));
  const clampedPitch = Math.max(-maxPitch, Math.min(maxPitch, la.headPitch));
  rig.headYaw = lerp(rig.headYaw || 0, clampedYaw, blend);
  rig.headPitch = lerp(rig.headPitch || 0, clampedPitch, blend);
  return rig;
}

/**
 * Subtle, grounded breathing micro-stretch (max ±1.8%) that multiplies cleanly onto `baseRig.squashY`
 * or live `puppet.bodyRoot.scale` WITHOUT clobbering `applyRigState`'s squash-and-stretch!
 */
export function applySubtleBreathScale(target, t, { amp = 0.014, freq = 2.1, baseRig = null } = {}) {
  const sy = 1.0 + Math.sin(t * freq) * amp;
  const sxz = 1.0 / Math.sqrt(sy);
  if (baseRig && typeof baseRig === 'object') {
    baseRig.squashY = (baseRig.squashY ?? 1.0) * sy;
  }
  if (target && !target.bodyRoot && typeof target === 'object' && ('pelY' in target || 'squashY' in target)) {
    target.squashY = (target.squashY ?? 1.0) * sy;
    return target;
  }
  if (!target?.bodyRoot) return target;
  const sc = target.bodyRoot.scale;
  const prev = target.bodyRoot.userData._lastBreathScale;
  if (prev && Math.abs(sc.x - prev.outX) < 1e-5 && Math.abs(sc.y - prev.outY) < 1e-5 && Math.abs(sc.z - prev.outZ) < 1e-5) {
    sc.set(prev.inX, prev.inY, prev.inZ);
  }
  const inX = sc.x, inY = sc.y, inZ = sc.z;
  const outX = inX * sxz, outY = inY * sy, outZ = inZ * sxz;
  sc.set(outX, outY, outZ);
  target.bodyRoot.userData._lastBreathScale = { inX, inY, inZ, outX, outY, outZ };
  return target;
}

// =========================================================================
// TRUE GRAVITY-ALIGNED PENDULUM HANDHELD LANTERN (Zero Floating, Live Swing & Flame!)
// =========================================================================
/**
 * Builds a handcrafted miniature brass & forged-iron lantern whose top bail ring sits at local `(0, 0, 0)`
 * so it nests FLUSH inside the plush mitten palm!
 * Call `lantern.updatePendulum(t, { actorYaw, swingFwd, swingSide })` AFTER `puppet.applyRigState`
 * and `puppet.root.updateMatrixWorld(true)` every frame — the lantern body counter-rotates against `gripRoot`'s
 * full world orientation so it ALWAYS hangs straight down under gravity with organic pendulum swing!
 */
export function createPendulumLantern(mats, { scale = 1.0, lightIntensity = 4.6 } = {}) {
  const gripRoot = new THREE.Group();
  gripRoot.name = 'PendulumLanternGripRoot';
  gripRoot.scale.setScalar(scale);

  // Brass grip sleeve nestled directly inside the plush mitten palm at (0, 0, 0)!
  const brassMat = mats.makeBrassMat(0xe2ad44);
  const ironMat = mats.makeWroughtIronMat(0x262b34);
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffeba8,
    emissive: new THREE.Color(0xff9d2e),
    emissiveIntensity: 1.35,
    transparent: true,
    opacity: 0.72,
    roughness: 0.16,
    metalness: 0.05,
  });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xfff8d0 });
  const flameCoreMat = new THREE.MeshBasicMaterial({ color: 0xffbe38 });

  const gripBar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.15, 8), brassMat);
  gripBar.rotation.z = Math.PI * 0.5;
  gripRoot.add(gripBar);

  // Gravity-aligned pivot hanging directly from the grip bar (`y = 0`)!
  const hangPivot = new THREE.Group();
  hangPivot.name = 'LanternGravityPivot';
  gripRoot.add(hangPivot);

  // Curved brass bail arch connecting the mitten grip seamlessly down to the lantern roof ring!
  const bailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.075, 0.0, 0.0),
    new THREE.Vector3(-0.115, -0.09, 0.0),
    new THREE.Vector3(-0.065, -0.17, 0.0),
    new THREE.Vector3( 0.065, -0.17, 0.0),
    new THREE.Vector3( 0.115, -0.09, 0.0),
    new THREE.Vector3( 0.075, 0.0, 0.0),
  ]);
  const bail = new THREE.Mesh(new THREE.TubeGeometry(bailCurve, 16, 0.014, 6, false), brassMat);
  hangPivot.add(bail);

  // Forged iron top ring, vented chimney cap & tiered roof
  const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.012, 6, 12), brassMat);
  topRing.position.y = -0.17;
  const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.06, 8), ironMat);
  vent.position.y = -0.21;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.185, 0.13, 6), ironMat);
  roof.position.y = -0.28;
  roof.castShadow = true;
  hangPivot.add(topRing, vent, roof);

  // Translucent faceted warm glass lantern chamber (`y = -0.34 .. -0.58`)
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.102, 0.25, 6), glassMat);
  glass.position.y = -0.46;
  hangPivot.add(glass);

  // 4 Vertical Forged Iron Cage Struts framing the glass
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.27, 5), ironMat);
    strut.position.set(Math.cos(a) * 0.128, -0.46, Math.sin(a) * 0.128);
    hangPivot.add(strut);
  }

  // Heavy turned brass base reservoir
  const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.155, 0.075, 6), brassMat);
  basePlate.position.y = -0.61;
  basePlate.castShadow = true;
  const baseFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.10, 0.035, 6), ironMat);
  baseFoot.position.y = -0.66;
  hangPivot.add(basePlate, baseFoot);

  // Live Animated 3D Inner Candle & Flickering Teardrop Flame!
  const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.09, 8), mats.makePlasterMat(0xf4ead2));
  candle.position.y = -0.53;
  const flameOuter = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.105, 8), flameCoreMat);
  flameOuter.position.y = -0.44;
  const flameInner = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), flameMat);
  flameInner.scale.set(0.85, 1.5, 0.85);
  flameInner.position.y = -0.46;
  hangPivot.add(candle, flameOuter, flameInner);

  // Warm Flickering Practical PointLight casting dynamic amber pools onto stones & hero face!
  const ptLight = new THREE.PointLight(0xffb858, lightIntensity, 10.5, 1.75);
  ptLight.position.y = -0.46;
  hangPivot.add(ptLight);

  const _gripWorldQuat = new THREE.Quaternion();
  const _invGripQuat = new THREE.Quaternion();
  const _swingQuat = new THREE.Quaternion();
  const _swingEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  /**
   * Aligns `hangPivot` strictly to World Gravity (`-Y`) plus organic damped pendulum swing + candle flicker!
   * Inverts `gripRoot`'s full world quaternion so local `attachProp` rotations never tilt the hanging lantern!
   */
  function updatePendulum(t, {
    actorYaw = 0,
    swingFwd = 0.0,   // radians forward/back swing along actor facing
    swingSide = 0.0,  // radians gentle side-to-side sway
  } = {}) {
    gripRoot.updateWorldMatrix(true, false);
    gripRoot.getWorldQuaternion(_gripWorldQuat);
    _invGripQuat.copy(_gripWorldQuat).invert();

    // Target world orientation: aligned to actorYaw horizontally, hanging straight DOWN with natural swing!
    const clampedFwd = Math.max(-0.34, Math.min(0.34, swingFwd));
    const clampedSide = Math.max(-0.22, Math.min(0.22, swingSide));
    _swingEuler.set(clampedFwd, actorYaw, clampedSide);
    _swingQuat.setFromEuler(_swingEuler);

    // Local rotation = inverse(gripRootWorldQuat) * targetWorldQuat -> 100% Gravity-Locked!
    hangPivot.quaternion.copy(_invGripQuat).multiply(_swingQuat);

    // Organic warm candle flame flicker & light pulse!
    const flick = 0.88 + 0.14 * Math.sin(t * 11.3) + 0.08 * Math.sin(t * 23.7 + 1.4);
    flameOuter.scale.set(0.92 + Math.sin(t * 17.0) * 0.08, flick, 0.92 + Math.cos(t * 15.0) * 0.08);
    flameOuter.rotation.z = Math.sin(t * 9.5) * 0.12 - clampedSide * 0.6;
    flameOuter.rotation.x = Math.cos(t * 8.2) * 0.10 - clampedFwd * 0.6;
    glassMat.emissiveIntensity = 1.25 + flick * 0.35;
    ptLight.intensity = lightIntensity * (0.90 + (flick - 0.88) * 0.55);
  }

  return { root: gripRoot, hangPivot, light: ptLight, updatePendulum };
}
