// world_unbeatable_morning.js — Look-Dev Morning World for "البطل الذي لا يُهزم" (The Unbeatable Hero)
// Full Cinematic Morning Look-Dev Redesign (9:00-10:00 AM, ZERO Sunset):
//   1. Expanded Walled City (r = 126u curtain wall + 12 watchtowers + Grand South & North Gatehouses)
//      with 38+ Subdivided/Beveled Instanced Morning Townhouses, Civic Manors & Bell Towers.
//   2. Grand Central Plaza (r = 42u) anchored by a Subdivided High-Detail Sculpted Focal Monolith Rock
//      at (0, 0, 0), flanked by 2 Planar-Reflection Morning Water Pools & surrounded by lush meadows.
//   3. Forensically Rebuilt Grass & White-Headed Wheat (`buildMorningGrassAndWheat`):
//      - Separated vertex color channels: `vC.g = 0` for ALL green grass blades & wheat stalks,
//        `vC.g = 1` STRICTLY for plump 3D wheat spikelet heads & fine feathery white grooming awns!
//      - Natural living morning green grass + crisp sunlit pure-white wheat heads + SSS + AO + breeze wave!
//   4. Full PBR Shaders (Procedural Noise, Normal Maps via `bumpO`/`GRAD`, Roughness Maps, Surface
//      Imperfections, Contact Ambient Occlusion, Planar Water Reflections, HDRI IBL, ACES-safe highlights).
import { THREE, V3, mat, M, grp, rnd, reseed, instGeo } from "./gl.js";
import { merge } from "./chars.js";
import { T4, wind } from "./world.js";

const { sin, cos, PI, abs, min, max, hypot, pow, sqrt, floor, atan2 } = Math;
const R = (a, b) => a + (b - a) * rnd();
const mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const u = min(1, max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

const h2 = (i, j) => { const s = sin(i * 127.1 + j * 311.7) * 43758.5453; return s - floor(s); };
const vn2 = (x, y) => {
  const i = floor(x), j = floor(y);
  let f = x - i, g = y - j;
  f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
  return mix(mix(h2(i, j), h2(i + 1, j), f), mix(h2(i, j + 1), h2(i + 1, j + 1), f), g);
};
const fbm2 = (x, y, o = 4) => {
  let a = 0.5, s = 0;
  for (let i = 0; i < o; i++) {
    s += a * vn2(x, y);
    [x, y] = [x * 1.62 - y * 1.17 + 7.3, x * 1.17 + y * 1.62 + 3.1];
    a *= 0.5;
  }
  return s;
};

// Terrain height function: flat sunlit city basin (r <= 134u), softly rolling green hills outside walls!
export function terrainH(x, z) {
  const r = hypot(x, z);
  const k = ss(132, 235, r);
  if (k <= 0.0001) return 0;
  const h = (fbm2(x * 0.0075 + 2.1, z * 0.0075 - 1.4, 4) - 0.34) * 48
          + (vn2(x * 0.022, z * 0.022) - 0.5) * 8.5;
  // Keep Southern & Northern main approach roads gently graded!
  const roadCut = 1 - 0.65 * ss(18, 6, abs(x));
  return max(0, h) * k * roadCut;
}

// =========================================================================
// SUBDIVISION / BEVELED GEOMETRY HELPERS (Zero razor-sharp boxy edges!)
// =========================================================================
function beveledBox(w, h, d, r = 0.24) {
  const br = min(r, w * 0.22, h * 0.22, d * 0.22);
  const hw = max(0.02, w * 0.5 - br);
  const hh = max(0.02, h * 0.5 - br);
  const s = new THREE.Shape();
  s.moveTo(-hw, -hh);
  s.lineTo(hw, -hh);
  s.lineTo(hw, hh);
  s.lineTo(-hw, hh);
  s.closePath();
  const depth = max(0.04, d - br * 2);
  const g = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: br,
    bevelSize: br,
    bevelSegments: 2,
    curveSegments: 2,
  });
  g.translate(0, 0, -depth * 0.5);
  g.computeVertexNormals();
  return g;
}

function subdividedRockGeo(radX, radY, radZ, detail = 4, seed = 42) {
  reseed(seed);
  // Use natively indexed SphereGeometry for 100% silky Subdivision-Surface smooth vertex normals (ZERO faceted triangle seams!)
  const segU = detail >= 4 ? 48 : detail === 3 ? 32 : 20;
  const segV = detail >= 4 ? 36 : detail === 3 ? 24 : 14;
  const g = new THREE.SphereGeometry(1.0, segU, segV);
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 4);
  const ox = R(1, 50), oy = R(1, 50), oz = R(1, 50);

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
    // Smooth geological stratified ridges + organic multi-octave displacement
    const strata = sin(vy * 6.8 + fbm2(vx * 2.2 + ox, vz * 2.2 + oz, 3) * 2.8) * 0.072;
    const macro = (fbm2(vx * 1.35 + ox, vz * 1.35 + vy * 0.85 + oz, 4) - 0.5) * 0.36;
    const ridge = abs(vn2(vx * 2.6 + oy, vz * 2.6 + ox) - 0.5) * 0.16;
    const yNorm = (vy + 1) * 0.5; // 0 bottom -> 1 top
    const taper = mix(1.24, 0.54, pow(yNorm, 1.32));
    const disp = 1.0 + macro + strata - ridge * 0.45;

    let px = vx * radX * taper * disp;
    let py = max(-0.25, (yNorm * 1.05 - 0.04) * radY * (0.93 + macro * 0.34));
    let pz = vz * radZ * taper * disp;
    px += pow(yNorm, 1.8) * radX * 0.12;

    pos.setXYZ(i, px, py, pz);

    const ao = min(1, max(0.32, 0.54 + 0.46 * ss(0.0, 0.32, yNorm) - ridge * 0.45));
    col[i * 4 + 0] = ao;
    col[i * 4 + 1] = yNorm;
    col[i * 4 + 2] = ss(0.05, 0.35, yNorm) * (1 - ss(0.45, 0.72, yNorm));
    col[i * 4 + 3] = 1.0;
  }
  g.setAttribute("col", new THREE.BufferAttribute(col, 4));
  g.computeVertexNormals();
  return g;
}

// =========================================================================
// 1. FULL PBR MORNING SHADERS (City Architecture, Central Rock, Water, Terrain)
// =========================================================================

// Morning City PBR Material (vC.a flags:
//   1 = weathered timber, 2 = ceramic roof tiles (matte/satin with HDRI sheen),
//   3 = aged bronze/iron, 4 = sunlit reflective glass windows (HDRI sky mirror!),
//   5 = carved sunlit limestone & cream plaster with mortar normal map & corner dust/AO)
function createMorningCityMat(inst = 0) {
  return mat(21, {
    vc: 1,
    inst,
    code: `{
      float f = vC.a;
      vec3 c = vC.rgb;
      ${inst ? "float hv = vI.x; float rv = vI.y;" : "float hv = 0.5; float rv = 0.5;"}
      vec3 wn = normalize(vN);
      float baseAO = mix(0.72, 1.0, smoothstep(0.0, 3.2, vP.y));
      float dust = smoothstep(0.56, 0.94, wn.y + (fbm(vP * 0.16) - 0.5) * 0.32);
      float micro = vn(vP * 2.4);
      float wear = smoothstep(0.62, 0.90, fbm(vP * 0.12 + vec3(hv * 7.0)) + 0.18 * micro);

      if (f < 1.5) {
        // Warm sunlit oak timber beams with grain normal map
        vec3 q = abs(vON.y) > 0.7 ? o.yxz : o;
        float g = fbm(vec3(q.x * 2.4, q.y * 0.35, q.z * 2.4)) * 0.72 + vn(q * 8.0) * 0.32;
        s.a = c * (0.58 + 0.65 * g) * baseAO;
        s.r = clamp(0.66 + 0.22 * (1.0 - g) + 0.10 * dust, 0.45, 0.94);
        s.w = 0.12;
        on = bumpO(on, vec3(vn(o * vec3(8., 1.2, 8.) + .1) - vn(o * vec3(8., 1.2, 8.)), 0., 0.) * 5.0, 0.055);
        s.n = normalize(mat3(modelMatrix) * on);
      } else if (f < 2.5) {
        // Sunlit roof tiles / heraldic banners: staggered tile bump + morning sky specular!
        vec3 roofTint = mix(c, c * vec3(0.88, 0.96, 1.08), (rv - 0.5) * 0.45);
        float tileRow = fract(vP.y * 1.15);
        float tileCol = fract((vP.x + vP.z) * 0.75 + floor(vP.y * 1.15) * 0.5);
        float seam = smoothstep(0.08, 0.0, tileRow) + smoothstep(0.06, 0.0, min(tileCol, 1.0 - tileCol)) * 0.5;
        float mac = fbm(vP * 0.14);
        s.a = roofTint * (0.76 + 0.36 * mac) * (1.0 - 0.18 * sat(seam));
        s.a = mix(s.a, s.a * vec3(1.12, 1.10, 1.06), dust * 0.24);
        s.r = clamp(0.36 + 0.30 * (1.0 - mac) + 0.14 * dust, 0.24, 0.82);
        s.f0 = 0.055;
        s.w = 0.18;
        on = bumpO(on, vec3(0.0, seam * 0.85, 0.0) + GRAD(rough3, vP * 0.35, 0.08), 0.085);
        s.n = normalize(mat3(modelMatrix) * on);
      } else if (f < 3.5) {
        // Brushed morning bronze / wrought iron with crisp HDRI metallic reflection
        float ox = fbm(vP * 0.35);
        s.a = c * (0.72 + 0.48 * ox) * baseAO;
        s.m = 0.86 * (1.0 - dust * 0.32);
        s.r = clamp(0.20 + 0.28 * ox + 0.14 * dust, 0.14, 0.72);
        on = bumpO(on, GRAD(rough3, vP * 0.45, 0.05), 0.045);
        s.n = normalize(mat3(modelMatrix) * on);
      } else if (f < 4.5) {
        // Sunlit morning reflective glass windows (NO night orange glow! Pure blue-sky HDRI mirror!)
        s.a = vec3(0.14, 0.24, 0.36);
        s.m = 0.18;
        s.r = 0.08;
        s.f0 = 0.09;
        s.e = vec3(0.05, 0.10, 0.16);
      } else {
        // Carved limestone ashlar & cream morning stucco with Procedural Noise, Mortar Normal Map, Imperfections & Base AO!
        float blY = fract(vP.y * 0.26);
        float blX = fract((vP.x + vP.z) * 0.16 + floor(vP.y * 0.26) * 0.5);
        float mortar = smoothstep(0.048, 0.0, min(blY, 1.0 - blY)) + smoothstep(0.038, 0.0, min(blX, 1.0 - blX)) * (1.0 - abs(wn.y));
        float mac = fbm(vP * 0.09);
        float blockTint = 0.90 + 0.20 * h21(floor(vec2((vP.x + vP.z) * 0.16, vP.y * 0.26)));
        s.a = c * blockTint * (0.78 + 0.38 * mac) * (0.90 + 0.20 * micro) * (1.0 - 0.22 * sat(mortar)) * baseAO;
        // Surface imperfections: subtle pale limestone dust on upper ledges & warm weathered wear
        s.a = mix(s.a, s.a * vec3(1.10, 1.08, 1.02), dust * 0.26 + wear * 0.14);
        s.r = clamp(0.56 + 0.32 * (1.0 - wear) + 0.12 * dust, 0.38, 0.94);
        s.w = 0.22;
        vec3 gS = GRAD(rough3, vP * 0.25, 0.08);
        on = bumpO(on, gS + vec3(0.0, mortar * 0.55, 0.0), 0.105);
        s.n = normalize(mat3(modelMatrix) * on);
      }
    }`,
  });
}

