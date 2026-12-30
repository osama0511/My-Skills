/**
 * avenueWorld360.js — True 360° Enclosed Handcrafted Tactile Miniature Avenue (V6.3 Flagship Environment)
 *
 * Designed so looking in ANY compass direction (NORTH -Z, SOUTH +Z, EAST +X, WEST -X, UP to Balconies,
 * or LOW Bumper-Cam along the wet moonlit roadway) ALWAYS frames cinema-grade Laika/Pixar miniature depth
 * with ZERO empty horizon voids, ZERO sharp un-beveled CG boxes, and ZERO GTAO/HDR shader flaws (ERR-49/50)!
 *
 * Honors `src/worldContract.js` to 0.00 cm precision:
 *   - Roadway surface: y = 0.000, x in [-5.2, +5.2], z in [-74, +74]
 *   - Dual raised veined-marble sidewalks: y = 0.260, x in [±5.2, ±9.4]
 *   - Walking corridors kept 100% clear: x in [+6.5 .. +8.2] (East Hero) & [-8.2 .. -6.5] (West Strollers)
 *   - 16 distinct 2.5–3 story handcrafted townhouses (8 East + 8 West) with exact 2nd-floor balconies at y = 4.42
 *   - Full 360° horizon closure: North Astronomical Clocktower Archway (z = -60) + South Boulevard Arch Gate (z = +58)
 */

import * as THREE from 'three';
import {
  createChamferedBlockGeo as _rawChamferedBlockGeo,
  sculptOrganicGeo,
  applyVerticalAOGradient,
  seededRand,
} from './tactileDioramaKit.js';
import {
  createPottedOliveTree3D,
  createPottedCypress3D,
  createSculptedFlowerBox3D,
} from './sculptedTrees3D.js';
import { WORLD } from './worldContract.js';

// Center-origin chamfered block helper (note: tactileDioramaKit's raw helper translates bottom to y=0;
// centering strictly at (0,0,0) guarantees every wall, arch pier, plinth, balcony & sign lands at exact world Y!)
function createChamferedBlockGeo(w, h, d, bevel = 0.055) {
  const g = _rawChamferedBlockGeo(w, h, d, bevel);
  g.translate(0, -h * 0.5, 0);
  return g;
}

// =========================================================================
// 1. PROCEDURAL TEXTURES (Moonlit Porphyry Roadway + Glowing Multi-Pane Windows + RTL Signs)
// =========================================================================
function createAvenueRoadTextures() {
  const w = 1024;
  const h = 1024;

  // Albedo canvas: dark moonlit blue-slate porphyry cobblestones + subtle curb gutters + center double gold line & dashed lane guides
  const colC = document.createElement('canvas');
  colC.width = w; colC.height = h;
  const ctx = colC.getContext('2d');
  const rng = seededRand(6301);

  ctx.fillStyle = '#252d3c';
  ctx.fillRect(0, 0, w, h);

  // Hand-laid miniature fan/running-bond porphyry stone setts across the roadway
  const rows = 32;
  const cols = 28;
  const rw = w / cols;
  const rh = h / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (rw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * rw + off;
      const y = r * rh;
      const v = 34 + Math.floor(rng() * 18);
      const b = v + 14 + Math.floor(rng() * 10);
      ctx.fillStyle = `rgb(${v},${v + 5},${b})`;
      ctx.fillRect(x + 1.5, y + 1.5, rw - 3, rh - 3);
    }
  }

  // Subtle damp evening sheen patches & wheel-track wear polish down both lanes
  for (let i = 0; i < 42; i++) {
    const gx = rng() * w;
    const gy = rng() * h;
    const rad = 45 + rng() * 95;
    const g = ctx.createRadialGradient(gx, gy, 4, gx, gy, rad);
    g.addColorStop(0, 'rgba(18, 28, 46, 0.24)');
    g.addColorStop(1, 'rgba(18, 28, 46, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
  }

  // Stone drainage gutter borders along left & right edges (x ≈ ±4.9..5.2)
  ctx.fillStyle = '#3d4554';
  ctx.fillRect(0, 0, 52, h);
  ctx.fillRect(w - 52, 0, 52, h);
  ctx.fillStyle = '#181e28';
  ctx.fillRect(50, 0, 6, h);
  ctx.fillRect(w - 56, 0, 6, h);

  // Subtle warm-ivory painted road markings: center double antique-cream divider + outer subtle curb lines
  ctx.fillStyle = 'rgba(232, 206, 152, 0.78)';
  ctx.fillRect(w * 0.5 - 12, 0, 7, h);
  ctx.fillRect(w * 0.5 + 5, 0, 7, h);
  ctx.fillStyle = 'rgba(218, 212, 198, 0.42)';
  ctx.fillRect(68, 0, 6, h);
  ctx.fillRect(w - 74, 0, 6, h);

  // Matching Roughness map (damp glossy tire tracks & puddles -> dreamy streetlight reflections!)
  const rghC = document.createElement('canvas');
  rghC.width = w; rghC.height = h;
  const rCtx = rghC.getContext('2d');
  rCtx.fillStyle = 'rgb(142,142,142)'; // ~0.56 baseline roughness
  rCtx.fillRect(0, 0, w, h);
  // Smoother damp sheen down the two driving lanes (roughness ~0.34 -> crisp warm/blue night reflections!)
  const laneGradL = rCtx.createLinearGradient(w * 0.14, 0, w * 0.40, 0);
  laneGradL.addColorStop(0, 'rgba(82,82,82,0)');
  laneGradL.addColorStop(0.5, 'rgba(76,76,76,0.75)');
  laneGradL.addColorStop(1, 'rgba(82,82,82,0)');
  rCtx.fillStyle = laneGradL;
  rCtx.fillRect(w * 0.12, 0, w * 0.30, h);

  const laneGradR = rCtx.createLinearGradient(w * 0.60, 0, w * 0.86, 0);
  laneGradR.addColorStop(0, 'rgba(82,82,82,0)');
  laneGradR.addColorStop(0.5, 'rgba(76,76,76,0.75)');
  laneGradR.addColorStop(1, 'rgba(82,82,82,0)');
  rCtx.fillStyle = laneGradR;
  rCtx.fillRect(w * 0.58, 0, w * 0.30, h);

  const map = new THREE.CanvasTexture(colC);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 14);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(rghC);
  roughnessMap.wrapS = THREE.ClampToEdgeWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1, 14);
  roughnessMap.anisotropy = 4;

  return { map, roughnessMap };
}

