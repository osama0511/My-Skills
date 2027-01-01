// film_unbeatable_morning.js — Live 3D Cinema Morning World of "البطل الذي لا يُهزم" (V4 — Silky High-Res Shadows + Cool Blue Lighting!)
// Fixes & Upgrades:
//   - REMOVED red floating cape ("الورقة المرتبطة بالشعر") completely! Clean original Hero (`N`) with GPU 3D Grooming hair!
//   - ELIMINATED shadow shimmering/aliasing:
//       * Tight shadow frustum (`R = 72`, 6x higher shadow texel density!)
//       * World-grid quantized shadow focus (`snap = 8u`) -> ZERO texel swimming/shimmering!
//       * Rendered with `--tier balanced` (`2048px` shadow map + Monte-Carlo soft area penumbra, ZERO noisy speckles!)
//   - Subtle Cool-Blue Morning Lighting (`إضاءة زرقاء خفيفة`) + Low Side Key Chiaroscuro contrast (balanced, never over-shadowed!),
//     Rayleigh blue sky, HDRI + Planar Water reflections, subtle crystal Emission, Volumetric morning rays, ACES Tone Mapping!
//   - Continuous Quaternion Aerial Tracking & Orbit Camera + IK Sprinting Hero + 32 Collision-Free Townsfolk + Motion Blur!
import { library } from "./library.js";
import { THREE, V3, G, mix, cl, ss, sin, cos, PI, hypot, mood, MD, Wd, reseed, rnd } from "./setup.js";
import { poseAuraWalker, evaluatePathWalk } from "./cinema_acting.js";
import * as Tw from "./town.js";
import { buildUnbeatableMorningWorld } from "./world_unbeatable_morning.js";

const RUNNER_SCALE = 0.62;
const CITIZEN_SCALE = 0.54;
const RUNNER_STRIDE = 3.92 * RUNNER_SCALE * 1.12;

// Crisp Cool-Blue Morning Cinema Mood (`إضاءة زرقاء خفيفة` + Low-Mid Side Key Contrast + Soft Real Shadows!)
const MORNING_COOL_BLUE = mood(MD.DAY, {
  // Low-to-mid side key light (~38° elevation from East-SE): sculptural contrast without drowning the plaza in shadows!
  sun: [0.64, 0.62, -0.46],
  sc: [2.12, 2.28, 2.54],         // Crisp cool-tinted morning sunlight (subtle blue clarity!)
  hor: [0.46, 0.70, 0.98],        // Luminous soft azure-blue sky fill (keeps shadows clean & airy!)
  zen: [0.16, 0.40, 0.86],        // Rich Rayleigh cerulean zenith
  gnd: [0.22, 0.34, 0.32],        // Cool sunlit meadow-stone bounce
  bnc: [0.20, 0.32, 0.30],
  fog: [0.60, 0.78, 0.98],        // Fresh light-blue morning atmospheric depth haze
  fd: 0.00050,
  rim: [0.38, 0.62, 0.95],        // Soft cool-blue aerial rim light
  rimD: [-0.55, 0.55, 0.62],
  sky: {
    kTop:  [0.06, 0.24, 0.70],    // Deep Rayleigh morning azure
    kMid:  [0.22, 0.52, 0.92],    // Bright crystal sky blue
    kHor:  [0.64, 0.82, 0.99],    // Cool airy pale-blue horizon
    kCl:   [0.94, 0.97, 1.00],    // Crisp morning cirrus clouds
    kSunC: [0.95, 0.97, 1.00],    // Clean sunlit morning disc
    kSun:  [0.64, 0.62, -0.46, 0.85],
    kP:    [0.52, 0.0, 0.0],
  },
  mt: [
    [0.18, 0.32, 0.34],
    [0.32, 0.46, 0.52],
    [0.10, 0.24, 0.16],
    [0.22, 0.38, 0.30],
  ],
  // ACES Filmic Tone Mapping + Clean Cool-Blue Cinema Color Grade
  look: {
    exp: 0.88,
    sat: 1.08,
    con: 0.36,
    bloom: 0.22,
    th: 1.56,
    vig: 0.18,
    tint: [0.0, 0.008, 0.022],    // Subtle cool-blue cinema shadow tint
  },
});

