/**
 * hybridAssetKit.js — Felt-on-Bricks Studio v5.0 Pass 2 Museum-Grade Hybrid Engine
 *
 * Seamlessly fuses 60% Glossy Interlocking Toy-Brick Architecture (StrictBrickBuilder, Overlaps: 0)
 * with 40% High-Craft Sculpted PBR .glb Assets & Organic Miniatures:
 *  - Paired 512x512 Procedural PBR Normal/Roughness/Albedo maps (wood, matte bark, terracotta,
 *    burlap, citrus dimples, braided hemp, striped linen, water waves)
 *  - Sculta .glb loader with baked COLOR_0 vertex AO + rich Contact AO grounding decals
 *  - Smooth botanical Olive Tree canopy (indexed inner volume + 1,400 instanced olive leaf sprigs!)
 *  - Multi-layer continuous rippled physical harbor water + waterline meniscus foam
 *  - Helically wrapped catenary mooring rope around brick bollards + dockside rope coil
 *  - Deep catenary draped striped linen awning with scalloped gold-trimmed valance
 *  - Cascading bougainvillea balcony planters, overhead market bunting, timber dock pilings,
 *    carved hanging shop sign, sculpted planter soil mound
 *  - Painterly 2048x1024 Mediterranean Cloud Skybox + bold feathered Volumetric Sun Shafts
 */

import * as THREE from 'three';

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function heightCanvasToNormalTexture(heightCanvas, strength = 2.6, repeatX = 1, repeatY = 1) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d');
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d');
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nx = -dX;
      const ny = -dY;
      const nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);

  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

function makeCanvasTex(canvas, { repeatX = 1, repeatY = 1, srgb = false } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHybridPBRTextures() {
  const size = 512;

  // 1. Weathered Oak / Cedar Wood Grain
  const woodH = document.createElement('canvas');
  woodH.width = size; woodH.height = size;
  const wCtx = woodH.getContext('2d');
  const wRand = seededRand(101);
  wCtx.fillStyle = '#808080';
  wCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 460; i++) {
    const y = wRand() * size;
    const thick = 1 + wRand() * 3.4;
    const v = 90 + Math.floor(wRand() * 88);
    wCtx.strokeStyle = `rgba(${v},${v},${v},0.48)`;
    wCtx.lineWidth = thick;
    wCtx.beginPath();
    wCtx.moveTo(0, y);
    const wave = (wRand() - 0.5) * 12;
    wCtx.bezierCurveTo(size * 0.33, y + wave, size * 0.66, y - wave, size, y);
    wCtx.stroke();
  }
  wCtx.strokeStyle = 'rgba(24,24,24,0.65)';
  wCtx.lineWidth = 3;
  for (let p = 1; p <= 4; p++) {
    wCtx.beginPath();
    wCtx.moveTo(0, (p * size) / 4);
    wCtx.lineTo(size, (p * size) / 4);
    wCtx.stroke();
  }
  const woodNormal = heightCanvasToNormalTexture(woodH, 2.2, 2.2, 2.2);

  // 2. Gnarled Matte Olive Bark (vertical organic fissures — NOT horizontal rings!)
  const barkH = document.createElement('canvas');
  barkH.width = size; barkH.height = size;
  const bCtx = barkH.getContext('2d');
  const bRand = seededRand(202);
  bCtx.fillStyle = '#7c7c7c';
  bCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 720; i++) {
    const x = bRand() * size;
    const y = bRand() * size;
    const len = 45 + bRand() * 140;
    const v = bRand() > 0.45 ? 160 + Math.floor(bRand() * 65) : 30 + Math.floor(bRand() * 55);
    bCtx.strokeStyle = `rgba(${v},${v},${v},0.52)`;
    bCtx.lineWidth = 2 + bRand() * 5.5;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.quadraticCurveTo(x + (bRand() - 0.5) * 20, y + len * 0.5, x + (bRand() - 0.5) * 14, y + len);
    bCtx.stroke();
  }
  const barkNormal = heightCanvasToNormalTexture(barkH, 2.8, 2.5, 2.5);

  // 3. Hand-Thrown Terracotta Clay
  const clayH = document.createElement('canvas');
  clayH.width = size; clayH.height = size;
  const cCtx = clayH.getContext('2d');
  const cRand = seededRand(303);
  cCtx.fillStyle = '#848484';
  cCtx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 3) {
    const v = 114 + Math.floor(Math.sin(y * 0.24) * 18 + (cRand() - 0.5) * 22);
    cCtx.fillStyle = `rgb(${v},${v},${v})`;
    cCtx.fillRect(0, y, size, 3);
  }
  for (let i = 0; i < 2800; i++) {
    const v = 70 + Math.floor(cRand() * 110);
    cCtx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    cCtx.fillRect(cRand() * size, cRand() * size, 2, 2);
  }
  const terracottaNormal = heightCanvasToNormalTexture(clayH, 1.9, 2.0, 2.0);

  // 4. Woven Reed Basketry & Burlap Cross-Hatch
  const wovH = document.createElement('canvas');
  wovH.width = size; wovH.height = size;
  const vCtx = wovH.getContext('2d');
  vCtx.fillStyle = '#404040';
  vCtx.fillRect(0, 0, size, size);
  const cell = 32;
  for (let gy = 0; gy < size; gy += cell) {
    for (let gx = 0; gx < size; gx += cell) {
      const horiz = ((gx / cell + gy / cell) % 2) === 0;
      const grad = horiz
        ? vCtx.createLinearGradient(gx, gy, gx + cell, gy)
        : vCtx.createLinearGradient(gx, gy, gx, gy + cell);
      grad.addColorStop(0, '#555');
      grad.addColorStop(0.5, '#e8e8e8');
      grad.addColorStop(1, '#555');
      vCtx.fillStyle = grad;
      vCtx.fillRect(gx + 2, gy + 2, cell - 4, cell - 4);
    }
  }
  const wovenNormal = heightCanvasToNormalTexture(wovH, 3.2, 3.5, 3.5);
  const burlapNormal = heightCanvasToNormalTexture(wovH, 2.4, 7.0, 7.0);

  // 5. Braided Diagonal Hemp Rope Twist Normal
  const ropeH = document.createElement('canvas');
  ropeH.width = 256; ropeH.height = 256;
  const rCtx = ropeH.getContext('2d');
  rCtx.fillStyle = '#505050';
  rCtx.fillRect(0, 0, 256, 256);
  for (let i = -256; i < 512; i += 24) {
    const g = rCtx.createLinearGradient(i, 0, i + 24, 24);
    g.addColorStop(0, '#3a3a3a');
    g.addColorStop(0.5, '#ebebeb');
    g.addColorStop(1, '#3a3a3a');
    rCtx.strokeStyle = g;
    rCtx.lineWidth = 18;
    rCtx.beginPath();
    rCtx.moveTo(i, 0);
    rCtx.lineTo(i + 256, 256);
    rCtx.stroke();
  }
  const ropeNormal = heightCanvasToNormalTexture(ropeH, 3.4, 14, 2);

  // 6. Citrus Rind Dimples (kills smooth plastic marble look on oranges/lemons!)
  const citH = document.createElement('canvas');
  citH.width = 256; citH.height = 256;
  const ciCtx = citH.getContext('2d');
  const ciRand = seededRand(414);
  ciCtx.fillStyle = '#9a9a9a';
  ciCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    const x = ciRand() * 256;
    const y = ciRand() * 256;
    const r = 1.6 + ciRand() * 2.2;
    ciCtx.fillStyle = 'rgba(42,42,42,0.75)';
    ciCtx.beginPath();
    ciCtx.arc(x, y, r, 0, Math.PI * 2);
    ciCtx.fill();
  }
  const citrusNormal = heightCanvasToNormalTexture(citH, 2.4, 3, 3);

  // 7. Granular Spice Texture (paprika/saffron/turmeric crumbs!)
  const spH = document.createElement('canvas');
  spH.width = 256; spH.height = 256;
  const spCtx = spH.getContext('2d');
  const spRand = seededRand(519);
  spCtx.fillStyle = '#808080';
  spCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5500; i++) {
    const v = 35 + Math.floor(spRand() * 195);
    spCtx.fillStyle = `rgb(${v},${v},${v})`;
    spCtx.fillRect(spRand() * 256, spRand() * 256, 2 + spRand() * 2, 2 + spRand() * 2);
  }
  const spiceNormal = heightCanvasToNormalTexture(spH, 3.6, 5, 5);

  // 8. Striped Mediterranean Linen Market Awning (rich warm terracotta + cream + woven ochre thread)
  const clothA = document.createElement('canvas');
  clothA.width = size; clothA.height = size;
  const aCtx = clothA.getContext('2d');
  const clothH = document.createElement('canvas');
  clothH.width = size; clothH.height = size;
  const ahCtx = clothH.getContext('2d');
  const stripes = 8;
  const sw = size / stripes;
  for (let i = 0; i < stripes; i++) {
    const isRed = i % 2 === 0;
    aCtx.fillStyle = isRed ? '#a83422' : '#ecdcc0';
    aCtx.fillRect(i * sw, 0, sw, size);
    if (!isRed) {
      aCtx.fillStyle = '#c88d3a';
      aCtx.fillRect(i * sw + sw * 0.44, 0, sw * 0.12, size);
    }
    ahCtx.fillStyle = '#929292';
    ahCtx.fillRect(i * sw, 0, sw, size);
    ahCtx.fillStyle = '#484848';
    ahCtx.fillRect(i * sw, 0, 3, size);
  }
  const lRand = seededRand(505);
  for (let i = 0; i < 5000; i++) {
    const x = lRand() * size;
    const y = lRand() * size;
    aCtx.fillStyle = lRand() > 0.5 ? 'rgba(255,248,234,0.09)' : 'rgba(55,28,14,0.08)';
    aCtx.fillRect(x, y, 8, 1.5);
    ahCtx.fillStyle = lRand() > 0.5 ? 'rgba(220,220,220,0.25)' : 'rgba(65,65,65,0.25)';
    ahCtx.fillRect(x, y, 6, 1.5);
  }
  const linenAlbedo = makeCanvasTex(clothA, { repeatX: 1.5, repeatY: 1, srgb: true });
  const linenNormal = heightCanvasToNormalTexture(clothH, 2.1, 1.5, 1);

  // 9. Hammered Antique Brass micro-dimples
  const brH = document.createElement('canvas');
  brH.width = 256; brH.height = 256;
  const brCtx = brH.getContext('2d');
  const brRand = seededRand(707);
  brCtx.fillStyle = '#808080';
  brCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 240; i++) {
    const x = brRand() * 256;
    const y = brRand() * 256;
    const r = 4 + brRand() * 10;
    const g = brCtx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, '#5a5a5a');
    g.addColorStop(1, 'rgba(128,128,128,0)');
    brCtx.fillStyle = g;
    brCtx.beginPath();
    brCtx.arc(x, y, r, 0, Math.PI * 2);
    brCtx.fill();
  }
  const brassNormal = heightCanvasToNormalTexture(brH, 1.3, 2, 2);

  // 10. Multi-Frequency Rippled Harbor Water Wave Normal Map (seamless 512x512!)
  const watH = document.createElement('canvas');
  watH.width = size; watH.height = size;
  const waCtx = watH.getContext('2d');
  const waImg = waCtx.createImageData(size, size);
  const wd = waImg.data;
  for (let y = 0; y < size; y++) {
    const v = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const hVal =
        0.5 +
        0.16 * Math.sin(u * 4 + v * 2) +
        0.13 * Math.cos(u * 3 - v * 5) +
        0.09 * Math.sin(u * 9 + v * 7) +
        0.06 * Math.cos(u * 13 - v * 11) +
        0.04 * Math.sin(u * 19 + v * 15);
      const b = Math.max(0, Math.min(255, Math.round(hVal * 255)));
      const idx = (y * size + x) * 4;
      wd[idx] = b; wd[idx + 1] = b; wd[idx + 2] = b; wd[idx + 3] = 255;
    }
  }
  waCtx.putImageData(waImg, 0, 0);
  const waterWaveNormal = heightCanvasToNormalTexture(watH, 2.2, 4.5, 8.5);

  return {
    woodNormal,
    barkNormal,
    terracottaNormal,
    wovenNormal,
    burlapNormal,
    ropeNormal,
    citrusNormal,
    spiceNormal,
    linenAlbedo,
    linenNormal,
    brassNormal,
    waterWaveNormal,
  };
}

