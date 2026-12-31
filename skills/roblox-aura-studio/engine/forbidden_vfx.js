// forbidden_vfx.js — Pure 3D Volumetric VFX Suite for "The Forbidden Beast Beneath the Arena"
// ZERO 2D pixel stickers! 100% pure 3D HDR volumetric geometry triggering Aura's 4-level Gaussian Bloom:
//   1. createDragonMouthFlames(n)  — Blazing 3D dragon-jaw flames that visibly shrink & snuff out when hit by black smoke (Beat 7)!
//   2. createSummoningBonds(n)     — Glowing floor rune circles + 3D energy tethers linking each Arena Fighter to their Beast (Beat 2 & 3)!
//   3. createDarkTendrils()        — 8 animated 3D black-and-cyan shadow tendrils spiraling up from the chasm & merging into the Boy's arm (Beat 10)!
//   4. createHyperCounterBeam()    — 10x COLOSSAL pitch-black-core / electric-cyan-violet hyper-bolt + shock cones for the 0.5x Counterstrike (Beat 13 & 14)!
import { THREE, V3, mat, grp } from "./gl.js";

const { sin, cos, PI, abs, max, min, pow } = Math;

const UP = V3(0, 1, 0);
const _dir = V3();
const _mid = V3();
const _side = V3();
const _up = V3();
const _q = new THREE.Quaternion();

function alignSeg(mesh, a, b, rad) {
  _dir.subVectors(b, a);
  const L = _dir.length();
  if (L < 1e-4) { mesh.visible = false; return; }
  mesh.visible = true;
  _mid.addVectors(a, b).multiplyScalar(0.5);
  mesh.position.copy(_mid);
  _q.setFromUnitVectors(UP, _dir.multiplyScalar(1 / L));
  mesh.quaternion.copy(_q);
  mesh.scale.set(rad, L * 1.05, rad);
}

// =========================================================================
// 1. VOLUMETRIC 3D DRAGON MOUTH FLAMES (Extinguished by Black Smoke — Beat 7!)
// =========================================================================
export function createDragonMouthFlames(count = 4) {
  const root = grp();
  // Starts narrow inside the dragon's open throat (y=0) and flares organically outward (+Y) with soft feathered edges!
  const coneGeo = new THREE.CylinderGeometry(0.95, 0.22, 1.0, 14, 6, true);
  coneGeo.translate(0, 0.5, 0);
  const coreGeo = new THREE.SphereGeometry(1.0, 12, 10);

  const outerFireMat = mat(30, {
    cA: [3.2, 1.15, 0.14],
    kA: 1.0,
    blend: 1,
    code: `{
      float u = clamp(vO.y, 0.0, 1.0);
      float n = fbm(vO * 4.2 + vec3(0.0, -uTime * 11.0, 0.0));
      float f = clamp(abs(dot(normalize(vN), V)), 0.0, 1.0);
      float tipFade = smoothstep(1.0, 0.52, u) * smoothstep(0.0, 0.12, u);
      float a = pow(f, 0.85) * tipFade * (0.45 + 0.85 * n);
      vec3 col = mix(vec3(3.8, 2.2, 0.55), vec3(2.2, 0.35, 0.04), smoothstep(0.12, 0.82, u));
      oC = vec4(col * a * kA, a * 0.52);
      return;
    }`,
  });
  const innerFireMat = mat(10, { cA: [3.8, 2.1, 0.55], kA: 1.0 });

  const items = Array.from({ length: count }, () => {
    const g = grp(null, root);
    const outer = new THREE.Mesh(coneGeo, outerFireMat);
    const inner = new THREE.Mesh(coreGeo, innerFireMat);
    const tongue = new THREE.Mesh(coneGeo, outerFireMat);
    [outer, inner, tongue].forEach((m) => { m.layers.set(1); m.frustumCulled = false; m.renderOrder = 21; g.add(m); });
    g.visible = false;
    return { g, outer, inner, tongue };
  });

  /**
   * Place a live roaring 3D flame jet dead-center inside & shooting forward from a Dragon's open mouth!
   * `intensity` (1 -> 0) shrinks, flickers, and snuffs out the fire as black smoke passes!
   */
  function setFlame(idx, mouthPos, dirVec, intensity, t) {
    const it = items[idx];
    if (!it) return;
    if (intensity <= 0.02) {
      it.g.visible = false;
      return;
    }
    it.g.visible = true;
    const p = Array.isArray(mouthPos) ? V3(...mouthPos) : mouthPos;
    const d = (Array.isArray(dirVec) ? V3(...dirVec) : dirVec.clone()).normalize();
    it.g.position.copy(p);
    _q.setFromUnitVectors(UP, d);
    it.g.quaternion.copy(_q);

    // Dying flicker right as black smoke snuffs it out!
    const flicker = 0.86 + 0.14 * sin(t * 38 + idx * 5.7) + (intensity < 0.5 ? 0.22 * sin(t * 72 + idx) : 0);
    const k = max(0.05, intensity * flicker);
    it.outer.scale.set(1.55 * k, 6.8 * k, 1.55 * k);
    it.tongue.scale.set(1.05 * k, 9.2 * k, 1.05 * k);
    it.tongue.rotation.y = t * 5.0 + idx;
    it.inner.position.set(0, 0.45 * k, 0);
    it.inner.scale.set(1.05 * k, 1.25 * k, 1.05 * k);
  }

  function hideAll() {
    items.forEach((it) => (it.g.visible = false));
  }

  return { root, setFlame, hideAll };
}

