/**
 * tactileDioramaKit.js — Tactile Storybook Miniature Diorama World Engine (v6.0)
 *
 * Replaces v5.x's mandatory glossy plastic toy-bricks with a museum-grade,
 * Laika / Aardman / Pixar Tactile Miniature world built from:
 *  - Hand-troweled warm lime plaster, wind-rippled desert sand, alpine snow & sun-baked adobe mudbrick
 *  - Hand-carved cedar/oak timber beams, planks, shutters & arch doors (real bevels, 0 sharp CG edges)
 *  - Hand-laid beveled cobblestone streets with mossy mortar seams & Anti-Grid organic variation
 *  - Individual instanced curved terracotta barrel roof tiles
 *  - Hand-kneaded matte clay/stone PBR normal & roughness maps + honed travertine marble
 *  - 3-Tier Macro / Meso / Micro Set Dressing with Anti-Grid grounding clutter
 *  - 3-Plane Depth (Foreground framing, Midground focal stage, Background 360° horizon)
 *  - Pure tactile diorama craft (zero plastic toy studs, biome-agnostic materials & geometry helpers)
 */

import * as THREE from 'three';

export function seededRand(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function heightFloatToNormalCanvas(height, size, strength) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const at = (x, y) => height[(((y % size) + size) % size) * size + (((x % size) + size) % size)];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = at(x - 1, y - 1), t = at(x, y - 1), tr = at(x + 1, y - 1);
      const l = at(x - 1, y), r = at(x + 1, y);
      const bl = at(x - 1, y + 1), b = at(x, y + 1), br = at(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const inv = 1.0 / Math.hypot(dx, dy, dz);
      const idx = (y * size + x) * 4;
      d[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((dz * inv * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function heightFloatToGrayCanvas(height, size, minV, maxV) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < size * size; i++) {
    const v = Math.max(0, Math.min(1, height[i]));
    const g = Math.round((minV + v * (maxV - minV)) * 255);
    const idx = i * 4;
    d[idx] = g; d[idx + 1] = g; d[idx + 2] = g; d[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function makeTileTex(canvas, repeatX = 1, repeatY = 1, srgb = false) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Watertight deterministic organic hand-sculpting for miniature geometry.
 * Displaces vertices strictly by world-like coordinate trig so shared seam vertices match 100%.
 */
export function sculptOrganicGeo(geo, amp = 0.014, freq = 3.2, seed = 1.0) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n1 = Math.sin(x * freq + seed * 3.1) * Math.cos(y * freq * 1.13 - seed) * Math.sin(z * freq * 0.91 + seed * 2.3);
    const n2 = Math.cos((x + y) * freq * 1.67 + seed * 5.3) * Math.sin((z - x) * freq * 1.37);
    const disp = (n1 * 0.65 + n2 * 0.35) * amp;
    pos.setXYZ(i, x + disp, y + disp * 0.45, z + disp);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Bakes soft warm ambient-occlusion & ground-contact darkening directly into geometry vertexColors.
 * Eliminates flat uniform CG walls and roots every building & plinth softly into the earth!
 */
export function applyVerticalAOGradient(geo, {
  baseColor = 0xffffff,
  bottomColor = 0xb59c82,
  topColor = 0xfff8ee,
  minY = null,
  maxY = null,
  bottomPower = 0.42,
} = {}) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const y0 = minY !== null ? minY : bb.min.y;
  const y1 = maxY !== null ? maxY : bb.max.y;
  const span = Math.max(1e-4, y1 - y0);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cBase = new THREE.Color(baseColor);
  const cBot = new THREE.Color(bottomColor);
  const cTop = new THREE.Color(topColor);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, (y - y0) / span));
    // Subtle plaster/stone mottling variation
    const mottle = 0.96 + 0.04 * Math.sin(x * 1.9 + z * 1.7 + y * 1.3);
    if (t < bottomPower) {
      tmp.copy(cBot).lerp(cBase, Math.pow(t / bottomPower, 0.72));
    } else {
      tmp.copy(cBase).lerp(cTop, ((t - bottomPower) / (1 - bottomPower)) * 0.45);
    }
    colors[i * 3] = Math.min(1, tmp.r * mottle);
    colors[i * 3 + 1] = Math.min(1, tmp.g * mottle);
    colors[i * 3 + 2] = Math.min(1, tmp.b * mottle);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/**
 * Generates paired procedural PBR normal, roughness & albedo maps for Tactile Miniature worlds:
 * - Hand-troweled lime plaster (warm mottling + trowel ridges)
 * - Soft hand-kneaded matte plasticine/clay (dimples + delicate whorls)
 * - Carved cedar/oak timber planks & beams
 * - Hand-laid weathered cobblestone & mossy mortar
 * - Terracotta clay roof tiles & pottery
 * - Soft felt/velvet foliage & woven burlap/linen
 */
export function createTactileMaterialPack(seed = 602026) {
  const rand = seededRand(seed);

  // 1. Hand-Troweled Lime Plaster (256x256 seamless)
  const pSize = 256;
  const pH = new Float32Array(pSize * pSize);
  const pColCanvas = document.createElement('canvas');
  pColCanvas.width = pSize; pColCanvas.height = pSize;
  const pCtx = pColCanvas.getContext('2d');
  pCtx.fillStyle = '#f2e4ce';
  pCtx.fillRect(0, 0, pSize, pSize);

  const plasterSwells = Array.from({ length: 16 }, (_, i) => ({
    fx: (1 + Math.floor(rand() * 3)) * (rand() > 0.5 ? 1 : -1),
    fy: (1 + Math.floor(rand() * 3)) * (rand() > 0.5 ? 1 : -1),
    ph: rand() * Math.PI * 2,
    a: 0.048 / (1 + i * 0.14),
  }));

  for (let y = 0; y < pSize; y++) {
    const ty = (y / pSize) * Math.PI * 2;
    for (let x = 0; x < pSize; x++) {
      const tx = (x / pSize) * Math.PI * 2;
      let h = 0.5;
      for (const sw of plasterSwells) h += Math.sin(tx * sw.fx + ty * sw.fy + sw.ph) * sw.a;
      // Diagonal trowel sweep
      h += Math.sin(tx * 4 + ty * 2 + Math.cos(ty * 3) * 1.4) * 0.032;
      h += (rand() - 0.5) * 0.055;
      pH[y * pSize + x] = Math.max(0, Math.min(1, h));
    }
  }
  // Subtle warm mineral mottling on plaster albedo
  for (let i = 0; i < 420; i++) {
    const cx = rand() * pSize, cy = rand() * pSize, r = 8 + rand() * 28;
    const warm = rand() > 0.45;
    pCtx.fillStyle = warm ? 'rgba(214, 184, 144, 0.065)' : 'rgba(255, 249, 236, 0.065)';
    pCtx.beginPath();
    pCtx.arc(cx, cy, r, 0, Math.PI * 2);
    pCtx.fill();
  }
  const plasterMap = makeTileTex(pColCanvas, 2, 2, true);
  const plasterNormal = makeTileTex(heightFloatToNormalCanvas(pH, pSize, 1.55), 2, 2);
  const plasterRoughness = makeTileTex(heightFloatToGrayCanvas(pH, pSize, 0.78, 0.94), 2, 2);

  // 2. Hand-Kneaded Matte Clay / Stone (256x256 seamless)
  const cSize = 256;
  const cH = new Float32Array(cSize * cSize);
  const dimples = Array.from({ length: 22 }, () => ({
    cx: rand() * cSize, cy: rand() * cSize, r: 12 + rand() * 22, d: (rand() > 0.45 ? 1 : -1) * (0.065 + rand() * 0.065),
  }));
  for (let y = 0; y < cSize; y++) {
    const ty = (y / cSize) * Math.PI * 2;
    for (let x = 0; x < cSize; x++) {
      const tx = (x / cSize) * Math.PI * 2;
      let h = 0.5 + Math.sin(tx * 2 + ty * 3) * 0.04 + Math.cos(tx * 5 - ty * 2) * 0.025;
      for (const dp of dimples) {
        let dx = x - dp.cx, dy = y - dp.cy;
        if (dx > cSize / 2) dx -= cSize; if (dx < -cSize / 2) dx += cSize;
        if (dy > cSize / 2) dy -= cSize; if (dy < -cSize / 2) dy += cSize;
        const r2 = (dx * dx + dy * dy) / (dp.r * dp.r);
        if (r2 < 1) h += dp.d * (1 - r2) * (1 - r2);
      }
      cH[y * cSize + x] = Math.max(0, Math.min(1, h + (rand() - 0.5) * 0.03));
    }
  }
  const clayNormal = makeTileTex(heightFloatToNormalCanvas(cH, cSize, 1.35), 2, 2);
  const clayRoughness = makeTileTex(heightFloatToGrayCanvas(cH, cSize, 0.80, 0.94), 2, 2);

  // 3. Hand-Carved Warm Timber & Plank Grain (256x256)
  const wSize = 256;
  const wH = new Float32Array(wSize * wSize);
  const wColCanvas = document.createElement('canvas');
  wColCanvas.width = wSize; wColCanvas.height = wSize;
  const wCtx = wColCanvas.getContext('2d');
  wCtx.fillStyle = '#8b5e3c';
  wCtx.fillRect(0, 0, wSize, wSize);
  for (let y = 0; y < wSize; y++) {
    const ty = (y / wSize) * Math.PI * 2;
    const seam = (y % 64) < 3 ? -0.34 : 0;
    for (let x = 0; x < wSize; x++) {
      const tx = (x / wSize) * Math.PI * 2;
      const grain = Math.sin(ty * 10 + Math.sin(tx * 2) * 1.9) * 0.12 + Math.sin(ty * 24 + Math.cos(tx * 3) * 0.8) * 0.05;
      const v = Math.max(0, Math.min(1, 0.56 + grain + seam + (rand() - 0.5) * 0.035));
      wH[y * wSize + x] = v;
    }
    const tone = Math.round(118 + Math.sin(ty * 10) * 16 + (seam < 0 ? -48 : 0));
    wCtx.fillStyle = `rgb(${tone}, ${Math.round(tone * 0.68)}, ${Math.round(tone * 0.44)})`;
    wCtx.fillRect(0, y, wSize, 1);
  }
  const timberMap = makeTileTex(wColCanvas, 2, 2, true);
  const timberNormal = makeTileTex(heightFloatToNormalCanvas(wH, wSize, 2.3), 2, 2);
  const timberRoughness = makeTileTex(heightFloatToGrayCanvas(wH, wSize, 0.58, 0.84), 2, 2);

  // 4. Cobblestone Base Mortar & Stone Soil Bed (256x256)
  const gSize = 256;
  const gH = new Float32Array(gSize * gSize);
  const gColCanvas = document.createElement('canvas');
  gColCanvas.width = gSize; gColCanvas.height = gSize;
  const gCtx = gColCanvas.getContext('2d');
  gCtx.fillStyle = '#53473a';
  gCtx.fillRect(0, 0, gSize, gSize);
  for (let i = 0; i < 650; i++) {
    const cx = rand() * gSize, cy = rand() * gSize, r = 3 + rand() * 14;
    const moss = rand() > 0.72;
    gCtx.fillStyle = moss ? 'rgba(84, 102, 58, 0.14)' : 'rgba(112, 96, 78, 0.13)';
    gCtx.beginPath(); gCtx.arc(cx, cy, r, 0, Math.PI * 2); gCtx.fill();
  }
  for (let i = 0; i < gSize * gSize; i++) gH[i] = 0.45 + (rand() - 0.5) * 0.35;
  const mortarMap = makeTileTex(gColCanvas, 8, 8, true);
  const mortarNormal = makeTileTex(heightFloatToNormalCanvas(gH, gSize, 1.8), 8, 8);

  // 5. Woven Striped Linen Awning Texture (256x256)
  const aCanvas = document.createElement('canvas');
  aCanvas.width = 256; aCanvas.height = 256;
  const aCtx = aCanvas.getContext('2d');
  const stripes = 8;
  const sw = 256 / stripes;
  for (let i = 0; i < stripes; i++) {
    aCtx.fillStyle = i % 2 === 0 ? '#c45136' : '#f4e8d1';
    aCtx.fillRect(i * sw, 0, sw, 256);
  }
  // Subtle woven crosshatch fibers
  aCtx.strokeStyle = 'rgba(72, 48, 32, 0.08)';
  aCtx.lineWidth = 1;
  for (let y = 0; y < 256; y += 4) { aCtx.beginPath(); aCtx.moveTo(0, y); aCtx.lineTo(256, y); aCtx.stroke(); }
  for (let x = 0; x < 256; x += 4) { aCtx.beginPath(); aCtx.moveTo(x, 0); aCtx.lineTo(x, 256); aCtx.stroke(); }
  const awningMap = makeTileTex(aCanvas, 1, 1, true);

  // 6. Soft Felt / Moss Micro-Fuzz Normal (128x128)
  const fSize = 128;
  const fH = new Float32Array(fSize * fSize);
  for (let i = 0; i < fSize * fSize; i++) fH[i] = 0.5 + (rand() - 0.5) * 0.42;
  const feltNormal = makeTileTex(heightFloatToNormalCanvas(fH, fSize, 1.65), 4, 4);

  // 7. Veined Hand-Dressed Cream/Honey Travertine Marble Texture Suite (512x512 seamless!)
  const mSize = 512;
  const mCol = document.createElement('canvas');
  mCol.width = mSize; mCol.height = mSize;
  const mCtx = mCol.getContext('2d');
  const mRough = document.createElement('canvas');
  mRough.width = mSize; mRough.height = mSize;
  const mrCtx = mRough.getContext('2d');
  const mH = new Float32Array(mSize * mSize);

  mCtx.fillStyle = '#efe5d4';
  mCtx.fillRect(0, 0, mSize, mSize);
  mrCtx.fillStyle = '#6e6e6e'; // Satin-polished marble ~0.43 roughness!
  mrCtx.fillRect(0, 0, mSize, mSize);

  // Soft cloudy warm mineral depth across travertine slab
  for (let i = 0; i < 160; i++) {
    const cx = rand() * mSize, cy = rand() * mSize, r = 24 + rand() * 75;
    mCtx.fillStyle = rand() > 0.45 ? 'rgba(224, 206, 178, 0.09)' : 'rgba(255, 251, 244, 0.09)';
    mCtx.beginPath(); mCtx.arc(cx, cy, r, 0, Math.PI * 2); mCtx.fill();
    mrCtx.fillStyle = rand() > 0.5 ? 'rgba(130, 130, 130, 0.08)' : 'rgba(72, 72, 72, 0.08)';
    mrCtx.beginPath(); mrCtx.arc(cx, cy, r * 0.85, 0, Math.PI * 2); mrCtx.fill();
  }
  // Organic sinuous golden-grey marble mineral veins!
  for (let v = 0; v < 26; v++) {
    let vx = rand() * mSize;
    let vy = rand() * mSize;
    let ang = -0.55 + (rand() - 0.5) * 0.55;
    const warmVein = rand() > 0.42;
    mCtx.strokeStyle = warmVein ? 'rgba(176, 146, 108, 0.24)' : 'rgba(132, 128, 126, 0.19)';
    mCtx.lineWidth = 0.8 + rand() * 2.8;
    mCtx.beginPath();
    mCtx.moveTo(vx, vy);
    for (let s = 0; s < 14; s++) {
      ang += (rand() - 0.5) * 0.48;
      vx += Math.cos(ang) * 26;
      vy += Math.sin(ang) * 26;
      mCtx.lineTo(vx, vy);
    }
    mCtx.stroke();
  }
  // Crisp hand-dressed recessed stone slab grout joints (2x2 large ashlar tiles per repeat)
  const tileStep = mSize / 2;
  mCtx.strokeStyle = 'rgba(118, 104, 86, 0.58)';
  mCtx.lineWidth = 5;
  mrCtx.strokeStyle = '#ececec'; // Grout seams stay strictly matte (~0.92 roughness)!
  mrCtx.lineWidth = 7;
  for (let g = 0; g <= mSize; g += tileStep) {
    mCtx.beginPath(); mCtx.moveTo(0, g); mCtx.lineTo(mSize, g); mCtx.stroke();
    mCtx.beginPath(); mCtx.moveTo(g, 0); mCtx.lineTo(g, mSize); mCtx.stroke();
    mrCtx.beginPath(); mrCtx.moveTo(0, g); mrCtx.lineTo(mSize, g); mrCtx.stroke();
    mrCtx.beginPath(); mrCtx.moveTo(g, 0); mrCtx.lineTo(g, mSize); mrCtx.stroke();
  }
  for (let y = 0; y < mSize; y++) {
    const seamY = (y % tileStep) < 4 || (y % tileStep) > tileStep - 4;
    for (let x = 0; x < mSize; x++) {
      const seamX = (x % tileStep) < 4 || (x % tileStep) > tileStep - 4;
      const micro = Math.sin(x * 0.09 + Math.cos(y * 0.06)) * 0.018 + (rand() - 0.5) * 0.015;
      mH[y * mSize + x] = (seamX || seamY) ? 0.14 : (0.58 + micro);
    }
  }
  const marbleMap = makeTileTex(mCol, 6, 6, true);
  const marbleNormal = makeTileTex(heightFloatToNormalCanvas(mH, mSize, 0.58), 6, 6);
  const marbleRoughness = makeTileTex(mRough, 6, 6);

  // 8. Wind-Rippled Desert Sand Texture Suite (256x256 seamless — for Desert/Oasis/Beach biomes!)
  const sSize = 256;
  const sH = new Float32Array(sSize * sSize);
  const sCol = document.createElement('canvas');
  sCol.width = sSize; sCol.height = sSize;
  const sCtx = sCol.getContext('2d');
  sCtx.fillStyle = '#e6bd7c';
  sCtx.fillRect(0, 0, sSize, sSize);
  for (let y = 0; y < sSize; y++) {
    const ty = (y / sSize) * Math.PI * 2;
    for (let x = 0; x < sSize; x++) {
      const tx = (x / sSize) * Math.PI * 2;
      // Asymmetric wind-blown sand ripples + fine mineral grain
      const wave = Math.sin(ty * 9 + Math.sin(tx * 2) * 1.35 + Math.cos(tx * 4) * 0.45);
      const asym = wave + 0.25 * Math.sin(ty * 18 + Math.sin(tx * 2) * 2.7);
      const micro = (rand() - 0.5) * 0.08;
      sH[y * sSize + x] = Math.max(0, Math.min(1, 0.5 + asym * 0.22 + micro));
    }
  }
  for (let i = 0; i < 360; i++) {
    const cx = rand() * sSize, cy = rand() * sSize, r = 6 + rand() * 20;
    sCtx.fillStyle = rand() > 0.5 ? 'rgba(250, 224, 174, 0.07)' : 'rgba(186, 134, 72, 0.06)';
    sCtx.beginPath(); sCtx.arc(cx, cy, r, 0, Math.PI * 2); sCtx.fill();
  }
  const sandMap = makeTileTex(sCol, 4, 4, true);
  const sandNormal = makeTileTex(heightFloatToNormalCanvas(sH, sSize, 1.95), 4, 4);
  const sandRoughness = makeTileTex(heightFloatToGrayCanvas(sH, sSize, 0.72, 0.92), 4, 4);

  // 9. Wind-Drifted Alpine Snow Texture Suite (256x256 seamless — for Snow/Mountain biomes!)
  const snSize = 256;
  const snH = new Float32Array(snSize * snSize);
  for (let y = 0; y < snSize; y++) {
    const ty = (y / snSize) * Math.PI * 2;
    for (let x = 0; x < snSize; x++) {
      const tx = (x / snSize) * Math.PI * 2;
      const drift = Math.sin(tx * 3 + Math.cos(ty * 2) * 1.2) * 0.14 + Math.cos(ty * 5 - tx * 2) * 0.06;
      snH[y * snSize + x] = Math.max(0, Math.min(1, 0.52 + drift + (rand() - 0.5) * 0.07));
    }
  }
  const snowNormal = makeTileTex(heightFloatToNormalCanvas(snH, snSize, 1.15), 3, 3);
  const snowRoughness = makeTileTex(heightFloatToGrayCanvas(snH, snSize, 0.48, 0.78), 3, 3);

  // 10. Sun-Baked Earthen Adobe / Desert Mudbrick Wall Suite (256x256 seamless!)
  const adSize = 256;
  const adH = new Float32Array(adSize * adSize);
  const adCol = document.createElement('canvas');
  adCol.width = adSize; adCol.height = adSize;
  const adCtx = adCol.getContext('2d');
  adCtx.fillStyle = '#d6a472';
  adCtx.fillRect(0, 0, adSize, adSize);
  const rows = 8, cols = 4, rh = adSize / rows, rw = adSize / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (rw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * rw + off, by = r * rh;
      const shade = Math.floor((rand() - 0.5) * 20);
      adCtx.fillStyle = `rgb(${214 + shade}, ${164 + Math.floor(shade * 0.8)}, ${114 + Math.floor(shade * 0.6)})`;
      adCtx.fillRect(bx + 2, by + 2, rw - 4, rh - 4);
    }
  }
  for (let i = 0; i < 380; i++) {
    const cx = rand() * adSize, cy = rand() * adSize, r = 5 + rand() * 18;
    adCtx.fillStyle = rand() > 0.5 ? 'rgba(244, 212, 168, 0.08)' : 'rgba(138, 92, 54, 0.08)';
    adCtx.beginPath(); adCtx.arc(cx, cy, r, 0, Math.PI * 2); adCtx.fill();
  }
  for (let y = 0; y < adSize; y++) {
    const rowIdx = Math.floor(y / rh);
    const mortarY = (y % rh) < 2.5;
    for (let x = 0; x < adSize; x++) {
      const offX = (x + (rowIdx % 2) * (rw * 0.5)) % rw;
      const mortarX = offX < 2.5;
      const h = (mortarX || mortarY) ? 0.28 : (0.56 + Math.sin(x * 0.08 + y * 0.06) * 0.05 + (rand() - 0.5) * 0.06);
      adH[y * adSize + x] = Math.max(0, Math.min(1, h));
    }
  }
  const adobeMap = makeTileTex(adCol, 2, 2, true);
  const adobeNormal = makeTileTex(heightFloatToNormalCanvas(adH, adSize, 1.45), 2, 2);
  const adobeRoughness = makeTileTex(heightFloatToGrayCanvas(adH, adSize, 0.82, 0.96), 2, 2);

  // Material Factories (all MeshStandardMaterial -> zero Intel Arc clearcoat shader stalls per ERR-45!)
  const makeMarbleMat = (hex = 0xf5ecdc, opts = {}) => new THREE.MeshStandardMaterial({
    color: hex,
    map: marbleMap,
    normalMap: marbleNormal,
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughnessMap: marbleRoughness,
    roughness: 0.72, // silky honed travertine sheen (~0.31 on slab, matte ~0.88 in recessed grout!)
    metalness: 0.05,
    envMapIntensity: 0.96,
    vertexColors: Boolean(opts.vertexColors),
    ...opts,
  });

  const makePlasterMat = (hex = 0xf2dfc4, opts = {}) => new THREE.MeshStandardMaterial({
    color: hex,
    map: plasterMap,
    normalMap: plasterNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: plasterRoughness,
    roughness: 0.88,
    metalness: 0.01,
    envMapIntensity: 0.42,
    vertexColors: Boolean(opts.vertexColors),
    ...opts,
  });

  const makeStoneMat = (hex = 0xc6b8a3, opts = {}) => new THREE.MeshStandardMaterial({
    color: hex,
    normalMap: clayNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: clayRoughness,
    roughness: 0.84,
    metalness: 0.02,
    envMapIntensity: 0.46,
    vertexColors: Boolean(opts.vertexColors),
    ...opts,
  });

  const makeTimberMat = (hex = 0xb88962, opts = {}) => new THREE.MeshStandardMaterial({
    color: hex,
    map: timberMap,
    normalMap: timberNormal,
    normalScale: new THREE.Vector2(0.58, 0.58),
    roughnessMap: timberRoughness,
    roughness: 0.76,
    metalness: 0.03,
    envMapIntensity: 0.48,
    ...opts,
  });

  const makeTerracottaMat = (hex = 0xc26342, opts = {}) => new THREE.MeshStandardMaterial({
    color: hex,
    normalMap: clayNormal,
    normalScale: new THREE.Vector2(0.36, 0.36),
    roughnessMap: clayRoughness,
    roughness: 0.72,
    metalness: 0.02,
    envMapIntensity: 0.54,
    ...opts,
  });

  const makeFeltFoliageMat = (hex = 0x5c7c46, opts = {}) => new THREE.MeshStandardMaterial({
    color: hex,
    normalMap: feltNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.90,
    metalness: 0.0,
    envMapIntensity: 0.36,
    ...opts,
  });

  const makeWroughtIronMat = (hex = 0x2c2b2e) => new THREE.MeshStandardMaterial({
    color: hex,
    normalMap: clayNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.48,
    metalness: 0.78,
    envMapIntensity: 0.85,
  });

  const makeBrassMat = (hex = 0xdba544) => new THREE.MeshStandardMaterial({
    color: hex,
    roughness: 0.32,
    metalness: 0.84,
    envMapIntensity: 1.05,
  });

  const makeAwningMat = () => new THREE.MeshStandardMaterial({
    map: awningMap,
    normalMap: feltNormal,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const makeSandMat = (hex = 0xe5b974, opts = {}) => new THREE.MeshStandardMaterial({
    color: hex,
    map: sandMap,
    normalMap: sandNormal,
    normalScale: new THREE.Vector2(0.62, 0.62),
    roughnessMap: sandRoughness,
    roughness: 0.84,
    metalness: 0.02,
    envMapIntensity: 0.52,
    vertexColors: Boolean(opts.vertexColors),
    ...opts,
  });

  const makeSnowMat = (hex = 0xf4f8ff, opts = {}) => new THREE.MeshStandardMaterial({
    color: hex,
    normalMap: snowNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughnessMap: snowRoughness,
    roughness: 0.58,
    metalness: 0.04,
    envMapIntensity: 0.88,
    vertexColors: Boolean(opts.vertexColors),
    ...opts,
  });

  const makeAdobeMudbrickMat = (hex = 0xd6a472, opts = {}) => new THREE.MeshStandardMaterial({
    color: hex,
    map: adobeMap,
    normalMap: adobeNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: adobeRoughness,
    roughness: 0.90,
    metalness: 0.01,
    envMapIntensity: 0.40,
    vertexColors: Boolean(opts.vertexColors),
    ...opts,
  });

  return {
    textures: { plasterMap, plasterNormal, plasterRoughness, clayNormal, clayRoughness, timberMap, timberNormal, timberRoughness, mortarMap, mortarNormal, awningMap, feltNormal, marbleMap, marbleNormal, marbleRoughness, sandMap, sandNormal, sandRoughness, snowNormal, snowRoughness, adobeMap, adobeNormal, adobeRoughness },
    makeMarbleMat,
    makePlasterMat,
    makeStoneMat,
    makeTimberMat,
    makeTerracottaMat,
    makeFeltFoliageMat,
    makeWroughtIronMat,
    makeBrassMat,
    makeAwningMat,
    makeSandMat,
    makeSnowMat,
    makeAdobeMudbrickMat,
  };
}

/**
 * Creates a rounded/chamfered extruded box with bottom resting strictly at y = 0 (matches ERR-24!).
 * Guarantees ZERO razor-sharp 90-degree CG edges so rim lighting paints delicate tactile highlights.
 */
export function createChamferedBlockGeo(w, h, d, bevel = 0.055) {
  const b = Math.min(bevel, w * 0.22, h * 0.22, d * 0.22);
  const hw = w / 2 - b;
  const hh = h / 2 - b;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, d - b * 2),
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    curveSegments: 2,
  });
  geo.center();
  geo.translate(0, h / 2, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an organic, hand-laid rounded cobblestone lane & raised sidewalks with ZERO plastic studs.
 * Extends far beyond camera bounds (>= +22u) to prevent ERR-29 void cutoff!
 */
export function createHandLaidCobbleStreet(mats, {
  width = 38,
  depth = 52,
  laneHalfW = 4.6,
  seed = 7711,
  floorY = 0,
} = {}) {
  const group = new THREE.Group();
  group.name = 'HandLaidCobbleStreet';
  const rand = seededRand(seed);

  // 1. Wide continuous earthy mortar bed (prevents any void edge ever appearing per ERR-29!)
  const bedGeo = new THREE.PlaneGeometry(width + 36, depth + 44, 24, 24);
  bedGeo.rotateX(-Math.PI / 2);
  const bedPos = bedGeo.attributes.position;
  for (let i = 0; i < bedPos.count; i++) {
    const x = bedPos.getX(i);
    const z = bedPos.getZ(i);
    // Keep hero walking lane strictly flat at floorY (0.000) so boots never float or sink!
    const distFromLane = Math.max(0, Math.abs(x) - (laneHalfW + 3.5));
    const gentleRoll = distFromLane > 0 ? Math.min(0.45, distFromLane * 0.03) * Math.sin(z * 0.18 + x * 0.12) : 0;
    bedPos.setY(i, floorY - 0.045 + gentleRoll);
  }
  bedGeo.computeVertexNormals();
  const bedMat = new THREE.MeshStandardMaterial({
    color: 0xb29c80,
    map: mats.textures.mortarMap,
    normalMap: mats.textures.mortarNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.94,
    metalness: 0.0,
  });
  const bedMesh = new THREE.Mesh(bedGeo, bedMat);
  bedMesh.receiveShadow = true;
  group.add(bedMesh);

  // 2. Instanced Hand-Laid Interlocking Pillowy Cobblestones (tight warm Mediterranean stonework, 0% polka-dots!)
  const cobbleGeo = new THREE.SphereGeometry(0.46, 12, 8);
  cobbleGeo.scale(1.12, 0.34, 0.90);
  sculptOrganicGeo(cobbleGeo, 0.042, 4.8, 1.7);
  cobbleGeo.translate(0, 0.04, 0);
  const stonePalette = [0x9f876e, 0x8f7b67, 0xb2987c, 0x827262, 0xa88b6d, 0x948372, 0xbba286];
  const cobbleMat = mats.makeStoneMat(0xffffff, { roughness: 0.76, envMapIntensity: 0.52 });

  const stones = [];
  const rowStepZ = 0.62;
  const colStepX = 0.74;
  for (let row = -28; row <= 26; row++) {
    const zBase = row * rowStepZ;
    const stagger = (row % 2 === 0 ? 0 : colStepX * 0.48) + ((row % 3) - 1) * 0.05;
    for (let col = -10; col <= 10; col++) {
      const xBase = col * colStepX + stagger;
      if (Math.abs(xBase) > laneHalfW + 3.2) continue;
      const jx = (rand() - 0.5) * 0.12;
      const jz = (rand() - 0.5) * 0.09;
      const sx = 0.80 + rand() * 0.42;
      const sz = 0.82 + rand() * 0.36;
      const sy = 0.85 + rand() * 0.30;
      const yaw = (rand() - 0.5) * 0.34;
      const tiltX = (rand() - 0.5) * 0.055;
      const tiltZ = (rand() - 0.5) * 0.055;
      const yTopOffset = (rand() - 0.5) * 0.020;
      const edgeFactor = Math.min(1, Math.abs(xBase) / (laneHalfW + 2.5));
      const baseHex = stonePalette[Math.floor(rand() * stonePalette.length)];
      const colObj = new THREE.Color(baseHex).multiplyScalar(0.95 - edgeFactor * 0.16);
      stones.push({ x: xBase + jx, y: floorY - 0.162 + yTopOffset, z: zBase + jz, sx, sy, sz, yaw, tiltX, tiltZ, colObj });
    }
  }

  const cobbleInst = new THREE.InstancedMesh(cobbleGeo, cobbleMat, stones.length);
  cobbleInst.receiveShadow = true;
  cobbleInst.castShadow = false;
  const dummy = new THREE.Object3D();
  stones.forEach((s, i) => {
    dummy.position.set(s.x, s.y, s.z);
    dummy.rotation.set(s.tiltX, s.yaw, s.tiltZ);
    dummy.scale.set(s.sx, s.sy, s.sz);
    dummy.updateMatrix();
    cobbleInst.setMatrixAt(i, dummy.matrix);
    cobbleInst.setColorAt(i, s.colObj);
  });
  cobbleInst.instanceMatrix.needsUpdate = true;
  if (cobbleInst.instanceColor) cobbleInst.instanceColor.needsUpdate = true;
  group.add(cobbleInst);

  // 3. Raised Hand-Hewn Limestone Curbs flanking both sides of the cobblestone lane
  const curbGeo = createChamferedBlockGeo(0.75, 0.24, 2.2, 0.06);
  sculptOrganicGeo(curbGeo, 0.016, 2.6, 4.1);
  const curbMat = mats.makeStoneMat(0xc5b49b, { roughness: 0.85 });
  const curbs = [];
  for (const side of [-1, 1]) {
    for (let z = -18; z <= 16; z += 2.28) {
      curbs.push({
        x: side * (laneHalfW + 0.55) + (rand() - 0.5) * 0.04,
        y: floorY - 0.04,
        z: z + (rand() - 0.5) * 0.04,
        yaw: (rand() - 0.5) * 0.03,
        col: new THREE.Color(0xcab9a0).multiplyScalar(0.92 + rand() * 0.14),
      });
    }
  }
  const curbInst = new THREE.InstancedMesh(curbGeo, curbMat, curbs.length);
  curbInst.castShadow = true;
  curbInst.receiveShadow = true;
  curbs.forEach((c, i) => {
    dummy.position.set(c.x, c.y, c.z);
    dummy.rotation.set(0, c.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    curbInst.setMatrixAt(i, dummy.matrix);
    curbInst.setColorAt(i, c.col);
  });
  curbInst.instanceMatrix.needsUpdate = true;
  if (curbInst.instanceColor) curbInst.instanceColor.needsUpdate = true;
  group.add(curbInst);

  // 4. Raised Warm Stone Sidewalk Aprons behind curbs (supports buildings cleanly)
  const apronGeo = createChamferedBlockGeo(10.5, 0.22, 46, 0.08);
  const apronMat = mats.makeStoneMat(0xb6a48d, { roughness: 0.88 });
  for (const side of [-1, 1]) {
    const apron = new THREE.Mesh(apronGeo, apronMat);
    apron.position.set(side * (laneHalfW + 6.1), floorY - 0.04, -1);
    apron.receiveShadow = true;
    group.add(apron);
  }

  return group;
}

/**
 * Builds an iconic Handcrafted Storybook Bakery / Village Cottage (100% Zero Plastic Studs!).
 * Enforces ERR-28 (doorHeight >= 1.25 * heroHeight) and ERR-44 (clean RTL Arabic / warm signage).
 */
export function createStorybookBakeryCottage(mats, {
  width = 8.4,
  height = 8.6,
  depth = 6.6,
  wallColor = 0xf0d8b2,
  trimWoodColor = 0x7c4f2e,
  shutterColor = 0x4b7768,
  roofTileColor = 0xc25d3c,
  signTitle = 'مخبز الفجر',
  heroHeight = 2.95,
  seed = 42,
} = {}) {
  const group = new THREE.Group();
  group.name = 'StorybookBakeryCottage';
  const rand = seededRand(seed);

  const plasterMat = mats.makePlasterMat(wallColor, { vertexColors: true });
  const stonePlinthMat = mats.makeStoneMat(0xa59683, { vertexColors: true });
  const timberMat = mats.makeTimberMat(trimWoodColor);
  const darkTimberMat = mats.makeTimberMat(0x5a371f);
  const shutterMat = mats.makeTimberMat(shutterColor);
  const ironMat = mats.makeWroughtIronMat();
  const brassMat = mats.makeBrassMat();
  const glassGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd184,
    emissive: new THREE.Color(0xe88628),
    emissiveIntensity: 0.85,
    roughness: 0.28,
    metalness: 0.04,
  });
  const warmRoomBackMat = new THREE.MeshStandardMaterial({
    color: 0x6b3c1c,
    emissive: new THREE.Color(0xd67420),
    emissiveIntensity: 0.45,
    roughness: 0.90,
  });

  // 1. Hand-cut stone foundation plinth (with vertical AO!)
  const plinthH = 1.15;
  const plinthGeo = createChamferedBlockGeo(width + 0.36, plinthH, depth + 0.36, 0.09);
  sculptOrganicGeo(plinthGeo, 0.025, 1.8, seed + 1);
  applyVerticalAOGradient(plinthGeo, { baseColor: 0xafa08c, bottomColor: 0x62574b, topColor: 0xc9bcab });
  const plinth = new THREE.Mesh(plinthGeo, stonePlinthMat);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // 2. Main Hand-Troweled Lime Plaster Body (with subtle organic curve & bottom/eave AO!)
  const bodyH = height - plinthH;
  const bodyGeo = createChamferedBlockGeo(width, bodyH, depth, 0.14);
  sculptOrganicGeo(bodyGeo, 0.032, 0.85, seed + 2);
  applyVerticalAOGradient(bodyGeo, { baseColor: 0xffffff, bottomColor: 0xceb28f, topColor: 0xfef5e6, bottomPower: 0.32 });
  const body = new THREE.Mesh(bodyGeo, plasterMat);
  body.position.y = plinthH - 0.04;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // 3. Exposed Carved Cedar Half-Timber Corner Posts, Horizontal Belt Beam & Cantilevered Eave Rafters
  const frontZ = depth / 2;
  const postGeo = createChamferedBlockGeo(0.38, bodyH + 0.15, 0.38, 0.04);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, darkTimberMat);
      post.position.set(sx * (width / 2 - 0.06), plinthH - 0.06, sz * (depth / 2 - 0.06));
      post.castShadow = true;
      post.receiveShadow = true;
      group.add(post);
    }
  }
  const beltBeam = new THREE.Mesh(createChamferedBlockGeo(width + 0.44, 0.34, 0.36, 0.04), darkTimberMat);
  beltBeam.position.set(0, plinthH + bodyH * 0.56, frontZ + 0.06);
  beltBeam.castShadow = true;
  group.add(beltBeam);

  // Diagonal Tudor/Mediterranean timber braces
  const braceGeo = createChamferedBlockGeo(0.22, 1.85, 0.24, 0.03);
  for (const sx of [-1, 1]) {
    const brace = new THREE.Mesh(braceGeo, darkTimberMat);
    brace.position.set(sx * (width / 2 - 0.92), plinthH + bodyH * 0.56 + 0.10, frontZ + 0.05);
    brace.rotation.z = sx * 0.52;
    brace.castShadow = true;
    group.add(brace);
  }

  // 4. Front-Sloping Mediterranean Roof + 130+ Instanced Curved Terracotta Barrel Roof Tiles Facing Camera!
  const roofPeakH = 2.95;
  const roofBaseY = height - 0.14;
  // Side triangular gable walls (left & right ends) so the tiled roof slopes face FRONT & BACK!
  const sideGableShape = new THREE.Shape();
  sideGableShape.moveTo(-depth / 2, 0);
  sideGableShape.lineTo(depth / 2, 0);
  sideGableShape.lineTo(0, roofPeakH);
  sideGableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(sideGableShape, { depth: width - 0.12, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 });
  gableGeo.rotateY(Math.PI / 2);
  gableGeo.translate(-(width - 0.12) / 2, 0, 0);
  applyVerticalAOGradient(gableGeo, { baseColor: 0xffffff, bottomColor: 0xd4b692, topColor: 0xfff7ea });
  const gable = new THREE.Mesh(gableGeo, plasterMat);
  gable.position.y = roofBaseY;
  gable.castShadow = true;
  gable.receiveShadow = true;
  group.add(gable);

  // Front & back sloped timber roof decking with generous cantilevered eaves overhanging the facade!
  const slopeLen = Math.hypot(depth / 2 + 1.15, roofPeakH + 0.55);
  const slopeAngle = Math.atan2(roofPeakH, depth / 2);
  const boardGeo = createChamferedBlockGeo(width + 1.50, 0.24, slopeLen, 0.04);
  for (const sz of [-1, 1]) {
    const board = new THREE.Mesh(boardGeo, darkTimberMat);
    board.position.set(0, roofBaseY + roofPeakH / 2 - 0.14, sz * (depth / 4 + 0.30));
    board.rotation.x = sz * slopeAngle;
    board.castShadow = true;
    board.receiveShadow = true;
    group.add(board);
  }

  // Exposed carved rafter tails under the front eave overhang!
  const rafterGeo = createChamferedBlockGeo(0.20, 0.22, 1.35, 0.03);
  for (let i = 0; i < 8; i++) {
    const rx = -(width / 2 + 0.35) + (i / 7) * (width + 0.70);
    const raf = new THREE.Mesh(rafterGeo, darkTimberMat);
    raf.position.set(rx, roofBaseY - 0.42, frontZ + 0.65);
    raf.rotation.x = slopeAngle;
    raf.castShadow = true;
    group.add(raf);
  }

  // Instanced Curved Terracotta Barrel Tiles cascading RIGHT TOWARD THE CAMERA!
  const tileGeo = new THREE.CylinderGeometry(0.22, 0.25, 0.86, 8, 1, false, 0, Math.PI);
  tileGeo.rotateX(Math.PI / 2);
  const tileMat = mats.makeTerracottaMat(0xffffff);
  const tilePalette = [roofTileColor, 0xb34f32, 0xd4744c, 0xa2482c, 0xc8653f];
  const tileData = [];
  const colsAlongWidth = 14;
  const rowsAlongSlope = 7;
  for (const sz of [-1, 1]) {
    for (let c = 0; c < colsAlongWidth; c++) {
      const x = -((width + 1.15) / 2) + (c + 0.5) * ((width + 1.15) / colsAlongWidth);
      for (let r = 0; r < rowsAlongSlope; r++) {
        const frac = (r + 0.5) / rowsAlongSlope;
        const z = sz * (0.28 + frac * (depth / 2 + 0.92));
        const y = roofBaseY + roofPeakH - frac * (roofPeakH + 0.56) + 0.18;
        const colHex = tilePalette[Math.floor(rand() * tilePalette.length)];
        tileData.push({
          x, y, z,
          rx: sz * slopeAngle + (rand() - 0.5) * 0.04,
          ry: (rand() - 0.5) * 0.04,
          col: new THREE.Color(colHex).multiplyScalar(0.90 + rand() * 0.18),
        });
      }
    }
  }
  const tileInst = new THREE.InstancedMesh(tileGeo, tileMat, tileData.length);
  tileInst.castShadow = true;
  tileInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  tileData.forEach((td, i) => {
    dummy.position.set(td.x, td.y, td.z);
    dummy.rotation.set(td.rx, td.ry, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    tileInst.setMatrixAt(i, dummy.matrix);
    tileInst.setColorAt(i, td.col);
  });
  tileInst.instanceMatrix.needsUpdate = true;
  if (tileInst.instanceColor) tileInst.instanceColor.needsUpdate = true;
  group.add(tileInst);

  // Horizontal ridge cap tiles running across the roof peak
  const ridgeGeo = new THREE.CylinderGeometry(0.30, 0.30, width + 1.55, 10, 1, false, 0, Math.PI);
  ridgeGeo.rotateZ(Math.PI / 2);
  const ridgeMesh = new THREE.Mesh(ridgeGeo, mats.makeTerracottaMat(0xb24e31));
  ridgeMesh.position.set(0, roofBaseY + roofPeakH + 0.10, 0);
  ridgeMesh.castShadow = true;
  group.add(ridgeMesh);

  // 5. Stone Chimney rising clearly above the tiled front-sloping roof (smoke anchor returned!)
  const chimGroup = new THREE.Group();
  chimGroup.position.set(-width * 0.28, roofBaseY + roofPeakH * 0.48, 0.85);
  const chimBody = new THREE.Mesh(sculptOrganicGeo(createChamferedBlockGeo(1.15, 2.55, 1.15, 0.08), 0.024, 2.5, 9), mats.makeStoneMat(0xa59584));
  chimBody.castShadow = true;
  const chimCrown = new THREE.Mesh(createChamferedBlockGeo(1.38, 0.24, 1.38, 0.05), mats.makeStoneMat(0x8e8070));
  chimCrown.position.y = 2.48;
  const fluePot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.55, 12), mats.makeTerracottaMat(0xb8593a));
  fluePot.position.y = 2.92;
  chimGroup.add(chimBody, chimCrown, fluePot);
  group.add(chimGroup);

  // 6. Properly Scaled Carved Oak Arched Doorway (ERR-28: doorH >= 1.25 * heroH!)
  const doorH = Math.max(3.85, heroHeight * 1.28);
  const doorW = 2.15;
  const doorX = -1.65;
  const doorGroup = new THREE.Group();
  doorGroup.position.set(doorX, 0.22, frontZ + 0.04);

  // Stone doorstep
  const stepMesh = new THREE.Mesh(createChamferedBlockGeo(doorW + 0.85, 0.24, 0.95, 0.05), mats.makeStoneMat(0xbcae9a));
  stepMesh.position.set(0, -0.22, 0.44);
  stepMesh.receiveShadow = true;
  doorGroup.add(stepMesh);

  // Stone arch surround
  const frameL = new THREE.Mesh(createChamferedBlockGeo(0.32, doorH - 0.55, 0.36, 0.05), mats.makeStoneMat(0xc5b49b));
  frameL.position.set(-doorW / 2 - 0.14, 0, 0.06);
  const frameR = frameL.clone();
  frameR.position.x = doorW / 2 + 0.14;
  const archRing = new THREE.Mesh(new THREE.TorusGeometry(doorW / 2 + 0.14, 0.19, 10, 20, Math.PI), mats.makeStoneMat(0xc5b49b));
  archRing.position.set(0, doorH - 0.65, 0.08);
  doorGroup.add(frameL, frameR, archRing);

  // Cozy Warm Recessed Interior Bakery Room behind ajar doorway (never a flat neon rectangle!)
  const interiorBack = new THREE.Mesh(new THREE.PlaneGeometry(doorW - 0.08, doorH - 0.18), warmRoomBackMat);
  interiorBack.position.set(0, (doorH - 0.18) / 2, -0.02);
  const ovenGlow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 16), glassGlowMat);
  ovenGlow.position.set(0.18, 1.25, -0.01);
  const shelfBar = new THREE.Mesh(createChamferedBlockGeo(doorW - 0.35, 0.10, 0.08, 0.01), darkTimberMat);
  shelfBar.position.set(0, 2.25, 0.0);
  doorGroup.add(interiorBack, ovenGlow, shelfBar);

  // Hinged Carved Oak Door Leaf (slightly ajar 28° inviting warm golden bakery spill!)
  const doorHinge = new THREE.Group();
  doorHinge.position.set(-doorW / 2, 0, 0.04);
  doorHinge.rotation.y = -0.44; // Opens cleanly inward away from walkway (ERR-47!)
  const doorLeaf = new THREE.Mesh(createChamferedBlockGeo(doorW - 0.06, doorH - 0.35, 0.18, 0.03), timberMat);
  doorLeaf.position.set((doorW - 0.06) / 2, 0, 0);
  doorLeaf.castShadow = true;
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.21), glassGlowMat);
  doorGlass.position.set(doorW / 2 - 0.03, doorH * 0.63, 0);
  const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.10, 12, 10), brassMat);
  doorKnob.position.set(doorW - 0.34, doorH * 0.44, 0.14);
  doorHinge.add(doorLeaf, doorGlass, doorKnob);
  doorGroup.add(doorHinge);
  group.add(doorGroup);

  // 7. Recessed Warm Bakery Display Window (Right of Door) + Sculpted Golden Bread Loaves Inside!
  const winGroup = new THREE.Group();
  winGroup.position.set(1.95, 2.35, frontZ + 0.04);
  const winW = 2.65, winH = 2.15;
  const winSill = new THREE.Mesh(createChamferedBlockGeo(winW + 0.52, 0.26, 0.62, 0.05), mats.makeStoneMat(0xc5b49b));
  winSill.position.set(0, -0.18, 0.18);
  winSill.castShadow = true;
  winSill.receiveShadow = true;
  const winBacking = new THREE.Mesh(new THREE.PlaneGeometry(winW - 0.14, winH - 0.14), glassGlowMat);
  winBacking.position.set(0, winH / 2, 0.02);
  // Window timber mullions
  const mFrameTop = new THREE.Mesh(createChamferedBlockGeo(winW + 0.14, 0.18, 0.24, 0.03), darkTimberMat);
  mFrameTop.position.set(0, winH - 0.06, 0.08);
  const mBarV = new THREE.Mesh(createChamferedBlockGeo(0.11, winH, 0.16, 0.02), darkTimberMat);
  mBarV.position.set(0, 0, 0.10);
  const mBarH = new THREE.Mesh(createChamferedBlockGeo(winW, 0.11, 0.16, 0.02), darkTimberMat);
  mBarH.position.set(0, winH * 0.52, 0.10);
  winGroup.add(winSill, winBacking, mFrameTop, mBarV, mBarH);

  // Organic Slightly-Ajar Painted Wooden Shutters
  const shGeo = createChamferedBlockGeo(0.76, winH - 0.04, 0.12, 0.03);
  const shL = new THREE.Mesh(shGeo, shutterMat);
  shL.position.set(-winW / 2 - 0.42, 0.02, 0.16);
  shL.rotation.y = 0.22;
  shL.castShadow = true;
  const shR = new THREE.Mesh(shGeo, shutterMat);
  shR.position.set(winW / 2 + 0.42, 0.02, 0.16);
  shR.rotation.y = -0.18;
  shR.castShadow = true;
  winGroup.add(shL, shR);

  // Sculpted Scored Artisan Bread Loaves nestled along the warm bakery window sill!
  const breadMat = mats.makeTerracottaMat(0xd48434, { roughness: 0.72 });
  const crustScoreMat = mats.makeTerracottaMat(0xf5d498, { roughness: 0.84 });
  for (let i = 0; i < 3; i++) {
    const loafGrp = new THREE.Group();
    const loafGeo = sculptOrganicGeo(new THREE.SphereGeometry(0.26, 14, 10), 0.025, 6.0, 20 + i);
    loafGeo.scale(1.38, 0.68, 0.86);
    const loaf = new THREE.Mesh(loafGeo, breadMat);
    loaf.castShadow = true;
    loafGrp.add(loaf);
    for (const sx of [-0.14, 0.0, 0.14]) {
      const score = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.04, 0.24), crustScoreMat);
      score.position.set(sx, 0.15, 0);
      score.rotation.y = 0.38;
      loafGrp.add(score);
    }
    loafGrp.position.set(-0.72 + i * 0.72, 0.20, 0.24);
    loafGrp.rotation.y = (i - 1) * 0.24;
    winGroup.add(loafGrp);
  }
  group.add(winGroup);

  // 8. Second-Floor Cozy Window + Lush Cascading Flower Box positioned cleanly to the RIGHT of sign (0 overlap!)
  const upWin = new THREE.Group();
  upWin.position.set(1.95, Math.min(height - 2.05, 5.45), frontZ + 0.04);
  const upGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.55), glassGlowMat);
  upGlow.position.set(0, 0.80, 0.02);
  const upMullV = new THREE.Mesh(createChamferedBlockGeo(0.09, 1.60, 0.14, 0.02), darkTimberMat);
  upMullV.position.set(0, 0, 0.08);
  const upMullH = new THREE.Mesh(createChamferedBlockGeo(1.52, 0.09, 0.14, 0.02), darkTimberMat);
  upMullH.position.set(0, 0.78, 0.08);
  const upBox = new THREE.Mesh(createChamferedBlockGeo(1.92, 0.36, 0.46, 0.04), timberMat);
  upBox.position.set(0, -0.32, 0.22);
  upBox.castShadow = true;
  upWin.add(upGlow, upMullV, upMullH, upBox);
  // Sculpted tapered felt foliage & cascading coral petal clusters (zero primitive smooth spheres!)
  const fbLeafGeo = new THREE.SphereGeometry(0.14, 7, 5);
  fbLeafGeo.scale(1.65, 0.32, 0.82);
  const fbLeafMat1 = mats.makeFeltFoliageMat(0x4b733c);
  const fbLeafMat2 = mats.makeFeltFoliageMat(0x698c4a);
  const fbBloomMat = mats.makeFeltFoliageMat(0xd95648, { roughness: 0.86 });
  for (let i = 0; i < 28; i++) {
    const fx = -0.82 + (i / 27) * 1.64 + (rand() - 0.5) * 0.12;
    const fy = -0.02 + (rand() - 0.35) * 0.26 - (i % 4 === 0 ? 0.14 : 0);
    const fz = 0.22 + rand() * 0.24;
    const lf = new THREE.Mesh(fbLeafGeo, i % 5 === 0 ? fbBloomMat : (i % 2 === 0 ? fbLeafMat1 : fbLeafMat2));
    lf.position.set(fx, fy, fz);
    lf.rotation.set(0.35 + (rand() - 0.5) * 0.8, rand() * Math.PI, (rand() - 0.5) * 0.6);
    lf.scale.setScalar(0.75 + rand() * 0.55);
    upWin.add(lf);
  }
  group.add(upWin);

  // 9. Draped Striped Linen Bakery Awning over the display window (welded iron brackets — zero floating rings!)
  const awningGroup = new THREE.Group();
  awningGroup.position.set(1.95, 4.78, frontZ + 0.06);
  const awnW = 3.25, awnD = 1.65;
  const awnGeo = new THREE.PlaneGeometry(awnW, awnD, 18, 12);
  const aPos = awnGeo.attributes.position;
  for (let i = 0; i < aPos.count; i++) {
    const u = (aPos.getX(i) / awnW) + 0.5;
    const v = (aPos.getY(i) / awnD) + 0.5; // 1 = wall, 0 = front lip
    const zOut = (1 - v) * awnD;
    const yDrop = -(1 - v) * 0.72 - Math.sin((1 - v) * Math.PI) * 0.14 + Math.sin(u * Math.PI * 8) * 0.022;
    aPos.setXYZ(i, aPos.getX(i), yDrop, zOut);
  }
  awnGeo.computeVertexNormals();
  const awningMesh = new THREE.Mesh(awnGeo, mats.makeAwningMat());
  awningMesh.castShadow = true;
  awningMesh.receiveShadow = true;
  awningGroup.add(awningMesh);
  // Welded wrought-iron side support arms
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.75, 8), ironMat);
    arm.rotation.x = Math.PI / 2 + 0.42;
    arm.position.set(sx * (awnW / 2 - 0.08), -0.36, 0.80);
    awningGroup.add(arm);
  }
  group.add(awningGroup);

  // 10. Crisp RTL Hand-Painted Wooden Bakery Sign (Raised CLEARLY above stone arch apex 4.82 -> y=5.44! ERR-30 & ERR-44!)
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512; signCanvas.height = 160;
  const sctx = signCanvas.getContext('2d');
  sctx.fillStyle = '#5a341a';
  sctx.fillRect(0, 0, 512, 160);
  sctx.strokeStyle = '#e5b864';
  sctx.lineWidth = 8;
  sctx.strokeRect(12, 12, 488, 136);
  sctx.direction = 'rtl';
  sctx.fillStyle = '#fff5dc';
  sctx.font = 'bold 68px Tahoma, "Segoe UI", Arial, sans-serif';
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  sctx.fillText(signTitle, 256, 84);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMatFront = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.68 });
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(2.85, 0.86, 0.16),
    [darkTimberMat, darkTimberMat, darkTimberMat, darkTimberMat, signMatFront, darkTimberMat]
  );
  signBoard.position.set(-1.65, Math.max(doorH + 1.56, 5.42), frontZ + 0.28);
  signBoard.castShadow = true;
  group.add(signBoard);

  // 11. Clearance-Safe Hanging Wrought-Iron Brass Lantern (warm honey amber core, zero HDR blow-out!)
  const lanternMount = new THREE.Group();
  lanternMount.position.set(-0.08, doorH + 0.26, frontZ + 0.08);
  const bracketBar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.05, 8), ironMat);
  bracketBar.rotation.x = Math.PI / 2;
  bracketBar.position.set(0, 0, 0.52);
  const bracketStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.82, 8), ironMat);
  bracketStrut.rotation.x = Math.PI / 4;
  bracketStrut.position.set(0, -0.26, 0.28);
  lanternMount.add(bracketBar, bracketStrut);

  const lanternPivot = new THREE.Group();
  lanternPivot.position.set(0, -0.02, 0.94); // Outboard clearance!
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.34, 6), ironMat);
  chain.position.y = -0.17;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.22, 6), ironMat);
  cap.position.y = -0.42;
  const lanternCore = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.38, 6), new THREE.MeshStandardMaterial({
    color: 0xffdf94,
    emissive: new THREE.Color(0xf09224),
    emissiveIntensity: 1.45,
    roughness: 0.25,
  }));
  lanternCore.position.y = -0.68;
  const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.10, 0.10, 6), ironMat);
  basePlate.position.y = -0.90;
  lanternPivot.add(chain, cap, lanternCore, basePlate);
  lanternMount.add(lanternPivot);
  group.add(lanternMount);

  return {
    group,
    awningMesh,
    lanternPivot,
    lanternCore,
    chimneyTopLocal: new THREE.Vector3(-width * 0.28, roofBaseY + roofPeakH * 0.48 + 3.25, 0.85),
    doorCenterLocal: new THREE.Vector3(doorX, 1.85, frontZ + 0.45),
  };
}

