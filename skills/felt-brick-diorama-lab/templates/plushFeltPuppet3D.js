/**
 * plushFeltPuppet3D.js — Felt-on-Bricks Studio v5.1 3D Seamless Plush Felt Puppet Engine
 *
 * Full 360° sculpted "Stuffed Wool-Felt & Chunky Knit Miniature Doll" character factory
 * engineered for Adaptive 60/40 Hybrid Interlocking Toy-Brick + Sculta PBR Worlds:
 *
 *  - Procedural 512x512 mottled felted-wool & chunky V-stitch knit PBR Normal/Albedo maps + 3D stitches
 *  - Zero-GC In-Place Seamless Continuous Bent Cloth Limbs (arms & legs bend smoothly without ball-joint seams)
 *  - Balanced Chibi Leg Proportions (PELVIS_BASE_Y = 1.12, soles planted strictly at y = 0.000 + Contact AO)
 *  - 6-Point Nintendo / Animal Crossing Cute Face + Open-Ended 14-Channel Parametric Composer (`composeExpression`):
 *      * 25%-smaller glossy dark-espresso oval bead eyes in subtle recessed orbital sockets + 1 crisp catchlight
 *      * Independent L/R brows (`browLift/Tilt/Squeeze`), eyes (`open/wide/star/happy ^/blink u/squeeze ><`) & thin upper/lower lids
 *      * 10 Surface-Conforming Flush Mouths projected analytically onto `headSurfaceZ(x, y)` (0% 90° side-profile protrusion!)
 *      * Dynamic real-time airbrushed cheek blush (`setBlush(0..2)`) baked in vertexColors (zero 3D cheek discs)
 *      * 3D Diegetic Facial FX: translucent welling & curved-cheek rolling tears, temple sweat drop, golden sparkles, breath puffs & sob tremble
 *  - Collision-Safe 2-Bone Arm IK (`solveIKToLocalTarget` with live Torso & Rotated-Head Keep-Out Guard + `palmOffset` + `getHeadSurfacePoint`)
 *  - Analytical 2-Bone Leg IK (`solveLegIKToPelvisLocal`) + Automatic Exact Floor-Plane Sole Clamp (`preventFloorPenetration`)
 *  - Interactive Props: `createArticulatedStorybook()` (opening leather covers + bending 3D flipping page + exterior cover grips)
 *    and tall-bail under-palm `hand_lantern` (`createMiniatureHandheldProp`).
 */

import * as THREE from 'three';

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function heightToNormal(heightCanvas, strength = 2.4, rx = 1, ry = 1) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const ctx = out.getContext('2d');
  const img = ctx.createImageData(w, h);
  const dst = img.data;
  const sample = (x, y) => src[((((y % h) + h) % h) * w + (((x % w) + w) % w)) * 4] / 255;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1), t = sample(x, y - 1), tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y), r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1), b = sample(x, y + 1), br = sample(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(out);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 4;
  return tex;
}

let _sharedPlushTextures = null;

/**
 * Generates shared procedural 512x512 wool-felt fiber normal/mottle maps,
 * chunky V-stitch wool knit maps, striped sailor knit albedo, and soft boot AO.
 */
function getPlushTextures() {
  if (_sharedPlushTextures) return _sharedPlushTextures;
  const size = 512;

  // 1. Felted Wool Fiber Height & Mottled Micro-Variation
  const feltH = document.createElement('canvas');
  feltH.width = size; feltH.height = size;
  const fCtx = feltH.getContext('2d');
  const fRand = seededRand(7701);
  fCtx.fillStyle = '#808080';
  fCtx.fillRect(0, 0, size, size);

  // Soft cloudy felting density patches
  for (let i = 0; i < 160; i++) {
    const x = fRand() * size, y = fRand() * size, r = 14 + fRand() * 38;
    const v = 104 + Math.floor(fRand() * 52);
    const g = fCtx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${v},${v},${v},0.28)`);
    g.addColorStop(1, `rgba(${v},${v},${v},0)`);
    fCtx.fillStyle = g;
    fCtx.beginPath();
    fCtx.arc(x, y, r, 0, Math.PI * 2);
    fCtx.fill();
  }
  // Thousands of fine intertwined wool fibers
  for (let i = 0; i < 4200; i++) {
    const x = fRand() * size, y = fRand() * size;
    const ang = fRand() * Math.PI * 2;
    const len = 7 + fRand() * 18;
    const v = fRand() > 0.45 ? 168 + Math.floor(fRand() * 76) : 34 + Math.floor(fRand() * 68);
    fCtx.strokeStyle = `rgba(${v},${v},${v},0.34)`;
    fCtx.lineWidth = 0.8 + fRand() * 1.4;
    fCtx.beginPath();
    fCtx.moveTo(x, y);
    fCtx.quadraticCurveTo(
      x + Math.cos(ang + 0.5) * len * 0.5,
      y + Math.sin(ang + 0.5) * len * 0.5,
      x + Math.cos(ang) * len,
      y + Math.sin(ang) * len
    );
    fCtx.stroke();
  }
  const feltNormal = heightToNormal(feltH, 2.8, 3.0, 3.0);

  // Subtle grayscale mottle albedo multiplier (keeps wool richly organic, never flat RGB!)
  const mottleC = document.createElement('canvas');
  mottleC.width = size; mottleC.height = size;
  const mCtx = mottleC.getContext('2d');
  mCtx.fillStyle = '#efefef';
  mCtx.fillRect(0, 0, size, size);
  const mRand = seededRand(7702);
  for (let i = 0; i < 240; i++) {
    const x = mRand() * size, y = mRand() * size, r = 16 + mRand() * 42;
    const v = 216 + Math.floor(mRand() * 38);
    const g = mCtx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${v},${v},${v},0.32)`);
    g.addColorStop(1, `rgba(${v},${v},${v},0)`);
    mCtx.fillStyle = g;
    mCtx.beginPath();
    mCtx.arc(x, y, r, 0, Math.PI * 2);
    mCtx.fill();
  }
  for (let i = 0; i < 2800; i++) {
    const x = mRand() * size, y = mRand() * size;
    const ang = mRand() * Math.PI * 2;
    const len = 6 + mRand() * 14;
    const v = mRand() > 0.5 ? 255 : 196;
    mCtx.strokeStyle = `rgba(${v},${v},${v},0.22)`;
    mCtx.lineWidth = 1.1;
    mCtx.beginPath();
    mCtx.moveTo(x, y);
    mCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    mCtx.stroke();
  }
  const feltMottle = new THREE.CanvasTexture(mottleC);
  feltMottle.wrapS = THREE.RepeatWrapping;
  feltMottle.wrapT = THREE.RepeatWrapping;
  feltMottle.repeat.set(2.4, 2.4);
  feltMottle.colorSpace = THREE.SRGBColorSpace;

  // 2. Chunky V-Stitch Wool Knit Height Map (for sailor sweater & knitted cap!)
  const knitH = document.createElement('canvas');
  knitH.width = size; knitH.height = size;
  const kCtx = knitH.getContext('2d');
  kCtx.fillStyle = '#383838';
  kCtx.fillRect(0, 0, size, size);
  const cols = 16, rows = 20;
  const cw = size / cols, rh = size / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = (c + 0.5) * cw;
      const cy = (r + 0.5) * rh;
      // Left & right arms of each chunky knit "V" loop
      kCtx.lineCap = 'round';
      kCtx.lineWidth = cw * 0.34;
      kCtx.strokeStyle = '#dcdcdc';
      kCtx.beginPath();
      kCtx.moveTo(cx - cw * 0.28, cy - rh * 0.32);
      kCtx.lineTo(cx - cw * 0.04, cy + rh * 0.30);
      kCtx.stroke();
      kCtx.beginPath();
      kCtx.moveTo(cx + cw * 0.28, cy - rh * 0.32);
      kCtx.lineTo(cx + cw * 0.04, cy + rh * 0.30);
      kCtx.stroke();
    }
  }
  const knitNormal = heightToNormal(knitH, 3.6, 2.2, 2.2);

  // 3. Striped Sailor Wool Knit Albedo (Cream & Deep Navy Breton Stripes!)
  const stripeC = document.createElement('canvas');
  stripeC.width = size; stripeC.height = size;
  const sCtx = stripeC.getContext('2d');
  const numStripes = 10;
  const sh = size / numStripes;
  for (let i = 0; i < numStripes; i++) {
    sCtx.fillStyle = i % 2 === 0 ? '#f0e5ce' : '#1c3b5e';
    sCtx.fillRect(0, i * sh, size, sh);
  }
  // Overlay gentle knit shade variation
  sCtx.globalAlpha = 0.16;
  sCtx.drawImage(knitH, 0, 0);
  const sailorStripeMap = new THREE.CanvasTexture(stripeC);
  sailorStripeMap.wrapS = THREE.RepeatWrapping;
  sailorStripeMap.wrapT = THREE.RepeatWrapping;
  sailorStripeMap.colorSpace = THREE.SRGBColorSpace;

  // 4. Soft Warm Charcoal Boot Contact AO Texture
  const aoC = document.createElement('canvas');
  aoC.width = 128; aoC.height = 128;
  const aCtx = aoC.getContext('2d');
  const ag = aCtx.createRadialGradient(64, 64, 10, 64, 64, 62);
  ag.addColorStop(0.0, 'rgba(12, 8, 5, 0.94)');
  ag.addColorStop(0.55, 'rgba(15, 10, 7, 0.56)');
  ag.addColorStop(1.0, 'rgba(18, 12, 8, 0.0)');
  aCtx.fillStyle = ag;
  aCtx.fillRect(0, 0, 128, 128);
  const bootAOTex = new THREE.CanvasTexture(aoC);

  _sharedPlushTextures = { feltNormal, feltMottle, knitNormal, sailorStripeMap, bootAOTex };
  return _sharedPlushTextures;
}

/**
 * Creates a V6.2 Cinema-Grade tactile mottled wool-felt MeshPhysicalMaterial with:
 *  - Macro Wool-Fuzz Fresnel Rim Halo (`fuzzIntensity`) catching top/rim moonlight & lanterns organically
 *  - Automatic Night-Safe Warm Skin Subsurface Wrap (`isSkin: true`) so ALL skin tones stay warm & glowing at night!
 *  - Zero extra draw calls, zero Intel Arc clearcoat stalls (ERR-45 compliant!).
 */
export const MOOD_EMISSIVE_SCALES = {
  morning_sunlit: 0.25,
  golden_village: 0.28,
  crimson_dawn: 0.42,
  cozy_hearth_interior: 0.45,
  stormy_rain: 0.72,
  twilight_lanterns: 0.80,
  moonlit_sapphire_courtyard: 0.95,
};

export function createPlushFeltMat(hex, {
  roughness = 0.95,
  sheen = 0.92,
  sheenRoughness = 0.56,
  normalStrength = 0.65,
  side = THREE.FrontSide,
  isKnit = false,
  customMap = null,
  fuzzIntensity = 0.25,
  isSkin = false,
  emissiveScale = 0.45,
} = {}) {
  const tex = getPlushTextures();
  const base = new THREE.Color(hex);
  const sheenCol = new THREE.Color(
    Math.min(1, base.r * 1.24 + 0.14),
    Math.min(1, base.g * 1.22 + 0.12),
    Math.min(1, base.b * 1.18 + 0.10)
  );
  const mat = new THREE.MeshPhysicalMaterial({
    color: customMap ? 0xffffff : base,
    map: customMap || tex.feltMottle,
    normalMap: isKnit ? tex.knitNormal : tex.feltNormal,
    normalScale: new THREE.Vector2(normalStrength, normalStrength),
    roughness,
    metalness: 0.0,
    sheen,
    sheenColor: sheenCol,
    sheenRoughness,
    envMapIntensity: isSkin ? 0.30 : 0.34,
    side,
  });

  // Inject lightweight light-coupled macro wool-fuzz Fresnel rim & warm skin subsurface wrap!
  const skinWarm = isSkin ? 0.24 : 0.0;
  const v62Uniforms = {
    uV62Fuzz: { value: fuzzIntensity },
    uV62SkinWarm: { value: skinWarm },
    uV62EmissiveScale: { value: emissiveScale },
  };
  mat.userData.v62Uniforms = v62Uniforms;
  mat.customProgramCacheKey = () => `v62_plush_fuzz_coupled_${isSkin ? 'skin' : 'wool'}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uV62Fuzz = v62Uniforms.uV62Fuzz;
    shader.uniforms.uV62SkinWarm = v62Uniforms.uV62SkinWarm;
    shader.uniforms.uV62EmissiveScale = v62Uniforms.uV62EmissiveScale;
    shader.fragmentShader =
      `uniform float uV62Fuzz;\nuniform float uV62SkinWarm;\nuniform float uV62EmissiveScale;\n` +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        // V6.2 Light-Coupled Macro Wool-Fuzz Fresnel Rim Halo + Warm Subsurface Skin Glow
        vec3 v62N = normalize( normal );
        vec3 v62V = normalize( vViewPosition );
        float v62NdotV = clamp( dot( v62N, v62V ), 0.0, 1.0 );
        float v62Fres = pow( 1.0 - v62NdotV, 2.50 );
        float v62TopBias = 0.42 + 0.58 * clamp( v62N.y * 0.5 + 0.5, 0.0, 1.0 );
        vec3 v62FuzzTint = mix( diffuseColor.rgb, vec3( 1.0, 0.96, 0.90 ), 0.44 );
        float v62FuzzScale = mix( 0.45, 1.0, clamp( uV62EmissiveScale, 0.0, 1.5 ) );
        outgoingLight += v62FuzzTint * v62Fres * v62TopBias * uV62Fuzz * v62FuzzScale;
        if ( uV62SkinWarm > 0.001 ) {
          vec3 v62Sss = vec3( 1.0, 0.54, 0.34 ) * diffuseColor.rgb * ( 0.34 + 0.66 * v62Fres );
          outgoingLight += v62Sss * uV62SkinWarm * clamp( uV62EmissiveScale, 0.0, 1.5 );
        }
        #include <opaque_fragment>
        `
      );
  };
  return mat;
}

/**
 * Creates real 3D waxed embroidery thread running stitches along any 3D curve!
 */
function create3DStitchesOnCurve(points, {
  count = 16,
  stitchLen = 0.052,
  radius = 0.011,
  color = 0xf3e4c6,
  closed = false,
} = {}) {
  const curve = new THREE.CatmullRomCurve3(points, closed);
  const geo = new THREE.CapsuleGeometry(radius, stitchLen, 4, 8);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.72,
    metalness: 0.0,
  });
  const inst = new THREE.InstancedMesh(geo, mat, count);
  inst.castShadow = false;
  inst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  for (let i = 0; i < count; i++) {
    const u = closed ? i / count : (i + 0.5) / count;
    const pt = curve.getPointAt(u);
    const tan = curve.getTangentAt(u).normalize();
    q.setFromUnitVectors(up, tan);
    dummy.position.copy(pt);
    dummy.quaternion.copy(q);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}

/**
 * Helper to create a properly outward-normal stuffed rounded limb/tail piece
 * (points strictly ordered BOTTOM -> TOP for THREE.LatheGeometry outward winding!).
 */