// Central Focal Hero Rock PBR Shader (multi-octave procedural strata, deep crack normal maps,
// roughness contrast, edge wear, mossy micro-crevices & deep ground contact AO!)
function createHeroRockMat(inst = 0) {
  return mat(21, {
    vc: 1,
    inst,
    // Fast 2-octave procedural relief inside GRAD (compiles in <3s on ANGLE D3D11 while preserving razor crack normals!)
    pre: `float rockRelief(vec3 p){
      float n1 = vn(p * 0.28);
      float n2 = vn(p * 1.45);
      float strata = sin(p.y * 1.15 + n1 * 3.6) * 0.32;
      float crack = smoothstep(0.08, 0.0, abs(vn(p * 0.52 + 2.3) - 0.5));
      return n1 * 0.75 + strata * 0.32 + n2 * 0.24 - crack * 0.42;
    }`,
    code: `{
      vec3 wn = normalize(vN);
      float vAO = vC.r;
      float hNorm = vC.g;
      float baseAO = mix(0.46, 1.0, smoothstep(0.0, 2.8, vP.y)) * vAO;
      float mac = fbm(vP * 0.13);
      float mic = vn(vP * 2.8);
      float crack = smoothstep(0.065, 0.008, abs(fbm(vP * 0.38 + 2.3) - 0.5));
      float upFace = smoothstep(0.48, 0.88, wn.y + (mac - 0.5) * 0.28);
      float edgeWear = smoothstep(0.62, 0.92, mac + 0.25 * mic) * smoothstep(0.15, 0.85, hNorm);

      // Pale sunlit Alpine granite & warm limestone tones (bright, sculptural under morning sun!)
      vec3 rockDark = vec3(0.24, 0.26, 0.29);
      vec3 rockMid  = vec3(0.48, 0.50, 0.52);
      vec3 rockSun  = vec3(0.68, 0.67, 0.63);
      vec3 mossCol  = vec3(0.14, 0.30, 0.09);

      vec3 col = mix(rockDark, rockMid, smoothstep(0.25, 0.72, mac));
      col = mix(col, rockSun, edgeWear * 0.55 + upFace * 0.32);
      // Subtle living moss clinging to shaded lower-mid ledges + dust imperfections
      float moss = upFace * smoothstep(5.5, 0.8, vP.y) * smoothstep(0.46, 0.74, fbm(vP * 0.32 + 5.1));
      col = mix(col, mossCol, moss * 0.58);
      col *= (1.0 - 0.42 * crack) * baseAO * (0.90 + 0.20 * mic);

      s.a = col;
      // Roughness map: wind-polished quartz mineral faces (0.42) vs dusty crevices & moss (0.92)
      s.r = clamp(0.64 - 0.22 * edgeWear + 0.24 * crack + 0.22 * moss, 0.38, 0.95);
      s.f0 = 0.045;
      s.w = 0.16;

      vec3 gR = GRAD(rockRelief, vP, 0.10);
      on = bumpO(on, gR, 0.16);
      s.n = normalize(mat3(modelMatrix) * on);
    }`,
  });
}

// Planar-Style Morning Reflecting Pool Water Shader (crisp morning sky reflection + mirrored
// Central Rock & city gable bounce + gentle wind ripples + sparkling morning sun glints!)
function createPlanarWaterMat() {
  return mat(21, {
    vc: 1,
    code: `{
      vec2 p = vP.xz;
      float t = uTime * 0.85;
      // Gentle morning breeze ripples (normal perturbation)
      float w1 = sin(p.x * 1.4 + t * 2.1 + fbm2(p * 0.35) * 3.0);
      float w2 = cos(p.y * 1.7 - t * 1.8 + vn2(p * 0.8) * 2.5);
      vec3 rN = normalize(vec3((w1 + w2 * 0.6) * 0.022, 1.0, (w2 - w1 * 0.6) * 0.022));
      s.n = rN;

      float nv = sat(dot(rN, V));
      float fres = 0.03 + 0.97 * pow(1.0 - nv, 4.6);
      vec3 R = reflect(-V, rN);

      // Planar reflection of morning Rayleigh sky + analytical mirrored Central Rock & sunlit walls!
      vec3 skyRefl = env(R, 0.025);
      // Approximate mirrored reflection of the Focal Central Rock at (0, 0..17, 0) & surrounding city ring
      vec3 toCenter = normalize(vec3(0.0, 9.5, 0.0) - vP);
      float rockMirror = smoothstep(0.62, 0.90, dot(normalize(vec3(R.x, max(0.02, R.y), R.z)), toCenter)) * smoothstep(0.55, 0.05, R.y);
      vec3 reflCol = mix(skyRefl, vec3(0.42, 0.48, 0.54) * (0.75 + 0.35 * fbm2(p * 0.25)), rockMirror * 0.55);

      // Crystal-clear shallow turquoise-azure morning pool body
      float edgeDist = vC.r; // 0 at outer stone curb -> 1 deep center
      vec3 shallowCol = vec3(0.16, 0.44, 0.52);
      vec3 deepCol    = vec3(0.06, 0.22, 0.36);
      vec3 bodyCol = mix(shallowCol, deepCol, smoothstep(0.0, 0.75, edgeDist));
      // Subtle sunlit water caustics dancing on shallow pool floor
      float caust = pow(sat(1.0 - abs(vn2(p * 1.15 + vec2(t * 0.3, -t * 0.25)) - 0.5) * 2.4), 3.0);
      bodyCol += vec3(0.16, 0.28, 0.30) * caust * (1.0 - edgeDist * 0.4);

      s.a = mix(bodyCol, reflCol * 0.65, 0.35);
      s.r = 0.032;
      s.m = 0.05;
      s.f0 = 0.06;
      s.e = reflCol * fres * 0.62;
    }`,
  });
}

// =========================================================================
// 2. FORENSICALLY REBUILT MORNING GREEN GRASS & WHITE-HEADED WHEAT!
//    Analysis of aura/world.js tuftGeo():
//      - Old asset put col.r = 0..1 on grass blades + stalks, col.r = 1.35 on wheat grains,
//        and accidentally col.r = 0..1 on wheat awns, then tinted ALL golden-brown sunset.
//    New Look-Dev Asset:
//      - `vC.r = u` (0 root -> 1 tip, drives Contact AO & SSS backlighting)
//      - `vC.g = 0.0` STRICTLY for ALL grass blades & wheat stalks -> Vibrant Living Morning Green!
//      - `vC.g = 1.0` STRICTLY for wheat spikelet heads & feathery fine white awns -> Crisp Sunlit White!
//      - `vC.b = fiberType` (0 = main blade/stalk, 1 = fine grooming fiber / delicate awn)
// =========================================================================
const GRASS_WIND_DEF = `
uniform float uWd;
void deform(inout vec3 p, inout vec3 n) {
  vec3 w = vec3(i0.w, i1.w, i2.w);
  float h = max(0.0, p.y);
  float k = h * h * 0.014;
  float ph = uTime * 1.75 - w.z * 0.055 - w.x * 0.042 + i3.z * 6.283;
  // Gentle, natural morning breeze rippling across the meadow & white wheat heads
  p.x += uWd * k * (0.95 * sin(ph) + 0.38 * sin(ph * 2.1 + 1.2));
  p.z += uWd * k * (0.55 * cos(ph * 0.85 + 0.6));
}`;

function buildGroomedTuftGeo(numBlades, numWhiteWheat, seed) {
  reseed(seed);
  const P = [], N = [], C = [], I = [];

  const addRibbon = (base, L, az, lean, w, curve, segs, isWhiteHead, isFineFiber) => {
    const o = P.length / 3;
    const dx = sin(az), dz = cos(az);
    const sx = cos(az + R(-0.45, 0.45)), sz = -sin(az + R(-0.45, 0.45));
    let top = base;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const c = [
        base[0] + dx * (lean * u + curve * u * u) * L,
        base[1] + L * u * (1.0 - 0.22 * curve * u),
        base[2] + dz * (lean * u + curve * u * u) * L,
      ];
      const ww = w * (1.0 - 0.88 * u * u) * 0.5;
      P.push(c[0] - sx * ww, c[1], c[2] - sz * ww, c[0] + sx * ww, c[1], c[2] + sz * ww);
      for (let k = 0; k < 2; k++) {
        N.push(dx * 0.48, 0.92, dz * 0.48);
        C.push(isWhiteHead ? 0.72 + 0.28 * u : u, isWhiteHead ? 1.0 : 0.0, isFineFiber ? 1.0 : 0.0, 1.0);
      }
      if (i < segs) {
        const q = o + i * 2;
        I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
      top = c;
    }
    return top;
  };

  // A. Dense lush green groomed grass blades + fine micro surface fibers
  for (let i = 0; i < numBlades; i++) {
    const a = R(0, PI * 2);
    const r = R(0, 0.95);
    const fine = i >= numBlades * 0.65;
    addRibbon(
      [sin(a) * r, 0, cos(a) * r],
      fine ? R(1.1, 2.3) : R(1.8, 3.6),
      a + R(-0.65, 0.65),
      R(0.05, 0.28),
      fine ? R(0.11, 0.18) : R(0.20, 0.34),
      R(0.12, 0.52),
      3,
      false,
      fine
    );
  }

  // B. Tall green wheat stalks crowned with PLUMP PURE-WHITE WHEAT EARS + feathery white grooming awns!
  for (let k = 0; k < numWhiteWheat; k++) {
    const a = R(0, PI * 2);
    const r = R(0, 0.85);
    const stalkLen = R(3.5, 5.2);
    // Green stalk (`isWhiteHead = false` -> stays vibrant natural green!)
    const top = addRibbon(
      [sin(a) * r, 0, cos(a) * r],
      stalkLen,
      a,
      R(0.04, 0.14),
      0.13,
      R(0.08, 0.24),
      4,
      false,
      false
    );

    // Plump 3D WHITE wheat spikelet head (13 alternating grains + feathery white awns, `vC.g = 1.0`!)
    const dx = sin(a), dz = cos(a);
    for (let j = 0; j < 13; j++) {
      const u = j / 12;
      const earLen = 1.55;
      const c = [
        top[0] + dx * (u * 0.42 + u * u * 0.18),
        top[1] + u * earLen,
        top[2] + dz * (u * 0.42 + u * u * 0.18),
      ];
      const s = j % 2 ? 1 : -1;
      const plump = 0.72 + 0.58 * sin(u * PI); // Plump middle, tapered tip!
      const q = P.length / 3;
      for (const [gx, gy, gz] of [
        [0, -0.18 * plump, 0],
        [(0.17 * s + 0.04) * plump, 0.04, 0.12 * plump],
        [(0.17 * s + 0.04) * plump, 0.04, -0.12 * plump],
        [0.08 * s * plump, 0.34 * plump, 0],
      ]) {
        P.push(c[0] + gx * dz + gz * dx, c[1] + gy, c[2] - gx * dx + gz * dz);
        N.push(gx * 4.5 * dz + dx * 0.3, 0.65, -gx * 4.5 * dx + dz * 0.3);
        // `vC.g = 1.0` => STRICTLY PURE WHITE WHEAT HEAD!
        C.push(0.62 + 0.38 * u, 1.0, 0.0, 1.0);
      }
      I.push(q, q + 1, q + 3, q, q + 3, q + 2, q + 1, q + 2, q + 3);

      // Feathery fine white grooming awn/bristle (`isWhiteHead = true, isFineFiber = true`)!
      if (j % 2 === 0) {
        addRibbon(c, R(0.55, 0.92), a + s * 0.85, 0.22, 0.045, 0.08, 1, true, true);
      }
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(N), 3));
  g.setAttribute("col", new THREE.BufferAttribute(new Float32Array(C), 4));
  g.setIndex(I);
  return g;
}

