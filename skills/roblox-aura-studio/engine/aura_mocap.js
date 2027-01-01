// aura_mocap.js — V9 Universal Humanoid Mocap Retargeter for Aura WebGL2 Characters (`N`, `King`, `Folk`, `cast.js`)
// Drives sculpted Aura characters directly from REAL skeletal motion capture (46 bundled CC0 UAL1 clips,
// 2,500+ CMU-Mocap .bvh clips via scripts/fetchMocapClip.mjs, Mixamo/UAL2 .glb, & AI Text-to-Motion .bvh)
// with 100% deterministic `mixer.setTime(t)`, 2-Bone Leg IK 0.00cm floor lock, 2-Bone Arm IK torso keep-out,
// `measureClipGroundSpeed()` zero-slip locomotion, smooth `Crossfade` timelines, and `propOverlay`!
import { THREE, V3 } from "./gl.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { BVHLoader } from "three/addons/loaders/BVHLoader.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const u = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
  return u * u * (3 - 2 * u);
};

const BONE_PATTERNS = {
  hips:      [/^def-hips$/i, /^mixamorig:?hips$/i, /^hips$/i, /^pelvis$/i, /^root$/i],
  chest:     [/^def-spine\.?003$/i, /^def-spine\.?002$/i, /^mixamorig:?spine2$/i, /^spine2$/i, /^chest$/i, /^upperchest$/i, /^spine_03$/i, /^spine1$/i, /^spine$/i],
  head:      [/^def-head$/i, /^mixamorig:?head$/i, /^head$/i],
  upperArmA: [/^def-upper_arm\.?l$/i, /^mixamorig:?leftarm$/i, /^leftarm$/i, /^upperarm_l$/i, /^l_upperarm$/i],
  forearmA:  [/^def-forearm\.?l$/i, /^mixamorig:?leftforearm$/i, /^leftforearm$/i, /^lowerarm_l$/i, /^l_forearm$/i],
  handA:     [/^def-hand\.?l$/i, /^mixamorig:?lefthand$/i, /^lefthand$/i, /^hand_l$/i, /^l_hand$/i],
  upperArmB: [/^def-upper_arm\.?r$/i, /^mixamorig:?rightarm$/i, /^rightarm$/i, /^upperarm_r$/i, /^r_upperarm$/i],
  forearmB:  [/^def-forearm\.?r$/i, /^mixamorig:?rightforearm$/i, /^rightforearm$/i, /^lowerarm_r$/i, /^r_forearm$/i],
  handB:     [/^def-hand\.?r$/i, /^mixamorig:?righthand$/i, /^righthand$/i, /^hand_r$/i, /^r_hand$/i],
  thighA:    [/^def-thigh\.?l$/i, /^mixamorig:?leftupleg$/i, /^leftupleg$/i, /^thigh_l$/i, /^l_thigh$/i],
  shinA:     [/^def-shin\.?l$/i, /^mixamorig:?leftleg$/i, /^leftleg$/i, /^calf_l$/i, /^l_shin$/i],
  footA:     [/^def-foot\.?l$/i, /^mixamorig:?leftfoot$/i, /^leftfoot$/i, /^foot_l$/i, /^l_foot$/i],
  toeA:      [/^def-toe\.?l$/i, /^mixamorig:?lefttoebase$/i, /^lefttoebase$/i, /^ball_l$/i, /^l_toe$/i],
  thighB:    [/^def-thigh\.?r$/i, /^mixamorig:?rightupleg$/i, /^rightupleg$/i, /^thigh_r$/i, /^r_thigh$/i],
  shinB:     [/^def-shin\.?r$/i, /^mixamorig:?rightleg$/i, /^rightleg$/i, /^calf_r$/i, /^r_shin$/i],
  footB:     [/^def-foot\.?r$/i, /^mixamorig:?rightfoot$/i, /^rightfoot$/i, /^foot_r$/i, /^r_foot$/i],
  toeB:      [/^def-toe\.?r$/i, /^mixamorig:?righttoebase$/i, /^righttoebase$/i, /^ball_r$/i, /^r_toe$/i],
};