function createPlushLimbMesh(rTop, rBot, len, mat) {
  const pts = [];
  const segs = 12;
  // LatheGeometry requires y increasing (bottom -> top) so normals point strictly OUTWARD!
  for (let i = 0; i <= segs; i++) {
    const u = i / segs; // 0 = bottom (-len) -> 1 = top (0)
    const y = -len * (1 - u);
    const t = 1 - u; // 0 = top -> 1 = bottom
    let r;
    if (u < 0.14) r = rBot * Math.sin((u / 0.14) * (Math.PI / 2));
    else if (u > 0.86) r = rTop * Math.sin(((1 - u) / 0.14) * (Math.PI / 2));
    else {
      const baseR = rTop * (1 - t) + rBot * t;
      r = baseR * (1 + Math.sin(u * Math.PI) * 0.08);
    }
    pts.push(new THREE.Vector2(Math.max(0.002, r), y));
  }
  const geo = new THREE.LatheGeometry(pts, 20);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Zero-GC In-Place Seamless Bent Plush Cloth/Trouser Tube Updater!
 * Allocates BufferGeometry ONCE and updates vertices & normals IN-PLACE at 60fps —
 * silky smooth continuous limb bending with ZERO joint cuts, ZERO GC pauses, ZERO inverted normals!
 */
function createSeamlessPlushTubeGeometry(tubularSegs = 24, radialSegs = 18) {
  const vertCount = (tubularSegs + 1) * (radialSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = [];

  let uvIdx = 0;
  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    for (let j = 0; j <= radialSegs; j++) {
      uvs[uvIdx++] = j / radialSegs;
      uvs[uvIdx++] = u * 0.88;
    }
  }
  for (let i = 1; i <= tubularSegs; i++) {
    for (let j = 1; j <= radialSegs; j++) {
      const a = (radialSegs + 1) * (i - 1) + (j - 1);
      const b = (radialSegs + 1) * i + (j - 1);
      const c = (radialSegs + 1) * i + j;
      const d = (radialSegs + 1) * (i - 1) + j;
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.userData = { tubularSegs, radialSegs };
  return geo;
}

const _tubeP = new THREE.Vector3();
const _tubeN = new THREE.Vector3();
const _tubeB = new THREE.Vector3();
const _tubeNorm = new THREE.Vector3();

function updateSeamlessPlushTubeInPlace(geo, points, rStart, rEnd) {
  const { tubularSegs, radialSegs } = geo.userData;
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
  const frames = curve.computeFrenetFrames(tubularSegs, false);

  const posAttr = geo.attributes.position;
  const normAttr = geo.attributes.normal;
  const posArr = posAttr.array;
  const normArr = normAttr.array;

  let ptr = 0;
  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    curve.getPointAt(u, _tubeP);
    _tubeN.copy(frames.normals[i]);
    _tubeB.copy(frames.binormals[i]);

    const r = (rStart * (1 - u) + rEnd * u) * (1.0 + Math.sin(u * Math.PI) * 0.04);

    for (let j = 0; j <= radialSegs; j++) {
      const v = (j / radialSegs) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      _tubeNorm.set(
        cos * _tubeN.x + sin * _tubeB.x,
        cos * _tubeN.y + sin * _tubeB.y,
        cos * _tubeN.z + sin * _tubeB.z
      ).normalize();

      posArr[ptr] = _tubeP.x + r * _tubeNorm.x;
      posArr[ptr + 1] = _tubeP.y + r * _tubeNorm.y;
      posArr[ptr + 2] = _tubeP.z + r * _tubeNorm.z;

      normArr[ptr] = _tubeNorm.x;
      normArr[ptr + 1] = _tubeNorm.y;
      normArr[ptr + 2] = _tubeNorm.z;
      ptr += 3;
    }
  }
  posAttr.needsUpdate = true;
  normAttr.needsUpdate = true;
  geo.computeBoundingSphere();
}

/**
 * Generates a hand-painted Pixar / Laika Stylized Iris CanvasTexture:
 *  - Rich outer dark limbal ring for emotional depth
 *  - Multi-layered radial iris fibers in 3 warm/cool harmonic shades
 *  - Soft golden collarette glow around a crisp deep velvety pupil
 */
const _irisTexCache = new Map();
function getPixarIrisTexture(irisHex = 0x8f5622) {
  if (_irisTexCache.has(irisHex)) return _irisTexCache.get(irisHex);
  const sz = 256;
  const c = document.createElement('canvas');
  c.width = sz; c.height = sz;
  const ctx = c.getContext('2d');
  const cx = sz / 2, cy = sz / 2, R = sz * 0.48;

  const base = new THREE.Color(irisHex);
  const darkLimb = base.clone().multiplyScalar(0.32);
  const brightMid = base.clone().offsetHSL(0.02, 0.08, 0.16);
  const warmRing = base.clone().lerp(new THREE.Color(0xe8be68), 0.45);

  ctx.clearRect(0, 0, sz, sz);

  // 1. Richly saturated outer limbal ring -> deep velvety colored iris -> luminous warm inner fibers
  const bg = ctx.createRadialGradient(cx, cy, R * 0.42, cx, cy, R);
  bg.addColorStop(0.00, `#${warmRing.getHexString()}`);
  bg.addColorStop(0.48, `#${brightMid.getHexString()}`);
  bg.addColorStop(0.78, `#${base.getHexString()}`);
  bg.addColorStop(0.92, `#${darkLimb.getHexString()}`);
  bg.addColorStop(0.98, '#0c080a');
  bg.addColorStop(1.00, 'rgba(12, 8, 10, 0.0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();

  // 2. Painterly radial iris fibers (handcrafted Pixar/Laika depth!)
  const rand = seededRand(irisHex ^ 9913);
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2 + (rand() - 0.5) * 0.04;
    const r0 = R * (0.48 + rand() * 0.10);
    const r1 = R * (0.84 + rand() * 0.10);
    ctx.strokeStyle = rand() > 0.42
      ? `rgba(${Math.round(warmRing.r * 255)}, ${Math.round(warmRing.g * 255)}, ${Math.round(warmRing.b * 255)}, 0.48)`
      : `rgba(${Math.round(darkLimb.r * 255)}, ${Math.round(darkLimb.g * 255)}, ${Math.round(darkLimb.b * 255)}, 0.55)`;
    ctx.lineWidth = 1.6 + rand() * 2.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // 3. Soft upper-eyelid occlusion shadow across top 26% of iris (instant warm Pixar depth!)
  const lidSh = ctx.createLinearGradient(0, cy - R, 0, cy + R * 0.20);
  lidSh.addColorStop(0.0, 'rgba(10, 6, 14, 0.52)');
  lidSh.addColorStop(0.48, 'rgba(10, 6, 14, 0.16)');
  lidSh.addColorStop(1.0, 'rgba(10, 6, 14, 0.0)');
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.96, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = lidSh;
  ctx.fillRect(0, 0, sz, sz);
  ctx.restore();

  // 4. Large soulful deep velvety black central pupil (54% of iris — warm & appealing, NEVER pinprick!)
  const pGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, R * 0.54);
  pGrad.addColorStop(0.0, '#070508');
  pGrad.addColorStop(0.86, '#0d090e');
  pGrad.addColorStop(1.0, 'rgba(13, 9, 14, 0.0)');
  ctx.fillStyle = pGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.54, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  _irisTexCache.set(irisHex, tex);
  return tex;
}

/**
 * Built-in story-adaptive visual archetypes (100% unnamed, reusable for any story!)
 */
/**
 * V6.2 Cast Silhouette Proportion Presets (instant cast variety across stories!)
 */
export const PLUSH_BODY_PROFILES = {
  standard:    { torsoW: 1.00, torsoH: 1.00, torsoD: 1.00, headScale: 1.00, armLenScale: 1.00 },
  youth:       { torsoW: 0.90, torsoH: 0.90, torsoD: 0.92, headScale: 1.05, armLenScale: 0.96 },
  wise_elder:  { torsoW: 1.08, torsoH: 1.15, torsoD: 1.06, headScale: 0.96, armLenScale: 1.08 },
  plump_jolly: { torsoW: 1.18, torsoH: 0.98, torsoD: 1.16, headScale: 1.00, armLenScale: 1.02 },
  slim_agile:  { torsoW: 0.86, torsoH: 1.12, torsoD: 0.88, headScale: 0.98, armLenScale: 1.04 },
};

export const PLUSH_ARCHETYPES = {
  spice_merchant: {
    bodyType: 'wise_elder',
    skinColor: 0xdca57c,
    cheekColor: 0xd96e5a,
    tunicColor: 0xefe3c8,
    vestColor: 0x165e6d,
    vestTrimColor: 0xd9a13b,
    cloakColor: 0x1e2c54, // Rich starlight-indigo scholar shoulder mantle!
    sashColor: 0xa62c22,
    pantsColor: 0x4b3b30,
    bootColor: 0x442414,
    stitchColor: 0xf4e3be,
    hairColor: 0x3b2316,
    irisColor: 0xb86820, // Warm gleaming amber-hazel glass-doll iris crescent!
    headgear: 'turban',
    turbanColor: 0xb23225,
    turbanBandColor: 0xdfb14c,
    beard: 'full_tufted',
    hasVest: true,
    hasCloak: true,
    hasScarf: false,
    stripedSweater: false,
    scale: 1.04,
  },
  harbor_sailor: {
    bodyType: 'youth',
    skinColor: 0xecc09c,
    cheekColor: 0xe07b6e,
    tunicColor: 0xf0e5ce,
    vestColor: 0x1e4369,
    vestTrimColor: 0xdca03a,
    sashColor: 0x6b3a1e,
    pantsColor: 0x2b3e54,
    bootColor: 0x5c361c,
    stitchColor: 0xf5ebd2,
    hairColor: 0x3d2415,
    irisColor: 0x2a7eb8, // Soulful gleaming Mediterranean sapphire-blue iris crescent!
    headgear: 'sailor_cap',
    capColor: 0x1a385a,
    capCuffColor: 0xb83828,
    scarfColor: 0xd88828,
    beard: 'none',
    hasVest: false,
    hasCloak: false,
    hasScarf: true,
    stripedSweater: true,
    scale: 0.98,
  },
};

export const EXPRESSION_PRESETS = {
  Neutral:      { browLiftL: 0.000, browLiftR: 0.000, browTiltL:  0.06, browTiltR: -0.06, browSqueeze: 0.0, eyeModeL: 'open',    eyeModeR: 'open',    lidTopL: 0.00, lidTopR: 0.00, lidBotL: 0.00, lidBotR: 0.00, mouth: 'smile',       mouthOpen: 0.00, mouthWidth: 1.00, blush: 1.00, fx: {} },
  WarmTalk:     { browLiftL: 0.018, browLiftR: 0.018, browTiltL:  0.08, browTiltR: -0.08, browSqueeze: 0.0, eyeModeL: 'open',    eyeModeR: 'open',    lidTopL: 0.00, lidTopR: 0.00, lidBotL: 0.05, lidBotR: 0.05, mouth: 'warm_open',   mouthOpen: 0.35, mouthWidth: 0.96, blush: 1.05, fx: {} },
  Happy:        { browLiftL: 0.025, browLiftR: 0.025, browTiltL:  0.12, browTiltR: -0.12, browSqueeze: 0.0, eyeModeL: 'happy',   eyeModeR: 'happy',   lidTopL: 0.00, lidTopR: 0.00, lidBotL: 0.00, lidBotR: 0.00, mouth: 'smile',       mouthOpen: 0.00, mouthWidth: 1.06, blush: 1.15, fx: {} },
  Laugh:        { browLiftL: 0.044, browLiftR: 0.044, browTiltL:  0.16, browTiltR: -0.16, browSqueeze: 0.0, eyeModeL: 'happy',   eyeModeR: 'happy',   lidTopL: 0.00, lidTopR: 0.00, lidBotL: 0.00, lidBotR: 0.00, mouth: 'open_laugh',  mouthOpen: 0.78, mouthWidth: 1.04, blush: 1.35, fx: { sparkles: 0.75 } },
  AweSparkle:   { browLiftL: 0.058, browLiftR: 0.058, browTiltL:  0.16, browTiltR: -0.16, browSqueeze: 0.0, eyeModeL: 'star',    eyeModeR: 'star',    lidTopL: 0.00, lidTopR: 0.00, lidBotL: 0.00, lidBotR: 0.00, mouth: 'warm_open',   mouthOpen: 0.55, mouthWidth: 0.92, blush: 1.25, fx: { sparkles: 1.0 } },
  Surprised:    { browLiftL: 0.068, browLiftR: 0.068, browTiltL:  0.18, browTiltR: -0.18, browSqueeze: 0.0, eyeModeL: 'wide',    eyeModeR: 'wide',    lidTopL: 0.00, lidTopR: 0.00, lidBotL: 0.00, lidBotR: 0.00, mouth: 'shock_o',     mouthOpen: 0.55, mouthWidth: 1.00, blush: 0.65, fx: {} },
  Gasp:         { browLiftL: 0.074, browLiftR: 0.074, browTiltL:  0.22, browTiltR: -0.22, browSqueeze: 0.0, eyeModeL: 'wide',    eyeModeR: 'wide',    lidTopL: 0.00, lidTopR: 0.00, lidBotL: 0.00, lidBotR: 0.00, mouth: 'shock_o',     mouthOpen: 0.75, mouthWidth: 0.95, mouthQuiver: 0.45, blush: 0.45, fx: { headTremble: 0.35 } },
  Thinking:     { browLiftL: 0.048, browLiftR: -0.012,browTiltL:  0.14, browTiltR:  0.22, browSqueeze: 0.0, eyeModeL: 'open',    eyeModeR: 'open',    lidTopL: 0.00, lidTopR: 0.24, lidBotL: 0.00, lidBotR: 0.00, mouth: 'smirk',       mouthOpen: 0.00, mouthWidth: 0.94, blush: 0.90, fx: {} },
  Smug:         { browLiftL: 0.038, browLiftR: -0.010,browTiltL: -0.08, browTiltR:  0.24, browSqueeze: 0.0, eyeModeL: 'open',    eyeModeR: 'open',    lidTopL: 0.24, lidTopR: 0.30, lidBotL: 0.08, lidBotR: 0.08, mouth: 'smirk',       mouthOpen: 0.00, mouthWidth: 1.06, blush: 1.05, fx: {} },
  Angry:        { browLiftL: -0.028,browLiftR: -0.028,browTiltL: -0.42, browTiltR:  0.42, browSqueeze: 0.7, eyeModeL: 'open',    eyeModeR: 'open',    lidTopL: 0.34, lidTopR: 0.34, lidBotL: 0.14, lidBotR: 0.14, mouth: 'frown',       mouthOpen: 0.15, mouthWidth: 1.00, blush: 1.25, fx: {} },
  Determined:   { browLiftL: -0.024,browLiftR: -0.024,browTiltL: -0.36, browTiltR:  0.36, browSqueeze: 0.8, eyeModeL: 'open',    eyeModeR: 'open',    lidTopL: 0.26, lidTopR: 0.26, lidBotL: 0.22, lidBotR: 0.22, mouth: 'grit_teeth',  mouthOpen: 0.35, mouthWidth: 1.04, blush: 1.15, fx: {} },
  Worried:      { browLiftL: 0.034, browLiftR: 0.034, browTiltL:  0.36, browTiltR: -0.36, browSqueeze: 0.5, eyeModeL: 'open',    eyeModeR: 'open',    lidTopL: 0.10, lidTopR: 0.10, lidBotL: 0.14, lidBotR: 0.14, mouth: 'frown',       mouthOpen: 0.10, mouthWidth: 0.94, blush: 0.85, fx: {} },
  CryWelling:   { browLiftL: 0.042, browLiftR: 0.042, browTiltL:  0.44, browTiltR: -0.44, browSqueeze: 0.7, eyeModeL: 'open',    eyeModeR: 'open',    lidTopL: 0.06, lidTopR: 0.06, lidBotL: 0.26, lidBotR: 0.26, mouth: 'tremble_cry', mouthOpen: 0.22, mouthWidth: 0.90, mouthQuiver: 0.65, blush: 1.35, fx: { tears: 'welling', headTremble: 0.25 } },
  CryStreaming: { browLiftL: 0.046, browLiftR: 0.046, browTiltL:  0.48, browTiltR: -0.48, browSqueeze: 0.85,eyeModeL: 'open',    eyeModeR: 'open',    lidTopL: 0.08, lidTopR: 0.08, lidBotL: 0.32, lidBotR: 0.32, mouth: 'tremble_cry', mouthOpen: 0.52, mouthWidth: 0.96, mouthQuiver: 0.95, blush: 1.55, fx: { tears: 'streaming', headTremble: 0.45 } },
  CrySqueeze:   { browLiftL: 0.032, browLiftR: 0.032, browTiltL:  0.50, browTiltR: -0.50, browSqueeze: 1.0, eyeModeL: 'squeeze', eyeModeR: 'squeeze', lidTopL: 0.00, lidTopR: 0.00, lidBotL: 0.00, lidBotR: 0.00, mouth: 'tremble_cry', mouthOpen: 0.72, mouthWidth: 1.02, mouthQuiver: 1.00, blush: 1.65, fx: { tears: 'burst', headTremble: 0.65 } },
  NervousSweat: { browLiftL: 0.044, browLiftR: 0.012, browTiltL:  0.30, browTiltR: -0.18, browSqueeze: 0.3, eyeModeL: 'open',    eyeModeR: 'open',    lidTopL: 0.08, lidTopR: 0.14, lidBotL: 0.12, lidBotR: 0.12, mouth: 'pout',        mouthOpen: 0.00, mouthWidth: 0.92, mouthOffsetX: 0.018, blush: 1.40, fx: { sweat: 1.0 } },
  ShyWhisper:   { browLiftL: 0.022, browLiftR: 0.022, browTiltL:  0.18, browTiltR: -0.18, browSqueeze: 0.1, eyeModeL: 'open',    eyeModeR: 'open',    lidTopL: 0.12, lidTopR: 0.12, lidBotL: 0.16, lidBotR: 0.16, mouth: 'whisper_o',   mouthOpen: 0.34, mouthWidth: 0.84, blush: 1.68, fx: {} },
  Relieved:     { browLiftL: 0.030, browLiftR: 0.030, browTiltL:  0.22, browTiltR: -0.22, browSqueeze: 0.0, eyeModeL: 'blink',   eyeModeR: 'blink',   lidTopL: 0.00, lidTopR: 0.00, lidBotL: 0.00, lidBotR: 0.00, mouth: 'smile',       mouthOpen: 0.00, mouthWidth: 1.04, blush: 1.25, fx: { sweat: 0.85, breathPuff: 0.9 } },
  Pout:         { browLiftL: -0.008,browLiftR: -0.008,browTiltL: -0.16, browTiltR:  0.16, browSqueeze: 0.3, eyeModeL: 'open',    eyeModeR: 'open',    lidTopL: 0.18, lidTopR: 0.18, lidBotL: 0.10, lidBotR: 0.10, mouth: 'pout',        mouthOpen: 0.00, mouthWidth: 0.88, blush: 1.35, fx: {} },

  // =========================================================================
  // V6.4 8-FAMILY × 3-TIER ESCALATION REACTION SYSTEM (Low / Mid / High)
  // 100% Adapted to 3D Wool-Felt Glass-Doll Plush Style (ZERO 2D stickers!)
  // =========================================================================
  // 1. ENERGY (Quiet Focus -> Bright Eager -> Fired-Up Hyper Spark!)
  EnergyLow:      { browLiftL: 0.015, browLiftR: 0.015, browTiltL:  0.04, browTiltR: -0.04, browSqueeze: 0.0, eyeModeL: 'wide',     eyeModeR: 'wide',     lidTopL: 0.00, lidTopR: 0.00, lidBotL: 0.00, lidBotR: 0.00, mouth: 'flat_line',    mouthOpen: 0.00, mouthWidth: 0.72, blush: 0.65, fx: {} },
  EnergyMid:      { browLiftL: 0.040, browLiftR: 0.040, browTiltL:  0.12, browTiltR: -0.12, browSqueeze: 0.0, eyeModeL: 'wide',     eyeModeR: 'wide',     lidTopL: 0.00, lidTopR: 0.00, lidBotL: 0.04, lidBotR: 0.04, mouth: 'smile',        mouthOpen: 0.00, mouthWidth: 1.05, blush: 1.15, fx: {} },
  EnergyHigh:     { browLiftL: 0.022, browLiftR: 0.022, browTiltL: -0.44, browTiltR:  0.44, browSqueeze: 0.6, eyeModeL: 'wide',     eyeModeR: 'wide',     lidTopL: 0.00, lidTopR: 0.00, lidBotL: 0.14, lidBotR: 0.14, mouth: 'open_laugh',   mouthOpen: 0.62, mouthWidth: 1.02, blush: 1.38, fx: { sparkles: 0.90 } },

  // 2. ANGER (Annoyed Glare -> Heated Scowl -> Boiling Steam & Felt Vein Pop!)
  AngerLow:       { browLiftL: -0.018,browLiftR: -0.018,browTiltL: -0.18, browTiltR:  0.18, browSqueeze: 0.3, eyeModeL: 'open',     eyeModeR: 'open',     lidTopL: 0.48, lidTopR: 0.48, lidTiltL: -0.08, lidTiltR: 0.08, lidBotL: 0.06, lidBotR: 0.06, mouth: 'flat_line',   mouthOpen: 0.00, mouthWidth: 0.96, blush: 0.95, fx: {} },
  AngerMid:       { browLiftL: -0.030,browLiftR: -0.030,browTiltL: -0.46, browTiltR:  0.46, browSqueeze: 0.8, eyeModeL: 'open',     eyeModeR: 'open',     lidTopL: 0.50, lidTopR: 0.50, lidTiltL: -0.34, lidTiltR: 0.34, lidBotL: 0.12, lidBotR: 0.12, mouth: 'angry_sneer', mouthOpen: 0.00, mouthWidth: 1.04, blush: 1.55, fx: { angerSteam: 0.45 } },
  AngerHigh:      { browLiftL: -0.038,browLiftR: -0.038,browTiltL: -0.58, browTiltR:  0.58, browSqueeze: 1.0, eyeModeL: 'wide',     eyeModeR: 'wide',     lidTopL: 0.54, lidTopR: 0.54, lidTiltL: -0.42, lidTiltR: 0.42, lidBotL: 0.16, lidBotR: 0.16, mouth: 'grit_teeth',  mouthOpen: 0.50, mouthWidth: 1.16, blush: 1.95, fx: { angerVein: 1.0, angerSteam: 1.0, headTremble: 0.45 } },

  // 3. CONFIDENCE (Defeated Tired -> Suave Smirk -> Cool Kitty-Grin ':3'!)
  ConfidenceLow:  { browLiftL: 0.022, browLiftR: 0.022, browTiltL:  0.34, browTiltR: -0.34, browSqueeze: 0.2, eyeModeL: 'open',     eyeModeR: 'open',     lidTopL: 0.44, lidTopR: 0.44, lidTiltL:  0.26, lidTiltR: -0.26, lidBotL: 0.18, lidBotR: 0.18, mouth: 'frown',    mouthOpen: 0.00, mouthWidth: 0.72, blush: 0.65, fx: { tears: 'welling', gloomDrops: 0.75 } },
  ConfidenceMid:  { browLiftL: 0.038, browLiftR: 0.014, browTiltL:  0.14, browTiltR: -0.06, browSqueeze: 0.0, eyeModeL: 'open',     eyeModeR: 'open',     lidTopL: 0.47, lidTopR: 0.47, lidTiltL:  0.00, lidTiltR:  0.00, lidBotL: 0.06, lidBotR: 0.06, mouth: 'smirk',    mouthOpen: 0.00, mouthWidth: 1.04, blush: 1.12, fx: {} },
  ConfidenceHigh: { browLiftL: 0.044, browLiftR: 0.044, browTiltL:  0.12, browTiltR: -0.12, browSqueeze: 0.0, eyeModeL: 'open',     eyeModeR: 'open',     lidTopL: 0.50, lidTopR: 0.50, lidTiltL:  0.04, lidTiltR: -0.04, lidBotL: 0.08, lidBotR: 0.08, mouth: 'cat_smug', mouthOpen: 0.00, mouthWidth: 1.08, blush: 1.32, fx: { sparkles: 0.45 } },

  // 4. INSTABILITY (Blank Pinpoint Stare -> Asymmetric Twitch -> Unhinged Manic Grin!)
  InstabilityLow: { browLiftL: 0.046, browLiftR: 0.046, browTiltL:  0.00, browTiltR:  0.00, browSqueeze: 0.0, eyeModeL: 'pinpoint', eyeModeR: 'pinpoint', lidTopL: 0.00, lidTopR: 0.00, lidBotL: 0.00, lidBotR: 0.00, mouth: 'flat_line', mouthOpen: 0.00, mouthWidth: 0.68, blush: 0.35, fx: {} },
  InstabilityMid: { browLiftL: 0.056, browLiftR: 0.020, browTiltL:  0.16, browTiltR: -0.08, browSqueeze: 0.0, eyeModeL: 'pinpoint', eyeModeR: 'pinpoint', eyeScaleL: 1.16, eyeScaleR: 0.90, lidTopL: 0.00, lidTopR: 0.00, lidBotL: 0.00, lidBotR: 0.00, mouth: 'smile', mouthOpen: 0.00, mouthWidth: 1.08, blush: 0.50, fx: { headTremble: 0.25 } },
  InstabilityHigh:{ browLiftL: 0.068, browLiftR: 0.032, browTiltL:  0.22, browTiltR: -0.18, browSqueeze: 0.0, eyeModeL: 'pinpoint', eyeModeR: 'pinpoint', eyeScaleL: 1.24, eyeScaleR: 1.04, lidTopL: 0.00, lidTopR: 0.00, lidBotL: 0.00, lidBotR: 0.00, mouth: 'manic_grin', mouthOpen: 0.68, mouthWidth: 1.22, blush: 0.55, fx: { headTremble: 0.68, sweat: 0.85 } },

  // 5. EVIL / MISCHIEVOUS (Sly Squint -> Plotting Grin -> Full Scheming Wicked Smirk!)
  EvilLow:        { browLiftL: -0.018,browLiftR: -0.018,browTiltL: -0.22, browTiltR:  0.22, browSqueeze: 0.3, eyeModeL: 'open',     eyeModeR: 'open',     lidTopL: 0.48, lidTopR: 0.48, lidTiltL: -0.18, lidTiltR: 0.18, lidBotL: 0.10, lidBotR: 0.10, mouth: 'flat_line',     mouthOpen: 0.00, mouthWidth: 0.46, blush: 0.55, fx: {} },
  EvilMid:        { browLiftL: -0.026,browLiftR: -0.012,browTiltL: -0.38, browTiltR:  0.30, browSqueeze: 0.6, eyeModeL: 'open',     eyeModeR: 'open',     lidTopL: 0.50, lidTopR: 0.46, lidTiltL: -0.32, lidTiltR: 0.28, lidBotL: 0.12, lidBotR: 0.10, mouth: 'mischief_grin', mouthOpen: 0.34, mouthWidth: 1.08, blush: 1.15, fx: {} },
  EvilHigh:       { browLiftL: -0.040,browLiftR: -0.040,browTiltL: -0.60, browTiltR:  0.60, browSqueeze: 1.0, eyeModeL: 'open',     eyeModeR: 'open',     lidTopL: 0.54, lidTopR: 0.54, lidTiltL: -0.44, lidTiltR: 0.44, lidBotL: 0.16, lidBotR: 0.16, mouth: 'mischief_grin', mouthOpen: 0.62, mouthWidth: 1.26, blush: 1.75, fx: { gloomDrops: 0.90 } },

  // 6. SHY / FLUSTERED (Rosy Bashful -> Tender Blush -> Huge Watery Flustered Melt!)
  ShyLow:         { browLiftL: 0.036, browLiftR: 0.036, browTiltL:  0.28, browTiltR: -0.28, browSqueeze: 0.1, eyeModeL: 'wide',     eyeModeR: 'wide',     lidTopL: 0.00, lidTopR: 0.00, lidBotL: 0.06, lidBotR: 0.06, mouth: 'flat_line',    mouthOpen: 0.00, mouthWidth: 0.60, blush: 1.82, fx: {} },
  ShyMid:         { browLiftL: 0.042, browLiftR: 0.042, browTiltL:  0.34, browTiltR: -0.34, browSqueeze: 0.2, eyeModeL: 'open',     eyeModeR: 'open',     lidTopL: 0.16, lidTopR: 0.16, lidTiltL:  0.18, lidTiltR: -0.18, lidBotL: 0.10, lidBotR: 0.10, mouth: 'smile',    mouthOpen: 0.00, mouthWidth: 0.72, blush: 2.08, fx: {} },
  ShyHigh:        { browLiftL: 0.052, browLiftR: 0.052, browTiltL:  0.46, browTiltR: -0.46, browSqueeze: 0.4, eyeModeL: 'huge_glossy', eyeModeR: 'huge_glossy', lidTopL: 0.00, lidTopR: 0.00, lidBotL: 0.12, lidBotR: 0.12, mouth: 'wavy_fluster', mouthOpen: 0.56, mouthWidth: 1.04, mouthQuiver: 0.55, blush: 2.38, fx: { sweat: 0.95, tears: 'welling', headTremble: 0.35 } },

  // 7. HMPH / UNIMPRESSED (Deadpan Stare -> Tight Pinch -> Flat-Dash Zero-Patience Squint!)
  HmphLow:        { browLiftL: -0.008,browLiftR: -0.008,browTiltL:  0.00, browTiltR:  0.00, browSqueeze: 0.0, eyeModeL: 'open',     eyeModeR: 'open',     lidTopL: 0.48, lidTopR: 0.48, lidBotL: 0.06, lidBotR: 0.06, mouth: 'flat_line',  mouthOpen: 0.00, mouthWidth: 0.86, blush: 0.60, fx: {} },
  HmphMid:        { browLiftL: -0.018,browLiftR: -0.018,browTiltL: -0.04, browTiltR:  0.04, browSqueeze: 0.2, eyeModeL: 'open',     eyeModeR: 'open',     lidTopL: 0.62, lidTopR: 0.62, lidBotL: 0.14, lidBotR: 0.14, mouth: 'hmph_pinch', mouthOpen: 0.00, mouthWidth: 0.92, blush: 1.25, fx: {} },
  HmphHigh:       { browLiftL: -0.024,browLiftR: -0.024,browTiltL: -0.18, browTiltR:  0.18, browSqueeze: 0.4, eyeModeL: 'flat_line',eyeModeR: 'flat_line',lidTopL: 0.00, lidTopR: 0.00, lidBotL: 0.00, lidBotR: 0.00, mouth: 'hmph_pinch', mouthOpen: 0.00, mouthWidth: 0.80, blush: 1.10, fx: {} },

  // 8. FUWA! / WONDER & FLUFF (Cozy Sleepy Sigh -> Innocent Curious 'o' -> Massive Starry Doll-Eye Awe!)
  FuwaLow:        { browLiftL: 0.016, browLiftR: 0.016, browTiltL:  0.12, browTiltR: -0.12, browSqueeze: 0.0, eyeModeL: 'flat_line',  eyeModeR: 'flat_line',  lidTopL: 0.00, lidTopR: 0.00, lidBotL: 0.00, lidBotR: 0.00, mouth: 'whisper_o',  mouthOpen: 0.22, mouthWidth: 0.82, blush: 1.20, fx: {} },
  FuwaMid:        { browLiftL: 0.046, browLiftR: 0.046, browTiltL:  0.16, browTiltR: -0.16, browSqueeze: 0.0, eyeModeL: 'wide',       eyeModeR: 'wide',       lidTopL: 0.00, lidTopR: 0.00, lidBotL: 0.00, lidBotR: 0.00, mouth: 'whisper_o',  mouthOpen: 0.42, mouthWidth: 0.95, blush: 1.45, fx: {} },
  FuwaHigh:       { browLiftL: 0.064, browLiftR: 0.064, browTiltL:  0.20, browTiltR: -0.20, browSqueeze: 0.0, eyeModeL: 'huge_glossy',eyeModeR: 'huge_glossy',lidTopL: 0.00, lidTopR: 0.00, lidBotL: 0.00, lidBotR: 0.00, mouth: 'open_laugh', mouthOpen: 0.72, mouthWidth: 0.94, blush: 1.85, fx: { sparkles: 1.0 } },
};

export const REACTION_FAMILIES = {
  Energy:      ['EnergyLow', 'EnergyMid', 'EnergyHigh'],
  Anger:       ['AngerLow', 'AngerMid', 'AngerHigh'],
  Confidence:  ['ConfidenceLow', 'ConfidenceMid', 'ConfidenceHigh'],
  Instability: ['InstabilityLow', 'InstabilityMid', 'InstabilityHigh'],
  Evil:        ['EvilLow', 'EvilMid', 'EvilHigh'],
  Shy:         ['ShyLow', 'ShyMid', 'ShyHigh'],
  Hmph:        ['HmphLow', 'HmphMid', 'HmphHigh'],
  Fuwa:        ['FuwaLow', 'FuwaMid', 'FuwaHigh'],
};

export const VALID_ARCHETYPES = Object.keys(PLUSH_ARCHETYPES);
export const VALID_HEADGEAR = ['none', 'turban', 'sailor_cap'];
export const VALID_BEARDS = ['none', 'full_tufted'];
export const VALID_HAIR_STYLES = ['none', 'curly_tuft', 'parted_neat', 'spiky_short', 'bob_wavy', 'braided_bun'];

const VISEME_SHAPES = {
  closed: { open: 0.00, width: 1.00 },
  mbp:    { open: 0.04, width: 0.92 },
  aa:     { open: 0.80, width: 1.04 },
  ah:     { open: 0.72, width: 1.02 },
  ee:     { open: 0.44, width: 1.24 },
  ih:     { open: 0.38, width: 1.16 },
  oo:     { open: 0.64, width: 0.74 },
  oh:     { open: 0.68, width: 0.82 },
  ou:     { open: 0.56, width: 0.72 },
  fv:     { open: 0.28, width: 1.08 },
  ff:     { open: 0.28, width: 1.08 },
  th:     { open: 0.32, width: 1.06 },
  l:      { open: 0.40, width: 1.00 },
  r:      { open: 0.36, width: 0.90 },
};

/**
 * Builds a complete, articulated, 360° 3D Plush Felt Puppet!
 */
export function createPlushFeltPuppet(options = {}) {
  // Fail-fast config validation (zero silent bald/broken puppets on typos!)
  if (options.archetype !== undefined && !VALID_ARCHETYPES.includes(options.archetype)) {
    throw new Error(
      `Invalid plush puppet archetype "${options.archetype}". Valid archetypes: ${VALID_ARCHETYPES.join(', ')}`
    );
  }
  const baseArch = typeof options.archetype === 'string'
    ? PLUSH_ARCHETYPES[options.archetype]
    : PLUSH_ARCHETYPES.spice_merchant;
  const cfg = { hairStyle: 'none', ...baseArch, ...options };

  if (!VALID_HEADGEAR.includes(cfg.headgear)) {
    throw new Error(
      `Invalid plush puppet headgear "${cfg.headgear}". Valid headgear: ${VALID_HEADGEAR.join(', ')}`
    );
  }
  if (!VALID_BEARDS.includes(cfg.beard)) {
    throw new Error(
      `Invalid plush puppet beard "${cfg.beard}". Valid beards: ${VALID_BEARDS.join(', ')}`
    );
  }
  if (!VALID_HAIR_STYLES.includes(cfg.hairStyle)) {
    throw new Error(
      `Invalid plush puppet hairStyle "${cfg.hairStyle}". Valid hairStyle values: ${VALID_HAIR_STYLES.join(', ')}`
    );
  }

  let currentEmissiveScale = options.emissiveScale !== undefined
    ? Number(options.emissiveScale)
    : (options.lightingMood && MOOD_EMISSIVE_SCALES[options.lightingMood] !== undefined
      ? MOOD_EMISSIVE_SCALES[options.lightingMood]
      : 0.45);
  const feltMats = [];
  const makePuppetFeltMat = (hex, matOpts = {}) => {
    const m = createPlushFeltMat(hex, { emissiveScale: currentEmissiveScale, ...matOpts });
    feltMats.push(m);
    return m;
  };

  const bodyP = PLUSH_BODY_PROFILES[cfg.bodyType || 'standard'] || PLUSH_BODY_PROFILES.standard;
  const tex = getPlushTextures();

  // V6.2 Materials (Light-coupled Macro Wool-Fuzz Fresnel Rim + Warm Skin Subsurface Scatter!)
  const skinMat = makePuppetFeltMat(cfg.skinColor, { normalStrength: 0.24, sheen: 0.88, fuzzIntensity: 0.16, isSkin: true });
  const cheekMat = makePuppetFeltMat(cfg.cheekColor, { normalStrength: 0.40, sheen: 0.65, fuzzIntensity: 0.14, isSkin: true });
  const tunicMat = cfg.stripedSweater
    ? makePuppetFeltMat(0xffffff, { isKnit: true, customMap: tex.sailorStripeMap, normalStrength: 0.56, sheen: 0.94, fuzzIntensity: 0.28 })
    : makePuppetFeltMat(cfg.tunicColor, { normalStrength: 0.70, sheen: 0.94, fuzzIntensity: 0.26 });
  const vestMat = makePuppetFeltMat(cfg.vestColor, { normalStrength: 0.84, sheen: 0.96, fuzzIntensity: 0.30, side: THREE.DoubleSide });
  const sashMat = makePuppetFeltMat(cfg.sashColor, { normalStrength: 0.78, sheen: 0.92, fuzzIntensity: 0.26 });
  const pantsMat = makePuppetFeltMat(cfg.pantsColor, { normalStrength: 0.78, sheen: 0.88, fuzzIntensity: 0.22 });
  const bootMat = makePuppetFeltMat(cfg.bootColor, { normalStrength: 0.65, roughness: 0.86, sheen: 0.55, fuzzIntensity: 0.12 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x221812, roughness: 0.88 });
  const hairMat = makePuppetFeltMat(cfg.hairColor, { normalStrength: 0.90, sheen: 0.92, fuzzIntensity: 0.28 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe0aa3a, metalness: 0.84, roughness: 0.25 });
  // V6.2 Glossy Glass-Resin Bead Eye Material (wet cornea shine — ONLY material retaining clearcoat!)
  const cuteBeadEyeMat = new THREE.MeshPhysicalMaterial({
    color: 0x140c08,
    roughness: 0.05,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 0.48,
  });
  const irisCrescentMat = new THREE.MeshStandardMaterial({
    color: cfg.irisColor || 0x9c5a20,
    emissive: new THREE.Color(cfg.irisColor || 0x9c5a20),
    emissiveIntensity: 0.55,
    roughness: 0.12,
    metalness: 0.05,
  });
  const crispCatchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const softSubCatchMat = new THREE.MeshBasicMaterial({ color: 0xdceeff, transparent: true, opacity: 0.78 });
  // Soft matte embroidered dark cocoa thread for happy curved eye arcs, closed blinks & thin gentle smiles
  const lineThreadMat = makePuppetFeltMat(0x2d1812, { roughness: 0.92, sheen: 0.45, normalStrength: 0.35, fuzzIntensity: 0.08 });
  // Dedicated Head Skin Material supporting soft airbrushed cheek blush & orbital socket shading via vertexColors + light-coupled Warm Skin SSS!
  const headSkinMat = makePuppetFeltMat(0xffffff, { normalStrength: 0.20, sheen: 0.88, fuzzIntensity: 0.16, isSkin: true });
  headSkinMat.vertexColors = true;
  const mouthCavityMat = new THREE.MeshStandardMaterial({
    color: 0x3b1218,
    roughness: 0.94,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const tongueMat = makePuppetFeltMat(0xe06670, { normalStrength: 0.30, sheen: 0.55 });
  tongueMat.side = THREE.DoubleSide;
  tongueMat.polygonOffset = true;
  tongueMat.polygonOffsetFactor = -4;
  tongueMat.polygonOffsetUnits = -4;
  const toothMat = makePuppetFeltMat(0xfaf2e4, { normalStrength: 0.25, sheen: 0.45 });
  toothMat.side = THREE.DoubleSide;
  toothMat.polygonOffset = true;
  toothMat.polygonOffsetFactor = -4;
  toothMat.polygonOffsetUnits = -4;

  // Root & Hierarchy (y = 0.000 guaranteed sole plane!)
  const root = new THREE.Group();
  root.name = cfg.name || 'PlushFeltPuppet3D';

  const bodyRoot = new THREE.Group();
  bodyRoot.scale.setScalar(cfg.scale || 1.0);
  root.add(bodyRoot);

  // Dynamic grounded Contact AO shadow discs under each boot!
  const footAOMat = new THREE.MeshBasicMaterial({
    map: tex.bootAOTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const footShadowL = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.78), footAOMat);
  footShadowL.rotation.x = -Math.PI / 2;
  footShadowL.position.set(-0.22, 0.015, 0.04);
  footShadowL.renderOrder = 3;
  const footShadowR = footShadowL.clone();
  footShadowR.position.set(0.22, 0.015, 0.04);
  bodyRoot.add(footShadowL, footShadowR);

  // Pelvis / Hip Pivot (Original cute balanced chibi proportions: 1.12, soles grounded strictly at y = 0.000!)
  const PELVIS_BASE_Y = 1.12;
  const pelvis = new THREE.Group();
  pelvis.position.set(0, PELVIS_BASE_Y, 0);
  bodyRoot.add(pelvis);

  // =========================================================================
  // 1. SEAMLESS CONTINUOUS BENT PLUSH TROUSER LEGS + PROMINENT STITCHED BOOTS!
  //    (Zero-GC In-Place Vertex Deformation at 60fps -> silky smooth knees & natural strides!)
  // =========================================================================
  const LEG_UPPER_LEN = 0.38;
  const LEG_LOWER_LEN = 0.40;

  function buildLeg(side) {
    const s = side === 'L' ? -1 : 1;
    const hipOrigin = new THREE.Vector3(s * 0.22, 0.00, 0);

    const tubeGeo = createSeamlessPlushTubeGeometry(22, 18);
    const tubeMesh = new THREE.Mesh(tubeGeo, pantsMat);
    tubeMesh.castShadow = true;
    tubeMesh.receiveShadow = true;
    pelvis.add(tubeMesh);

    // Ankle + Prominent Sculpted Stitched Felt Boot seated strictly at y = 0.000 (1.34 - 0.49 - 0.51 - 0.34 = 0.000!)
    const ankle = new THREE.Group();
    ankle.position.set(hipOrigin.x, hipOrigin.y - (LEG_UPPER_LEN + LEG_LOWER_LEN), 0);
    pelvis.add(ankle);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.156, 0.152, 0.17, 20), bootMat);
    cuff.position.set(0, -0.02, 0.02);
    cuff.castShadow = true;
    cuff.receiveShadow = true;
    ankle.add(cuff);

    const bootUpper = new THREE.Mesh(new THREE.SphereGeometry(0.185, 20, 14), bootMat);
    bootUpper.scale.set(0.96, 0.88, 1.62);
    bootUpper.position.set(0, -0.18, 0.12);
    bootUpper.castShadow = true;
    bootUpper.receiveShadow = true;
    ankle.add(bootUpper);

    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.182, 0.188, 0.07, 20), soleMat);
    sole.scale.set(0.97, 1.0, 1.58);
    sole.position.set(0, -0.305, 0.12);
    sole.castShadow = true;
    sole.receiveShadow = true;
    ankle.add(sole);

    const weltPts = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      weltPts.push(new THREE.Vector3(Math.cos(a) * 0.180, -0.26, 0.12 + Math.sin(a) * 0.285));
    }
    ankle.add(create3DStitchesOnCurve(weltPts, { count: 16, stitchLen: 0.036, radius: 0.0085, color: cfg.stitchColor, closed: true }));

    // Zero-GC In-Place kinematics solver for silky 60fps leg/knee bending (supports lateral hipZ splay for dives/crouches!)
    const axisX = new THREE.Vector3(1, 0, 0);
    const axisZ = new THREE.Vector3(0, 0, 1);
    const updateLegKinematics = (hipX, kneeX, ankX, hipZ = 0) => {
      const pHipTop = new THREE.Vector3(hipOrigin.x, hipOrigin.y + 0.09, hipOrigin.z);
      const pHip = hipOrigin.clone();
      const vUpper = new THREE.Vector3(0, -LEG_UPPER_LEN, 0).applyAxisAngle(axisX, hipX).applyAxisAngle(axisZ, hipZ);
      const pKnee = pHip.clone().add(vUpper);
      const vLower = new THREE.Vector3(0, -LEG_LOWER_LEN, 0).applyAxisAngle(axisX, hipX + kneeX).applyAxisAngle(axisZ, hipZ * 0.6);
      const pAnkle = pKnee.clone().add(vLower);
      const pBootTuck = pAnkle.clone().add(vLower.clone().normalize().multiplyScalar(0.06));

      updateSeamlessPlushTubeInPlace(tubeGeo, [pHipTop, pHip, pKnee, pBootTuck], 0.156, 0.128);

      ankle.position.copy(pAnkle);
      ankle.rotation.set(hipX + kneeX + ankX, 0, hipZ * 0.6);
      return pAnkle;
    };

    // Analytical 2-Bone Leg IK in pelvis-local space (for exact foot-planted stair climbing & uneven ground!)
    const solveLegIKToPelvisLocal = (ankleTargetLocal, { footPitch = 0 } = {}) => {
      const pHipTop = new THREE.Vector3(hipOrigin.x, hipOrigin.y + 0.09, hipOrigin.z);
      const pHip = hipOrigin.clone();
      const toT = ankleTargetLocal.clone().sub(pHip);
      const maxReach = LEG_UPPER_LEN + LEG_LOWER_LEN - 0.008;
      const minReach = Math.abs(LEG_UPPER_LEN - LEG_LOWER_LEN) + 0.05;
      const d = Math.max(minReach, Math.min(maxReach, toT.length()));
      const dir = toT.lengthSq() > 1e-6 ? toT.normalize() : new THREE.Vector3(0, -1, 0);

      const cosA = Math.max(-1, Math.min(1, (LEG_UPPER_LEN * LEG_UPPER_LEN + d * d - LEG_LOWER_LEN * LEG_LOWER_LEN) / (2 * LEG_UPPER_LEN * d)));
      const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

      // Knees bend strictly FORWARD (+Z) with tiny natural outward splay!
      const pole = new THREE.Vector3(s * 0.08, 0.05, 1.0).normalize();
      const bendDir = pole.sub(dir.clone().multiplyScalar(pole.dot(dir)));
      if (bendDir.lengthSq() < 1e-5) bendDir.set(0, 0, 1);
      bendDir.normalize();

      const pKnee = pHip.clone()
        .addScaledVector(dir, LEG_UPPER_LEN * cosA)
        .addScaledVector(bendDir, LEG_UPPER_LEN * sinA);
      const pAnkle = pHip.clone().addScaledVector(dir, d);
      const lowerDir = pAnkle.clone().sub(pKnee).normalize();
      const pBootTuck = pAnkle.clone().addScaledVector(lowerDir, 0.06);

      updateSeamlessPlushTubeInPlace(tubeGeo, [pHipTop, pHip, pKnee, pBootTuck], 0.156, 0.128);

      ankle.position.copy(pAnkle);
      // Keep boot flat horizontally on stair tread (countering pelvis pitch if any)!
      ankle.rotation.set(footPitch, 0, 0);
      return pAnkle;
    };

    return { hipOrigin, tubeMesh, ankle, updateLegKinematics, solveLegIKToPelvisLocal };
  }
  const legL = buildLeg('L');
  const legR = buildLeg('R');

  // =========================================================================
  // 2. STUFFED 360° PLUSH TORSO, TAILORED GARMENTS, SASH & 3D STITCHES
  // =========================================================================
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.0, 0);
  pelvis.add(torsoPivot);

  // V6.2 Proportion-Scaled Torso Shell Group (keeps shoulders, neck & secondary cloth 100% aligned to bodyType!)
  const torsoVisual = new THREE.Group();
  torsoVisual.scale.set(bodyP.torsoW, bodyP.torsoH, bodyP.torsoD);
  torsoPivot.add(torsoVisual);

  // Soft stuffed pear-shaped plush body (LatheGeometry y = -0.10 .. +0.94)
  const torsoProfile = [
    new THREE.Vector2(0.01, -0.12),
    new THREE.Vector2(0.32, -0.09),
    new THREE.Vector2(0.45, 0.04),
    new THREE.Vector2(0.47, 0.24),
    new THREE.Vector2(0.44, 0.48),
    new THREE.Vector2(0.39, 0.72),
    new THREE.Vector2(0.28, 0.86),
    new THREE.Vector2(0.18, 0.94),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 30);
  torsoGeo.scale(1.02, 1.0, 0.88);
  const torsoMesh = new THREE.Mesh(torsoGeo, tunicMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoVisual.add(torsoMesh);

  // Tunic lower skirt hem flare (trimmed cleanly at hip height so full trousers & prominent boots read clearly!)
  const skirtGeo = new THREE.CylinderGeometry(0.44, 0.47, 0.20, 28, 1, false);
  skirtGeo.scale(1.00, 1.0, 0.86);
  const skirtMesh = new THREE.Mesh(skirtGeo, tunicMat);
  skirtMesh.position.y = 0.03;
  skirtMesh.castShadow = true;
  skirtMesh.receiveShadow = true;
  torsoVisual.add(skirtMesh);

  // 3D Running stitches around lower tunic hem
  const hemPts = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    hemPts.push(new THREE.Vector3(Math.cos(a) * 0.475, -0.04, Math.sin(a) * 0.408));
  }
  torsoVisual.add(create3DStitchesOnCurve(hemPts, { count: 22, stitchLen: 0.046, radius: 0.009, color: cfg.stitchColor, closed: true }));

  // Tailored 360° Open-Front Embroidered Plush Vest (Merchant / Elder archetype!)
  if (cfg.hasVest) {
    const vestProfile = [
      new THREE.Vector2(0.475, 0.05),
      new THREE.Vector2(0.495, 0.26),
      new THREE.Vector2(0.468, 0.50),
      new THREE.Vector2(0.418, 0.74),
      new THREE.Vector2(0.31, 0.86),
    ];
    const vestGeo = new THREE.LatheGeometry(vestProfile, 28, 0.42, Math.PI * 2 - 0.84);
    vestGeo.scale(1.03, 1.0, 0.90);
    const vestMesh = new THREE.Mesh(vestGeo, vestMat);
    vestMesh.castShadow = true;
    vestMesh.receiveShadow = true;
    torsoVisual.add(vestMesh);

    // Decorative gold embroidery trim & 3D stitches down left/right front vest lapels + back center seam!
    for (const side of [-1, 1]) {
      const phi = side * 0.42;
      const lapelPts = vestProfile.map((p) =>
        new THREE.Vector3(Math.sin(phi) * p.x * 1.045, p.y, Math.cos(phi) * p.x * 0.915)
      );
      torsoVisual.add(create3DStitchesOnCurve(lapelPts, { count: 10, stitchLen: 0.044, radius: 0.010, color: cfg.vestTrimColor }));

      // 3 antique hammered brass buttons down each lapel!
      for (let b = 0; b < 3; b++) {
        const yB = 0.26 + b * 0.20;
        const rB = 0.48 - b * 0.025;
        const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.024, 14), brassMat);
        btn.rotation.x = Math.PI / 2;
        btn.rotation.z = -side * 0.35;
        btn.position.set(Math.sin(side * 0.54) * rB * 1.04, yB, Math.cos(side * 0.54) * rB * 0.92);
        torsoVisual.add(btn);
      }
    }
    // Center back hand-sewn seam stitches
    const backPts = vestProfile.map((p) => new THREE.Vector3(0, p.y, -p.x * 0.915));
    torsoVisual.add(create3DStitchesOnCurve(backPts, { count: 10, stitchLen: 0.048, radius: 0.010, color: cfg.vestTrimColor }));
  }

  // V6.2 Flowing Secondary-Motion Scholar's Shoulder Mantle / Capelet (draped strictly BEHIND shoulders -> 0% arm clip!)
  let cloakPivot = null;
  if (cfg.hasCloak) {
    const cloakMat = createPlushFeltMat(cfg.cloakColor || 0x1e2c54, { normalStrength: 0.72, sheen: 0.96, fuzzIntensity: 0.34, side: THREE.DoubleSide });
    // Sculpted plush shoulder yoke collar + twin antique brass star clasps on front collarbones!
    const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.068, 12, 26), cloakMat);
    yoke.rotation.x = Math.PI / 2;
    yoke.scale.set(1.10, 1.0, 0.94);
    yoke.position.set(0, 0.85, -0.02);
    yoke.castShadow = true;
    torsoVisual.add(yoke);
    for (const s of [-1, 1]) {
      const clasp = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), brassMat);
      clasp.scale.set(1.0, 1.0, 0.58);
      clasp.position.set(s * 0.22, 0.83, 0.29);
      torsoVisual.add(clasp);
    }
    const chainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.22, 0.83, 0.30),
      new THREE.Vector3( 0.00, 0.77, 0.35),
      new THREE.Vector3( 0.22, 0.83, 0.30),
    ]);
    torsoVisual.add(new THREE.Mesh(new THREE.TubeGeometry(chainCurve, 12, 0.011, 6, false), brassMat));

    // Flowing rear velvet-felt cape panel hinged at upper back (`cloakPivot` sways smoothly with gestures & turns!)
    cloakPivot = new THREE.Group();
    cloakPivot.position.set(0, 0.84, -0.26);
    torsoVisual.add(cloakPivot);
    const capeProfile = [
      new THREE.Vector2(0.56, -0.92),
      new THREE.Vector2(0.52, -0.62),
      new THREE.Vector2(0.46, -0.32),
      new THREE.Vector2(0.36, -0.08),
      new THREE.Vector2(0.28,  0.00),
    ];
    // Phi centered on -Z (Math.PI): spans [Math.PI - 0.88 .. Math.PI + 0.88] strictly behind the torso!
    const capeGeo = new THREE.LatheGeometry(capeProfile, 20, Math.PI - 0.86, 1.72);
    capeGeo.scale(1.08, 1.0, 0.72);
    const capeMesh = new THREE.Mesh(capeGeo, cloakMat);
    capeMesh.position.set(0, 0, 0.16);
    capeMesh.castShadow = true;
    capeMesh.receiveShadow = true;
    cloakPivot.add(capeMesh);

    // Gold embroidered running stitches along lower cape hem!
    const capeHemPts = [];
    for (let i = 0; i <= 10; i++) {
      const phi = (Math.PI - 0.84) + (i / 10) * 1.68;
      capeHemPts.push(new THREE.Vector3(Math.sin(phi) * 0.56 * 1.08, -0.89, Math.cos(phi) * 0.56 * 0.72 + 0.16));
    }
    cloakPivot.add(create3DStitchesOnCurve(capeHemPts, { count: 14, stitchLen: 0.044, radius: 0.010, color: cfg.vestTrimColor || 0xd9a13b }));
  }

  // Sculpted 360° Waist Sash / Leather Belt + Side Knot Tail
  const sashGeo = new THREE.TorusGeometry(0.455, 0.088, 12, 32);
  sashGeo.rotateX(Math.PI / 2);
  sashGeo.scale(1.03, 1.15, 0.90);
  const sashMesh = new THREE.Mesh(sashGeo, sashMat);
  sashMesh.position.y = 0.14;
  sashMesh.castShadow = true;
  torsoVisual.add(sashMesh);

  let sashTailPivot = null;
  if (cfg.hasVest) {
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), sashMat);
    knot.position.set(-0.44, 0.12, 0.20);
    sashTailPivot = new THREE.Group();
    sashTailPivot.position.set(-0.45, 0.10, 0.20);
    const tail = createPlushLimbMesh(0.075, 0.095, 0.38, sashMat);
    tail.rotation.z = -0.18;
    tail.rotation.x = 0.12;
    sashTailPivot.add(tail);
    torsoVisual.add(knot, sashTailPivot);
  } else {
    // V6.2 Rounded Hand-Cast Antique Brass Frame Belt Buckle + Prong (replaces sharp CG box!)
    const buckleFrame = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.022, 10, 20), brassMat);
    buckleFrame.scale.set(1.18, 0.96, 0.72);
    buckleFrame.position.set(0, 0.14, 0.485);
    const buckleProng = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.068, 4, 8), brassMat);
    buckleProng.rotation.z = Math.PI / 2;
    buckleProng.position.set(-0.02, 0.14, 0.502);
    torsoVisual.add(buckleFrame, buckleProng);
  }

  // V6.2 Cozy Wrapped Chunky-Knit Wool Shoulder Scarf with Hinged Flowing Pillowed Tails & Fringe Knots!
  let frontScarfPivot = null;
  let backScarfPivot = null;
  if (cfg.hasScarf) {
    const scarfMat = createPlushFeltMat(cfg.scarfColor || 0xd88828, { isKnit: true, normalStrength: 0.58, sheen: 0.95, fuzzIntensity: 0.34 });
    const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.108, 16, 28), scarfMat);
    collarRing.rotation.x = Math.PI / 2;
    collarRing.scale.set(1.06, 1.0, 0.95);
    collarRing.position.y = 0.84;
    collarRing.castShadow = true;
    torsoVisual.add(collarRing);

    // Sculpted pillowed wool tails (ZERO sharp box edges!) hinged on pivots for live secondary swing!
    frontScarfPivot = new THREE.Group();
    frontScarfPivot.position.set(0.22, 0.78, 0.34);
    const fTailMesh = createPlushLimbMesh(0.115, 0.128, 0.44, scarfMat);
    fTailMesh.scale.set(1.05, 1.0, 0.42);
    fTailMesh.rotation.set(-0.18, 0.16, 0.12);
    frontScarfPivot.add(fTailMesh);
    for (let k = -1; k <= 1; k++) {
      const tassel = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.055, 4, 6), scarfMat);
      tassel.position.set(0.05 + k * 0.062, -0.45, 0.07);
      frontScarfPivot.add(tassel);
    }
    torsoVisual.add(frontScarfPivot);

    backScarfPivot = new THREE.Group();
    backScarfPivot.position.set(-0.18, 0.78, -0.34);
    const bTailMesh = createPlushLimbMesh(0.135, 0.148, 0.48, scarfMat);
    bTailMesh.scale.set(1.12, 1.0, 0.44);
    bTailMesh.rotation.set(0.22, -0.14, -0.10);
    backScarfPivot.add(bTailMesh);
    backScarfPivot.add(create3DStitchesOnCurve([
      new THREE.Vector3(-0.10, -0.41, -0.09),
      new THREE.Vector3( 0.00, -0.43, -0.10),
      new THREE.Vector3( 0.10, -0.41, -0.09),
    ], { count: 5, stitchLen: 0.036, radius: 0.009, color: cfg.stitchColor }));
    torsoVisual.add(backScarfPivot);
  }

  // =========================================================================
  // 3. SEAMLESS CONTINUOUS BENT PLUSH CLOTH SLEEVES + CUPPED HANDS + CLEAN PROP GRIPS!
  //    (One continuous outward-normal stuffed cloth tube from Chest -> Shoulder -> Elbow -> Wrist!)
  // =========================================================================
  const ARM_UPPER_LEN = 0.35 * bodyP.armLenScale;
  const ARM_LOWER_LEN = 0.34 * bodyP.armLenScale;

  function buildArm(side) {
    const s = side === 'L' ? -1 : 1;
    const shInner = new THREE.Vector3(s * 0.36 * bodyP.torsoW, 0.74 * bodyP.torsoH, 0.01);
    const shOuter = new THREE.Vector3(s * 0.49 * bodyP.torsoW, 0.73 * bodyP.torsoH, 0.02);

    // Zero-GC In-Place seamless cloth sleeve tube (Breton stripes curve smoothly around elbow at 60fps!)
    const sleeveGeo = createSeamlessPlushTubeGeometry(26, 18);
    const sleeveMesh = new THREE.Mesh(sleeveGeo, tunicMat);
    sleeveMesh.castShadow = true;
    sleeveMesh.receiveShadow = true;
    torsoPivot.add(sleeveMesh);

    // Soft stitched sleeve cuff + cupped plush hand + opposable thumb + propSocket riding smoothly on wrist!
    const wrist = new THREE.Group();
    torsoPivot.add(wrist);

    const cuffMat = cfg.hasVest ? vestMat : tunicMat;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.114, 0.118, 0.085, 18), cuffMat);
    cuff.position.y = 0.04;
    cuff.castShadow = true;
    wrist.add(cuff);

    // Classic Adorable Seamless Plush Wool-Felt Mitten Hand + Soft Opposable Thumb (zero separate fingers!)
    // Expressive palm cupping/squash + 3-DOF wrists unlock full Pixar/Disney hand acting while keeping 100% pure plush charm!
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.122, 18, 16), skinMat);
    palm.scale.set(0.95, 1.12, 0.72);
    palm.position.set(0, -0.095, 0.008);
    palm.castShadow = true;
    wrist.add(palm);

    const thumbPivot = new THREE.Group();
    thumbPivot.position.set(-s * 0.082, -0.062, 0.042);
    const thumbMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.062, 6, 10), skinMat);
    thumbMesh.position.set(-s * 0.016, -0.032, 0.018);
    thumbMesh.rotation.set(0.28, 0, s * 0.44);
    thumbMesh.castShadow = true;
    thumbPivot.add(thumbMesh);
    wrist.add(thumbPivot);

    const HAND_POSES = {
      relaxed:      { thumbX: 0.22, thumbZ:  0.14, sx: 0.95, sy: 1.12, sz: 0.72 },
      open_welcome: { thumbX: -0.22, thumbZ: -0.32, sx: 1.06, sy: 1.18, sz: 0.62 },
      point:        { thumbX: 0.52, thumbZ:  0.34, sx: 0.84, sy: 1.28, sz: 0.68 },
      fist:         { thumbX: 0.72, thumbZ:  0.46, sx: 0.96, sy: 0.92, sz: 0.88 },
      wave:         { thumbX: -0.26, thumbZ: -0.38, sx: 1.08, sy: 1.20, sz: 0.60 },
      pinch_explain:{ thumbX: 0.58, thumbZ:  0.36, sx: 0.90, sy: 1.10, sz: 0.76 },
      stop_palm:    { thumbX: -0.10, thumbZ: -0.22, sx: 1.06, sy: 1.18, sz: 0.58 },
    };

    const setHandPose = (poseName = 'relaxed', blend = 1.0) => {
      const p = typeof poseName === 'object' ? { ...HAND_POSES.relaxed, ...poseName } : (HAND_POSES[poseName] || HAND_POSES.relaxed);
      const r = HAND_POSES.relaxed;
      const mix = (a, b) => a + (b - a) * blend;
      // Soft mitten squash/cupping + natural inward thumb curl (zero separate fingers!)
      thumbPivot.rotation.set(-mix(r.thumbX, p.thumbX), 0, s * mix(r.thumbZ, p.thumbZ));
      palm.scale.set(mix(r.sx, p.sx), mix(r.sy, p.sy), mix(r.sz, p.sz));
    };
    setHandPose('relaxed', 1.0);

    const propSocket = new THREE.Group();
    propSocket.name = `PropSocket_${side}`;
    // Flush inside cupped plush palm (front palm surface is z = 0.0958 -> zero +5cm floating gap!)
    propSocket.position.set(0, -0.10, 0.092);
    wrist.add(propSocket);

    // Engine-level Torso & Live-Rotated Head Keep-Out Collision Guard (scales automatically with bodyP!)
    const pushPointOutsideBodyAndHead = (p, margin = 0.115) => {
      // 1. Torso & Scarf Keep-Out Ellipsoid (scaled cleanly by bodyP.torsoW/H/D)
      if (p.y > -0.10 * bodyP.torsoH && p.y < 0.96 * bodyP.torsoH) {
        const cy = 0.42 * bodyP.torsoH;
        const rx = 0.47 * bodyP.torsoW + margin;
        const ry = 0.58 * bodyP.torsoH + margin * 0.35;
        const rz = 0.43 * bodyP.torsoD + margin;
        const ny = (p.y - cy) / ry;
        if (Math.abs(ny) < 0.99) {
          const maxHoriz = Math.sqrt(Math.max(0.02, 1.0 - ny * ny));
          const hx = p.x / rx;
          const hz = p.z / rz;
          const hLen = Math.hypot(hx, hz);
          if (hLen < maxHoriz) {
            // Bias push outward toward shoulder side and slightly forward (+Z) so sleeves wrap cleanly around chest!
            let dirX = hLen > 1e-4 ? hx / hLen : s * 0.85;
            let dirZ = hLen > 1e-4 ? hz / hLen : 0.52;
            if (dirZ < 0.15 && Math.abs(p.x) < 0.35) dirZ = 0.45;
            const norm = Math.hypot(dirX, dirZ) || 1;
            const target = maxHoriz + 0.02;
            p.x = (dirX / norm) * target * rx;
            p.z = (dirZ / norm) * target * rz;
          }
        }
      }
      // 2. Live-Rotated Head Keep-Out Ellipsoid (transforms into live headGroup frame so pitch/yaw/roll are exact!)
      if (typeof neckPivot !== 'undefined' && typeof headGroup !== 'undefined') {
        neckPivot.updateMatrix();
        headGroup.updateMatrix();
        const headToTorso = new THREE.Matrix4().multiplyMatrices(neckPivot.matrix, headGroup.matrix);
        const torsoToHead = headToTorso.clone().invert();
        const pH = p.clone().applyMatrix4(torsoToHead);
        const hrx = 0.58 + margin;
        const hry = 0.54 + margin;
        const hrz = 0.54 + margin;
        const hd2 = (pH.x / hrx) ** 2 + (pH.y / hry) ** 2 + (pH.z / hrz) ** 2;
        if (hd2 < 1.0) {
          const inv = 1.03 / Math.sqrt(Math.max(1e-5, hd2));
          pH.multiplyScalar(inv);
          p.copy(pH.applyMatrix4(headToTorso));
        }
      }
      return p;
    };

    const updateArmKinematics = (shX, shY, shZ, elbX, wristX = 0, wristY = 0, wristZ = 0, handPose = 'relaxed') => {
      const qSh = new THREE.Quaternion().setFromEuler(new THREE.Euler(shX, shY, shZ, 'XYZ'));
      const qElb = new THREE.Quaternion().setFromEuler(new THREE.Euler(elbX, 0, 0, 'XYZ'));
      const qFore = qSh.clone().multiply(qElb);
      // Full 3-DOF Expressive Wrist (flex/extend X, palm twist Y, wave/flick Z!)
      const qWr = qFore.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(wristX, wristY, wristZ, 'YXZ')));

      const vUp = new THREE.Vector3(0, -ARM_UPPER_LEN, 0).applyQuaternion(qSh);
      const pElb = shOuter.clone().add(vUp);
      const vLo = new THREE.Vector3(0, -ARM_LOWER_LEN, 0).applyQuaternion(qFore);
      const pWr = pElb.clone().add(vLo);

      pushPointOutsideBodyAndHead(pElb, 0.105);
      pushPointOutsideBodyAndHead(pWr, 0.115);

      updateSeamlessPlushTubeInPlace(sleeveGeo, [shInner, shOuter, pElb, pWr], 0.132, 0.106);

      wrist.position.copy(pWr);
      wrist.quaternion.copy(qWr);
      setHandPose(handPose, 1.0);
      return pWr;
    };

    // Collision-Safe Analytical 2-Bone Arm IK in torsoPivot local space!
    // Pass `palmOffset` (e.g. 0.095) when targeting the PALM CENTER instead of the wrist cuff -> 0.00 cm hand-into-prop clipping!
    const solveIKToLocalTarget = (targetLocal, { poleDir = null, wristRoll = 0, collisionGuard = true, palmOffset = 0.0 } = {}) => {
      const safeTarget = targetLocal.clone();
      if (collisionGuard) pushPointOutsideBodyAndHead(safeTarget, 0.125);

      const toT = safeTarget.clone().sub(shOuter);
      const rawDist = toT.length();
      const dir = rawDist > 1e-6 ? toT.normalize() : new THREE.Vector3(s * 0.4, -0.8, 0.4).normalize();
      const maxReach = ARM_UPPER_LEN + ARM_LOWER_LEN - 0.012;
      const minReach = Math.abs(ARM_UPPER_LEN - ARM_LOWER_LEN) + 0.06;
      // Pull wrist back along reach axis by `palmOffset` so the plush palm surface kisses `targetLocal` instead of sinking inside it!
      const d = Math.max(minReach, Math.min(maxReach, rawDist - palmOffset));

      // Law of cosines for elbow bend angle
      const cosA = Math.max(-1, Math.min(1, (ARM_UPPER_LEN * ARM_UPPER_LEN + d * d - ARM_LOWER_LEN * ARM_LOWER_LEN) / (2 * ARM_UPPER_LEN * d)));
      const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

      // Outward/downward natural elbow pole vector
      const pole = (poleDir ? poleDir.clone() : new THREE.Vector3(s * 0.84, -0.36, -0.25)).normalize();
      const bendDir = pole.sub(dir.clone().multiplyScalar(pole.dot(dir)));
      if (bendDir.lengthSq() < 1e-5) bendDir.set(s, 0, -0.5);
      bendDir.normalize();

      const pElb = shOuter.clone()
        .addScaledVector(dir, ARM_UPPER_LEN * cosA)
        .addScaledVector(bendDir, ARM_UPPER_LEN * sinA);
      const pWr = shOuter.clone().addScaledVector(dir, d);

      if (collisionGuard) {
        pushPointOutsideBodyAndHead(pElb, 0.115);
        pushPointOutsideBodyAndHead(pWr, 0.125);
      }

      updateSeamlessPlushTubeInPlace(sleeveGeo, [shInner, shOuter, pElb, pWr], 0.132, 0.106);

      // Align wrist cleanly along forearm axis (-Y of wrist points along forearm -> palm!)
      const foreDir = pWr.clone().sub(pElb).normalize();
      const qFore = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), foreDir);
      if (wristRoll !== 0) {
        qFore.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), wristRoll));
      }
      wrist.position.copy(pWr);
      wrist.quaternion.copy(qFore);
      return pWr;
    };

    return { sleeveMesh, wrist, palm, propSocket, shOuter, updateArmKinematics, solveIKToLocalTarget, setHandPose };
  }
  const armL = buildArm('L');
  const armR = buildArm('R');

  // =========================================================================
  // 4. OVERSIZED 360° PLUSH CHIBI HEAD + LIVING 3D FACIAL RIG + HEADGEAR!
  // =========================================================================
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.96 * bodyP.torsoH, 0.02);
  torsoPivot.add(neckPivot);

  // Soft stuffed neck collar
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 0.22, 16), skinMat);
  neck.position.y = 0.04;
  neckPivot.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.56 * bodyP.headScale, 0);
  headGroup.scale.setScalar(bodyP.headScale);
  neckPivot.add(headGroup);

  // Soft slightly squashed organic stuffed plush head (48x36 high-res smooth mesh)
  // WITH:
  //  1) Subtle sculpted recessed orbital eye sockets (at mid-head y = -0.025, x = ±0.175!)
  //  2) Soft airbrushed rosy cheek blush baked seamlessly into head skin vertex colors (ZERO hard-edged 3D cheek discs!)
  const headGeo = new THREE.SphereGeometry(0.56, 48, 36);
  const hp = headGeo.attributes.position;
  const hColors = new Float32Array(hp.count * 3);
  const hBaseColors = new Float32Array(hp.count * 3);
  const hBlushWeights = new Float32Array(hp.count);
  const baseSkinCol = new THREE.Color(cfg.skinColor);
  const blushCol = new THREE.Color(cfg.cheekColor);
  const deepBlushCol = blushCol.clone().lerp(new THREE.Color(0xd8464c), 0.35);
  const socketTintCol = baseSkinCol.clone().multiplyScalar(0.84);
  const tmpC = new THREE.Color();

  // Mid-head eye socket centers & soft cheek blush centers
  const eyeY = -0.025;
  const eyeX = 0.178;
  const eyeZ = 0.482;

  for (let i = 0; i < hp.count; i++) {
    let vx = hp.getX(i), vy = hp.getY(i), vz = hp.getZ(i);
    // Cute chubby lower cheeks + slightly flatter front face plane
    const lowerCheek = vy < 0 ? 1.0 + Math.sin(Math.min(1, -vy / 0.56) * Math.PI) * 0.08 : 1.0;
    vx *= 1.02 * lowerCheek;
    vy *= 0.94;
    vz *= vz > 0 ? 0.92 : 0.96;

    // 1. Subtle recessed orbital eye sockets so cute oval bead eyes nest INSIDE the face (not bulging out!)
    let socketFactor = 0;
    if (vz > 0.25) {
      for (const sx of [-eyeX, eyeX]) {
        const dx = (vx - sx) / 0.125;
        const dy = (vy - eyeY) / 0.145;
        const r2 = dx * dx + dy * dy;
        if (r2 < 1.0) {
          const w = Math.pow(1.0 - r2, 2.0);
          vz -= w * 0.058; // gentle smooth concave socket recess!
          socketFactor = Math.max(socketFactor, w);
        }
      }
    }
    hp.setXYZ(i, vx, vy, vz);

    // 2. Soft airbrushed rosy cheek blush gradient directly inside skin shader (NO hard edges, NO 3D discs!)
    tmpC.copy(baseSkinCol);
    if (socketFactor > 0) {
      tmpC.lerp(socketTintCol, socketFactor * 0.55);
    }
    hBaseColors[i * 3] = tmpC.r;
    hBaseColors[i * 3 + 1] = tmpC.g;
    hBaseColors[i * 3 + 2] = tmpC.b;

    let blushFactor = 0;
    if (vz > 0.20) {
      for (const bx of [-0.275, 0.275]) {
        const dx = (vx - bx) / 0.175;
        const dy = (vy - (-0.155)) / 0.125;
        const d2 = dx * dx + dy * dy;
        if (d2 < 1.0) {
          // Gaussian-like silky airbrush feather falloff
          const bw = Math.pow(1.0 - d2, 2.4);
          blushFactor = Math.max(blushFactor, bw);
        }
      }
    }
    hBlushWeights[i] = blushFactor;
    if (blushFactor > 0) {
      tmpC.lerp(blushCol, blushFactor * 0.52);
    }
    hColors[i * 3] = tmpC.r;
    hColors[i * 3 + 1] = tmpC.g;
    hColors[i * 3 + 2] = tmpC.b;
  }
  const headColorAttr = new THREE.BufferAttribute(hColors, 3);
  headGeo.setAttribute('color', headColorAttr);
  headGeo.computeVertexNormals();
  const headMesh = new THREE.Mesh(headGeo, headSkinMat);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  let _lastBlushVal = 1.0;
  function setBlush(intensity = 1.0) {
    const clamped = Math.max(0.0, Math.min(2.4, intensity));
    if (Math.abs(clamped - _lastBlushVal) < 0.02) return;
    _lastBlushVal = clamped;
    const targetCol = clamped > 1.25 ? deepBlushCol : blushCol;
    const arr = headColorAttr.array;
    for (let i = 0; i < hp.count; i++) {
      const bw = hBlushWeights[i];
      if (bw <= 0) continue;
      const mix = Math.min(0.90, bw * 0.58 * clamped);
      const r0 = hBaseColors[i * 3], g0 = hBaseColors[i * 3 + 1], b0 = hBaseColors[i * 3 + 2];
      arr[i * 3]     = r0 + (targetCol.r - r0) * mix;
      arr[i * 3 + 1] = g0 + (targetCol.g - g0) * mix;
      arr[i * 3 + 2] = b0 + (targetCol.b - b0) * mix;
    }
    headColorAttr.needsUpdate = true;
  }

  // Hand-stitched plush side seam running over the crown
  const seamPts = [];
  for (let i = 0; i <= 14; i++) {
    const a = -0.5 + (i / 14) * (Math.PI + 1.0);
    seamPts.push(new THREE.Vector3(Math.cos(a) * 0.58, Math.sin(a) * 0.53, -0.02));
  }
  headGroup.add(create3DStitchesOnCurve(seamPts, { count: 16, stitchLen: 0.042, radius: 0.0085, color: cfg.stitchColor }));

  // Sculpted 3D Plush Felt Ears (aligned to mid-head proportions!)
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), skinMat);
    ear.scale.set(0.56, 1.02, 0.76);
    ear.position.set(s * 0.565, -0.04, -0.02);
    ear.castShadow = true;
    headGroup.add(ear);
  }

  // 50% Smaller, Soft Oval Plush Nose gently blended into the face (NO protruding clown ball!)
  const noseMat = createPlushFeltMat(
    new THREE.Color(cfg.skinColor).lerp(new THREE.Color(cfg.cheekColor), 0.28).getHex(),
    { normalStrength: 0.42, sheen: 0.80 }
  );
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.046, 16, 12), noseMat);
  nose.scale.set(1.18, 0.78, 0.62);
  nose.position.set(0, -0.108, 0.512);
  nose.castShadow = false; // stays soft & blended with face!
  headGroup.add(nose);

  // Exact analytical front surface Z of deformed headGeo ellipsoid so BOTH brows & mouths hug felt skin flush!
  function headSurfaceZ(x, y) {
    const ry = 0.56 * 0.94;
    const lowerCheek = y < 0 ? 1.0 + Math.sin(Math.min(1, -y / ry) * Math.PI) * 0.08 : 1.0;
    const rx = 0.56 * 1.02 * lowerCheek;
    const rz = 0.56 * 0.92;
    const inside = Math.max(0.01, 1.0 - (x / rx) ** 2 - (y / ry) ** 2);
    return rz * Math.sqrt(inside);
  }

  // --- CUTE SIMPLIFIED NINTENDO / STOP-MOTION EYES (25% Smaller Recessed Glossy Dark Oval Beads + Curved Happy/Blink Arcs!) ---
  function buildEyeAssembly(side) {
    const s = side === 'L' ? -1 : 1;
    const eyeRoot = new THREE.Group();
    // Seated cleanly INSIDE the subtle recessed orbital socket at mid-head height (generous forehead above!)
    eyeRoot.position.set(s * eyeX, eyeY, 0.452);
    eyeRoot.rotation.y = s * 0.16;
    headGroup.add(eyeRoot);

    // 1. Open Bead Eye Assembly (25% smaller stylized vertical oval glossy dark-brown/black bead + 1 crisp upper catchlight dot!)
    const openEyeGroup = new THREE.Group();
    openEyeGroup.scale.set(0.76, 1.18, 0.70);
    eyeRoot.add(openEyeGroup);

    const eyeR = 0.078; // 25%+ smaller cute stylized bead!
    const ballGroup = new THREE.Group();
    openEyeGroup.add(ballGroup);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(eyeR, 24, 18), cuteBeadEyeMat);
    ballGroup.add(bead);

    // V6.2 Soulful Recessed Colored Glass-Resin Lower Iris Crescent (warm amber / sapphire life inside dark glass bead!)
    const irisArc = new THREE.Mesh(
      new THREE.TorusGeometry(eyeR * 0.56, 0.0125, 10, 18, Math.PI * 0.88),
      irisCrescentMat
    );
    irisArc.rotation.z = Math.PI * 1.06; // curves softly along the lower-inner bottom rim of the pupil!
    irisArc.position.set(0, -0.005, eyeR * 0.78);
    ballGroup.add(irisArc);

    // Dual Pixar/Laika Specular Catchlights: 1 crisp primary upper-left + 1 tiny cool lower-right bounce sparkle!
    const catchDot = new THREE.Mesh(new THREE.SphereGeometry(0.0175, 12, 10), crispCatchlightMat);
    catchDot.scale.set(1.0 / 0.76, 1.0 / 1.18, 0.55); // stays cleanly circular despite parent oval scale!
    catchDot.position.set(-0.023, 0.032, eyeR - 0.003);
    const subCatchDot = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 10, 8), softSubCatchMat);
    subCatchDot.scale.set(1.0 / 0.76, 1.0 / 1.18, 0.55);
    subCatchDot.position.set(0.022, -0.028, eyeR - 0.004);
    ballGroup.add(catchDot, subCatchDot);

    // Delicate dark-cocoa stitched upper eyelash rim framing the glass bead cleanly in close-ups
    const lashCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.068, 0.016, 0.036),
      new THREE.Vector3( 0.000, 0.068, 0.056),
      new THREE.Vector3( 0.068, 0.016, 0.036),
    ]);
    const upperLash = new THREE.Mesh(new THREE.TubeGeometry(lashCurve, 12, 0.0068, 6, false), lineThreadMat);
    openEyeGroup.add(upperLash);

    // Sparkling golden 4-point star catchlight for AweSparkle / magical discovery!
    const starShape = new THREE.Shape();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const r = k % 2 === 0 ? 0.044 : 0.015;
      if (k === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    starShape.closePath();
    const starCatch = new THREE.Mesh(
      new THREE.ShapeGeometry(starShape),
      new THREE.MeshBasicMaterial({ color: 0xfff0a8, side: THREE.DoubleSide })
    );
    starCatch.scale.set(1.0 / 0.76, 1.0 / 1.18, 1.0);
    starCatch.position.set(0.0, 0.004, eyeR + 0.003);
    starCatch.visible = false;
    ballGroup.add(starCatch);

    // V6.4 Sculpted 3D Plush Upper Eyelid Shell + Stitched Cocoa Lid-Crease Rim (unmistakable half-lids & V-lids!)
    const upperLidPivot = new THREE.Group();
    openEyeGroup.add(upperLidPivot);
    const thinLidGeo = new THREE.SphereGeometry(eyeR + 0.009, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.50);
    const thinLid = new THREE.Mesh(thinLidGeo, skinMat);
    const lidRimGeo = new THREE.TorusGeometry(eyeR + 0.011, 0.0072, 8, 22, Math.PI);
    const lidRim = new THREE.Mesh(lidRimGeo, lineThreadMat);
    lidRim.rotation.x = Math.PI / 2;
    upperLidPivot.add(thinLid, lidRim);
    upperLidPivot.visible = false;

    // Razor-thin lower felt cheek-push lid (rises softly during crying, squinting, or shyness!)
    const lowerLidPivot = new THREE.Group();
    openEyeGroup.add(lowerLidPivot);
    const lowerLidGeo = new THREE.SphereGeometry(eyeR + 0.0055, 22, 12, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44);
    const lowerLid = new THREE.Mesh(lowerLidGeo, skinMat);
    lowerLidPivot.add(lowerLid);
    lowerLidPivot.visible = false;

    // 2. Curved Smiling Happy / Laugh Eye Arc (^ inverted U — replaces tired half-closed lids on joy!)
    const happyCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.068, -0.024, 0.032),
      new THREE.Vector3(-0.034,  0.030, 0.056),
      new THREE.Vector3( 0.000,  0.044, 0.062),
      new THREE.Vector3( 0.034,  0.030, 0.056),
      new THREE.Vector3( 0.068, -0.024, 0.032),
    ]);
    const happyArc = new THREE.Mesh(new THREE.TubeGeometry(happyCurve, 18, 0.014, 8, false), lineThreadMat);
    happyArc.visible = false;
    eyeRoot.add(happyArc);

    // 3. Soft Closed Blink Eye Arc (gentle downward U curve during natural blinks!)
    const blinkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.064,  0.010, 0.035),
      new THREE.Vector3(-0.030, -0.022, 0.055),
      new THREE.Vector3( 0.000, -0.030, 0.060),
      new THREE.Vector3( 0.030, -0.022, 0.055),
      new THREE.Vector3( 0.064,  0.010, 0.035),
    ]);
    const blinkArc = new THREE.Mesh(new THREE.TubeGeometry(blinkCurve, 18, 0.012, 8, false), lineThreadMat);
    blinkArc.visible = false;
    eyeRoot.add(blinkArc);

    // 4. Emotional Squeeze / Wince Chevron Arc (> on left eye, < on right eye — sobbing / flinching / hard laughing!)
    const squeezeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-s * 0.054,  0.046, 0.042),
      new THREE.Vector3( s * 0.044,  0.002, 0.062),
      new THREE.Vector3(-s * 0.054, -0.044, 0.042),
    ]);
    const squeezeArc = new THREE.Mesh(new THREE.TubeGeometry(squeezeCurve, 16, 0.014, 8, false), lineThreadMat);
    squeezeArc.visible = false;
    eyeRoot.add(squeezeArc);

    // 4B. V6.4 Flat Embroidered Dash Eye (`- -` for HmphHigh zero-patience squint & FuwaLow cozy sleepy sigh!)
    const flatLineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.068, 0.0, 0.042),
      new THREE.Vector3( 0.000, 0.0, 0.062),
      new THREE.Vector3( 0.068, 0.0, 0.042),
    ]);
    const flatLineArc = new THREE.Mesh(new THREE.TubeGeometry(flatLineCurve, 12, 0.017, 8, false), lineThreadMat);
    flatLineArc.visible = false;
    eyeRoot.add(flatLineArc);

    // 4C. V6.4 Unhinged Wide Felt-White Sclera + Tiny Shrunk Pinpoint Bead Pupil (`InstabilityLow/Mid/High`!)
    const pinpointGroup = new THREE.Group();
    pinpointGroup.scale.set(0.92, 1.16, 0.68);
    const scleraOrb = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 1.10, 20, 16), toothMat);
    const tinyPupil = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.34, 14, 12), cuteBeadEyeMat);
    tinyPupil.position.set(0, 0, eyeR * 0.92);
    const pinSpec = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), crispCatchlightMat);
    pinSpec.position.set(-0.010, 0.012, eyeR * 1.24);
    pinpointGroup.add(scleraOrb, tinyPupil, pinSpec);
    pinpointGroup.visible = false;
    eyeRoot.add(pinpointGroup);

    // 5. Thin, Gracefully Arched Curved Eyebrow clamped flush to curved forehead skin (zero Z-floating!)
    const browPivot = new THREE.Group();
    browPivot.position.set(s * eyeX, 0.132, headSurfaceZ(s * eyeX, 0.132) + 0.009);
    browPivot.rotation.y = s * 0.16;
    headGroup.add(browPivot);

    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.072, -0.014, -0.010),
      new THREE.Vector3(-0.026,  0.014,  0.004),
      new THREE.Vector3( 0.026,  0.014,  0.004),
      new THREE.Vector3( 0.072, -0.014, -0.010),
    ]);
    const browMesh = new THREE.Mesh(new THREE.TubeGeometry(browCurve, 16, 0.016, 8, false), hairMat);
    browMesh.castShadow = false;
    browPivot.add(browMesh);

    return {
      eyeRoot, openEyeGroup, ballGroup, upperLash, upperLidPivot, lowerLidPivot,
      happyArc, blinkArc, squeezeArc, flatLineArc, pinpointGroup, tinyPupil,
      browPivot, catchDot, subCatchDot, starCatch, sideSign: s,
    };
  }
  const eyeL = buildEyeAssembly('L');
  const eyeR = buildEyeAssembly('R');

  function setEyeShine(mode = 'natural') {
    for (const e of [eyeL, eyeR]) {
      e.catchDot.visible = mode !== 'off';
    }
  }

  // --- SURFACE-CONFORMING FLUSH NINTENDO 3D MOUTH SYSTEM (ZERO Side-Profile Protrusion from 0° to 360°!) ---
  /**
   * Returns an exact torsoPivot-local point just OUTSIDE the live-rotated head surface
   * (e.g., forehead wipe `hx, hy = 0.24`, chin `hy = -0.36`, cheek `hx = 0.30, hy = -0.14`)
   * so hands NEVER penetrate the head or hair regardless of headPitch/headYaw/headRoll!
   */
  function getHeadSurfacePoint(hx = 0, hy = 0.22, clearance = 0.135) {
    neckPivot.updateMatrix();
    headGroup.updateMatrix();
    const headToTorso = new THREE.Matrix4().multiplyMatrices(neckPivot.matrix, headGroup.matrix);
    const hz = headSurfaceZ(hx, hy) + clearance;
    return new THREE.Vector3(hx, hy, hz).applyMatrix4(headToTorso);
  }

  const MOUTH_Y = -0.252;
  const MOUTH_Z = headSurfaceZ(0, MOUTH_Y); // exact ~0.4523 (was 0.484 -> caused +3.2cm side protrusion!)
  const mouthRoot = new THREE.Group();
  mouthRoot.position.set(0, MOUTH_Y, MOUTH_Z);
  headGroup.add(mouthRoot);

  // Helper 1: Embroidered flush line mouth projected point-by-point onto headSurfaceZ + live-conform metadata (ERR-54!)
  function makeFlushLineMouth(ptsXY, radius = 0.0085, extraZ = 0.0) {
    const zBase = 0.0050 + extraZ;
    const pts3 = ptsXY.map(([lx, ly]) => new THREE.Vector3(
      lx,
      ly,
      headSurfaceZ(lx, MOUTH_Y + ly) - MOUTH_Z + zBase
    ));
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts3), 24, radius, 8, false);
    const pos = geo.attributes.position;
    const baseX = new Float32Array(pos.count);
    const baseY = new Float32Array(pos.count);
    const dz = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      baseX[i] = vx;
      baseY[i] = vy;
      dz[i] = vz - (headSurfaceZ(vx, MOUTH_Y + vy) - MOUTH_Z);
    }
    geo.userData.conform = { baseX, baseY, dz, lastKey: '' };
    return new THREE.Mesh(geo, lineThreadMat);
  }

  // Helper 2 (ERR-54 Permanent Fix): Adaptively subdivides ShapeGeometry interior triangles so NO chord can ever
  // slice through the convex felt head dome, then stores (baseX, baseY, dz) for live exact ellipsoid re-projection!
  function makeConformedPatchGeo(shape, { curveSegs = 22, zLift = 0.0038, maxEdge = 0.016 } = {}) {
    const effLift = zLift + 0.0055; // cavity ~0.0093u, tongue/teeth ~0.0123u — flush yet 100% clear of head dome!
    const raw = new THREE.ShapeGeometry(shape, curveSegs).toNonIndexed();
    const rawPos = raw.attributes.position;
    let tris = [];
    for (let i = 0; i < rawPos.count; i += 3) {
      tris.push([
        [rawPos.getX(i),     rawPos.getY(i)],
        [rawPos.getX(i + 1), rawPos.getY(i + 1)],
        [rawPos.getX(i + 2), rawPos.getY(i + 2)],
      ]);
    }
    raw.dispose();

    const maxEdgeSq = maxEdge * maxEdge;
    for (let pass = 0; pass < 4; pass++) {
      const next = [];
      let splitAny = false;
      for (const [a, b, c] of tris) {
        const dAB = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
        const dBC = (b[0] - c[0]) ** 2 + (b[1] - c[1]) ** 2;
        const dCA = (c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2;
        if (Math.max(dAB, dBC, dCA) > maxEdgeSq) {
          splitAny = true;
          const ab = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
          const bc = [(b[0] + c[0]) * 0.5, (b[1] + c[1]) * 0.5];
          const ca = [(c[0] + a[0]) * 0.5, (c[1] + a[1]) * 0.5];
          next.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
        } else {
          next.push([a, b, c]);
        }
      }
      tris = next;
      if (!splitAny) break;
    }

    const vCount = tris.length * 3;
    const positions = new Float32Array(vCount * 3);
    const uvs = new Float32Array(vCount * 2);
    const baseX = new Float32Array(vCount);
    const baseY = new Float32Array(vCount);
    const dz = new Float32Array(vCount);
    let vi = 0;
    for (const tri of tris) {
      for (const [lx, ly] of tri) {
        const sz = headSurfaceZ(lx, MOUTH_Y + ly) - MOUTH_Z + effLift;
        positions[vi * 3]     = lx;
        positions[vi * 3 + 1] = ly;
        positions[vi * 3 + 2] = sz;
        uvs[vi * 2]     = lx * 4.0 + 0.5;
        uvs[vi * 2 + 1] = ly * 4.0 + 0.5;
        baseX[vi] = lx;
        baseY[vi] = ly;
        dz[vi] = effLift;
        vi++;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    geo.userData.conform = { baseX, baseY, dz, lastKey: '' };
    return geo;
  }

  // Re-projects every vertex of an active mouth onto the live curved ellipsoid for ANY (sx, sy, offX, offY)!
  function conformMouthObj(obj, sx = 1.0, sy = 1.0, offX = 0.0, offY = 0.0) {
    const key = `${sx.toFixed(4)}_${sy.toFixed(4)}_${offX.toFixed(4)}_${offY.toFixed(4)}`;
    const baseZ0 = headSurfaceZ(offX, MOUTH_Y + offY);
    obj.traverse((child) => {
      if (!child.isMesh || !child.geometry?.userData?.conform) return;
      const c = child.geometry.userData.conform;
      if (c.lastKey === key) return;
      c.lastKey = key;
      const pos = child.geometry.attributes.position;
      const { baseX, baseY, dz } = c;
      for (let i = 0; i < baseX.length; i++) {
        const lx = baseX[i] * sx;
        const ly = baseY[i] * sy;
        const lz = headSurfaceZ(offX + lx, MOUTH_Y + offY + ly) - baseZ0 + dz[i];
        pos.setXYZ(i, lx, ly, lz);
      }
      pos.needsUpdate = true;
      child.geometry.computeVertexNormals();
    });
  }

  // 1) Delicate, embroidered flush curved smile
  const smileClosed = makeFlushLineMouth([
    [-0.102,  0.026],
    [-0.048, -0.014],
    [ 0.048, -0.014],
    [ 0.102,  0.026],
  ], 0.0085);
  mouthRoot.add(smileClosed);

  // 2) Clean Flush Rimless Nintendo Open Laugh "D" Mouth + Pink Tongue (conformed seamlessly onto curved face!)
  const openMouthGroup = new THREE.Group();
  const dShape = new THREE.Shape();
  dShape.moveTo(-0.086, 0.034);
  dShape.quadraticCurveTo(0.0, 0.042, 0.086, 0.034);
  dShape.bezierCurveTo(0.090, -0.052, 0.054, -0.090, 0.0, -0.090);
  dShape.bezierCurveTo(-0.054, -0.090, -0.090, -0.052, -0.086, 0.034);
  const dMouth = new THREE.Mesh(makeConformedPatchGeo(dShape, { zLift: 0.0038 }), mouthCavityMat);
  const tongueShape = new THREE.Shape();
  tongueShape.moveTo(-0.052, -0.042);
  tongueShape.quadraticCurveTo(0.0, -0.010, 0.052, -0.042);
  tongueShape.quadraticCurveTo(0.0, -0.082, -0.052, -0.042);
  const tongue = new THREE.Mesh(makeConformedPatchGeo(tongueShape, { zLift: 0.0068 }), tongueMat);
  openMouthGroup.add(dMouth, tongue);
  openMouthGroup.visible = false;
  mouthRoot.add(openMouthGroup);

  // 3) Clean Flush Small Surprised "o" Mouth + Tiny Tongue
  const shockOMouth = new THREE.Group();
  const oShape = new THREE.Shape();
  oShape.absellipse(0, 0, 0.048, 0.060, 0, Math.PI * 2, false, 0);
  const oCav = new THREE.Mesh(makeConformedPatchGeo(oShape, { zLift: 0.0038 }), mouthCavityMat);
  const oTShape = new THREE.Shape();
  oTShape.absellipse(0, -0.028, 0.028, 0.019, 0, Math.PI * 2, false, 0);
  const oTongue = new THREE.Mesh(makeConformedPatchGeo(oTShape, { zLift: 0.0068 }), tongueMat);
  shockOMouth.add(oCav, oTongue);
  shockOMouth.visible = false;
  mouthRoot.add(shockOMouth);

  // Helper 3: Speakable Emotional Mouth Wrapper — preserves exact closed embroidered contour when mouthOpen <= 0.04,
  // and smoothly opens a matching emotionally-curved dark oral cavity + tongue + expressive lip rim when speaking!
  function makeSpeakableEmotionalMouth(closedBuilder, cavityShape, { tongueSpec = null, upperLipPts = null, extraOpenLines = [] } = {}) {
    const group = new THREE.Group();
    const closedGroup = new THREE.Group();
    const builtClosed = closedBuilder();
    if (Array.isArray(builtClosed)) {
      for (const m of builtClosed) closedGroup.add(m);
    } else {
      closedGroup.add(builtClosed);
    }

    const openGroup = new THREE.Group();
    const cavMesh = new THREE.Mesh(makeConformedPatchGeo(cavityShape, { zLift: 0.0038 }), mouthCavityMat);
    cavMesh.userData.isSpeechCavity = true;
    openGroup.add(cavMesh);

    if (tongueSpec) {
      const tSh = new THREE.Shape();
      tSh.absellipse(tongueSpec.cx, tongueSpec.cy, tongueSpec.rx, tongueSpec.ry, 0, Math.PI * 2, false, 0);
      openGroup.add(new THREE.Mesh(makeConformedPatchGeo(tSh, { zLift: 0.0068 }), tongueMat));
    }
    if (upperLipPts) {
      openGroup.add(makeFlushLineMouth(upperLipPts, 0.0076, 0.0065));
    }
    for (const [pts, rad] of extraOpenLines) {
      openGroup.add(makeFlushLineMouth(pts, rad ?? 0.0070, 0.0065));
    }

    openGroup.visible = false;
    group.add(closedGroup, openGroup);
    group.userData.closedGroup = closedGroup;
    group.userData.openGroup = openGroup;
    group.userData.isSpeakableEmotional = true;
    return group;
  }

  // 4) Flush Playful Smirk (SPEAKABLE — asymmetric tilted talking cavity!)
  const smirkCavShape = new THREE.Shape();
  smirkCavShape.moveTo(-0.078, -0.006);
  smirkCavShape.quadraticCurveTo(0.010, -0.004, 0.102, 0.036);
  smirkCavShape.quadraticCurveTo(0.072, -0.044, -0.006, -0.048);
  smirkCavShape.quadraticCurveTo(-0.068, -0.040, -0.078, -0.006);
  const smirkMouth = makeSpeakableEmotionalMouth(
    () => makeFlushLineMouth([[-0.082, -0.006], [0.000, -0.010], [0.072, 0.012], [0.108, 0.042]], 0.0085),
    smirkCavShape,
    {
      tongueSpec: { cx: 0.010, cy: -0.022, rx: 0.036, ry: 0.016 },
      upperLipPts: [[-0.080, -0.004], [0.005, -0.004], [0.072, 0.016], [0.106, 0.040]],
    }
  );
  smirkMouth.visible = false;
  mouthRoot.add(smirkMouth);

  // 5) Flush Gentle Worried / Angry Frown (SPEAKABLE — arched-down frown talking cavity!)
  const frownCavShape = new THREE.Shape();
  frownCavShape.moveTo(-0.084, -0.032);
  frownCavShape.quadraticCurveTo(0.0, 0.028, 0.084, -0.032);
  frownCavShape.quadraticCurveTo(0.056, -0.064, 0.0, -0.044);
  frownCavShape.quadraticCurveTo(-0.056, -0.064, -0.084, -0.032);
  const frownMouth = makeSpeakableEmotionalMouth(
    () => makeFlushLineMouth([[-0.086, -0.026], [-0.034, 0.012], [0.034, 0.012], [0.086, -0.026]], 0.0085),
    frownCavShape,
    {
      tongueSpec: { cx: 0.0, cy: -0.032, rx: 0.034, ry: 0.015 },
      upperLipPts: [[-0.084, -0.028], [-0.034, 0.014], [0.034, 0.014], [0.084, -0.028]],
    }
  );
  frownMouth.visible = false;
  mouthRoot.add(frownMouth);

  // 6) Flush Soft Warm Speaking Open Oval
  const warmOpenMouth = new THREE.Group();
  const wShape = new THREE.Shape();
  wShape.absellipse(0, 0, 0.072, 0.052, 0, Math.PI * 2, false, 0);
  const wCav = new THREE.Mesh(makeConformedPatchGeo(wShape, { zLift: 0.0038 }), mouthCavityMat);
  const wTShape = new THREE.Shape();
  wTShape.absellipse(0, -0.022, 0.042, 0.020, 0, Math.PI * 2, false, 0);
  const wTongue = new THREE.Mesh(makeConformedPatchGeo(wTShape, { zLift: 0.0068 }), tongueMat);
  warmOpenMouth.add(wCav, wTongue);
  warmOpenMouth.visible = false;
  mouthRoot.add(warmOpenMouth);

  // 7) Flush Delicate Whisper Oval
  const whisperOMouth = new THREE.Group();
  const whShape = new THREE.Shape();
  whShape.absellipse(0, 0, 0.036, 0.031, 0, Math.PI * 2, false, 0);
  const whCav = new THREE.Mesh(makeConformedPatchGeo(whShape, { zLift: 0.0038 }), mouthCavityMat);
  whisperOMouth.add(whCav);
  whisperOMouth.visible = false;
  mouthRoot.add(whisperOMouth);

  // 8) Flush Quivering Sad Crying Open Mouth
  const trembleCryMouth = new THREE.Group();
  const cryShape = new THREE.Shape();
  cryShape.moveTo(-0.080, -0.042);
  cryShape.bezierCurveTo(-0.082, 0.038, -0.042, 0.054, 0.0, 0.048);
  cryShape.bezierCurveTo(0.042, 0.054, 0.082, 0.038, 0.080, -0.042);
  cryShape.quadraticCurveTo(0.0, -0.018, -0.080, -0.042);
  const cryMesh = new THREE.Mesh(makeConformedPatchGeo(cryShape, { zLift: 0.0038 }), mouthCavityMat);
  const cryTShape = new THREE.Shape();
  cryTShape.absellipse(0, -0.016, 0.038, 0.019, 0, Math.PI * 2, false, 0);
  const cryTongue = new THREE.Mesh(makeConformedPatchGeo(cryTShape, { zLift: 0.0068 }), tongueMat);
  trembleCryMouth.add(cryMesh, cryTongue);
  trembleCryMouth.visible = false;
  mouthRoot.add(trembleCryMouth);

  // 9) Flush Clean Nintendo Clenched Determination Mouth
  const gritTeethMouth = new THREE.Group();
  const makePillShape = (gw, gh, gr) => {
    const sh = new THREE.Shape();
    sh.moveTo(-gw + gr, -gh);
    sh.lineTo(gw - gr, -gh);
    sh.quadraticCurveTo(gw, -gh, gw, -gh + gr);
    sh.lineTo(gw, gh - gr);
    sh.quadraticCurveTo(gw, gh, gw - gr, gh);
    sh.lineTo(-gw + gr, gh);
    sh.quadraticCurveTo(-gw, gh, -gw, gh - gr);
    sh.lineTo(-gw, -gh + gr);
    sh.quadraticCurveTo(-gw, -gh, -gw + gr, -gh);
    return sh;
  };
  const gritRim = new THREE.Mesh(makeConformedPatchGeo(makePillShape(0.088, 0.038, 0.022), { zLift: 0.0035 }), mouthCavityMat);
  const gritBand = new THREE.Mesh(makeConformedPatchGeo(makePillShape(0.074, 0.026, 0.016), { zLift: 0.0062 }), toothMat);
  const gritMidLine = makeFlushLineMouth([[-0.064, 0], [0.0, 0], [0.064, 0]], 0.0042, 0.0105);
  gritTeethMouth.add(gritRim, gritBand, gritMidLine);
  gritTeethMouth.visible = false;
  mouthRoot.add(gritTeethMouth);

  // 10) Flush Cute Nervous / Sulky Wavy Pout (SPEAKABLE — compact sulky talking oval!)
  const poutCavShape = new THREE.Shape();
  poutCavShape.moveTo(-0.064, -0.002);
  poutCavShape.quadraticCurveTo(-0.022, 0.022, 0.012, 0.004);
  poutCavShape.quadraticCurveTo(0.046, 0.016, 0.064, 0.006);
  poutCavShape.quadraticCurveTo(0.038, -0.042, 0.0, -0.046);
  poutCavShape.quadraticCurveTo(-0.038, -0.042, -0.064, -0.002);
  const poutMouth = makeSpeakableEmotionalMouth(
    () => makeFlushLineMouth([[-0.070, -0.004], [-0.025, 0.013], [0.025, -0.010], [0.070, 0.010]], 0.0085),
    poutCavShape,
    {
      tongueSpec: { cx: 0.0, cy: -0.024, rx: 0.028, ry: 0.014 },
      upperLipPts: [[-0.066, -0.002], [-0.024, 0.016], [0.022, 0.002], [0.066, 0.010]],
    }
  );
  poutMouth.visible = false;
  mouthRoot.add(poutMouth);

  // 11) V6.4 Flush Deadpan Short Flat Line (SPEAKABLE — crisp horizontal deadpan talking slot!)
  const flatCavShape = makePillShape(0.070, 0.036, 0.016);
  const flatLineMouth = makeSpeakableEmotionalMouth(
    () => makeFlushLineMouth([[-0.072, 0.0], [0.000, 0.0], [0.072, 0.0]], 0.0088),
    flatCavShape,
    {
      tongueSpec: { cx: 0.0, cy: -0.018, rx: 0.032, ry: 0.013 },
      upperLipPts: [[-0.070, 0.032], [0.0, 0.032], [0.070, 0.032]],
    }
  );
  flatLineMouth.visible = false;
  mouthRoot.add(flatLineMouth);

  // 12) V6.4 Flush Smug Cat-Grin (`:3` / `ω` — SPEAKABLE W-arched playful talking cavity!)
  const catCavShape = new THREE.Shape();
  catCavShape.moveTo(-0.076, 0.014);
  catCavShape.quadraticCurveTo(-0.042, -0.006, 0.0, 0.014);
  catCavShape.quadraticCurveTo(0.042, -0.006, 0.076, 0.014);
  catCavShape.quadraticCurveTo(0.046, -0.052, 0.0, -0.056);
  catCavShape.quadraticCurveTo(-0.046, -0.052, -0.076, 0.014);
  const catSmugMouth = makeSpeakableEmotionalMouth(
    () => makeFlushLineMouth([[-0.076, 0.012], [-0.042, -0.020], [0.000, 0.010], [0.042, -0.020], [0.076, 0.012]], 0.0085),
    catCavShape,
    {
      tongueSpec: { cx: 0.0, cy: -0.032, rx: 0.032, ry: 0.015 },
      upperLipPts: [[-0.076, 0.014], [-0.042, -0.006], [0.000, 0.014], [0.042, -0.006], [0.076, 0.014]],
    }
  );
  catSmugMouth.visible = false;
  mouthRoot.add(catSmugMouth);

  // 13) V6.4 Flush Pinched Tight `|-|` Unimpressed Mouth (SPEAKABLE with pinched corner creases!)
  const hmphCavShape = makePillShape(0.066, 0.034, 0.012);
  const hmphPinchMouth = makeSpeakableEmotionalMouth(
    () => [
      makeFlushLineMouth([[-0.068, 0.0], [0.0, 0.0], [0.068, 0.0]], 0.0088),
      makeFlushLineMouth([[-0.068, -0.022], [-0.068, 0.022]], 0.0072),
      makeFlushLineMouth([[ 0.068, -0.022], [ 0.068, 0.022]], 0.0072),
    ],
    hmphCavShape,
    {
      tongueSpec: { cx: 0.0, cy: -0.016, rx: 0.028, ry: 0.012 },
      extraOpenLines: [
        [[[-0.068, -0.030], [-0.068, 0.030]], 0.0072],
        [[[ 0.068, -0.030], [ 0.068, 0.030]], 0.0072],
      ],
    }
  );
  hmphPinchMouth.visible = false;
  mouthRoot.add(hmphPinchMouth);

  // 14) V6.4 Flush Mischievous Tilted Toothy Grin (`EvilMid`, `EvilHigh`!)
  const mischiefGrinMouth = new THREE.Group();
  const mgShape = new THREE.Shape();
  mgShape.moveTo(-0.095, -0.004);
  mgShape.quadraticCurveTo(0.0, 0.014, 0.105, 0.042);
  mgShape.quadraticCurveTo(0.068, -0.046, -0.025, -0.042);
  mgShape.quadraticCurveTo(-0.075, -0.036, -0.095, -0.004);
  const mgCav = new THREE.Mesh(makeConformedPatchGeo(mgShape, { zLift: 0.0038 }), mouthCavityMat);
  const mgToothShape = new THREE.Shape();
  mgToothShape.moveTo(-0.080, -0.004);
  mgToothShape.quadraticCurveTo(0.0, 0.010, 0.088, 0.032);
  mgToothShape.quadraticCurveTo(0.052, -0.028, -0.020, -0.026);
  mgToothShape.quadraticCurveTo(-0.062, -0.022, -0.080, -0.004);
  const mgTeeth = new THREE.Mesh(makeConformedPatchGeo(mgToothShape, { zLift: 0.0064 }), toothMat);
  const mgSlit1 = makeFlushLineMouth([[-0.032, -0.024], [-0.022, 0.008]], 0.0040, 0.0105);
  const mgSlit2 = makeFlushLineMouth([[ 0.026, -0.020], [ 0.034, 0.018]], 0.0040, 0.0105);
  mischiefGrinMouth.add(mgCav, mgTeeth, mgSlit1, mgSlit2);
  mischiefGrinMouth.visible = false;
  mouthRoot.add(mischiefGrinMouth);

  // 15) V6.4 Flush Wide Unhinged Manic Toothy Grin (`InstabilityHigh`!)
  const manicGrinMouth = new THREE.Group();
  const mnShape = new THREE.Shape();
  mnShape.moveTo(-0.118, 0.028);
  mnShape.quadraticCurveTo(0.0, 0.016, 0.118, 0.028);
  mnShape.bezierCurveTo(0.112, -0.072, 0.052, -0.086, 0.0, -0.086);
  mnShape.bezierCurveTo(-0.052, -0.086, -0.112, -0.072, -0.118, 0.028);
  const mnCav = new THREE.Mesh(makeConformedPatchGeo(mnShape, { zLift: 0.0038 }), mouthCavityMat);
  const mnToothShape = new THREE.Shape();
  mnToothShape.moveTo(-0.104, 0.020);
  mnToothShape.quadraticCurveTo(0.0, 0.010, 0.104, 0.020);
  mnToothShape.bezierCurveTo(0.096, -0.058, 0.044, -0.070, 0.0, -0.070);
  mnToothShape.bezierCurveTo(-0.044, -0.070, -0.096, -0.058, -0.104, 0.020);
  const mnTeeth = new THREE.Mesh(makeConformedPatchGeo(mnToothShape, { zLift: 0.0064 }), toothMat);
  manicGrinMouth.add(mnCav, mnTeeth);
  for (const tx of [-0.056, 0.0, 0.056]) {
    const div = makeFlushLineMouth([[tx, -0.064], [tx, 0.016]], 0.0038, 0.0105);
    manicGrinMouth.add(div);
  }
  manicGrinMouth.visible = false;
  mouthRoot.add(manicGrinMouth);

  // 16) V6.4 Flush Flustered Wavy Open Mouth w/ Cute Tongue (`ShyHigh`!)
  const wavyFlusterMouth = new THREE.Group();
  const wfShape = new THREE.Shape();
  wfShape.moveTo(-0.086, -0.026);
  wfShape.bezierCurveTo(-0.074, 0.036, -0.032, 0.034, 0.0, 0.018);
  wfShape.bezierCurveTo(0.032, 0.034, 0.074, 0.036, 0.086, -0.026);
  wfShape.quadraticCurveTo(0.042, -0.010, 0.0, -0.036);
  wfShape.quadraticCurveTo(-0.042, -0.010, -0.086, -0.026);
  const wfCav = new THREE.Mesh(makeConformedPatchGeo(wfShape, { zLift: 0.0038 }), mouthCavityMat);
  const wfTShape = new THREE.Shape();
  wfTShape.absellipse(0, -0.014, 0.046, 0.020, 0, Math.PI * 2, false, 0);
  const wfTongue = new THREE.Mesh(makeConformedPatchGeo(wfTShape, { zLift: 0.0068 }), tongueMat);
  wavyFlusterMouth.add(wfCav, wfTongue);
  wavyFlusterMouth.visible = false;
  mouthRoot.add(wavyFlusterMouth);

  // 16B) V6.4 Flush Tilted Angry Sneer / Scowl Mouth (SPEAKABLE — asymmetric snarling cavity!)
  const sneerCavShape = new THREE.Shape();
  sneerCavShape.moveTo(-0.074, 0.018);
  sneerCavShape.quadraticCurveTo(-0.018, 0.016, 0.032, -0.002);
  sneerCavShape.lineTo(0.078, -0.026);
  sneerCavShape.quadraticCurveTo(0.044, -0.062, -0.018, -0.048);
  sneerCavShape.quadraticCurveTo(-0.068, -0.036, -0.074, 0.018);
  const angrySneerMouth = makeSpeakableEmotionalMouth(
    () => makeFlushLineMouth([[-0.074, 0.010], [-0.022, 0.008], [0.032, -0.004], [0.078, -0.024]], 0.0092),
    sneerCavShape,
    {
      tongueSpec: { cx: -0.006, cy: -0.026, rx: 0.032, ry: 0.015 },
      upperLipPts: [[-0.074, 0.018], [-0.020, 0.015], [0.032, -0.002], [0.078, -0.026]],
    }
  );
  angrySneerMouth.visible = false;
  mouthRoot.add(angrySneerMouth);

  // =========================================================================
  // 4B. 3D DIEGETIC FACIAL FX SYSTEM (Tears, Nervous Sweat, Sparkles, Breath Puff!)
  // =========================================================================
  const facialFXGroup = new THREE.Group();
  facialFXGroup.name = 'FacialFX';
  headGroup.add(facialFXGroup);

  // Glossy translucent crystal-water material for real 3D tears & sweat drops (ERR-45: zero clearcoat!)
  const tearWaterMat = new THREE.MeshStandardMaterial({
    color: 0xaee6ff,
    emissive: 0x3b86b8,
    emissiveIntensity: 0.18,
    roughness: 0.08,
    metalness: 0.06,
    transparent: true,
    opacity: 0.88,
  });
  const sweatDropMat = new THREE.MeshStandardMaterial({
    color: 0x8cd8ff,
    emissive: 0x2c78b8,
    emissiveIntensity: 0.22,
    roughness: 0.09,
    metalness: 0.06,
    transparent: true,
    opacity: 0.92,
  });
  const sparkleMat = new THREE.MeshStandardMaterial({
    color: 0xffe46b,
    emissive: 0xffbe2e,
    emissiveIntensity: 0.95,
    roughness: 0.25,
  });
  const breathPuffMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });

  // Helper: 3D sculpted glossy teardrop geometry (LatheGeometry ordered BOTTOM -> TOP for outward normals!)
  const teardropProfile = [
    new THREE.Vector2(0.002, -0.040),
    new THREE.Vector2(0.026, -0.026),
    new THREE.Vector2(0.030, -0.008),
    new THREE.Vector2(0.020,  0.016),
    new THREE.Vector2(0.009,  0.036),
    new THREE.Vector2(0.002,  0.052),
  ];
  const teardropGeo = new THREE.LatheGeometry(teardropProfile, 16);

  // 1) Sleek Shimmering Tear Meniscus Pools tucked gently along lower rims of BOTH eyes + 6 delicate rolling cheek teardrops!
  const tearPools = [];
  for (const s of [-1, 1]) {
    const poolCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * (eyeX - 0.048), eyeY - 0.062, 0.484),
      new THREE.Vector3(s * eyeX,           eyeY - 0.078, 0.498),
      new THREE.Vector3(s * (eyeX + 0.048), eyeY - 0.060, 0.480),
    ]);
    const pool = new THREE.Mesh(new THREE.TubeGeometry(poolCurve, 14, 0.011, 10, false), tearWaterMat);
    pool.visible = false;
    facialFXGroup.add(pool);
    tearPools.push(pool);
  }
  const rollingTears = [];
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1;
    const drop = new THREE.Mesh(teardropGeo, tearWaterMat);
    drop.visible = false;
    facialFXGroup.add(drop);
    rollingTears.push({ mesh: drop, side, phaseOffset: (i % 3) / 3 + (side > 0 ? 0.17 : 0.0) });
  }

  // 2) Glossy 3D Temple Nervous Sweat Drop (slides smoothly down right temple!)
  const sweatGroup = new THREE.Group();
  const sweatMesh = new THREE.Mesh(teardropGeo, sweatDropMat);
  sweatMesh.scale.set(1.65, 1.85, 1.25);
  const sweatSpec = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), crispCatchlightMat);
  sweatSpec.position.set(-0.014, -0.012, 0.036);
  sweatGroup.add(sweatMesh, sweatSpec);
  sweatGroup.visible = false;
  facialFXGroup.add(sweatGroup);

  // 3) 4 Twinkling 3D Golden 4-Point Sparkle Stars (for Joyful Laugh / Awe!)
  const fxSparkles = [];
  const spStarShape = new THREE.Shape();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const r = k % 2 === 0 ? 0.072 : 0.022;
    if (k === 0) spStarShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else spStarShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  spStarShape.closePath();
  const spStarGeo = new THREE.ExtrudeGeometry(spStarShape, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 2 });
  spStarGeo.center();
  const spCoords = [
    [-0.56,  0.22, 0.34],
    [ 0.58,  0.24, 0.32],
    [-0.48, -0.18, 0.42],
    [ 0.50, -0.16, 0.40],
  ];
  for (let i = 0; i < spCoords.length; i++) {
    const sp = new THREE.Mesh(spStarGeo, sparkleMat);
    sp.position.set(...spCoords[i]);
    sp.visible = false;
    facialFXGroup.add(sp);
    fxSparkles.push({ mesh: sp, basePos: new THREE.Vector3(...spCoords[i]), phase: i * 1.55 });
  }

  // 4) 3 Rising Translucent Exhale / Panting Breath Puffs (originating smoothly from mouth!)
  const breathPuffs = [];
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), breathPuffMat.clone());
    puff.visible = false;
    facialFXGroup.add(puff);
    breathPuffs.push({ mesh: puff, phaseOffset: i / 3 });
  }

  // 5) V6.4 3D Stitched Crimson Wool Anger-Vein Pop Emblem (`AngerHigh` — cleanly on bare upper temple!)
  const angerVeinGroup = new THREE.Group();
  const veinMat = createPlushFeltMat(0xe0261e, { roughness: 0.72, sheen: 0.75, fuzzIntensity: 0.20 });
  for (let k = 0; k < 4; k++) {
    const ang = (k * Math.PI) / 2 + Math.PI / 4;
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ang - 0.36) * 0.098, Math.sin(ang - 0.36) * 0.098, 0),
      new THREE.Vector3(Math.cos(ang) * 0.034, Math.sin(ang) * 0.034, 0.012),
      new THREE.Vector3(Math.cos(ang + 0.36) * 0.098, Math.sin(ang + 0.36) * 0.098, 0),
    ]);
    angerVeinGroup.add(new THREE.Mesh(new THREE.TubeGeometry(c, 10, 0.0155, 6, false), veinMat));
  }
  angerVeinGroup.position.set(0.24, 0.23, headSurfaceZ(0.24, 0.23) + 0.026);
  angerVeinGroup.rotation.y = 0.34;
  angerVeinGroup.visible = false;
  facialFXGroup.add(angerVeinGroup);

  // 6) V6.4 Twin Fluffy Felt-Wool Anger Steam Clouds shooting above ears (`AngerMid` / `AngerHigh`!)
  const angerSteamPuffs = [];
  const steamMat = createPlushFeltMat(0xf8f4ec, { roughness: 0.92, sheen: 0.90, fuzzIntensity: 0.32 });
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), steamMat);
    puff.visible = false;
    facialFXGroup.add(puff);
    angerSteamPuffs.push({ mesh: puff, side, phase: (i % 3) / 3 });
  }

  // 7) V6.4 3D Vertical Indigo Dread / Gloom Forehead Lines (`ConfidenceLow`, `EvilHigh`!)
  const gloomGroup = new THREE.Group();
  const gloomMat = new THREE.MeshStandardMaterial({ color: 0x263458, roughness: 0.72, transparent: true, opacity: 0.72 });
  for (let k = 0; k < 4; k++) {
    const gx = -0.22 + k * 0.145;
    const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.12 + (k % 2) * 0.04, 4, 6), gloomMat);
    bar.position.set(gx, 0.24, headSurfaceZ(gx, 0.24) + 0.014);
    gloomGroup.add(bar);
  }
  gloomGroup.visible = false;
  facialFXGroup.add(gloomGroup);

  function updateFacialFX(fx = {}, t = 0) {
    // 1. Tears ('none' | 'welling' | 'streaming' | 'burst')
    const tearMode = fx.tears || 'none';
    const showPools = tearMode === 'welling' || tearMode === 'streaming' || tearMode === 'burst';
    for (let i = 0; i < tearPools.length; i++) {
      const p = tearPools[i];
      p.visible = showPools;
      if (showPools) {
        const pulse = 1.0 + Math.sin(t * 7.5 + i * 1.4) * 0.12;
        const amp = tearMode === 'welling' ? 1.14 : tearMode === 'burst' ? 1.18 : 1.06;
        p.scale.set(amp, amp * pulse, amp);
      }
    }
    const streamActive = tearMode === 'streaming' || tearMode === 'burst';
    const tearSpeed = tearMode === 'burst' ? 1.40 : 0.85;
    for (const td of rollingTears) {
      td.mesh.visible = streamActive;
      if (streamActive) {
        const u = ((t * tearSpeed) + td.phaseOffset) % 1.0;
        // Delicate translucent crystal teardrops gliding smoothly down the curved felt cheeks!
        const g = u * u;
        const tx = td.side * (eyeX + 0.02 + u * 0.075 + (tearMode === 'burst' ? u * 0.04 : 0));
        const ty = (eyeY - 0.078) - g * 0.30;
        const rCheek = Math.max(0.01, 1.0 - (tx / 0.59) ** 2 - (ty / 0.54) ** 2);
        const tz = Math.sqrt(rCheek) * 0.515 + 0.012;
        td.mesh.position.set(tx, ty, tz);
        const fadeOut = u > 0.78 ? Math.max(0.01, (1.0 - u) / 0.22) : Math.min(1.0, u / 0.14);
        const stretchY = 0.88 + u * 0.55;
        const sizeBoost = tearMode === 'burst' ? 0.78 : 0.68;
        td.mesh.scale.set(sizeBoost * fadeOut, sizeBoost * stretchY * fadeOut, sizeBoost * 0.72 * fadeOut);
        td.mesh.rotation.z = -td.side * 0.14;
      }
    }

    // 2. Nervous Temple Sweat Drop (cleanly seated on bare upper temple below hair curls!)
    const sweatAmt = typeof fx.sweat === 'number' ? fx.sweat : (fx.sweat ? 1.0 : 0.0);
    sweatGroup.visible = sweatAmt > 0.05;
    if (sweatGroup.visible) {
      const su = (t * 0.65) % 1.0;
      const sx = 0.41 + Math.sin(su * Math.PI) * 0.018;
      const sy = 0.16 - su * su * 0.20;
      const sz = headSurfaceZ(sx, sy) + 0.028;
      sweatGroup.position.set(sx, sy, sz);
      sweatGroup.rotation.y = 0.54;
      const fade = su > 0.82 ? (1.0 - su) / 0.18 : Math.min(1.0, su / 0.14);
      const sc = Math.max(0.01, sweatAmt * fade);
      sweatGroup.scale.set(sc, sc * (0.9 + su * 0.25), sc);
    }

    // 3. Twinkling Golden Sparkle Stars
    const spAmt = typeof fx.sparkles === 'number' ? fx.sparkles : (fx.sparkles ? 1.0 : 0.0);
    for (const sObj of fxSparkles) {
      sObj.mesh.visible = spAmt > 0.05;
      if (sObj.mesh.visible) {
        const tw = 0.45 + 0.55 * Math.sin(t * 7.2 + sObj.phase);
        sObj.mesh.position.set(
          sObj.basePos.x + Math.cos(t * 2.4 + sObj.phase) * 0.03,
          sObj.basePos.y + Math.sin(t * 3.2 + sObj.phase) * 0.04,
          sObj.basePos.z
        );
        sObj.mesh.rotation.z = Math.sin(t * 2.8 + sObj.phase) * 0.35;
        sObj.mesh.scale.setScalar(Math.max(0.01, spAmt * tw));
      }
    }

    // 4. Rising Breath / Sigh Steam Puffs (drifting cleanly outward & slightly right of mouth so they never look like nose dots!)
    const bpAmt = typeof fx.breathPuff === 'number' ? fx.breathPuff : (fx.breathPuff ? 1.0 : 0.0);
    for (const bp of breathPuffs) {
      bp.mesh.visible = bpAmt > 0.05;
      if (bp.mesh.visible) {
        const bu = ((t * 0.85) + bp.phaseOffset) % 1.0;
        bp.mesh.position.set(
          0.08 + bu * 0.24 + Math.sin(bu * 4.5 + bp.phaseOffset * 5) * 0.03,
          -0.275 + bu * 0.14,
          0.56 + bu * 0.36
        );
        const s = 0.55 + bu * 1.45;
        bp.mesh.scale.setScalar(s * bpAmt);
        bp.mesh.material.opacity = Math.max(0, (1.0 - bu) * 0.34 * bpAmt);
      }
    }

    // 5. Micro Head Tremble (sobbing / shock / shivering!)
    const trAmt = fx.headTremble || 0;
    if (trAmt > 0.01) {
      headGroup.position.x = Math.sin(t * 42.0) * 0.011 * trAmt;
      headGroup.position.y = 0.56 * bodyP.headScale + Math.cos(t * 34.0) * 0.007 * trAmt;
    } else {
      headGroup.position.x = 0;
      headGroup.position.y = 0.56 * bodyP.headScale;
    }

    // 6. V6.4 3D Anger Vein Pop Emblem
    const veinAmt = typeof fx.angerVein === 'number' ? fx.angerVein : (fx.angerVein ? 1.0 : 0.0);
    angerVeinGroup.visible = veinAmt > 0.05;
    if (angerVeinGroup.visible) {
      const pulse = 0.88 + Math.abs(Math.sin(t * 10.5)) * 0.30;
      angerVeinGroup.scale.setScalar(veinAmt * pulse);
    }

    // 7. V6.4 Twin Wool-Felt Anger Steam Puffs
    const stAmt = typeof fx.angerSteam === 'number' ? fx.angerSteam : (fx.angerSteam ? 1.0 : 0.0);
    for (const sp of angerSteamPuffs) {
      sp.mesh.visible = stAmt > 0.05;
      if (sp.mesh.visible) {
        const u = ((t * 1.15) + sp.phase) % 1.0;
        sp.mesh.position.set(
          sp.side * (0.56 + u * 0.24),
          0.16 + u * 0.36,
          0.08 + Math.sin(u * 6.0) * 0.04
        );
        const env = Math.sin(u * Math.PI);
        sp.mesh.scale.setScalar(Math.max(0.01, stAmt * env * (0.65 + u * 0.75)));
      }
    }

    // 8. V6.4 Forehead Gloom / Dread Vertical Lines
    const glAmt = typeof fx.gloomDrops === 'number' ? fx.gloomDrops : (fx.gloomDrops ? 1.0 : 0.0);
    gloomGroup.visible = glAmt > 0.05;
    if (gloomGroup.visible) {
      gloomGroup.position.y = -Math.sin(t * 3.0) * 0.014;
      gloomMat.opacity = Math.min(0.82, glAmt * 0.78);
    }
  }

  // --- SCULPTED 3D PLUSH BEARD & CURLED MUSTACHE (Merchant!) ---
  let beardGroup = null;
  if (cfg.beard === 'full_tufted') {
    beardGroup = new THREE.Group();
    headGroup.add(beardGroup);

    // Sculpted layered plush chin & jaw beard tufts hugging the jawline (clear of open D-mouth & pink tongue!)
    const tufts = [
      [0.0, -0.50, 0.27, 0.22, 0.22, 0.19],
      [-0.24, -0.41, 0.26, 0.18, 0.20, 0.17],
      [0.24, -0.41, 0.26, 0.18, 0.20, 0.17],
      [-0.41, -0.24, 0.18, 0.16, 0.21, 0.16],
      [0.41, -0.24, 0.18, 0.16, 0.21, 0.16],
      [-0.48, -0.06, 0.06, 0.12, 0.18, 0.14],
      [0.48, -0.06, 0.06, 0.12, 0.18, 0.14],
      [0.0, -0.62, 0.24, 0.17, 0.19, 0.16],
    ];
    for (const [bx, by, bz, sx, sy, sz] of tufts) {
      const t = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), hairMat);
      t.position.set(bx, by, bz);
      t.scale.set(sx, sy, sz);
      t.castShadow = true;
      t.receiveShadow = true;
      beardGroup.add(t);
    }

    // Twin sculpted curled plush mustache halves perched cleanly under the smaller oval nose (clear of mouth at y=-0.252!)
    for (const s of [-1, 1]) {
      const mCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.02, -0.155, 0.515),
        new THREE.Vector3(s * 0.13, -0.165, 0.505),
        new THREE.Vector3(s * 0.25, -0.188, 0.44),
        new THREE.Vector3(s * 0.29, -0.148, 0.40),
      ]);
      const must = new THREE.Mesh(new THREE.TubeGeometry(mCurve, 14, 0.038, 10, false), hairMat);
      must.castShadow = true;
      beardGroup.add(must);
    }
  }

  // --- 360° SCULPTED PIXAR / CLAYMATION PLUSH HAIR STYLES ---
  // Continuous contoured scalp shell (ZERO bald temple gaps, ZERO grape clusters, ZERO Mickey-Mouse side balls!)
  // + smooth tapered swept ribbon strands + `castShadow = false` on ALL hair meshes (ZERO dark shadows on face!).
  const hasHat = cfg.headgear !== 'none';
  if (cfg.hairStyle && cfg.hairStyle !== 'none') {
    const hairGroup = new THREE.Group();
    hairGroup.name = `HairStyle_${cfg.hairStyle}`;
    headGroup.add(hairGroup);

    // Slightly warmer sculpted sheen for rich readable hair curvature even on dark brown/black hair
    const sculptedHairMat = hairMat.clone();
    sculptedHairMat.roughness = 0.82;
    if (sculptedHairMat.sheen !== undefined) {
      sculptedHairMat.sheen = 0.65;
      sculptedHairMat.sheenRoughness = 0.55;
      sculptedHairMat.sheenColor = new THREE.Color(cfg.hairColor || 0x2b1e17).lerp(new THREE.Color(0x8a6b52), 0.32);
    }

    /**
     * Builds ONE seamless, thick-edged, 360° contoured scalp cap wrapping temples & nape smoothly
     * with a clean curved forehead hairline well above eyebrows (ZERO bald gaps, ZERO eye occlusion!).
     */
    const createSculptedScalpCap = ({
      radius = 0.606,
      scaleX = 1.035,
      scaleY = 0.995,
      scaleZ = 1.025,
      frontArch = 0.27,
      sideDrop = -0.05,
      backDrop = -0.24,
      partX = 0.0,
      waveAmp = 0.012,
      waveFreq = 10,
      flareBottom = 0.0,
      crownLift = 0.048,
    } = {}) => {
      const geo = new THREE.SphereGeometry(radius, 40, 28);
      const pos = geo.attributes.position;
      const v = new THREE.Vector3();

      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const dir = v.clone().normalize();
        // Azimuth: 0 = straight ahead (+Z face), +/-PI = straight behind (-Z nape)
        const az = Math.atan2(dir.x, dir.z);
        const absAz = Math.abs(az);

        // Smooth piecewise hairline curve yCut(az):
        //   front (|az| <= 0.68): stays high above eyebrows (frontArch)
        //   temples (0.68 -> 1.38): sweeps smoothly down in front of ears (sideDrop)
        //   back (1.38 -> PI): wraps seamlessly down to nape (backDrop)
        const sTemple = THREE.MathUtils.smoothstep(absAz, 0.58, 1.28);
        const sBack = THREE.MathUtils.smoothstep(absAz, 1.25, 2.05);
        let yCut = THREE.MathUtils.lerp(frontArch, sideDrop, sTemple);
        yCut = THREE.MathUtils.lerp(yCut, backDrop, sBack);

        // Optional subtle side-part forehead lift
        if (Math.abs(partX) > 0.01 && dir.z > 0.25) {
          const partDist = Math.abs(dir.x - partX);
          yCut += Math.exp(-partDist * partDist * 18.0) * 0.045;
        }

        // Scale to snug chibi head proportion + gentle crown volume
        let vx = v.x * scaleX;
        let vy = v.y * scaleY + Math.max(0, dir.y) * crownLift;
        let vz = v.z * scaleZ;

        // Subtle sculpted plush hair strand grooves across crown & back
        const topMask = THREE.MathUtils.smoothstep(vy, yCut - 0.04, yCut + 0.18);
        const strandWave = Math.sin(az * waveFreq + dir.y * 2.2) * waveAmp * topMask;
        const rXZ = Math.hypot(vx, vz) || 1e-4;
        vx += (vx / rXZ) * strandWave;
        vz += (vz / rXZ) * strandWave;

        // Optional soft outward flare near lower rim (for wavy bob)
        if (flareBottom > 0.001 && absAz > 0.85) {
          const rimFactor = Math.exp(-Math.pow((vy - yCut) / 0.16, 2));
          vx += (vx / rXZ) * flareBottom * rimFactor * sTemple;
          vz += (vz / rXZ) * flareBottom * rimFactor * sTemple;
        }

        // Tuck lower vertices smoothly INSIDE the head just above yCut -> creates a thick, rounded clay hairline!
        if (vy < yCut) {
          const below = yCut - vy;
          const tuck = Math.min(1.0, below / 0.16);
          const pullIn = 1.0 - 0.18 * tuck;
          vx *= pullIn;
          vz *= pullIn;
          vy = yCut - Math.min(0.018, below * 0.12);
        }

        pos.setXYZ(i, vx, vy, vz);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, sculptedHairMat);
      mesh.castShadow = false;     // NEVER cast dark hair shadow onto face!
      mesh.receiveShadow = true;
      hairGroup.add(mesh);
      return mesh;
    };

    /**
     * Builds a smooth, tapered, ribbon-profile 3D sculpted hair lock along a CatmullRomCurve3!
     * Looks like Pixar/Laika sculpted clay/plush hair strands (NOT disconnected sphere balls).
     */
    const addTaperedStrand = (pts, rBase = 0.085, rTip = 0.018, flatRatio = 0.58, segs = 16, radSegs = 10) => {
      const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
      const frames = curve.computeFrenetFrames(segs, false);
      const positions = [];
      const uvs = [];
      const indices = [];

      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const center = curve.getPointAt(u);
        const N = frames.normals[i];
        const B = frames.binormals[i];

        // Smooth tapered envelope: full rounded root, sleek tapered tip
        const rootRamp = THREE.MathUtils.smoothstep(u, 0.0, 0.14);
        const tipFalloff = Math.pow(Math.max(0.001, 1.0 - u), 0.65);
        const rad = Math.max(0.004, (rTip + (rBase - rTip) * tipFalloff) * (0.35 + 0.65 * rootRamp));
        const radA = rad * 1.18;
        const radB = rad * flatRatio;

        for (let j = 0; j <= radSegs; j++) {
          const theta = (j / radSegs) * Math.PI * 2;
          const ca = Math.cos(theta) * radA;
          const sa = Math.sin(theta) * radB;
          const px = center.x + N.x * ca + B.x * sa;
          const py = center.y + N.y * ca + B.y * sa;
          const pz = center.z + N.z * ca + B.z * sa;
          positions.push(px, py, pz);
          uvs.push(j / radSegs, u);
        }
      }
      const stride = radSegs + 1;
      for (let i = 0; i < segs; i++) {
        for (let j = 0; j < radSegs; j++) {
          const a = i * stride + j;
          const b = (i + 1) * stride + j;
          const c = (i + 1) * stride + (j + 1);
          const d = i * stride + (j + 1);
          indices.push(a, b, d, b, c, d);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, sculptedHairMat);
      mesh.castShadow = false;     // NEVER cast dark shadows onto face!
      mesh.receiveShadow = true;
      hairGroup.add(mesh);
      return mesh;
    };

    if (cfg.hairStyle === 'curly_tuft') {
      // Stylish soft-wave Pixar quiff (ZERO bald temple gap, ZERO stitch poke-through, ZERO sharp fin!)
      if (!hasHat) {
        createSculptedScalpCap({
          radius: 0.608,
          frontArch: 0.28,
          sideDrop: -0.06,
          backDrop: -0.25,
          partX: -0.18,
          waveAmp: 0.012,
          waveFreq: 12,
          crownLift: 0.042,
        });
        // Soft natural sweeping wavy front/crown locks hugging the head contour smoothly
        addTaperedStrand([[-0.26, 0.50, 0.12], [-0.12, 0.57, 0.26], [0.08, 0.53, 0.39], [0.26, 0.41, 0.43]], 0.108, 0.024, 0.52);
        addTaperedStrand([[-0.08, 0.54, 0.02], [0.08, 0.59, 0.18], [0.26, 0.51, 0.33], [0.38, 0.38, 0.36]], 0.104, 0.024, 0.52);
        addTaperedStrand([[-0.34, 0.43, 0.18], [-0.26, 0.47, 0.34], [-0.10, 0.42, 0.45], [0.06, 0.35, 0.48]], 0.092, 0.022, 0.50);
        addTaperedStrand([[-0.39, 0.37, 0.20], [-0.39, 0.35, 0.36], [-0.28, 0.30, 0.45]], 0.078, 0.020, 0.50);
        addTaperedStrand([[ 0.18, 0.52, -0.08], [0.35, 0.47, 0.10], [0.43, 0.36, 0.27], [0.41, 0.27, 0.37]], 0.086, 0.022, 0.52);
      } else {
        // Neat peeking fringe & nape when wearing a hat
        addTaperedStrand([[-0.30, 0.36, 0.34], [-0.14, 0.40, 0.44], [0.04, 0.36, 0.47]], 0.075, 0.02, 0.55);
        addTaperedStrand([[ 0.06, 0.38, 0.40], [ 0.22, 0.37, 0.41], [0.34, 0.31, 0.36]], 0.075, 0.02, 0.55);
      }
      // Subtle neat temple tapers hugging cheeks cleanly
      addTaperedStrand([[-0.52, 0.20, 0.06], [-0.54, 0.08, 0.12], [-0.50, -0.04, 0.14]], 0.062, 0.016, 0.52);
      addTaperedStrand([[ 0.52, 0.20, 0.06], [ 0.54, 0.08, 0.12], [ 0.50, -0.04, 0.14]], 0.062, 0.016, 0.52);
    } else if (cfg.hairStyle === 'parted_neat') {
      // Classic Pixar side-parted swept boy hair (100% seamless back & sides, ZERO ear-muff lumps!)
      if (!hasHat) {
        createSculptedScalpCap({
          radius: 0.606,
          frontArch: 0.27,
          sideDrop: -0.07,
          backDrop: -0.25,
          partX: -0.22,
          waveAmp: 0.009,
          waveFreq: 14,
          crownLift: 0.036,
        });
      }
      // Swept right-going front bangs originating cleanly from left side-part (x = -0.22)
      addTaperedStrand([[-0.22, 0.52, 0.22], [-0.04, 0.49, 0.38], [0.16, 0.42, 0.44], [0.34, 0.33, 0.39]], 0.095, 0.022, 0.50);
      addTaperedStrand([[-0.18, 0.46, 0.30], [ 0.00, 0.42, 0.44], [0.18, 0.36, 0.46], [0.32, 0.29, 0.40]], 0.082, 0.018, 0.48);
      // Shorter left-swept lock balancing the side part
      addTaperedStrand([[-0.24, 0.49, 0.24], [-0.36, 0.43, 0.32], [-0.46, 0.32, 0.28]], 0.082, 0.018, 0.50);
      // Sleek tapered sideburns hugging head contour (never sticking out!)
      addTaperedStrand([[-0.53, 0.22, 0.04], [-0.54, 0.09, 0.09], [-0.50, -0.05, 0.11]], 0.058, 0.015, 0.48);
      addTaperedStrand([[ 0.53, 0.22, 0.04], [ 0.54, 0.09, 0.09], [ 0.50, -0.05, 0.11]], 0.058, 0.015, 0.48);
    } else if (cfg.hairStyle === 'spiky_short') {
      // Energetic Pixar/anime sculpted curved crescent tufts (NO rigid straight traffic cones!)
      if (!hasHat) {
        createSculptedScalpCap({
          radius: 0.605,
          frontArch: 0.28,
          sideDrop: -0.05,
          backDrop: -0.22,
          waveAmp: 0.011,
          waveFreq: 12,
          crownLift: 0.042,
        });
        addTaperedStrand([[-0.12, 0.54, 0.12], [-0.04, 0.68, 0.24], [0.06, 0.72, 0.36]], 0.095, 0.014, 0.62);
        addTaperedStrand([[ 0.08, 0.54, 0.08], [ 0.20, 0.66, 0.18], [0.34, 0.66, 0.28]], 0.090, 0.014, 0.62);
        addTaperedStrand([[-0.24, 0.50, 0.14], [-0.36, 0.60, 0.24], [-0.42, 0.56, 0.34]], 0.085, 0.014, 0.62);
        addTaperedStrand([[ 0.00, 0.56, -0.10], [ 0.02, 0.68, -0.24], [0.06, 0.64, -0.40]], 0.092, 0.016, 0.62);
      }
      addTaperedStrand([[-0.18, 0.42, 0.36], [-0.06, 0.42, 0.47], [0.08, 0.36, 0.49]], 0.078, 0.015, 0.55);
      addTaperedStrand([[ 0.12, 0.42, 0.36], [ 0.26, 0.40, 0.42], [0.38, 0.32, 0.37]], 0.075, 0.015, 0.55);
    } else if (cfg.hairStyle === 'bob_wavy') {
      // Smooth continuous sculpted wavy pageboy bob (ONE sleek bell-curved form, ZERO lumpy side blobs!)
      if (!hasHat) {
        createSculptedScalpCap({
          radius: 0.612,
          scaleX: 1.05,
          scaleY: 1.01,
          scaleZ: 1.04,
          frontArch: 0.27,
          sideDrop: -0.34,
          backDrop: -0.38,
          partX: -0.12,
          waveAmp: 0.016,
          waveFreq: 10,
          flareBottom: 0.055,
          crownLift: 0.045,
        });
      }
      // Soft arched bangs framing forehead cleanly above eyebrows
      addTaperedStrand([[-0.14, 0.48, 0.30], [ 0.04, 0.43, 0.45], [0.22, 0.37, 0.46], [0.36, 0.29, 0.39]], 0.088, 0.020, 0.48);
      addTaperedStrand([[-0.16, 0.47, 0.30], [-0.30, 0.40, 0.41], [-0.42, 0.30, 0.35]], 0.084, 0.020, 0.48);
      // Graceful cheek-framing tapered front curls blending seamlessly into the bob shell
      addTaperedStrand([[-0.48, 0.24, 0.22], [-0.54, 0.02, 0.20], [-0.52, -0.22, 0.14], [-0.44, -0.34, 0.16]], 0.075, 0.022, 0.54);
      addTaperedStrand([[ 0.48, 0.24, 0.22], [ 0.54, 0.02, 0.20], [ 0.52, -0.22, 0.14], [ 0.44, -0.34, 0.16]], 0.075, 0.022, 0.54);
    } else if (cfg.hairStyle === 'braided_bun') {
      // Sleek pulled-back sculpted wool cap + graceful face-framing swoops + neat rear braided bun!
      if (!hasHat) {
        createSculptedScalpCap({
          radius: 0.605,
          frontArch: 0.27,
          sideDrop: -0.06,
          backDrop: -0.24,
          waveAmp: 0.008,
          waveFreq: 16,
          crownLift: 0.032,
        });
      }
      addTaperedStrand([[ 0.00, 0.48, 0.30], [-0.20, 0.42, 0.41], [-0.40, 0.30, 0.30]], 0.078, 0.018, 0.48);
      addTaperedStrand([[ 0.00, 0.48, 0.30], [ 0.20, 0.42, 0.41], [ 0.40, 0.30, 0.30]], 0.078, 0.018, 0.48);
      const bunY = hasHat ? 0.04 : 0.20;
      const bunZ = hasHat ? -0.60 : -0.58;
      const bunCore = new THREE.Mesh(new THREE.SphereGeometry(0.21, 20, 16), sculptedHairMat);
      bunCore.position.set(0, bunY, bunZ);
      bunCore.scale.set(1.06, 0.96, 0.92);
      bunCore.castShadow = false;
      bunCore.receiveShadow = true;
      const braidRing = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.062, 12, 24), sculptedHairMat);
      braidRing.position.set(0, bunY, bunZ + 0.065);
      braidRing.castShadow = false;
      const tieRing = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.022, 8, 20), brassMat);
      tieRing.position.set(0, bunY, bunZ + 0.115);
      tieRing.castShadow = false;
      hairGroup.add(bunCore, braidRing, tieRing);
    }
  }

  // --- 360° SCULPTED HEADGEAR & PLUSH HAIR LOCKS (Rich from Front, 3/4 & Back OTS!) ---
  let turbanDrapePivot = null;
  if (cfg.headgear === 'turban') {
    const turbMat = makePuppetFeltMat(cfg.turbanColor || 0xb23225, { normalStrength: 0.78, sheen: 0.94 });
    const bandMat = makePuppetFeltMat(cfg.turbanBandColor || 0xdfb14c, { normalStrength: 0.65, sheen: 0.88 });
    const turban = new THREE.Group();
    turban.position.set(0, 0.34, -0.02);
    headGroup.add(turban);

    // Base plush crown dome
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.54, 24, 16), turbMat);
    crown.scale.set(1.04, 0.85, 1.04);
    crown.position.y = 0.16;
    crown.castShadow = true;
    turban.add(crown);

    // 3 overlapping chunky stuffed cloth turban coils wrapping 360°!
    const wraps = [
      { y: 0.04, r: 0.56, tube: 0.155, rx: 0.12, rz: 0.08, mat: turbMat },
      { y: 0.18, r: 0.53, tube: 0.145, rx: -0.10, rz: -0.12, mat: bandMat },
      { y: 0.32, r: 0.44, tube: 0.135, rx: 0.08, rz: 0.10, mat: turbMat },
    ];
    for (const w of wraps) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(w.r, w.tube, 14, 30), w.mat);
      coil.rotation.set(Math.PI / 2 + w.rx, 0, w.rz);
      coil.position.y = w.y;
      coil.castShadow = true;
      coil.receiveShadow = true;
      turban.add(coil);
    }

    // Center front antique brass & turquoise brooch clasp (ERR-45: zero clearcoat!)
    const brooch = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), brassMat);
    brooch.scale.set(0.95, 1.18, 0.52);
    brooch.position.set(0, 0.18, 0.66);
    const gem = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x1aa6b8, roughness: 0.14, metalness: 0.12 })
    );
    gem.position.set(0, 0.18, 0.70);
    turban.add(brooch, gem);

    // Flowing stitched back cloth tail hinged on `turbanDrapePivot` for subtle secondary sway!
    turbanDrapePivot = new THREE.Group();
    turbanDrapePivot.position.set(0.10, 0.04, -0.56);
    const backDrape = createPlushLimbMesh(0.18, 0.24, 0.56, bandMat);
    backDrape.scale.set(1.3, 1.0, 0.42);
    backDrape.rotation.set(-0.22, 0.15, -0.12);
    turbanDrapePivot.add(backDrape);
    turban.add(turbanDrapePivot);

    // 3D running stitches wrapping the gold turban band
    const tStPts = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      tStPts.push(new THREE.Vector3(Math.cos(a) * 0.67, 0.18 + Math.sin(a) * 0.05, Math.sin(a) * 0.67));
    }
    turban.add(create3DStitchesOnCurve(tStPts, { count: 22, stitchLen: 0.045, radius: 0.009, color: cfg.stitchColor, closed: true }));
  } else if (cfg.headgear === 'sailor_cap') {
    const capMat = makePuppetFeltMat(cfg.capColor || 0x1a385a, { isKnit: true, normalStrength: 0.52, sheen: 0.92 });
    const cuffMat = makePuppetFeltMat(cfg.capCuffColor || 0xb83828, { isKnit: true, normalStrength: 0.54, sheen: 0.90 });

    // Only add built-in default sailor curls when caller did NOT select an explicit parametric `hairStyle`
    if (!cfg.hairStyle || cfg.hairStyle === 'none') {
      const curls = [
        // Front side-swept bangs lifted clear above brows
        [-0.30, 0.39, 0.41, 0.17, 0.11, 0.13],
        [-0.10, 0.42, 0.43, 0.18, 0.11, 0.13],
        [0.12, 0.41, 0.42, 0.17, 0.11, 0.13],
        [0.32, 0.37, 0.38, 0.16, 0.11, 0.13],
        // Side temple puffs (tucked neatly beside ears so strict 90-deg side profiles show crisp cheek & eye!)
        [-0.49, 0.18, 0.02, 0.15, 0.21, 0.17],
        [0.49, 0.18, 0.02, 0.15, 0.21, 0.17],
        // Full rich wavy hair back curls visible in Over-The-Shoulder reverse shot!
        [-0.38, -0.02, -0.44, 0.22, 0.26, 0.20],
        [-0.14, -0.06, -0.50, 0.24, 0.28, 0.22],
        [0.14, -0.06, -0.50, 0.24, 0.28, 0.22],
        [0.38, -0.02, -0.44, 0.22, 0.26, 0.20],
        [0.0, 0.14, -0.52, 0.36, 0.24, 0.22],
      ];
      for (const [cx, cy, cz, sx, sy, sz] of curls) {
        const c = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), hairMat);
        c.position.set(cx, cy, cz);
        c.scale.set(sx, sy, sz);
        c.castShadow = true;
        headGroup.add(c);
      }
    }

    // Tilted Chunky Knit Wool Sailor Beanie Cap lifted slightly for expressive brow clearance!
    const capGroup = new THREE.Group();
    capGroup.position.set(0, 0.31, -0.10);
    capGroup.rotation.set(-0.32, 0, -0.10);
    headGroup.add(capGroup);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.54, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), capMat);
    dome.scale.set(1.04, 1.02, 1.06);
    dome.castShadow = true;
    capGroup.add(dome);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.125, 14, 30), cuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = 0.02;
    cuff.castShadow = true;
    capGroup.add(cuff);

    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), cuffMat);
    pom.position.set(0, 0.56, 0);
    pom.castShadow = true;
    capGroup.add(pom);

    const cStPts = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      cStPts.push(new THREE.Vector3(Math.cos(a) * 0.655, 0.02, Math.sin(a) * 0.655));
    }
    capGroup.add(create3DStitchesOnCurve(cStPts, { count: 20, stitchLen: 0.044, radius: 0.009, color: cfg.stitchColor, closed: true }));
  }

  // =========================================================================
  // 5. OPEN-ENDED PARAMETRIC EXPRESSION COMPOSER, CONTINUOUS RIG & 2-BONE IK API
  // =========================================================================
  let currentExpr = 'Neutral';
  let currentPose = 'Idle';
  let currentFloorY = null;

  /**
   * Open-Ended Contextual Facial Composer (`composeExpression`):
   * Accepts a preset name OR any custom agent-authored anatomical spec `{ base?, browLiftL/R,
   * browTiltL/R, browSqueeze, eyeModeL/R, lidTopL/R, lidBotL/R, eyeLookX/Y, mouth, mouthOpen,
   * mouthWidth, mouthQuiver, mouthOffsetX, blush, blink, fx: { tears, sweat, sparkles, breathPuff, headTremble } }`!
   * Any future agent can invent infinite story-specific expressions without being trapped in fixed enums!
   */
  function composeExpression(spec = 'Neutral', t = 0) {
    let resolved;
    if (typeof spec === 'string') {
      currentExpr = spec;
      resolved = EXPRESSION_PRESETS[spec] || EXPRESSION_PRESETS.Neutral;
    } else {
      const baseName = spec.base || 'Neutral';
      currentExpr = spec.name || baseName;
      const base = EXPRESSION_PRESETS[baseName] || EXPRESSION_PRESETS.Neutral;
      resolved = {
        ...base,
        ...spec,
        fx: { ...(base.fx || {}), ...(spec.fx || {}) },
      };
    }

    const blink = resolved.blink ?? 0;
    const squeeze = resolved.browSqueeze ?? 0;

    // 1. Independent Left & Right Gracefully Arched 3D Eyebrows clamped flush onto curved forehead ellipsoid!
    // Prevents +4.6cm forward brow floating on high-energy Gasp / Surprised / EnergyHigh expressions!
    const bxL = -eyeX + squeeze * 0.026;
    const bxR =  eyeX - squeeze * 0.026;
    const byL = Math.max(0.055, Math.min(0.24, 0.132 + (resolved.browLiftL ?? 0)));
    const byR = Math.max(0.055, Math.min(0.24, 0.132 + (resolved.browLiftR ?? 0)));
    eyeL.browPivot.position.set(bxL, byL, headSurfaceZ(bxL, byL) + 0.009);
    eyeR.browPivot.position.set(bxR, byR, headSurfaceZ(bxR, byR) + 0.009);
    eyeL.browPivot.rotation.set(-Math.max(0, byL - 0.11) * 0.65, -0.16, resolved.browTiltL ?? 0.06);
    eyeR.browPivot.rotation.set(-Math.max(0, byR - 0.11) * 0.65,  0.16, resolved.browTiltR ?? -0.06);

    // 2. Independent Left & Right Eye Modes (open / wide / huge_glossy / star / pinpoint / happy ^ / blink u / squeeze >< / flat_line -) + angled lids!
    const eyePair = [
      {
        e: eyeL,
        mode: resolved.eyeModeL || resolved.eyeMode || 'open',
        lidTop: resolved.lidTopL ?? 0,
        lidBot: resolved.lidBotL ?? 0,
        lidTilt: resolved.lidTiltL ?? 0,
        eScale: resolved.eyeScaleL ?? 1.0,
      },
      {
        e: eyeR,
        mode: resolved.eyeModeR || resolved.eyeMode || 'open',
        lidTop: resolved.lidTopR ?? 0,
        lidBot: resolved.lidBotR ?? 0,
        lidTilt: resolved.lidTiltR ?? 0,
        eScale: resolved.eyeScaleR ?? 1.0,
      },
    ];
    for (const { e, mode, lidTop, lidBot, lidTilt, eScale } of eyePair) {
      const noBlinkExpr = currentExpr === 'Angry' || currentExpr.startsWith('Anger') || currentExpr.startsWith('Instability');
      const isBlinking = !noBlinkExpr && (blink >= 0.45 || mode === 'blink');
      const isHappyArc = !isBlinking && mode === 'happy';
      const isSqueeze  = !isBlinking && mode === 'squeeze';
      const isFlatLine = !isBlinking && mode === 'flat_line';
      const isPinpoint = !isBlinking && mode === 'pinpoint';
      const isOpenBead = !isBlinking && !isHappyArc && !isSqueeze && !isFlatLine && !isPinpoint;

      e.openEyeGroup.visible = isOpenBead;
      e.happyArc.visible = isHappyArc;
      e.blinkArc.visible = isBlinking;
      e.squeezeArc.visible = isSqueeze;
      e.flatLineArc.visible = isFlatLine;
      e.pinpointGroup.visible = isPinpoint;

      if (isPinpoint) {
        const twitch = currentExpr === 'InstabilityHigh' ? Math.sin(t * 36.0 + e.sideSign * 2.0) * 0.008 : 0;
        e.pinpointGroup.scale.set(0.92 * eScale, 1.16 * eScale, 0.68);
        e.tinyPupil.position.set(twitch, twitch * 0.6, 0.078 * 0.92);
      }

      if (isOpenBead) {
        const wideBoost = mode === 'huge_glossy' ? 1.30 : (mode === 'wide' ? 1.14 : 1.0);
        const preSquash = noBlinkExpr ? 1.0 : Math.max(0.35, 1.0 - blink * 1.4);
        e.openEyeGroup.scale.set(0.76 * wideBoost * eScale, 1.18 * wideBoost * eScale * preSquash, 0.70);

        const isStar = mode === 'star';
        const isHuge = mode === 'huge_glossy';
        e.starCatch.visible = isStar || isHuge;
        e.catchDot.visible = !isStar;
        if (e.subCatchDot) e.subCatchDot.visible = true;
        if (isStar || isHuge) {
          e.starCatch.rotation.z = Math.sin(t * 4.5) * 0.22;
          const baseSt = isHuge ? 0.68 : 0.96;
          const stPulse = baseSt + Math.sin(t * 9.0) * 0.10;
          e.starCatch.scale.set((1.0 / 0.76) * stPulse, (1.0 / 1.18) * stPulse, 1.0);
          e.starCatch.position.set(isHuge ? 0.022 : 0.0, isHuge ? 0.022 : 0.004, 0.081);
        }

        e.upperLidPivot.visible = lidTop > 0.04;
        if (e.upperLash) e.upperLash.visible = !e.upperLidPivot.visible;
        if (e.upperLidPivot.visible) {
          e.upperLidPivot.rotation.set(-0.66 + lidTop * 1.32, 0, lidTilt);
        }
        e.lowerLidPivot.visible = lidBot > 0.04;
        if (e.lowerLidPivot.visible) {
          e.lowerLidPivot.rotation.set(0.72 - lidBot * 0.95, 0, -lidTilt * 0.35);
        }
      }
    }

    // Optional directional gaze inside orbital sockets!
    if (resolved.eyeLookX !== undefined || resolved.eyeLookY !== undefined) {
      setEyeLook(resolved.eyeLookX ?? 0, resolved.eyeLookY ?? 0);
    }

    // 3. ALL 17 Emotional Flush 3D Plush Mouths Speakable + Viseme Width + Quiver!
    const mType = resolved.mouth || 'smile';
    const rawOpen = resolved.mouthOpenOverride !== undefined && resolved.mouthOpenOverride !== null
      ? resolved.mouthOpenOverride
      : (resolved.mouthOpen ?? 0);
    const viseme = String(resolved.viseme || 'closed').toLowerCase();
    const vSpec = VISEME_SHAPES[viseme] || VISEME_SHAPES.closed;
    const mOpen = Math.max(rawOpen, viseme !== 'closed' ? vSpec.open : 0);
    const mWidth = (resolved.mouthWidth ?? 1.0) * (viseme !== 'closed' ? vSpec.width : 1.0);
    const mQuiver = resolved.mouthQuiver ?? 0;
    const mOffX = resolved.mouthOffsetX ?? 0;

    smileClosed.visible       = mType === 'smile' && mOpen < 0.14;
    warmOpenMouth.visible     = mType === 'warm_open' || (mType === 'smile' && mOpen >= 0.14 && mOpen < 0.58);
    openMouthGroup.visible    = mType === 'open_laugh' || (mType === 'smile' && mOpen >= 0.58);
    whisperOMouth.visible     = mType === 'whisper_o';
    shockOMouth.visible       = mType === 'shock_o';
    trembleCryMouth.visible   = mType === 'tremble_cry';
    gritTeethMouth.visible    = mType === 'grit_teeth';
    poutMouth.visible         = mType === 'pout';
    smirkMouth.visible        = mType === 'smirk';
    frownMouth.visible        = mType === 'frown';
    flatLineMouth.visible     = mType === 'flat_line';
    catSmugMouth.visible      = mType === 'cat_smug';
    hmphPinchMouth.visible    = mType === 'hmph_pinch';
    mischiefGrinMouth.visible = mType === 'mischief_grin';
    manicGrinMouth.visible    = mType === 'manic_grin';
    wavyFlusterMouth.visible  = mType === 'wavy_fluster';
    angrySneerMouth.visible   = mType === 'angry_sneer';

    const qJitterY = mQuiver > 0.01 ? Math.sin(t * 36.0) * 0.008 * mQuiver : 0;
    const qScale = mQuiver > 0.01 ? 1.0 + Math.cos(t * 28.0) * 0.07 * mQuiver : 1.0;
    mouthRoot.position.set(mOffX, MOUTH_Y + qJitterY, headSurfaceZ(mOffX, MOUTH_Y + qJitterY));

    let activeSy = 1.0;
    let activeCavityVisible = false;
    const updateSpeakableEmotional = (mGroup) => {
      const isSpeaking = mOpen > 0.04;
      mGroup.userData.closedGroup.visible = !isSpeaking;
      mGroup.userData.openGroup.visible = isSpeaking;
      const sy = isSpeaking ? (0.62 + mOpen * 0.78) * qScale : 1.0;
      conformMouthObj(mGroup, mWidth, sy, mOffX, qJitterY);
      activeSy = sy;
      activeCavityVisible = isSpeaking;
    };

    // ERR-54 Fix: Live-conform every active mouth onto the exact curved head ellipsoid (ALL 17 mouths speakable!)
    if (openMouthGroup.visible)    { activeSy = (0.62 + mOpen * 0.68) * qScale; activeCavityVisible = true; conformMouthObj(openMouthGroup,    0.95 * mWidth, activeSy, mOffX, qJitterY); }
    if (warmOpenMouth.visible)     { activeSy = (0.54 + mOpen * 0.76) * qScale; activeCavityVisible = true; conformMouthObj(warmOpenMouth,     0.88 * mWidth, activeSy, mOffX, qJitterY); }
    if (whisperOMouth.visible)     { activeSy = (0.68 + mOpen * 0.65) * qScale; activeCavityVisible = true; conformMouthObj(whisperOMouth,     activeSy * mWidth, activeSy, mOffX, qJitterY); }
    if (shockOMouth.visible)       { activeSy = (0.76 + mOpen * 0.50) * qScale; activeCavityVisible = true; conformMouthObj(shockOMouth,       activeSy * mWidth, activeSy, mOffX, qJitterY); }
    if (trembleCryMouth.visible)   { activeSy = (0.65 + mOpen * 0.65) / qScale; activeCavityVisible = true; conformMouthObj(trembleCryMouth,   0.94 * mWidth * qScale, activeSy, mOffX, qJitterY); }
    if (gritTeethMouth.visible)    { activeSy = 0.85 + mOpen * 0.40;            activeCavityVisible = true; conformMouthObj(gritTeethMouth,    mWidth, activeSy, mOffX, qJitterY); }
    if (smileClosed.visible)       { activeSy = 1.0;                            activeCavityVisible = false; conformMouthObj(smileClosed,      mWidth, 1.0, mOffX, qJitterY); }
    if (frownMouth.visible)        updateSpeakableEmotional(frownMouth);
    if (poutMouth.visible)         updateSpeakableEmotional(poutMouth);
    if (smirkMouth.visible)        updateSpeakableEmotional(smirkMouth);
    if (flatLineMouth.visible)     updateSpeakableEmotional(flatLineMouth);
    if (catSmugMouth.visible)      updateSpeakableEmotional(catSmugMouth);
    if (hmphPinchMouth.visible)    updateSpeakableEmotional(hmphPinchMouth);
    if (mischiefGrinMouth.visible) { activeSy = 0.82 + mOpen * 0.48;            activeCavityVisible = true; conformMouthObj(mischiefGrinMouth, mWidth, activeSy, mOffX, qJitterY); }
    if (manicGrinMouth.visible)    { activeSy = (0.85 + mOpen * 0.45) * qScale; activeCavityVisible = true; conformMouthObj(manicGrinMouth,    mWidth, activeSy, mOffX, qJitterY); }
    if (wavyFlusterMouth.visible)  { activeSy = (0.78 + mOpen * 0.50) / qScale; activeCavityVisible = true; conformMouthObj(wavyFlusterMouth,  mWidth * qScale, activeSy, mOffX, qJitterY); }
    if (angrySneerMouth.visible)   updateSpeakableEmotional(angrySneerMouth);

    mouthRoot.userData.activeMouth = {
      type: mType,
      mouthOpen: mOpen,
      viseme,
      sx: mWidth,
      sy: activeSy,
      cavityVisible: activeCavityVisible,
    };

    if (beardGroup) {
      beardGroup.position.y = -mOpen * 0.032;
    }

    // 4. Real-Time Dynamic Airbrushed Cheek Blush Intensity!
    if (resolved.blush !== undefined) {
      setBlush(resolved.blush);
    }

    // 5. 3D Diegetic Facial FX (Tears, Sweat, Sparkles, Breath Puffs, Head Tremble)
    updateFacialFX(resolved.fx || {}, t);
  }

  // Backward-compatible wrapper!
  function applyExpression(name = 'Neutral', opts = {}) {
    if (typeof name === 'object' && name !== null) {
      return composeExpression(name, opts.t ?? 0);
    }
    return composeExpression({ base: name, ...opts }, opts.t ?? 0);
  }

  /**
   * FULL CONTINUOUS JOINT RIG API (`applyRigState`) — Drives EVERY joint smoothly from keyframes / root-motion!
   * Includes:
   *  - Volume-preserving Disney Squash & Stretch (`squashY`)
   *  - Optional exact 2-Bone Leg IK (`footLocalL/R` or `footWorldL/R`) for 0%-clipping stair climbing!
   *  - AUTOMATIC EXACT FLOOR-PLANE SOLE CLAMP (`preventFloorPenetration = true`): mathematically prevents
   *    either boot sole from EVER sinking below `floorY` during deep crouches, dives, or landing squash!
   *  - Collision-safe 2-Bone Arm IK (`ikTargetL/R`) with live torso & rotated-head clearance!
   */
  function applyRigState(s = {}, { floorY = null, preventFloorPenetration = true } = {}) {
    if (floorY !== null) currentFloorY = floorY;
    const pelX = s.pelX ?? 0;
    const pelY = s.pelY ?? PELVIS_BASE_Y;
    const pelZ = s.pelZ ?? 0;
    const pelPitch = s.pelPitch ?? 0;
    const pelYaw   = s.pelYaw ?? 0;
    const pelRoll  = s.pelRoll ?? 0;

    // Volume-preserving Disney Squash & Stretch anchored strictly at boots y = 0!
    const sqY = Math.max(0.72, Math.min(1.26, s.squashY ?? 1.0));
    const sqXZ = 1.0 / Math.sqrt(sqY);
    const baseSc = cfg.scale || 1.0;
    bodyRoot.scale.set(baseSc * sqXZ, baseSc * sqY, baseSc * sqXZ);

    pelvis.position.set(pelX, pelY, pelZ);
    pelvis.rotation.set(pelPitch, pelYaw, pelRoll);

    // Legs: support world-space / pelvis-local 2-bone Leg IK (for exact stair treads!) OR standard FK angles!
    let pAnkL, pAnkR;
    if (s.footWorldL) {
      root.updateMatrixWorld(true);
      const soleLocal = pelvis.worldToLocal(s.footWorldL.clone());
      soleLocal.y += 0.34; // sole bottom sits at y = -0.34 below ankle!
      pAnkL = legL.solveLegIKToPelvisLocal(soleLocal, { footPitch: s.footPitchL ?? -pelPitch });
    } else if (s.ankleLocalL) {
      pAnkL = legL.solveLegIKToPelvisLocal(s.ankleLocalL, { footPitch: s.footPitchL ?? -pelPitch });
    } else {
      pAnkL = legL.updateLegKinematics(s.lHipX ?? 0, s.lKneeX ?? 0, s.lAnkX ?? 0, s.lHipZ ?? 0);
    }

    if (s.footWorldR) {
      root.updateMatrixWorld(true);
      const soleLocal = pelvis.worldToLocal(s.footWorldR.clone());
      soleLocal.y += 0.34;
      pAnkR = legR.solveLegIKToPelvisLocal(soleLocal, { footPitch: s.footPitchR ?? -pelPitch });
    } else if (s.ankleLocalR) {
      pAnkR = legR.solveLegIKToPelvisLocal(s.ankleLocalR, { footPitch: s.footPitchR ?? -pelPitch });
    } else {
      pAnkR = legR.updateLegKinematics(s.rHipX ?? 0, s.rKneeX ?? 0, s.rAnkX ?? 0, s.rHipZ ?? 0);
    }

    // AUTOMATIC EXACT FLOOR-PLANE SOLE CLAMP: mathematically guarantees ZERO boot penetration below floorY!
    const refFloor = currentFloorY !== null ? currentFloorY : (root.position.y || 0);
    if (preventFloorPenetration && !s.footWorldL && !s.footWorldR) {
      root.updateMatrixWorld(true);
      const solePts = [
        new THREE.Vector3(0, -0.34, -0.14), // heel bottom
        new THREE.Vector3(0, -0.34,  0.38), // toe bottom
        new THREE.Vector3(0, -0.34,  0.12), // mid sole
      ];
      let minSoleWorldY = Infinity;
      const tmpW = new THREE.Vector3();
      for (const ank of [legL.ankle, legR.ankle]) {
        for (const pt of solePts) {
          tmpW.copy(pt).applyMatrix4(ank.matrixWorld);
          if (tmpW.y < minSoleWorldY) minSoleWorldY = tmpW.y;
        }
      }
      if (minSoleWorldY < refFloor) {
        const liftLocal = (refFloor - minSoleWorldY) / Math.max(0.1, baseSc * sqY);
        pelvis.position.y += liftLocal;
      }
    }

    // Dynamic grounded Contact AO pinned cleanly to each foot's floor height!
    const altitude = Math.max(0, (root.position.y || 0) - refFloor);
    const localFloorY = -(altitude / Math.max(0.1, baseSc * sqY)) + 0.015;
    const altScale = 1.0 + Math.min(0.65, altitude * 0.45);
    const floorL = s.footShadowFloorYL !== undefined ? (s.footShadowFloorYL - (root.position.y || 0)) / Math.max(0.1, baseSc * sqY) + 0.015 : localFloorY;
    const floorR = s.footShadowFloorYR !== undefined ? (s.footShadowFloorYR - (root.position.y || 0)) / Math.max(0.1, baseSc * sqY) + 0.015 : localFloorY;
    footShadowL.position.set(pelX + pAnkL.x, floorL, pelZ + pAnkL.z + 0.10);
    footShadowR.position.set(pelX + pAnkR.x, floorR, pelZ + pAnkR.z + 0.10);
    footShadowL.scale.set(altScale, altScale, 1);
    footShadowR.scale.set(altScale, altScale, 1);
    footAOMat.opacity = Math.max(0.32, 0.78 - altitude * 0.34);

    torsoPivot.rotation.set(s.torsoLeanX ?? 0, s.torsoYaw ?? 0, s.torsoLeanZ ?? 0);
    const bScale = s.breath ?? 0;
    torsoPivot.scale.set(1.0 + bScale * 0.35, 1.0 - bScale * 0.22, 1.0 + bScale * 0.35);

    // V6.2 Live Secondary Cloth Motion (scarf tails, scholar shoulder mantle, sash tail & turban drape react organically to motion!)
    const strideSwing = ((s.lHipX ?? 0) - (s.rHipX ?? 0)) * 0.5;
    const armEnergy = Math.abs((s.lShX ?? 0) + (s.rShX ?? 0)) * 0.10;
    const tLeanX = s.torsoLeanX ?? 0;
    const tLeanZ = s.torsoLeanZ ?? 0;
    const tYaw = s.torsoYaw ?? 0;
    if (frontScarfPivot) {
      frontScarfPivot.rotation.set(-tLeanX * 0.55 + Math.abs(strideSwing) * 0.32 + armEnergy * 0.15, -tYaw * 0.25, -tLeanZ * 0.75 + strideSwing * 0.22);
    }
    if (backScarfPivot) {
      backScarfPivot.rotation.set(0.10 + Math.abs(strideSwing) * 0.55 + tLeanX * 0.45, -tYaw * 0.30, -tLeanZ * 0.75 - strideSwing * 0.26);
    }
    if (cloakPivot) {
      cloakPivot.rotation.set(0.06 + Math.abs(strideSwing) * 0.35 + armEnergy * 0.22 + Math.max(0, tLeanX) * 0.40, -tYaw * 0.28, -tLeanZ * 0.65 - strideSwing * 0.18);
    }
    if (sashTailPivot) {
      sashTailPivot.rotation.set(strideSwing * 0.28, 0, -tLeanZ * 0.55 + Math.abs(strideSwing) * 0.18);
    }
    if (turbanDrapePivot) {
      turbanDrapePivot.rotation.set(Math.abs(strideSwing) * 0.25 + (s.headPitch ?? 0) * 0.35, -(s.headYaw ?? 0) * 0.22, -(s.headRoll ?? 0) * 0.45);
    }

    neckPivot.rotation.set(s.headPitch ?? 0, s.headYaw ?? 0, s.headRoll ?? 0);
    // Update neck/head local matrices BEFORE Arm IK so live Head Keep-Out Collision Guard uses exact live head pose!
    neckPivot.updateMatrix();
    headGroup.updateMatrix();

    // Left Arm: Collision-Safe IK target overrides FK angles smoothly when provided!
    if (s.ikTargetL) {
      armL.solveIKToLocalTarget(s.ikTargetL, s.ikOptsL || {});
      if (s.handPoseL) armL.setHandPose(s.handPoseL, 1.0);
    } else {
      armL.updateArmKinematics(
        s.lShX ?? -0.06, s.lShY ?? 0, s.lShZ ?? -0.28, s.lElbX ?? -0.28,
        s.lWristX ?? 0, s.lWristY ?? 0, s.lWristZ ?? 0, s.handPoseL || 'relaxed'
      );
    }
    // Right Arm: Collision-Safe IK target overrides FK angles smoothly when provided!
    if (s.ikTargetR) {
      armR.solveIKToLocalTarget(s.ikTargetR, s.ikOptsR || {});
      if (s.handPoseR) armR.setHandPose(s.handPoseR, 1.0);
    } else {
      armR.updateArmKinematics(
        s.rShX ?? -0.06, s.rShY ?? 0, s.rShZ ?? 0.28, s.rElbX ?? -0.28,
        s.rWristX ?? 0, s.rWristY ?? 0, s.rWristZ ?? 0, s.handPoseR || 'relaxed'
      );
    }
  }

  /**
   * World-space Hand IK helper: solves exact 2-bone arm IK to reach ANY world-space point
   * (another puppet's hand, shoulder, a prop, or a surface) — call AFTER applyRigState + updateMatrixWorld(true)!
   */
  function reachHandToWorld(side, worldPos, opts = {}) {
    root.updateMatrixWorld(true);
    const localTarget = torsoPivot.worldToLocal(worldPos.clone());
    const arm = side === 'L' ? armL : armR;
    return arm.solveIKToLocalTarget(localTarget, opts);
  }

  /**
   * High-level expressive acting poses (backward-compatible wrapper around applyRigState!)
   */
  function applyPose(poseName = 'Idle', t = 0, { walkSpeed = 0, headYaw = 0, headPitch = 0, torsoYaw = 0, torsoLeanX = 0, torsoLeanZ = 0 } = {}) {
    currentPose = poseName;

    let lHipX = 0, lKneeX = 0, lAnkX = 0;
    let rHipX = 0, rKneeX = 0, rAnkX = 0;
    let pelY = PELVIS_BASE_Y;
    let lShX = -0.06, lShY = 0, lShZ = -0.28, lElbX = -0.28, lWristX = 0;
    let rShX = -0.06, rShY = 0, rShZ =  0.28, rElbX = -0.28, rWristX = 0;
    const breath = Math.sin(t * 2.4) * 0.012;

    if (poseName === 'ScoopOffer') {
      torsoLeanX += 0.05;
      rShX = -0.78; rShY = -0.18; rShZ =  0.34; rElbX = -0.68; rWristX = 0.25;
      lShX = -0.72; lShY =  0.18; lShZ = -0.34; lElbX = -0.76; lWristX = 0.0;
    } else if (poseName === 'InspectProp') {
      torsoLeanX += 0.06;
      rShX = -0.88; rShY = -0.15; rShZ =  0.36; rElbX = -0.72; rWristX = 0.15;
      lShX = -0.18; lShY =  0.0;  lShZ = -0.32; lElbX = -0.45; lWristX = 0.0;
    } else if (poseName === 'PointExplain') {
      rShX = -1.12; rShY = -0.22; rShZ =  0.42; rElbX = -0.26;
      lShX = -0.68; lShY =  0.15; lShZ = -0.34; lElbX = -0.72;
    } else if (poseName === 'LaughJoy') {
      torsoLeanX -= 0.05;
      lShX = -0.70; lShY =  0.18; lShZ = -0.44; lElbX = -0.72;
      rShX = -0.75; rShY = -0.18; rShZ =  0.44; rElbX = -0.70;
    } else if (poseName === 'CarryLantern') {
      rShX = -1.05; rShY = -0.18; rShZ =  0.46; rElbX = -0.42; rWristX = 1.45;
      lShX =  0.12; lShY =  0.0;  lShZ = -0.28; lElbX = -0.35;
    } else if (poseName === 'MidStride') {
      const ph = t * (walkSpeed || 5.2) + 0.75;
      const sw = Math.sin(ph);
      lHipX = -sw * 0.44; lKneeX = Math.max(0, -sw) * 0.52; lAnkX = -(lHipX + lKneeX) * 0.35;
      rHipX =  sw * 0.44; rKneeX = Math.max(0,  sw) * 0.52; rAnkX = -(rHipX + rKneeX) * 0.35;
      pelY = PELVIS_BASE_Y - Math.abs(sw) * 0.055;
      lShX =  sw * 0.48; lShZ = -0.30; lElbX = -0.38;
      rShX = -1.02;      rShY = -0.18; rShZ =  0.46; rElbX = -0.42; rWristX = 1.44;
      torsoYaw += sw * 0.14;
      torsoLeanX += 0.06;
    }

    applyRigState({
      pelY: pelY + breath * 0.35,
      lHipX, lKneeX, lAnkX, rHipX, rKneeX, rAnkX,
      torsoLeanX, torsoYaw, torsoLeanZ, breath,
      headPitch: headPitch + Math.sin(t * 1.8) * 0.02,
      headYaw,
      headRoll: Math.sin(t * 1.3) * 0.025,
      lShX, lShY, lShZ, lElbX, lWristX,
      rShX, rShY, rShZ, rElbX, rWristX,
    });
  }

  /**
   * Physically attaches any miniature prop directly inside the puppet's stuffed mitt hand!
   * Preserves `propObj.scale` automatically when `opts.scale` is omitted!
   */
  function attachProp(side, propObj, { pos = [0, 0, 0], rot = [0, 0, 0], scale = undefined } = {}) {
    const socket = side === 'L' ? armL.propSocket : armR.propSocket;
    propObj.position.set(...pos);
    propObj.rotation.set(...rot);
    if (scale !== undefined && scale !== null) {
      if (Array.isArray(scale)) propObj.scale.set(...scale);
      else propObj.scale.setScalar(scale);
    }
    socket.add(propObj);
    return propObj;
  }

  /**
   * Dynamically couples skin & wool subsurface glow to the active lighting mood (or explicit scale)!
   */
  function setLightingMood(moodNameOrScale) {
    if (typeof moodNameOrScale === 'number' && Number.isFinite(moodNameOrScale)) {
      currentEmissiveScale = moodNameOrScale;
    } else if (typeof moodNameOrScale === 'string' && MOOD_EMISSIVE_SCALES[moodNameOrScale] !== undefined) {
      currentEmissiveScale = MOOD_EMISSIVE_SCALES[moodNameOrScale];
    } else if (moodNameOrScale && typeof moodNameOrScale === 'object' && moodNameOrScale.puppetEmissiveScale !== undefined) {
      currentEmissiveScale = moodNameOrScale.puppetEmissiveScale;
    }
    for (const m of feltMats) {
      if (m.userData?.v62Uniforms?.uV62EmissiveScale) {
        m.userData.v62Uniforms.uV62EmissiveScale.value = currentEmissiveScale;
      }
    }
    root.traverse((obj) => {
      const m = obj.material;
      if (m?.userData?.v62Uniforms?.uV62EmissiveScale) {
        m.userData.v62Uniforms.uV62EmissiveScale.value = currentEmissiveScale;
      }
    });
    return currentEmissiveScale;
  }

  /**
   * Subtle eye-look shift inside the soft recessed orbital sockets (never breaks socket contour!).
   */
  function setEyeLook(dx = 0, dy = 0) {
    eyeL.eyeRoot.position.x = -eyeX + dx * 0.022;
    eyeR.eyeRoot.position.x =  eyeX + dx * 0.022;
    eyeL.eyeRoot.position.y =  eyeY + dy * 0.016;
    eyeR.eyeRoot.position.y =  eyeY + dy * 0.016;
    // Gently shift catchlight too for sparkling directional gaze!
    eyeL.catchDot.position.x = -0.022 + dx * 0.012;
    eyeR.catchDot.position.x = -0.022 + dx * 0.012;
  }

  applyExpression('Neutral');
  applyPose('Idle', 0);
  setLightingMood(currentEmissiveScale);

  const api = {
    root,
    bodyRoot,
    pelvis,
    torsoPivot,
    neckPivot,
    headGroup,
    mouthRoot,
    armL,
    armR,
    legL,
    legR,
    composeExpression,
    applyExpression,
    applyRigState,
    applyPose,
    reachHandToWorld,
    getHeadSurfacePoint,
    attachProp,
    setEyeLook,
    setEyeShine,
    setBlush,
    setLightingMood,
    get emissiveScale() { return currentEmissiveScale; },
    getState: () => ({ expression: currentExpr, pose: currentPose, emissiveScale: currentEmissiveScale }),
  };

  // Auto-discovery contract for `auditSceneRuntime.js`!
  root.userData.isPlushPuppet = true;
  root.userData.puppetRig = api;
  return api;
}