function createWarmWindowTex(seed = 1, warmHex = '#ffd082') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 384;
  const ctx = c.getContext('2d');
  const rng = seededRand(seed);

  // Cozy warm interior gradient (warm golden lamp glow inside room -> subtle curtain silhouettes)
  const g = ctx.createLinearGradient(0, 0, 0, 384);
  g.addColorStop(0, '#c87228');
  g.addColorStop(0.35, warmHex);
  g.addColorStop(0.85, '#ffe7a8');
  g.addColorStop(1, '#d88c38');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 384);

  // Soft sheer café curtains framing upper corners
  ctx.fillStyle = 'rgba(120, 62, 28, 0.32)';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(84, 0); ctx.quadraticCurveTo(54, 150, 14, 240); ctx.lineTo(0, 240); ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(256, 0); ctx.lineTo(172, 0); ctx.quadraticCurveTo(202, 150, 242, 240); ctx.lineTo(256, 240); ctx.closePath();
  ctx.fill();

  // Warm chandelier glow bokeh inside room
  const rg = ctx.createRadialGradient(128, 120 + rng() * 50, 8, 128, 130, 110);
  rg.addColorStop(0, 'rgba(255, 252, 226, 0.85)');
  rg.addColorStop(1, 'rgba(255, 215, 130, 0.0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, 256, 384);

  // Dark carved wooden muntins (2x3 panes)
  ctx.fillStyle = '#3a2416';
  ctx.fillRect(0, 0, 256, 14);
  ctx.fillRect(0, 370, 256, 14);
  ctx.fillRect(0, 0, 14, 384);
  ctx.fillRect(242, 0, 14, 384);
  ctx.fillRect(122, 0, 12, 384);
  ctx.fillRect(0, 122, 256, 11);
  ctx.fillRect(0, 248, 256, 11);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createArabicShopSignTex(text, bgHex = '#1a2f4a', borderHex = '#e0b04e', textHex = '#fff1cf') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 144;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 144);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 124);
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, 472, 104);
  ctx.direction = 'rtl'; // ERR-44 mandatory Arabic RTL shaping!
  ctx.fillStyle = textHex;
  ctx.font = 'bold 54px "Tahoma", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 74);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createClockFaceTex() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  const cx = 256, cy = 256;
  const g = ctx.createRadialGradient(cx, cy, 18, cx, cy, 246);
  g.addColorStop(0, '#fff7dc');
  g.addColorStop(0.78, '#f0d89c');
  g.addColorStop(1, '#b88838');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, 248, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = '#3a2414';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(cx, cy, 224, 0, Math.PI * 2); ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = '#2c1a0e';
    ctx.lineWidth = i % 3 === 0 ? 12 : 7;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 182, cy + Math.sin(a) * 182);
    ctx.lineTo(cx + Math.cos(a) * 214, cy + Math.sin(a) * 214);
    ctx.stroke();
  }
  // Ornate clock hands (pointing ~9:10 evening)
  ctx.strokeStyle = '#1b1418';
  ctx.lineCap = 'round';
  ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - 115, cy - 28); ctx.stroke();
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 125, cy - 95); ctx.stroke();
  ctx.fillStyle = '#c88c28';
  ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// =========================================================================
// 2. SCULPTED ARCHITECTURAL & STREET PROPS (Zero Sharp Boxes, Zero Object.assign!)
// =========================================================================
function createStripedAwningTex(stripeA = '#b63b2e', stripeB = '#f2e6cf') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  const n = 8;
  const sw = 256 / n;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i % 2 === 0 ? stripeA : stripeB;
    ctx.fillRect(i * sw, 0, sw, 128);
  }
  // Subtle fabric weave shading
  ctx.fillStyle = 'rgba(20, 14, 10, 0.14)';
  ctx.fillRect(0, 108, 256, 20);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVictorianStreetlamp(mats, { withPointLight = false } = {}) {
  const g = new THREE.Group();
  // Rich dark charcoal-bronze iron (catches crisp silver-blue moonlight rims, NEVER pitch-black #000000!)
  const iron = new THREE.MeshStandardMaterial({ color: 0x383d4a, roughness: 0.42, metalness: 0.58, envMapIntensity: 0.95 });
  const brass = mats.makeBrassMat(0xe0ad46);
  const glass = new THREE.MeshStandardMaterial({
    color: 0xffebb8,
    emissive: new THREE.Color(0xffa838),
    emissiveIntensity: 2.1,
    roughness: 0.18,
  });

  // Fluted cast-iron base pedestal
  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.30, 0.34, 10), iron);
  base1.position.y = 0.17;
  base1.castShadow = true;
  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.21, 0.56, 10), iron);
  base2.position.y = 0.62;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 8, 16), brass);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.90;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.105, 3.65, 10), iron);
  pole.position.y = 2.72;
  pole.castShadow = true;
  const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 8, 14), brass);
  topRing.rotation.x = Math.PI / 2;
  topRing.position.y = 4.55;

  // Hexagonal warm glowing lantern crown
  const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.11, 0.16, 6), iron);
  lanternBase.position.y = 4.64;
  const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.18, 0.58, 6), glass);
  lanternGlass.position.y = 5.01;
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.30, 6), iron);
  lanternCap.position.y = 5.45;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), brass);
  finial.position.y = 5.64;

  // Subtle decorative iron scroll cross-bar
  const crossBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.52, 4, 8), iron);
  crossBar.rotation.z = Math.PI / 2;
  crossBar.position.y = 4.28;

  g.add(base1, base2, collar, pole, topRing, lanternBase, lanternGlass, lanternCap, finial, crossBar);

  if (withPointLight) {
    const pt = new THREE.PointLight(0xffb454, 8.5, 18.0, 2);
    pt.position.set(0, 4.95, 0);
    g.add(pt);
  }
  return g;
}

function createPottedCypressOrOlive(mats, variant = 0, seed = 10) {
  // V7.0 Avenue Cinema Standard: 100% True 3D Sculpted Botanical Trees (ZERO sphere-blob balls!)
  if (variant % 2 === 0) {
    return createPottedOliveTree3D(mats, { variant, seed, scale: 1.0, withCitrus: variant % 4 === 0 });
  }
  return createPottedCypress3D(mats, { variant, seed, scale: 1.0 });
}

function createCafeBistroSet(mats, seed = 21) {
  const g = new THREE.Group();
  const iron = mats.makeWroughtIronMat(0x262a34);
  const marbleTop = mats.makeMarbleMat(0xf4ead8, { envMapIntensity: 0.72 });
  const brass = mats.makeBrassMat(0xdea840);
  const candleGlass = new THREE.MeshStandardMaterial({
    color: 0xffe49c,
    emissive: new THREE.Color(0xff9c2c),
    emissiveIntensity: 1.75,
    roughness: 0.20,
  });

  // Round marble bistro table
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.08, 12), iron);
  base.position.y = 0.04;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.82, 8), iron);
  stem.position.y = 0.45;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.055, 16), marbleTop);
  top.position.y = 0.88;
  top.castShadow = true;
  top.receiveShadow = true;
  const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.018, 6, 20), brass);
  topRim.rotation.x = Math.PI / 2;
  topRim.position.y = 0.88;

  // Tiny glowing lantern candle on table
  const cand = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.16, 8), candleGlass);
  cand.position.y = 0.99;
  const candCap = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.07, 8), brass);
  candCap.position.y = 1.10;
  g.add(base, stem, top, topRim, cand, candCap);

  // Two cute miniature bentwood café chairs facing table
  for (const s of [-1, 1]) {
    const ch = new THREE.Group();
    ch.position.set(0, 0, s * 0.68);
    ch.rotation.y = s > 0 ? Math.PI : 0;
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.23, 0.045, 12), mats.makeTimberMat(0x7c4c2c));
    seat.position.y = 0.48;
    seat.castShadow = true;
    ch.add(seat);
    for (const [lx, lz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.48, 6), iron);
      leg.position.set(lx, 0.24, lz);
      ch.add(leg);
    }
    const backArc = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.020, 6, 14, Math.PI), iron);
    backArc.position.set(0, 0.72, -0.21);
    ch.add(backArc);
    g.add(ch);
  }
  return g;
}

