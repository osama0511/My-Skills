// vfx_world_magic.js — Curated Signature Cinema VFX for Roblox Aura Studio (V8.6)
// Approved Pure-3D Procedural Templates:
//   1. createChainLightning     — Instantaneous 0.05s snap point-to-point fractal lightning whip -> molten sag
//   2. createMeteorCrater       — Cataclysmic valley impact crater (radial magma fissures + basalt spikes + rubble)
//                                 built to pair with `X.comet()` + `X.vor()` + `createGoldenShockwave()` high-sky dive
//   3. createDisintegrationAsh  — Dragon Ball white-screen 3D silhouette vaporization ash + palm-clash energy dome
//                                 built to pair with `gl.js` `G.uSil.value = 2.0 -> 3.0`!
import { V3, grp } from "./gl.js";
import {
  TAU, UP, clamp, smooth, easeOutQuart, easeOutExpo, bell, fade,
  makeRng, sRand, safeFloorY, toVec3,
  placeSeg, orientToCam, makeVfxMesh, getVfxGeos,
  makeCoreMat, makeSoftFlashMat, makeFireballMat,
  makeGroundFieldMat, makeSolidRockMat, applyTint,
} from "./vfx_core.js";

const { sin, cos, PI, abs, max, sqrt } = Math;

function resolveTint(opts) {
  const tint = opts?.tint ?? null;
  const tintAmount = opts?.tintAmount ?? (tint ? 0.85 : 0);
  return { tint, tintAmount };
}

function buildEvents(baseEvents, triggerT, speed = 1) {
  const sp = max(0.05, speed);
  return baseEvents.map((e) => ({ name: e.name, time: triggerT + e.at / sp, strength: e.strength }));
}