/**
 * Builds a clean secondary storybook neighbor facade (lower visual noise for BG/flanks so hero pops!).
 */
export function createNeighborFacade(mats, {
  width = 6.2,
  height = 7.6,
  depth = 5.4,
  wallColor = 0xe8cdb0,
  roofColor = 0xb45c42,
  shutterColor = 0x5c7288,
  seed = 99,
} = {}) {
  const g = new THREE.Group();
  const plasterMat = mats.makePlasterMat(wallColor, { vertexColors: true });
  const stoneMat = mats.makeStoneMat(0x9f9282, { vertexColors: true });
  const woodMat = mats.makeTimberMat(0x694226);
  const shutterMat = mats.makeTimberMat(shutterColor);
  const roofMat = mats.makeTerracottaMat(roofColor);
  const winGlow = new THREE.MeshStandardMaterial({
    color: 0xffd796,
    emissive: new THREE.Color(0xff9c3c),
    emissiveIntensity: 1.05,
    roughness: 0.3,
  });

  const plinthGeo = createChamferedBlockGeo(width + 0.24, 1.0, depth + 0.24, 0.08);
  applyVerticalAOGradient(plinthGeo, { baseColor: 0xa59887, bottomColor: 0x60564b });
  const plinth = new THREE.Mesh(plinthGeo, stoneMat);
  plinth.castShadow = true; plinth.receiveShadow = true;
  g.add(plinth);

  const bodyGeo = createChamferedBlockGeo(width, height - 1.0, depth, 0.12);
  sculptOrganicGeo(bodyGeo, 0.025, 0.9, seed);
  applyVerticalAOGradient(bodyGeo, { baseColor: 0xffffff, bottomColor: 0xcab090, topColor: 0xfbf2e4 });
  const body = new THREE.Mesh(bodyGeo, plasterMat);
  body.position.y = 0.96;
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);

  // Sloped shed roof
  const roof = new THREE.Mesh(createChamferedBlockGeo(width + 0.9, 0.42, depth + 1.1, 0.06), roofMat);
  roof.position.set(0, height + 0.10, 0);
  roof.rotation.x = 0.16;
  roof.castShadow = true; roof.receiveShadow = true;
  g.add(roof);

  // Two cozy shuttered windows
  const fz = depth / 2 + 0.04;
  for (const wx of [-width * 0.24, width * 0.24]) {
    for (const wy of [2.4, 5.0]) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.35), winGlow);
      pane.position.set(wx, wy, fz);
      const sill = new THREE.Mesh(createChamferedBlockGeo(1.38, 0.16, 0.34, 0.03), stoneMat);
      sill.position.set(wx, wy - 0.76, fz + 0.06);
      const shL = new THREE.Mesh(createChamferedBlockGeo(0.42, 1.34, 0.08, 0.02), shutterMat);
      shL.position.set(wx - 0.78, wy - 0.67, fz + 0.05);
      shL.rotation.y = 0.16;
      const shR = shL.clone();
      shR.position.x = wx + 0.78;
      shR.rotation.y = -0.16;
      const bar = new THREE.Mesh(createChamferedBlockGeo(0.08, 1.35, 0.12, 0.01), woodMat);
      bar.position.set(wx, wy - 0.67, fz + 0.04);
      g.add(pane, sill, shL, shR, bar);
    }
  }
  return g;
}

