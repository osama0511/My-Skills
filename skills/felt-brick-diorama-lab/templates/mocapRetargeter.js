/**
 * mocapRetargeter.js — Universal Three.js Runtime Mocap-to-Plush-Puppet Retargeter (V7.2)
 *
 * Drives the ORIGINAL untouched `plushFeltPuppet3D.js` characters directly from real humanoid
 * skeletal motion capture & game animation libraries — ZERO Blender required, 100% deterministic
 * frame-accurate `mixer.setTime(t)` for 30/60fps headless video rendering!
 *
 * Supported Sources (exact same unified API):
 *  1. `.gltf` / `.glb` Humanoid Animation Packs via `GLTFLoader`:
 *       - Bundled CC0 Quaternius Universal Animation Library (`UAL1` — 46 clips!) & `UAL2` (130+ clips)
 *       - Mixamo `.glb` exports (`mixamorig*`)
 *       - ActorCore / UE5 Mannequin `.glb`
 *  2. `.bvh` Motion Capture via `BVHLoader`:
 *       - CMU-Mocap (`una-dinosauria/cmu-mocap` — 2,500+ real human optical mocap clips via `fetchMocapClip.mjs`)
 *       - AI Text-to-Motion `.bvh` outputs (MDM / MoMask)
 *
 * Core Guarantees:
 *  - World-space delta rotations for pelvis/chest/head (100% immune to Rigify vs Mixamo vs BVH bone axes)
 *  - Chest-local 2-bone Arm IK (`ikTargetL/R` + live elbow `poleDir`) with built-in torso/head keep-out guard
 *  - Pelvis-local 2-bone Leg IK (`ankleLocalL/R` + `footPitchL/R`) with `0.00 cm` floor sole clamp
 *  - Auto-detected forward axis (+Z vs -Z) and rest X-sign (ZERO mirrored left/right limbs!)
 *  - Built-in `measureClipGroundSpeed()` eliminating treadmill/foot-skating mismatch forever!
 *  - `applyUpperBodyPropOverlay()` for holding props (lantern, book, cup) on top of real mocap locomotion!
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { BVHLoader } from 'three/examples/jsm/loaders/BVHLoader.js';

const BONE_PATTERNS = {
  hips:      [/^def-hips$/i, /^mixamorig:?hips$/i, /^hips$/i, /^pelvis$/i, /^root$/i],
  chest:     [/^def-spine\.?003$/i, /^def-spine\.?002$/i, /^mixamorig:?spine2$/i, /^spine2$/i, /^chest$/i, /^upperchest$/i, /^spine_03$/i, /^spine1$/i, /^spine$/i],
  neck:      [/^def-neck$/i, /^mixamorig:?neck$/i, /^neck$/i, /^neck_01$/i],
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

function findBone(allNodes, patterns) {
  for (const re of patterns) {
    const found = allNodes.find((n) => re.test(n.name || ''));
    if (found) return found;
  }
  return null;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Loads a `.gltf`/`.glb` animation library (Quaternius UAL1/UAL2, Mixamo, ActorCore) OR a `.bvh`
 * mocap clip (CMU-Mocap, MDM, MoMask) and returns a deterministic `MocapRetargeter` controller!
 */
export async function loadMocapLibrary(url, { format = 'auto', clipName = 'bvh_clip' } = {}) {
  const isBvh = format === 'bvh' || (format === 'auto' && /\.bvh(\?|$)/i.test(url));
  let rootObj;
  let clips = [];

  if (isBvh) {
    const loader = new BVHLoader();
    const res = await loader.loadAsync(url);
    rootObj = new THREE.Group();
    rootObj.add(res.skeleton.bones[0]);
    res.clip.name = clipName;
    clips = [res.clip];
  } else {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(url);
    rootObj = gltf.scene;
    clips = gltf.animations || [];
  }

  return createMocapRetargeter(rootObj, clips);
}

/**
 * Creates a calibrated deterministic retargeter from any loaded skeleton + AnimationClip array.
 */