function createMorningGrassMat() {
  const m = mat(21, {
    vc: 1,
    inst: 1,
    vdef: GRASS_WIND_DEF,
    code: `{
      float u = sat(vC.r);          // 0 root -> 1 tip
      float isHead = step(0.5, vC.g); // 0 = green grass & wheat stalk, 1 = PURE WHITE wheat head & awns!
      float isFine = vC.b;

      // Ground-contact Ambient Occlusion darkening at root + clump shading
      float rootAO = mix(0.36, 1.0, smoothstep(0.0, 0.62, u));
      float clumpVar = 0.82 + 0.34 * vI.x;

      // 1. Vibrant Living Morning Green (grass blades + wheat stalks)
      vec3 gRoot = vec3(0.045, 0.145, 0.032);
      vec3 gMid  = vec3(0.115, 0.335, 0.068);
      vec3 gTip  = vec3(0.225, 0.495, 0.095);
      vec3 greenShift = mix(vec3(0.88, 1.02, 0.90), vec3(1.12, 1.04, 0.86), vI.y);
      vec3 grassCol = mix(gRoot, gMid, smoothstep(0.05, 0.55, u));
      grassCol = mix(grassCol, gTip, smoothstep(0.48, 1.0, u)) * greenShift * clumpVar;

      // 2. Crisp Sunlit Pure White Wheat Heads & Feathery Awns (ACES-safe luminous white!)
      vec3 wBase = vec3(0.76, 0.80, 0.77);
      vec3 wTip  = vec3(0.95, 0.97, 0.96);
      vec3 whiteCol = mix(wBase, wTip, smoothstep(0.55, 1.0, u)) * (0.94 + 0.10 * vI.x);

      s.a = mix(grassCol * rootAO, whiteCol, isHead);
      s.n = normalize(mix(s.n, vec3(0.0, 1.0, 0.0), isHead > 0.5 ? 0.25 : 0.42));
      s.r = isHead > 0.5 ? 0.78 : (0.68 - 0.10 * isFine);
      s.w = isHead > 0.5 ? 0.72 : 0.68;

      // Subsurface Scattering (SSS): morning sunlight glows naturally through green stems & white wheat heads!
      s.sss = mix(vec3(0.72, 1.38, 0.32), vec3(1.05, 1.08, 1.02), isHead);
      float backLit = pow(sat(dot(-V, uSunDir)), 2.8) * smoothstep(0.2, 1.0, u);
      s.e = uSunCol * s.a * backLit * (isHead > 0.5 ? 0.18 : 0.26);
    }`,
  });
  m.uniforms.uWd = wind;
  return m;
}

// =========================================================================
// 3. MORNING PBR TERRAIN (Limestone Plaza + 4 Radial Avenues + Verdant Turf)
// =========================================================================
function buildMorningTerrain() {
  const root = grp();

  // Inner high-detail sculpted terrain (640u x 640u, 110x110 grid)
  const SIZE = 680, SEG = 110;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, terrainH(x, z));
  }
  geo.computeVertexNormals();

  const terrainMat = mat(21, {
    // Fast 2-octave terrain micro-bump for instant shader compile & crisp stone/soil normal relief
    pre: `float terrBump(vec3 p){
      return vn2(p.xz * 0.45) * 0.72 + vn2(p.xz * 2.4) * 0.28;
    }`,
    code: `{
      vec2 p = vP.xz;
      float r = length(p);
      float n1 = fbm2(p * 0.045);
      float n2 = fbm2(p * 0.28);
      float n3 = vn2(p * 2.6);
      float pebble = smoothstep(0.70, 0.84, vn2(p * 2.1 + 4.0));

      // 1. Lush Morning Meadow Turf / Rich Earth Base (NO sunset brown!)
      vec3 turfDark = vec3(0.085, 0.215, 0.052);
      vec3 turfSun  = vec3(0.185, 0.365, 0.092);
      vec3 hillSage = vec3(0.155, 0.305, 0.105);
      vec3 baseCol = mix(turfDark, turfSun, n1 * 0.72 + n2 * 0.28);
      baseCol = mix(baseCol, hillSage, smoothstep(135.0, 290.0, r));
      // Subtle earthy micro-soil breaks in turf
      vec3 soil = vec3(0.28, 0.24, 0.17) * (0.82 + 0.36 * n3);
      baseCol = mix(baseCol, soil, smoothstep(0.68, 0.86, n2) * 0.32 * smoothstep(220.0, 80.0, r));

      // 2. Paved Sunlit Limestone Central Plaza (r <= 41u) + 4 Radial Avenues + Ring Road!
      float inPlaza = smoothstep(42.2, 40.2, r);
      float inRockBed = smoothstep(15.2, 13.8, r); // Green grass & white wheat garden bed around Focal Rock!
      float plazaStone = inPlaza * (1.0 - inRockBed);

      // 4 Radial Avenues (N/S/E/W) inside city + South/North Grand Approach Road outside city!
      float nsRoad = smoothstep(11.4, 9.6, abs(p.x) + (vn2(p * 0.09) - 0.5) * 1.4) * smoothstep(300.0, 275.0, abs(p.y));
      float ewRoad = smoothstep(10.6, 8.8, abs(p.y) + (vn2(p * 0.09) - 0.5) * 1.2) * smoothstep(126.0, 120.0, r);
      float ringRoad = smoothstep(5.4, 3.8, abs(r - 78.0)) * smoothstep(126.0, 118.0, r);
      float stoneMask = sat(max(plazaStone, max(max(nsRoad, ewRoad), ringRoad) * (1.0 - inRockBed)));

      // Carved Radial Cobblestone / Limestone Flagstone Pattern + Normal Map!
      float ang = atan(p.y, p.x);
      float radRing = fract(r * 0.38);
      float angCell = fract(ang * (floor(r * 0.38) * 1.6 + 8.0) / 6.28318);
      float plazaJoint = smoothstep(0.06, 0.0, min(radRing, 1.0 - radRing))
                       + smoothstep(0.05, 0.0, min(angCell, 1.0 - angCell));
      float roadGridX = fract(p.x * 0.35 + floor(p.y * 0.35) * 0.5);
      float roadGridY = fract(p.y * 0.35);
      float roadJoint = smoothstep(0.06, 0.0, min(roadGridX, 1.0 - roadGridX))
                      + smoothstep(0.06, 0.0, min(roadGridY, 1.0 - roadGridY));
      float joint = sat(mix(roadJoint, plazaJoint, plazaStone));

      // Concentric ornamental pale-slate inlay ring on plaza!
      float inlay = smoothstep(0.7, 0.2, abs(r - 30.5)) + smoothstep(0.55, 0.15, abs(r - 17.5));
      vec3 limeLight = vec3(0.64, 0.63, 0.58) * (0.88 + 0.24 * n2);
      vec3 limeSlate = vec3(0.45, 0.49, 0.52);
      vec3 stoneCol = mix(limeLight, limeSlate, sat(inlay) * 0.62 * plazaStone);
      stoneCol = mix(stoneCol, vec3(0.54, 0.52, 0.47), pebble * 0.35);
      // Corner dust & mortar crevice darkening
      stoneCol *= (1.0 - 0.24 * joint);

      vec3 col = mix(baseCol, stoneCol, stoneMask);

      // 3. Soft Natural Contact Ambient Occlusion around Central Rock base, Plaza Curb & City Wall base!
      float rockAO = mix(0.66, 1.0, smoothstep(8.2, 13.0, r));
      float curbAO = mix(0.84, 1.0, smoothstep(0.0, 2.2, abs(r - 41.2)));
      float wallAO = mix(0.74, 1.0, smoothstep(2.5, 8.5, abs(r - 126.0)));
      col *= rockAO * curbAO * wallAO;

      s.a = col;
      // Roughness map: smoother worn sunlit flagstones (0.48) vs matte earth & grass soil (0.90)
      s.r = mix(0.90 - 0.08 * n2, 0.48 + 0.28 * joint + 0.12 * n3, stoneMask);
      s.w = 0.22;

      vec3 gT = GRAD(terrBump, vP, 0.16);
      on = bumpO(on, gT + vec3(joint * stoneMask * 0.45, 0.0, joint * stoneMask * 0.45), mix(0.09, 0.06, stoneMask));
      s.n = normalize(mat3(modelMatrix) * on);
    }`,
  });

  const innerMesh = M(geo, terrainMat, [0, 0, 0], root, { noCast: true });
  innerMesh.receiveShadow = true;

  // Vast outer morning horizon meadow skirt (so aerial sweeps NEVER see world edge!)
  const outerGeo = new THREE.PlaneGeometry(3600, 3600, 1, 1);
  outerGeo.rotateX(-PI / 2);
  const outerMesh = M(outerGeo, terrainMat, [0, -0.35, 0], root, { noCast: true });
  outerMesh.receiveShadow = true;

  return root;
}