// =========================================================================
// 2. SUMMONING BOND RINGS & ENERGY TETHERS (Day of the Trial — Beat 2 & 3!)
// =========================================================================
export function createSummoningBonds(count = 6) {
  const root = grp();
  const ringGeo = new THREE.RingGeometry(0.76, 1.0, 40);
  ringGeo.rotateX(-PI / 2);
  const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);

  const items = Array.from({ length: count }, (_, idx) => {
    const g = grp(null, root);
    const col = idx === 0
      ? [0.45, 1.75, 4.5]  // electric cyan-blue for Rival & Lightning Dragon
      : idx % 3 === 1
        ? [2.6, 1.65, 0.35] // warm golden beast bond
        : idx % 3 === 2
          ? [2.8, 0.75, 0.25] // fiery amber-crimson bond
          : [0.45, 2.4, 1.45]; // emerald-teal bond

    const rMat = mat(30, {
      cA: col,
      kA: 1.0,
      blend: 1,
      code: `{
        float ang = atan(vO.z, vO.x);
        float dash = 0.55 + 0.45 * sin(ang * 12.0 + uTime * 3.5);
        float a = dash * kA * 0.65;
        oC = vec4(cA * a * 1.4, a * 0.35);
        return;
      }`,
    });
    const bMat = mat(30, {
      cA: col,
      kA: 1.0,
      blend: 1,
      code: `{
        float f = clamp(abs(dot(normalize(vN), V)), 0.0, 1.0);
        float a = pow(f, 0.7) * kA * 0.55;
        oC = vec4(cA * a * 1.5, a * 0.28);
        return;
      }`,
    });
    const rA = new THREE.Mesh(ringGeo, rMat);
    const rB = new THREE.Mesh(ringGeo, rMat);
    const beam = new THREE.Mesh(cylGeo, bMat);
    [rA, rB, beam].forEach((m) => { m.layers.set(1); m.frustumCulled = false; m.renderOrder = 16; g.add(m); });
    g.visible = false;
    return { g, rA, rB, beam, rMat, bMat };
  });

  function setBond(idx, fighterPos, beastPos, radiusB = 9.0, intensity = 1.0, t = 0, opts = {}) {
    const it = items[idx];
    if (!it) return;
    if (intensity <= 0.02) { it.g.visible = false; return; }
    it.g.visible = true;
    it.rMat.U.kA.value = intensity;
    it.bMat.U.kA.value = intensity;

    const rA = opts.radiusA ?? 5.5;
    // Clear raised arena inner stone dais (`top y = 0.44`) cleanly so the summoning ring NEVER intersects the floor!
    it.rA.position.set(fighterPos[0], fighterPos[1] + 0.54, fighterPos[2]);
    it.rA.scale.setScalar(rA + 0.35 * sin(t * 4 + idx));
    it.rA.rotation.y = t * 0.9 + idx;

    it.rB.visible = opts.showRingB !== false;
    it.rB.position.set(beastPos[0], max(0.54, beastPos[1] * 0.02 + 0.54), beastPos[2]);
    it.rB.scale.setScalar(radiusB + 0.5 * sin(t * 3.5 + idx));
    it.rB.rotation.y = -t * 0.8 - idx;

    if (opts.showBeam === false) {
      it.beam.visible = false;
    } else {
      alignSeg(it.beam, V3(fighterPos[0], fighterPos[1] + 7.5, fighterPos[2]), V3(beastPos[0], beastPos[1] + 6.5, beastPos[2]), 0.35 * intensity);
    }
  }

  function hideAll() {
    items.forEach((it) => (it.g.visible = false));
  }

  return { root, setBond, hideAll };
}