// =========================================================================
// 1. CHAIN LIGHTNING (`chain_lightning` — Dynamic Point-to-Point 0.05s Snap!)
// =========================================================================
export function createChainLightning(initOpts = {}) {
  const root = grp();
  const G = getVfxGeos();

  const boltCoreMat = makeCoreMat([2.8, 4.6, 7.2], 1.25);
  const boltGlowMat = makeSoftFlashMat([0.45, 1.85, 5.4]);
  const moltenMat = makeCoreMat([4.2, 1.35, 0.18], 1.15);
  const spikeMat = makeSolidRockMat([0.16, 0.18, 0.22], 0.35);
  const flashMat = makeSoftFlashMat([1.8, 3.8, 6.4]);

  const spikeA = makeVfxMesh(G.shard, spikeMat, root, 20, true);
  const spikeB = makeVfxMesh(G.shard, spikeMat, root, 20, true);
  const starA = makeVfxMesh(G.quad, flashMat, root, 24);
  const starB = makeVfxMesh(G.quad, flashMat, root, 24);

  const STRANDS = 3;
  const SEGS = 14;
  const strands = Array.from({ length: STRANDS }, (_, si) => ({
    segs: Array.from({ length: SEGS }, () => makeVfxMesh(G.cyl, si === 0 ? boltCoreMat : moltenMat, root, 23)),
    glows: Array.from({ length: SEGS }, () => makeVfxMesh(G.cyl, boltGlowMat, root, 22)),
    sagDelay: 0.34 + si * 0.12,
  }));

  const drips = Array.from({ length: 12 }, (_, i) => ({
    m: makeVfxMesh(G.sphLow, moltenMat, root, 23),
    uPos: (i + 0.5) / 12,
    phase: (i * 0.37) % 1,
  }));

  // Instantaneous lightning strike snap (0.05s = 1.5 frames!), violent crackle -> snappy molten slack!
  const BASE_DUR = 1.35;
  const EVENTS = [
    { name: "impact", at: 0.05, strength: 0.95 },
    { name: "slack_drop", at: 0.62, strength: 0.35 },
  ];

  function hide() { root.visible = false; }

  function reach(t, triggerT = 0, fromPt = [-10, 5.5, 0], toPt = [10, 5.5, 0], opts = {}) {
    const speed = max(0.1, opts.speed ?? 1.0);
    const dt = (t - triggerT) * speed;
    if (dt < 0 || dt > BASE_DUR) { root.visible = false; return; }
    root.visible = true;

    const u = dt / BASE_DUR;
    const sc = opts.scale ?? 1.0;
    const intensity = opts.intensity ?? 1.0;
    const { tint, tintAmount } = resolveTint(opts);
    const A = toVec3(fromPt, [-10, 5.5, 0]);
    const B = toVec3(toPt, [10, 5.5, 0]);
    const flY = safeFloorY(opts.floorY ?? 0, 0.16);
    const spanLen = max(0.5, A.distanceTo(B));
    const axis = B.clone().sub(A).normalize();
    const side = V3().crossVectors(axis, abs(axis.y) > 0.9 ? V3(1, 0, 0) : UP).normalize();

    applyTint(boltGlowMat, tint, tintAmount);
    applyTint(flashMat, tint, tintAmount);

    const snapU = easeOutExpo(clamp(u / 0.045));
    const curEnd = A.clone().lerp(B, snapU);
    const sink = 1 - smooth((u - 0.78) / 0.22);

    spikeA.visible = sink > 0.02;
    spikeA.position.set(A.x, flY, A.z);
    spikeA.scale.set(0.55 * sc * sink, max(1.2, A.y - flY + 0.6) * sink, 0.55 * sc * sink);

    spikeB.visible = snapU > 0.85 && sink > 0.02;
    spikeB.position.set(B.x, flY, B.z);
    spikeB.scale.set(0.55 * sc * sink, max(1.2, B.y - flY + 0.6) * sink, 0.55 * sc * sink);

    const starEnv = fade(u, 0.0, 0.08, 0.35, 0.68) * intensity;
    [starA, starB].forEach((st, idx) => {
      st.visible = starEnv > 0.02 && (idx === 0 || snapU > 0.85);
      st.position.copy(idx === 0 ? A : curEnd);
      st.scale.setScalar((2.4 + 0.9 * sin(t * 48 + idx)) * sc * starEnv);
      orientToCam(st, opts.cam);
    });
    flashMat.U.uF.value.set(1.25, starEnv, 3.0, tintAmount);

    const fSeed = Math.floor(t * 24) * 29.1;
    const boltPhase = 1 - smooth((u - 0.32) / 0.16);
    boltGlowMat.U.uF.value.set(0.0, max(0.15, boltPhase) * sink * intensity, 2.2, tintAmount);

    for (let si = 0; si < STRANDS; si++) {
      const st = strands[si];
      const sag = smooth((u - st.sagDelay) / 0.34);
      const erode = smooth((u - 0.68 - si * 0.04) / 0.28);
      let prev = null;
      for (let k = 0; k <= SEGS; k++) {
        const f = k / SEGS;
        const base = A.clone().lerp(curEnd, f);
        const arcEnv = sin(f * PI);
        const crackleAmp = (1 - sag * 0.85) * spanLen * (si === 0 ? 0.095 : 0.065);
        const jx = sRand(fSeed + si * 41 + k * 7.3) * crackleAmp * arcEnv;
        const jy = sRand(fSeed + si * 53 + k * 11.7) * crackleAmp * arcEnv;
        const sagDrop = sag * (max(A.y, B.y) - flY + 0.8) * arcEnv;
        const pt = base.addScaledVector(side, jx + (si - 1) * 0.35 * sc * arcEnv);
        pt.y = max(flY, pt.y + jy - sagDrop);
        if (prev) {
          const vis = f > erode * 0.48 && f < 1 - erode * 0.48;
          const rC = vis ? (si === 0 ? 0.14 : 0.09) * sc * sink * intensity : 0;
          placeSeg(st.segs[k - 1], prev, pt, rC);
          placeSeg(st.glows[k - 1], prev, pt, vis && boltPhase > 0.05 ? rC * 3.1 : 0);
        }
        prev = pt;
      }
    }

    const dripEnv = fade(u, 0.36, 0.48, 0.72, 0.92) * intensity;
    for (let i = 0; i < drips.length; i++) {
      const dr = drips[i];
      const age = (dr.phase + t * 1.4) % 1;
      if (dripEnv <= 0.02) { dr.m.visible = false; continue; }
      dr.m.visible = true;
      const base = A.clone().lerp(B, dr.uPos);
      const y = max(flY, base.y - 1.5 * sin(dr.uPos * PI) - age * age * 6.5 * sc);
      dr.m.position.set(base.x, y, base.z);
      dr.m.scale.setScalar(0.16 * sc * bell(age) * dripEnv);
    }
  }

  function update(t, triggerT = 0, pos = [0, 5.5, 0], opts = {}) {
    const p = toVec3(pos, [0, 5.5, 0]);
    const span = 8.5 * (opts.scale ?? 1);
    reach(t, triggerT, p.clone().add(V3(-span, 0, 0)), p.clone().add(V3(span, 0, 0)), opts);
  }

  hide();
  return {
    id: "chain_lightning",
    root,
    meta: { duration: BASE_DUR, mode: "chain", events: EVENTS },
    reach,
    update,
    hide,
    getEvents: (triggerT, speed = 1) => buildEvents(EVENTS, triggerT, speed),
  };
}