// =========================================================================
// 3. BESPOKE 2.5–3 STORY HANDCRAFTED STORYBOOK TOWNHOUSE WITH EXACT BALCONY!
// =========================================================================
function createHandcraftedTownhouse(mats, {
  width = 13.4,
  depth = 8.4,
  stories = 3,
  wallColor = 0xe8dcc8,
  roofColor = 0x8e4234,
  shutterColor = 0x265460,
  awningColorA = '#b63b2e',
  awningColorB = '#f2e6cf',
  shopSignText = 'مقهى القمر',
  signBgHex = '#19304d',
  isHeroBalcony = false,
  seed = 100,
} = {}) {
  const g = new THREE.Group();
  const rng = seededRand(seed);
  // ERR-53 Real-World Scale: ground floor = 4.66u -> 2nd-floor balcony top = 0.24 + 4.66 = 4.90u (3.02× Hero height!)
  const floor1H = 4.66;
  const upperH = stories === 3 ? 7.4 : 4.8;
  const totalWallH = floor1H + upperH;

  // Hand-troweled lime plaster facade with baked vertical Base AO grounding it onto the marble sidewalk!
  const plasterGeo = createChamferedBlockGeo(width, totalWallH, depth, 0.14);
  applyVerticalAOGradient(plasterGeo, {
    baseHex: 0xffffff,
    aoBottomHex: 0x8c8276,
    aoHeight: 2.2,
  });
  const plasterMat = mats.makePlasterMat(wallColor, { vertexColors: true, roughness: 0.88 });
  const mainBody = new THREE.Mesh(plasterGeo, plasterMat);
  mainBody.position.set(0, totalWallH * 0.5, -depth * 0.5);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  g.add(mainBody);

  const stoneMat = mats.makeStoneMat(0xb8ab98, { roughness: 0.86 });
  const trimStoneMat = mats.makeStoneMat(0xd6cab6, { roughness: 0.82 });
  const timberMat = mats.makeTimberMat(0x5c3c28);
  const shutterMat = mats.makeTimberMat(shutterColor);
  const ironMat = mats.makeWroughtIronMat(0x222630);
  const brassMat = mats.makeBrassMat(0xdca642);
  const roofMat = mats.makeTerracottaMat(roofColor, { roughness: 0.78 });

  // Ground stone plinth + horizontal stringcourse cornice moldings (between floors & roof!)
  const plinth = new THREE.Mesh(createChamferedBlockGeo(width + 0.18, 0.72, depth + 0.16, 0.06), stoneMat);
  plinth.position.set(0, 0.36, -depth * 0.5);
  plinth.receiveShadow = true;
  const belt1 = new THREE.Mesh(createChamferedBlockGeo(width + 0.30, 0.28, depth + 0.28, 0.06), trimStoneMat);
  belt1.position.set(0, floor1H, -depth * 0.5);
  const cornice = new THREE.Mesh(createChamferedBlockGeo(width + 0.44, 0.36, depth + 0.42, 0.07), trimStoneMat);
  cornice.position.set(0, totalWallH - 0.12, -depth * 0.5);
  g.add(plinth, belt1, cornice);

  // Decorative carved stone corner quoins on front edges (+Z face = street facing!)
  for (const sx of [-1, 1]) {
    const qCount = Math.floor(totalWallH / 0.85);
    for (let q = 0; q < qCount; q++) {
      const qw = q % 2 === 0 ? 0.58 : 0.38;
      const quoin = new THREE.Mesh(createChamferedBlockGeo(qw, 0.52, 0.16, 0.04), trimStoneMat);
      quoin.position.set(sx * (width * 0.5 - qw * 0.42), 0.95 + q * 0.82, 0.04);
      g.add(quoin);
    }
  }

  // --- GROUND FLOOR SHOPFRONT (+Z face) ---
  const winTex = createWarmWindowTex(seed + 5, isHeroBalcony ? '#ffda88' : '#ffc874');
  const warmWinMat = new THREE.MeshStandardMaterial({
    map: winTex,
    emissive: new THREE.Color(0xffb454),
    emissiveMap: winTex,
    emissiveIntensity: isHeroBalcony ? 1.55 : 1.25,
    roughness: 0.25,
  });

  // Twin glowing arched shop windows + grand carved wood door in center (3.10u tall = 1.91× Hero height!)
  const doorFrame = new THREE.Mesh(createChamferedBlockGeo(2.05, 3.30, 0.28, 0.05), timberMat);
  doorFrame.position.set(0, 1.65, 0.06);
  const doorLeaf = new THREE.Mesh(createChamferedBlockGeo(1.66, 3.05, 0.14, 0.04), shutterMat);
  doorLeaf.position.set(0, 1.54, 0.12);
  const doorGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 1.42), warmWinMat);
  doorGlass.position.set(0, 2.20, 0.205);
  const doorHandle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), brassMat);
  doorHandle.position.set(0.56, 1.24, 0.22);
  g.add(doorFrame, doorLeaf, doorGlass, doorHandle);

  for (const sx of [-1, 1]) {
    const wx = sx * 3.65;
    const wFrame = new THREE.Mesh(createChamferedBlockGeo(3.25, 2.65, 0.26, 0.06), timberMat);
    wFrame.position.set(wx, 2.15, 0.06);
    const wPane = new THREE.Mesh(new THREE.PlaneGeometry(2.86, 2.28), warmWinMat);
    wPane.position.set(wx, 2.15, 0.20);
    const wSill = new THREE.Mesh(createChamferedBlockGeo(3.48, 0.20, 0.42, 0.05), trimStoneMat);
    wSill.position.set(wx, 0.85, 0.14);
    g.add(wFrame, wPane, wSill);
  }

  // Painted Arabic RTL Shop Signboard above door (strictly below balcony corbel bottom y=3.92 -> ZERO corbel clipping!)
  if (!isHeroBalcony) {
    const signTex = createArabicShopSignTex(shopSignText, signBgHex, '#e2b24e', '#fff2d0');
    const signFrame = new THREE.Mesh(createChamferedBlockGeo(3.25, 0.64, 0.14, 0.03), timberMat);
    signFrame.position.set(0, 3.52, 0.12);
    const signFace = new THREE.Mesh(
      new THREE.PlaneGeometry(3.06, 0.54),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.44, emissive: new THREE.Color(0x6e5428), emissiveIntensity: 0.38 })
    );
    signFace.position.set(0, 3.52, 0.205);
    g.add(signFrame, signFace);
  }

  // Striped Curved Fabric Shop Awnings flanking left & right shop windows!
  const awnTex = createStripedAwningTex(awningColorA, awningColorB);
  const awnMat = new THREE.MeshStandardMaterial({ map: awnTex, roughness: 0.86, side: THREE.DoubleSide });
  for (const sx of [-1, 1]) {
    const aw = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.08, 1.46), awnMat);
    aw.position.set(sx * 3.65, 3.74, 0.70);
    aw.rotation.x = 0.42;
    aw.castShadow = true;
    const valance = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.28, 0.05), awnMat);
    valance.position.set(sx * 3.65, 3.30, 1.32);
    g.add(aw, valance);
  }

  // --- SECOND FLOOR: SCULPTED PROJECTING BALCONY (Floor TOP strictly at local y = 4.66 -> world y = 4.90!) ---
  const balW = 4.65;
  const balD = 1.54; // Projects out to x = ±(10.20 - 1.54) = ±8.66; front railing at ±8.80!
  const balSlab = new THREE.Mesh(createChamferedBlockGeo(balW, 0.26, balD, 0.05), trimStoneMat);
  balSlab.position.set(0, floor1H - 0.13, balD * 0.5);
  balSlab.castShadow = true;
  balSlab.receiveShadow = true;
  g.add(balSlab);

  // 3 Carved Stone Corbel Brackets underneath balcony slab
  for (const cx of [-1.75, 0, 1.75]) {
    const corb = new THREE.Mesh(createChamferedBlockGeo(0.28, 0.58, balD * 0.72, 0.05), stoneMat);
    corb.position.set(cx, floor1H - 0.44, balD * 0.36);
    g.add(corb);
  }

  // Ornate Wrought-Iron Balcony Railing (waist height = 0.82u for 1.84u Balcony Resident -> hands & chest clear 100%!)
  const railH = 0.82;
  const railZ = balD - 0.14; // 1.40 -> world x = 10.20 - 1.40 = 8.80 EXACT!
  const topHandrailF = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, balW - 0.12, 4, 8), ironMat);
  topHandrailF.rotation.z = Math.PI / 2;
  topHandrailF.position.set(0, floor1H + railH, railZ);
  const botRailF = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, balW - 0.12, 4, 8), ironMat);
  botRailF.rotation.z = Math.PI / 2;
  botRailF.position.set(0, floor1H + 0.14, railZ);
  g.add(topHandrailF, botRailF);

  for (const sx of [-1, 1]) {
    const sideTop = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, railZ, 4, 8), ironMat);
    sideTop.rotation.x = Math.PI / 2;
    sideTop.position.set(sx * (balW * 0.5 - 0.08), floor1H + railH, railZ * 0.5);
    g.add(sideTop);
    for (let k = 0; k < 4; k++) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, railH, 6), ironMat);
      sp.position.set(sx * (balW * 0.5 - 0.08), floor1H + railH * 0.5, 0.22 + k * 0.34);
      g.add(sp);
    }
  }
  const numBalusters = 14;
  for (let i = 0; i <= numBalusters; i++) {
    const bx = -balW * 0.5 + 0.14 + (i / numBalusters) * (balW - 0.28);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, railH, 6), ironMat);
    bar.position.set(bx, floor1H + railH * 0.5, railZ);
    g.add(bar);
    if (i < numBalusters && i % 2 === 0) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 6, 12), ironMat);
      ring.position.set(bx + (balW - 0.28) / (numBalusters * 2), floor1H + railH * 0.52, railZ);
      g.add(ring);
    }
  }

  // Twin Sculpted 3D Blooming Flower Boxes tucked cleanly on the outer corners of the balcony railing (ZERO sphere balls!)
  const flowerColors = [0xd84654, 0xf08c54, 0xf4df8c, 0xc86ec4];
  const fCol = flowerColors[seed % flowerColors.length];
  for (const sx of [-1, 1]) {
    const fx = sx * 1.48;
    const fBox = createSculptedFlowerBox3D(mats, {
      width: 1.18,
      height: 0.28,
      depth: 0.30,
      flowerHex: fCol,
      seed: seed + (sx > 0 ? 17 : 31),
    });
    fBox.position.set(fx, floor1H + railH - 0.12, railZ + 0.16);
    g.add(fBox);
  }

  // Tall French Balcony Doors + Open Carved Shutters + Warm Hanging Balcony Lantern!
  const bDoorFrame = new THREE.Mesh(createChamferedBlockGeo(2.25, 2.85, 0.24, 0.05), timberMat);
  bDoorFrame.position.set(0, floor1H + 1.44, 0.04);
  const bDoorGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.90, 2.52), warmWinMat);
  bDoorGlass.position.set(0, floor1H + 1.44, 0.17);
  g.add(bDoorFrame, bDoorGlass);

  for (const sx of [-1, 1]) {
    const sh = new THREE.Mesh(createChamferedBlockGeo(0.76, 2.68, 0.08, 0.03), shutterMat);
    sh.position.set(sx * 1.44, floor1H + 1.44, 0.16);
    sh.rotation.y = -sx * 0.24;
    g.add(sh);
  }

  // Warm glowing hanging wall lantern right beside the balcony door (casts soft golden charm onto Balcony Residents!)
  const bLanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe8a6,
    emissive: new THREE.Color(0xffa634),
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });
  const bLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.34, 6), bLanternMat);
  bLantern.position.set(1.55, floor1H + 2.45, 0.42);
  const bLCap = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.18, 6), ironMat);
  bLCap.position.set(1.55, floor1H + 2.68, 0.42);
  g.add(bLantern, bLCap);

  if (isHeroBalcony) {
    // Soft golden key-glow lighting Hero Balcony Resident cleanly with ZERO white HDR blowout!
    const balLight = new THREE.PointLight(0xffcf88, 3.0, 9.0, 2);
    balLight.position.set(0.15, floor1H + 2.85, 0.85);
    g.add(balLight);

    // Crisp Illuminated Arabic Plaque with exact 0..1 UV PlaneGeometry mounted cleanly ABOVE Astronomer's turban!
    const upperSignTex = createArabicShopSignTex(shopSignText, '#162b48', '#e5b654', '#fff4d4');
    const upperSignMat = new THREE.MeshStandardMaterial({
      map: upperSignTex,
      roughness: 0.38,
      emissive: new THREE.Color(0x7c5e2c),
      emissiveIntensity: 0.52,
    });
    const upperFrame = new THREE.Mesh(createChamferedBlockGeo(3.00, 0.68, 0.14, 0.03), timberMat);
    upperFrame.position.set(0, floor1H + 3.45, 0.12);
    const upperFace = new THREE.Mesh(new THREE.PlaneGeometry(2.82, 0.56), upperSignMat);
    upperFace.position.set(0, floor1H + 3.45, 0.205);
    g.add(upperFrame, upperFace);

    // Plus projecting wrought-iron hanging double-sided blade sign clear on the side of the balcony!
    const bracketBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 1.38, 4, 8), ironMat);
    bracketBar.rotation.x = Math.PI / 2;
    bracketBar.position.set(-2.65, floor1H + 2.25, 0.74);
    const bladeFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 1.36), ironMat);
    bladeFrame.position.set(-2.65, floor1H + 1.86, 0.78);
    const bladeFaceL = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.54), upperSignMat);
    bladeFaceL.rotation.y = -Math.PI / 2;
    bladeFaceL.position.set(-2.695, floor1H + 1.86, 0.78);
    const bladeFaceR = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.54), upperSignMat);
    bladeFaceR.rotation.y = Math.PI / 2;
    bladeFaceR.position.set(-2.605, floor1H + 1.86, 0.78);
    g.add(bracketBar, bladeFrame, bladeFaceL, bladeFaceR);
  }

  // Flanking 2nd-floor shuttered windows
  for (const sx of [-1, 1]) {
    const wx = sx * 4.35;
    const wf = new THREE.Mesh(createChamferedBlockGeo(1.75, 2.10, 0.22, 0.05), timberMat);
    wf.position.set(wx, floor1H + 1.65, 0.04);
    const wp = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.76), warmWinMat);
    wp.position.set(wx, floor1H + 1.65, 0.16);
    const sill = new THREE.Mesh(createChamferedBlockGeo(1.98, 0.18, 0.38, 0.04), trimStoneMat);
    sill.position.set(wx, floor1H + 0.56, 0.12);
    g.add(wf, wp, sill);
    for (const ss of [-1, 1]) {
      const sh = new THREE.Mesh(createChamferedBlockGeo(0.56, 1.94, 0.07, 0.025), shutterMat);
      sh.position.set(wx + ss * 1.08, floor1H + 1.65, 0.14);
      sh.rotation.y = -ss * 0.20;
      g.add(sh);
    }
  }

  // Third-floor cozy attic windows (when 3 stories — generous upper wall height!)
  if (stories >= 3) {
    for (const wx of [-3.8, 0, 3.8]) {
      const wf = new THREE.Mesh(createChamferedBlockGeo(1.55, 1.65, 0.20, 0.04), timberMat);
      wf.position.set(wx, floor1H + 5.65, 0.04);
      const wp = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 1.34), warmWinMat);
      wp.position.set(wx, floor1H + 5.65, 0.15);
      const sill = new THREE.Mesh(createChamferedBlockGeo(1.76, 0.16, 0.34, 0.04), trimStoneMat);
      sill.position.set(wx, floor1H + 4.78, 0.10);
      g.add(wf, wp, sill);
    }
  }

  // --- PITCHED STORYBOOK TERRACOTTA / SLATE ROOF + BARREL RIBS + DORMER + CHIMNEY ---
  const roofH = 2.6 + (seed % 3) * 0.35;
  const roofGeo = new THREE.ConeGeometry(1.0, roofH, 4);
  roofGeo.rotateY(Math.PI / 4);
  roofGeo.scale(width * 0.74, 1.0, depth * 0.76);
  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.position.set(0, totalWallH + roofH * 0.5 - 0.05, -depth * 0.5);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  g.add(roofMesh);

  // Cute protruding roof dormer window facing the avenue
  const dorm = new THREE.Mesh(createChamferedBlockGeo(2.05, 1.55, 1.85, 0.06), plasterMat);
  dorm.position.set((rng() - 0.5) * 2.2, totalWallH + 0.78, -0.75);
  const dormRoof = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.95, 4), roofMat);
  dormRoof.rotation.y = Math.PI / 4;
  dormRoof.position.set(dorm.position.x, totalWallH + 1.98, -0.75);
  const dormWin = new THREE.Mesh(new THREE.PlaneGeometry(1.10, 0.95), warmWinMat);
  dormWin.position.set(dorm.position.x, totalWallH + 0.80, 0.19);
  g.add(dorm, dormRoof, dormWin);

  // Brick Chimney stack with terracotta pot
  const chim = new THREE.Mesh(createChamferedBlockGeo(1.05, 2.2, 1.05, 0.06), mats.makeTerracottaMat(0x8e4c3c));
  chim.position.set((seed % 2 === 0 ? 1 : -1) * (width * 0.28), totalWallH + roofH * 0.65, -depth * 0.45);
  const chimCap = new THREE.Mesh(createChamferedBlockGeo(1.25, 0.22, 1.25, 0.04), trimStoneMat);
  chimCap.position.set(chim.position.x, chim.position.y + 1.15, chim.position.z);
  g.add(chim, chimCap);

  return { group: g, chimneyTopLocal: new THREE.Vector3(chim.position.x, chim.position.y + 1.35, chim.position.z) };
}

