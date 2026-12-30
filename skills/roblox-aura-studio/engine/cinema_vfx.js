// cinema_vfx.js — Pure 3D Volumetric Dragon Blue Lightning Breath & Golden Aura Shockwave VFX for Aura WebGL2
// 100% pure 3D HDR volumetric geometry (ZERO 2D pixel stickers, ZERO black-smoke fire!).
// Layer 1 meshes never cast shadows and trigger Aura's 4-level Gaussian HDR Bloom automatically!
import { THREE, V3, mat, grp } from "./gl.js";

const { sin, cos, PI } = Math;

// Deterministic fast hash for per-frame 24fps lightning crackle (100% pure function of time!)
const hash = (x) => {
  const s = sin(x * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
};

/**
 * Create a dramatic 3D Volumetric Jagged Blue Lightning Beam with:
 *   - Blinding white-cyan HDR inner core bolt (18 jagged 3D segments)
 *   - Electric sapphire-blue glowing outer plasma sheath
 *   - 6 branching jagged secondary lightning forks crackling outward every frame
 *   - Glowing mouth charge plasma sphere + impact target plasma core!
 */
export function createBlueLightning() {
  const root = grp();
  const SEG = 18;
  const FORKS = 6;
  const FORK_SEG = 5;

  const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  const sphGeo = new THREE.SphereGeometry(1, 12, 10);

  // HDR emissive core (`MAT==10`) + translucent volumetric electric plasma sheath (`MAT==30`)!
  const coreMat = mat(10, { cA: [2.4, 4.4, 6.8], kA: 1.0 });
  const glowMat = mat(30, {
    cA: [0.35, 1.55, 5.4],
    kA: 1.15,
    blend: 1,
    code: `{
      float f = clamp(abs(dot(normalize(vN), V)), 0.0, 1.0);
      float a = pow(f, 0.7) * 0.55;
      oC = vec4(cA * kA * a, a * 0.22);
      return;
    }`,
  });
  const forkMat = mat(10, { cA: [1.1, 2.8, 6.2], kA: 1.0 });

  const makeSegMesh = (m) => {
    const x = new THREE.Mesh(cylGeo, m);
    x.frustumCulled = false;
    x.layers.set(1);
    x.renderOrder = 22;
    root.add(x);
    return x;
  };

  const coreSegs = Array.from({ length: SEG }, () => makeSegMesh(coreMat));
  const glowSegs = Array.from({ length: SEG }, () => makeSegMesh(glowMat));
  const forkSegs = Array.from({ length: FORKS * FORK_SEG }, () => makeSegMesh(forkMat));

  const mouthOrb = new THREE.Mesh(sphGeo, coreMat);
  mouthOrb.layers.set(1);
  mouthOrb.frustumCulled = false;
  mouthOrb.renderOrder = 23;
  const mouthHalo = new THREE.Mesh(sphGeo, glowMat);
  mouthHalo.layers.set(1);
  mouthHalo.frustumCulled = false;
  mouthHalo.renderOrder = 21;
  const hitOrb = new THREE.Mesh(sphGeo, coreMat);
  hitOrb.layers.set(1);
  hitOrb.frustumCulled = false;
  hitOrb.renderOrder = 23;
  root.add(mouthOrb, mouthHalo, hitOrb);

  const UP = V3(0, 1, 0);
  const _dir = V3();
  const _mid = V3();
  const _side = V3();
  const _up = V3();
  const _q = new THREE.Quaternion();

  const placeSeg = (mesh, a, b, rad) => {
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
    mesh.scale.set(rad, L * 1.04, rad);
  };

  function hide() {
    root.visible = false;
  }

  /**
   * Render a live crackling 3D Blue Lightning Bolt from `startPt` (Dragon mouth) to `endPt` (ground/hero)!
   * `progress` (0..1) lets the bolt shoot forward smoothly on launch, and `intensity` (0..1) controls thickness & glow.
   */
  function strike(t, startPt, endPt, { progress = 1.0, intensity = 1.0, thickness = 0.62, jitter = 2.6 } = {}) {
    if (intensity <= 0.01 || progress <= 0.01) {
      root.visible = false;
      return;
    }
    root.visible = true;

    const A = Array.isArray(startPt) ? V3(...startPt) : startPt.clone();
    const Bfull = Array.isArray(endPt) ? V3(...endPt) : endPt.clone();
    const B = A.clone().lerp(Bfull, Math.min(1, progress));

    const axis = B.clone().sub(A);
    const totalLen = Math.max(0.5, axis.length());
    axis.normalize();
    _side.crossVectors(axis, Math.abs(axis.y) > 0.9 ? V3(1, 0, 0) : UP).normalize();
    _up.crossVectors(_side, axis).normalize();

    // Quantize lightning seed at 24fps so arcs snap crisply like real electricity!
    const fSeed = Math.floor(t * 24) * 19.37;
    const pts = [];
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG;
      const p = A.clone().lerp(B, u);
      // Taper jagged displacement cleanly to 0 at start & end anchor points
      const env = sin(u * PI);
      const jx = (hash(fSeed + i * 7.1) - 0.5) * 2.0 * jitter * env;
      const jy = (hash(fSeed + i * 13.7 + 5.2) - 0.5) * 2.0 * jitter * env;
      p.addScaledVector(_side, jx).addScaledVector(_up, jy);
      pts.push(p);
    }

    const rCore = thickness * 0.48 * intensity;
    const rGlow = thickness * 1.35 * intensity;
    for (let i = 0; i < SEG; i++) {
      const tap = 1.15 - 0.35 * (i / SEG);
      placeSeg(coreSegs[i], pts[i], pts[i + 1], rCore * tap);
      placeSeg(glowSegs[i], pts[i], pts[i + 1], rGlow * tap);
    }

    // Mouth plasma orb + halo + impact point orb
    const pulse = 0.85 + 0.3 * sin(t * 65);
    mouthOrb.position.copy(A);
    mouthOrb.scale.setScalar(thickness * 2.1 * intensity * pulse);
    mouthHalo.position.copy(A);
    mouthHalo.scale.setScalar(thickness * 4.4 * intensity * pulse);
    hitOrb.position.copy(B);
    hitOrb.scale.setScalar(thickness * 2.4 * intensity * pulse);

    // 6 branching jagged secondary electric forks radiating outward!
    let fi = 0;
    for (let k = 0; k < FORKS; k++) {
      const anchorIdx = Math.min(SEG - 2, Math.max(2, Math.floor(((k + 0.5) / FORKS) * SEG)));
      let cur = pts[anchorIdx].clone();
      const ang = hash(fSeed + k * 31.4) * PI * 2;
      const fDir = axis
        .clone()
        .multiplyScalar(0.55)
        .addScaledVector(_side, cos(ang) * 0.85)
        .addScaledVector(_up, sin(ang) * 0.85)
        .normalize();
      const stepL = (totalLen * 0.055) * (0.7 + 0.6 * hash(fSeed + k * 11.3));
      for (let s = 0; s < FORK_SEG; s++) {
        const nxt = cur
          .clone()
          .addScaledVector(fDir, stepL)
          .addScaledVector(_side, (hash(fSeed + k * 53 + s * 9.1) - 0.5) * jitter * 0.75)
          .addScaledVector(_up, (hash(fSeed + k * 71 + s * 17.3) - 0.5) * jitter * 0.75);
        placeSeg(forkSegs[fi++], cur, nxt, rCore * (0.62 - s * 0.1));
        cur = nxt;
      }
    }
  }

  hide();
  return { root, strike, hide };
}