/**
 * Harmonizes Sculta/Blender .glb PBR materials to share miniature diorama craft quality.
 */
export function harmonizeGLBMaterials(root, pbr, { envMapIntensity = 0.68 } = {}) {
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;

    const oldMat = obj.material;
    const matName = (oldMat?.name || obj.name || '').toLowerCase();
    const hasVertexColor = !!obj.geometry?.attributes?.color;
    const baseColor = oldMat?.color ? oldMat.color.clone() : new THREE.Color(0xffffff);

    if (matName.includes('glow') || (oldMat?.emissive && oldMat.emissive.r + oldMat.emissive.g + oldMat.emissive.b > 0.15)) {
      obj.material = new THREE.MeshPhysicalMaterial({
        color: baseColor,
        emissive: oldMat?.emissive ? oldMat.emissive.clone() : new THREE.Color(0xffaa38),
        emissiveIntensity: 1.55,
        roughness: 0.22,
        metalness: 0.0,
        clearcoat: 0.65,
        envMapIntensity: 0.8,
      });
      obj.castShadow = false;
      return;
    }

    const matOpts = {
      color: baseColor,
      vertexColors: hasVertexColor,
      roughness: oldMat?.roughness ?? 0.70,
      metalness: oldMat?.metalness ?? 0.0,
      envMapIntensity,
    };

    if (matName.includes('bark') || matName.includes('olive')) {
      matOpts.normalMap = pbr.barkNormal;
      matOpts.normalScale = new THREE.Vector2(0.82, 0.82);
      matOpts.roughness = 0.95;
      matOpts.clearcoat = 0.0;
      matOpts.envMapIntensity = 0.30;
    } else if (matName.includes('wood') || matName.includes('oak') || matName.includes('cedar') || matName.includes('carved') || matName.includes('bowl')) {
      matOpts.normalMap = pbr.woodNormal;
      matOpts.normalScale = new THREE.Vector2(0.62, 0.62);
      matOpts.roughness = 0.72;
      matOpts.clearcoat = 0.14;
      matOpts.clearcoatRoughness = 0.50;
    } else if (matName.includes('clay')) {
      matOpts.normalMap = pbr.terracottaNormal;
      matOpts.normalScale = new THREE.Vector2(0.62, 0.62);
      matOpts.roughness = 0.78;
      matOpts.clearcoat = 0.08;
    } else if (matName.includes('glaze') || matName.includes('teal_trim')) {
      matOpts.normalMap = pbr.terracottaNormal;
      matOpts.normalScale = new THREE.Vector2(0.18, 0.18);
      matOpts.roughness = 0.24;
      matOpts.clearcoat = 0.82;
      matOpts.clearcoatRoughness = 0.12;
      matOpts.envMapIntensity = 0.92;
    } else if (matName.includes('burlap') || matName.includes('woven_rug')) {
      matOpts.normalMap = pbr.burlapNormal;
      matOpts.normalScale = new THREE.Vector2(0.85, 0.85);
      matOpts.roughness = 0.94;
      matOpts.sheen = 0.25;
      matOpts.envMapIntensity = 0.35;
    } else if (matName.includes('woven')) {
      matOpts.normalMap = pbr.wovenNormal;
      matOpts.normalScale = new THREE.Vector2(0.80, 0.80);
      matOpts.roughness = 0.88;
      matOpts.envMapIntensity = 0.42;
    } else if (matName.includes('hemp')) {
      matOpts.normalMap = pbr.ropeNormal;
      matOpts.normalScale = new THREE.Vector2(0.85, 0.85);
      matOpts.roughness = 0.92;
      matOpts.envMapIntensity = 0.35;
    } else if (matName.includes('linen')) {
      matOpts.normalMap = pbr.linenNormal;
      matOpts.normalScale = new THREE.Vector2(0.45, 0.45);
      matOpts.roughness = 0.90;
      matOpts.sheen = 0.35;
      matOpts.sheenRoughness = 0.85;
    } else if (matName.includes('brass')) {
      matOpts.normalMap = pbr.brassNormal;
      matOpts.normalScale = new THREE.Vector2(0.32, 0.32);
      matOpts.metalness = 0.84;
      matOpts.roughness = 0.26;
      matOpts.clearcoat = 0.45;
      matOpts.envMapIntensity = 1.15;
    } else if (matName.includes('iron')) {
      matOpts.normalMap = pbr.brassNormal;
      matOpts.normalScale = new THREE.Vector2(0.45, 0.45);
      matOpts.metalness = 0.78;
      matOpts.roughness = 0.44;
      matOpts.envMapIntensity = 0.85;
    } else if (matName.includes('citrus')) {
      matOpts.normalMap = pbr.citrusNormal;
      matOpts.normalScale = new THREE.Vector2(0.75, 0.75);
      matOpts.roughness = 0.58;
      matOpts.clearcoat = 0.15;
      matOpts.clearcoatRoughness = 0.48;
      matOpts.envMapIntensity = 0.50;
    } else if (matName.includes('leaf')) {
      matOpts.roughness = 0.56;
      matOpts.sheen = 0.35;
      matOpts.envMapIntensity = 0.45;
    } else if (matName.includes('spice')) {
      matOpts.normalMap = pbr.spiceNormal;
      matOpts.normalScale = new THREE.Vector2(0.95, 0.95);
      matOpts.roughness = 0.96;
      matOpts.envMapIntensity = 0.25;
    }

    obj.material = new THREE.MeshPhysicalMaterial(matOpts);
  });
}