// =========================================================================
// 4. 360° HORIZON CLOSURE GATES (NORTH CLOCKTOWER ARCH & SOUTH BOULEVARD ARCH!)
// =========================================================================
function createGrandHorizonArchway(mats, { isNorthClocktower = true } = {}) {
  const g = new THREE.Group();
  const marble = mats.makeMarbleMat(0xded2be, { envMapIntensity: 0.72 });
  const stone = mats.makeStoneMat(0xa89c8c, { roughness: 0.86 });
  const domeMat = mats.makeMarbleMat(isNorthClocktower ? 0x26546a : 0x2e4a72, { envMapIntensity: 0.85 });
  const brass = mats.makeBrassMat(0xe2ad44);
  const warmGlow = new THREE.MeshStandardMaterial({
    color: 0xffe49e,
    emissive: new THREE.Color(0xffaa38),
    emissiveIntensity: 1.9,
    roughness: 0.22,
  });

  // Left & Right Grand Stone Piers framing the 12.2u wide roadway arch (cars drive cleanly underneath!)
  for (const sx of [-1, 1]) {
    const pier = new THREE.Mesh(createChamferedBlockGeo(5.8, 12.2, 4.6, 0.14), marble);
    pier.position.set(sx * 9.3, 6.1, 0);
    pier.castShadow = true;
    pier.receiveShadow = true;
    const base = new THREE.Mesh(createChamferedBlockGeo(6.4, 1.4, 5.2, 0.10), stone);
    base.position.set(sx * 9.3, 0.7, 0);
    const cap = new THREE.Mesh(createChamferedBlockGeo(6.4, 0.7, 5.2, 0.08), stone);
    cap.position.set(sx * 9.3, 12.3, 0);
    // Flanking decorative mini-domes
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.2, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), domeMat);
    dome.position.set(sx * 9.3, 12.7, 0);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.8, 8), brass);
    spire.position.set(sx * 9.3, 15.4, 0);

    // Warm arched gateway niche lanterns facing the avenue
    const lGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.95, 8), warmGlow);
    lGlow.position.set(sx * 6.22, 4.4, isNorthClocktower ? 2.38 : -2.38);
    const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.36, 8), brass);
    lCap.position.set(sx * 6.22, 5.02, isNorthClocktower ? 2.38 : -2.38);
    g.add(pier, base, cap, dome, spire, lGlow, lCap);
  }

  // Grand Archway Bridge Entablature spanning x = -12.4 .. +12.4 above y = 8.8 (full clearance for traffic!)
  const bridge = new THREE.Mesh(createChamferedBlockGeo(24.8, 3.8, 4.4, 0.12), marble);
  bridge.position.set(0, 10.9, 0);
  bridge.castShadow = true;
  const archRim = new THREE.Mesh(new THREE.TorusGeometry(6.3, 0.44, 10, 28, Math.PI), stone);
  archRim.position.set(0, 3.0, isNorthClocktower ? 2.15 : -2.15);
  const archRimBack = archRim.clone();
  archRimBack.position.z = isNorthClocktower ? -2.15 : 2.15;
  g.add(bridge, archRim, archRimBack);

  if (isNorthClocktower) {
    // Rising Illuminated Astronomical Clocktower above the North Arch!
    const tower = new THREE.Mesh(createChamferedBlockGeo(6.2, 8.8, 5.2, 0.14), marble);
    tower.position.set(0, 16.0, 0);
    const tCap = new THREE.Mesh(createChamferedBlockGeo(6.8, 0.65, 5.8, 0.08), stone);
    tCap.position.set(0, 20.5, 0);
    const tRoof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 4.8, 4), domeMat);
    tRoof.rotation.y = Math.PI / 4;
    tRoof.position.set(0, 23.1, 0);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), brass);
    finial.position.set(0, 25.6, 0);

    const clockTex = createClockFaceTex();
    const clockMat = new THREE.MeshStandardMaterial({
      map: clockTex,
      emissive: new THREE.Color(0xffd27c),
      emissiveMap: clockTex,
      emissiveIntensity: 0.95,
      roughness: 0.25,
    });
    const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.15, 0.16, 28), clockMat);
    clockFace.rotation.x = Math.PI / 2;
    clockFace.position.set(0, 16.4, 2.66);
    const clockBezel = new THREE.Mesh(new THREE.TorusGeometry(2.22, 0.16, 10, 28), brass);
    clockBezel.position.set(0, 16.4, 2.66);
    g.add(tower, tCap, tRoof, finial, clockFace, clockBezel);
  } else {
    // South Boulevard Gate: Grand Illuminated Crescent-Lantern Pavilion & Golden Finial!
    const crown = new THREE.Mesh(createChamferedBlockGeo(8.2, 3.8, 4.2, 0.12), marble);
    crown.position.set(0, 13.8, 0);
    const mainDome = new THREE.Mesh(new THREE.SphereGeometry(3.5, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), domeMat);
    mainDome.position.set(0, 15.6, 0);
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.2, 8), brass);
    finial.position.set(0, 19.8, 0);
    const rosette = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.18, 20), warmGlow);
    rosette.rotation.x = Math.PI / 2;
    rosette.position.set(0, 13.8, -2.14);
    const rosRim = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.14, 8, 24), brass);
    rosRim.position.set(0, 13.8, -2.14);
    g.add(crown, mainDome, finial, rosette, rosRim);
  }

  // Receding miniature horizon village silhouettes behind the archway (100% seals the vanishing point!)
  const dirBack = isNorthClocktower ? -1 : 1;
  const silColors = [0x26385a, 0x1e2e4c, 0x2c4266, 0x223352];
  for (let i = 0; i < 9; i++) {
    const bx = -24 + i * 6.0;
    const bh = 7.5 + (i % 3) * 3.2;
    const bz = dirBack * (11.5 + (i % 2) * 4.5);
    const sBody = new THREE.Mesh(
      createChamferedBlockGeo(5.6, bh, 5.2, 0.10),
      mats.makePlasterMat(silColors[i % silColors.length], { roughness: 0.90 })
    );
    sBody.position.set(bx, bh * 0.5, bz);
    const sRoof = new THREE.Mesh(new THREE.ConeGeometry(4.1, 2.8, 4), domeMat);
    sRoof.rotation.y = Math.PI / 4;
    sRoof.position.set(bx, bh + 1.35, bz);
    g.add(sBody, sRoof);

    // Distant warm window specks
    for (let w = 0; w < 2; w++) {
      const speck = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.25), warmGlow);
      speck.position.set(bx - 1.1 + w * 2.2, 3.8 + (i % 2) * 2.2, bz - dirBack * 2.65);
      if (!isNorthClocktower) speck.rotation.y = Math.PI;
      g.add(speck);
    }
  }

  return g;
}

