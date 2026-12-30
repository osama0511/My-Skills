/**
 * sculptedTrees3D.js — True 3D Sculpted Miniature Botanical Trees, Cypresses & Flower Boxes (V7.0 Avenue Cinema Standard!)
 *
 * Strictly replaces sphere/ball trees AND giant flat unshaded leaf paddles:
 *  - ZERO `SphereGeometry` / `IcosahedronGeometry` green foliage blobs!
 *  - Real gnarled tapered `CatmullRomCurve3` trunks, flared roots, primary limbs & secondary twigs (`mats.makeTimberMat`).
 *  - Dense micro-scale 3D V-folded curved botanical leaf blades (`0.13–0.19u` — delicate miniature scale, NEVER giant 50cm paddles!)
 *    with procedural midrib/vein normal + roughness canvas maps (`InstancedMesh` -> single draw call per tree!).
 *  - Volumetric Inner-Crown Ambient Occlusion (darker emerald/pine inside the core, luminous moon/sun-kissed outer leaf tips)
 *    so canopies sculpt cleanly under `moonlit_sapphire_courtyard`, `golden_village`, and `morning_sunlit`!
 *
 * Exports:
 *  - `createPottedOliveTree3D(mats, opts)`     — Sidewalk terracotta/stone planter + gnarled 3D olive tree + 320 micro-leaves
 *  - `createPottedCypress3D(mats, opts)`       — Sidewalk planter + real timber core + feathery tiered 3D cypress frond sprays
 *  - `createStorybookStreetTree3D(mats, opts)` — Full courtyard/avenue 3D tree (`olive` | `citrus` | `oak` | `maple` | `pine`)
 *  - `createSculptedFlowerBox3D(mats, opts)`   — Balcony/window terracotta box with arched 3D foliage + 5-petal sculpted blooms
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createChamferedBlockGeo, seededRand } from './tactileDioramaKit.js';

/**
 * Safely normalizes an array of geometries (non-indexed, position + normal + uv, optional vertex color)
 * and merges them into ONE single BufferGeometry draw call!
 */
function normalizeGeoForMerge(geo, { includeColor = false, colorHex = null } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const count = g.attributes.position.count;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  if (includeColor) {
    if (colorHex !== null || !g.attributes.color) {
      const c = new THREE.Color(colorHex ?? 0xffffff);
      const arr = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        arr[i * 3] = c.r;
        arr[i * 3 + 1] = c.g;
        arr[i * 3 + 2] = c.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    }
  }
  const keep = includeColor ? new Set(['position', 'normal', 'uv', 'color']) : new Set(['position', 'normal', 'uv']);
  for (const attrName of Object.keys(g.attributes)) {
    if (!keep.has(attrName)) g.deleteAttribute(attrName);
  }
  return g;
}