let _sharedContactAOTex = null;
function getContactAOTexture() {
  if (_sharedContactAOTex) return _sharedContactAOTex;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 16, 128, 128, 126);
  g.addColorStop(0.0, 'rgba(12, 8, 5, 0.96)');
  g.addColorStop(0.44, 'rgba(16, 11, 7, 0.74)');
  g.addColorStop(0.74, 'rgba(20, 14, 9, 0.28)');
  g.addColorStop(1.0, 'rgba(20, 14, 9, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  _sharedContactAOTex = new THREE.CanvasTexture(c);
  return _sharedContactAOTex;
}

export function createContactAODecal(width, depth, opacity = 0.80) {
  const mat = new THREE.MeshBasicMaterial({
    map: getContactAOTexture(),
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 3;
  mesh.name = 'ContactAODecal';
  return mesh;
}

/**
 * Loads a Sculta/Blender .glb hero prop, grounds bottom to y=0,
 * optionally pins rear back-face to z=0 (`anchorZ: 'back'` for wall-mounted brackets!),
 * harmonizes PBR textures, and attaches a grounded Contact AO shadow decal.
 */
export async function loadHybridGLB(loader, url, pbr, opts = {}) {
  const {
    position = [0, 0, 0],
    rotationY = 0,
    rotationX = 0,
    rotationZ = 0,
    scale = 1.0,
    anchorZ = 'center', // 'center' | 'back' (maxZ -> 0, extends along -Z -> +X when rotY=-PI/2)
    contactAO = true,
    contactAOOpacity = 0.78,
    contactAOScale = 1.24,
    name = 'HybridGLB',
    envMapIntensity = 0.68,
  } = opts;

  const gltf = await loader.loadAsync(url);
  const wrapper = new THREE.Group();
  wrapper.name = name;

  const model = gltf.scene;
  harmonizeGLBMaterials(model, pbr, { envMapIntensity });

  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const zOff = anchorZ === 'back' ? -box.max.z : -center.z;
  model.position.set(-center.x, -box.min.y, zOff);

  const pivotGroup = new THREE.Group();
  pivotGroup.add(model);
  pivotGroup.scale.setScalar(scale);
  wrapper.add(pivotGroup);

  if (contactAO) {
    const aoW = Math.max(0.85, size.x * scale * contactAOScale);
    const aoD = Math.max(0.85, size.z * scale * contactAOScale);
    const ao = createContactAODecal(aoW, aoD, contactAOOpacity);
    ao.position.y = 0.018;
    wrapper.add(ao);
  }

  wrapper.position.set(position[0], position[1], position[2]);
  wrapper.rotation.set(rotationX, rotationY, rotationZ);
  return { group: wrapper, model, rawSize: size };
}

export function createArchitecturalBaseAO(length, depth = 1.55, opacity = 0.54) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0.0, 'rgba(14, 9, 6, 0.94)');
  g.addColorStop(0.38, 'rgba(16, 11, 7, 0.54)');
  g.addColorStop(1.0, 'rgba(16, 11, 7, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 128);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(length, depth), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 3;
  mesh.name = 'ArchBaseAO';
  return mesh;
}

/**
 * Draped Striped Mediterranean Linen Awning with DEEP organic catenary sag,
 * scalloped cloth valance, and ornate wrought-iron wall cantilever brackets (NO awkward cart-blocking poles!).
 */
export function createDrapedClothAwning(pbr, {
  width = 5.4,
  projection = 3.1,
  dropY = 1.15,
  frontHeight = 3.55,
  sag = 0.36,
} = {}) {
  const group = new THREE.Group();
  group.name = 'DrapedClothAwning';

  const clothMat = new THREE.MeshPhysicalMaterial({
    map: pbr.linenAlbedo,
    normalMap: pbr.linenNormal,
    normalScale: new THREE.Vector2(0.68, 0.68),
    roughness: 0.90,
    metalness: 0.0,
    sheen: 0.45,
    sheenColor: new THREE.Color(0xffe9c8),
    sheenRoughness: 0.82,
    side: THREE.DoubleSide,
    envMapIntensity: 0.38,
  });

  // Main sloped draped cloth canopy with deep multi-bay catenary fabric sag
  const canopyGeo = new THREE.PlaneGeometry(width, projection, 36, 18);
  canopyGeo.rotateX(-Math.PI / 2);
  const pos = canopyGeo.attributes.position;
  const baseYs = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const zCentered = pos.getZ(i);
    const u = (zCentered + projection / 2) / projection; // 0 at wall -> 1 at front
    const v = (x + width / 2) / width; // 0..1 across width
    const slopeY = frontHeight + dropY * (1 - u);
    // Soft multi-bay fabric drape sagging naturally between 3 slender wooden rafters
    const bayWave = Math.abs(Math.sin(v * Math.PI * 2));
    const catenary = -Math.sin(u * Math.PI) * (sag * 0.55 + sag * 0.45 * bayWave);
    const y = slopeY + catenary;
    pos.setZ(i, u * projection);
    pos.setY(i, y);
    baseYs[i] = y;
  }
  canopyGeo.computeVertexNormals();
  const canopyMesh = new THREE.Mesh(canopyGeo, clothMat);
  canopyMesh.castShadow = true;
  canopyMesh.receiveShadow = true;
  group.add(canopyMesh);

  // Lush deeply-scalloped hanging linen front valance with flowing waves
  const valH = 0.68;
  const valGeo = new THREE.PlaneGeometry(width, valH, 44, 6);
  const vPos = valGeo.attributes.position;
  const valBaseZ = new Float32Array(vPos.count);
  for (let i = 0; i < vPos.count; i++) {
    const x = vPos.getX(i);
    const y = vPos.getY(i);
    const bottomMask = y < 0 ? (-y / (valH * 0.5)) : 0;
    const uX = (x + width / 2) / width;
    const scallop = Math.abs(Math.sin(uX * Math.PI * 7)) * 0.22 * bottomMask;
    vPos.setY(i, frontHeight - valH * 0.5 + y + scallop);
    const zOut = projection + Math.sin(uX * Math.PI * 7) * 0.055 * bottomMask;
    vPos.setZ(i, zOut);
    valBaseZ[i] = zOut;
  }
  valGeo.computeVertexNormals();
  const valMesh = new THREE.Mesh(valGeo, clothMat);
  valMesh.castShadow = true;
  valMesh.receiveShadow = true;
  group.add(valMesh);

  // Curved wrought-iron cantilever wall scroll brackets + slender timber crossbars (ZERO floor poles!)
  const ironMat = new THREE.MeshPhysicalMaterial({
    color: 0x202226,
    metalness: 0.82,
    roughness: 0.40,
    envMapIntensity: 0.85,
  });
  const timberMat = new THREE.MeshPhysicalMaterial({
    color: 0x5c341a,
    normalMap: pbr.woodNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.72,
    envMapIntensity: 0.45,
  });

  for (const side of [-1, 0, 1]) {
    const px = side * (width * 0.47);
    // Rafter rod under canvas
    const rafterLen = Math.hypot(projection, dropY);
    const rafter = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, rafterLen, 10), timberMat);
    rafter.position.set(px, frontHeight + dropY * 0.5 - 0.06, projection * 0.5);
    rafter.rotation.x = Math.PI / 2 + Math.atan2(dropY, projection);
    rafter.castShadow = true;
    group.add(rafter);

    if (side !== 0) {
      // Sweeping wrought-iron curved diagonal brace welded cleanly to wall plate & front roller bar
      const wallPlate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.85, 0.08), ironMat);
      wallPlate.position.set(px, frontHeight + 0.15, 0.04);
      group.add(wallPlate);

      const braceCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(px, frontHeight - 0.82, 0.06),
        new THREE.Vector3(px, frontHeight - 0.38, projection * 0.46),
        new THREE.Vector3(px, frontHeight - 0.04, projection * 0.94),
      ]);
      const brace = new THREE.Mesh(new THREE.TubeGeometry(braceCurve, 18, 0.048, 8, false), ironMat);
      brace.castShadow = true;
      group.add(brace);

      // Welded iron C-scroll ring tucked tightly INSIDE the corner between wallPlate, rafter & diagonal brace!
      const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.036, 8, 20), ironMat);
      scroll.rotation.y = Math.PI / 2;
      scroll.position.set(px, frontHeight - 0.24, 0.34);
      group.add(scroll);
    }
  }

  // Front wooden roller bar + brass finials + wall ledger
  const frontBar = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, width + 0.36, 12), timberMat);
  frontBar.rotation.z = Math.PI / 2;
  frontBar.position.set(0, frontHeight - 0.03, projection - 0.05);
  frontBar.castShadow = true;
  group.add(frontBar);

  const wallBar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.25, 0.20, 0.18), timberMat);
  wallBar.position.set(0, frontHeight + dropY - 0.04, 0.09);
  group.add(wallBar);

  const update = (t) => {
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const u = z / projection;
      const flutter = Math.sin(t * 2.1 + x * 0.9 + z * 1.1) * 0.05 * Math.sin(u * Math.PI);
      pos.setY(i, baseYs[i] + flutter);
    }
    pos.needsUpdate = true;
    for (let i = 0; i < vPos.count; i++) {
      const x = vPos.getX(i);
      const yLocal = vPos.getY(i) - frontHeight;
      const sway = Math.sin(t * 2.6 + x * 1.4) * 0.045 * Math.min(1, Math.abs(yLocal) / valH);
      vPos.setZ(i, valBaseZ[i] + sway);
    }
    vPos.needsUpdate = true;
  };

  return { group, update };
}

