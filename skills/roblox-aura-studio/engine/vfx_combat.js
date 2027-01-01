// vfx_combat.js — Curated High-Speed Sword Combat VFX for Roblox Aura Studio (V8.6)
// Approved Pure-3D Procedural Template:
//   1. createCrescentSlash — Fast 0.09s easeOutExpo horizontal/diagonal anime sword arc + white-hot razor + sparks
//      (Always pair with `createHeroBlade()` from `vfx_core.js`; use horizontal/diagonal X-combo angles.)
import { THREE, V3, grp } from "./gl.js";
import {
  PI, clamp, lerp, smooth, easeOutCubic, easeOutExpo, bell, fade,
  makeRng, toVec3, placeSeg, orientToCam, makeVfxMesh, getVfxGeos,
  makeCoreMat, makeSoftFlashMat, makeSweepRibbonMat, applyTint,
} from "./vfx_core.js";

const { sin, cos, max } = Math;
const _vA = V3();
const _vB = V3();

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
// 1. HERO CRESCENT SLASH (`crescent_slash` — High-Speed Horizontal/Diagonal Arc)
// =========================================================================
export function createCrescentSlash(initOpts = {}) {
  const root = grp();
  const G = getVfxGeos();
  const rng = makeRng(initOpts.seed ?? 1041);

  const outerMat = makeSweepRibbonMat([0.16, 0.28, 1.65], [0.42, 1.65, 3.6]);
  const razorMat = makeSweepRibbonMat([0.48, 1.85, 3.9], [2.4, 3.1, 4.2]);
  const flashMat = makeSoftFlashMat([0.85, 2.1, 4.0]);
  const sparkMat = makeCoreMat([1.2, 2.8, 4.8], 1.1);

  const outerBlade = makeVfxMesh(G.crescent, outerMat, root, 22);
  const innerRazor = makeVfxMesh(G.crescentThin, razorMat, root, 23);
  const wakeBlade = makeVfxMesh(G.crescent, outerMat, root, 21);
  const hitFlash = makeVfxMesh(G.quad, flashMat, root, 24);

  const N_SPARKS = 22;
  const sparks = Array.from({ length: N_SPARKS }, () => {
    const m = makeVfxMesh(G.cyl, sparkMat, root, 23);
    return {
      m,
      uSpawn: 0.18 + rng() * 0.68,
      radial: 0.88 + rng() * 0.25,
      spreadY: (rng() - 0.5) * 1.4,
      speed: 2.2 + rng() * 3.8,
      len: 0.45 + rng() * 0.85,
    };
  });

  // Explosive anime combat timing: 0.44s total, blade snaps 185 deg in 0.09s (~2.7 frames @ 30fps!)
  const BASE_DUR = 0.44;
  const EVENTS = [{ name: "impact", at: 0.08, strength: 0.92 }];

  function hide() { root.visible = false; }

  function update(t, triggerT = 0, pos = [0, 5.5, 0], opts = {}) {
    const speed = max(0.1, opts.speed ?? 1.0);
    const dt = (t - triggerT) * speed;
    if (dt < 0 || dt > BASE_DUR) { root.visible = false; return; }
    root.visible = true;

    const u = dt / BASE_DUR;
    const sc = (opts.scale ?? 1.0) * 6.8;
    const intensity = opts.intensity ?? 1.0;
    const detail = clamp(opts.detail ?? 1.0, 0.2, 1.0);
    const { tint, tintAmount } = resolveTint(opts);

    root.position.copy(toVec3(pos, [0, 5.5, 0]));
    // Horizontal / slight-diagonal X-combo slash plane by default (reads crisply from 3/4 & top-down angles!)
    root.rotation.set(opts.pitch ?? 0.14, opts.yaw ?? 0, opts.roll ?? 0.18);

    const head = easeOutExpo(clamp(u / 0.22));
    const tail = easeOutCubic(clamp((u - 0.12) / 0.72));
    const env = fade(u, 0.0, 0.04, 0.42, 0.98) * intensity;
    const dissolve = smooth((u - 0.36) / 0.58);

    applyTint(outerMat, tint, tintAmount);
    applyTint(razorMat, tint, tintAmount);
    applyTint(flashMat, tint, tintAmount);

    outerMat.U.uE.value.set(tail, head, 0.0, 1.45 * intensity);
    outerMat.U.uF.value.set(env * 0.88, dissolve, 14.0, tintAmount);
    outerBlade.scale.set(sc, sc * 0.95, sc);
    outerBlade.rotation.y = lerp(-0.85, 0.55, easeOutExpo(clamp(u / 0.48)));

    razorMat.U.uE.value.set(max(0, tail + 0.06), head, 0.0, 2.05 * intensity);
    razorMat.U.uF.value.set(env * 1.05, dissolve * 0.85, 18.0, tintAmount);
    innerRazor.scale.set(sc * 1.03, sc * 1.05, sc * 1.03);
    innerRazor.rotation.y = outerBlade.rotation.y + 0.05;

    wakeBlade.scale.set(sc * 0.84, sc * 1.25, sc * 0.84);
    wakeBlade.rotation.y = outerBlade.rotation.y - 0.22;
    wakeBlade.rotation.x = 0.08;

    // Compact snappy leading spark flash at exact 0.08s contact!
    const flashEnv = fade(u, 0.05, 0.14, 0.20, 0.40) * intensity;
    if (flashEnv > 0.01) {
      hitFlash.visible = true;
      const flashAng = lerp(-PI * 0.45, PI * 0.45, clamp(head));
      hitFlash.position.set(cos(flashAng) * sc * 0.98, 0.15, sin(flashAng) * sc * 0.98);
      hitFlash.scale.setScalar(sc * 0.20 * (0.65 + 0.55 * flashEnv));
      orientToCam(hitFlash, opts.cam);
      flashMat.U.uF.value.set(1.25, flashEnv * 0.85, 1.45, tintAmount);
    } else {
      hitFlash.visible = false;
    }

    // High-velocity razor spark streaks bursting outward along the fast swing!
    const activeN = Math.round(N_SPARKS * detail);
    for (let i = 0; i < N_SPARKS; i++) {
      const sp = sparks[i];
      const age = (u - sp.uSpawn * 0.20) / 0.62;
      if (i >= activeN || age <= 0 || age >= 1) { sp.m.visible = false; continue; }
      const ang = lerp(-PI * 0.48, PI * 0.48, sp.uSpawn);
      const tanX = -sin(ang), tanZ = cos(ang);
      const r0 = sc * sp.radial;
      const dist = easeOutCubic(age) * sp.speed * (sc * 0.22);
      _vA.set(
        cos(ang) * r0 + (tanX * 0.82 + cos(ang) * 0.45) * dist,
        sp.spreadY * dist * 0.35 - age * age * sc * 0.12,
        sin(ang) * r0 + (tanZ * 0.82 + sin(ang) * 0.45) * dist
      );
      const streak = sp.len * (sc * 0.18) * (1 - age * 0.5);
      _vB.copy(_vA).addScaledVector(V3(tanX * 0.85 + cos(ang) * 0.4, sp.spreadY * 0.22, tanZ * 0.85 + sin(ang) * 0.4).normalize(), streak);
      placeSeg(sp.m, _vA, _vB, sc * 0.011 * bell(age) * intensity);
    }
  }

  hide();
  return {
    id: "crescent_slash",
    root,
    meta: { duration: BASE_DUR, mode: "oneshot", events: EVENTS },
    update,
    hide,
    getEvents: (triggerT, speed = 1) => buildEvents(EVENTS, triggerT, speed),
  };
}