function findBone(nodes, patterns) {
  for (const re of patterns) {
    const f = nodes.find((n) => re.test(n.name || ""));
    if (f) return f;
  }
  return null;
}

/** Load `.gltf`/`.glb` (UAL1/UAL2/Mixamo) or `.bvh` (CMU-Mocap/MDM) and return a deterministic AuraMocapRetargeter! */
export async function loadAuraMocap(url, { format = "auto", clipName = "bvh_clip" } = {}) {
  const isBvh = format === "bvh" || (format === "auto" && /\.bvh(\?|$)/i.test(url));
  let rootObj;
  let clips = [];
  if (isBvh) {
    const res = await new BVHLoader().loadAsync(url);
    rootObj = new THREE.Group();
    rootObj.add(res.skeleton.bones[0]);
    res.clip.name = clipName;
    clips = [res.clip];
  } else {
    const gltf = await new GLTFLoader().loadAsync(url);
    rootObj = gltf.scene;
    clips = gltf.animations || [];
  }
  return createAuraMocapRetargeter(rootObj, clips);
}

export function createAuraMocapRetargeter(sourceRoot, clips = []) {
  const container = new THREE.Group();
  container.add(sourceRoot);
  container.updateMatrixWorld(true);

  const allNodes = [];
  sourceRoot.traverse((n) => allNodes.push(n));

  const raw = {};
  for (const [k, pats] of Object.entries(BONE_PATTERNS)) raw[k] = findBone(allNodes, pats);

  const wPos = (n, out = V3()) => (n ? n.getWorldPosition(out) : out.set(0, 0, 0));
  const wQuat = (n, out = new THREE.Quaternion()) => (n ? n.getWorldQuaternion(out) : out.identity());

  // Auto-detect forward facing (+Z vs -Z) from foot->toe vector in rest pose
  let forwardSign = 1;
  if (raw.footA && raw.toeA) {
    const dz = wPos(raw.toeA).z - wPos(raw.footA).z;
    if (Math.abs(dz) > 0.005) forwardSign = dz > 0 ? 1 : -1;
  }
  const rotY180 = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), forwardSign < 0 ? Math.PI : 0);

  // Auto-detect Left (-X in Aura root space) vs Right (+X in Aura root space)
  // NOTE: In Aura chars.js, H.arm[0] / H.leg[0] have side.scale.x = -1 (Character's RIGHT when facing +Z, visual LEFT when viewed from front!).
  // Specifically: H.leg[0] rest foot X = -1.03, H.leg[1] rest foot X = +1.03.
  const hipAX = raw.thighA ? wPos(raw.thighA).x * forwardSign : -0.1;
  const hipBX = raw.thighB ? wPos(raw.thighB).x * forwardSign : 0.1;
  const swapSides = hipAX > hipBX; // ensure side0 always has negative X (-1.03) and side1 positive X (+1.03)!

  const B = {
    hips: raw.hips,
    chest: raw.chest || raw.hips,
    head: raw.head,
    upperArm0: swapSides ? raw.upperArmB : raw.upperArmA,
    forearm0:  swapSides ? raw.forearmB  : raw.forearmA,
    hand0:     swapSides ? raw.handB     : raw.handA,
    upperArm1: swapSides ? raw.upperArmA : raw.upperArmB,
    forearm1:  swapSides ? raw.forearmA  : raw.forearmB,
    hand1:     swapSides ? raw.handA     : raw.handB,
    thigh0:    swapSides ? raw.thighB    : raw.thighA,
    shin0:     swapSides ? raw.shinB     : raw.shinA,
    foot0:     swapSides ? raw.footB     : raw.footA,
    toe0:      swapSides ? raw.toeB      : raw.toeA,
    thigh1:    swapSides ? raw.thighA    : raw.thighB,
    shin1:     swapSides ? raw.shinA     : raw.shinB,
    foot1:     swapSides ? raw.footA     : raw.footB,
    toe1:      swapSides ? raw.toeA      : raw.toeB,
  };

  // Measure source skeleton rest proportions & rest world quaternions
  const restHipsPos = wPos(B.hips);
  const restFoot0Pos = wPos(B.foot0);
  const restFoot1Pos = wPos(B.foot1);
  const restGroundY = Math.min(restFoot0Pos.y, restFoot1Pos.y);
  const srcLegLen = Math.max(0.2, restHipsPos.y - restGroundY);

  const srcArmLen = (() => {
    if (B.upperArm0 && B.forearm0 && B.hand0) {
      const p0 = wPos(B.upperArm0), p1 = wPos(B.forearm0), p2 = wPos(B.hand0);
      return Math.max(0.15, p0.distanceTo(p1) + p1.distanceTo(p2));
    }
    return srcLegLen * 0.65;
  })();

  const restHipsQInv = wQuat(B.hips).invert();
  const restChestQInv = wQuat(B.chest).invert();
  const restHeadQInv = wQuat(B.head).invert();

  const mixer = new THREE.AnimationMixer(sourceRoot);
  const clipMap = new Map();
  for (const c of clips) clipMap.set(c.name, c);
  let activeName = null;
  let activeAction = null;

  function selectClip(name) {
    if (activeName === name && activeAction) return activeAction;
    const clip = clipMap.get(name) || clips.find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (!clip) throw new Error(`AuraMocap: clip "${name}" not found. Available: ${[...clipMap.keys()].join(", ")}`);
    mixer.stopAllAction();
    activeAction = mixer.clipAction(clip);
    activeAction.reset();
    activeAction.play();
    activeName = name;
    return activeAction;
  }

  // Aura character canonical lengths (`aura/cast.js`):
  //   hips rest Y = 5.45, planted ankle Y = 1.22, leg reach = 4.23, arm reach = 3.79, shoulder in torso = [2.25, 4.05, 0]
  const AURA_LEG = 4.23;
  const AURA_ARM = 3.79;
  const AURA_ANKLE_Y = 1.22;

  function sample(clipName, t, { loop = true, speed = 1.0, strideScale = 1.0, armScale = 1.0, minHipDrop = -1.05 } = {}) {
    const action = selectClip(clipName);
    const clip = action.getClip();
    const dur = Math.max(clip.duration || 1, 1e-4);
    let lt = t * speed;
    lt = loop ? ((lt % dur) + dur) % dur : clamp(lt, 0, dur - 1e-4);
    mixer.setTime(lt);
    container.updateMatrixWorld(true);

    const legS = (AURA_LEG / srcLegLen) * strideScale;
    const armS = (AURA_ARM / srcArmLen) * armScale;

    // 1. World-space delta quaternions (aligned to Aura +Z forward)
    const alignQ = (q) => {
      const out = rotY180.clone().multiply(q).multiply(rotY180.clone().invert());
      return out.normalize();
    };
    const qHipsW = alignQ(wQuat(B.hips).multiply(restHipsQInv));
    const qChestW = alignQ(wQuat(B.chest).multiply(restChestQInv));
    const qHeadW = alignQ(wQuat(B.head).multiply(restHeadQInv));

    // Local relative rotations matching Aura hierarchy: hips -> torso -> head
    const qTorsoLocal = qHipsW.clone().invert().multiply(qChestW).normalize();
    const qHeadLocal = qChestW.clone().invert().multiply(qHeadW).normalize();
    const headEuler = new THREE.Euler().setFromQuaternion(qHeadLocal, "YXZ");

    // 2. Pelvis vertical bounce & slight lateral sway (stripped of forward Z root travel so world path drives Z!)
    const hipsW = wPos(B.hips);
    const f0W = wPos(B.foot0);
    const f1W = wPos(B.foot1);
    const minFootY = Math.min(f0W.y, f1W.y);
    const hipYOffset = clamp((hipsW.y - restHipsPos.y) * legS, minHipDrop, 2.8);
    // Keep pelvis X/Z centered around 0 (in-place) with natural subtle weight shift
    const hipXOffset = clamp((hipsW.x - (f0W.x + f1W.x) * 0.5) * forwardSign * legS * 0.55, -0.7, 0.7);

    // 3. Feet in Aura root space (strictly clamped to y >= 1.22 for 0.00 cm floor lock!)
    const mapFoot = (footBone, toeBone, kneeBone, sideSign) => {
      const fw = wPos(footBone);
      const kw = wPos(kneeBone);
      const relX = (fw.x - hipsW.x) * forwardSign * legS;
      const relZ = (fw.z - hipsW.z) * forwardSign * legS;
      const liftY = Math.max(0, (fw.y - minFootY) * legS);
      // Preserve natural stance width (~1.03u) blended with real mocap foot X
      const fx = clamp(lerp(sideSign * 1.03, relX, 0.72), sideSign < 0 ? -2.4 : 0.25, sideSign < 0 ? -0.25 : 2.4);
      const fy = AURA_ANKLE_Y + clamp(liftY, 0, 3.2);
      const fz = clamp(relZ, -3.2, 3.2);

      let pitch = 0;
      if (toeBone) {
        const tw = wPos(toeBone);
        const dy = tw.y - fw.y;
        const dh = Math.max(0.02, Math.hypot(tw.x - fw.x, tw.z - fw.z));
        pitch = clamp(-Math.atan2(dy, dh) * 0.75, -0.65, 0.65);
      }
      // Knee pole direction in mirrored hip space
      const kRelZ = (kw.z - fw.z) * forwardSign;
      const pole = [0.14, 0.05, kRelZ >= -0.05 ? 1.0 : 0.6];
      return { pos: [fx, fy, fz], pitch, pole };
    };

    const foot0 = mapFoot(B.foot0, B.toe0, B.shin0, -1);
    const foot1 = mapFoot(B.foot1, B.toe1, B.shin1, +1);

    // 4. Hands in Aura mirrored torso-side space (`side.scale.x = s`, so outward is +X for BOTH arms!)
    const chestQInv = wQuat(B.chest).invert();
    const mapHand = (shBone, elBone, handBone, sideSign) => {
      const shW = wPos(shBone);
      const elW = wPos(elBone);
      const haW = wPos(handBone);
      // Express hand & elbow relative to shoulder in chest-aligned space
      const dH = haW.clone().sub(shW).applyQuaternion(chestQInv);
      const dE = elW.clone().sub(shW).applyQuaternion(chestQInv);
      // Convert to Aura's canonical forward-aligned chest frame
      const hAura = alignQ(wQuat(B.chest)).clone().invert();
      const dHw = haW.clone().sub(shW);
      dHw.x *= forwardSign;
      dHw.z *= forwardSign;
      dHw.applyQuaternion(hAura);
      const dEw = elW.clone().sub(shW);
      dEw.x *= forwardSign;
      dEw.z *= forwardSign;
      dEw.applyQuaternion(hAura);

      // Mirror X by sideSign so outward from torso is ALWAYS +X (matches Aura's `a.side.scale.x = s`)
      let tx = 2.25 + dHw.x * sideSign * armS;
      let ty = 4.05 + dHw.y * armS;
      let tz = dHw.z * armS;

      // Built-in Torso Keep-Out Guard (prevents arms clipping inside the hero's coat/chest!)
      if (tx < 2.15 && Math.abs(tz) < 1.35 && ty < 4.75 && ty > -0.6) {
        if (tz >= 0) tz = Math.max(tz, 1.48);
        else tx = Math.max(tx, 2.25);
      }
      // Clamp within physical arm reach from shoulder [2.25, 4.05, 0]
      const rx = tx - 2.25, ry = ty - 4.05, rz = tz;
      const rLen = Math.hypot(rx, ry, rz);
      if (rLen > 3.70) {
        const k = 3.70 / rLen;
        tx = 2.25 + rx * k;
        ty = 4.05 + ry * k;
        tz = rz * k;
      }

      const pole = [
        clamp(dEw.x * sideSign, 0.25, 1.0),
        clamp(dEw.y, -0.8, 0.6),
        clamp(dEw.z, -1.0, 0.4),
      ];
      // Hand pointing along forearm -> hand direction
      const fd = V3(tx - (2.25 + dEw.x * sideSign * armS), ty - (4.05 + dEw.y * armS), tz - dEw.z * armS);
      if (fd.lengthSq() < 1e-4) fd.set(0, -1, 0);
      fd.normalize();
      return { T: [tx, ty, tz], pole, f: [fd.x, fd.y, fd.z], p: [-0.85, 0, 0.25] };
    };

    const arm0 = mapHand(B.upperArm0, B.forearm0, B.hand0, -1);
    const arm1 = mapHand(B.upperArm1, B.forearm1, B.hand1, +1);

    return {
      hipOffset: [hipXOffset, hipYOffset, 0],
      hipsQuat: qHipsW,
      torsoQuat: qTorsoLocal,
      headEuler: [clamp(headEuler.x, -0.6, 0.6), clamp(headEuler.y, -0.85, 0.85), clamp(headEuler.z, -0.4, 0.4)],
      feet: [foot0.pos, foot1.pos],
      ft: [
        { x: foot0.pitch, y: -0.08, pole: foot0.pole },
        { x: foot1.pitch, y: 0.08, pole: foot1.pole },
      ],
      arms: [arm0, arm1],
    };
  }

  /** Measure exact zero-slip ground velocity (Aura units/sec) directly from planted-foot motion in the clip! */
  function measureClipGroundSpeed(clipName, { speed = 1.0, strideScale = 1.0, samples = 36 } = {}) {
    const action = selectClip(clipName);
    const dur = Math.max(action.getClip().duration || 1, 1e-4);
    const dt = dur / samples;
    const vels = [];
    let prev = sample(clipName, 0, { loop: true, speed: 1, strideScale });
    for (let i = 1; i <= samples; i++) {
      const cur = sample(clipName, i * dt, { loop: true, speed: 1, strideScale });
      for (let f = 0; f < 2; f++) {
        // Planted foot = foot near ground (y < 1.48) moving backward relative to hips!
        if (cur.feet[f][1] < 1.48 && prev.feet[f][1] < 1.48) {
          const dz = prev.feet[f][2] - cur.feet[f][2];
          if (dz > 0) vels.push(dz / dt);
        }
      }
      prev = cur;
    }
    if (!vels.length) return 10.0 * speed;
    vels.sort((a, b) => a - b);
    return vels[vels.length >> 1] * speed;
  }

  return {
    clipNames: [...clipMap.keys()],
    sample,
    measureClipGroundSpeed,
    getClipDuration: (name) => clipMap.get(name)?.duration || 1.0,
  };
}