/**
 * Museum-Grade Sculpted Botanical Olive Canopy (Pass 2 Rewrite — ZERO flat-shaded icospheres!):
 *  1) Indexed smooth-normal organic inner shade volumes (soft painterly moss core)
 *  2) 1,450 InstancedMesh curved Mediterranean olive leaf blades in 6 sunlit-to-silver-olive tones!
 *  3) Recessed matte-satin olives tucked naturally inside foliage sprigs
 */
export function createOliveCanopy(scale = 1.0, seed = 77) {
  const rand = seededRand(seed);
  const group = new THREE.Group();
  group.name = 'OliveCanopyBotanical';

  // Pass 3: ZERO smooth potato spheres! 100% dense overlapping sculpted botanical olive leaf sprigs (3,240 leaves!)
  const makeLeafClusterSprig = () => {
    // 3-leaf fanning olive twig sprig built into one lightweight indexed geometry!
    const positions = [];
    const normals = [];
    const indices = [];
    const blades = [
      { yaw: 0.0, pitch: 0.12, len: 0.56, w: 0.13 },
      { yaw: 0.58, pitch: -0.06, len: 0.48, w: 0.11 },
      { yaw: -0.58, pitch: -0.08, len: 0.48, w: 0.11 },
    ];
    let vOff = 0;
    for (const b of blades) {
      const cy = Math.cos(b.yaw), sy = Math.sin(b.yaw);
      const pts = [
        [0, 0, 0],
        [-b.w, b.len * 0.38, 0.03],
        [b.w, b.len * 0.38, 0.03],
        [-b.w * 0.72, b.len * 0.75, 0.01],
        [b.w * 0.72, b.len * 0.75, 0.01],
        [0, b.len, -0.05],
      ];
      for (const [lx, ly, lz] of pts) {
        const rx = lx * cy - ly * sy;
        const ry = lx * sy + ly * cy;
        const rz = lz + ry * Math.sin(b.pitch);
        positions.push(rx, ry, rz);
        normals.push(0, 0, 1);
      }
      indices.push(
        vOff + 0, vOff + 2, vOff + 1,
        vOff + 1, vOff + 2, vOff + 4,
        vOff + 1, vOff + 4, vOff + 3,
        vOff + 3, vOff + 4, vOff + 5
      );
      vOff += 6;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };
  const sprigGeo = makeLeafClusterSprig();
  const leafMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0.0,
    sheen: 0.42,
    sheenColor: new THREE.Color(0xd8e2be),
    sheenRoughness: 0.78,
    side: THREE.DoubleSide,
    envMapIntensity: 0.40,
  });

  // Anchors aligned directly onto olive_tree.glb's 5 spreading limbs (Y-up: x, z_sculta, -y_sculta)
  const clusters = [
    [-3.6, 6.8, -0.45, 1.32], [-2.7, 7.0, -0.65, 1.44], [-1.7, 6.6, -0.85, 1.38],
    [-2.2, 7.1, -1.35, 1.22], [-3.1, 6.4, 0.15, 1.20],
    [2.8, 7.3, -0.68, 1.38], [1.9, 7.2, -0.85, 1.44], [1.7, 7.4, -1.45, 1.25],
    [2.3, 6.8, -0.15, 1.20],
    [-1.6, 6.8, 1.55, 1.35], [-0.8, 6.5, 1.15, 1.28],
    [1.3, 7.2, 1.30, 1.35], [0.7, 6.9, 0.92, 1.25],
    [-0.4, 7.9, -0.15, 1.52], [0.5, 8.0, -0.25, 1.42], [-1.2, 7.6, 0.35, 1.35],
    [0.9, 7.7, 0.25, 1.30], [-0.1, 7.1, -0.70, 1.32],
  ];

  // Authentic Mediterranean olive leaf tones: deep shaded inner cypress -> silvery-sage -> golden sunlit tips
  const leafPalette = [
    new THREE.Color(0x283e21),
    new THREE.Color(0x3a542f),
    new THREE.Color(0x4f6b3d),
    new THREE.Color(0x69824f),
    new THREE.Color(0x889d68), // classic silvery Mediterranean underside!
    new THREE.Color(0x98ab58), // sunlit golden-olive crown tips!
  ];

  const sprigsPerCluster = 115; // 18 * 115 = 2,070 3-leaf sprigs = 6,210 individual botanical leaves!
  const totalSprigs = clusters.length * sprigsPerCluster;
  const leafInst = new THREE.InstancedMesh(sprigGeo, leafMat, totalSprigs);
  leafInst.castShadow = true;
  leafInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  let leafIdx = 0;

  clusters.forEach(([cx, cy, cz, cs]) => {
    const heightBias = Math.min(1, Math.max(0, (cy - 6.2) / 2.0));
    for (let k = 0; k < sprigsPerCluster; k++) {
      // Fill both shadowed inner core (r=0.1..0.55) AND outer sunlit shell (r=0.55..1.25) with real leaves!
      const isInner = k < 35;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const rad = (isInner ? (0.12 + 0.48 * rand()) : (0.50 + 0.72 * Math.pow(rand(), 0.5))) * cs * scale;
      const lx = cx * scale + rad * Math.sin(phi) * Math.cos(theta) * 1.18;
      const ly = cy * scale + rad * Math.cos(phi) * 0.72;
      const lz = cz * scale + rad * Math.sin(phi) * Math.sin(theta) * 1.18;

      dummy.position.set(lx, ly, lz);
      dummy.rotation.set(
        (rand() - 0.5) * 2.5,
        theta + (rand() - 0.5) * 1.4,
        (rand() - 0.5) * 2.5
      );
      const ls = (isInner ? (0.95 + rand() * 0.45) : (0.72 + rand() * 0.55)) * scale;
      dummy.scale.set(ls, ls, ls);
      dummy.updateMatrix();
      leafInst.setMatrixAt(leafIdx, dummy.matrix);

      // Inner & underside leaves stay rich shadowed olive; upper outer sprigs gleam silvery-gold!
      const sunFactor = isInner
        ? 0.08 + rand() * 0.24
        : Math.min(1, Math.max(0, heightBias * 0.48 + (Math.cos(phi) * 0.5 + 0.5) * 0.52));
      const pIdx = Math.min(leafPalette.length - 1, Math.floor((sunFactor * 0.85 + rand() * 0.18) * leafPalette.length));
      col.copy(leafPalette[pIdx]).offsetHSL((rand() - 0.5) * 0.02, 0, (rand() - 0.5) * 0.04);
      leafInst.setColorAt(leafIdx, col);
      leafIdx++;
    }
  });
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  group.add(leafInst);

  const update = (t) => {
    group.rotation.z = Math.sin(t * 1.2) * 0.012;
    group.rotation.x = Math.cos(t * 0.95) * 0.008;
  };

  return { group, update };
}