// =========================================================================
// 4. CENTRAL PLAZA, SCULPTED SUBDIVIDED HERO ROCK & PLANAR REFLECTING POOLS
// =========================================================================
function buildCentralPlazaAndRock() {
  const root = grp();
  const rockMat = createHeroRockMat(0);
  const cityMat = createMorningCityMat(0);
  const waterMat = createPlanarWaterMat();

  // A. Monumental Focal Hero Monolith Rock at (0, 0, 0) — Subdivided & Sculpted!
  const heroRock = M(subdividedRockGeo(9.2, 18.2, 8.4, 4, 108), rockMat, [0, -0.2, 0], root);
  heroRock.castShadow = true;
  heroRock.receiveShadow = true;

  // 7 Nested Secondary Sculpted Terrace Boulders framing the monolith organically!
  const subRocks = [
    [ 7.4, 0,  3.2, 4.4, 7.6, 3.9,  0.4, 111],
    [-7.1, 0,  3.8, 4.8, 8.4, 4.2, -0.6, 112],
    [ 3.6, 0, -7.2, 4.5, 9.2, 4.0,  1.2, 113],
    [-4.8, 0, -6.4, 3.8, 6.2, 3.6,  2.1, 114],
    [ 1.2, 0,  8.2, 3.4, 4.8, 3.1, -1.4, 115],
    [-8.6, 0, -1.8, 3.2, 4.6, 2.8,  0.9, 116],
    [ 8.2, 0, -3.5, 3.1, 4.2, 2.9, -2.1, 117],
  ];
  for (const [rx, ry, rz, sx, sy, sz, yaw, sd] of subRocks) {
    const b = M(subdividedRockGeo(sx, sy, sz, 3, sd), rockMat, [rx, ry - 0.15, rz], root, { r: [0, yaw, 0] });
    b.castShadow = true;
    b.receiveShadow = true;
  }

  // B. Beveled Stone Curbs, Plaza Benches & Decorative Bronze Morning Obelisks
  const L = [];
  const STONE_LIGHT = [0.64, 0.62, 0.57, 5];
  const STONE_MID   = [0.46, 0.48, 0.50, 5];
  const BRONZE      = [0.42, 0.34, 0.22, 3];

  // Inner garden ring beveled stone curb (r = 15.2u) around the Focal Rock & its green/white wheat collar!
  const N_IN = 24;
  for (let i = 0; i < N_IN; i++) {
    const a = (i / N_IN) * PI * 2;
    const x = cos(a) * 15.4, z = sin(a) * 15.4;
    L.push([beveledBox(4.3, 1.05, 1.35, 0.16), T4([x, 0.52, z], [0, -a + PI * 0.5, 0]), STONE_LIGHT]);
  }

  // Outer Plaza Perimeter Low Beveled Curb (r = 41.2u, open at all 4 radial avenues!)
  const N_OUT = 40;
  for (let i = 0; i < N_OUT; i++) {
    const a = (i / N_OUT) * PI * 2;
    // Leave generous openings at 0, PI/2, PI, 3*PI/2 for the 4 main avenues!
    const nearAxis = min(abs(sin(a)), abs(cos(a))) < 0.27;
    if (nearAxis) continue;
    const x = cos(a) * 41.2, z = sin(a) * 41.2;
    L.push([beveledBox(6.8, 1.25, 1.65, 0.18), T4([x, 0.62, z], [0, -a + PI * 0.5, 0]), STONE_LIGHT]);
  }

  // 8 Monumental Plaza Entry Pillars with Brushed Bronze Finials flanking the 4 avenues!
  for (let k = 0; k < 4; k++) {
    const axisA = k * PI * 0.5;
    for (const s of [-1, 1]) {
      const a = axisA + s * 0.285;
      const px = cos(a) * 41.2, pz = sin(a) * 41.2;
      L.push([beveledBox(2.8, 1.2, 2.8, 0.18), T4([px, 0.6, pz], [0, -a, 0]), STONE_MID]);
      L.push([beveledBox(2.0, 5.2, 2.0, 0.16), T4([px, 3.6, pz], [0, -a, 0]), STONE_LIGHT]);
      L.push([beveledBox(2.5, 0.7, 2.5, 0.14), T4([px, 6.4, pz], [0, -a, 0]), STONE_MID]);
      L.push([new THREE.SphereGeometry(0.68, 14, 10), T4([px, 7.2, pz]), BRONZE]);
    }
  }

  // C. 2 Curved Crescent Planar-Reflecting Morning Water Pools (East & West of the Central Rock!)
  const poolBasinGeo = [];
  for (const side of [-1, 1]) {
    const startA = side > 0 ? -0.58 : PI - 0.58;
    const endA   = side > 0 ?  0.58 : PI + 0.58;
    const rIn = 21.5, rOut = 29.0, segs = 22;

    // Carved continuous curved beveled stone pool rim (generous overlap for seamless coping!)
    for (let i = 0; i < segs; i++) {
      const a = mix(startA, endA, (i + 0.5) / segs);
      L.push([beveledBox(1.45, 0.90, 2.25, 0.14), T4([cos(a) * rIn, 0.44, sin(a) * rIn], [0, -a, 0]), STONE_LIGHT]);
      L.push([beveledBox(1.45, 0.90, 2.75, 0.14), T4([cos(a) * rOut, 0.44, sin(a) * rOut], [0, -a, 0]), STONE_LIGHT]);
    }
    for (const endAng of [startA, endA]) {
      const rm = (rIn + rOut) * 0.5;
      L.push([beveledBox(rOut - rIn + 1.0, 0.85, 1.25, 0.14), T4([cos(endAng) * rm, 0.42, sin(endAng) * rm], [0, -endAng, 0]), STONE_LIGHT]);
    }

    // Water surface ribbon mesh with edge-to-center depth factor in `col.r`
    const P = [], N = [], C = [], I = [];
    for (let i = 0; i <= segs; i++) {
      const a = mix(startA, endA, i / segs);
      const ca = cos(a), sa = sin(a);
      const rMid = (rIn + rOut) * 0.5;
      const pts = [
        [ca * (rIn + 0.4), 0.56, sa * (rIn + 0.4), 0.0],
        [ca * rMid,        0.56, sa * rMid,        1.0],
        [ca * (rOut - 0.4), 0.56, sa * (rOut - 0.4), 0.0],
      ];
      for (const [wx, wy, wz, depthK] of pts) {
        P.push(wx, wy, wz);
        N.push(0, 1, 0);
        C.push(depthK, 0, 0, 1);
      }
      if (i < segs) {
        const b = i * 3;
        I.push(b, b + 3, b + 1, b + 1, b + 3, b + 4);
        I.push(b + 1, b + 4, b + 2, b + 2, b + 4, b + 5);
      }
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3));
    wg.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(N), 3));
    wg.setAttribute("col", new THREE.BufferAttribute(new Float32Array(C), 4));
    wg.setIndex(I);
    poolBasinGeo.push(wg);
  }

  M(merge(L), cityMat, null, root);
  for (const wg of poolBasinGeo) {
    const wm = M(wg, waterMat, null, root, { noCast: true });
    wm.receiveShadow = true;
  }

  return root;
}

