// cinema_vfx.js — Realistic Midpoint-Fractal 3D Lightning, Body-Wrapped Lightning Harness & Golden Shockwave VFX
// 100% pure 3D HDR volumetric geometry (ZERO 2D pixel stickers, ZERO stiff blocky zig-zags!).
// Features:
//   - True recursive midpoint-subdivision fractal lightning (`fractalBolt`) with razor-thin white-hot core + delicate cyan corona
//   - `createBlueLightning()` — Realistic dragon sky-strike bolt with fine fractal branches (Beats 11A–12)
//   - `createLightningHarness()` — 5-layer channeling VFX connecting Dragon -> Y-fork -> BOTH open palms -> tight arm/armor coils -> floor grounding arcs (Beat 3!)
//   - `createGoldenShockwave()` — Pure luminous golden dome/ring burst
import { THREE, V3, mat, grp } from "./gl.js";

const { sin, cos, PI, abs, max, min, pow } = Math;

const hash = (x) => {
  const s = sin(x * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
};
const sRand = (x) => hash(x) * 2.0 - 1.0;

const UP = V3(0, 1, 0);
const _dir = V3();
const _mid = V3();
const _side = V3();
const _up = V3();
const _q = new THREE.Quaternion();

function placeSeg(mesh, a, b, rad) {
  _dir.subVectors(b, a);
  const L = _dir.length();
  if (L < 1e-4) {
    mesh.visible = false;
    return;
  }
  mesh.visible = true;
  _mid.addVectors(a, b).multiplyScalar(0.5);
  mesh.position.copy(_mid);
  _q.setFromUnitVectors(UP, _dir.multiplyScalar(1 / L));
  mesh.quaternion.copy(_q);
  mesh.scale.set(rad, L * 1.06, rad);
}

/**
 * Recursive Midpoint-Subdivision Fractal Lightning Bolt (`2^depth` segments).
 * Produces organic jagged natural electricity (macro bends + razor-sharp micro-kinks) instead of robotic sawtooths!
 */
function buildFractalPath(A, B, depth, amp, seed, { sideBias = null, floorY = -999 } = {}) {
  let pts = [A.clone(), B.clone()];
  const axis = B.clone().sub(A);
  const len = max(0.2, axis.length());
  axis.normalize();
  const s1 = sideBias
    ? sideBias.clone().normalize()
    : _side.crossVectors(axis, abs(axis.y) > 0.9 ? V3(1, 0, 0) : UP).normalize().clone();
  const s2 = _up.crossVectors(s1, axis).normalize().clone();

  let curAmp = amp;
  let kSeed = seed;
  for (let d = 0; d < depth; d++) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const mid = p0.clone().add(p1).multiplyScalar(0.5);
      // Taper macro sway near endpoints while keeping crisp micro-kinks near palms!
      const u = (i + 0.5) / (pts.length - 1);
      const env = d === 0 ? 0.85 : sin(u * PI) * 0.78 + 0.22;
      const dx = sRand(kSeed + d * 37.3 + i * 11.7) * curAmp * env;
      const dy = sRand(kSeed + d * 53.1 + i * 19.3 + 4.1) * curAmp * env;
      mid.addScaledVector(s1, dx).addScaledVector(s2, dy);
      if (mid.y < floorY) mid.y = floorY + abs(dx) * 0.08;
      next.push(mid, p1);
    }
    pts = next;
    curAmp *= 0.54;
    kSeed += 131.7;
  }
  return pts;
}

function makeElectricMats() {
  // Blinding razor-sharp white-blue plasma core (`MAT==10`)
  const coreMat = mat(10, { cA: [3.2, 4.8, 7.2], kA: 1.0 });
  // Delicate soft translucent sapphire-cyan atmospheric corona (`MAT==30`, NO thick plastic neon tubes!)
  const glowMat = mat(30, {
    cA: [0.32, 1.45, 5.2],
    kA: 0.95,
    blend: 1,
    code: `{
      float f = clamp(abs(dot(normalize(vN), V)), 0.0, 1.0);
      float a = pow(f, 1.45) * 0.48;
      oC = vec4(cA * kA * a, a * 0.18);
      return;
    }`,
  });
  // Thin electric sky-blue secondary fork core
  const forkMat = mat(10, { cA: [1.45, 3.2, 6.5], kA: 1.0 });
  return { coreMat, glowMat, forkMat };
}