function mergeNormalizedGeometries(geos, opts = {}) {
  if (!geos || geos.length === 0) return null;
  const normalized = geos.map((g) => normalizeGeoForMerge(g, opts));
  let merged = mergeGeometries(normalized, false);
  if (!merged) {
    // Ultra-safe manual fallback if mergeGeometries rejects anything unexpected
    let totalVerts = 0;
    for (const ng of normalized) totalVerts += ng.attributes.position.count;
    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    const uv = new Float32Array(totalVerts * 2);
    const col = opts.includeColor ? new Float32Array(totalVerts * 3) : null;
    let off = 0;
    for (const ng of normalized) {
      const n = ng.attributes.position.count;
      pos.set(ng.attributes.position.array, off * 3);
      norm.set(ng.attributes.normal.array, off * 3);
      uv.set(ng.attributes.uv.array, off * 2);
      if (col && ng.attributes.color) col.set(ng.attributes.color.array, off * 3);
      off += n;
    }
    merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (col) merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  for (const ng of normalized) ng.dispose();
  return merged;
}

// =========================================================================
// 1. PROCEDURAL BOTANICAL LEAF-VEIN MAPS & 3D MICRO-LEAF GEOMETRIES (CACHED)
// =========================================================================
let _leafMaps = null;
let _oliveBladeGeo = null;
let _broadLeafGeo = null;
let _cypressSprayGeo = null;
let _flowerBloomGeo = null;

function getBotanicalLeafMaps() {
  if (_leafMaps) return _leafMaps;
  const size = 256;

  // Color modulation map (subtle natural midrib highlight & edge depth; multiplied by instanceColor!)
  const colC = document.createElement('canvas');
  colC.width = size; colC.height = size;
  const cCtx = colC.getContext('2d');
  const grad = cCtx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0.0, '#c8d2c4');
  grad.addColorStop(0.55, '#efefef');
  grad.addColorStop(1.0, '#ffffff');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  // Subtle central midrib + feather veins
  cCtx.strokeStyle = 'rgba(255,255,255,0.42)';
  cCtx.lineWidth = 4;
  cCtx.beginPath();
  cCtx.moveTo(size * 0.5, size);
  cCtx.lineTo(size * 0.5, size * 0.08);
  cCtx.stroke();
  cCtx.lineWidth = 2;
  for (let i = 1; i <= 6; i++) {
    const y = size * (1.0 - i * 0.13);
    for (const s of [-1, 1]) {
      cCtx.beginPath();
      cCtx.moveTo(size * 0.5, y);
      cCtx.quadraticCurveTo(size * (0.5 + s * 0.18), y - 12, size * (0.5 + s * 0.36), y - 28);
      cCtx.stroke();
    }
  }

  // Tactile bump/roughness variation map so leaves catch moonlit/sunlit rim highlights!
  const bumpC = document.createElement('canvas');
  bumpC.width = size; bumpC.height = size;
  const bCtx = bumpC.getContext('2d');
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  bCtx.strokeStyle = '#d8d8d8';
  bCtx.lineWidth = 5;
  bCtx.beginPath();
  bCtx.moveTo(size * 0.5, size);
  bCtx.lineTo(size * 0.5, 16);
  bCtx.stroke();
  bCtx.lineWidth = 2.5;
  for (let i = 1; i <= 6; i++) {
    const y = size * (1.0 - i * 0.13);
    for (const s of [-1, 1]) {
      bCtx.beginPath();
      bCtx.moveTo(size * 0.5, y);
      bCtx.quadraticCurveTo(size * (0.5 + s * 0.18), y - 12, size * (0.5 + s * 0.36), y - 28);
      bCtx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(colC);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpC);

  _leafMaps = { map, bumpMap };
  return _leafMaps;
}

function makeBotanicalLeafMat({ roughness = 0.68, envMapIntensity = 0.72 } = {}) {
  const { map, bumpMap } = getBotanicalLeafMaps();
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    bumpMap,
    bumpScale: 0.018,
    roughness,
    metalness: 0.0,
    envMapIntensity,
    side: THREE.DoubleSide,
  });
}

function getOliveBladeGeo() {
  if (_oliveBladeGeo) return _oliveBladeGeo;
  // Delicate 3D V-cupped olive/laurel blade (`0.17u` long × `0.072u` wide) — crisp micro-foliage!
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.042, 0.048, 0.030, 0.115);
  shape.quadraticCurveTo(0.012, 0.155, 0.0, 0.178);
  shape.quadraticCurveTo(-0.012, 0.155, -0.030, 0.115);
  shape.quadraticCurveTo(-0.042, 0.048, 0, 0);
  const geo = new THREE.ShapeGeometry(shape, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const t = y / 0.178;
    // Graceful downward arch + central V-fold along midrib
    pos.setZ(i, -t * t * 0.036 + Math.abs(x) * 0.34);
  }
  geo.computeVertexNormals();
  _oliveBladeGeo = geo;
  return geo;
}

function getBroadLeafGeo() {
  if (_broadLeafGeo) return _broadLeafGeo;
  // Handcrafted lobed broad oak/citrus leaf (`0.19u` long × `0.11u` wide)
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.062, 0.038, 0.054, 0.098);
  shape.quadraticCurveTo(0.040, 0.152, 0.0, 0.192);
  shape.quadraticCurveTo(-0.040, 0.152, -0.054, 0.098);
  shape.quadraticCurveTo(-0.062, 0.038, 0, 0);
  const geo = new THREE.ShapeGeometry(shape, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const t = y / 0.192;
    pos.setZ(i, -t * t * 0.042 + Math.abs(x) * 0.30);
  }
  geo.computeVertexNormals();
  _broadLeafGeo = geo;
  return geo;
}