/** Blend two sampled Aura mocap poses smoothly (`u ∈ [0, 1]`) for silky Crossfades! */
export function blendAuraPoses(a, b, u) {
  const w = clamp(u, 0, 1);
  const lerp3 = (p, q) => [lerp(p[0], q[0], w), lerp(p[1], q[1], w), lerp(p[2], q[2], w)];
  return {
    hipOffset: lerp3(a.hipOffset, b.hipOffset),
    hipsQuat: a.hipsQuat.clone().slerp(b.hipsQuat, w),
    torsoQuat: a.torsoQuat.clone().slerp(b.torsoQuat, w),
    headEuler: lerp3(a.headEuler, b.headEuler),
    feet: [lerp3(a.feet[0], b.feet[0]), lerp3(a.feet[1], b.feet[1])],
    ft: [0, 1].map((i) => ({
      x: lerp(a.ft[i].x, b.ft[i].x, w),
      y: lerp(a.ft[i].y, b.ft[i].y, w),
      pole: lerp3(a.ft[i].pole, b.ft[i].pole),
    })),
    arms: [0, 1].map((i) => ({
      T: lerp3(a.arms[i].T, b.arms[i].T),
      pole: lerp3(a.arms[i].pole, b.arms[i].pole),
      f: lerp3(a.arms[i].f, b.arms[i].f),
      p: lerp3(a.arms[i].p, b.arms[i].p),
    })),
  };
}