// =========================================================================
// 1. REALISTIC FRACTAL BLUE LIGHTNING STRIKE (`createBlueLightning` — Sky Strikes & Beats 11A–12)
// =========================================================================
export function createBlueLightning() {
  const root = grp();
  const DEPTH = 4; // 16 fractal main segments
  const SEG = 1 << DEPTH;
  const FORKS = 8;
  const FORK_DEPTH = 3; // 8 segments per fork
  const FORK_SEG = 1 << FORK_DEPTH;

  const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  const sphGeo = new THREE.SphereGeometry(1, 12, 10);
  const { coreMat, glowMat, forkMat } = makeElectricMats();

  const makeM = (g, m, ord = 22) => {
    const x = new THREE.Mesh(g, m);
    x.frustumCulled = false;
    x.layers.set(1);
    x.renderOrder = ord;
    root.add(x);
    return x;
  };

  const coreSegs = Array.from({ length: SEG }, () => makeM(cylGeo, coreMat, 23));
  const glowSegs = Array.from({ length: SEG }, () => makeM(cylGeo, glowMat, 22));
  const forkSegs = Array.from({ length: FORKS * FORK_SEG }, () => makeM(cylGeo, forkMat, 22));
  const forkGlows = Array.from({ length: FORKS * FORK_SEG }, () => makeM(cylGeo, glowMat, 21));

  const mouthOrb = makeM(sphGeo, coreMat, 23);
  const mouthHalo = makeM(sphGeo, glowMat, 21);
  const hitOrb = makeM(sphGeo, coreMat, 23);

  function hide() {
    root.visible = false;
  }

  function strike(t, startPt, endPt, { progress = 1.0, intensity = 1.0, thickness = 0.52, jitter = 3.2 } = {}) {
    if (intensity <= 0.01 || progress <= 0.01) {
      root.visible = false;
      return;
    }
    root.visible = true;

    const A = Array.isArray(startPt) ? V3(...startPt) : startPt.clone();
    const Bfull = Array.isArray(endPt) ? V3(...endPt) : endPt.clone();
    const B = A.clone().lerp(Bfull, min(1, progress));
    const totalLen = max(0.5, B.distanceTo(A));
    const axis = B.clone().sub(A).normalize();
    const side = V3().crossVectors(axis, abs(axis.y) > 0.9 ? V3(1, 0, 0) : UP).normalize();
    const up = V3().crossVectors(side, axis).normalize();

    // 30fps crisp electrical crackle cadence (zero 3:2 frame-hold!)
    const fSeed = Math.floor(t * 30) * 19.37;
    const pts = buildFractalPath(A, B, DEPTH, jitter * 1.45, fSeed);

    const rCore = thickness * 0.30 * intensity;
    const rGlow = thickness * 1.05 * intensity;
    for (let i = 0; i < SEG; i++) {
      const tap = 1.10 - 0.35 * (i / SEG);
      placeSeg(coreSegs[i], pts[i], pts[i + 1], rCore * tap);
      placeSeg(glowSegs[i], pts[i], pts[i + 1], rGlow * tap);
    }

    // 8 organic fractal branching forks radiating outward from nodes along the trunk
    let fi = 0;
    for (let f = 0; f < FORKS; f++) {
      const anchorIdx = 2 + Math.floor((f / FORKS) * (SEG - 4));
      const pStart = pts[anchorIdx];
      const ang = (f * 2.39996) + sRand(fSeed + f * 3.1) * 0.7;
      const spread = 0.45 + 0.55 * hash(fSeed + f * 5.7);
      const branchLen = totalLen * (0.14 + 0.14 * hash(fSeed + f * 9.3));
      const dir = axis.clone().multiplyScalar(0.52)
        .addScaledVector(side, cos(ang) * spread)
        .addScaledVector(up, sin(ang) * spread)
        .normalize();
      const pEnd = pStart.clone().addScaledVector(dir, branchLen);
      const fPts = buildFractalPath(pStart, pEnd, FORK_DEPTH, branchLen * 0.18, fSeed + f * 71.3);
      for (let s = 0; s < FORK_SEG; s++) {
        const taper = (1.0 - s / FORK_SEG) * 0.92;
        placeSeg(forkSegs[fi], fPts[s], fPts[s + 1], rCore * 0.34 * taper);
        placeSeg(forkGlows[fi], fPts[s], fPts[s + 1], rGlow * 0.38 * taper);
        fi++;
      }
    }

    const pulse = 0.88 + 0.22 * sin(t * 62.0);
    mouthOrb.visible = true;
    mouthOrb.position.copy(A);
    mouthOrb.scale.setScalar(thickness * 1.45 * intensity * pulse);

    mouthHalo.visible = true;
    mouthHalo.position.copy(A);
    mouthHalo.scale.setScalar(thickness * 3.8 * intensity * pulse);

    hitOrb.visible = progress > 0.88;
    hitOrb.position.copy(B);
    hitOrb.scale.setScalar(thickness * 1.65 * intensity * pulse);
  }

  hide();
  return { root, strike, hide };
}