function getCypressSprayGeo() {
  if (_cypressSprayGeo) return _cypressSprayGeo;
  // Feathery upward-swept Mediterranean cypress / cedar needle bough spray (`0.26u` tall)
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.068, 0.045);
  shape.lineTo(0.028, 0.072);
  shape.lineTo(0.076, 0.122);
  shape.lineTo(0.026, 0.150);
  shape.lineTo(0.052, 0.205);
  shape.lineTo(0.0, 0.268);
  shape.lineTo(-0.052, 0.205);
  shape.lineTo(-0.026, 0.150);
  shape.lineTo(-0.076, 0.122);
  shape.lineTo(-0.028, 0.072);
  shape.lineTo(-0.068, 0.045);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const t = y / 0.268;
    // Slight inward flame curl at apex + ribbed frond fold
    pos.setZ(i, Math.sin(t * Math.PI) * 0.032 - Math.abs(x) * 0.24);
  }
  geo.computeVertexNormals();
  _cypressSprayGeo = geo;
  return geo;
}

function getSculptedPetalGeo() {
  if (_flowerBloomGeo) return _flowerBloomGeo;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.032, 0.026, 0.018, 0.062);
  shape.quadraticCurveTo(0, 0.076, -0.018, 0.062);
  shape.quadraticCurveTo(-0.032, 0.026, 0, 0);
  const geo = new THREE.ShapeGeometry(shape, 3);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setZ(i, Math.pow(y / 0.076, 1.6) * 0.022);
  }
  geo.computeVertexNormals();
  _flowerBloomGeo = geo;
  return geo;
}

function createTaperedBranchGeo(curve, rBottom, rTop, tubularSegs, radialSegs) {
  const geo = new THREE.TubeGeometry(curve, tubularSegs, 1.0, radialSegs, false);
  const pos = geo.attributes.position;
  const pt = new THREE.Vector3();
  const v = new THREE.Vector3();
  const ringVerts = radialSegs + 1;
  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    const rad = rBottom + (rTop - rBottom) * Math.pow(u, 0.85);
    curve.getPointAt(u, pt);
    for (let j = 0; j < ringVerts; j++) {
      const idx = i * ringVerts + j;
      v.fromBufferAttribute(pos, idx).sub(pt).multiplyScalar(rad).add(pt);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function createTaperedBranchMesh(curve, rBottom, rTop, tubularSegs, radialSegs, mat) {
  const geo = createTaperedBranchGeo(curve, rBottom, rTop, tubularSegs, radialSegs);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildPlanterPot(mats, { variant = 0, radiusTop = 0.36, height = 0.56 } = {}) {
  const potGroup = new THREE.Group();
  const potMat = variant % 2 === 0
    ? mats.makeTerracottaMat(0xb85e3e, { roughness: 0.78 })
    : mats.makeStoneMat(0xc9bca4, { roughness: 0.82 });
  const soilMat = mats.makeStoneMat(0x3f2e22, { roughness: 0.96 });

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusTop * 0.72, height, 14), potMat);
  pot.position.y = height * 0.5;
  pot.castShadow = true;
  pot.receiveShadow = true;

  const rim = new THREE.Mesh(new THREE.TorusGeometry(radiusTop, 0.048, 8, 18), potMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = height - 0.01;
  rim.castShadow = true;

  const band = new THREE.Mesh(new THREE.TorusGeometry(radiusTop * 0.86, 0.022, 6, 16), potMat);
  band.rotation.x = Math.PI / 2;
  band.position.y = height * 0.45;

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop * 0.88, radiusTop * 0.86, 0.05, 12), soilMat);
  soil.position.y = height - 0.03;

  potGroup.add(pot, rim, band, soil);
  return potGroup;
}