/**
 * Miniature Solid Tactile Handheld Props engineered specifically to be gripped by Plush Felt Hands!
 * (100% DoubleSide/solid shells — ZERO hollow Pac-Man cutouts, ZERO ERR-45 clearcoat!)
 */
export function createMiniatureHandheldProp(type) {
  const group = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xdda232, metalness: 0.85, roughness: 0.24, side: THREE.DoubleSide });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x693d1f, roughness: 0.72, side: THREE.DoubleSide });

  if (type === 'brass_spice_scoop') {
    // Solid wooden handle nestled inside palm + solid brass boat-shaped scoop bowl brimming with saffron!
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.34, 14), woodMat);
    handle.position.set(0, -0.14, 0);
    const cup = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 12, 0, Math.PI * 2, Math.PI * 0.44, Math.PI * 0.56), brassMat);
    cup.scale.set(0.88, 0.78, 1.28);
    cup.rotation.x = Math.PI / 2;
    cup.position.set(0, -0.38, 0.02);
    const cupRim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.016, 8, 18), brassMat);
    cupRim.scale.set(0.88, 1.28, 1.0);
    cupRim.position.set(0, -0.38, 0.035);
    const saffron = new THREE.Mesh(
      new THREE.SphereGeometry(0.10, 14, 10),
      createPlushFeltMat(0xf2a614, { roughness: 0.96, sheen: 0.35 })
    );
    saffron.scale.set(0.86, 1.18, 0.65);
    saffron.position.set(0, -0.38, 0.065);
    group.add(handle, cup, cupRim, saffron);
  } else if (type === 'spice_bowl') {
    // Solid thick-rimmed wooden bowl cradled upright on top of upturned left palm!
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.24, 22, 14, 0, Math.PI * 2, Math.PI * 0.44, Math.PI * 0.56), woodMat);
    bowl.rotation.x = Math.PI / 2;
    bowl.position.set(0, -0.02, 0.16);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.022, 10, 24), woodMat);
    rim.position.set(0, -0.02, 0.19);
    const spice = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 16, 12),
      createPlushFeltMat(0xc4281c, { roughness: 0.96, sheen: 0.3 })
    );
    spice.scale.set(1.0, 1.0, 0.56);
    spice.position.set(0, -0.02, 0.18);
    group.add(bowl, rim, spice);
  } else if (type === 'fresh_orange') {
    // Nestled cleanly in front of cupped palm & curled thumb!
    const orange = new THREE.Mesh(
      new THREE.SphereGeometry(0.155, 18, 14),
      new THREE.MeshStandardMaterial({ color: 0xe66a12, roughness: 0.62 })
    );
    orange.scale.set(1.0, 0.92, 1.0);
    orange.position.set(0, -0.02, 0.10);
    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 10, 8),
      createPlushFeltMat(0x2e6022, { roughness: 0.65 })
    );
    leaf.scale.set(1.5, 0.25, 0.7);
    leaf.position.set(0.08, 0.11, 0.10);
    leaf.rotation.z = 0.35;
    group.add(orange, leaf);
  } else if (type === 'hand_lantern') {
    // Tall arched brass bail loop hooking cleanly UNDER the bottom of the plush palm (y = 0 = top of bail wire!),
    // keeping the brass cap & glowing lantern strictly clear below the mitt (0.00 cm palm-to-cap clipping!).
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.016, 10, 20), brassMat);
    handle.scale.set(0.88, 1.32, 1.0);
    handle.position.y = -0.115;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.05, 10), brassMat);
    stem.position.y = -0.24;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.13, 6), brassMat);
    cap.position.y = -0.31;
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.10, 0.24, 6),
      new THREE.MeshPhysicalMaterial({ color: 0xffe494, emissive: 0xffa82e, emissiveIntensity: 1.45, roughness: 0.22 })
    );
    glass.position.y = -0.49;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.06, 6), brassMat);
    base.position.y = -0.63;
    group.add(handle, stem, cap, glass, base);
  }

  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return group;
}