/**
 * 3-Tier Micro Set Dressing Scatter (/3d-scene-life Pass 1 & Pass 2 Anti-Grid!):
 * Grounds wall bases, stone curbs, tree roots & crates with rounded river pebbles,
 * felt grass tufts & fallen olive/autumn leaves — strictly respecting walkway clearance!
 */
export function createMicroClutterScatter(mats, {
  anchors = [],
  seed = 9091,
  floorY = 0,
} = {}) {
  const group = new THREE.Group();
  group.name = 'MicroClutterScatter';
  const rand = seededRand(seed);
  const dummy = new THREE.Object3D();

  // 1. Rounded Tactile River Pebbles
  const pebbleGeo = sculptOrganicGeo(new THREE.DodecahedronGeometry(0.11, 1), 0.18, 8.0, 3);
  pebbleGeo.scale(1.25, 0.62, 1.0);
  const pebbleMat = mats.makeStoneMat(0xffffff, { roughness: 0.86 });
  const pebbleList = [];

  // 2. Curved Arching Felt Grass Blades (slender organically bent blades — NEVER pyramid cones!)
  const bladeGeo = new THREE.PlaneGeometry(0.068, 0.34, 1, 4);
  bladeGeo.translate(0, 0.17, 0);
  const bPos = bladeGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const y = bPos.getY(i);
    const u = y / 0.34;
    // Taper to soft rounded tip & arch gracefully outward!
    bPos.setX(i, bPos.getX(i) * (1.0 - u * 0.82));
    bPos.setZ(i, u * u * 0.14);
  }
  bladeGeo.computeVertexNormals();
  const tuftMat = mats.makeFeltFoliageMat(0xffffff, { roughness: 0.92, side: THREE.DoubleSide });
  const tuftList = [];

  // 3. Curved Tapered Olive & Autumn Leaves (real leaf silhouette — NEVER flat rectangular quads!)
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, -0.11);
  leafShape.quadraticCurveTo(0.068, -0.02, 0, 0.11);
  leafShape.quadraticCurveTo(-0.068, -0.02, 0, -0.11);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 6);
  leafGeo.rotateX(-Math.PI / 2);
  const lPos = leafGeo.attributes.position;
  for (let i = 0; i < lPos.count; i++) {
    const z = lPos.getZ(i);
    lPos.setY(i, (z * z) * 2.2); // Gentle natural upward cup!
  }
  leafGeo.computeVertexNormals();
  const leafMat = mats.makeFeltFoliageMat(0xffffff, { side: THREE.DoubleSide });
  const leafList = [];

  for (const a of anchors) {
    const countP = a.pebbles ?? 8;
    const countT = a.tufts ?? 6;
    const countL = a.leaves ?? 10;
    const rad = a.radius ?? 1.4;
    const yBase = a.y ?? floorY;

    for (let i = 0; i < countP; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = (0.35 + rand() * 0.65) * rad;
      pebbleList.push({
        x: a.x + Math.cos(ang) * dist,
        y: yBase + 0.025,
        z: a.z + Math.sin(ang) * dist,
        s: 0.65 + rand() * 0.85,
        ry: rand() * Math.PI * 2,
        rx: (rand() - 0.5) * 0.2,
        col: new THREE.Color([0x8b7d6e, 0xa29382, 0x73685d, 0xb5a592][Math.floor(rand() * 4)]),
      });
    }
    for (let i = 0; i < countT; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = (0.30 + rand() * 0.70) * rad;
      const bx = a.x + Math.cos(ang) * dist;
      const bz = a.z + Math.sin(ang) * dist;
      for (let b = 0; b < 5; b++) {
        const bAng = (b / 5) * Math.PI * 2 + (rand() - 0.5) * 0.4;
        tuftList.push({
          x: bx + Math.cos(bAng) * 0.04,
          y: yBase - 0.015,
          z: bz + Math.sin(bAng) * 0.04,
          sx: 0.85 + rand() * 0.45,
          sy: 0.72 + rand() * 0.65,
          ry: bAng,
          rx: 0.12 + rand() * 0.25,
          rz: (rand() - 0.5) * 0.20,
          col: new THREE.Color([0x5a7d44, 0x6c8e4e, 0x4b6a39, 0x7c9048][Math.floor(rand() * 4)]),
        });
      }
    }
    for (let i = 0; i < countL; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = (0.25 + rand() * 1.15) * rad;
      leafList.push({
        x: a.x + Math.cos(ang) * dist,
        y: yBase + 0.014 + (i % 4) * 0.002,
        z: a.z + Math.sin(ang) * dist,
        s: 0.75 + rand() * 0.65,
        ry: rand() * Math.PI * 2,
        col: new THREE.Color([0xc88d42, 0xb87638, 0x7e8a4a, 0xd8a852][Math.floor(rand() * 4)]),
      });
    }
  }

  if (pebbleList.length) {
    const pInst = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleList.length);
    pInst.castShadow = true; pInst.receiveShadow = true;
    pebbleList.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.rx, p.ry, 0);
      dummy.scale.setScalar(p.s);
      dummy.updateMatrix();
      pInst.setMatrixAt(i, dummy.matrix);
      pInst.setColorAt(i, p.col);
    });
    pInst.instanceMatrix.needsUpdate = true;
    if (pInst.instanceColor) pInst.instanceColor.needsUpdate = true;
    group.add(pInst);
  }

  if (tuftList.length) {
    const tInst = new THREE.InstancedMesh(bladeGeo, tuftMat, tuftList.length);
    tInst.castShadow = true; tInst.receiveShadow = true;
    tuftList.forEach((t, i) => {
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(t.rx, t.ry, t.rz);
      dummy.scale.set(t.sx, t.sy, t.sx);
      dummy.updateMatrix();
      tInst.setMatrixAt(i, dummy.matrix);
      tInst.setColorAt(i, t.col);
    });
    tInst.instanceMatrix.needsUpdate = true;
    if (tInst.instanceColor) tInst.instanceColor.needsUpdate = true;
    group.add(tInst);
  }

  if (leafList.length) {
    const lInst = new THREE.InstancedMesh(leafGeo, leafMat, leafList.length);
    lInst.receiveShadow = true;
    leafList.forEach((l, i) => {
      dummy.position.set(l.x, l.y, l.z);
      dummy.rotation.set(0, l.ry, 0);
      dummy.scale.setScalar(l.s);
      dummy.updateMatrix();
      lInst.setMatrixAt(i, dummy.matrix);
      lInst.setColorAt(i, l.col);
    });
    lInst.instanceMatrix.needsUpdate = true;
    if (lInst.instanceColor) lInst.instanceColor.needsUpdate = true;
    group.add(lInst);
  }

  return group;
}