// =========================================================================
// 2. POTTED 3D SCULPTED OLIVE / CITRUS TREE (Replaces Sphere-Puff Planters!)
// =========================================================================
export function createPottedOliveTree3D(mats, {
  variant = 0,
  seed = 101,
  scale = 1.0,
  withCitrus = false,
} = {}) {
  const g = new THREE.Group();
  g.name = 'SculptedPottedOlive3D';
  const rng = seededRand(seed);

  g.add(buildPlanterPot(mats, { variant, radiusTop: 0.36, height: 0.56 }));

  const barkMat = mats.makeTimberMat(0x694a33, { roughness: 0.88 });
  const leafMat = makeBotanicalLeafMat({ roughness: 0.66 });
  const leafGeo = getOliveBladeGeo();

  // Gnarled tapered twisted trunk rising out of pot soil (`y = 0.52 -> 1.38`) — merged into 1 single wood draw call!
  const woodGeos = [];
  const leanX = (rng() - 0.5) * 0.14;
  const leanZ = (rng() - 0.5) * 0.14;
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.50, 0),
    new THREE.Vector3(leanX * 0.5, 0.94, leanZ * 0.5),
    new THREE.Vector3(leanX, 1.36, leanZ),
  ]);
  woodGeos.push(createTaperedBranchGeo(trunkCurve, 0.072, 0.044, 8, 7));

  // 5 Organic Forking Primary Limbs + 5 Secondary Twigs (all merged into 1 wood BufferGeometry!)
  const tips = [];
  const crownCenter = new THREE.Vector3(leanX, 1.66, leanZ);
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI * 2 + (rng() - 0.5) * 0.38;
    const startPt = trunkCurve.getPoint(0.74 + rng() * 0.24);
    const reach = 0.32 + rng() * 0.16;
    const lift = 0.28 + rng() * 0.18;
    const mid = startPt.clone().add(new THREE.Vector3(Math.cos(a) * reach * 0.55, lift * 0.60, Math.sin(a) * reach * 0.55));
    const end = startPt.clone().add(new THREE.Vector3(Math.cos(a) * reach, lift, Math.sin(a) * reach));
    woodGeos.push(createTaperedBranchGeo(new THREE.CatmullRomCurve3([startPt, mid, end]), 0.036, 0.016, 6, 6));
    tips.push({ pos: mid, rad: 0.24 });
    tips.push({ pos: end, rad: 0.30 });

    // Sub-twig branching upward
    const subA = a + (b % 2 === 0 ? 0.62 : -0.62);
    const twigEnd = mid.clone().add(new THREE.Vector3(Math.cos(subA) * 0.24, 0.20 + rng() * 0.12, Math.sin(subA) * 0.24));
    woodGeos.push(createTaperedBranchGeo(new THREE.CatmullRomCurve3([mid, twigEnd]), 0.020, 0.010, 4, 5));
    tips.push({ pos: twigEnd, rad: 0.26 });
  }
  const mergedPotWoodGeo = mergeNormalizedGeometries(woodGeos);
  for (const wg of woodGeos) wg.dispose();
  const potWoodMesh = new THREE.Mesh(mergedPotWoodGeo, barkMat);
  potWoodMesh.name = 'MergedTreeWood';
  potWoodMesh.castShadow = true;
  potWoodMesh.receiveShadow = true;
  g.add(potWoodMesh);
  tips.push({ pos: new THREE.Vector3(leanX, 1.92, leanZ), rad: 0.30 });

  // 320+ Micro-Scale Instanced 3D Olive Leaf Blades with Volumetric Inner-Crown AO!
  const palettes = [
    [0x2b5036, 0x3b6844, 0x4f7f54, 0x629264, 0x73a072], // Mediterranean silver-olive
    [0x244c34, 0x326440, 0x447c4c, 0x579058, 0x6aa264], // Rich garden emerald-olive
  ];
  const pal = palettes[variant % palettes.length];
  const leavesPerTip = 22;
  const totalLeaves = tips.length * leavesPerTip;
  const inst = new THREE.InstancedMesh(leafGeo, leafMat, totalLeaves);
  inst.castShadow = true;
  inst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const pTmp = new THREE.Vector3();
  let idx = 0;

  for (const tip of tips) {
    for (let k = 0; k < leavesPerTip; k++) {
      const ang = rng() * Math.PI * 2;
      const r = Math.pow(rng(), 0.58) * tip.rad;
      const elev = (rng() - 0.36) * tip.rad * 0.95;
      pTmp.set(tip.pos.x + Math.cos(ang) * r, tip.pos.y + elev, tip.pos.z + Math.sin(ang) * r);
      dummy.position.copy(pTmp);
      // Natural outward phyllotaxis fan -> jagged organic silhouette, ZERO smooth ball!
      dummy.rotation.set(
        0.28 + rng() * 1.15,
        ang + (rng() - 0.5) * 1.1,
        (rng() - 0.5) * 0.72
      );
      const ls = 0.72 + rng() * 0.55;
      dummy.scale.set(ls, ls, ls);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);

      // Volumetric Inner-Crown AO: deeper shadow inside core, moonlit/sunlit highlights on outer top leaves!
      const dCrown = pTmp.distanceTo(crownCenter);
      const aoFactor = Math.min(1.18, Math.max(0.56, 0.56 + (dCrown / 0.62) * 0.48 + ((pTmp.y - 1.35) / 0.85) * 0.16));
      col.setHex(pal[Math.floor(rng() * pal.length)]).multiplyScalar(aoFactor);
      inst.setColorAt(idx, col);
      idx++;
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  g.add(inst);

  if (withCitrus) {
    const citrusMat = new THREE.MeshStandardMaterial({ color: 0xf2be36, roughness: 0.48 });
    for (let f = 0; f < 5; f++) {
      const tSpec = tips[(f * 3) % tips.length];
      const fruit = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.028, 4, 7), citrusMat);
      fruit.position.set(tSpec.pos.x + (rng() - 0.5) * 0.22, tSpec.pos.y - 0.05, tSpec.pos.z + (rng() - 0.5) * 0.22);
      fruit.rotation.z = (rng() - 0.5) * 0.6;
      g.add(fruit);
    }
  }

  g.scale.setScalar(scale);
  return g;
}