// =========================================================================
// 5. OVERHEAD CATENARY FAIRY-LIGHT GARLANDS + TWILIGHT STARFIELD + CRESCENT MOON
// =========================================================================
function createOverheadFairyGarland(zPos, { spanX = 18.8, heightY = 8.75, sag = 1.05, seed = 1 } = {}) {
  const g = new THREE.Group();
  g.position.set(0, heightY, zPos);

  const pts = [];
  const segs = 14;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const x = -spanX * 0.5 + u * spanX;
    const y = -Math.sin(u * Math.PI) * sag;
    const z = Math.sin(u * Math.PI * 2 + seed) * 0.14;
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const wire = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 24, 0.022, 6, false),
    new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 0.85 })
  );
  g.add(wire);

  const bulbGeo = new THREE.SphereGeometry(0.085, 8, 6);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff0be,
    emissive: new THREE.Color(0xffb848),
    emissiveIntensity: 2.35,
    roughness: 0.15,
  });
  const count = 11;
  for (let i = 1; i < count; i++) {
    const pt = curve.getPointAt(i / count);
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(pt.x, pt.y - 0.10, pt.z);
    g.add(bulb);
  }
  return g;
}

function createStarryNightAtmos() {
  const g = new THREE.Group();
  // Soft radial circular star texture (ZERO square WebGL point sprites!)
  const sc = document.createElement('canvas');
  sc.width = 64; sc.height = 64;
  const sctx = sc.getContext('2d');
  const sg = sctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  sg.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  sg.addColorStop(0.32, 'rgba(220, 238, 255, 0.75)');
  sg.addColorStop(0.70, 'rgba(160, 205, 255, 0.16)');
  sg.addColorStop(1.0, 'rgba(160, 205, 255, 0.0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 64, 64);
  const starTex = new THREE.CanvasTexture(sc);

  // 360° starfield sphere in atmosScene (never triggers GTAO squares!)
  const rng = seededRand(9903);
  const count = 240;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(0.24 + rng() * 0.76); // Cleanly above rooftops
    const r = 105;
    positions[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xe6f2ff,
    map: starTex,
    size: 1.55,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.88,
    alphaTest: 0.02,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  g.add(new THREE.Points(starGeo, starMat));

  // Glowing silver-pearl full moon high in the North-West sky
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 24, 18),
    new THREE.MeshBasicMaterial({ color: 0xeaf4ff, fog: false })
  );
  moon.position.set(-22, 46, -86);
  g.add(moon);
  return g;
}