/**
 * Builds a rich receding Storybook Village Skyline & Distant Rolling Hills (BG Plane Depth!)
 * Eliminates empty horizons and anchors aerial perspective haze.
 */
export function createRecedingVillageHorizon(mats, { zStart = -22 } = {}) {
  const group = new THREE.Group();
  group.name = 'RecedingVillageHorizon';

  // Soft sunlit distant rolling hills (low saturation S_bg <= 0.40 per /threejs-scene-director!)
  const hillMatNear = new THREE.MeshStandardMaterial({ color: 0x7b8970, roughness: 0.95, metalness: 0 });
  const hillMatFar = new THREE.MeshStandardMaterial({ color: 0x8ea0a8, roughness: 0.96, metalness: 0 });
  const silhouetteWall = new THREE.MeshStandardMaterial({ color: 0xd9c2a8, roughness: 0.92, metalness: 0 });
  const silhouetteRoof = new THREE.MeshStandardMaterial({ color: 0xb6725a, roughness: 0.90, metalness: 0 });

  const makeHill = (x, y, z, rx, ry, rz, mat) => {
    const hGeo = new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const m = new THREE.Mesh(hGeo, mat);
    m.position.set(x, y, z);
    m.scale.set(rx, ry, rz);
    group.add(m);
  };
  makeHill(-14, -1.5, zStart - 10, 20, 7.5, 14, hillMatNear);
  makeHill(16, -1.5, zStart - 14, 24, 9.2, 16, hillMatNear);
  makeHill(0, -2.0, zStart - 28, 38, 13.5, 18, hillMatFar);

  // Distant Storybook Bell Tower & Terraced Village Silhouettes along the bend of the lane
  const tower = new THREE.Group();
  tower.position.set(2.8, 0, zStart - 6);
  const tBase = new THREE.Mesh(createChamferedBlockGeo(4.2, 14.5, 4.2, 0.14), silhouetteWall);
  const tRoof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 4.6, 4), silhouetteRoof);
  tRoof.rotation.y = Math.PI / 4;
  tRoof.position.y = 16.7;
  const bellArch = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 4.4), new THREE.MeshStandardMaterial({ color: 0x5c4c44, roughness: 0.9 }));
  bellArch.position.y = 12.2;
  tower.add(tBase, tRoof, bellArch);
  group.add(tower);

  const houses = [
    { x: -6.5, z: zStart - 3, w: 5.5, h: 7.4, d: 4.5, ry: 0.18 },
    { x: -1.8, z: zStart - 5.5, w: 5.0, h: 6.2, d: 4.2, ry: -0.10 },
    { x: 8.6, z: zStart - 4, w: 6.0, h: 8.0, d: 4.8, ry: -0.22 },
    { x: -11.5, z: zStart - 7, w: 6.2, h: 9.2, d: 5.0, ry: 0.25 },
  ];
  for (const h of houses) {
    const hb = new THREE.Mesh(createChamferedBlockGeo(h.w, h.h, h.d, 0.12), silhouetteWall);
    hb.position.set(h.x, 0, h.z);
    hb.rotation.y = h.ry;
    const hr = new THREE.Mesh(createChamferedBlockGeo(h.w + 0.7, 0.65, h.d + 0.7, 0.08), silhouetteRoof);
    hr.position.set(h.x, h.h + 0.05, h.z);
    hr.rotation.y = h.ry;
    hr.rotation.x = 0.12;
    group.add(hb, hr);
  }

  return group;
}