// =========================================================================
// 5. INSTANCED SUBDIVIDED / BEVELED MORNING CITY ARCHITECTURE
//    3 Distinct Architectural Archetypes Instanced Across 4 Radial Quarters!
// =========================================================================
function buildHouseArchetype(kind) {
  const L = [];
  const STONE  = [0.58, 0.56, 0.52, 5];
  const CREAM  = kind === 0 ? [0.80, 0.77, 0.70, 5] : kind === 1 ? [0.76, 0.74, 0.69, 5] : [0.82, 0.79, 0.72, 5];
  const TIMBER = [0.26, 0.16, 0.09, 1];
  const WOOD_L = [0.42, 0.27, 0.14, 1];
  const GLASS  = [0.16, 0.28, 0.42, 4];
  const ROOF   = kind === 0 ? [0.22, 0.32, 0.44, 2]  // Crisp morning slate-blue
               : kind === 1 ? [0.60, 0.28, 0.17, 2]  // Sun-baked warm terracotta
               :              [0.20, 0.38, 0.42, 2]; // Coastal morning teal-slate
  const AWNING_A = kind === 0 ? [0.18, 0.42, 0.72, 2] : kind === 1 ? [0.72, 0.22, 0.16, 2] : [0.18, 0.52, 0.34, 2];
  const AWNING_B = [0.90, 0.88, 0.82, 2];
  const IRON   = [0.18, 0.19, 0.22, 3];
  const BRONZE = [0.46, 0.38, 0.24, 3];
  const LEAF   = [0.16, 0.42, 0.10, 2];
  const FLOWER = kind === 0 ? [0.82, 0.24, 0.22, 2] : kind === 1 ? [0.90, 0.72, 0.18, 2] : [0.64, 0.38, 0.78, 2];
  const SACK   = [0.72, 0.63, 0.46, 2];

  const a = kind === 1 ? 16.5 : 14.2;
  const b = kind === 1 ? 14.8 : 12.6;
  const hBase = kind === 1 ? 7.2 : 5.8;
  const hUp   = kind === 1 ? 11.5 : 8.6;
  const h     = hBase + hUp;
  const rh    = kind === 1 ? 9.5 : 7.8;

  // Beveled stone plinth + beveled jettied sunlit plaster upper story
  L.push([beveledBox(a + 0.5, hBase, b + 0.5, 0.28), T4([0, hBase * 0.5, 0]), STONE]);
  L.push([beveledBox(a + 1.4, hUp, b + 1.4, 0.26), T4([0, hBase + hUp * 0.5, 0]), CREAM]);

  // Carved corner timbers, mid-belt cornice & diagonal half-timber cross-braces
  const ua = a + 1.4, ub = b + 1.4;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      L.push([beveledBox(0.9, hUp, 0.9, 0.12), T4([sx * ua * 0.5, hBase + hUp * 0.5, sz * ub * 0.5]), TIMBER]);
    }
    L.push([beveledBox(0.75, 0.75, ub + 0.5, 0.10), T4([sx * ua * 0.5, hBase + 0.2, 0]), TIMBER]);
    L.push([beveledBox(0.75, 0.75, ub + 0.5, 0.10), T4([sx * ua * 0.5, h, 0]), TIMBER]);
    // Diagonal timber braces on side walls
    L.push([beveledBox(0.45, hUp * 0.52, 0.55, 0.06), T4([sx * (ua * 0.5 + 0.05), hBase + hUp * 0.28, ub * 0.25], [0.55, 0, 0]), TIMBER]);
    L.push([beveledBox(0.45, hUp * 0.52, 0.55, 0.06), T4([sx * (ua * 0.5 + 0.05), hBase + hUp * 0.28, -ub * 0.25], [-0.55, 0, 0]), TIMBER]);
  }
  for (const sz of [-1, 1]) {
    L.push([beveledBox(ua + 0.5, 0.75, 0.75, 0.10), T4([0, hBase + 0.2, sz * ub * 0.5]), TIMBER]);
    L.push([beveledBox(ua + 0.5, 0.75, 0.75, 0.10), T4([0, h, sz * ub * 0.5]), TIMBER]);
    // Diagonal braces on front & back walls
    L.push([beveledBox(0.55, hUp * 0.48, 0.45, 0.06), T4([ua * 0.34, hBase + hUp * 0.26, sz * (ub * 0.5 + 0.05)], [0, 0, -0.52]), TIMBER]);
    L.push([beveledBox(0.55, hUp * 0.48, 0.45, 0.06), T4([-ua * 0.34, hBase + hUp * 0.26, sz * (ub * 0.5 + 0.05)], [0, 0, 0.52]), TIMBER]);
  }

  // Beveled pitched roof slopes + ridge cap + ROOF DORMER WINDOW (breaks up flat roofs from aerial view!)
  const ang = atan2(rh, ub * 0.5);
  const slopeLen = hypot(rh, ub * 0.5) + 1.9;
  for (const sz of [-1, 1]) {
    L.push([beveledBox(ua + 2.4, 0.85, slopeLen, 0.16), T4([0, h + rh * 0.5 - 0.25, sz * ub * 0.27], [sz * ang, 0, 0]), ROOF]);
  }
  L.push([beveledBox(ua + 2.6, 0.9, 1.0, 0.18), T4([0, h + rh + 0.1, 0]), STONE]);
  // Front Roof Dormer (gabled mini-window protruding from roof slope!)
  const dY = h + rh * 0.44, dZ = ub * 0.31;
  L.push([beveledBox(3.4, 3.0, 3.2, 0.12), T4([0, dY, dZ]), CREAM]);
  L.push([beveledBox(2.0, 2.0, 0.3, 0.05), T4([0, dY, dZ + 1.55]), GLASS]);
  L.push([beveledBox(4.0, 0.55, 3.8, 0.10), T4([0, dY + 1.75, dZ + 0.1], [0.18, 0, 0]), ROOF]);

  // Gable end triangles
  const tri = new THREE.BufferGeometry();
  const q = [];
  for (const sx of [-1, 1]) {
    const X0 = sx * ua * 0.5;
    q.push(X0, h, -ub * 0.5, X0, h, ub * 0.5, X0, h + rh, 0);
  }
  tri.setAttribute("position", new THREE.BufferAttribute(new Float32Array(q), 3));
  tri.setAttribute("normal", new THREE.BufferAttribute(new Float32Array([-1,0,0,-1,0,0,-1,0,0,1,0,0,1,0,0,1,0,0]), 3));
  tri.setIndex([0, 1, 2, 3, 4, 5]);
  L.push([tri, new THREE.Matrix4(), CREAM]);

  // Sunlit reflective glass windows + wooden shutters + FLOWER BOXES overflowing with morning blooms!
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const wx = sx * ua * 0.25, wy = hBase + hUp * 0.54, wz = sz * (ub * 0.5 + 0.08);
      L.push([beveledBox(2.3, 2.9, 0.35, 0.06), T4([wx, wy, wz]), GLASS]);
      // Shutters flanking each window
      for (const s2 of [-1, 1]) {
        L.push([beveledBox(0.85, 2.9, 0.24, 0.04), T4([wx + s2 * 1.55, wy, wz + sz * 0.12], [0, s2 * sz * 0.18, 0]), WOOD_L]);
      }
      // Wooden window flower box + green foliage + colorful blossoms
      L.push([beveledBox(2.7, 0.65, 0.95, 0.06), T4([wx, wy - 1.65, wz + sz * 0.38]), WOOD_L]);
      L.push([beveledBox(2.3, 0.45, 0.65, 0.08), T4([wx, wy - 1.25, wz + sz * 0.42]), LEAF]);
      for (let f = -1; f <= 1; f++) {
        L.push([new THREE.SphereGeometry(0.28, 7, 6), T4([wx + f * 0.68, wy - 0.98, wz + sz * 0.48]), FLOWER]);
      }
    }
  }
  for (const sx of [-1, 1]) {
    L.push([beveledBox(0.35, 2.8, 2.4, 0.06), T4([sx * (ua * 0.5 + 0.08), hBase + hUp * 0.52, 0]), GLASS]);
  }

  // ---- FRONT FACADE (+Z): Arched Door, Striped Shop Awning, Hanging Trade Sign, Crates & Barrels! ----
  const fZ = b * 0.5 + 0.25;
  L.push([beveledBox(3.2, 5.2, 0.55, 0.08), T4([0, 2.6, fZ]), TIMBER]);
  L.push([beveledBox(4.0, 0.55, 1.35, 0.08), T4([0, 0.28, fZ + 0.45]), STONE]); // Stone doorstep
  // Striped Canvas Shop Awning (5 alternating stripes — pops brightly from aerial top-down!)
  for (let st = -2; st <= 2; st++) {
    L.push([beveledBox(1.55, 0.26, 3.2, 0.04), T4([st * 1.55, hBase + 0.55, fZ + 1.45], [0.36, 0, 0]), st % 2 === 0 ? AWNING_A : AWNING_B]);
  }
  // Hanging Wrought-Iron Trade Signboard off front-right corner
  L.push([beveledBox(0.22, 0.22, 2.6, 0.03), T4([ua * 0.46, hBase + 2.2, fZ + 1.3]), IRON]);
  L.push([beveledBox(0.22, 1.4, 1.7, 0.05), T4([ua * 0.46, hBase + 1.2, fZ + 1.9]), WOOD_L]);
  // Front-left stacked wooden crates + grain sack
  L.push([beveledBox(1.85, 1.85, 1.85, 0.10), T4([-a * 0.34, 0.92, fZ + 1.35], [0, 0.18, 0]), WOOD_L]);
  L.push([beveledBox(1.45, 1.45, 1.45, 0.08), T4([-a * 0.32, 2.52, fZ + 1.25], [0, -0.25, 0]), TIMBER]);
  L.push([new THREE.SphereGeometry(0.72, 9, 7), T4([-a * 0.18, 0.65, fZ + 1.45], [0, 0, 0], [1.1, 0.85, 0.95]), SACK]);
  // Front-right iron-banded oak barrels
  L.push([new THREE.CylinderGeometry(0.72, 0.66, 2.05, 10), T4([a * 0.32, 1.02, fZ + 1.25]), WOOD_L]);
  L.push([new THREE.CylinderGeometry(0.75, 0.75, 0.18, 10), T4([a * 0.32, 1.55, fZ + 1.25]), IRON]);
  L.push([new THREE.CylinderGeometry(0.68, 0.62, 1.85, 10), T4([a * 0.42, 0.92, fZ + 2.25]), TIMBER]);

  // ---- SIDE WALL (+X & -X): Stacked Crates, Lean-to Firewood Rack & Wooden Bench! ----
  const sX = a * 0.5 + 0.3;
  // +X side: stacked crates & barrels tucked cleanly against stone plinth
  L.push([beveledBox(1.75, 1.75, 2.1, 0.09), T4([sX + 0.95, 0.88, -1.6], [0, 0.08, 0]), WOOD_L]);
  L.push([beveledBox(1.35, 1.35, 1.5, 0.08), T4([sX + 0.92, 2.40, -1.5], [0, -0.16, 0]), TIMBER]);
  L.push([new THREE.CylinderGeometry(0.70, 0.64, 1.95, 10), T4([sX + 0.95, 0.98, 1.4]), WOOD_L]);
  L.push([new THREE.CylinderGeometry(0.73, 0.73, 0.16, 10), T4([sX + 0.95, 1.45, 1.4]), IRON]);
  // -X side: rustic wooden street bench + potted green shrub
  L.push([beveledBox(1.2, 0.25, 3.8, 0.05), T4([-sX - 0.85, 1.05, 0.2]), WOOD_L]);
  L.push([beveledBox(1.0, 1.0, 0.32, 0.04), T4([-sX - 0.85, 0.50, -1.3]), TIMBER]);
  L.push([beveledBox(1.0, 1.0, 0.32, 0.04), T4([-sX - 0.85, 0.50, 1.7]), TIMBER]);
  L.push([new THREE.CylinderGeometry(0.62, 0.48, 0.95, 9), T4([-sX - 0.85, 0.48, 3.1]), STONE]);
  L.push([new THREE.IcosahedronGeometry(0.85, 1), T4([-sX - 0.85, 1.35, 3.1]), LEAF]);

  // ---- BACK FACADE (-Z): Rear Firewood Lean-To Shed, Stacked Logs, Fence & Water Barrel! ----
  const bZ = -b * 0.5 - 0.3;
  // Sloped timber lean-to roof shelter + stacked firewood pile
  L.push([beveledBox(4.8, 0.24, 2.6, 0.05), T4([-a * 0.18, 3.35, bZ - 1.2], [-0.28, 0, 0]), ROOF]);
  L.push([beveledBox(0.28, 3.1, 0.28, 0.04), T4([-a * 0.18 - 2.1, 1.55, bZ - 2.2]), TIMBER]);
  L.push([beveledBox(0.28, 3.1, 0.28, 0.04), T4([-a * 0.18 + 2.1, 1.55, bZ - 2.2]), TIMBER]);
  // Stacked firewood logs under the back lean-to
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      L.push([new THREE.CylinderGeometry(0.32, 0.32, 1.65, 6), T4([-a * 0.18 - 1.15 + col * 0.72 + (row % 2) * 0.25, 0.34 + row * 0.54, bZ - 1.05], [PI * 0.5, 0, 0]), WOOD_L]);
    }
  }
  // Rear wooden garden fence + rain barrel
  L.push([beveledBox(4.4, 0.22, 0.22, 0.04), T4([a * 0.22, 1.45, bZ - 1.8]), WOOD_L]);
  L.push([beveledBox(4.4, 0.22, 0.22, 0.04), T4([a * 0.22, 0.75, bZ - 1.8]), WOOD_L]);
  for (const fp of [-1.8, 0, 1.8]) {
    L.push([beveledBox(0.26, 2.0, 0.26, 0.04), T4([a * 0.22 + fp, 1.0, bZ - 1.8]), TIMBER]);
  }
  L.push([new THREE.CylinderGeometry(0.76, 0.68, 2.1, 10), T4([a * 0.36, 1.05, bZ - 0.95]), TIMBER]);
  L.push([new THREE.CylinderGeometry(0.79, 0.79, 0.16, 10), T4([a * 0.36, 1.58, bZ - 0.95]), IRON]);

  // Stone chimney
  L.push([beveledBox(2.1, rh * 0.9, 2.1, 0.16), T4([ua * 0.26, h + rh * 0.72, -ub * 0.18]), STONE]);

  // Archetype 2 adds a graceful cylindrical Morning Bell Turret with conical slate spire!
  if (kind === 2) {
    const tx = -ua * 0.42, tz = ub * 0.36;
    L.push([new THREE.CylinderGeometry(3.2, 3.6, h + 7.5, 14), T4([tx, (h + 7.5) * 0.5, tz]), STONE]);
    L.push([new THREE.CylinderGeometry(3.9, 3.4, 1.4, 14), T4([tx, h + 7.5, tz]), CREAM]);
    L.push([new THREE.ConeGeometry(4.4, 8.8, 14), T4([tx, h + 12.2, tz]), ROOF]);
    L.push([new THREE.SphereGeometry(0.55, 10, 8), T4([tx, h + 16.8, tz]), BRONZE]);
  }

  return merge(L);
}