// =========================================================================
// 3. SWIRLING 3D DARKNESS TENDRILS MERGING INTO THE BOY'S ARM (Beat 10!)
// =========================================================================
export function createDarkTendrils() {
  const root = grp();
  const N_STRANDS = 8;
  const SEG = 12;
  const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);

  // Pitch-black shadow core with glowing electric-cyan rim (`MAT==30`!)
  const tendrilMat = mat(30, {
    cA: [0.22, 1.15, 3.2],
    kA: 1.0,
    blend: 1,
    code: `{
      float fres = pow(1.0 - clamp(abs(dot(normalize(vN), V)), 0.0, 1.0), 1.35);
      vec3 blk = vec3(0.008, 0.010, 0.025);
      vec3 col = mix(blk, cA * 1.4, fres);
      float a = clamp((0.68 + 0.32 * fres) * kA, 0.0, 0.94);
      oC = vec4(col * a, a);
      return;
    }`,
  });

  const segs = Array.from({ length: N_STRANDS * SEG }, () => {
    const m = new THREE.Mesh(cylGeo, tendrilMat);
    m.layers.set(1);
    m.frustumCulled = false;
    m.renderOrder = 21;
    root.add(m);
    return m;
  });

  function update(t, groundCenter, armWorldPt, intensity = 1.0) {
    if (intensity <= 0.02) { root.visible = false; return; }
    root.visible = true;
    tendrilMat.U.kA.value = intensity;
    const A0 = Array.isArray(groundCenter) ? V3(...groundCenter) : groundCenter;
    const B = Array.isArray(armWorldPt) ? V3(...armWorldPt) : armWorldPt;

    let idx = 0;
    for (let s = 0; s < N_STRANDS; s++) {
      const baseAng = (s / N_STRANDS) * PI * 2;
      let prev = null;
      for (let k = 0; k <= SEG; k++) {
        const u = k / SEG;
        // Spiral inward tightly from the split arena ground right into the boy's arm!
        const rad = (1 - u) * (1 - u) * (6.5 + (s % 3) * 2.2) + 0.35 * sin(u * PI);
        const ang = baseAng + u * 6.5 - t * (3.8 + (s % 2) * 1.2);
        const px = A0.x + (B.x - A0.x) * pow(u, 0.85) + cos(ang) * rad;
        const py = A0.y + (B.y - A0.y) * u + sin(u * PI * 2 + t * 5 + s) * 0.65 * (1 - u * 0.5);
        const pz = A0.z + (B.z - A0.z) * pow(u, 0.85) + sin(ang) * rad;
        const cur = V3(px, py, pz);
        if (prev) {
          const thick = (0.58 * (1 - u * 0.55) + 0.14) * intensity;
          alignSeg(segs[idx++], prev, cur, thick);
        }
        prev = cur;
      }
    }
  }

  function hide() { root.visible = false; }
  hide();
  return { root, update, hide };
}