/**
 * Sculpted rich dark terracotta soil mound & mossy pebbles filling the octagonal brick planter
 * so olive tree roots anchor organically into earth (zero roots touching plastic studs!).
 */
export function createPlanterSoilMound(pbr, radius = 1.48, height = 0.58) {
  const group = new THREE.Group();
  group.name = 'PlanterSoilMound';

  const geo = new THREE.SphereGeometry(radius, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const pos = geo.attributes.position;
  const rand = seededRand(612);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = 1.0 + (rand() - 0.5) * 0.08 + 0.06 * Math.sin(x * 4.5) * Math.cos(z * 4.5);
    pos.setXYZ(i, x * n, y * (height / radius) * n, z * n);
  }
  geo.computeVertexNormals();

  const soilMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b2718,
    normalMap: pbr.spiceNormal,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughness: 0.96,
    envMapIntensity: 0.22,
  });
  const mound = new THREE.Mesh(geo, soilMat);
  mound.receiveShadow = true;
  mound.castShadow = true;
  group.add(mound);

  // Scattered Mediterranean limestone pebbles & moss tufts around root base
  const pebbleMat = new THREE.MeshPhysicalMaterial({ color: 0x8d8272, roughness: 0.88 });
  const mossMat = new THREE.MeshPhysicalMaterial({ color: 0x4b6830, roughness: 0.94 });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + rand() * 0.3;
    const r = 0.45 + rand() * 0.72;
    const isMoss = i % 3 === 0;
    const m = new THREE.Mesh(new THREE.SphereGeometry(isMoss ? 0.16 : 0.11, 10, 8), isMoss ? mossMat : pebbleMat);
    m.scale.set(1.2, 0.55, 0.9);
    m.position.set(Math.cos(a) * r, height * (1 - (r / radius) * 0.55) - 0.05, Math.sin(a) * r);
    m.receiveShadow = true;
    group.add(m);
  }
  return group;
}

/**
 * Multi-Layer Rippled Physical Harbor Water Sheet (ZERO bathroom-tile seams!)
 * Sits over submerged glossy studded seabed bricks + white hull & pier meniscus foam!
 */
export function createRippledHarborWater(pbr, {
  xMin = 5.0,
  xMax = 38.0,
  zMin = -28.0,
  zMax = 24.0,
  waterY = 0.80,
} = {}) {
  const group = new THREE.Group();
  group.name = 'RippledHarborWater';

  const w = xMax - xMin;
  const d = zMax - zMin;
  const waterGeo = new THREE.PlaneGeometry(w, d, 72, 96);
  waterGeo.rotateX(-Math.PI / 2);

  // Subtle depth color gradient from shallow turquoise-aqua near quay to rich Mediterranean azure offshore
  const pos = waterGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cShallow = new THREE.Color(0x28c6d8);
  const cMid = new THREE.Color(0x1289b5);
  const cDeep = new THREE.Color(0x0c4c7e);
  const tmp = new THREE.Color();
  const baseY = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i); // -w/2 .. +w/2
    const u = Math.max(0, Math.min(1, (lx + w * 0.5) / w));
    if (u < 0.28) tmp.copy(cShallow).lerp(cMid, u / 0.28);
    else tmp.copy(cMid).lerp(cDeep, (u - 0.28) / 0.72);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
    baseY[i] = 0;
  }
  waterGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    normalMap: pbr.waterWaveNormal,
    normalScale: new THREE.Vector2(0.58, 0.58),
    roughness: 0.07,
    metalness: 0.04,
    ior: 1.38,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.66,
    depthWrite: false,
    envMapIntensity: 1.35,
  });

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(xMin + w * 0.5, waterY, zMin + d * 0.5);
  waterMesh.receiveShadow = true;
  waterMesh.renderOrder = 2;
  group.add(waterMesh);

  // Crisp Shoreline Foam Strip hugging the stone seawall edge (x = 5.05..5.65)
  const foamCanvas = document.createElement('canvas');
  foamCanvas.width = 128; foamCanvas.height = 512;
  const fCtx = foamCanvas.getContext('2d');
  const fg = fCtx.createLinearGradient(0, 0, 128, 0);
  fg.addColorStop(0.0, 'rgba(245, 250, 252, 0.85)');
  fg.addColorStop(0.28, 'rgba(235, 248, 252, 0.45)');
  fg.addColorStop(0.65, 'rgba(220, 245, 252, 0.14)');
  fg.addColorStop(1.0, 'rgba(220, 245, 252, 0.0)');
  fCtx.fillStyle = fg;
  fCtx.fillRect(0, 0, 128, 512);
  const fRand = seededRand(818);
  for (let i = 0; i < 400; i++) {
    fCtx.fillStyle = `rgba(255,255,255,${0.25 + fRand() * 0.45})`;
    fCtx.beginPath();
    fCtx.arc(fRand() * 72, fRand() * 512, 1.5 + fRand() * 5, 0, Math.PI * 2);
    fCtx.fill();
  }
  const foamTex = makeCanvasTex(foamCanvas, { repeatX: 1, repeatY: 6, srgb: true });
  const shoreFoamMat = new THREE.MeshBasicMaterial({
    map: foamTex,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  const shoreFoam = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 38), shoreFoamMat);
  shoreFoam.rotation.x = -Math.PI / 2;
  shoreFoam.position.set(xMin + 0.52, waterY + 0.025, 0);
  shoreFoam.renderOrder = 3;
  group.add(shoreFoam);

  const update = (t) => {
    pbr.waterWaveNormal.offset.set(t * 0.035, t * 0.022);
    foamTex.offset.set(0, Math.sin(t * 0.6) * 0.08);
    const p = waterGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const lx = p.getX(i);
      const lz = p.getZ(i);
      const wave = Math.sin(lx * 0.85 + t * 1.9) * 0.032 + Math.cos(lz * 0.65 - t * 1.5) * 0.028;
      p.setY(i, baseY[i] + wave);
    }
    p.needsUpdate = true;
  };

  return { group, update };
}