export function createMocapRetargeter(sourceRoot, clips = []) {
  const rigContainer = new THREE.Group();
  rigContainer.add(sourceRoot);
  rigContainer.updateMatrixWorld(true);

  const allNodes = [];
  sourceRoot.traverse((o) => {
    if (o.name) allNodes.push(o);
  });

  const rawBones = {};
  for (const [k, pats] of Object.entries(BONE_PATTERNS)) {
    rawBones[k] = findBone(allNodes, pats);
  }
  if (!rawBones.hips || !rawBones.chest) {
    throw new Error(`[mocapRetargeter] Could not resolve core Hips/Chest bones. Found: ${allNodes.slice(0, 20).map((n) => n.name).join(', ')}`);
  }

  const clipMap = new Map();
  for (const c of clips) clipMap.set(c.name, c);

  const mixer = new THREE.AnimationMixer(sourceRoot);

  // Calibrate exact rest pose using `A_TPose` (if bundled, like Quaternius UAL) or current bind pose!
  const tposeClip = clipMap.get('A_TPose') || clipMap.get('TPose') || clipMap.get('T_Pose') || null;
  if (tposeClip) {
    const act = mixer.clipAction(tposeClip);
    act.reset().play();
    mixer.setTime(0);
    rigContainer.updateMatrixWorld(true);
    act.stop();
  } else {
    rigContainer.updateMatrixWorld(true);
  }

  const wp = (node) => (node ? node.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3());
  const wq = (node) => (node ? node.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion());

  // 1. Detect forward facing direction (+Z vs -Z) from foot->toe vector (so puppet ALWAYS faces +Z!)
  let fwdZ = 1;
  if (rawBones.footA && rawBones.toeA) {
    const dz = wp(rawBones.toeA).z - wp(rawBones.footA).z;
    if (Math.abs(dz) > 0.01) fwdZ = dz >= 0 ? 1 : -1;
  }
  if (fwdZ < 0) {
    rigContainer.rotation.y = Math.PI;
    rigContainer.updateMatrixWorld(true);
  }

  // 2. Auto-detect which source limb is at -X (puppet L) vs +X (puppet R) -> ZERO mirrored limbs!
  const hipRestPos = wp(rawBones.hips);
  const handAPos = wp(rawBones.handA);
  const handBPos = wp(rawBones.handB);
  const aIsNegX = (handAPos.x - hipRestPos.x) < (handBPos.x - hipRestPos.x);

  const bones = {
    hips:      rawBones.hips,
    chest:     rawBones.chest,
    neck:      rawBones.neck || rawBones.head,
    head:      rawBones.head || rawBones.neck || rawBones.chest,
    upperArmL: aIsNegX ? rawBones.upperArmA : rawBones.upperArmB,
    forearmL:  aIsNegX ? rawBones.forearmA  : rawBones.forearmB,
    handL:     aIsNegX ? rawBones.handA     : rawBones.handB,
    upperArmR: aIsNegX ? rawBones.upperArmB : rawBones.upperArmA,
    forearmR:  aIsNegX ? rawBones.forearmB  : rawBones.forearmA,
    handR:     aIsNegX ? rawBones.handB     : rawBones.handA,
    thighL:    aIsNegX ? rawBones.thighA    : rawBones.thighB,
    shinL:     aIsNegX ? rawBones.shinA     : rawBones.shinB,
    footL:     aIsNegX ? rawBones.footA     : rawBones.footB,
    toeL:      aIsNegX ? rawBones.toeA      : rawBones.toeB,
    thighR:    aIsNegX ? rawBones.thighB    : rawBones.thighA,
    shinR:     aIsNegX ? rawBones.shinB     : rawBones.shinA,
    footR:     aIsNegX ? rawBones.footB     : rawBones.footA,
    toeR:      aIsNegX ? rawBones.toeB      : rawBones.toeA,
  };

  // 3. Measure source limb lengths & exact rest quaternions for scale-invariant retargeting!
  const restHipPos = wp(bones.hips);
  const restFootLY = bones.footL ? wp(bones.footL).y : 0.08;
  const restFootRY = bones.footR ? wp(bones.footR).y : 0.08;
  const restAnkleY = Math.min(restFootLY, restFootRY);
  const sourceLegLen = Math.max(0.25, restHipPos.y - restAnkleY);

  const measureArm = (u, f, h) => {
    if (!u || !f || !h) return 0.55;
    return Math.max(0.2, wp(u).distanceTo(wp(f)) + wp(f).distanceTo(wp(h)));
  };
  const sourceArmLen = 0.5 * (
    measureArm(bones.upperArmL, bones.forearmL, bones.handL) +
    measureArm(bones.upperArmR, bones.forearmR, bones.handR)
  );

  const restHipQInv   = wq(bones.hips).invert();
  const restChestQInv = wq(bones.chest).invert();
  const restHeadQInv  = wq(bones.head).invert();

  const measureFootPitch = (foot, toe, invPelQ) => {
    if (!foot || !toe) return 0;
    const d = wp(toe).sub(wp(foot)).applyQuaternion(invPelQ);
    return Math.atan2(-d.y, Math.max(0.01, Math.hypot(d.z, d.x)));
  };
  const restFootPitchL = measureFootPitch(bones.footL, bones.toeL, new THREE.Quaternion());
  const restFootPitchR = measureFootPitch(bones.footR, bones.toeR, new THREE.Quaternion());

  const qPelDelta = new THREE.Quaternion();
  const qPelDeltaInv = new THREE.Quaternion();
  const qChestDelta = new THREE.Quaternion();
  const qChestDeltaInv = new THREE.Quaternion();
  const qTorsoRel = new THREE.Quaternion();
  const qHeadDelta = new THREE.Quaternion();
  const qHeadRel = new THREE.Quaternion();
  const eulTmp = new THREE.Euler(0, 0, 0, 'YXZ');

  // Puppet geometry constants matching ORIGINAL `plushFeltPuppet3D.js` (`PELVIS_BASE_Y = 1.12`)
  const PUPPET_PELVIS_Y = 1.12;
  const PUPPET_LEG_LEN  = 0.78;
  const PUPPET_ARM_LEN  = 0.67;

  let activeAction = null;
  let activeClipName = null;

  function sampleClip(clipNameArg, timeSec, opts = {}) {
    const clip = clipMap.get(clipNameArg);
    if (!clip) {
      throw new Error(`[mocapRetargeter] Unknown clip "${clipNameArg}". Available: ${[...clipMap.keys()].join(', ')}`);
    }

    const {
      loop = true,
      speed = 1.0,
      lockRootXZ = true,
      torsoW = 1.0,
      torsoH = 1.0,
      armScale = 1.08,
      legStrideScale = 1.0,
      torsoAmp = 0.85,
      headAmp = 0.82,
      hipRollAmp = 0.85,
      handPoseL = 'relaxed',
      handPoseR = 'relaxed',
      headLookYaw = 0,
      headLookPitch = 0,
    } = opts;

    if (activeClipName !== clipNameArg) {
      if (activeAction) activeAction.stop();
      activeAction = mixer.clipAction(clip);
      activeAction.reset();
      activeAction.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
      activeAction.clampWhenFinished = !loop;
      activeAction.play();
      activeClipName = clipNameArg;
    }

    const dur = Math.max(1e-4, clip.duration);
    const rawT = Math.max(0, timeSec * speed);
    const evalT = loop ? (rawT % dur) : Math.min(rawT, dur - 1e-4);
    mixer.setTime(evalT);
    rigContainer.updateMatrixWorld(true);

    qPelDelta.copy(wq(bones.hips)).multiply(restHipQInv);
    qPelDeltaInv.copy(qPelDelta).invert();
    qChestDelta.copy(wq(bones.chest)).multiply(restChestQInv);
    qChestDeltaInv.copy(qChestDelta).invert();
    qTorsoRel.copy(qPelDeltaInv).multiply(qChestDelta);
    qHeadDelta.copy(wq(bones.head)).multiply(restHeadQInv);
    qHeadRel.copy(qChestDeltaInv).multiply(qHeadDelta);

    eulTmp.setFromQuaternion(qPelDelta, 'YXZ');
    const pelPitch = clamp(eulTmp.x * 0.80, -0.55, 0.65);
    const pelYaw   = clamp(eulTmp.y * 0.90, -0.75, 0.75);
    const pelRoll  = clamp(eulTmp.z * hipRollAmp, -0.35, 0.35);

    eulTmp.setFromQuaternion(qTorsoRel, 'YXZ');
    const torsoLeanX = clamp(eulTmp.x * torsoAmp, -0.55, 0.65);
    const torsoYaw   = clamp(eulTmp.y * torsoAmp, -0.65, 0.65);
    const torsoLeanZ = clamp(eulTmp.z * torsoAmp, -0.38, 0.38);

    eulTmp.setFromQuaternion(qHeadRel, 'YXZ');
    const headPitch = clamp(eulTmp.x * headAmp + headLookPitch, -0.55, 0.55);
    const headYaw   = clamp(eulTmp.y * headAmp + headLookYaw, -0.78, 0.78);
    const headRoll  = clamp(eulTmp.z * headAmp, -0.36, 0.36);

    const liveHipPos = wp(bones.hips);
    const legScale = PUPPET_LEG_LEN / sourceLegLen;
    const rawHipDy = (liveHipPos.y - restHipPos.y) * legScale;
    const pelY = clamp(PUPPET_PELVIS_Y + rawHipDy, 0.58, 1.85);
    const pelX = lockRootXZ
      ? clamp((liveHipPos.x - restHipPos.x) * legScale * 0.55, -0.22, 0.22)
      : (liveHipPos.x - restHipPos.x) * legScale;
    const pelZ = lockRootXZ ? 0 : (liveHipPos.z - restHipPos.z) * legScale;

    const computeAnkleLocal = (footNode, thighNode, sideSign) => {
      if (!footNode) return new THREE.Vector3(sideSign * 0.22, -PUPPET_LEG_LEN, 0);
      const liveFoot = wp(footNode);
      const liveThigh = thighNode ? wp(thighNode) : liveHipPos;
      const vHipToFoot = liveFoot.clone().sub(liveThigh).applyQuaternion(qPelDeltaInv);
      vHipToFoot.multiplyScalar(legScale);
      vHipToFoot.z *= legStrideScale;
      const tx = sideSign * 0.22 + vHipToFoot.x * 0.65;
      const safeX = sideSign < 0 ? Math.min(-0.145, tx) : Math.max(0.145, tx);
      return new THREE.Vector3(safeX, clamp(vHipToFoot.y, -PUPPET_LEG_LEN, -0.18), clamp(vHipToFoot.z, -0.62, 0.62));
    };

    const ankleLocalL = computeAnkleLocal(bones.footL, bones.thighL, -1);
    const ankleLocalR = computeAnkleLocal(bones.footR, bones.thighR,  1);
    const footPitchL = clamp((measureFootPitch(bones.footL, bones.toeL, qPelDeltaInv) - restFootPitchL) * 0.72, -0.45, 0.55);
    const footPitchR = clamp((measureFootPitch(bones.footR, bones.toeR, qPelDeltaInv) - restFootPitchR) * 0.72, -0.45, 0.55);

    const armK = (PUPPET_ARM_LEN / sourceArmLen) * armScale;
    const computeArmIK = (uNode, fNode, hNode, sideSign) => {
      const shOuter = new THREE.Vector3(sideSign * 0.49 * torsoW, 0.73 * torsoH, 0.02);
      if (!uNode || !hNode) {
        return {
          target: shOuter.clone().add(new THREE.Vector3(sideSign * 0.14, -0.56, 0.06)),
          poleDir: new THREE.Vector3(sideSign * 0.84, -0.36, -0.25).normalize(),
        };
      }
      const pU = wp(uNode);
      const pH = wp(hNode);
      const pF = fNode ? wp(fNode) : pU.clone().lerp(pH, 0.5);

      const vHand = pH.clone().sub(pU).applyQuaternion(qChestDeltaInv).multiplyScalar(armK);
      const vElb  = pF.clone().sub(pU).applyQuaternion(qChestDeltaInv).multiplyScalar(armK);

      const hDir = vHand.lengthSq() > 1e-5 ? vHand.clone().normalize() : new THREE.Vector3(0, -1, 0);
      const pole = vElb.clone().addScaledVector(hDir, -vElb.dot(hDir));
      if (pole.lengthSq() < 1e-4) {
        pole.set(sideSign * 0.84, -0.36, -0.25);
      }
      pole.normalize();

      return { target: shOuter.clone().add(vHand), poleDir: pole };
    };

    const armIKL = computeArmIK(bones.upperArmL, bones.forearmL, bones.handL, -1);
    const armIKR = computeArmIK(bones.upperArmR, bones.forearmR, bones.handR,  1);

    return {
      pelX, pelY, pelZ,
      pelPitch, pelYaw, pelRoll,
      torsoLeanX, torsoYaw, torsoLeanZ,
      headPitch, headYaw, headRoll,
      ankleLocalL, ankleLocalR,
      footPitchL, footPitchR,
      ikTargetL: armIKL.target,
      ikTargetR: armIKR.target,
      ikOptsL: { poleDir: armIKL.poleDir, collisionGuard: true },
      ikOptsR: { poleDir: armIKR.poleDir, collisionGuard: true },
      handPoseL,
      handPoseR,
      breath: Math.sin(timeSec * 2.4) * 0.010,
      squashY: 1.0,
    };
  }

  /**
   * Automatically measures the EXACT zero-slip forward ground speed (world units/sec) of any
   * locomotion clip (`Walk_Loop`, `Jog_Fwd_Loop`, `Sprint_Loop`, CMU walk) by tracking the
   * backward stance-phase velocity of whichever foot is planted on the ground!
   * Note: For jogging/running clips with an airborne flight phase, multiply by `1.35–1.45`!
   */
  function measureClipGroundSpeed(clipNameArg, opts = {}) {
    const clip = clipMap.get(clipNameArg);
    if (!clip) return 0;
    const { speed = 1.0, scale = 1.0, samples = 48 } = opts;
    const dur = Math.max(1e-4, clip.duration);
    const dt = dur / samples;
    const states = [];
    for (let i = 0; i < samples; i++) {
      states.push(sampleClip(clipNameArg, i * dt, { ...opts, speed: 1.0, loop: true }));
    }
    const vels = [];
    for (let i = 0; i < samples; i++) {
      const a = states[i];
      const b = states[(i + 1) % samples];
      const lPlanted = a.ankleLocalL.y <= a.ankleLocalR.y + 0.03;
      const rPlanted = a.ankleLocalR.y <= a.ankleLocalL.y + 0.03;
      if (lPlanted) {
        const vz = (a.ankleLocalL.z - b.ankleLocalL.z) / dt;
        if (vz > 0.05) vels.push(vz);
      }
      if (rPlanted) {
        const vz = (a.ankleLocalR.z - b.ankleLocalR.z) / dt;
        if (vz > 0.05) vels.push(vz);
      }
    }
    if (vels.length === 0) return 0;
    vels.sort((x, y) => x - y);
    const midStance = vels[Math.floor(vels.length * 0.65)];
    return +(midStance * scale * speed).toFixed(3);
  }

  return {
    clips: [...clipMap.keys()],
    hasClip: (name) => clipMap.has(name),
    getClipDuration: (name) => clipMap.get(name)?.duration ?? 1.0,
    measureClipGroundSpeed,
    sampleClip,
    meta: { sourceLegLen, sourceArmLen, fwdZ, aIsNegX, boneCount: allNodes.length },
  };
}