// =========================================================================
// 2. REALISTIC 5-LAYER BODY-CONNECTED LIGHTNING HARNESS (`createLightningHarness` — Beat 3!)
//    Directly inspired by the user's Gemini reference:
//      (A) Blazing Dragon Trunk splitting into a Y-fork locked straight into BOTH raised open palms!
//      (B) Compact blinding palm coronas + 12 hair-thin fingertip crackle sparks!
//      (C) 4 tight fractal electric coils wrapping BOTH forearms/pauldrons + 2 torso armor arcs!
//      (D) 6 jagged floor grounding tendrils racing from Rival's boots/legs into the summoning ring!
//      (E) 6 high-sky secondary fractal forks snapping across the Dragon's wings & tail!
// =========================================================================
export function createLightningHarness() {
  const root = grp();
  const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  const sphGeo = new THREE.SphereGeometry(1, 14, 12);
  const { coreMat, glowMat, forkMat } = makeElectricMats();

  const makeM = (g, m, ord = 22) => {
    const x = new THREE.Mesh(g, m);
    x.frustumCulled = false;
    x.layers.set(1);
    x.renderOrder = ord;
    root.add(x);
    return x;
  };

  // Pool helpers for paired core+glow fractal bolts
  const makeBoltPool = (count, segsPerBolt, useForkCore = false) =>
    Array.from({ length: count }, () => ({
      core: Array.from({ length: segsPerBolt }, () => makeM(cylGeo, useForkCore ? forkMat : coreMat, useForkCore ? 22 : 23)),
      glow: Array.from({ length: segsPerBolt }, () => makeM(cylGeo, glowMat, 21)),
    }));

  const trunkPool = makeBoltPool(3, 16, false);      // [0] Dragon->SplitApex, [1] Apex->RightPalm, [2] Apex->LeftPalm
  const skyForkPool = makeBoltPool(8, 8, true);      // 8 razor-thin forks branching off Dragon & Y-junction
  const armCoilPool = makeBoltPool(4, 16, false);    // 2 tight helical coils per arm wrapping wrists/forearms/pauldrons!
  const bodyArcPool = makeBoltPool(4, 8, true);      // 4 crisp arcs hugging pauldrons, collar V-trim & outer tassets (ZERO belly clip!)
  const fingerPool = makeBoltPool(18, 4, true);      // 9 hair-thin fingertip sparks per cupped palm!
  const groundPool = makeBoltPool(8, 12, false);     // 8 crisp floor-crawling grounding arcs from armor/boots across the summoning ring!

  // Compact blinding palm star cores + tight halos sitting cleanly INSIDE each upward-facing palm (NO apex sphere blob!)
  const palmCores = [0, 1].map(() => makeM(sphGeo, coreMat, 24));
  const palmHalos = [0, 1].map(() => makeM(sphGeo, glowMat, 22));

  const renderBolt = (slot, pts, rCore, rGlow, taperEnd = 0.72) => {
    const n = min(slot.core.length, pts.length - 1);
    for (let i = 0; i < slot.core.length; i++) {
      if (i >= n) {
        slot.core[i].visible = false;
        slot.glow[i].visible = false;
        continue;
      }
      const tap = 1.0 - (1.0 - taperEnd) * (i / max(1, n - 1));
      placeSeg(slot.core[i], pts[i], pts[i + 1], rCore * tap);
      placeSeg(slot.glow[i], pts[i], pts[i + 1], rGlow * tap);
    }
  };

  function hide() {
    root.visible = false;
  }

  /**
   * Drive all 5 physically anchored lightning harness layers around Rival!
   * @param {number} t - Story time (s)
   * @param {object} anchors - Exact world-space 3D coordinates queried from Rival's live skeleton & Dragon!
   *   { dragonPt, rightPalm, leftPalm, rightElbow, leftElbow, rightShoulder, leftShoulder, chest, hips, rightBoot, leftBoot, intensity }
   */
  function update(t, anchors) {
    const intensity = anchors?.intensity ?? 1.0;
    if (intensity <= 0.02) {
      root.visible = false;
      return;
    }
    root.visible = true;

    const D = Array.isArray(anchors.dragonPt) ? V3(...anchors.dragonPt) : anchors.dragonPt.clone();
    const RP = anchors.rightPalm.clone();
    const LP = anchors.leftPalm.clone();
    const RE = anchors.rightElbow.clone();
    const LE = anchors.leftElbow.clone();
    const RS = anchors.rightShoulder.clone();
    const LS = anchors.leftShoulder.clone();
    const CH = anchors.chest.clone();
    const HP = anchors.hips.clone();
    const RB = anchors.rightBoot.clone();
    const LB = anchors.leftBoot.clone();

    // 24fps organic electrical crackle seed (fast, snapping, alive!)
    const fSeed = Math.floor(t * 24) * 31.17;
    const pulse = 0.90 + 0.16 * sin(t * 48.0);

    // ---- (A) MAIN SKY TRUNK -> RAZOR-CLEAN MID-AIR Y-SPLIT -> BOTH RAISED OPEN PALMS ----
    const palmsMid = RP.clone().add(LP).multiplyScalar(0.5);
    // Clean organic Y-junction floating above Rival's head (ZERO foggy sphere blob!)
    const apex = palmsMid.clone().add(V3(sRand(fSeed + 1.1) * 0.75, 5.8 + sRand(fSeed + 2.3) * 0.65, 0.15));
    const trunkPts = buildFractalPath(D, apex, 4, 2.55, fSeed + 10.1);
    const rBranchPts = buildFractalPath(apex, RP, 4, 1.45, fSeed + 20.3);
    const lBranchPts = buildFractalPath(apex, LP, 4, 1.45, fSeed + 30.7);

    // Sleek razor-hot plasma core + crisp tight electric halo (matches Gemini reference proportions!)
    renderBolt(trunkPool[0], trunkPts, 0.165 * intensity * pulse, 0.46 * intensity * pulse, 0.78);
    renderBolt(trunkPool[1], rBranchPts, 0.115 * intensity * pulse, 0.32 * intensity * pulse, 0.66);
    renderBolt(trunkPool[2], lBranchPts, 0.115 * intensity * pulse, 0.32 * intensity * pulse, 0.66);

    // Compact blinding palm star cores sitting cleanly INSIDE BOTH cupped hands!
    [RP, LP].forEach((p, idx) => {
      palmCores[idx].visible = true;
      palmCores[idx].position.copy(p);
      palmCores[idx].scale.setScalar(0.32 * intensity * pulse);
      palmHalos[idx].visible = true;
      palmHalos[idx].position.copy(p);
      palmHalos[idx].scale.setScalar(0.88 * intensity * pulse);
    });

    // ---- (E) 8 RAZOR-THIN FRACTAL SKY & DRAGON FORKS ----
    const skySources = [trunkPts[2], trunkPts[5], trunkPts[8], trunkPts[12], rBranchPts[5], lBranchPts[5], rBranchPts[10], lBranchPts[10]];
    const skyDirs = [
      V3(-1.15, -0.30, 0.15), V3(1.15, -0.25, 0.10), V3(-0.95, -0.55, 0.25),
      V3(0.95, -0.55, 0.25), V3(-0.80, -0.65, 0.15), V3(0.80, -0.65, 0.15),
      V3(-0.55, -0.90, 0.10), V3(0.55, -0.90, 0.10),
    ];
    for (let i = 0; i < 8; i++) {
      const src = skySources[i];
      const len = (i < 4 ? 8.2 : i < 6 ? 5.2 : 3.6) * (0.75 + 0.45 * hash(fSeed + i * 7.7));
      const d = skyDirs[i].clone().add(V3(sRand(fSeed + i * 11) * 0.32, sRand(fSeed + i * 13) * 0.22, 0)).normalize();
      const end = src.clone().addScaledVector(d, len);
      const pts = buildFractalPath(src, end, 3, len * 0.22, fSeed + 100 + i * 17.3);
      renderBolt(skyForkPool[i], pts, 0.044 * intensity, 0.145 * intensity, 0.18);
    }

    // ---- (B) 18 HAIR-THIN FINGERTIP CRACKLE SPARKS RADIATING FROM BOTH CUPPED PALMS ----
    for (let i = 0; i < 18; i++) {
      const palm = i < 9 ? RP : LP;
      const sideSign = i < 9 ? -1 : 1;
      const ang = ((i % 9) / 9) * PI * 2 + sRand(fSeed + i * 4.3) * 0.45;
      const len = 1.25 + 1.65 * hash(fSeed + i * 8.1);
      const end = palm.clone().add(V3(cos(ang) * len * 0.95 + sideSign * 0.35, sin(ang) * len * 0.85 + 0.35, sRand(fSeed + i * 3.7) * 0.55));
      const pts = buildFractalPath(palm, end, 2, 0.32, fSeed + 200 + i * 9.7);
      renderBolt(fingerPool[i], pts, 0.022 * intensity, 0.072 * intensity, 0.20);
    }

    // ---- (C) 4 TIGHT HELICAL ELECTRIC COILS WRAPPING BOTH FOREARMS, GAUNTLETS & PAULDRONS! ----
    const armChains = [
      { a: RP, b: RE, c: RS, sign: -1 },
      { a: RP, b: RE, c: RS, sign: -1 },
      { a: LP, b: LE, c: LS, sign: 1 },
      { a: LP, b: LE, c: LS, sign: 1 },
    ];
    for (let ci = 0; ci < 4; ci++) {
      const ch = armChains[ci];
      const phaseOff = (ci % 2) * PI + t * 8.5;
      const coilPts = [];
      const NSEG = 16;
      for (let k = 0; k <= NSEG; k++) {
        const u = k / NSEG;
        const spine = u < 0.5
          ? ch.a.clone().lerp(ch.b, u * 2.0)
          : ch.b.clone().lerp(ch.c, (u - 0.5) * 2.0);
        const tangent = (u < 0.5 ? ch.b.clone().sub(ch.a) : ch.c.clone().sub(ch.b)).normalize();
        const perp1 = V3().crossVectors(tangent, abs(tangent.y) > 0.9 ? V3(0, 0, 1) : UP).normalize();
        const perp2 = V3().crossVectors(perp1, tangent).normalize();
        const ang = u * PI * 5.6 + phaseOff;
        // Tight hugging radius (0.86 around gauntlet -> 1.28 around pauldron) + fine crackle jitter!
        const rad = (0.86 + 0.42 * u) + sRand(fSeed + ci * 41 + k * 7.3) * 0.20;
        coilPts.push(spine.addScaledVector(perp1, cos(ang) * rad).addScaledVector(perp2, sin(ang) * rad));
      }
      renderBolt(armCoilPool[ci], coilPts, 0.042 * intensity, 0.135 * intensity, 0.82);
    }

    // 4 crisp armor-surface arcs hugging shoulders & outer waist silhouette (ZERO clipping through chest/belly!)
    const bodyPairs = [
      [RS.clone().add(V3(-0.3, 0.7, 0.7)), CH.clone().add(V3(-0.8, 1.3, 1.25))],
      [LS.clone().add(V3(0.3, 0.7, 0.7)), CH.clone().add(V3(0.8, 1.3, 1.25))],
      [RE.clone().add(V3(-0.6, -0.8, 0.2)), HP.clone().add(V3(-2.3, -0.4, 0.6))],
      [LE.clone().add(V3(0.6, -0.8, 0.2)), HP.clone().add(V3(2.3, -0.4, 0.6))],
    ];
    for (let bi = 0; bi < 4; bi++) {
      const pts = buildFractalPath(bodyPairs[bi][0], bodyPairs[bi][1], 3, 0.42, fSeed + 310 + bi * 23.1);
      renderBolt(bodyArcPool[bi], pts, 0.036 * intensity, 0.115 * intensity, 0.65);
    }

    // ---- (D) 8 CRISP FLOOR-CRAWLING GROUNDING ARCS FROM LOWER ARMOR & BOOTS OUT INTO THE SUMMONING RING! ----
    const gndStarts = [
      HP.clone().add(V3(-2.4, -0.2, 0.3)),  // left hip/tasset outer edge -> snakes left-front across floor
      HP.clone().add(V3(2.4, -0.2, 0.3)),   // right hip/tasset outer edge -> snakes right-front across floor
      RB.clone().add(V3(-0.8, 1.4, 0.2)),   // right shin/boot -> crawls outward left
      LB.clone().add(V3(0.8, 1.4, 0.2)),    // left shin/boot -> crawls outward right
      RB.clone().add(V3(-0.3, 0.35, 0.5)),  // right boot tip -> jagged floor crackle forward-left
      LB.clone().add(V3(0.3, 0.35, 0.5)),   // left boot tip -> jagged floor crackle forward-right
      RB.clone().add(V3(-0.9, 0.35, -0.4)), // rear-left floor arc to summoning circle edge
      LB.clone().add(V3(0.9, 0.35, -0.4)),  // rear-right floor arc to summoning circle edge
    ];
    // Radiate naturally around Rival's boots across the stone floor & summoning ring (above raised dais top y = 0.44!)
    const gndAngles = [2.85, 0.29, 2.35, 0.79, 1.98, 1.16, -2.55, -0.59];
    const centerXZ = V3(HP.x, 0.58, HP.z);
    for (let gi = 0; gi < 8; gi++) {
      const ang = gndAngles[gi] + sRand(fSeed + gi * 17.3) * 0.20;
      const dist = 7.2 + 6.8 * hash(fSeed + gi * 11.1);
      const end = V3(centerXZ.x + cos(ang) * dist, 0.58, centerXZ.z + sin(ang) * dist);
      // Drop close to boots first, then race jaggedly HORIZONTALLY along the flagstones (`y ≈ 0.58`)!
      const dropPt = gndStarts[gi].clone().lerp(end, 0.28);
      dropPt.y = gi < 2 ? 1.25 : 0.64;
      const segA = buildFractalPath(gndStarts[gi], dropPt, 2, 0.55, fSeed + 410 + gi * 19.1, { floorY: 0.56 });
      const segB = buildFractalPath(dropPt, end, 3, 1.25, fSeed + 510 + gi * 29.3, { floorY: 0.56 });
      // Flatten segB vertices close to ground cleanly above the dais (`y >= 0.56`) so they visibly snake across the flagstones!
      for (let k = 1; k < segB.length; k++) segB[k].y = max(0.56, min(segB[k].y, 0.58 + abs(sRand(fSeed + gi * 7 + k)) * 0.28));
      const fullPts = [...segA, ...segB.slice(1)];
      renderBolt(groundPool[gi], fullPts, 0.052 * intensity, 0.165 * intensity, 0.32);
    }
  }

  hide();
  return { root, update, hide };
}