/**
 * Waterline Meniscus Foam & Hull Reflection Shadow hugging the moored wooden skiff!
 */
export function createHullWaterlineEffects(waterY, skiffX, skiffZ, rotY, scale = 1.06) {
  const group = new THREE.Group();
  group.position.set(skiffX, waterY + 0.03, skiffZ);
  group.rotation.y = rotY;
  group.name = 'HullWaterlineFoam';

  // Soft dark hull shadow cast onto the water surface underneath the skiff
  const hullShadow = createContactAODecal(7.8 * scale, 3.6 * scale, 0.58);
  hullShadow.position.y = -0.015;
  group.add(hullShadow);

  // Translucent white meniscus ring framing the boat's waterline
  const ringCanvas = document.createElement('canvas');
  ringCanvas.width = 512; ringCanvas.height = 256;
  const ctx = ringCanvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 256);
  ctx.strokeStyle = 'rgba(242, 252, 255, 0.72)';
  ctx.lineWidth = 10;
  ctx.filter = 'blur(4px)';
  ctx.beginPath();
  ctx.ellipse(256, 128, 224, 96, 0, 0, Math.PI * 2);
  ctx.stroke();

  const ringMat = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(ringCanvas),
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(8.5 * scale, 4.1 * scale), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.renderOrder = 4;
  group.add(ring);

  return group;
}

/**
 * Physically Wrapped Braided Hemp Mooring Rope:
 *  - 3 tight helical turns wrapping the brick bollard's dark neck
 *  - Heavy realistic catenary slack dipping gracefully toward the water up to the skiff prow
 *  - Neatly coiled spare rope resting flat on the pier beside the bollard!
 */
export function createWrappedMooringRope(pbr, bollardCenter, bollardNeckY, pierY, skiffProwVec, bollardRadius = 0.44) {
  const group = new THREE.Group();
  group.name = 'WrappedMooringRope';

  const ropeMat = new THREE.MeshPhysicalMaterial({
    color: 0xb99862,
    normalMap: pbr.ropeNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.92,
    envMapIntensity: 0.35,
  });

  // 1. 3 tight helical turns wrapping the bollard neck, ending strictly on the WATER-FACING (+X/+Z) side!
  const pts = [];
  const startAngle = -Math.PI * 0.8;
  const endAngle = 0.42; // facing directly toward skiff prow (+X/+Z)!
  const totalSweep = Math.PI * 4 + (endAngle - startAngle);
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const angle = startAngle + u * totalSweep;
    const y = bollardNeckY - 0.16 + u * 0.34;
    const r = bollardRadius + 0.062;
    pts.push(new THREE.Vector3(
      bollardCenter.x + Math.cos(angle) * r,
      y,
      bollardCenter.z + Math.sin(angle) * r
    ));
  }

  // 2. Clear crest over the stone quay coping edge (NEVER intersects the seawall!) -> smooth catenary droop -> skiff prow!
  const exitPt = pts[pts.length - 1].clone();
  const clearEdgePt = new THREE.Vector3(bollardCenter.x + 0.85, pierY + 0.42, bollardCenter.z + 0.38);
  pts.push(clearEdgePt);

  const catSteps = 22;
  for (let i = 1; i <= catSteps; i++) {
    const u = i / catSteps;
    const p = clearEdgePt.clone().lerp(skiffProwVec, u);
    p.y -= Math.sin(u * Math.PI) * 0.78;
    pts.push(p);
  }
  // Neat hitch loop wrapping around the wooden skiff prow post
  for (let i = 1; i <= 14; i++) {
    const u = i / 14;
    const a = u * Math.PI * 2.2;
    pts.push(new THREE.Vector3(
      skiffProwVec.x + Math.cos(a) * 0.19,
      skiffProwVec.y - 0.06 + u * 0.16,
      skiffProwVec.z + Math.sin(a) * 0.19
    ));
  }

  const curve = new THREE.CatmullRomCurve3(pts);
  const ropeGeo = new THREE.TubeGeometry(curve, 96, 0.064, 10, false);
  const ropeMesh = new THREE.Mesh(ropeGeo, ropeMat);
  ropeMesh.castShadow = true;
  ropeMesh.receiveShadow = true;
  group.add(ropeMesh);

  // 3. Coiled spare hemp rope resting flat on the pier next to the bollard (+ Contact AO!)
  const coilPts = [];
  for (let i = 0; i <= 54; i++) {
    const u = i / 54;
    const a = u * Math.PI * 2 * 3.2;
    const r = 0.22 + u * 0.42;
    coilPts.push(new THREE.Vector3(
      bollardCenter.x - 0.98 + Math.cos(a) * r,
      pierY + 0.065 + (u > 0.65 ? 0.04 : 0),
      bollardCenter.z - 0.55 + Math.sin(a) * r
    ));
  }
  const coilGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPts), 72, 0.060, 8, false);
  const coilMesh = new THREE.Mesh(coilGeo, ropeMat);
  coilMesh.castShadow = true;
  coilMesh.receiveShadow = true;
  group.add(coilMesh);

  const coilAO = createContactAODecal(1.45, 1.45, 0.72);
  coilAO.position.set(bollardCenter.x - 0.98, pierY + 0.016, bollardCenter.z - 0.55);
  group.add(coilAO);

  return group;
}

/**
 * Weathered Timber Harbor Dock Pilings banded with iron rings & rope wraps along the seawall!
 */
export function createTimberDockPilings(pbr, pierY, waterY, zCoords = [-8.5, -1.5, 5.5, 11.5]) {
  const group = new THREE.Group();
  group.name = 'TimberDockPilings';

  const timberMat = new THREE.MeshPhysicalMaterial({
    color: 0x563924,
    normalMap: pbr.woodNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.84,
    envMapIntensity: 0.35,
  });
  const wetMat = new THREE.MeshPhysicalMaterial({
    color: 0x2b1d13,
    normalMap: pbr.woodNormal,
    roughness: 0.36,
    clearcoat: 0.65,
  });
  const ironMat = new THREE.MeshPhysicalMaterial({
    color: 0x222428,
    metalness: 0.80,
    roughness: 0.42,
  });

  for (const pz of zCoords) {
    const pg = new THREE.Group();
    const topH = pierY + 0.58;
    const dryH = topH - waterY;
    const dryPost = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.31, dryH, 14), timberMat);
    dryPost.position.set(5.26, waterY + dryH * 0.5, pz);
    dryPost.castShadow = true;
    dryPost.receiveShadow = true;
    pg.add(dryPost);

    const wetPost = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.33, waterY + 0.3, 14), wetMat);
    wetPost.position.set(5.26, (waterY - 0.3) * 0.5, pz);
    pg.add(wetPost);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.305, 0.14, 14), ironMat);
    band.position.set(5.26, topH - 0.22, pz);
    pg.add(band);

    // Subtle waterline foam collar around piling
    const collar = createContactAODecal(1.1, 1.1, 0.45);
    collar.position.set(5.26, waterY + 0.02, pz);
    pg.add(collar);

    group.add(pg);
  }
  return group;
}

/**
 * Lush Cascading Terracotta Bougainvillea & Ivy Planter Box (replaces blocky balcony flowers!)
 */