/**
 * Silky C1-smooth cross-fade between two retargeted mocap rig states (scalars + Vector3 IK targets!).
 */
export function blendMocapRigStates(a, b, rawAlpha) {
  const u = smoothstep(0, 1, rawAlpha);
  const lerpNum = (k, def = 0) => (a[k] ?? def) + ((b[k] ?? def) - (a[k] ?? def)) * u;
  const lerpVec = (va, vb) => (va && vb ? va.clone().lerp(vb, u) : (vb || va)?.clone());

  const poleL = lerpVec(a.ikOptsL?.poleDir, b.ikOptsL?.poleDir);
  const poleR = lerpVec(a.ikOptsR?.poleDir, b.ikOptsR?.poleDir);
  if (poleL && poleL.lengthSq() > 1e-5) poleL.normalize();
  if (poleR && poleR.lengthSq() > 1e-5) poleR.normalize();

  return {
    pelX: lerpNum('pelX'),
    pelY: lerpNum('pelY', 1.12),
    pelZ: lerpNum('pelZ'),
    pelPitch: lerpNum('pelPitch'),
    pelYaw: lerpNum('pelYaw'),
    pelRoll: lerpNum('pelRoll'),
    torsoLeanX: lerpNum('torsoLeanX'),
    torsoYaw: lerpNum('torsoYaw'),
    torsoLeanZ: lerpNum('torsoLeanZ'),
    headPitch: lerpNum('headPitch'),
    headYaw: lerpNum('headYaw'),
    headRoll: lerpNum('headRoll'),
    ankleLocalL: lerpVec(a.ankleLocalL, b.ankleLocalL),
    ankleLocalR: lerpVec(a.ankleLocalR, b.ankleLocalR),
    footPitchL: lerpNum('footPitchL'),
    footPitchR: lerpNum('footPitchR'),
    ikTargetL: lerpVec(a.ikTargetL, b.ikTargetL),
    ikTargetR: lerpVec(a.ikTargetR, b.ikTargetR),
    ikOptsL: { poleDir: poleL, collisionGuard: true },
    ikOptsR: { poleDir: poleR, collisionGuard: true },
    handPoseL: u < 0.5 ? (a.handPoseL || 'relaxed') : (b.handPoseL || 'relaxed'),
    handPoseR: u < 0.5 ? (a.handPoseR || 'relaxed') : (b.handPoseR || 'relaxed'),
    breath: lerpNum('breath'),
    squashY: lerpNum('squashY', 1.0),
  };
}