// =========================================================================
// 3. POTTED 3D SCULPTED CYPRESS SPIRE (Replaces 5-Stacked-Spheres Cypress!)
// =========================================================================
export function createPottedCypress3D(mats, {
  variant = 1,
  seed = 202,
  scale = 1.0,
} = {}) {
  const g = new THREE.Group();
  g.name = 'SculptedPottedCypress3D';
  const rng = seededRand(seed);

  g.add(buildPlanterPot(mats, { variant, radiusTop: 0.34, height: 0.54 }));

  const barkMat = mats.makeTimberMat(0x5b3c28, { roughness: 0.88 });
  const frondMat = makeBotanicalLeafMat({ roughness: 0.72 });
  const frondGeo = getCypressSprayGeo();

  // Real central tapering timber spire trunk (`y = 0.50 -> 2.48`)
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.50, 0),
    new THREE.Vector3((rng() - 0.5) * 0.04, 1.48, (rng() - 0.5) * 0.04),
    new THREE.Vector3(0, 2.48, 0),
  ]);
  g.add(createTaperedBranchMesh(trunkCurve, 0.062, 0.014, 8, 6, barkMat));

  // 14 Upward-Sweeping Feathery 3D Cypress Bough Tiers (`~260` sculpted sprays — crisp flame spire, ZERO balls!)
  const pal = [0x1c4230, 0x25543b, 0x2f6544, 0x3b764e, 0x4b875a];
  const tiers = 14;
  const spraysPerTier = [];
  let totalSprays = 0;
  for (let i = 0; i < tiers; i++) {
    const u = i / (tiers - 1); // 0 = base, 1 = apex
    // Natural Mediterranean cypress flame profile (widest at u=0.22, tapers cleanly to slender tip!)
    const radius = 0.05 + 0.34 * Math.pow(Math.sin(Math.pow(u, 0.72) * Math.PI * 0.92 + 0.14), 1.15) * (1.0 - u * 0.55);
    const n = Math.max(6, Math.round(10 + radius * 42));
    spraysPerTier.push({ u, y: 0.68 + u * 1.88, radius, n });
    totalSprays += n;
  }

  const inst = new THREE.InstancedMesh(frondGeo, frondMat, totalSprays);
  inst.castShadow = true;
  inst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  let idx = 0;

  for (const tier of spraysPerTier) {
    for (let k = 0; k < tier.n; k++) {
      const ang = (k / tier.n) * Math.PI * 2 + tier.u * 2.1 + (rng() - 0.5) * 0.35;
      const layerFrac = 0.35 + rng() * 0.65; // inner + outer volume fill
      const r = tier.radius * layerFrac;
      const py = tier.y + (rng() - 0.5) * 0.10;

      dummy.position.set(Math.cos(ang) * r, py, Math.sin(ang) * r);
      // Point sprays upward and slightly outward like true Mediterranean cypress needles!
      const tiltOut = 0.18 + (1.0 - tier.u) * 0.36 + (rng() - 0.5) * 0.16;
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set(tiltOut, ang + Math.PI * 0.5, (rng() - 0.5) * 0.25);

      const s = (0.75 + (1.0 - tier.u * 0.42) * 0.55) * (0.82 + rng() * 0.34);
      dummy.scale.set(s, s * 1.15, s);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);

      // Deep shaded interior core -> glowing rim-lit outer needles!
      const ao = 0.54 + layerFrac * 0.46 + tier.u * 0.16;
      col.setHex(pal[Math.floor(rng() * pal.length)]).multiplyScalar(ao);
      inst.setColorAt(idx, col);
      idx++;
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  g.add(inst);

  g.scale.setScalar(scale);
  return g;
}