function buildExpandedCityAndWalls() {
  reseed(909);
  const root = grp();
  const instMat = createMorningCityMat(1);
  const staticMat = createMorningCityMat(0);

  // Building footprints (used to keep grass/trees from spawning inside houses!)
  const buildings = [];

  // Place 40 Instanced Morning Townhouses, Civic Manors & Bell Towers across 2 concentric rings
  // inside the walled city (leaving wide radial avenues + 4 lush inner green-and-white meadow parks!)
  const buckets = [[], [], []];

  // Helper enforcing strict ZERO roof/wall overlap between any two houses!
  const canPlaceHouse = (x, z, footR) => {
    for (const b of buildings) {
      if (hypot(x - b.x, z - b.z) < b.r + footR + 2.8) return false;
    }
    return true;
  };

  // Inner Ring (r ≈ 61..65u — framing the Central Plaza & 4 inner meadow parks with ZERO overlaps!)
  const innerAngles = [];
  for (let q = 0; q < 4; q++) {
    const qBase = q * PI * 0.5;
    // 3 cleanly spaced houses per quadrant -> 24u+ center-to-center spacing (ZERO intersecting roofs!)
    innerAngles.push(qBase + 0.30, qBase + 0.785, qBase + 1.27);
  }
  innerAngles.forEach((a, idx) => {
    const r = 62.5 + R(-2.0, 2.5);
    const x = cos(a) * r, z = sin(a) * r;
    const sc = R(0.86, 1.04);
    const footR = 11.8 * sc;
    if (!canPlaceHouse(x, z, footR)) return;
    const kind = idx % 3 === 1 ? 2 : idx % 2;
    const yaw = -a + PI * 0.5 + R(-0.12, 0.12);
    buckets[kind].push([x, z, sc, yaw]);
    buildings.push({ x, z, r: footR });
  });

  // Outer Ring (r ≈ 98..108u — rich dense city skyline hugging the inside of the fortified wall, ZERO overlaps!)
  const N_OUTER = 24;
  for (let i = 0; i < N_OUTER; i++) {
    const a = (i / N_OUTER) * PI * 2 + 0.08;
    if (min(abs(sin(a)), abs(cos(a))) < 0.16) continue;
    const r = 100 + R(-3.5, 6.0);
    const x = cos(a) * r, z = sin(a) * r;
    const sc = R(0.92, 1.18);
    const footR = 12.6 * sc;
    if (!canPlaceHouse(x, z, footR)) continue;
    const kind = i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0;
    const yaw = -a + PI * 0.5 + R(-0.18, 0.18);
    buckets[kind].push([x, z, sc, yaw]);
    buildings.push({ x, z, r: footR });
  }

  for (let k = 0; k < 3; k++) {
    const list = buckets[k];
    if (!list.length) continue;
    const q = instGeo(buildHouseArchetype(k), list.length);
    const mm = new THREE.Matrix4();
    list.forEach(([x, z, sc, yaw], i) => {
      mm.compose(V3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), yaw), V3(sc, sc * R(0.92, 1.14), sc));
      q.setM(i, mm, [rnd(), rnd(), 0, 0]);
    });
    const m = M(q, instMat, null, root);
    m.castShadow = true;
    m.receiveShadow = true;
  }

  // =========================================================================
  // MONUMENTAL FORTIFIED CITY WALL (r = 126u) + 12 WATCHTOWERS + GRAND GATES!
  // =========================================================================
  const wallL = [];
  const WALL_STONE = [0.60, 0.58, 0.53, 5];
  const WALL_TRIM  = [0.46, 0.47, 0.49, 5];
  const ROOF_SLATE = [0.20, 0.32, 0.46, 2];
  const BANNER_BLU = [0.16, 0.40, 0.72, 2];
  const BANNER_WHT = [0.88, 0.90, 0.92, 2];
  const TIMBER     = [0.24, 0.14, 0.08, 1];
  const BRONZE     = [0.48, 0.39, 0.24, 3];

  const N_WALL = 16;
  const WR = 126.0;
  const wallSegLen = 2 * WR * sin(PI / N_WALL) + 1.5;

  for (let i = 0; i < N_WALL; i++) {
    const a0 = (i / N_WALL) * PI * 2 + PI / N_WALL;
    const a1 = ((i + 1) / N_WALL) * PI * 2 + PI / N_WALL;
    const am = (a0 + a1) * 0.5;
    const mx = cos(am) * WR, mz = sin(am) * WR;
    const rotY = -am + PI * 0.5;

    // Skip South (+Z, am ≈ PI/2) and North (-Z, am ≈ 3*PI/2) segments — replaced by Monumental Gatehouses!
    const isSouthGate = abs(sin(am) - 1.0) < 0.04;
    const isNorthGate = abs(sin(am) + 1.0) < 0.04;

    if (isSouthGate || isNorthGate) {
      const gz = isSouthGate ? WR : -WR;
      const gM = T4([0, 0, gz]);
      // Flanking wall wings connecting gatehouse to adjacent towers
      for (const s of [-1, 1]) {
        wallL.push([beveledBox(17.5, 16.5, 6.2, 0.30), gM.clone().multiply(T4([s * 19.5, 8.25, 0])), WALL_STONE]);
        // Grand Monumental Gate Towers (height 32u!)
        wallL.push([new THREE.CylinderGeometry(5.6, 6.4, 28.0, 14), gM.clone().multiply(T4([s * 11.8, 14.0, 0])), WALL_STONE]);
        wallL.push([new THREE.CylinderGeometry(6.8, 5.8, 2.2, 14), gM.clone().multiply(T4([s * 11.8, 28.2, 0])), WALL_TRIM]);
        wallL.push([new THREE.ConeGeometry(7.2, 12.0, 14), gM.clone().multiply(T4([s * 11.8, 35.0, 0])), ROOF_SLATE]);
        wallL.push([new THREE.SphereGeometry(0.85, 10, 8), gM.clone().multiply(T4([s * 11.8, 41.3, 0])), BRONZE]);
        // Crisp Morning Azure & White Heraldic Banners
        wallL.push([beveledBox(2.6, 9.5, 0.3, 0.05), gM.clone().multiply(T4([s * 11.8, 17.5, (isSouthGate ? 6.2 : -6.2)])), BANNER_BLU]);
        wallL.push([beveledBox(0.8, 8.8, 0.36, 0.04), gM.clone().multiply(T4([s * 11.8, 17.5, (isSouthGate ? 6.3 : -6.3)])), BANNER_WHT]);
      }
      // Grand Carved Stone Arch Bridge & Battlements spanning x = -11..+11
      wallL.push([beveledBox(22.0, 6.8, 6.6, 0.32), gM.clone().multiply(T4([0, 18.8, 0])), WALL_STONE]);
      wallL.push([beveledBox(24.0, 1.5, 7.4, 0.20), gM.clone().multiply(T4([0, 22.6, 0])), WALL_TRIM]);
      for (let bx = -9; bx <= 9; bx += 3.6) {
        wallL.push([beveledBox(2.0, 2.2, 1.5, 0.14), gM.clone().multiply(T4([bx, 24.4, 2.7])), WALL_STONE]);
        wallL.push([beveledBox(2.0, 2.2, 1.5, 0.14), gM.clone().multiply(T4([bx, 24.4, -2.7])), WALL_STONE]);
      }
      // Raised timber portcullis arch trim
      wallL.push([beveledBox(13.5, 1.8, 1.1, 0.12), gM.clone().multiply(T4([0, 14.8, 0])), TIMBER]);
    } else {
      const wM = T4([mx, 0, mz], [0, rotY, 0]);
      // Thick chamfered stone curtain wall + foundation plinth + upper parapet trim
      wallL.push([beveledBox(wallSegLen, 2.8, 7.6, 0.28), wM.clone().multiply(T4([0, 1.4, 0])), WALL_TRIM]);
      wallL.push([beveledBox(wallSegLen, 14.6, 6.2, 0.30), wM.clone().multiply(T4([0, 9.2, 0])), WALL_STONE]);
      wallL.push([beveledBox(wallSegLen, 1.3, 7.0, 0.20), wM.clone().multiply(T4([0, 16.8, 0])), WALL_TRIM]);
      // Crenellations along outer edge
      const nMerl = 8;
      for (let m = 0; m < nMerl; m++) {
        const lx = mix(-wallSegLen * 0.44, wallSegLen * 0.44, m / (nMerl - 1));
        wallL.push([beveledBox(2.5, 2.2, 1.6, 0.14), wM.clone().multiply(T4([lx, 18.4, 2.4])), WALL_STONE]);
      }
    }

    // Cylindrical Watchtower at vertex `a0` (skipping the 4 vertices directly absorbed into the Gatehouses)
    const tx = cos(a0) * WR, tz = sin(a0) * WR;
    if (abs(tx) > 16 || abs(tz) < WR - 20) {
      const tM = T4([tx, 0, tz]);
      wallL.push([new THREE.CylinderGeometry(4.8, 5.5, 23.0, 14), tM.clone().multiply(T4([0, 11.5, 0])), WALL_STONE]);
      wallL.push([new THREE.CylinderGeometry(5.8, 4.9, 1.8, 14), tM.clone().multiply(T4([0, 23.4, 0])), WALL_TRIM]);
      wallL.push([new THREE.ConeGeometry(6.2, 10.5, 14), tM.clone().multiply(T4([0, 29.2, 0])), ROOF_SLATE]);
      wallL.push([new THREE.SphereGeometry(0.68, 10, 8), tM.clone().multiply(T4([0, 34.7, 0])), BRONZE]);
    }
  }

  const wallMesh = M(merge(wallL), staticMat, null, root);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;

  return { root, buildings };
}