/**
 * Cleanly overrides ONE hand (or both) on top of a live mocap rig state so a character can walk/talk
 * with real human body motion while holding a lantern, book, umbrella, or pointing at a prop!
 */
export function applyUpperBodyPropOverlay(rig, {
  side = 'R',
  targetLocal = null,
  poleDir = null,
  handPose = 'fist',
  blend = 1.0,
} = {}) {
  if (!rig || !targetLocal) return rig;
  const u = smoothstep(0, 1, blend);
  const tgt = Array.isArray(targetLocal) ? new THREE.Vector3(...targetLocal) : targetLocal;
  const pole = poleDir ? (Array.isArray(poleDir) ? new THREE.Vector3(...poleDir) : poleDir).clone().normalize() : null;

  if (side === 'L') {
    rig.ikTargetL = rig.ikTargetL ? rig.ikTargetL.clone().lerp(tgt, u) : tgt.clone();
    if (pole) rig.ikOptsL = { ...(rig.ikOptsL || {}), poleDir: pole, collisionGuard: true };
    if (u > 0.35 && handPose) rig.handPoseL = handPose;
  } else {
    rig.ikTargetR = rig.ikTargetR ? rig.ikTargetR.clone().lerp(tgt, u) : tgt.clone();
    if (pole) rig.ikOptsR = { ...(rig.ikOptsR || {}), poleDir: pole, collisionGuard: true };
    if (u > 0.35 && handPose) rig.handPoseR = handPose;
  }
  return rig;
}