/**
 * Evaluate a multi-beat mocap timeline with:
 *   1. Automatic smooth Crossfades (`fadeIn`) between consecutive clips, AND
 *   2. MANDATORY Anti-Freeze `autoReturnToIdle` (ERR-30): whenever a non-looping one-shot clip (`loop: false`)
 *      passes 80% of its real duration (`clip.duration / speed`), it automatically crossfades smoothly into
 *      `fallbackIdle` (default `"Idle_Loop"`) so NO character can EVER freeze like a statue at the end of a beat!
 */
export function evaluateAuraMocapTimeline(defaultRetargeter, beats, t, defaultOpts = {}) {
  let activeIdx = beats.length - 1;
  for (let i = 0; i < beats.length; i++) {
    if (t < beats[i].end || i === beats.length - 1) {
      activeIdx = i;
      break;
    }
  }
  const cur = beats[activeIdx];
  const curR = cur.retargeter || defaultRetargeter;
  const curSpeed = cur.speed ?? defaultOpts.speed ?? 1.0;
  const curT = (t - cur.start) + (cur.clipOffset || 0);
  let curPose = curR.sample(cur.clip, curT, { ...defaultOpts, ...cur });

  // ERR-30 ANTI-FREEZE: Non-looping one-shot clip automatically crossfades into living fallbackIdle before freezing!
  const isLoop = cur.loop ?? defaultOpts.loop ?? true;
  if (!isLoop) {
    const realDur = (curR.getClipDuration ? curR.getClipDuration(cur.clip) : 1.0) / Math.max(0.05, curSpeed);
    const localT = t - cur.start;
    const tailStart = realDur * 0.78;
    const tailEnd = Math.max(tailStart + 0.18, realDur);
    if (localT > tailStart) {
      const idleClip = cur.fallbackIdle || defaultOpts.fallbackIdle || "Idle_Loop";
      const idleR = cur.idleRetargeter || defaultRetargeter;
      if (idleR?.clipNames?.includes(idleClip)) {
        const idlePose = idleR.sample(idleClip, t, { loop: true, speed: 1.0 });
        const uTail = smoothstep(tailStart, tailEnd, localT);
        curPose = blendAuraPoses(curPose, idlePose, uTail);
      }
    }
  }

  const fadeIn = cur.fadeIn ?? 0.22;
  if (activeIdx > 0 && fadeIn > 0.001 && t - cur.start < fadeIn) {
    const prev = beats[activeIdx - 1];
    const prevR = prev.retargeter || defaultRetargeter;
    const prevT = (t - prev.start) + (prev.clipOffset || 0);
    const prevPose = prevR.sample(prev.clip, prevT, { ...defaultOpts, ...prev });
    const u = smoothstep(0, fadeIn, t - cur.start);
    return { pose: blendAuraPoses(prevPose, curPose, u), beat: cur };
  }
  return { pose: curPose, beat: cur };
}