// =========================================================================
// 4. COLOSSAL 10x COUNTERSTRIKE HYPER-BEAM (Pitch-Black Core + Blinding Blue-Violet Plasma + Shock Cones!)
//    Designed specifically for Beat 13 (0.5x Ultra-Wide Shot!) & Beat 14 (Grazing the Colossal Dragon!)
// =========================================================================
export function createHyperCounterBeam() {
  const root = grp();
  const SEG = 20;
  const SPIRAL_SEG = 26;
  const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
  const ringGeo = new THREE.TorusGeometry(1.0, 0.12, 8, 32);

  // Pitch-black abyssal inner void beam wrapped in blinding electric-cyan & royal-violet plasma!
  const voidCoreMat = mat(10, { cA: [0.02, 0.04, 0.10], kA: 1.0 });
  const hotCoreMat = mat(10, { cA: [2.6, 4.8, 7.5], kA: 1.0 });
  const outerAuraMat = mat(30, {
    cA: [0.45, 1.85, 6.2],
    kA: 1.35,
    blend: 1,
    code: `{
      float f = clamp(abs(dot(normalize(vN), V)), 0.0, 1.0);
      float streak = 0.72 + 0.28 * sin(vO.y * 18.0 - uTime * 36.0);
      float a = pow(f, 0.65) * 0.62 * streak;
      vec3 col = mix(vec3(0.30, 1.65, 5.8), vec3(1.4, 0.65, 4.5), 1.0 - f);
      oC = vec4(col * a * kA, a * 0.24);
      return;
    }`,
  });

  const makeM = (g, m, ord) => {
    const x = new THREE.Mesh(g, m);
    x.layers.set(1);
    x.frustumCulled = false;
    x.renderOrder = ord;
    root.add(x);
    return x;
  };

  const mainVoid = Array.from({ length: SEG }, () => makeM(cylGeo, voidCoreMat, 22));
  const mainOuter = Array.from({ length: SEG }, () => makeM(cylGeo, outerAuraMat, 23));
  const spiralA = Array.from({ length: SPIRAL_SEG }, () => makeM(cylGeo, hotCoreMat, 24));
  const spiralB = Array.from({ length: SPIRAL_SEG }, () => makeM(cylGeo, hotCoreMat, 24));
  const machRings = Array.from({ length: 7 }, () => makeM(ringGeo, outerAuraMat, 24));

  function fire(t, startPt, endPt, { progress = 1.0, intensity = 1.0, thickness = 3.2 } = {}) {
    if (intensity <= 0.02 || progress <= 0.02) { root.visible = false; return; }
    root.visible = true;

    const A = Array.isArray(startPt) ? V3(...startPt) : startPt.clone();
    const Bfull = Array.isArray(endPt) ? V3(...endPt) : endPt.clone();
    const B = A.clone().lerp(Bfull, min(1, progress));
    const axis = B.clone().sub(A);
    const L = max(1.0, axis.length());
    axis.normalize();
    _side.crossVectors(axis, abs(axis.y) > 0.9 ? V3(1, 0, 0) : UP).normalize();
    _up.crossVectors(_side, axis).normalize();

    const pulse = 0.92 + 0.16 * sin(t * 58);
    // Main colossal widening beam (tapers wider like a 10x amplified anime railgun!)
    for (let i = 0; i < SEG; i++) {
      const u0 = i / SEG;
      const u1 = (i + 1) / SEG;
      const p0 = A.clone().lerp(B, u0);
      const p1 = A.clone().lerp(B, u1);
      const w = thickness * (0.45 + 1.25 * pow(u0, 0.65)) * intensity * pulse;
      alignSeg(mainVoid[i], p0, p1, w * 0.42);
      alignSeg(mainOuter[i], p0, p1, w * 1.48);
    }

    // Twin blazing jagged electric helices spiraling around the colossal black-cyan beam!
    [spiralA, spiralB].forEach((arr, si) => {
      let prev = null;
      for (let i = 0; i <= SPIRAL_SEG; i++) {
        const u = i / SPIRAL_SEG;
        const base = A.clone().lerp(B, u);
        const rad = thickness * (0.65 + 1.45 * pow(u, 0.65)) * intensity;
        const ang = u * PI * 9.5 - t * 28.0 + si * PI;
        const p = base.addScaledVector(_side, cos(ang) * rad).addScaledVector(_up, sin(ang) * rad);
        if (prev) alignSeg(arr[i - 1], prev, p, thickness * 0.24 * intensity);
        prev = p;
      }
    });

    // 7 Mach shockwave rings sliding violently along the 10x beam!
    machRings.forEach((rm, ri) => {
      const u = ((ri / machRings.length) + (t * 2.2)) % 1.0;
      if (u > progress) { rm.visible = false; return; }
      rm.visible = true;
      const p = A.clone().lerp(B, u);
      rm.position.copy(p);
      _q.setFromUnitVectors(V3(0, 0, 1), axis);
      rm.quaternion.copy(_q);
      const rad = thickness * (1.2 + 2.8 * pow(u, 0.7)) * intensity;
      rm.scale.set(rad, rad, rad * 0.65);
    });
  }

  function hide() { root.visible = false; }
  hide();
  return { root, fire, hide };
}