// =========================================================================
// 6. INSTANCED MORNING BROADLEAF & CYPRESS TREES (SSS + Natural Variation!)
// =========================================================================
function buildMorningTrees(buildings) {
  reseed(515);
  const root = grp();

  // Build 1 lush sculpted multi-cluster broadleaf morning tree archetype
  const tL = [];
  const TRUNK = [0.28, 0.19, 0.12, 1];
  const LEAF1 = [0.12, 0.34, 0.08, 2];
  const LEAF2 = [0.18, 0.44, 0.11, 2];
  const LEAF3 = [0.24, 0.52, 0.14, 2];
  tL.push([new THREE.CylinderGeometry(0.55, 1.05, 6.8, 8), T4([0, 3.4, 0]), TRUNK]);
  // Sculpted subdivided foliage lobes (organic icosahedra, never flat spheres!)
  const lobes = [
    [0, 8.2, 0, 3.6, LEAF1],
    [2.1, 7.2, 1.4, 2.6, LEAF2],
    [-2.0, 7.4, 1.2, 2.5, LEAF1],
    [0.6, 7.6, -2.1, 2.7, LEAF2],
    [-1.4, 9.6, -0.6, 2.4, LEAF3],
    [1.3, 9.8, 0.8, 2.2, LEAF3],
    [0, 11.0, 0, 2.0, LEAF3],
  ];
  for (const [lx, ly, lz, rad, col] of lobes) {
    const ig = new THREE.IcosahedronGeometry(rad, 1);
    const p = ig.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const s = 0.84 + 0.32 * vn2(p.getX(i) * 0.9 + lx, p.getZ(i) * 0.9 + lz);
      p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.85, p.getZ(i) * s);
    }
    ig.computeVertexNormals();
    tL.push([ig, T4([lx, ly, lz]), col]);
  }
  const treeGeo = merge(tL);

  const treeMat = mat(21, {
    vc: 1,
    inst: 1,
    code: `{
      float f = vC.a;
      vec3 c = vC.rgb;
      if (f < 1.5) {
        s.a = c * (0.72 + 0.45 * fbm(vP * 0.45));
        s.r = 0.88;
      } else {
        vec3 hueShift = mix(vec3(0.84, 1.04, 0.92), vec3(1.16, 1.02, 0.82), vI.x);
        float leafN = fbm(vP * 0.55) * 0.65 + vn(vP * 2.2) * 0.35;
        float topAO = mix(0.58, 1.08, smoothstep(5.0, 12.5, vO.y));
        s.a = c * hueShift * (0.76 + 0.48 * leafN) * topAO;
        s.r = 0.72;
        s.w = 0.58;
        s.sss = vec3(0.75, 1.32, 0.35);
        on = bumpO(on, GRAD(rough3, vP * 0.65, 0.12), 0.12);
        s.n = normalize(mat3(modelMatrix) * on);
      }
    }`,
  });

  const spots = [];
  const isBlocked = (x, z, pad = 11.5) => {
    const r = hypot(x, z);
    if (r < 43.5) return true;
    if (abs(r - 126) < 11.0) return true;
    if (abs(x) < 13.5) return true;
    if (r < 126 && abs(z) < 12.5) return true;
    if (r < 126 && abs(r - 78) < 6.5) return true;
    for (const b of buildings) {
      if (hypot(x - b.x, z - b.z) < b.r + pad * 0.45) return true;
    }
    return false;
  };

  // Avenue & Inner-Park Trees
  for (let i = 0; i < 420 && spots.length < 75; i++) {
    const a = R(0, PI * 2);
    const r = R(46, 118);
    const x = cos(a) * r, z = sin(a) * r;
    if (isBlocked(x, z, 9.5)) continue;
    spots.push([x, terrainH(x, z), z, R(0.85, 1.32), R(0, PI * 2)]);
  }
  // Outer Rolling Hills & Meadow Groves
  for (let i = 0; i < 520 && spots.length < 210; i++) {
    const a = R(0, PI * 2);
    const r = R(142, 310);
    const x = cos(a) * r, z = sin(a) * r;
    if (abs(x) < 16) continue;
    spots.push([x, terrainH(x, z), z, R(1.05, 1.85), R(0, PI * 2)]);
  }

  const q = instGeo(treeGeo, spots.length);
  const mm = new THREE.Matrix4();
  spots.forEach(([x, y, z, sc, yaw], i) => {
    mm.compose(V3(x, y - 0.35, z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), yaw), V3(sc, sc * R(0.92, 1.18), sc));
    q.setM(i, mm, [rnd(), rnd(), 0, 0]);
  });
  const tm = M(q, treeMat, null, root);
  tm.castShadow = true;
  tm.receiveShadow = true;

  return root;
}

// =========================================================================
// 7. INSTANCED SCATTERED MEADOW ROCKS + DENSE GREEN GRASS & WHITE-HEADED WHEAT!
// =========================================================================
function buildMeadowLife(buildings) {
  reseed(314);
  const root = grp();
  const grassMat = createMorningGrassMat();
  const rockMat = createHeroRockMat(1);

  const isPavedOrBlocked = (x, z) => {
    const r = hypot(x, z);
    // Allow rich ring right around the Central Hero Rock (r = 8.8..15.0u)!
    if (r < 8.6) return true;
    if (r >= 8.6 && r <= 14.9) return false;
    // Keep stone plaza & pools clean (r = 15.0..41.8u)
    if (r < 42.4) return true;
    // Keep wall footprint & roads clear
    if (abs(r - 126) < 7.2) return true;
    if (abs(x) < 11.4) return true;
    if (r < 126 && abs(z) < 10.6) return true;
    if (r < 126 && abs(r - 78) < 5.4) return true;
    for (const b of buildings) {
      if (hypot(x - b.x, z - b.z) < b.r + 1.2) return true;
    }
    return false;
  };

  const grassList = [];
  const wheatList = [];
  const outerList = [];

  // Zone A: Lush ring right around the Focal Central Rock (`r = 8.8..14.8u` — 480 tufts, 42% white-headed wheat!)
  for (let i = 0; i < 480; i++) {
    const a = R(0, PI * 2);
    const r = sqrt(R(8.8 * 8.8, 14.8 * 14.8));
    const x = cos(a) * r, z = sin(a) * r;
    const sc = R(0.62, 1.05);
    const item = [x, 0, z, sc, R(0, PI * 2), R(0.75, 1.15), rnd(), rnd()];
    if (rnd() < 0.44) wheatList.push(item); else grassList.push(item);
  }

  // Zone B: Rich Inner-City Green Parks & Courtyard Meadows (`r = 42.5..119u` — 6,200 tufts, 36% white-headed wheat!)
  for (let i = 0; i < 12500 && (grassList.length + wheatList.length) < 6700; i++) {
    const a = R(0, PI * 2);
    const r = sqrt(R(42.5 * 42.5, 119.5 * 119.5));
    const x = cos(a) * r, z = sin(a) * r;
    if (isPavedOrBlocked(x, z)) continue;
    const patch = vn2(x * 0.055 + 3.1, z * 0.055 - 1.7);
    const sc = R(0.78, 1.28) * (0.76 + 0.45 * patch);
    const item = [x, 0, z, sc, R(0, PI * 2), R(0.72, 1.18), rnd(), rnd()];
    // Natural clustered sweeps of white-headed wheat rippling through the emerald lawns!
    if (patch > 0.48 && rnd() < 0.52) wheatList.push(item); else grassList.push(item);
  }

  // Zone C: Expansive Outer Rolling Meadows (~75% lush vibrant emerald green + ~25% billowing white-headed wheat drifts!)
  for (let i = 0; i < 14500 && outerList.length < 9000; i++) {
    const a = R(0, PI * 2);
    const r = 133 + pow(rnd(), 0.72) * 165;
    const x = cos(a) * r, z = sin(a) * r;
    if (abs(x) < 12.2) continue;
    const y = terrainH(x, z);
    const patch = vn2(x * 0.028 + 7.2, z * 0.028 + 2.4);
    const sc = R(0.95, 1.55) * (1.0 + (r - 133) * 0.0020);
    const item = [x, y, z, sc, R(0, PI * 2), R(0.75, 1.20), rnd(), rnd()];
    if (r < 220 && patch > 0.58 && rnd() < 0.36 && wheatList.length < 4400) {
      wheatList.push(item);
    } else {
      outerList.push(item);
    }
  }

  const spawnInst = (list, geo, cast) => {
    if (!list.length) return;
    const q = instGeo(geo, list.length);
    const mm = new THREE.Matrix4();
    list.forEach(([x, y, z, s, yaw, c0, c1, ph], i) => {
      mm.compose(V3(x, y - 0.14, z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), yaw), V3(s, s * R(0.86, 1.18), s));
      q.setM(i, mm, [c0, c1, ph, 0]);
    });
    const m = M(q, grassMat, null, root, { noCast: !cast });
    m.receiveShadow = true;
  };

  // Pure groomed green grass tufts (15 blades)
  spawnInst(grassList, buildGroomedTuftGeo(15, 0, 21), true);
  // Green grass + tall green wheat stalks crowned with PLUMP PURE-WHITE WHEAT HEADS & white awns (10 green + 5 white-headed wheat)!
  spawnInst(wheatList, buildGroomedTuftGeo(10, 5, 37), true);
  // Wide outer rolling meadow lush green grass (pure green so white-wheat drifts stand out vividly!)
  spawnInst(outerList, buildGroomedTuftGeo(10, 0, 53), false);

  // Instanced Subdivided Meadow Accent Boulders (160 varied rocks across parks & outer hills)
  const rockSpots = [];
  for (let i = 0; i < 420 && rockSpots.length < 160; i++) {
    const a = R(0, PI * 2);
    const r = rnd() < 0.35 ? R(45, 116) : R(136, 265);
    const x = cos(a) * r, z = sin(a) * r;
    if (isPavedOrBlocked(x, z)) continue;
    rockSpots.push([x, terrainH(x, z), z, R(0.8, 2.4), R(0, PI * 2)]);
  }
  const rq = instGeo(subdividedRockGeo(1.4, 1.1, 1.25, 2, 88), rockSpots.length);
  const rmm = new THREE.Matrix4();
  rockSpots.forEach(([x, y, z, s, yaw], i) => {
    rmm.compose(V3(x, y - 0.15, z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), yaw), V3(s * R(0.8, 1.3), s * R(0.65, 1.15), s * R(0.8, 1.3)));
    rq.setM(i, rmm, [rnd(), rnd(), 0, 0]);
  });
  const rm = M(rq, rockMat, null, root);
  rm.castShadow = true;
  rm.receiveShadow = true;

  return { root, stats: { grass: grassList.length, whiteWheat: wheatList.length, outer: outerList.length, rocks: rockSpots.length } };
}