export function createBougainvilleaPlanter(pbr, length = 3.2, seed = 313) {
  const rand = seededRand(seed);
  const group = new THREE.Group();
  group.name = 'BougainvilleaPlanter';

  const potMat = new THREE.MeshPhysicalMaterial({
    color: 0xb04f2d,
    normalMap: pbr.terracottaNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.80,
  });
  const pot = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.44, length), potMat);
  pot.position.y = 0.22;
  pot.castShadow = true;
  pot.receiveShadow = true;
  group.add(pot);

  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.10, length + 0.08), potMat);
  rim.position.y = 0.44;
  group.add(rim);

  // Pass 3: Replace chunky spheres with delicate papery 3-petal bougainvillea bracts & pointed trailing ivy leaves!
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, 0);
  petalShape.bezierCurveTo(0.08, 0.06, 0.11, 0.18, 0, 0.24);
  petalShape.bezierCurveTo(-0.11, 0.18, -0.08, 0.06, 0, 0);
  const petalGeo = new THREE.ShapeGeometry(petalShape, 4);

  const leafMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.68,
    sheen: 0.35,
    side: THREE.DoubleSide,
  });

  const totalCount = 340;
  const inst = new THREE.InstancedMesh(petalGeo, leafMat, totalCount);
  inst.castShadow = true;
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  const greenCols = [0x1f401c, 0x2c5624, 0x3d6b2e, 0x4b7834];
  const bloomCols = [0xc91e63, 0xe03276, 0xa81652, 0xf25690, 0xd8286b];

  for (let i = 0; i < totalCount; i++) {
    const z = (rand() - 0.5) * (length + 0.25);
    const isTrail = i > 200;
    const x = isTrail ? (0.28 + rand() * 0.22) : ((rand() - 0.38) * 0.78);
    const cascade = isTrail ? (0.15 + Math.pow(rand(), 1.3) * 1.15) : 0;
    const y = 0.52 + rand() * 0.42 - cascade;
    const isBloom = rand() > 0.46;

    dummy.position.set(x, y, z);
    dummy.rotation.set(
      (rand() - 0.5) * 2.2 + (isTrail ? 0.8 : 0),
      (rand() - 0.5) * 3.1,
      (rand() - 0.5) * 2.2
    );
    const s = isBloom ? (0.68 + rand() * 0.58) : (0.85 + rand() * 0.65);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);

    col.setHex(isBloom ? bloomCols[i % bloomCols.length] : greenCols[i % greenCols.length]);
    col.offsetHSL((rand() - 0.5) * 0.02, 0, (rand() - 0.5) * 0.05);
    inst.setColorAt(i, col);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  group.add(inst);
  return group;
}

/**
 * Festive Mediterranean Overhead Pennant Bunting & Warm String Garland crossing between buildings!
 */
export function createOverheadBunting(startVec, endVec, sag = 1.45, flagCount = 13) {
  const group = new THREE.Group();
  group.name = 'MarketBuntingGarland';

  const mid = startVec.clone().lerp(endVec, 0.5);
  mid.y -= sag;
  const curve = new THREE.CatmullRomCurve3([startVec, mid, endVec]);
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x262422, roughness: 0.8 });
  const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.025, 6, false), wireMat);
  group.add(wire);

  // Triangular cloth pennant flags in curated warm Mediterranean palette
  const flagShape = new THREE.Shape();
  flagShape.moveTo(-0.22, 0);
  flagShape.lineTo(0.22, 0);
  flagShape.lineTo(0, -0.52);
  flagShape.closePath();
  const flagGeo = new THREE.ShapeGeometry(flagShape);

  const palette = [0xc93b2c, 0xf2e4c4, 0x1d7c8a, 0xe59a32, 0xb83854];
  const flags = [];
  for (let i = 1; i <= flagCount; i++) {
    const u = i / (flagCount + 1);
    const pt = curve.getPoint(u);
    const tan = curve.getTangent(u);
    const mat = new THREE.MeshPhysicalMaterial({
      color: palette[i % palette.length],
      roughness: 0.88,
      sheen: 0.35,
      side: THREE.DoubleSide,
    });
    const f = new THREE.Mesh(flagGeo, mat);
    f.position.copy(pt);
    f.rotation.y = Math.atan2(-tan.z, tan.x);
    f.castShadow = true;
    f.userData.phase = i * 0.65;
    group.add(f);
    flags.push(f);
  }

  const update = (t) => {
    for (const f of flags) {
      f.rotation.x = Math.sin(t * 2.8 + f.userData.phase) * 0.22;
    }
  };
  return { group, update };
}

/**
 * Carved Hanging Wooden Harbor Merchant Sign on Wrought-Iron Scroll Bracket!
 */
export function createHangingShopSign(pbr) {
  const group = new THREE.Group();
  group.name = 'HangingMerchantSign';

  const ironMat = new THREE.MeshPhysicalMaterial({ color: 0x1e2024, metalness: 0.84, roughness: 0.38 });
  // Wall bracket extending along +X from x=0
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.95, 10), ironMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0.98, 0.68, 0);
  group.add(bar);

  const braceCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.05, 0.0, 0),
    new THREE.Vector3(0.55, 0.36, 0),
    new THREE.Vector3(1.28, 0.66, 0),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(braceCurve, 14, 0.032, 8, false), ironMat));

  // Painted aged wooden hanging board with golden compass emblem (zero trademark text!)
  const sc = document.createElement('canvas');
  sc.width = 512; sc.height = 256;
  const ctx = sc.getContext('2d');
  ctx.fillStyle = '#3d2212';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#d4a03c';
  ctx.lineWidth = 14;
  ctx.strokeRect(18, 18, 476, 220);
  // Compass star & spice amphora silhouette
  ctx.fillStyle = '#e8b954';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? 78 : 26;
    const px = 256 + Math.cos(a) * r;
    const py = 128 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1d7682';
  ctx.beginPath();
  ctx.arc(256, 128, 18, 0, Math.PI * 2);
  ctx.fill();

  const boardTex = makeCanvasTex(sc, { srgb: true });
  const boardMat = new THREE.MeshPhysicalMaterial({
    map: boardTex,
    normalMap: pbr.woodNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.68,
  });
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.82, 0.12), boardMat);
  board.position.set(1.02, 0.06, 0);
  board.castShadow = true;
  group.add(board);

  // Twin hanging iron rings
  for (const rx of [0.52, 1.52]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 14), ironMat);
    ring.position.set(rx, 0.56, 0);
    group.add(ring);
  }
  return group;
}

/**
 * Rich Painterly 2048x1024 Mediterranean Cloud Skybox
 */