/**
 * ARTICULATED INTERACTIVE 3D STORYBOOK (`createArticulatedStorybook`)
 * Real hinged leather covers (`openAngle`: 0 closed -> 1 wide open) + illustrated parchment page blocks
 * + a real 3D curved flipping page (`turnProgress`: 0 right -> 1 left) with world-space grip sockets
 * so plush puppet hands physically open the book, hold both covers via 2-bone IK, and flip the actual 3D page!
 */
export function createArticulatedStorybook({ coverColor = 0x7c241c, goldColor = 0xdca434 } = {}) {
  const root = new THREE.Group();
  root.name = 'ArticulatedStorybook3D';

  const coverMat = createPlushFeltMat(coverColor, { normalStrength: 0.65, roughness: 0.78, sheen: 0.55 });
  const goldMat = new THREE.MeshPhysicalMaterial({ color: goldColor, metalness: 0.80, roughness: 0.28 });

  // Procedural crisp illustrated storybook parchment page texture!
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 256; pCanvas.height = 340;
  const ctx = pCanvas.getContext('2d');
  ctx.fillStyle = '#f8eed6';
  ctx.fillRect(0, 0, 256, 340);
  // Warm golden illuminated border
  ctx.strokeStyle = '#c88c34';
  ctx.lineWidth = 6;
  ctx.strokeRect(16, 16, 224, 308);
  ctx.strokeStyle = '#9c5a2c';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, 208, 292);
  // Miniature compass / star illustration at top + crisp calligraphy lines!
  ctx.fillStyle = '#2d5c84';
  ctx.beginPath();
  ctx.arc(128, 86, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.moveTo(128, 56); ctx.lineTo(136, 78); ctx.lineTo(158, 86); ctx.lineTo(136, 94);
  ctx.lineTo(128, 116); ctx.lineTo(120, 94); ctx.lineTo(98, 86); ctx.lineTo(120, 78);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4c321e';
  for (let row = 0; row < 8; row++) {
    const w = row === 7 ? 110 : 158 - (row % 3) * 14;
    ctx.fillRect(46, 142 + row * 21, w, 6);
  }
  const pageTex = new THREE.CanvasTexture(pCanvas);
  pageTex.colorSpace = THREE.SRGBColorSpace;
  const pageMat = new THREE.MeshStandardMaterial({ map: pageTex, roughness: 0.88, side: THREE.DoubleSide });
  const pageEdgeMat = new THREE.MeshStandardMaterial({ color: 0xead8b4, roughness: 0.90 });

  const pageW = 0.42;
  const pageH = 0.56;
  const coverThick = 0.032;
  const blockThick = 0.045;

  // Leather Spine
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, pageH + 0.04, 14), coverMat);
  spine.scale.set(0.85, 1.0, 0.65);
  spine.position.set(0, 0, -0.02);
  root.add(spine);

  // Left Wing (Hinged at Spine x = 0, extends toward -X when open!)
  const leftWing = new THREE.Group();
  root.add(leftWing);
  const lCover = new THREE.Mesh(new THREE.BoxGeometry(pageW + 0.04, pageH + 0.04, coverThick), coverMat);
  lCover.position.set(-(pageW + 0.04) * 0.5, 0, -coverThick * 0.5);
  const lGold = new THREE.Mesh(new THREE.BoxGeometry(pageW - 0.05, pageH - 0.06, 0.008), goldMat);
  lGold.position.set(-(pageW + 0.04) * 0.5, 0, -coverThick - 0.002);
  const lBlock = new THREE.Mesh(new THREE.BoxGeometry(pageW, pageH, blockThick), pageEdgeMat);
  lBlock.position.set(-pageW * 0.5, 0, blockThick * 0.5);
  const lTopPage = new THREE.Mesh(new THREE.PlaneGeometry(pageW - 0.01, pageH - 0.01), pageMat);
  lTopPage.position.set(-pageW * 0.5, 0, blockThick + 0.004);
  // Exterior grip sockets offset cleanly OUTSIDE the leather cover edges (palm radius 0.11u -> 0.00 cm hand-into-book clipping!)
  const leftGrip = new THREE.Object3D();
  leftGrip.position.set(-(pageW + 0.11), -0.06, -0.045);
  leftWing.add(lCover, lGold, lBlock, lTopPage, leftGrip);

  // Right Wing (Hinged at Spine x = 0, extends toward +X when open!)
  const rightWing = new THREE.Group();
  root.add(rightWing);
  const rCover = new THREE.Mesh(new THREE.BoxGeometry(pageW + 0.04, pageH + 0.04, coverThick), coverMat);
  rCover.position.set((pageW + 0.04) * 0.5, 0, -coverThick * 0.5);
  const rGold = new THREE.Mesh(new THREE.BoxGeometry(pageW - 0.05, pageH - 0.06, 0.008), goldMat);
  rGold.position.set((pageW + 0.04) * 0.5, 0, -coverThick - 0.002);
  const rBlock = new THREE.Mesh(new THREE.BoxGeometry(pageW, pageH, blockThick), pageEdgeMat);
  rBlock.position.set(pageW * 0.5, 0, blockThick * 0.5);
  const rTopPage = new THREE.Mesh(new THREE.PlaneGeometry(pageW - 0.01, pageH - 0.01), pageMat);
  rTopPage.position.set(pageW * 0.5, 0, blockThick + 0.004);
  const rightGrip = new THREE.Object3D();
  rightGrip.position.set(pageW + 0.11, -0.06, -0.045);
  rightWing.add(rCover, rGold, rBlock, rTopPage, rightGrip);

  // Real Bending 3D Turning Page Mesh (10 horizontal bend segments along X so the page curves organically mid-flip!)
  const turnGeo = new THREE.PlaneGeometry(pageW - 0.01, pageH - 0.01, 10, 2);
  const turnBaseX = new Float32Array(turnGeo.attributes.position.count);
  for (let i = 0; i < turnGeo.attributes.position.count; i++) {
    // Shift pivot strictly to left edge x = 0 (spine!)
    const bx = turnGeo.attributes.position.getX(i) + (pageW - 0.01) * 0.5;
    turnGeo.attributes.position.setX(i, bx);
    turnBaseX[i] = bx;
  }
  const turnPage = new THREE.Mesh(turnGeo, pageMat);
  turnPage.position.set(0, 0, blockThick + 0.009);
  turnPage.visible = false;
  root.add(turnPage);

  const turnCornerMarker = new THREE.Object3D();
  root.add(turnCornerMarker);

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  function update({ openAngle = 1.0, turnProgress = 0.0 } = {}) {
    // openAngle = 0 -> closed (wings folded together facing +Z at ±84°); openAngle = 1 -> comfortably open at ±18°!
    const wingTilt = (1.0 - Math.max(0, Math.min(1, openAngle))) * (Math.PI * 0.44) + 0.24;
    leftWing.rotation.y = wingTilt;
    rightWing.rotation.y = -wingTilt;

    const tp = Math.max(0, Math.min(1, turnProgress));
    turnPage.visible = tp > 0.01 && tp < 0.99 && openAngle > 0.45;
    if (turnPage.visible) {
      // Sweep cleanly from rightWing angle (-wingTilt) -> over spine (PI/2) -> onto leftWing (PI + wingTilt)!
      const startAng = wingTilt;
      const endAng = Math.PI - wingTilt;
      const sweep = startAng + (endAng - startAng) * tp;
      const archCurl = Math.sin(tp * Math.PI) * 0.14;
      const pos = turnGeo.attributes.position;
      let outerX = 0, outerZ = 0;
      for (let i = 0; i < pos.count; i++) {
        const r = turnBaseX[i];
        const frac = r / Math.max(0.01, pageW - 0.01);
        // Outer edge lags slightly behind spine for natural paper flex!
        const ang = sweep - Math.sin(tp * Math.PI) * frac * 0.36;
        const px = Math.cos(ang) * r;
        const pz = Math.sin(ang) * r + Math.sin(frac * Math.PI) * archCurl;
        pos.setX(i, px);
        pos.setZ(i, pz);
        if (frac > 0.95) { outerX = px; outerZ = pz; }
      }
      pos.needsUpdate = true;
      turnGeo.computeVertexNormals();
      // Place IK pinch handle strictly OUTSIDE the outer upper-mid corner of the flipping page (+0.09u clear of paper surface!)
      const nX = -Math.sin(sweep);
      const nZ =  Math.cos(sweep);
      turnCornerMarker.position.set(outerX + nX * 0.09, 0.04, blockThick + 0.065 + outerZ + Math.abs(nZ) * 0.08);
    } else {
      const ang = wingTilt;
      turnCornerMarker.position.set(Math.cos(ang) * (pageW + 0.06), 0.04, blockThick + 0.09 + Math.sin(ang) * (pageW - 0.02));
    }
  }

  update({ openAngle: 1.0, turnProgress: 0.0 });

  return {
    root,
    leftWing,
    rightWing,
    turnPage,
    update,
    getLeftGripWorld: () => { root.updateMatrixWorld(true); return leftGrip.getWorldPosition(new THREE.Vector3()); },
    getRightGripWorld: () => { root.updateMatrixWorld(true); return rightGrip.getWorldPosition(new THREE.Vector3()); },
    getTurningPageCornerWorld: () => { root.updateMatrixWorld(true); return turnCornerMarker.getWorldPosition(new THREE.Vector3()); },
  };
}