// =========================================================================
// 3. PURE GOLDEN SHOCKWAVE DOME & RINGS (`createGoldenShockwave`)
// =========================================================================
export function createGoldenShockwave() {
  const root = grp();
  const domeGeo = new THREE.SphereGeometry(1, 24, 16, 0, PI * 2, 0, PI * 0.55);
  const ringGeo = new THREE.RingGeometry(0.76, 1.0, 48);
  ringGeo.rotateX(-PI / 2);

  const domeMat = mat(30, {
    cA: [3.2, 2.0, 0.45],
    kA: 1.0,
    blend: 1,
    code: `{
      float fres = pow(1.0 - clamp(abs(dot(normalize(vN), V)), 0.0, 1.0), 1.6);
      float a = fres * kA * 0.58;
      oC = vec4(cA * a * 1.4, a * 0.32);
      return;
    }`,
  });
  const ringMat = mat(30, {
    cA: [3.6, 2.25, 0.55],
    kA: 1.0,
    blend: 1,
    code: `{
      float a = kA * 0.72;
      oC = vec4(cA * a * 1.3, a * 0.32);
      return;
    }`,
  });

  const dome = new THREE.Mesh(domeGeo, domeMat);
  const ring1 = new THREE.Mesh(ringGeo, ringMat);
  const ring2 = new THREE.Mesh(ringGeo, ringMat);
  [dome, ring1, ring2].forEach((m) => {
    m.layers.set(1);
    m.frustumCulled = false;
    m.renderOrder = 21;
    root.add(m);
  });

  function hide() {
    root.visible = false;
  }

  function burst(u, center = [0, 0, 0], maxRadius = 26) {
    if (u <= 0.005 || u >= 0.995) {
      root.visible = false;
      return;
    }
    root.visible = true;
    const ease = 1 - Math.pow(1 - u, 3);
    const fade = Math.pow(1 - u, 1.35);
    const r = 1.5 + maxRadius * ease;

    dome.position.set(center[0], center[1], center[2]);
    dome.scale.set(r, r * 0.75, r);
    domeMat.U.kA.value = fade * 1.2;

    ring1.position.set(center[0], center[1] + 0.35, center[2]);
    ring1.scale.setScalar(r * 1.18);
    ring2.position.set(center[0], center[1] + 0.65, center[2]);
    ring2.scale.setScalar(r * 0.78);
    ringMat.U.kA.value = fade * 1.4;
  }

  hide();
  return { root, burst, hide };
}