export function createPaintedCloudSkybox(mood = 'golden_harbor') {
  const w = 2048;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rand = seededRand(mood === 'golden_harbor' ? 909 : 404);

  const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
  if (mood === 'dusk_harbor') {
    // Rich Mediterranean Twilight Indigo & Ember Horizon (scene-reactive evening mood!)
    skyGrad.addColorStop(0.00, '#0a132c');
    skyGrad.addColorStop(0.22, '#16254a');
    skyGrad.addColorStop(0.38, '#2d3b66');
    skyGrad.addColorStop(0.47, '#7c4c5c');
    skyGrad.addColorStop(0.51, '#c86f4c');
    skyGrad.addColorStop(0.58, '#363b58');
    skyGrad.addColorStop(1.00, '#0d1424');
  } else if (mood === 'daylight_med') {
    skyGrad.addColorStop(0.00, '#1e5ba6');
    skyGrad.addColorStop(0.22, '#3d86cf');
    skyGrad.addColorStop(0.39, '#7ebee9');
    skyGrad.addColorStop(0.49, '#e9f2f5');
    skyGrad.addColorStop(0.54, '#f5e4c6');
    skyGrad.addColorStop(0.68, '#6ca3c0');
    skyGrad.addColorStop(1.00, '#204969');
  } else {
    skyGrad.addColorStop(0.00, '#18407a');
    skyGrad.addColorStop(0.17, '#326aad');
    skyGrad.addColorStop(0.33, '#6ca4d2');
    skyGrad.addColorStop(0.43, '#e8c492');
    skyGrad.addColorStop(0.50, '#ffd48c');
    skyGrad.addColorStop(0.56, '#eba262');
    skyGrad.addColorStop(0.70, '#537b9c');
    skyGrad.addColorStop(1.00, '#1a324c');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Radiant Sun Halo (muted twilight glow in dusk mode!)
  const sunX = w * 0.65;
  const sunY = h * 0.39;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 14, sunX, sunY, 460);
  if (mood === 'dusk_harbor') {
    sunGlow.addColorStop(0.0, 'rgba(235, 140, 82, 0.55)');
    sunGlow.addColorStop(0.35, 'rgba(165, 86, 82, 0.25)');
    sunGlow.addColorStop(1.0, 'rgba(40, 35, 70, 0.0)');
  } else {
    sunGlow.addColorStop(0.0, 'rgba(255, 252, 228, 0.98)');
    sunGlow.addColorStop(0.16, 'rgba(255, 224, 152, 0.68)');
    sunGlow.addColorStop(0.45, 'rgba(255, 182, 102, 0.28)');
    sunGlow.addColorStop(1.0, 'rgba(255, 175, 95, 0.0)');
  }
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, h);

  const paintCloud = (cx, cy, cw, ch, alpha = 0.92) => {
    const puffs = 10 + Math.floor(rand() * 7);
    // Shaded lavender-slate cloud underbelly
    for (let i = 0; i < puffs; i++) {
      const px = cx + (i / (puffs - 1) - 0.5) * cw + (rand() - 0.5) * 32;
      const py = cy + ch * 0.20 + (rand() - 0.5) * ch * 0.22;
      const r = (0.30 + rand() * 0.24) * ch * 1.4;
      const g = ctx.createRadialGradient(px, py, r * 0.1, px, py, r);
      g.addColorStop(0, `rgba(128, 134, 174, ${0.55 * alpha})`);
      g.addColorStop(1, 'rgba(128, 134, 174, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Sunlit warm cream-gold cumulus crown
    for (let i = 0; i < puffs + 5; i++) {
      const u = i / (puffs + 4);
      const arch = Math.sin(u * Math.PI);
      const px = cx + (u - 0.5) * cw * 0.92 + (rand() - 0.5) * 26;
      const py = cy - arch * ch * 0.44 + (rand() - 0.5) * ch * 0.20;
      const r = (0.26 + arch * 0.36 + rand() * 0.16) * ch * 1.35;
      const g = ctx.createRadialGradient(px - r * 0.14, py - r * 0.18, r * 0.08, px, py, r);
      g.addColorStop(0, `rgba(255, 250, 236, ${0.92 * alpha})`);
      g.addColorStop(0.55, `rgba(255, 234, 198, ${0.52 * alpha})`);
      g.addColorStop(1, 'rgba(255, 224, 180, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  for (let i = 0; i < 18; i++) {
    paintCloud(rand() * w, h * (0.28 + rand() * 0.14), 220 + rand() * 240, 42 + rand() * 32, 0.68);
  }
  // Pass 3: Heroic painterly sunlit cumulus banks positioned squarely in the visible rooftop horizon band (0.37..0.48)!
  const cloudBanks = [
    [w * 0.08, h * 0.43, 390, 92, 0.96],
    [w * 0.22, h * 0.40, 460, 108, 0.98],
    [w * 0.37, h * 0.44, 410, 96, 0.96],
    [w * 0.52, h * 0.41, 440, 104, 0.98],
    [w * 0.67, h * 0.44, 420, 98, 0.96],
    [w * 0.81, h * 0.40, 450, 108, 0.98],
    [w * 0.94, h * 0.44, 360, 88, 0.95],
    [w * 0.16, h * 0.47, 340, 68, 0.90],
    [w * 0.45, h * 0.475, 360, 72, 0.90],
    [w * 0.74, h * 0.47, 350, 70, 0.90],
  ];
  for (const [cx, cy, cw, ch, a] of cloudBanks) paintCloud(cx, cy, cw, ch, a);

  // Distant Hazy Mediterranean Coastal Cliffs along Horizon
  ctx.fillStyle = mood === 'daylight_med' ? 'rgba(92, 134, 170, 0.58)' : 'rgba(130, 122, 152, 0.52)';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.525);
  for (let x = 0; x <= w; x += 24) {
    const ridge = Math.sin(x * 0.0065) * 16 + Math.sin(x * 0.017 + 1.4) * 10 + Math.cos(x * 0.031) * 5;
    ctx.lineTo(x, h * 0.514 - Math.max(0, ridge + 7));
  }
  ctx.lineTo(w, h * 0.53);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;

  const skyMat = new THREE.MeshBasicMaterial({
    map: tex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(160, 40, 24), skyMat);
  skyDome.name = 'PaintedCloudSkybox';
  return skyDome;
}

/**
 * Cinematic Multi-Beam Volumetric Sunlight Shafts (God-Rays) — Pass 2 Upgrade!
 * Visible, silky Fresnel-feathered golden beams slicing cleanly through arches & trees,
 * with ultra-soft translucent motes ONLY inside the sunbeams (zero harsh white dead-pixel dots!).
 */
export function createVolumetricSunShafts({
  shafts = [],
  color = 0xffd888,
  moteCount = 26,
  moteBounds = { x: [-2, 6], y: [3.5, 11.5], z: [-11, -2] },
} = {}) {
  const group = new THREE.Group();
  group.name = 'VolumetricSunShafts';

  const rayShaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uTime: { value: 0 },
      uOpacity: { value: 0.26 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        // Silky bell-curve beam core + delicate sub-ray streaks + smooth top/bottom taper
        float horiz = pow(max(0.0, sin(vUv.x * 3.14159265)), 2.2);
        float vert = smoothstep(0.0, 0.34, vUv.y) * smoothstep(1.0, 0.14, vUv.y);
        float subRays = 0.65 + 0.35 * sin(vUv.x * 22.0 + uTime * 0.45) * cos(vUv.x * 9.0 - 0.7);
        float facing = pow(abs(dot(vNormalView, vViewDir)), 0.55);
        float alpha = horiz * vert * subRays * facing * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const mats = [];
  for (const s of shafts) {
    // Crossed twin planes per shaft so beams remain luminous from ANY camera angle!
    for (const yawOff of [0, 0.45]) {
      const m = rayShaderMat.clone();
      m.uniforms.uOpacity.value = s.opacity * (yawOff === 0 ? 1.0 : 0.65);
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(s.width, s.height), m);
      plane.position.set(...s.pos);
      plane.rotation.set(s.rot[0], s.rot[1] + yawOff, s.rot[2]);
      plane.renderOrder = 8;
      group.add(plane);
      mats.push(m);
    }
  }

  // Ultra-soft warm atmospheric dust wisps strictly inside the sunbeams (zero harsh white dots!)
  const rand = seededRand(888);
  const motePositions = new Float32Array(moteCount * 3);
  const moteBase = [];
  for (let i = 0; i < moteCount; i++) {
    const mx = moteBounds.x[0] + rand() * (moteBounds.x[1] - moteBounds.x[0]);
    const my = moteBounds.y[0] + rand() * (moteBounds.y[1] - moteBounds.y[0]);
    const mz = moteBounds.z[0] + rand() * (moteBounds.z[1] - moteBounds.z[0]);
    motePositions[i * 3] = mx;
    motePositions[i * 3 + 1] = my;
    motePositions[i * 3 + 2] = mz;
    moteBase.push({ x: mx, y: my, z: mz, ph: rand() * Math.PI * 2, sp: 0.35 + rand() * 0.55 });
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));

  const mc = document.createElement('canvas');
  mc.width = 64; mc.height = 64;
  const mctx = mc.getContext('2d');
  const mg = mctx.createRadialGradient(32, 32, 0, 32, 32, 30);
  mg.addColorStop(0.0, 'rgba(255, 228, 156, 0.55)');
  mg.addColorStop(0.45, 'rgba(255, 206, 118, 0.22)');
  mg.addColorStop(1.0, 'rgba(255, 196, 100, 0.0)');
  mctx.fillStyle = mg;
  mctx.fillRect(0, 0, 64, 64);

  const moteMat = new THREE.PointsMaterial({
    size: 0.32,
    map: new THREE.CanvasTexture(mc),
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.renderOrder = 9;
  group.add(motes);

  const update = (t) => {
    for (const m of mats) m.uniforms.uTime.value = t;
    const posAttr = moteGeo.attributes.position;
    for (let i = 0; i < moteCount; i++) {
      const b = moteBase[i];
      posAttr.setXYZ(
        i,
        b.x + Math.sin(t * b.sp + b.ph) * 0.22,
        b.y + Math.cos(t * b.sp * 0.7 + b.ph) * 0.18,
        b.z + Math.sin(t * b.sp * 0.5 + b.ph * 1.4) * 0.16
      );
    }
    posAttr.needsUpdate = true;
  };

  return { group, update };
}