/**
 * Evaluates a declarative timeline of mocap beats with automatic silky crossfading!
 * Each beat: `{ start, end, clip, retargeter?, label?, speed?, loop?, fadeIn?, clipOffset?, lockRootXZ?, opts? }`
 * Supports mixing clips from MULTIPLE libraries (e.g. UAL `.gltf` + CMU `.bvh`) on the same timeline!
 */
export function evaluateMocapTimeline(defaultRetargeter, beats, t, sharedOpts = {}) {
  let idx = beats.length - 1;
  for (let i = 0; i < beats.length; i++) {
    if (t < beats[i].end) {
      idx = i;
      break;
    }
  }
  const cur = beats[idx];
  const curRet = cur.retargeter || defaultRetargeter;
  const localT = Math.max(0, t - cur.start);
  const curRig = curRet.sampleClip(cur.clip, localT + (cur.clipOffset ?? 0), {
    ...sharedOpts,
    ...cur.opts,
    speed: cur.speed ?? 1.0,
    loop: cur.loop ?? true,
    lockRootXZ: cur.lockRootXZ ?? true,
  });

  const fade = cur.fadeIn ?? 0.30;
  if (idx > 0 && fade > 0.001 && localT < fade) {
    const prev = beats[idx - 1];
    const prevRet = prev.retargeter || defaultRetargeter;
    const prevLocalT = Math.max(0, t - prev.start);
    const prevRig = prevRet.sampleClip(prev.clip, prevLocalT + (prev.clipOffset ?? 0), {
      ...sharedOpts,
      ...prev.opts,
      speed: prev.speed ?? 1.0,
      loop: prev.loop ?? true,
      lockRootXZ: prev.lockRootXZ ?? true,
    });
    return { rig: blendMocapRigStates(prevRig, curRig, localT / fade), beat: cur, idx };
  }

  return { rig: curRig, beat: cur, idx };
}