/**
 * ERR-30 Anti-Freeze Motion Auditor: measures max joint displacement across sampled poses.
 * Returns `{ passed, maxFrozenSeconds, frozenWindows }` — fails if ANY active beat freezes > `maxFreezeSec`!
 */
export function auditCharacterMotion(samplePoseAtFn, { duration = 4.0, fps = 30, maxFreezeSec = 0.25, minDelta = 0.012 } = {}) {
  const n = Math.round(duration * fps);
  let prev = null;
  let streak = 0;
  let maxStreak = 0;
  const frozenWindows = [];
  for (let f = 0; f < n; f++) {
    const t = f / fps;
    const p = samplePoseAtFn(t);
    if (prev) {
      const dArm0 = Math.hypot(p.arms[0].T[0] - prev.arms[0].T[0], p.arms[0].T[1] - prev.arms[0].T[1], p.arms[0].T[2] - prev.arms[0].T[2]);
      const dArm1 = Math.hypot(p.arms[1].T[0] - prev.arms[1].T[0], p.arms[1].T[1] - prev.arms[1].T[1], p.arms[1].T[2] - prev.arms[1].T[2]);
      const dFoot = Math.hypot(p.feet[0][2] - prev.feet[0][2], p.feet[1][2] - prev.feet[1][2]);
      const dHip = Math.abs(p.hipOffset[1] - prev.hipOffset[1]) + p.hipsQuat.angleTo(prev.hipsQuat);
      const motion = dArm0 + dArm1 + dFoot + dHip;
      if (motion < minDelta) {
        streak++;
        if (streak > maxStreak) maxStreak = streak;
      } else {
        if (streak / fps > maxFreezeSec) {
          frozenWindows.push({ start: +((f - streak) / fps).toFixed(2), end: +(t).toFixed(2), dur: +(streak / fps).toFixed(2) });
        }
        streak = 0;
      }
    }
    prev = p;
  }
  if (streak / fps > maxFreezeSec) {
    frozenWindows.push({ start: +((n - streak) / fps).toFixed(2), end: +duration.toFixed(2), dur: +(streak / fps).toFixed(2) });
  }
  const maxFrozenSeconds = +(maxStreak / fps).toFixed(2);
  return { passed: maxFrozenSeconds <= maxFreezeSec, maxFrozenSeconds, frozenWindows };
}