// =========================================================================
// 2. METEOR IMPACT CRATER (`meteor_crater` — Giant Meteor Valley Impact!)
// =========================================================================
export function createMeteorCrater(initOpts = {}) {
  const root = grp();
  const G = getVfxGeos();
  const rng = makeRng(initOpts.seed ?? 9912);

  const crackMat = makeGroundFieldMat(0, [3.8, 1.45, 0.16], [0.05, 0.03, 0.03]);
  const rockMat = makeSolidRockMat([0.21, 0.18, 0.19], 0.88);
  const magmaRimMat = makeCoreMat([4.2, 1.85, 0.25], 1.25);
  const ringMat = makeSoftFlashMat([3.8, 1.65, 0.30]);
  const flashMat = makeSoftFlashMat([4.6, 2.8, 0.65]);
  const dustMat = makeFireballMat([2.4, 1.15, 0.35], [0.46, 0.34, 0.24]);

  const groundDisc = makeVfxMesh(G.disc, crackMat, root, 16);
  const coreFlash = makeVfxMesh(G.quad, flashMat, root, 25);
  const shockRings = [0, 1, 2].map(() => makeVfxMesh(G.ring, ringMat, root, 21));

  const N_SPOKES = 12;
  const innerRocks = Array.from({ length: N_SPOKES }, (_, i) => ({
    m: makeVfxMesh(G.basalt, rockMat, root, 19, true),
    glow: makeVfxMesh(G.sphLow, magmaRimMat, root, 22),
    ang: (i / N_SPOKES) * TAU + (rng() - 0.5) * 0.22,
    r: 2.2 + rng() * 1.1,
    h: 2.6 + rng() * 2.8,
    w: 0.9 + rng() * 0.7,
    delay: rng() * 0.05,
  }));
  const outerRocks = Array.from({ length: N_SPOKES }, (_, i) => ({
    m: makeVfxMesh(G.basalt, rockMat, root, 19, true),
    ang: (i / N_SPOKES) * TAU + 0.18 + (rng() - 0.5) * 0.22,
    r: 4.8 + rng() * 1.6,
    h: 1.4 + rng() * 1.9,
    w: 0.7 + rng() * 0.55,
    delay: 0.04 + rng() * 0.06,
  }));

  const N_RUBBLE = 20;
  const rubble = Array.from({ length: N_RUBBLE }, () => ({
    m: makeVfxMesh(G.octa, rockMat, root, 20, true),
    ang: rng() * TAU,
    dist: 3.5 + rng() * 5.8,
    peakY: 3.2 + rng() * 5.6,
    sz: 0.26 + rng() * 0.42,
    delay: 0.12 + rng() * 0.10,
    dur: 0.42 + rng() * 0.34,
  }));

  const dustPlumes = Array.from({ length: 8 }, (_, i) => ({
    m: makeVfxMesh(G.sphLow, dustMat, root, 20),
    ang: (i / 8) * TAU + rng() * 0.3,
    r: 2.4 + rng() * 2.6,
    sz: 1.3 + rng() * 0.9,
  }));

  const BASE_DUR = 2.45;
  const EVENTS = [{ name: "impact", at: 0.36, strength: 1.0 }];

  function hide() { root.visible = false; }

  function update(t, triggerT = 0, pos = [0, 0, 0], opts = {}) {
    const speed = max(0.1, opts.speed ?? 1.0);
    const dt = (t - triggerT) * speed;
    if (dt < 0 || dt > BASE_DUR) { root.visible = false; return; }
    root.visible = true;

    const u = dt / BASE_DUR;
    const sc = opts.scale ?? 2.8;
    const intensity = opts.intensity ?? 1.0;
    const detail = clamp(opts.detail ?? 1.0, 0.25, 1.0);
    const { tint, tintAmount } = resolveTint(opts);
    const origin = toVec3(pos, [0, 0, 0]);
    const flY = safeFloorY(opts.floorY ?? origin.y, 0.16);

    root.position.set(origin.x, flY, origin.z);
    root.rotation.set(0, opts.yaw ?? 0, 0);

    applyTint(crackMat, tint, tintAmount);
    applyTint(ringMat, tint, tintAmount);
    applyTint(flashMat, tint, tintAmount);
    applyTint(dustMat, tint, tintAmount);

    const hitU = 0.15;
    const wave = clamp((u - hitU) * 2.4);
    const overall = fade(u, 0.02, 0.16, 0.68, 0.99) * intensity;
    const blast = fade(u, hitU - 0.01, hitU + 0.03, hitU + 0.09, hitU + 0.32) * intensity;

    groundDisc.visible = overall > 0.01;
    groundDisc.position.set(0, 0.02, 0);
    groundDisc.scale.setScalar(8.6 * sc);
    crackMat.U.uF.value.set(smooth(u * 5.2), (1.35 - u * 0.65) * intensity, overall, tintAmount);

    coreFlash.visible = blast > 0.02;
    coreFlash.position.set(0, 1.2 * sc, 0);
    coreFlash.scale.setScalar((1.8 + 3.2 * easeOutQuart(clamp((u - hitU) / 0.22))) * sc);
    orientToCam(coreFlash, opts.cam);
    flashMat.U.uF.value.set(1.15, blast * 0.85, 1.55, tintAmount);

    for (let i = 0; i < 3; i++) {
      const rw = clamp((u - hitU - i * 0.03) * 2.6);
      const rEnv = (1 - rw) * overall;
      shockRings[i].visible = rw > 0.01 && rEnv > 0.02;
      shockRings[i].position.set(0, 0.14 + i * 0.12, 0);
      shockRings[i].scale.setScalar((1.0 + (8.4 - i * 0.9) * sqrt(rw)) * sc);
      ringMat.U.uF.value.set(0.0, rEnv * 0.85, 2.4, tintAmount);
    }

    const rockSink = 1 - smooth((u - 0.56) / 0.38);
    for (let i = 0; i < N_SPOKES; i++) {
      const ir = innerRocks[i];
      const f = clamp((u - hitU - ir.delay) * 7.5);
      const lift = easeOutQuart(f) * rockSink;
      ir.m.visible = lift > 0.02;
      ir.m.position.set(cos(ir.ang) * ir.r * sc, -0.25 * sc, sin(ir.ang) * ir.r * sc);
      ir.m.rotation.set(sin(ir.ang) * 0.38, ir.ang, -cos(ir.ang) * 0.38);
      ir.m.scale.set(ir.w * sc * (0.3 + 0.7 * rockSink), ir.h * lift * sc, ir.w * sc * (0.3 + 0.7 * rockSink));

      ir.glow.visible = lift > 0.05 && blast > 0.02;
      ir.glow.position.set(cos(ir.ang) * ir.r * 0.78 * sc, 0.45 * sc, sin(ir.ang) * ir.r * 0.78 * sc);
      ir.glow.scale.setScalar(0.65 * sc * blast);

      const or = outerRocks[i];
      const f2 = clamp((u - hitU - or.delay) * 6.5);
      const lift2 = easeOutQuart(f2) * rockSink;
      or.m.visible = lift2 > 0.02;
      or.m.position.set(cos(or.ang) * or.r * sc, -0.20 * sc, sin(or.ang) * or.r * sc);
      or.m.rotation.set(sin(or.ang) * 0.52, or.ang, -cos(or.ang) * 0.52);
      or.m.scale.set(or.w * sc * rockSink, or.h * lift2 * sc, or.w * sc * rockSink);
    }

    const activeRub = Math.round(N_RUBBLE * detail);
    for (let i = 0; i < N_RUBBLE; i++) {
      const rb = rubble[i];
      const rf = clamp((u - rb.delay) / rb.dur);
      if (i >= activeRub || rf <= 0 || rf >= 1) { rb.m.visible = false; continue; }
      rb.m.visible = true;
      const d = rb.dist * (0.18 + 0.92 * rf) * sc;
      const y = 4 * rb.peakY * rf * (1 - rf) * sc;
      const s = rb.sz * sc * fade(rf, 0, 0.08, 0.72, 1.0);
      rb.m.position.set(cos(rb.ang) * d, max(0.08, y), sin(rb.ang) * d);
      rb.m.rotation.set(rf * 9 + i, rf * 7, rf * 5);
      rb.m.scale.setScalar(max(0.01, s));
    }

    const dEnv = fade(u, hitU, hitU + 0.14, 0.45, 0.85) * 0.52;
    dustMat.U.uF.value.set(0.28 * (1 - wave), dEnv, smooth((u - 0.48) / 0.45), tintAmount);
    for (let i = 0; i < dustPlumes.length; i++) {
      const dp = dustPlumes[i];
      dp.m.visible = dEnv > 0.02;
      const dist = (dp.r + 3.8 * wave) * sc;
      dp.m.position.set(cos(dp.ang) * dist, (0.7 + 1.9 * wave) * sc, sin(dp.ang) * dist);
      dp.m.scale.setScalar(dp.sz * (0.65 + 1.15 * wave) * sc);
    }
  }

  hide();
  return {
    id: "meteor_crater",
    root,
    meta: { duration: BASE_DUR, mode: "oneshot", events: EVENTS },
    update,
    hide,
    getEvents: (triggerT, speed = 1) => buildEvents(EVENTS, triggerT, speed),
  };
}