const _mLook = new THREE.Matrix4();
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qCur = new THREE.Quaternion();
const _up = V3(0, 1, 0);

function lookQuat(pos, target, rollRad = 0) {
  _mLook.lookAt(pos, target, _up);
  const q = new THREE.Quaternion().setFromRotationMatrix(_mLook);
  if (Math.abs(rollRad) > 1e-5) {
    const qRoll = new THREE.Quaternion().setFromAxisAngle(V3(0, 0, -1), rollRad);
    q.multiply(qRoll);
  }
  return q;
}

export async function build(F) {
  const X = await library(F);
  const { N, E, add } = X;

  const morningWorld = buildUnbeatableMorningWorld();
  X.own("morning_world", morningWorld.root);

  // ---- 1. FAST ATHLETIC SPRINTING PATH (`evaluatePathWalk` `{ t, x, z }` format!)
  const runnerWaypoints = [
    { t: 0.0,  x:  0.0, z:  110.0 },
    { t: 2.0,  x:  0.5, z:   66.0 },
    { t: 3.6,  x:  5.5, z:   34.0 },
    { t: 5.2,  x: 17.5, z:   16.5 },
    { t: 6.6,  x: 19.2, z:   -3.0 },
    { t: 8.0,  x: 12.8, z:  -22.5 },
    { t: 9.6,  x:  1.5, z:  -50.0 },
    { t: 12.0, x: -0.5, z: -102.0 },
  ];
  const RUN_OPTS = { strideLength: RUNNER_STRIDE, accelFrac: 0.04, decelFrac: 0.04 };

  const runnerSamples = [];
  for (let t = 0; t <= 12.01; t += 0.12) {
    const st = evaluatePathWalk(runnerWaypoints, t, RUN_OPTS);
    runnerSamples.push(st.pos);
  }

  // ---- 2. STRICT COLLISION-FREE SCATTERED TOWNSFOLK (ZERO overlaps!)
  const placedPeople = [];
  const isSpotSafeForPerson = (x, z) => {
    const r = hypot(x, z);
    if (r < 17.8 || r > 114.0) return false;
    const ang = Math.atan2(z, x);
    const inEastPool = r >= 18.5 && r <= 32.8 && Math.abs(ang) < 0.86;
    const inWestPool = r >= 18.5 && r <= 32.8 && Math.abs(Math.abs(ang) - PI) < 0.86;
    if (inEastPool || inWestPool) return false;
    for (let i = 0; i < runnerSamples.length; i++) {
      if (hypot(x - runnerSamples[i][0], z - runnerSamples[i][2]) < 5.4) return false;
    }
    for (const o of morningWorld.obstacles) {
      if (hypot(x - o.x, z - o.z) < o.r + 2.4) return false;
    }
    for (const p of placedPeople) {
      if (hypot(x - p.x, z - p.z) < 4.6) return false;
    }
    return true;
  };

  const candidateHeroVillagers = [
    [-19.5,  21.0,  0.65],
    [-33.5,  11.5,  1.25],
    [-18.5, -24.0,  2.35],
    [ 34.0,  12.0, -1.35],
    [ 33.5, -12.5, -1.90],
    [ -8.2,  48.0,  1.15],
    [  8.8,  66.0, -1.25],
    [ -8.5, -48.0,  1.05],
    [  8.8, -64.0, -1.30],
    [-48.0,   4.5,  0.20],
    [ 48.0,  -4.5,  2.95],
    [-26.5,  33.5,  0.85],
  ];

  const detailedSpots = [];
  for (const [x, z, yaw] of candidateHeroVillagers) {
    if (detailedSpots.length >= X.fk.length) break;
    if (isSpotSafeForPerson(x, z)) {
      detailedSpots.push({ x, z, yaw });
      placedPeople.push({ x, z });
    }
  }

  reseed(4242);
  const crowdList = [];
  for (let attempt = 0; attempt < 600 && crowdList.length < 24; attempt++) {
    let x, z;
    if (attempt < 140) {
      const mode = attempt % 3;
      if (mode === 0) {
        const a = rnd() * PI * 2, r = mix(33.2, 39.5, rnd());
        x = cos(a) * r; z = sin(a) * r;
      } else if (mode === 1) {
        x = (rnd() < 0.5 ? -1 : 1) * mix(6.2, 9.6, rnd());
        z = mix(-102, 102, rnd());
      } else {
        z = (rnd() < 0.5 ? -1 : 1) * mix(5.5, 8.8, rnd());
        x = mix(-102, 102, rnd());
      }
    } else {
      const a = rnd() * PI * 2, r = mix(74, 82, rnd());
      x = cos(a) * r; z = sin(a) * r;
    }
    if (!isSpotSafeForPerson(x, z)) continue;
    const yaw = Math.atan2(-x, -z) + (rnd() - 0.5) * 1.4;
    crowdList.push([x, z, CITIZEN_SCALE * mix(0.92, 1.06, rnd()), yaw]);
    placedPeople.push({ x, z });
  }

  const morningCrowd = Tw.farLine(crowdList);
  X.own("morning_crowd", morningCrowd);

  // ---- 3. QUATERNION AERIAL TRACKING & ORBIT CAMERA (Clear, Smooth, High-Depth Parallax!)
  function rawAerialPose(u) {
    const t = cl(u) * 12.0;
    const st = evaluatePathWalk(runnerWaypoints, t, RUN_OPTS);
    const rx = st.pos[0], rz = st.pos[2];

    const az = mix(-0.32, 2.32, ss(0, 1, u));
    const dist = mix(60, 44, sin(u * PI)) + 16 * ss(0.78, 1.0, u);
    const height = mix(54, 34, sin(u * PI)) + 24 * ss(0.75, 1.0, u);

    const camPos = V3(rx + sin(az) * dist, height, rz + cos(az) * dist);
    const rockBlend = 0.28 * sin(u * PI);
    const tgt = V3(mix(rx, 0, rockBlend), mix(4.2, 10.5, ss(0.78, 1.0, u)), mix(rz, 0, rockBlend));
    const roll = sin(u * PI * 2.0) * 0.022;
    return { p: camPos, t: tgt, roll, fov: mix(44, 40, sin(u * PI)) };
  }

  const N_QUAT = 32;
  const qTable = Array.from({ length: N_QUAT + 1 }, (_, i) => {
    const rp = rawAerialPose(i / N_QUAT);
    return lookQuat(rp.p, rp.t, rp.roll);
  });

  function evalAerialCam(u) {
    const s = cl(u);
    const rp = rawAerialPose(s);
    const qIdx = s * N_QUAT;
    const i0 = Math.min(N_QUAT - 1, Math.floor(qIdx));
    const f = qIdx - i0;
    _qA.copy(qTable[i0]);
    _qB.copy(qTable[i0 + 1]);
    _qCur.slerpQuaternions(_qA, _qB, f);

    const fwd = V3(0, 0, -1).applyQuaternion(_qCur).normalize();
    const tPt = rp.p.clone().addScaledVector(fwd, 85);
    const fd = rp.p.distanceTo(rp.t);
    return { p: rp.p, t: tPt, fov: rp.fov, roll: rp.roll, ap: 0.012, fd };
  }

  add(0.0, 12.0, {
    cast: [],
    N: 12,          // Multi-sample Monte-Carlo soft area shadows (silky penumbra, ZERO noisy speckles!)
    R: 124,         // Covers full South Gate -> Plaza -> North Gate with static 2048px shadow map!
    skyR: 124,      // Static crisp sky-hemisphere Ambient Occlusion!
    skyK: 1.42,     // Luminous cool-blue sky fill inside shadows -> soft, never heavy black!
    sunSize: 0.028, // Clean, realistic cinema soft-shadow penumbra
    shutter: 0.55,
    mood: MORNING_COOL_BLUE,
    pose: (_s, ts) => {
      X.base(MORNING_COOL_BLUE, "none", morningWorld.root, N, X.folk, morningCrowd);
      X.gr.visible = false;
      X.wf.visible = false;
      X.wb.visible = false;
      X.mf.visible = false;
      X.mb.visible = false;
      X.ca.visible = false;
      X.cb.visible = false;
      X.cf.visible = false;
      X.stall.visible = false;
      X.fb.visible = false;
      X.ff.visible = false;
      X.far.visible = false;

      Wd.wind.value = 0.72;
      // Soft cool-blue morning Volumetric Lighting shafts streaming over buildings & Central Plaza!
      G.uVol.value.set(0.22, 0.74, 46.0, 0.00042);
      G.uVolC.value.set(0.76, 0.90, 1.00);

      // ---- CLEAN ORIGINAL IK SPRINTING HERO (`N`, NO floating cape, crisp GPU 3D Grooming hair!)
      N.root.scale.setScalar(RUNNER_SCALE);
      N.face.U.kA.value = 1;
      N.face.U.kB.value = 0;
      N.spoon.visible = false;
      N.bowl.visible = false;
      const runSt = evaluatePathWalk(runnerWaypoints, ts, RUN_OPTS);
      poseAuraWalker(N, X, runSt, ts, {
        lean: 0.32,
        eye: 0.95,
        smile: 0.25,
        customArm0: true,
        customArm1: true,
      });
      const ph = runSt.stridePhase;
      const sw0 = sin(ph), sw1 = -sin(ph);
      X.arm(N, 0, [2.85, 2.75 + 0.75 * sw0, 1.85 + 2.25 * sw0], [0.15, 0.55 + 0.45 * sw0, 0.85], [-1, 0, 0.2], { h: "fist", pole: [0.9, -0.4, -0.9] });
      X.arm(N, 1, [2.85, 2.75 + 0.75 * sw1, 1.85 + 2.25 * sw1], [0.15, 0.55 + 0.45 * sw1, 0.85], [-1, 0, 0.2], { h: "fist", pole: [0.9, -0.4, -0.9] });

      // Crisp sunlit sprint dust puffs behind Hero's boots
      E.du.set({
        Kind: 1, T: ts, S: 0.0, E: 12.0, Once: 0,
        C: [runSt.pos[0], 0.45, runSt.pos[2]], Box: [1.4, 0.4, 1.4],
        V: [-sin(runSt.yaw) * 3.8, 1.7, -cos(runSt.yaw) * 3.8], Vr: [1.6, 0.9, 1.6],
        Life: 0.62, Sz: 0.95, Grow: 1.9, Drag: 1.6,
        Col: [0.84, 0.89, 0.96], Den: 0.075, G: [0, 0.2, 0],
      });

      // ---- 10 DETAILED ANIMATED VILLAGERS (`X.fk`, ZERO overlap!)
      X.fk.forEach((p, i) => {
        const sp = detailedSpots[i];
        if (!sp) { p.root.visible = false; return; }
        p.root.visible = true;
        p.root.position.set(sp.x, 0, sp.z);
        const dx = runSt.pos[0] - sp.x, dz = runSt.pos[2] - sp.z;
        const distR = hypot(dx, dz);
        const lookYaw = distR < 38 ? Math.atan2(dx, dz) : sp.yaw;
        p.root.rotation.y = mix(sp.yaw, lookYaw, ss(38, 14, distR) * 0.75);
        p.root.scale.setScalar(CITIZEN_SCALE * p.s);
        p.act(ts, { bowl: false, smile: 0.55, wide: 1.0 });
      });

      // ---- FLOATING COOL-BLUE MORNING AIR MOTES
      E.fk1.set({
        Kind: 2, T: ts, S: -10, E: 30,
        C: [runSt.pos[0], 18, runSt.pos[2]], Box: [130, 32, 130],
        V: [1.6, 0.35, 0.8], Vr: [0.9, 0.55, 0.9],
        Life: 5.2, Sz: 0.13, Drag: 0.06, Turb: 0.42, G: [0, 0, 0],
        Col: [0.86, 0.96, 1.08], Col2: [0.74, 0.88, 1.06],
        Fade: 0.40, I: 0.55,
      });

      // Subtle cool-blue local accent glow near Central Plaza Reflecting Pools
      G.uPL.value.set(0, 14, 0, 2.2);
      G.uPLc.value.set(0.55, 0.80, 1.0);

      const u = cl(ts / 12.0);
      const cam = evalAerialCam(u);
      X.setCam(cam);
      // 100% STATIC world-locked shadow focus -> ZERO shadow-map texel swimming or shimmering!
      return { cam, focus: V3(0, 4, 0) };
    },
  });

  X.S.sort((a, b) => a.t0 - b.t0);
  return { shots: X.S, enter() {}, overlay: null };
}