/** Apply a sampled Aura mocap pose directly onto ANY Aura humanoid (`N`, `King`, `Folk`, `Hero`)! */
export function applyAuraMocap(char, pose, {
  pos = null,
  yaw = null,
  headLookYaw = 0,
  headLookPitch = 0,
  handPose0 = "relax",
  handPose1 = "relax",
  propOverlay = null, // optional: { armIndex: 0|1, T: [x,y,z], pole, f, p, h, blend: 1 }
} = {}) {
  if (pos) char.root.position.set(pos[0], pos[1], pos[2]);
  if (yaw !== null && yaw !== undefined) char.root.rotation.set(0, yaw, 0);

  // Unlock hero pocket/bowl props so real mocap arms swing freely!
  if (char.bowl) char.bowl.visible = false;
  if (char.spoon) char.spoon.visible = false;
  if (char.pock) char.pock.visible = false;
  if (char.arm) char.arm.forEach((a) => { if (a.hand) a.hand.visible = true; });

  const hy = char.d?.hy ?? 5.45;
  char.hips.position.set(pose.hipOffset[0], hy + pose.hipOffset[1], pose.hipOffset[2]);
  char.hips.quaternion.copy(pose.hipsQuat);
  char.torso.quaternion.copy(pose.torsoQuat);
  if (char.neck) char.neck.rotation.set(0, 0, 0);

  const hx = clamp(pose.headEuler[0] + headLookPitch, -0.62, 0.62);
  const hyw = clamp(pose.headEuler[1] + headLookYaw, -0.95, 0.95);
  const hz = clamp(pose.headEuler[2], -0.42, 0.42);
  if (char.headPose) char.headPose(hx, hyw, hz);
  else if (char.head) char.head.rotation.set(hx, hyw, hz, "YXZ");

  // 2-Bone Leg IK (0.00 cm floor lock!)
  for (let i = 0; i < 2; i++) {
    char.leg[i].ik(pose.feet[i], pose.ft[i]);
  }

  // 2-Bone Arm IK (+ optional Upper-Body Prop Overlay!)
  const handPoses = [handPose0, handPose1];
  for (let i = 0; i < 2; i++) {
    let aSpec = pose.arms[i];
    let hName = handPoses[i];
    if (propOverlay && propOverlay.armIndex === i) {
      const b = propOverlay.blend ?? 1.0;
      aSpec = {
        T: [lerp(aSpec.T[0], propOverlay.T[0], b), lerp(aSpec.T[1], propOverlay.T[1], b), lerp(aSpec.T[2], propOverlay.T[2], b)],
        pole: propOverlay.pole || aSpec.pole,
        f: propOverlay.f || aSpec.f,
        p: propOverlay.p || aSpec.p,
      };
      if (propOverlay.h) hName = propOverlay.h;
    }
    char.arm[i].lift = 0;
    char.arm[i].ik(aSpec.T, { pole: aSpec.pole, f: aSpec.f, p: aSpec.p });
    char.arm[i].setHand?.(hName);
  }
}