// =========================================================================
// 8. BUSTLING MARKET STALLS, MERCHANT CARTS, STREETLAMPS & PROP CLUSTERS!
//    Adds vibrant lived-in storytelling across the Central Plaza & 4 Avenues!
// =========================================================================
function buildStreetLifeProps() {
  const root = grp();
  const propMat = createMorningCityMat(0);
  const L = [];
  const propObstacles = [];

  const TIMBER = [0.26, 0.15, 0.08, 1];
  const WOOD_L = [0.44, 0.29, 0.15, 1];
  const STONE  = [0.58, 0.56, 0.52, 5];
  const IRON   = [0.16, 0.17, 0.20, 3];
  const SACK   = [0.74, 0.65, 0.48, 2];
  const APPLE  = [0.78, 0.16, 0.14, 2];
  const MELON  = [0.88, 0.66, 0.16, 2];
  const CLAY   = [0.64, 0.34, 0.20, 5];

  const addMarketStall = (x, z, yaw, stripeCol) => {
    const M4 = T4([x, 0, z], [0, yaw, 0]);
    const W = 7.4, D = 3.8, H = 5.4;
    // 4 Corner timber posts + counter table
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        L.push([beveledBox(0.32, H, 0.32, 0.04), M4.clone().multiply(T4([sx * W * 0.46, H * 0.5, sz * D * 0.44])), TIMBER]);
      }
    }
    L.push([beveledBox(W, 1.9, D * 0.62, 0.08), M4.clone().multiply(T4([0, 0.95, D * 0.12])), WOOD_L]);
    // Striped fabric canopy roof (colorful from aerial view!)
    for (let s = -2; s <= 2; s++) {
      const col = s % 2 === 0 ? stripeCol : [0.92, 0.90, 0.84, 2];
      L.push([beveledBox(W / 5 + 0.05, 0.22, D + 1.2, 0.04), M4.clone().multiply(T4([s * (W / 5), H + 0.15, 0], [0.22, 0, 0])), col]);
    }
    // Goods on the counter: fruit crates, pottery jars & grain sacks
    L.push([beveledBox(1.5, 0.65, 1.2, 0.05), M4.clone().multiply(T4([-2.1, 2.2, D * 0.12])), WOOD_L]);
    for (let k = -1; k <= 1; k++) L.push([new THREE.SphereGeometry(0.28, 7, 6), M4.clone().multiply(T4([-2.1 + k * 0.4, 2.6, D * 0.12])), APPLE]);
    L.push([beveledBox(1.5, 0.65, 1.2, 0.05), M4.clone().multiply(T4([0.1, 2.2, D * 0.12])), WOOD_L]);
    for (let k = -1; k <= 1; k++) L.push([new THREE.SphereGeometry(0.30, 7, 6), M4.clone().multiply(T4([0.1 + k * 0.4, 2.6, D * 0.12])), MELON]);
    L.push([new THREE.CylinderGeometry(0.38, 0.48, 1.15, 9), M4.clone().multiply(T4([2.2, 2.45, D * 0.12])), CLAY]);
    // Side grain sacks & barrel beside stall
    L.push([new THREE.SphereGeometry(0.75, 9, 7), M4.clone().multiply(T4([-W * 0.5 - 0.8, 0.68, 0.2], [0, 0, 0], [1.1, 0.88, 0.95])), SACK]);
    L.push([new THREE.CylinderGeometry(0.68, 0.62, 1.9, 10), M4.clone().multiply(T4([W * 0.5 + 0.85, 0.95, 0.1])), WOOD_L]);
    propObstacles.push({ x, z, r: 5.2 });
  };

  const addMerchantCart = (x, z, yaw) => {
    const M4 = T4([x, 0, z], [0, yaw, 0]);
    // Timber cargo bed + side rails + pull shafts
    L.push([beveledBox(3.4, 0.35, 5.2, 0.06), M4.clone().multiply(T4([0, 1.45, 0])), WOOD_L]);
    for (const sx of [-1, 1]) {
      L.push([beveledBox(0.24, 1.15, 5.2, 0.04), M4.clone().multiply(T4([sx * 1.62, 2.15, 0])), TIMBER]);
      L.push([beveledBox(0.22, 0.22, 2.6, 0.03), M4.clone().multiply(T4([sx * 1.05, 1.15, 3.6], [0.26, 0, 0])), TIMBER]);
      // Spoked wooden wheels
      L.push([new THREE.CylinderGeometry(1.35, 1.35, 0.28, 12), M4.clone().multiply(T4([sx * 1.92, 1.35, 0], [0, 0, PI * 0.5])), TIMBER]);
      L.push([new THREE.CylinderGeometry(0.35, 0.35, 0.42, 8), M4.clone().multiply(T4([sx * 1.92, 1.35, 0], [0, 0, PI * 0.5])), IRON]);
    }
    // Cargo stacked inside cart (crates, barrel & sacks!)
    L.push([beveledBox(1.6, 1.5, 1.6, 0.08), M4.clone().multiply(T4([-0.55, 2.35, -1.1], [0, 0.12, 0])), WOOD_L]);
    L.push([new THREE.CylinderGeometry(0.66, 0.62, 1.75, 10), M4.clone().multiply(T4([0.75, 2.45, -0.8])), TIMBER]);
    L.push([new THREE.SphereGeometry(0.82, 9, 7), M4.clone().multiply(T4([0.1, 2.25, 1.05], [0, 0, 0], [1.2, 0.82, 1.0])), SACK]);
    propObstacles.push({ x, z, r: 4.2 });
  };

  const addCrateBarrelCluster = (x, z, yaw) => {
    const M4 = T4([x, 0, z], [0, yaw, 0]);
    L.push([beveledBox(1.85, 1.85, 1.85, 0.09), M4.clone().multiply(T4([-0.9, 0.92, 0], [0, 0.2, 0])), WOOD_L]);
    L.push([beveledBox(1.35, 1.35, 1.35, 0.07), M4.clone().multiply(T4([-0.8, 2.48, -0.1], [0, -0.3, 0])), TIMBER]);
    L.push([new THREE.CylinderGeometry(0.72, 0.66, 2.0, 10), M4.clone().multiply(T4([1.05, 1.0, 0.35])), WOOD_L]);
    L.push([new THREE.CylinderGeometry(0.75, 0.75, 0.16, 10), M4.clone().multiply(T4([1.05, 1.5, 0.35]),), IRON]);
    L.push([new THREE.SphereGeometry(0.70, 9, 7), M4.clone().multiply(T4([0.35, 0.62, -1.25], [0, 0, 0], [1.1, 0.85, 0.95])), SACK]);
    propObstacles.push({ x, z, r: 3.0 });
  };

  // 8 Vibrant Market Stalls around the outer edge of the Central Plaza (`r ≈ 36.2u`, clear of all 4 avenues & pools!)
  const stallSpecs = [
    [ 25.5,  25.5, -PI * 0.75, [0.76, 0.22, 0.18, 2]],
    [-25.5,  25.5,  PI * 0.75, [0.18, 0.44, 0.74, 2]],
    [ 25.5, -25.5, -PI * 0.25, [0.18, 0.54, 0.34, 2]],
    [-25.5, -25.5,  PI * 0.25, [0.84, 0.56, 0.16, 2]],
    [ 15.2,  52.0, -PI * 0.50, [0.18, 0.44, 0.74, 2]],
    [-15.2,  52.0,  PI * 0.50, [0.76, 0.22, 0.18, 2]],
    [ 15.2, -52.0, -PI * 0.50, [0.84, 0.56, 0.16, 2]],
    [-15.2, -52.0,  PI * 0.50, [0.18, 0.54, 0.34, 2]],
  ];
  for (const [sx, sz, sy, scol] of stallSpecs) addMarketStall(sx, sz, sy, scol);

  // 6 Parked Merchant Handcarts along the wide avenues & near the South/North Gates!
  const cartSpecs = [
    [ 13.5,  86.0, -0.22],
    [-13.8,  72.0,  0.18],
    [ 13.8, -74.0,  2.95],
    [-13.5, -88.0, -2.85],
    [ 68.0,  12.5,  1.45],
    [-68.0, -12.5, -1.65],
  ];
  for (const [cx, cz, cy] of cartSpecs) addMerchantCart(cx, cz, cy);

  // 12 Crate & Barrel Supply Clusters along street corners, plaza benches & gate flanks
  const clusterSpecs = [
    [ 16.8,  34.5, 0.4], [-16.8,  34.5, -0.5],
    [ 16.8, -34.5, 1.1], [-16.8, -34.5, -1.2],
    [ 34.5,  16.5, 0.2], [-34.5,  16.5, -0.3],
    [ 34.5, -16.5, 0.8], [-34.5, -16.5, -0.9],
    [ 13.2, 108.0, 0.5], [-13.2, 108.0, -0.4],
    [ 13.2,-108.0, 0.7], [-13.2,-108.0, -0.6],
  ];
  for (const [px, pz, py] of clusterSpecs) addCrateBarrelCluster(px, pz, py);

  // 16 Slender Wrought-Iron Morning Streetlamps lining the 4 radial avenues
  for (const d of [56, 94]) {
    for (const s of [-1, 1]) {
      for (const [lx, lz] of [[s * 11.8, d], [s * 11.8, -d], [d, s * 11.2], [-d, s * 11.2]]) {
        L.push([new THREE.CylinderGeometry(0.45, 0.58, 1.1, 8), T4([lx, 0.55, lz]), STONE]);
        L.push([new THREE.CylinderGeometry(0.14, 0.20, 7.2, 7), T4([lx, 4.2, lz]), IRON]);
        L.push([new THREE.SphereGeometry(0.42, 8, 6), T4([lx, 8.0, lz]), [0.85, 0.90, 0.96, 4]]);
      }
    }
  }

  const mesh = M(merge(L), propMat, null, root);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { root, propObstacles };
}

// =========================================================================
// MASTER BUILDER: buildUnbeatableMorningWorld()
// =========================================================================
export function buildUnbeatableMorningWorld() {
  const root = grp();
  const terrain = buildMorningTerrain();
  const plaza = buildCentralPlazaAndRock();
  const { root: city, buildings } = buildExpandedCityAndWalls();
  const streetProps = buildStreetLifeProps();
  const allObstacles = [...buildings, ...streetProps.propObstacles];
  const trees = buildMorningTrees(allObstacles);
  const meadow = buildMeadowLife(allObstacles);

  root.add(terrain, plaza, city, streetProps.root, trees, meadow.root);
  return { root, obstacles: allObstacles, stats: { buildings: buildings.length, props: streetProps.propObstacles.length, ...meadow.stats } };
}