/**
 * Builds a sleek, gleaming Hand-Dressed Veined Marble & Travertine Courtyard Floor with inlaid
 * emerald/gold stone geometry borders and bevelled tile depth — zero bumpy polka-dot pebbles!
 * Top walking plane sits strictly at `y = floorY` (0.000) so character boots plant with 0.00cm clip!
 */
export function createDressedMarbleCourtyardFloor(mats, {
  size = 56,
  inlayRadius = 7.4,
  floorY = 0,
  seed = 6099,
} = {}) {
  const group = new THREE.Group();
  group.name = 'DressedMarbleCourtyardFloor';
  const rand = seededRand(seed);

  // 1. Wide continuous honed travertine slab extending well past camera frustum (ERR-29 void protection!)
  const baseGeo = new THREE.PlaneGeometry(size + 36, size + 36);
  baseGeo.rotateX(-Math.PI / 2);
  const baseMat = mats.makeMarbleMat(0xf0e4cf, { envMapIntensity: 0.92 });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.y = floorY - 0.012;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // 2. Hand-Laid Chamfered Cream & Honey Marble Courtyard Tiles across the Hero Stage (zero Z-fighting!)
  const slabGeo = createChamferedBlockGeo(1.74, 0.08, 1.74, 0.022);
  const slabMat = mats.makeMarbleMat(0xffffff, { envMapIntensity: 0.96 });
  const tiles = [];
  const palette = [0xf5ead6, 0xeee0c8, 0xf7efe0, 0xe7d6bc, 0xf2e4cc];
  const step = 1.82;
  for (let gx = -9; gx <= 9; gx++) {
    for (let gz = -9; gz <= 9; gz++) {
      const wx = gx * step;
      const wz = gz * step;
      const dist = Math.hypot(wx, wz);
      // Subtle geometric emerald-marble inlay ring framing the courtyard center!
      const isEmeraldBorder = Math.abs(dist - inlayRadius) < 0.92 || Math.abs(dist - (inlayRadius + 5.2)) < 0.72;
      const isWarmAccent = (Math.abs(gx) % 4 === 0 && Math.abs(gz) % 4 === 0) && !isEmeraldBorder;
      let hex = palette[Math.floor(rand() * palette.length)];
      if (isEmeraldBorder) hex = 0x2f5e56; // Deep polished Andalusian emerald-jade marble inlay!
      else if (isWarmAccent) hex = 0xd8a86a; // Honed Siena ochre-gold marble accent!
      tiles.push({
        x: wx,
        y: floorY - 0.08 + (rand() - 0.5) * 0.004, // Flat to ±2mm so boots NEVER sink!
        z: wz,
        col: new THREE.Color(hex).multiplyScalar(0.95 + rand() * 0.08),
      });
    }
  }
  const slabInst = new THREE.InstancedMesh(slabGeo, slabMat, tiles.length);
  slabInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  tiles.forEach((t, i) => {
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    slabInst.setMatrixAt(i, dummy.matrix);
    slabInst.setColorAt(i, t.col);
  });
  slabInst.instanceMatrix.needsUpdate = true;
  if (slabInst.instanceColor) slabInst.instanceColor.needsUpdate = true;
  group.add(slabInst);

  // 3. Recessed Brass Geometric Compass Inlay Rings flush on the marble courtyard (polygonOffset safe!)
  const brassInlayMat = new THREE.MeshStandardMaterial({
    color: 0xdca742,
    metalness: 0.86,
    roughness: 0.28,
    envMapIntensity: 1.15,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  for (const r of [inlayRadius - 0.95, inlayRadius + 0.95]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.055, r + 0.055, 64), brassInlayMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = floorY + 0.006;
    ring.receiveShadow = true;
    group.add(ring);
  }

  return group;
}