// =========================================================================
// 3. DRAGON BALL DISINTEGRATION ASH & PALM CLASH (`disintegration_ash`)
//    Pairs with `gl.js` `G.uSil.value = 2.0 + powEase(disProg)` white-screen 3D erosion!
// =========================================================================
export function createDisintegrationAsh(initOpts = {}) {
  const root = grp();
  const G = getVfxGeos();
  const rng = makeRng(initOpts.seed ?? 7777);

  // Palm-clash energy dome (stops beam cleanly in front of target's palms during brace!)
  const clashCoreMat = makeCoreMat([2.8, 4.4, 7.0], 1.25);
  const clashShellMat = makeSoftFlashMat([0.32, 1.75, 5.0]);
  const clashCore = makeVfxMesh(G.sph, clashCoreMat, root, 26, false);
  const clashHalo = makeVfxMesh(G.quad, clashShellMat, root, 25, false);

  // 3D pitch-black & electric-blue vaporizing ash shards
  const blackAshMat = makeCoreMat([0.012, 0.015, 0.030], 1.0);
  const cyanAshMat = makeCoreMat([0.12, 0.95, 3.8], 1.15);
  const N_ASH = initOpts.count ?? 64;
  const chunks = Array.from({ length: N_ASH }, (_, i) => ({
    m: makeVfxMesh(G.octa, i % 3 === 0 ? cyanAshMat : blackAshMat, root, 26, false),
    ox: (rng() - 0.5) * 3.4,
    oy: 1.0 + rng() * 9.0,
    oz: (rng() - 0.5) * 2.8,
    startDis: rng() * 0.54,
    spd: 15 + rng() * 22,
    spreadY: (rng() - 0.45) * 4.8,
    spreadZ: (rng() - 0.5) * 6.0,
    sz: 0.14 + rng() * 0.30,
    spin: V3(rng() * 14, rng() * 14, rng() * 14),
  }));

  const BASE_DUR = 2.10;
  const EVENTS = [{ name: "vaporize", at: 0.0, strength: 0.95 }];

  function hide() {
    root.visible = false;
    clashCore.visible = false;
    clashHalo.visible = false;
    for (let i = 0; i < N_ASH; i++) chunks[i].m.visible = false;
  }

  // Show blazing energy clash dome right in front of defender's outstretched palms during brace!
  function updateClash(t, pos, opts = {}) {
    root.visible = true;
    for (let i = 0; i < N_ASH; i++) chunks[i].m.visible = false;
    const p = toVec3(pos, [8, 4.8, 0]);
    const collapseK = clamp(opts.collapseK ?? 0);
    const sc = opts.scale ?? 1.0;
    const cPulse = (1.0 + 0.14 * sin(t * 48) + 0.55 * collapseK) * sc;
    clashCore.visible = true;
    clashHalo.visible = true;
    clashCore.position.copy(p);
    clashHalo.position.copy(p);
    clashCore.scale.set(0.65 * cPulse, 1.45 * cPulse, 1.45 * cPulse);
    clashHalo.scale.setScalar(3.6 * cPulse);
    orientToCam(clashHalo, opts.cam);
    clashShellMat.U.uF.value.set(1.3, 0.85, 2.0, 0.0);
  }

  // Drive 3D vaporizing shards sweeping backward along `blowDir` (`+1` = +X, `-1` = -X)
  function update(t, triggerT = 0, pos = [10, 0, 0], opts = {}) {
    const dur = max(0.2, opts.duration ?? BASE_DUR);
    const dt = t - triggerT;
    if (dt < 0 || dt >= dur - 0.02) { hide(); return; }
    root.visible = true;
    clashCore.visible = false;
    clashHalo.visible = false;

    const disProg = clamp(dt / dur);
    const fadeOut = 1 - smooth((dt - (dur - 0.38)) / 0.34);
    if (fadeOut <= 0.01) { hide(); return; }

    const origin = toVec3(pos, [10, 0, 0]);
    const dir = opts.blowDir ?? 1;
    const sc = opts.scale ?? 1.0;
    for (let i = 0; i < N_ASH; i++) {
      const a = chunks[i];
      const age = clamp((disProg - a.startDis) / 0.44);
      if (age <= 0.01 || age >= 0.99) { a.m.visible = false; continue; }
      a.m.visible = true;
      const fly = easeOutExpo(age) * a.spd * dir * sc;
      a.m.position.set(
        origin.x + a.ox * sc + fly,
        max(0.3, origin.y + (a.oy + a.spreadY * age) * sc),
        origin.z + (a.oz + a.spreadZ * age) * sc
      );
      a.m.rotation.set(a.spin.x * age, a.spin.y * age, a.spin.z * age);
      const s = a.sz * sc * (1.0 - age * 0.82) * fadeOut;
      a.m.scale.set(s * 1.9, s * 0.72, s * 0.72);
    }
  }

  hide();
  return {
    id: "disintegration_ash",
    root,
    meta: { duration: BASE_DUR, mode: "oneshot", events: EVENTS },
    update,
    updateClash,
    hide,
    getEvents: (triggerT, speed = 1) => buildEvents(EVENTS, triggerT, speed),
  };
}
