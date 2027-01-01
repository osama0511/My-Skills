// vfx_core.js — Pure 3D GLSL3 Procedural VFX Toolkit for Roblox Aura Studio (V8.5)
// 100% original clean-room shaders & geometry helpers engineered natively for Aura's
// Monte-Carlo WebGL2 + ACES + 4-level HDR Bloom pipeline (ZERO 2D pixel stickers!).
import { THREE, V3, mat, grp } from "./gl.js";

const { sin, cos, PI, abs, max, min, pow, sqrt, floor } = Math;
export const TAU = PI * 2;
export const UP = V3(0, 1, 0);

// ---- Deterministic Math, Envelopes & PRNG (pure functions of time `t` for slow-mo & chunked renders!)
export const clamp = (x, a = 0, b = 1) => max(a, min(b, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (x) => { const c = clamp(x); return c * c * (3 - 2 * c); };
export const easeOutCubic = (x) => 1 - pow(1 - clamp(x), 3);
export const easeOutQuart = (x) => 1 - pow(1 - clamp(x), 4);
export const easeOutExpo = (x) => { const c = clamp(x); return c >= 1 ? 1 : 1 - pow(2, -10 * c); };
export const easeInCubic = (x) => pow(clamp(x), 3);
export const bell = (x) => { const c = clamp(x); return sin(c * PI); };
export const fade = (t, in0, in1, out0, out1) =>
  smooth((t - in0) / max(1e-4, in1 - in0)) * (1 - smooth((t - out0) / max(1e-4, out1 - out0)));

export const polarXZ = (ang, rad, y = 0) => V3(cos(ang) * rad, y, sin(ang) * rad);
export const arcBezier = (A, C, B, u) => {
  const s = 1 - u;
  return V3(
    s * s * A.x + 2 * s * u * C.x + u * u * B.x,
    s * s * A.y + 2 * s * u * C.y + u * u * B.y,
    s * s * A.z + 2 * s * u * C.z + u * u * B.z
  );
};

export function makeRng(seed = 1337) {
  let s = (Math.floor(seed) >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const hash11 = (x) => {
  const s = sin(x * 127.1 + 311.7) * 43758.5453123;
  return s - floor(s);
};
export const sRand = (x) => hash11(x) * 2 - 1;

// ---- ERR-21 Automatic Floor/Dais Clearance Guardrail
export const safeFloorY = (floorY = 0, lift = 0.16) => (Number.isFinite(floorY) ? floorY : 0) + lift;

// ---- White-Hot Preserving HDR Recolor (recolors midtones/edges while keeping incandescent cores white-hot!)
export function toRgb3(col, fallback = [1, 1, 1]) {
  if (!col) return fallback.slice();
  if (Array.isArray(col)) return [col[0], col[1], col[2]];
  if (col.isColor) return [col.r, col.g, col.b];
  const c = new THREE.Color(col);
  return [c.r, c.g, c.b];
}

export function fxTintRgb(baseRgb, tintCol, tintAmount = 0) {
  if (!tintCol || tintAmount <= 0.001) return baseRgb.slice();
  const t = toRgb3(tintCol);
  const hi = max(baseRgb[0], baseRgb[1], baseRgb[2]);
  const lo = min(baseRgb[0], baseRgb[1], baseRgb[2]);
  const satK = clamp(lo / max(hi, 1e-4), 0, 1);
  return [0, 1, 2].map((i) => lerp(baseRgb[i], lerp(t[i] * hi, hi, satK), clamp(tintAmount)));
}

export const GLSL_FX_TINT = `
vec3 fxTint(vec3 col, vec3 tintRgb, float amt) {
  if (amt <= 0.001) return col;
  float hi = max(col.r, max(col.g, col.b));
  float lo = min(col.r, min(col.g, col.b));
  float satK = clamp(lo / max(hi, 0.0001), 0.0, 1.0);
  return mix(col, mix(tintRgb * hi, vec3(hi), satK), clamp(amt, 0.0, 1.0));
}
vec3 fxFog(vec3 col) {
  float d = length(vP - cameraPosition);
  float tr = exp(-d * max(uFogD, 0.0008) * 0.85);
  return mix(uFogC * 0.45, col, tr);
}
`;

// ---- Zero-Alloc Segment & Transform Placement Helpers
const _dir = V3();
const _mid = V3();
const _q = new THREE.Quaternion();

export function placeSeg(mesh, a, b, radX, radZ = radX) {
  _dir.subVectors(b, a);
  const L = _dir.length();
  if (L < 1e-4 || radX <= 1e-4) {
    mesh.visible = false;
    return;
  }
  mesh.visible = true;
  _mid.addVectors(a, b).multiplyScalar(0.5);
  mesh.position.copy(_mid);
  _q.setFromUnitVectors(UP, _dir.multiplyScalar(1 / L));
  mesh.quaternion.copy(_q);
  mesh.scale.set(radX, L * 1.04, radZ);
}

export function orientToCam(mesh, cam) {
  if (!cam) return;
  if (cam.p) mesh.lookAt(cam.p);
  else if (cam.pos) mesh.lookAt(cam.pos);
  else if (cam.isCamera) mesh.quaternion.copy(cam.quaternion);
}

export function toVec3(p, fallback = [0, 0, 0]) {
  if (!p) return V3(...fallback);
  if (p.isVector3) return p.clone();
  return V3(p[0] ?? 0, p[1] ?? 0, p[2] ?? 0);
}

export function makeVfxMesh(geo, material, parent, order = 21, castShadow = false) {
  const m = new THREE.Mesh(geo, material);
  m.frustumCulled = false;
  m.layers.set(castShadow ? 0 : 1);
  m.renderOrder = order;
  if (parent) parent.add(m);
  return m;
}

// ---- Geometry UV -> `col` Attribute Bridge (aura/gl.js VS passes `col` -> `vC`, not `uv`!)
export function withUVCol(geo) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const col = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const u = uv ? uv.getX(i) : 0.5;
    const v = uv ? uv.getY(i) : 0.5;
    col.set([u, v, 0, 1], i * 4);
  }
  geo.setAttribute("col", new THREE.BufferAttribute(col, 4));
  return geo;
}

// ---- Custom Procedural 3D Geometries (Cached Once Per Runtime)
function buildCrescentGeo(arcAngle = PI * 0.88, innerR = 0.42, outerR = 1.0, segU = 40) {
  const pos = [], nrm = [], col = [], idx = [];
  for (let i = 0; i <= segU; i++) {
    const u = i / segU;
    const ang = -arcAngle * 0.5 + u * arcAngle;
    const taper = pow(sin(u * PI), 0.55);
    const w = lerp(0.06, outerR - innerR, taper);
    const rOut = outerR;
    const rIn = outerR - w;
    // Slight 3D helical twist & bevel rise along the crescent blade so it reads from EVERY camera angle!
    const yOut = sin(u * PI) * 0.08;
    const yIn = -sin(u * PI) * 0.04;
    const ca = cos(ang), sa = sin(ang);
    pos.push(ca * rIn, yIn, sa * rIn);
    nrm.push(0, 1, 0);
    col.push(u, 0, taper, 1);
    pos.push(ca * rOut, yOut, sa * rOut);
    nrm.push(0, 1, 0);
    col.push(u, 1, taper, 1);
    if (i < segU) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute("col", new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function buildBasaltPrismGeo() {
  // Asymmetric 5-sided tilted rock spike (origin at base y=0, tip at y=1)
  const g = new THREE.CylinderGeometry(0.42, 0.92, 1.0, 5, 2, false);
  g.translate(0, 0.5, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const jitter = 0.84 + 0.30 * hash11(i * 13.7 + x * 5.1 + z * 7.3);
    const lean = y * 0.28;
    p.setXYZ(i, x * jitter + lean, y, z * jitter);
  }
  g.computeVertexNormals();
  return withUVCol(g);
}

function buildCrystalShardGeo() {
  // Faceted hexagonal crystal lance (base at y=0, sharp tip at y=1)
  const g = new THREE.ConeGeometry(0.32, 1.0, 6, 2);
  g.translate(0, 0.5, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const swell = y < 0.35 ? 0.72 + y * 1.15 : 1.0;
    p.setXYZ(i, x * swell, y, z * swell);
  }
  g.computeVertexNormals();
  return withUVCol(g);
}

function buildSlabGeo() {
  // Heavy polygonal stone slab for Domino Slam (hinge along local -Z edge, extends +Z)
  const g = new THREE.BoxGeometry(1.0, 0.26, 1.15, 2, 1, 2);
  g.translate(0, 0.13, 0.55);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const j = (hash11(i * 19.3 + x * 3.7 + z * 5.9) - 0.5) * 0.12;
    p.setXYZ(i, x + j, y + (y > 0.1 ? j * 0.25 : 0), z + j * 0.7);
  }
  g.computeVertexNormals();
  return withUVCol(g);
}

let _geos = null;
export function getVfxGeos() {
  if (_geos) return _geos;
  const ring = new THREE.RingGeometry(0.72, 1.0, 48);
  ring.rotateX(-PI / 2);
  const disc = new THREE.PlaneGeometry(2, 2);
  disc.rotateX(-PI / 2);
  const quad = new THREE.PlaneGeometry(2, 2);
  const coneUp = new THREE.CylinderGeometry(0.95, 0.18, 1.0, 14, 4, true);
  coneUp.translate(0, 0.5, 0);
  const coin = new THREE.CylinderGeometry(0.5, 0.5, 0.14, 12);
  _geos = {
    cyl: withUVCol(new THREE.CylinderGeometry(1, 1, 1, 8, 1, true)),
    cylSolid: withUVCol(new THREE.CylinderGeometry(1, 1, 1, 8, 1, false)),
    coneUp: withUVCol(coneUp),
    sph: withUVCol(new THREE.SphereGeometry(1, 18, 14)),
    sphLow: withUVCol(new THREE.SphereGeometry(1, 10, 8)),
    octa: withUVCol(new THREE.OctahedronGeometry(1, 0)),
    torus: withUVCol(new THREE.TorusGeometry(1, 0.08, 8, 40)),
    ring: withUVCol(ring),
    disc: withUVCol(disc),
    quad: withUVCol(quad),
    coin: withUVCol(coin),
    crescent: buildCrescentGeo(PI * 1.12, 0.44, 1.0, 48),
    crescentThin: buildCrescentGeo(PI * 1.06, 0.78, 1.03, 48),
    basalt: buildBasaltPrismGeo(),
    shard: buildCrystalShardGeo(),
    slab: buildSlabGeo(),
  };
  return _geos;
}

// =========================================================================
// REUSABLE PURE-3D GLSL3 SHADER FACTORIES (Aura HDR Bloom + White-Hot Tint!)
// =========================================================================

// 1. Blinding HDR Plasma Core (`MAT==10`)
export function makeCoreMat(rgb = [3.5, 4.2, 5.5], energy = 1.0) {
  return mat(10, { cA: rgb, kA: energy });
}

// 2. Radial Soft Glow / Anamorphic Star-Cross Flash (`MAT==30`)
//    uF = [starAmt, alpha, energy, tintAmount], cA = baseColor, cB = tintColor
export function makeSoftFlashMat(rgb = [3.2, 2.2, 0.9]) {
  return mat(30, {
    vc: 1,
    blend: 1,
    cA: rgb,
    cB: [1, 1, 1],
    uF: [0.65, 1.0, 2.4, 0.0],
    pre: GLSL_FX_TINT,
    code: `{
      vec2 p = vC.xy * 2.0 - 1.0;
      float r = length(p);
      if (r > 1.0) discard;
      float core = pow(max(0.0, 1.0 - r), 2.8);
      float hot = exp(-r * r * 14.0);
      vec2 h = abs(p);
      float crossS = max(0.0, 1.0 - r) * (pow(max(0.0, 1.0 - min(h.x, h.y)), 18.0));
      float a = clamp((core + crossS * uF.x + hot * 0.9) * uF.y, 0.0, 1.0);
      if (a < 0.005) discard;
      vec3 col = mix(cA, vec3(3.6, 3.6, 3.6), hot * 0.65);
      col = fxTint(col, cB, uF.w) * uF.z;
      oC = vec4(col * a, a * 0.25);
      return;
    }`,
  });
}

// 3. Sweeping Anime / Beast Energy Ribbon (Razor-Core + Translucent Corona matching Aura cinema_vfx.js!)
//    uE = [tailU, headU, fiberMode(0=kineticBlade,1=clawScars), energy]
//    uF = [opacity, dissolve, scrollSpeed, tintAmount]
//    cA = outer/mid color, cB = tintColor, uDk.xyz = inner/hot accent
export function makeSweepRibbonMat(rgbOuter = [0.16, 0.34, 1.65], rgbHot = [0.55, 1.85, 3.8]) {
  return mat(30, {
    vc: 1,
    blend: 1,
    cA: rgbOuter,
    cB: [1, 1, 1],
    uF: [1.0, 0.0, 6.0, 0.0],
    uE: [0.0, 1.0, 0.0, 1.45],
    uDk: [rgbHot[0], rgbHot[1], rgbHot[2], 1.0],
    pre: GLSL_FX_TINT,
    code: `{
      float u = vC.x;
      float v = vC.y;
      float tailU = uE.x;
      float headU = uE.y;
      if (headU <= tailU + 0.001) discard;
      float win = smoothstep(tailU - 0.04, tailU + 0.09, u) * (1.0 - smoothstep(headU - 0.05, headU + 0.02, u));
      if (win < 0.004) discard;
      float n1 = fbm2(vec2(u * 12.0 - uTime * uF.z, v * 5.0));
      float n2 = fbm2(vec2(u * 26.0 - uTime * uF.z * 1.5, v * 10.0 + n1 * 1.8));
      float edgeMask;
      vec3 col;
      if (uE.z > 0.5) {
        // Razor air-rending beast claw scars (thin glowing core + wispy dark-crimson corona)
        float cDist = abs(v * 2.0 - 1.0);
        float d = cDist + (n1 - 0.48) * 0.52;
        float fib = pow(abs(sin(v * 46.0 + n1 * 6.0 + u * 13.0)), 8.0);
        edgeMask = (1.0 - smoothstep(0.18, 0.88, d)) * smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.86, 1.0, u));
        col = mix(cA, uDk.xyz, clamp(0.45 * fib + 0.58 * (1.0 - smoothstep(0.04, 0.36, d)), 0.0, 1.0));
        col = mix(col, vec3(2.8, 2.3, 1.7), 1.0 - smoothstep(0.0, 0.11, d));
      } else {
        // Sleek 3D kinetic blade wave: wispy outer wake -> saturated mid edge -> razor-thin 12% white-blue core!
        float torn = smoothstep(0.18, 0.62, v + (n1 - 0.48) * 0.48);
        float lead = smoothstep(0.76, 0.96, v);
        float tipCut = 1.0 - smoothstep(0.95, 1.0, v);
        edgeMask = torn * tipCut * (0.36 + 0.64 * n2);
        col = mix(cA, uDk.xyz, smoothstep(0.35, 0.82, v + (n2 - 0.5) * 0.25));
        col = mix(col, vec3(3.0, 3.4, 4.2), pow(lead, 2.8) * (0.75 + 0.25 * n1));
      }
      if (uF.y > 0.001) {
        float cut = uF.y * 1.15 - 0.06;
        edgeMask *= smoothstep(cut, cut + 0.14, n2 * 0.75 + v * 0.35);
      }
      float a = clamp(edgeMask * win * uF.x, 0.0, 0.92);
      if (a < 0.008) discard;
      col = fxFog(fxTint(col, cB, uF.w) * uE.w);
      oC = vec4(col * a, a * 0.30);
      return;
    }`,
  });
}

// 4. 3D Volumetric Rolling Fireball / Explosion / Smoke Plume Sphere (`MAT==30`)
//    uF = [heat(0=smoke..1=blazing), opacity, dissolve, tintAmount]
//    cA = midFireColor, cB = tintColor, uDk.xyz = darkSmokeColor
export function makeFireballMat(rgbFire = [2.2, 0.34, 0.03], rgbSmoke = [0.09, 0.07, 0.07]) {
  return mat(30, {
    vc: 1,
    blend: 1,
    cA: rgbFire,
    cB: [1, 1, 1],
    uF: [1.0, 1.0, 0.0, 0.0],
    uDk: [rgbSmoke[0], rgbSmoke[1], rgbSmoke[2], 1.0],
    pre: GLSL_FX_TINT,
    code: `{
      vec3 N = normalize(vN);
      float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
      float n1 = fbm(vO * 2.8 + vec3(0.0, -uTime * 3.8, uTime * 1.2));
      float n2 = fbm(vO * 6.4 + vec3(n1 * 2.4, -uTime * 6.8, 0.0));
      float billow = clamp(n1 * 0.56 + n2 * 0.44, 0.0, 1.0);
      // Deep fiery folds (smoke troughs vs glowing orange/gold ridges — ACES-safe rich saturation!)
      float heatVal = clamp(uF.x * pow(billow, 1.35) * (0.45 + 0.85 * ndv), 0.0, 1.35);
      vec3 hotCore = vec3(2.85, 1.55, 0.24);
      vec3 fireCol = mix(uDk.xyz * (0.45 + 0.75 * billow), cA, smoothstep(0.16, 0.58, heatVal));
      fireCol = mix(fireCol, hotCore, smoothstep(0.68, 1.12, heatVal));
      fireCol = fxTint(fireCol, cB, uF.w);
      float cut = uF.z * 1.08;
      float erode = smoothstep(cut - 0.04, cut + 0.18, billow * (0.48 + 0.72 * ndv));
      float a = clamp(pow(ndv, 0.55) * erode * uF.y, 0.0, 0.96);
      if (a < 0.01) discard;
      float alphaOut = mix(a * 0.92, a * 0.58, clamp(heatVal, 0.0, 1.0));
      oC = vec4(fireCol * a, alphaOut);
      return;
    }`,
  });
}

// 5. Procedural 3D Ground Field / Decal Disc (`MAT==30` — cracks, runes, AoE telegraphs, corrosive/frost pools!)
//    uF = [phaseOrReveal(0..1), flashOrHeat(0..1), opacity, tintAmount]
//    uE = [mode(0=cracks,1=runes,2=telegraph,3=pool), subShape(0=circle,1=cone,2=line,3=ring), paramA, spin]
//    cA = primaryColor, cB = tintColor, uDk.xyz = secondary/darkColor
export function makeGroundFieldMat(mode = 0, rgbA = [3.4, 1.35, 0.2], rgbB = [0.04, 0.03, 0.03]) {
  return mat(30, {
    vc: 1,
    blend: 1,
    cA: rgbA,
    cB: [1, 1, 1],
    uF: [1.0, 1.0, 1.0, 0.0],
    uE: [mode, 0.0, 0.5, 0.0],
    uDk: [rgbB[0], rgbB[1], rgbB[2], 1.0],
    pre: GLSL_FX_TINT,
    code: `{
      vec2 p = vC.xy * 2.0 - 1.0;
      float cs = cos(uE.w), sn = sin(uE.w);
      vec2 pr = mat2(cs, -sn, sn, cs) * p;
      float r = length(pr);
      float ang = atan(pr.y, pr.x + 1e-5);
      float reveal = clamp(uF.x, 0.0, 1.0);
      float heat = clamp(uF.y, 0.0, 2.0);
      float op = clamp(uF.z, 0.0, 1.0);
      if (op < 0.005) discard;
      vec3 outRgb = vec3(0.0);
      float outA = 0.0;

      if (uE.x < 0.5) {
        // MODE 0: Radial ground cracks + scorch crater + bright wavefront
        if (r > 1.0) discard;
        float n = fbm2(pr * 4.5 + 3.1);
        float open = smoothstep(r - 0.08, r + 0.04, reveal * 1.06);
        float spokes = abs(sin(ang * 6.0 + n * 4.8));
        float crack = pow(1.0 - spokes, 14.0) * smoothstep(1.0, 0.15, r) * open;
        float subSpokes = abs(sin(ang * 13.0 - n * 6.2));
        crack += pow(1.0 - subSpokes, 18.0) * smoothstep(0.92, 0.25, r) * open * 0.65;
        float front = exp(-28.0 * abs(r - reveal * 0.92)) * (1.0 - smoothstep(0.85, 1.0, reveal));
        float scorch = smoothstep(0.95, 0.18, r + (n - 0.5) * 0.25) * open * 0.72;
        vec3 hotC = fxTint(mix(cA, vec3(4.0, 3.6, 2.2), clamp(crack * 0.75 + front, 0.0, 1.0)), cB, uF.w);
        outRgb = uDk.xyz * scorch + hotC * (crack * heat * 1.85 + front * heat * 0.9);
        outA = clamp(max(scorch * 0.75, crack * 0.85 + front * 0.5), 0.0, 0.92) * op;
      } else if (uE.x < 1.5) {
        // MODE 1: Fine Engraved Arcane / Champion Rune Seal (razor crisp lines, ZERO blown-out neon flood!)
        if (r > 1.0) discard;
        float n = fbm2(pr * 5.0 + 1.3);
        float ring1 = exp(-260.0 * pow(r - 0.93, 2.0));
        float ring2 = exp(-280.0 * pow(r - 0.68, 2.0));
        float ring3 = exp(-240.0 * pow(r - 0.38, 2.0));
        float teeth = step(0.36, abs(fract(ang * 12.0 / 6.283185 + uTime * 0.22) - 0.5));
        float band = smoothstep(0.72, 0.74, r) * (1.0 - smoothstep(0.86, 0.88, r)) * (1.0 - teeth) * 0.55;
        float star6 = exp(-68.0 * abs(r - (0.52 + 0.14 * cos(ang * 6.0))));
        float lines = clamp(ring1 + ring2 * 0.85 + ring3 * 0.65 + band + star6 * 0.80, 0.0, 1.25);
        float stoneWash = smoothstep(0.96, 0.20, r) * (0.04 + 0.03 * n);
        vec3 c1 = fxTint(cA, cB, uF.w);
        vec3 c2 = fxTint(uDk.xyz, cB, uF.w);
        outRgb = fxFog(mix(c2, c1, clamp(ring1 + band + star6, 0.0, 1.0)) * (lines * 0.92 + stoneWash) * heat);
        outA = clamp((lines * 0.72 + stoneWash) * op, 0.0, 0.86);
      } else if (uE.x < 2.5) {
        // MODE 2: Diegetic Ancient Runic Ground Warning Seal (charred stone + glowing ember runes, ZERO arcade UI HUD!)
        float shape = uE.y;
        float d = 1.0 - r;
        float uProg = r;
        float ornament = 0.0;
        float n = fbm2(pr * 6.5 + vec2(uTime * 0.2, -uTime * 0.15));
        if (shape < 0.5) {
          // Circle: ancient carved rune glyphs + crackling ember spokes + compass sigil
          float runeGlyph = abs(fract((ang + uTime * 0.28) * 14.0 / 3.14159265) - 0.5);
          ornament = step(0.81, r) * step(r, 0.91) * step(runeGlyph, 0.11) * (0.65 + 0.35 * n);
          float spokes = pow(1.0 - abs(sin(ang * 6.0 + n * 1.4)), 22.0) * smoothstep(0.90, 0.22, r);
          ornament += spokes * 0.75 + exp(-180.0 * pow(r - 0.45, 2.0)) * 0.55;
        } else if (shape < 1.5) {
          // Cone: scorched ember fan with carved boundary arc
          vec2 q = vec2(vC.x, pr.y);
          float qAng = abs(atan(q.y, q.x + 1e-5));
          uProg = length(q);
          float halfA = max(0.2, uE.z);
          d = min(1.0 - uProg, (halfA - qAng) * max(uProg, 0.05));
          ornament = step(0.84, uProg) * step(uProg, 0.92) * step(abs(fract(qAng * 16.0) - 0.5), 0.11);
          ornament += pow(1.0 - abs(sin(qAng * 10.0 + n * 1.6)), 20.0) * smoothstep(0.92, 0.15, uProg) * 0.55;
        } else if (shape < 2.5) {
          // Line: ancient fissure lane with advancing ember chevrons
          float hw = max(0.14, uE.z);
          uProg = vC.x;
          d = min(min(vC.x, 1.0 - vC.x), hw - abs(pr.y));
          float chev = abs(fract(vC.x * 5.5 - reveal * 2.0 + abs(pr.y) * 0.8) - 0.5);
          ornament = step(chev, 0.06) * step(abs(pr.y), hw * 0.68) * 0.75;
        } else {
          // Ring: outer/inner carved ember circle
          float inn = clamp(uE.z, 0.2, 0.75);
          d = min(1.0 - r, r - inn);
          uProg = clamp((r - inn) / max(0.05, 1.0 - inn), 0.0, 1.0);
          float teeth = abs(fract((ang - uTime * 0.35) * 14.0 / 3.14159265) - 0.5);
          ornament = step(0.85, r) * step(r, 0.93) * step(teeth, 0.10);
        }
        if (d < 0.0) discard;
        float edge = exp(-52.0 * d);
        float rim = exp(-120.0 * abs(d - 0.065));
        float fill = smoothstep(uProg - 0.04, uProg + 0.01, reveal) * (0.35 + 0.65 * n);
        float front = exp(-36.0 * abs(uProg - reveal)) * step(0.01, reveal);
        float flash = heat;
        float scorch = smoothstep(0.0, 0.12, d) * (0.32 + 0.28 * n);
        float lines = clamp(edge + 0.55 * rim + 0.85 * ornament, 0.0, 1.35);
        vec3 baseCol = fxTint(cA, cB, uF.w);
        vec3 hiCol = fxTint(vec3(2.4, 1.05, 0.22), cB, uF.w * 0.5);
        outRgb = fxFog(uDk.xyz * scorch + baseCol * (0.18 + 0.36 * fill) + hiCol * (lines * 0.72 + front * 1.1 + flash * 0.65));
        outA = clamp((scorch * 0.45 + 0.22 * fill + lines * 0.62 + front * 0.58 + flash * 0.45) * op, 0.0, 0.86);
      } else {
        // MODE 3: Translucent Frost Ferns / Alchemical Acid / Abyssal Ink Pool (zero bright white pancake!)
        if (r > 1.0) discard;
        float n = fbm2(pr * 5.2 + vec2(uTime * 0.35, -uTime * 0.28));
        float n2 = fbm2(pr * 11.5 - vec2(uTime * 0.2, uTime * 0.4));
        float radial = 1.0 - r + (n - 0.48) * 0.58;
        float mask = smoothstep(0.12, 0.42, radial * reveal * 1.22) * smoothstep(1.0, 0.74, r);
        if (mask < 0.01) discard;
        float veins = pow(n2, 2.2) * 0.85;
        float rim = 1.0 - smoothstep(0.0, 0.20, abs(radial - 0.24));
        vec3 cMain = fxFog(fxTint(mix(uDk.xyz, cA, clamp(0.18 + 0.55 * veins + rim * 0.65, 0.0, 1.0)), cB, uF.w));
        outRgb = cMain * heat * mask;
        outA = clamp(mask * (0.48 + 0.38 * veins + 0.22 * rim) * op, 0.0, 0.88);
      }
      if (outA < 0.006) discard;
      oC = vec4(outRgb, outA);
      return;
    }`,
  });
}

// 6. Translucent Strained Crystal / Ice / Amber Material (`MAT==30`)
//    uF = [strainBands(0..1), opacity, dissolve, tintAmount]
//    cA = innerGlowColor, cB = tintColor, uDk.xyz = deepBodyColor
export function makeCrystalShellMat(rgbInner = [0.65, 2.5, 4.2], rgbDeep = [0.12, 0.38, 0.68]) {
  return mat(30, {
    vc: 1,
    blend: 1,
    cA: rgbInner,
    cB: [1, 1, 1],
    uF: [0.85, 0.92, 0.0, 0.0],
    uDk: [rgbDeep[0], rgbDeep[1], rgbDeep[2], 1.0],
    pre: GLSL_FX_TINT,
    code: `{
      vec3 N = normalize(vN);
      float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
      float fres = pow(1.0 - ndv, 2.2);
      float n = fbm(vO * 4.5 + 1.7);
      if (uF.z > 0.001 && n < uF.z * 1.05) discard;
      // Internal iridescent/bright strain rings along the crystal body
      float bands = pow(0.5 + 0.5 * sin(vO.y * 22.0 + n * 4.0 - uTime * 5.0), 4.0) * uF.x;
      float spec = pow(clamp(dot(reflect(-V, N), normalize(vec3(-0.5, 0.7, 0.5))), 0.0, 1.0), 24.0);
      vec3 col = mix(uDk.xyz, cA, 0.28 + 0.72 * fres + 0.45 * bands) + vec3(2.8, 3.2, 3.8) * (spec * 0.85 + fres * bands * 0.55);
      col = fxTint(col, cB, uF.w);
      float a = clamp((0.36 + 0.64 * fres + bands * 0.28) * uF.y, 0.0, 0.96);
      oC = vec4(col * a, a * 0.68);
      return;
    }`,
  });
}

// 7. Abyssal Void / Shadow Ink Core + Electric/Violet Rim (`MAT==30` — matches forbidden_vfx.js DarkTendrils!)
//    uF = [rimEnergy, opacity, dissolve, tintAmount]
export function makeAbyssVoidMat(rgbRim = [0.75, 0.32, 2.2]) {
  return mat(30, {
    vc: 1,
    blend: 1,
    cA: rgbRim,
    cB: [1, 1, 1],
    uF: [1.15, 0.94, 0.0, 0.0],
    pre: GLSL_FX_TINT,
    code: `{
      vec3 N = normalize(vN);
      float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
      float fres = pow(1.0 - ndv, 1.75);
      float n = fbm(vO * 4.4 + vec3(0.0, -uTime * 2.6, uTime * 1.5));
      if (uF.z > 0.001 && n < uF.z * 1.05) discard;
      vec3 ink = vec3(0.005, 0.004, 0.014);
      vec3 rimC = fxTint(cA, cB, uF.w) * uF.x;
      vec3 col = fxFog(mix(ink, rimC, clamp(fres * (0.45 + 0.75 * n), 0.0, 1.0)));
      float a = clamp((0.76 + 0.24 * fres) * (0.55 + 0.45 * n) * uF.y, 0.0, 0.96);
      oC = vec4(col * a, a);
      return;
    }`,
  });
}

// 8. Solid PBR Rock / Slab / Debris / Gold Coin / Forged Hero Blade (`MAT==9` / `MAT==5` — real Aura soft shadows & GI!)
export function makeSolidRockMat(rgbBase = [0.22, 0.19, 0.18], rough = 0.85) {
  return mat(9, { cA: rgbBase, kA: rough, kB: 0.15, kC: 2.8 });
}

export function makeGoldMetalMat(rgb = [1.0, 0.76, 0.24], rough = 0.22) {
  return mat(5, { cA: rgb, kA: rough, kC: 2.0 });
}

/**
 * Forged 3D Dark-Steel & Gold Hero Sword (`createHeroBlade`) — attaches cleanly to `N.arm[1].hand`
 * so `crescent_slash` and `steel_spark_hit` swing from an actual physical 3D weapon!
 */
export function createHeroBlade(scale = 1.0) {
  const root = grp();
  const steelMat = mat(9, { cA: [0.16, 0.19, 0.24], kA: 0.28, kB: 0.05, kC: 4.0 });
  const edgeMat = makeCoreMat([0.55, 1.85, 3.8], 0.55);
  const goldMat = makeGoldMetalMat([0.92, 0.68, 0.22], 0.24);
  const gripMat = mat(9, { cA: [0.10, 0.07, 0.05], kA: 0.85, kB: 0.1, kC: 5.0 });

  const grip = makeVfxMesh(new THREE.CylinderGeometry(0.11, 0.13, 1.25, 8), gripMat, root, 10, true);
  grip.position.set(0, -0.35, 0);
  const pommel = makeVfxMesh(new THREE.OctahedronGeometry(0.20, 0), goldMat, root, 10, true);
  pommel.position.set(0, -1.02, 0);
  const guard = makeVfxMesh(new THREE.BoxGeometry(1.15, 0.22, 0.30), goldMat, root, 10, true);
  guard.position.set(0, 0.30, 0);
  const blade = makeVfxMesh(new THREE.BoxGeometry(0.28, 4.4, 0.08), steelMat, root, 10, true);
  blade.position.set(0, 2.55, 0);
  const tip = makeVfxMesh(new THREE.ConeGeometry(0.16, 0.85, 4), steelMat, root, 10, true);
  tip.position.set(0, 5.15, 0);
  tip.rotation.y = PI * 0.25;
  const runeEdge = makeVfxMesh(new THREE.BoxGeometry(0.06, 4.1, 0.10), edgeMat, root, 11, false);
  runeEdge.position.set(0, 2.50, 0);

  root.scale.setScalar(scale);
  return { root, edgeMat };
}

// Helper to apply universal tint uniforms cleanly on any mat created above
export function applyTint(material, tint, tintAmount = 0) {
  if (!material?.U) return;
  if (tint && tintAmount > 0.001) {
    const t = toRgb3(tint);
    if (material.U.cB) material.U.cB.value.set(t[0], t[1], t[2]);
    if (material.U.uF) material.U.uF.value.w = clamp(tintAmount);
  } else if (material.U.uF) {
    material.U.uF.value.w = 0;
  }
}