// =========================================================================
// 4. FULL-SIZE 3D STORYBOOK STREET / COURTYARD TREE (Olive, Citrus, Oak, Maple, Pine)
// =========================================================================
export function createStorybookStreetTree3D(mats, {
  species = 'olive', // 'olive' | 'citrus' | 'oak' | 'maple' | 'pine'
  seed = 303,
  scale = 1.0,
  withStoneWell = false,
} = {}) {
  const g = new THREE.Group();
  g.name = `StorybookTree3D_${species}`;
  const rng = seededRand(seed);

  if (withStoneWell) {
    const stoneMat = mats.makeStoneMat(0xc4b8a4, { roughness: 0.84 });
    const soilMat = mats.makeStoneMat(0x423123, { roughness: 0.96 });
    const well = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.96, 0.32, 8), stoneMat);
    well.position.y = 0.16; well.castShadow = true; well.receiveShadow = true;
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.80, 0.80, 0.28, 8), soilMat);
    soil.position.y = 0.15;
    g.add(well, soil);
  }

  const barkHex = species === 'pine' ? 0x563924 : (species === 'maple' ? 0x624838 : 0x6a503a);
  const barkMat = mats.makeTimberMat(barkHex, { roughness: 0.88 });
  const leafMat = makeBotanicalLeafMat({ roughness: 0.68 });
  const leafGeo = species === 'pine' ? getCypressSprayGeo() : (species === 'olive' ? getOliveBladeGeo() : getBroadLeafGeo());

  const trunkH = species === 'pine' ? 3.4 : 2.45;
  const leanX = (rng() - 0.5) * 0.32;
  const leanZ = (rng() - 0.5) * 0.32;
  const woodGeos = [];
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanX * 0.45, trunkH * 0.48, leanZ * 0.45),
    new THREE.Vector3(leanX, trunkH, leanZ),
  ]);
  woodGeos.push(createTaperedBranchGeo(trunkCurve, 0.24, 0.12, 10, 8));

  // Root buttresses anchoring trunk organically into earth
  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + rng() * 0.45;
    const rCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.10, 0.52, Math.sin(a) * 0.10),
      new THREE.Vector3(Math.cos(a) * 0.28, 0.20, Math.sin(a) * 0.28),
      new THREE.Vector3(Math.cos(a) * 0.44, 0.0, Math.sin(a) * 0.44),
    ]);
    woodGeos.push(createTaperedBranchGeo(rCurve, 0.095, 0.045, 5, 6));
  }

  // Primary & Secondary Forked Boughs (all 23 wood tubes merged into ONE single BufferGeometry draw call!)
  const numBoughs = species === 'pine' ? 8 : 6;
  const tips = [];
  const crownCenter = new THREE.Vector3(leanX, trunkH + 1.05, leanZ);

  for (let b = 0; b < numBoughs; b++) {
    const a = (b / numBoughs) * Math.PI * 2 + (rng() - 0.5) * 0.40;
    const frac = species === 'pine' ? (0.45 + (b / numBoughs) * 0.52) : (0.76 + rng() * 0.22);
    const p0 = trunkCurve.getPoint(frac);
    const reach = species === 'pine' ? (1.45 - (b / numBoughs) * 0.65) : (1.15 + rng() * 0.42);
    const lift = species === 'pine' ? (0.28 + rng() * 0.28) : (0.74 + rng() * 0.44);
    const p1 = p0.clone().add(new THREE.Vector3(Math.cos(a) * reach * 0.52, lift * 0.58, Math.sin(a) * reach * 0.52));
    const p2 = p0.clone().add(new THREE.Vector3(Math.cos(a) * reach, lift, Math.sin(a) * reach));
    woodGeos.push(createTaperedBranchGeo(new THREE.CatmullRomCurve3([p0, p1, p2]), 0.095, 0.036, 7, 6));
    tips.push({ pos: p1, rad: 0.62 });
    tips.push({ pos: p2, rad: 0.74 });

    for (const sideSign of [-1, 1]) {
      const sa = a + sideSign * (0.48 + rng() * 0.25);
      const tEnd = p1.clone().add(new THREE.Vector3(Math.cos(sa) * 0.66, 0.36 + rng() * 0.26, Math.sin(sa) * 0.66));
      woodGeos.push(createTaperedBranchGeo(new THREE.CatmullRomCurve3([p1, tEnd]), 0.044, 0.018, 5, 5));
      tips.push({ pos: tEnd, rad: 0.58 });
    }
  }
  const mergedWoodGeo = mergeNormalizedGeometries(woodGeos);
  for (const wg of woodGeos) wg.dispose();
  const woodMesh = new THREE.Mesh(mergedWoodGeo, barkMat);
  woodMesh.name = 'MergedTreeWood';
  woodMesh.castShadow = true;
  woodMesh.receiveShadow = true;
  g.add(woodMesh);
  tips.push({ pos: new THREE.Vector3(leanX, trunkH + 1.35, leanZ), rad: 0.76 });

  const palettes = {
    olive:  [0x315238, 0x426646, 0x567b58, 0x6b8f6a, 0x7fa27d],
    citrus: [0x24562a, 0x336f34, 0x448640, 0x55984b, 0x68ab58],
    oak:    [0x264f2c, 0x346736, 0x457c42, 0x598e4e, 0x6ea25c],
    maple:  [0x8e3322, 0xb24426, 0xcc5e28, 0xdf7b2e, 0xe89a38],
    pine:   [0x1a3e2e, 0x24523a, 0x2f6444, 0x3c764e, 0x4a8858],
  };
  const pal = palettes[species] || palettes.olive;

  const leavesPerTip = species === 'pine' ? 20 : 26;
  const totalLeaves = tips.length * leavesPerTip;
  const inst = new THREE.InstancedMesh(leafGeo, leafMat, totalLeaves);
  inst.castShadow = true;
  inst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const pTmp = new THREE.Vector3();
  let idx = 0;

  for (const tip of tips) {
    for (let k = 0; k < leavesPerTip; k++) {
      const ang = rng() * Math.PI * 2;
      const dist = Math.pow(rng(), 0.62) * tip.rad;
      const elev = (rng() - 0.35) * tip.rad * 0.82;
      pTmp.set(tip.pos.x + Math.cos(ang) * dist, tip.pos.y + elev, tip.pos.z + Math.sin(ang) * dist);
      dummy.position.copy(pTmp);
      dummy.rotation.set(0.30 + rng() * 1.15, ang + (rng() - 0.5) * 1.0, (rng() - 0.5) * 0.7);
      const ls = (species === 'pine' ? 1.05 : 1.15) + rng() * 0.65; // Still crisp small leaves ~0.22-0.30u on large 4m tree!
      dummy.scale.set(ls, ls, ls);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);

      const dCrown = pTmp.distanceTo(crownCenter);
      const ao = Math.min(1.20, Math.max(0.52, 0.52 + (dCrown / 1.75) * 0.50 + ((pTmp.y - trunkH) / 2.2) * 0.16));
      col.setHex(pal[Math.floor(rng() * pal.length)]).multiplyScalar(ao);
      inst.setColorAt(idx, col);
      idx++;
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  g.add(inst);

  if (species === 'citrus') {
    const lemMat = new THREE.MeshStandardMaterial({ color: 0xf4c838, roughness: 0.46 });
    for (let f = 0; f < 9; f++) {
      const tip = tips[(f * 3) % tips.length];
      const lem = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.052, 4, 8), lemMat);
      lem.position.set(tip.pos.x + (rng() - 0.5) * 0.55, tip.pos.y - 0.10, tip.pos.z + (rng() - 0.5) * 0.55);
      lem.rotation.z = (rng() - 0.5) * 0.6;
      g.add(lem);
    }
  }

  g.scale.setScalar(scale);
  return g;
}