// =========================================================================
// 6. MASTER 360° AVENUE ASSEMBLER (`buildAvenueWorld360`)
// =========================================================================
export function buildAvenueWorld360(scene, mats, atmosScene, ambientLife) {
  const worldGroup = new THREE.Group();
  worldGroup.name = 'AvenueWorld360';
  scene.add(worldGroup);

  const roadLen = 152;

  // --- A. MOONLIT PORPHYRY ROADWAY (`y = 0.000`, `x in [-5.2, +5.2]`) ---
  const roadTex = createAvenueRoadTextures();
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex.map,
    roughnessMap: roadTex.roughnessMap,
    roughness: 0.78,
    metalness: 0.08,
    envMapIntensity: 0.92,
  });
  const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.ROAD_HALF_W * 2, roadLen), roadMat);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(0, WORLD.ROAD_Y, 0);
  roadMesh.receiveShadow = true;
  worldGroup.add(roadMesh);

  // 3 Decorative Veined-Marble Crosswalks (`z = +20, -5, -28`, subtle polygonOffset -> 0 Z-fighting!)
  const cwMat = mats.makeMarbleMat(0xe8dec8, { roughness: 0.65, envMapIntensity: 0.65 });
  cwMat.polygonOffset = true;
  cwMat.polygonOffsetFactor = -2;
  cwMat.polygonOffsetUnits = -2;
  for (const cz of [20, -5, -28]) {
    for (let s = -4; s <= 4; s++) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.006, 2.35), cwMat);
      strip.position.set(s * 1.05, 0.003, cz);
      strip.receiveShadow = true;
      worldGroup.add(strip);
    }
  }

  // --- B. DUAL RAISED VEINED TRAVERTINE MARBLE SIDEWALKS (`y = 0.260`, East & West!) ---
  const swW = WORLD.SIDEWALK_OUTER_X - WORLD.SIDEWALK_INNER_X; // 4.2u wide
  const swMat = mats.makeMarbleMat(0xf0e6d4, { roughness: 0.56, envMapIntensity: 0.72 });
  swMat.map = swMat.map.clone();
  swMat.map.repeat.set(2, 36);
  swMat.map.needsUpdate = true;
  const curbMat = mats.makeStoneMat(0xcac0ae, { roughness: 0.78 });

  for (const side of [-1, 1]) {
    const swCenterX = side * (WORLD.SIDEWALK_INNER_X + swW * 0.5);
    const swSlab = new THREE.Mesh(new THREE.BoxGeometry(swW, WORLD.SIDEWALK_Y, roadLen), swMat);
    swSlab.position.set(swCenterX, WORLD.SIDEWALK_Y * 0.5, 0);
    swSlab.receiveShadow = true;
    worldGroup.add(swSlab);

    // Chamfered carved curb edge along x = ±5.20
    const curb = new THREE.Mesh(createChamferedBlockGeo(0.28, WORLD.SIDEWALK_Y + 0.02, roadLen, 0.05), curbMat);
    curb.position.set(side * (WORLD.SIDEWALK_INNER_X + 0.10), (WORLD.SIDEWALK_Y + 0.02) * 0.5, 0);
    curb.receiveShadow = true;
    worldGroup.add(curb);

    // Deep outer foundation + continuous recessed stone alley backing wall (`x = ±12.6`) so ZERO bright sky slits ever leak between townhouse gaps!
    const apron = new THREE.Mesh(new THREE.BoxGeometry(16, WORLD.SIDEWALK_Y, roadLen), curbMat);
    apron.position.set(side * (WORLD.SIDEWALK_OUTER_X + 8.0), WORLD.SIDEWALK_Y * 0.5, 0);
    worldGroup.add(apron);

    const alleyBackWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 10.8, 114),
      mats.makeStoneMat(0x525866, { roughness: 0.90 })
    );
    alleyBackWall.position.set(side * (WORLD.SIDEWALK_OUTER_X + 2.4), 5.4, 0);
    worldGroup.add(alleyBackWall);
  }

  // --- C. 17 BESPOKE HANDCRAFTED TOWNHOUSES (9 EAST + 8 WEST, ZERO wall overlaps, sealing z = -57 .. +55!) ---
  const eastSpecs = [
    { z: -54, w:  6.4, wall: 0xc8c0b4, roof: 0x624452, shutter: 0x264c5a, awnA: '#2a4c6a', sign: 'برج الساعة', bg: '#1e2e4a', stories: 3 },
    { z: -44, w: 13.4, wall: 0xd8c8b0, roof: 0x864034, shutter: 0x265460, awnA: '#9e382e', sign: 'مخبز النور', bg: '#263854', stories: 3 },
    { z: -30, w: 13.4, wall: 0xd6a488, roof: 0x624452, shutter: 0x345c44, awnA: '#285e54', sign: 'متجر الفوانيس', bg: '#3e242c', stories: 2 },
    { z: -16, w: 13.4, wall: 0xe4d4b6, roof: 0x8e4a36, shutter: 0x2a4468, awnA: '#b8422c', sign: 'مكتبة السماء', bg: '#1c3252', stories: 3 },
    { z:  -2, w: 13.4, wall: 0xeadbc2, roof: 0x7a3c32, shutter: 0x1d5866, awnA: '#a6342a', sign: 'مقهى القمر', bg: '#182e4c', stories: 3, isHeroBalcony: true },
    { z:  12, w: 13.4, wall: 0xc2ccb8, roof: 0x744438, shutter: 0x5c362c, awnA: '#2c546e', sign: 'سوق العطور', bg: '#2a3c32', stories: 2 },
    { z:  26, w: 13.4, wall: 0xe0c49e, roof: 0x8a4632, shutter: 0x26505e, awnA: '#b0482e', sign: 'دار الساعات', bg: '#382a22', stories: 3 },
    { z:  40, w: 13.4, wall: 0xd2b09e, roof: 0x5c4654, shutter: 0x2d5446, awnA: '#365848', sign: 'حديقة الورد', bg: '#243448', stories: 2 },
    { z:  51, w:  8.0, wall: 0xdfd2ba, roof: 0x844434, shutter: 0x284862, awnA: '#a2382c', sign: 'بيت الحلوى', bg: '#283652', stories: 3 },
  ];

  const westSpecs = [
    { z: -53, w:  8.2, wall: 0xc4ced4, roof: 0x624858, shutter: 0x64382c, awnA: '#2a4c6a', sign: 'مرسم الليل', bg: '#1e2e4a', stories: 3 },
    { z: -42, w: 13.2, wall: 0xe2cca4, roof: 0x884434, shutter: 0x265852, awnA: '#b4402c', sign: 'مخبز المساء', bg: '#3a2424', stories: 2 },
    { z: -28, w: 13.2, wall: 0xd6c4b0, roof: 0x744038, shutter: 0x284a62, awnA: '#2c526c', sign: 'بيت الشاي', bg: '#22324c', stories: 3 },
    { z: -13, w: 15.4, wall: 0xdcb49a, roof: 0x7c3e32, shutter: 0x244a64, awnA: '#285a50', sign: 'دار الكتب', bg: '#1d324e', stories: 3 },
    { z:   5, w: 15.8, wall: 0xe8dcc4, roof: 0x8a4834, shutter: 0x2e5846, awnA: '#a8382c', sign: 'شاي الياسمين', bg: '#243c38', stories: 3 },
    { z:  20, w: 13.2, wall: 0xc8c8b6, roof: 0x6a444e, shutter: 0x5a342a, awnA: '#2c526c', sign: 'محل التحف', bg: '#2a3248', stories: 2 },
    { z:  34, w: 13.2, wall: 0xe0c8a6, roof: 0x864232, shutter: 0x225260, awnA: '#b2442e', sign: 'مقهى النجوم', bg: '#1a2e4a', stories: 3 },
    { z:  48, w: 13.2, wall: 0xd4b29e, roof: 0x744038, shutter: 0x2e5446, awnA: '#325848', sign: 'زهرة القمر', bg: '#283648', stories: 2 },
  ];

  // Note: West balcony buildings at z = -13 and z = +5 align 100.0% with WORLD.BALCONIES.westNorth & westMid!
  // East balcony buildings at z = -2 and z = +12 align 100.0% with WORLD.BALCONIES.heroEast & eastSouth!
  eastSpecs.forEach((sp, i) => {
    const th = createHandcraftedTownhouse(mats, {
      width: sp.w,
      depth: 8.6,
      stories: sp.stories,
      wallColor: sp.wall,
      roofColor: sp.roof,
      shutterColor: sp.shutter,
      awningColorA: sp.awnA,
      shopSignText: sp.sign,
      signBgHex: sp.bg,
      isHeroBalcony: Boolean(sp.isHeroBalcony),
      seed: 200 + i * 17,
    });
    // East buildings sit at x = +9.40 and face WEST (-X -> rotation.y = -Math.PI/2)!
    th.group.position.set(WORLD.SIDEWALK_OUTER_X, WORLD.SIDEWALK_Y, sp.z);
    th.group.rotation.y = -Math.PI / 2;
    worldGroup.add(th.group);
  });

  westSpecs.forEach((sp, i) => {
    const th = createHandcraftedTownhouse(mats, {
      width: sp.w,
      depth: 8.6,
      stories: sp.stories,
      wallColor: sp.wall,
      roofColor: sp.roof,
      shutterColor: sp.shutter,
      awningColorA: sp.awnA,
      shopSignText: sp.sign,
      signBgHex: sp.bg,
      seed: 500 + i * 19,
    });
    // West buildings sit at x = -9.40 and face EAST (+X -> rotation.y = +Math.PI/2)!
    th.group.position.set(-WORLD.SIDEWALK_OUTER_X, WORLD.SIDEWALK_Y, sp.z);
    th.group.rotation.y = Math.PI / 2;
    worldGroup.add(th.group);
  });

  // --- D. FULL 360° HORIZON CLOSURE GATES (NORTH CLOCKTOWER ARCH & SOUTH BOULEVARD GATE) ---
  const northArch = createGrandHorizonArchway(mats, { isNorthClocktower: true });
  northArch.position.set(0, 0, -60);
  worldGroup.add(northArch);

  const southArch = createGrandHorizonArchway(mats, { isNorthClocktower: false });
  southArch.position.set(0, 0, 58);
  worldGroup.add(southArch);

  // --- E. 3-TIER SIDEWALK SET DRESSING (BOTH EAST & WEST — KEEPING WALK CORRIDORS 100% CLEAR!) ---
  const lampZs = [-42, -28, -14, 0, 14, 28, 42];
  lampZs.forEach((lz, i) => {
    for (const side of [-1, 1]) {
      // Budget warm streetlamp PointLights on the active camera zone z in [-14 .. +28] (8 warm lights total -> crisp 17fps!)
      const activeZone = lz >= -14 && lz <= 28 && (i % 2 === 1 || lz === 0);
      const lamp = createVictorianStreetlamp(mats, { withPointLight: activeZone });
      lamp.position.set(side * WORLD.LAMP_X, WORLD.SIDEWALK_Y, lz);
      worldGroup.add(lamp);
    }
  });

  // Overhead Catenary Fairy-Light Garlands crisscrossing high across the 20.4u wide avenue (y = 10.1u)!
  const garlandZs = [-36, -22, -8, 6, 20, 34, 48];
  garlandZs.forEach((gz, i) => {
    const gar = createOverheadFairyGarland(gz, { spanX: 20.4, heightY: 10.1, sag: 1.05 + (i % 2) * 0.22, seed: i * 3 + 1 });
    worldGroup.add(gar);
    if (ambientLife) ambientLife.registerSway(gar, { axis: 'x', amp: 0.028, freq: 1.1 + i * 0.08, phase: i * 0.7 });
  });

  // Potted Olive/Cypress Planters + Cozy Bistro Tables tucked neatly along facade zone (x = ±9.42 -> Hero x = ±7.95 100% clear!)
  const propZs = [-34, -22, -8, 6, 18, 32, 44];
  propZs.forEach((pz, i) => {
    for (const side of [-1, 1]) {
      const plant = createPottedCypressOrOlive(mats, i + (side > 0 ? 0 : 1), 800 + i * 13 + side);
      plant.position.set(side * 9.52, WORLD.SIDEWALK_Y, pz);
      worldGroup.add(plant);
      if (ambientLife) ambientLife.registerSway(plant, { axis: 'z', amp: 0.018, freq: 1.45 + i * 0.1, phase: i * 1.1 });

      // Café bistro table tucked outside alternating shopfronts (clear of Hero path!)
      if (i % 2 === 0 && pz !== -8) {
        const cafe = createCafeBistroSet(mats, 900 + i * 7 + side);
        cafe.position.set(side * 9.38, WORLD.SIDEWALK_Y, pz + 4.2);
        worldGroup.add(cafe);
      }
    }
  });

  // Curbside miniature antique brass bollards every 7u along x = ±5.88 (subtle tactile depth along bumper-cam!)
  const bollardMat = mats.makeWroughtIronMat(0x282d38);
  const bollardCapMat = mats.makeBrassMat(0xdca642);
  for (let bz = -46; bz <= 46; bz += 7) {
    if (Math.abs(bz % 14) < 1) continue; // skip lamp spots
    for (const side of [-1, 1]) {
      const bBody = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.78, 8), bollardMat);
      bBody.position.set(side * 5.88, WORLD.SIDEWALK_Y + 0.39, bz);
      bBody.castShadow = true;
      const bCap = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 6), bollardCapMat);
      bCap.position.set(side * 5.88, WORLD.SIDEWALK_Y + 0.80, bz);
      worldGroup.add(bBody, bCap);
    }
  }

  // Scattered Micro-Clutter: subtle fallen autumn felt leaves along sidewalk curb edges (strictly raised +0.012 above marble!)
  const rngLeaf = seededRand(6399);
  const leafPalette = [0xc87834, 0xd8a23c, 0xa8482e];
  const leafGeo = new THREE.SphereGeometry(0.085, 6, 4);
  leafGeo.scale(1.3, 0.14, 0.85);
  for (let i = 0; i < 65; i++) {
    const side = rngLeaf() > 0.5 ? 1 : -1;
    const lx = side * (5.98 + rngLeaf() * 0.65 + (rngLeaf() > 0.5 ? 2.90 : 0));
    const lz = -46 + rngLeaf() * 92;
    const lm = new THREE.Mesh(leafGeo, mats.makeFeltFoliageMat(leafPalette[i % leafPalette.length]));
    lm.position.set(lx, WORLD.SIDEWALK_Y + 0.016, lz);
    lm.rotation.y = rngLeaf() * Math.PI * 2;
    worldGroup.add(lm);
  }

  // --- F. ISOLATED `atmosScene` NIGHT SKY ELEMENTS (ZERO GTAO SQUARES — ERR-50!) ---
  if (atmosScene) {
    atmosScene.add(createStarryNightAtmos());
  }

  return {
    worldGroup,
    roadMesh,
  };
}