/** Alias for `createStorybookStreetTree3D` (single merged wood draw call + instanced 3D micro-foliage). */
export const createSculptedTree3D = createStorybookStreetTree3D;

// =========================================================================
// 5. SCULPTED 3D BALCONY FLOWER BOX (Bottom-Origin Fix + 70 -> 4 Total Draw Calls!)
// =========================================================================
export function createSculptedFlowerBox3D(mats, {
  width = 1.18,
  height = 0.28,
  depth = 0.30,
  flowerHex = 0xd84654,
  seed = 404,
} = {}) {
  const g = new THREE.Group();
  g.name = 'SculptedFlowerBox3D';
  const rng = seededRand(seed);

  const boxMat = mats.makeTerracottaMat(0xb65e40, { roughness: 0.80 });
  const soilMat = mats.makeStoneMat(0x3e2d21, { roughness: 0.96 });
  const leafMat = makeBotanicalLeafMat({ roughness: 0.66 });
  const mergedFlowerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.56,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  // createChamferedBlockGeo is bottom-origin (y in [0, height]), so soil & foliage sit cleanly at top (`y ~ height`)!
  const box = new THREE.Mesh(createChamferedBlockGeo(width, height, depth, 0.035), boxMat);
  box.name = 'FlowerBoxPot';
  box.castShadow = true; box.receiveShadow = true;

  const soilTopY = height - 0.02;
  const soil = new THREE.Mesh(new THREE.BoxGeometry(width - 0.08, 0.04, depth - 0.08), soilMat);
  soil.name = 'FlowerBoxSoil';
  soil.position.y = height - 0.025; // Top face flush at height - 0.005 (never buried at height * 0.5!)
  soil.receiveShadow = true;
  g.add(box, soil);

  // 58 Arched 3D Leaf Blades sprouting lushly across the top soil bed (1 InstancedMesh draw call!)
  const leafCount = 58;
  const leafInst = new THREE.InstancedMesh(getOliveBladeGeo(), leafMat, leafCount);
  leafInst.name = 'FlowerBoxLeaves';
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const leafPal = [0x295636, 0x356c42, 0x45804e, 0x54905a];
  for (let i = 0; i < leafCount; i++) {
    const px = (rng() - 0.5) * (width - 0.14);
    const pz = (rng() - 0.5) * (depth - 0.10);
    dummy.position.set(px, soilTopY, pz);
    const yaw = rng() * Math.PI * 2;
    dummy.rotation.set(0.32 + rng() * 0.88, yaw, (rng() - 0.5) * 0.5);
    const s = 1.15 + rng() * 0.55;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    leafInst.setMatrixAt(i, dummy.matrix);
    col.setHex(leafPal[Math.floor(rng() * leafPal.length)]);
    leafInst.setColorAt(i, col);
  }
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  g.add(leafInst);

  // 10 Multi-Petal 3D Sculpted Flowers (stems + 50 petals + 10 golden pollen cores merged into 1 single draw call!)
  const petalGeoBase = getSculptedPetalGeo();
  const coreGeoBase = new THREE.CylinderGeometry(0.016, 0.012, 0.012, 6);
  const flowerParts = [];
  const bloomMatrix = new THREE.Matrix4();
  const petalMatrix = new THREE.Matrix4();
  const tmpEuler = new THREE.Euler();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3(1, 1, 1);
  const tmpPos = new THREE.Vector3();

  for (let f = 0; f < 10; f++) {
    const fx = -width * 0.40 + (f / 9) * width * 0.80 + (rng() - 0.5) * 0.05;
    const fz = (rng() - 0.5) * 0.10;
    const stemH = 0.14 + rng() * 0.10;
    const fy = soilTopY + stemH;

    // Vertical green stem rooted cleanly in soil
    const stemGeo = new THREE.CylinderGeometry(0.008, 0.011, stemH + 0.02, 5);
    stemGeo.translate(fx, soilTopY + stemH * 0.5 - 0.005, fz);
    flowerParts.push(normalizeGeoForMerge(stemGeo, { includeColor: true, colorHex: 0x2e5c34 }));
    stemGeo.dispose();

    tmpPos.set(fx, fy, fz);
    tmpEuler.set((rng() - 0.5) * 0.55, rng() * Math.PI * 2, (rng() - 0.5) * 0.55);
    tmpQuat.setFromEuler(tmpEuler);
    bloomMatrix.compose(tmpPos, tmpQuat, tmpScale);

    // 5 curved sculpted petals around bloom head
    for (let p = 0; p < 5; p++) {
      const pet = petalGeoBase.clone();
      tmpEuler.set(0.95, (p / 5) * Math.PI * 2, 0, 'YXZ');
      petalMatrix.makeRotationFromEuler(tmpEuler);
      pet.applyMatrix4(petalMatrix);
      pet.applyMatrix4(bloomMatrix);
      flowerParts.push(normalizeGeoForMerge(pet, { includeColor: true, colorHex: flowerHex }));
      pet.dispose();
    }

    // Golden pollen center
    const core = coreGeoBase.clone();
    core.applyMatrix4(bloomMatrix);
    flowerParts.push(normalizeGeoForMerge(core, { includeColor: true, colorHex: 0xf4cc4c }));
    core.dispose();
  }
  coreGeoBase.dispose();

  const mergedFlowersGeo = mergeNormalizedGeometries(flowerParts, { includeColor: true });
  for (const fp of flowerParts) fp.dispose();
  const flowersMesh = new THREE.Mesh(mergedFlowersGeo, mergedFlowerMat);
  flowersMesh.name = 'FlowerBoxBloomsMerged';
  flowersMesh.castShadow = true;
  flowersMesh.receiveShadow = true;
  g.add(flowersMesh);

  return g;
}
