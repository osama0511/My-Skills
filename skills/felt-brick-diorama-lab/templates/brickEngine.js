import * as THREE from 'three';

// True interlocking toy-brick proportions (1 stud pitch = 1.0 unit ≈ 8.0mm)
export const STUD_PITCH = 1.0;
export const PLATE_H = 0.4;        // 3.2mm / 8mm
export const BRICK_H = 1.2;        // 9.6mm / 8mm (3 plates = 1 brick)
export const STUD_R = 0.305;       // ~4.88mm diameter (plain blank smooth stud)
export const STUD_H = 0.205;       // ~1.64mm height
export const SEAM_GAP = 0.024;     // crisp micro-seam gap between adjacent bricks

// Rich curated storybook palette + authentic display accents
export const BRICK_COLORS = {
  // Architecture walls & neutrals
  cream:          0xf5e9ce,
  creamWarm:      0xf2e4c4,
  warmCream:      0xefe0bc,
  tan:            0xe6ce9a,
  darkTan:        0x9d8a64,
  sand:           0xdbc398,
  honeyTan:       0xcca978,
  paleStone:      0xcfc8ba,
  warmGray:       0x9b958b,
  wetStone:       0x69706e,
  darkStone:      0x585f66,
  charcoal:       0x272b30,
  black:          0x1a1d21,
  whitePure:      0xf5f2e8,
  sageWall:       0xc4d4b2,
  peachWall:      0xeec7ab,
  butter:         0xebb838,
  butterSoft:     0xebd37c,

  // Roofs & architectural accents
  coral:          0xc93b2c,
  terracotta:     0xa83e26,
  terracottaDeep: 0x993520,
  brickRed:       0x882820,
  tangerine:      0xe27422,
  amberRoof:      0xcf601d,
  slateRoof:      0x43607a,
  slateDark:      0x354d63,
  azure:          0x1f76c9,
  teal:           0x1d8a92,
  tealDeep:       0x0f6b80,
  skyPastel:      0x6fbbe6,
  pinkLotus:      0xe85678,
  lotusSoft:      0xf69eb2,

  // Water & translucent polycarbonate
  deepBlue:       0x0b2e59,
  pondBedAqua:    0x27a3bd,
  pondBedSand:    0x6fb8b0,
  pondWater:      0x14bdd9,
  transMedBlue:   0x1e8ec4,
  transLightBlue: 0x5cd2eb,
  foamWhite:      0xf4f9fc,
  clearGlass:     0xdcf2ff,
  smokeClear:     0xf6faff,

  // Botanical foliage & terrain
  darkGreen:      0x1a5632,
  pineDark:       0x154026,
  forest:         0x1d522e,
  meadow:         0x2c7d3c,
  brightGreen:    0x4cb04c,
  olive:          0x648f2c,
  lime:           0x84bc32,
  sunLime:        0xa4d442,

  // Wood, earth & metals
  darkBrown:      0x3d2010,
  barkBrown:      0x583119,
  cedarBrown:     0x8a4e21,
  warmWood:       0xa86832,
  warmWallIn:     0x4a2914,
  gold:           0xd8a832,

  // Emissive warm practicals
  lanternGlow:    0xffbf46,
  interiorGlow:   0xf49836,
};

/**
 * Crisp beveled rectangular box with uniform bevel thickness on all 3 axes.
 * Bottom sits cleanly at y = 0, centered in X/Z.
 */
export function createBeveledBoxGeometry(w, h, d, bevel = 0.03) {
  const b = Math.min(bevel, w * 0.2, h * 0.25, d * 0.2);
  const hw = w / 2 - b;
  const hd = d / 2 - b;

  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hd - b);
  shape.lineTo(hw, -hd - b);
  shape.quadraticCurveTo(hw + b, -hd - b, hw + b, -hd);
  shape.lineTo(hw + b, hd);
  shape.quadraticCurveTo(hw + b, hd + b, hw, hd + b);
  shape.lineTo(-hw, hd + b);
  shape.quadraticCurveTo(-hw - b, hd + b, -hw - b, hd);
  shape.lineTo(-hw - b, -hd);
  shape.quadraticCurveTo(-hw - b, -hd - b, -hw, -hd - b);

  const extrudeH = Math.max(0.01, h - b * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeH,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    curveSegments: 3,
  });

  geo.rotateX(-Math.PI / 2);
  geo.translate(0, b, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Plain smooth blank chamfered toy-brick stud (zero logos or embossed text).
 * Base sits at y = 0, top at y = STUD_H.
 */
export function createBlankStudGeometry() {
  const r = STUD_R;
  const h = STUD_H;
  const ch = 0.026;
  const pts = [
    new THREE.Vector2(r + 0.010, 0.0),
    new THREE.Vector2(r, 0.016),
    new THREE.Vector2(r, h - ch),
    new THREE.Vector2(r - ch, h),
    new THREE.Vector2(0.0, h),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Beveled round brick / plate / stacked log cylinder of EXACT requested height.
 * Base sits flush at y = 0, top sits flush at y = height.
 */
export function createRoundBrickGeometry(radius, height, segments = 18) {
  const b = Math.min(0.024, height * 0.18, radius * 0.2);
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(radius - b, 0.0),
    new THREE.Vector2(radius, b),
    new THREE.Vector2(radius, height - b),
    new THREE.Vector2(radius - b, height),
    new THREE.Vector2(0.0, height),
  ];
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Small tapered cone cap (for lantern caps & finials — bottom sits 100% flush at y = 0!).
 */
export function createConeBrickGeometry(bottomR = 0.5, topR = 0.14, height = BRICK_H, segments = 16) {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(bottomR, 0.0),
    new THREE.Vector2(bottomR, Math.min(0.06, height * 0.15)),
    new THREE.Vector2(topR, height - 0.025),
    new THREE.Vector2(Math.max(0.02, topR - 0.02), height),
    new THREE.Vector2(0.0, height),
  ];
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Flat 45° slope brick or smooth roof slope tile.
 * Slopes downward along +Z (high back on -Z, low lip on +Z).
 */
export function createSlopeBrickGeometry(wStuds, dStuds, hPlates, isTile = false) {
  const b = 0.024;
  const w = wStuds * STUD_PITCH - SEAM_GAP;
  const d = dStuds * STUD_PITCH - SEAM_GAP;
  const h = hPlates * PLATE_H;
  const hd = d / 2 - b;
  const lipH = Math.max(0.14, 0.18 - b);
  const topFlat = isTile ? 0.16 : (dStuds >= 2 ? 0.92 : 0.24);

  const shape = new THREE.Shape();
  shape.moveTo(-hd, b);
  shape.lineTo(hd, b);
  shape.lineTo(hd, lipH);
  shape.lineTo(-hd + topFlat, h - b);
  shape.lineTo(-hd, h - b);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.05, w - b * 2),
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
  });

  geo.translate(0, 0, -(w - b * 2) / 2);
  geo.rotateY(-Math.PI / 2); // orig X -> +Z, orig Z -> -X
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth convex curved slope brick for awnings, bay roofs & parapet caps.
 * Slopes downward along +Z.
 */
export function createCurvedSlopeGeometry(wStuds, dStuds, hPlates) {
  const b = 0.024;
  const w = wStuds * STUD_PITCH - SEAM_GAP;
  const d = dStuds * STUD_PITCH - SEAM_GAP;
  const h = hPlates * PLATE_H;
  const hd = d / 2 - b;
  const lipH = Math.max(0.16, h * 0.22);

  const shape = new THREE.Shape();
  shape.moveTo(-hd, b);
  shape.lineTo(hd, b);
  shape.lineTo(hd, lipH);
  shape.bezierCurveTo(hd * 0.92, h * 0.85, hd * 0.12, h - b, -hd, h - b);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.05, w - b * 2),
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    curveSegments: 10,
  });

  geo.translate(0, 0, -(w - b * 2) / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Authentic curved brick archway lintel spanning `spanW` studs wide along X,
 * `depthD` studs deep along Z, and `hPlates` plates tall along Y.
 */
export function createArchBrickGeometry(spanW, depthD, hPlates) {
  const b = 0.024;
  const w = spanW * STUD_PITCH - SEAM_GAP;
  const d = depthD * STUD_PITCH - SEAM_GAP;
  const h = hPlates * PLATE_H;
  const hw = w / 2 - b;
  const legW = Math.min(0.68, spanW * 0.14);
  const archHalf = hw - legW;
  const archRise = Math.max(0.35, h - 0.36 - b * 2);

  const shape = new THREE.Shape();
  shape.moveTo(-hw, b);
  shape.lineTo(-archHalf, b);
  const segs = 18;
  for (let i = 0; i <= segs; i++) {
    const a = Math.PI - (i / segs) * Math.PI;
    shape.lineTo(Math.cos(a) * archHalf, b + Math.sin(a) * archRise);
  }
  shape.lineTo(hw, b);
  shape.lineTo(hw, h - b);
  shape.lineTo(-hw, h - b);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.05, d - b * 2),
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    curveSegments: 12,
  });

  geo.translate(0, 0, -(d - b * 2) / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sleek stepped cylindrical baluster / railing post / lamp column.
 */
export function createBalusterGeometry(hPlates = 3) {
  const h = hPlates * PLATE_H;
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.28, 0.0),
    new THREE.Vector2(0.28, h * 0.14),
    new THREE.Vector2(0.18, h * 0.22),
    new THREE.Vector2(0.15, h * 0.50),
    new THREE.Vector2(0.20, h * 0.62),
    new THREE.Vector2(0.16, h * 0.80),
    new THREE.Vector2(0.26, h * 0.88),
    new THREE.Vector2(0.26, h),
    new THREE.Vector2(0.0, h),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Authentic 4-sided recessed brick window frame WITH cross-muntin bars!
 * Faces +Z (width along X = wStuds, height along Y = hPlates * PLATE_H, depth along Z = 0.62).
 * Bottom sits cleanly at y = 0, centered in X/Z.
 */
export function createWindowFrameGeometry(wStuds, hPlates) {
  const w = wStuds * STUD_PITCH - SEAM_GAP;
  const h = hPlates * PLATE_H;
  const hw = w / 2;
  const frameT = 0.22;
  const muntinT = 0.11;

  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, h);
  shape.lineTo(-hw, h);
  shape.closePath();

  // 4 clean rectangular pane cutouts leaving outer casing + crisp center '+' muntins!
  const innerW = w - frameT * 2;
  const innerH = h - frameT * 2;
  const cols = wStuds >= 3 ? 2 : 1;
  const rows = hPlates >= 6 ? 2 : 1;
  const cellW = (innerW - muntinT * (cols - 1)) / cols;
  const cellH = (innerH - muntinT * (rows - 1)) / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = -hw + frameT + c * (cellW + muntinT);
      const y0 = frameT + r * (cellH + muntinT);
      const hole = new THREE.Path();
      hole.moveTo(x0, y0);
      hole.lineTo(x0, y0 + cellH);
      hole.lineTo(x0 + cellW, y0 + cellH);
      hole.lineTo(x0 + cellW, y0);
      hole.closePath();
      shape.holes.push(hole);
    }
  }

  const depth = 0.54;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Authentic sculpted 3-lobe scalloped botanical brick foliage plate!
 */
export function createLeafClusterGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.18, -0.78);
  shape.quadraticCurveTo(-0.68, -0.95, -0.98, -0.45);
  shape.quadraticCurveTo(-1.28, 0.02, -0.82, 0.42);
  shape.quadraticCurveTo(-0.56, 0.65, -0.35, 0.48);
  shape.quadraticCurveTo(-0.18, 1.05, 0.0, 1.08);
  shape.quadraticCurveTo(0.18, 1.05, 0.35, 0.48);
  shape.quadraticCurveTo(0.56, 0.65, 0.82, 0.42);
  shape.quadraticCurveTo(1.28, 0.02, 0.98, -0.45);
  shape.quadraticCurveTo(0.68, -0.95, 0.18, -0.78);
  shape.quadraticCurveTo(0.0, -0.58, -0.18, -0.78);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const dome = 0.20 * Math.cos(Math.min(1.4, r * 0.95)) - 0.10 * r * r;
    pos.setY(i, y + dome);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * 5-petal blossom stud piece.
 */
export function createFlowerPieceGeometry() {
  const shape = new THREE.Shape();
  const petals = 5;
  const outerR = 0.42;
  const innerR = 0.20;
  for (let i = 0; i < petals * 2; i++) {
    const a = (i / (petals * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.19,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.022,
    bevelSegments: 2,
    curveSegments: 3,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.025, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Notched circular lily pad plate.
 */
export function createLilyPadGeometry(radius = 0.84, height = PLATE_H * 0.52) {
  const shape = new THREE.Shape();
  const segs = 22;
  const start = 0.18;
  const end = Math.PI * 2 - 0.18;
  shape.moveTo(0, 0);
  for (let i = 0; i <= segs; i++) {
    const a = start + (end - start) * (i / segs);
    shape.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.06, height - 0.04),
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.02, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Beveled small wheel ring with spoke hub (axis along Z, standing in XY plane).
 */
export function createWheelGeometry(outerR = 0.72, innerR = 0.42, width = 0.28) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width - 0.04,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 18,
  });
  geo.translate(0, 0, -(width - 0.04) / 2);
  geo.computeVertexNormals();
  return geo;
}

function createMicroWearBumpTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 34;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const v = 120 + Math.floor(rand() * 20);
    g.addColorStop(0, `rgba(${v},${v},${v},0.18)`);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 80; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 12 + rand() * 36;
    const angle = (rand() > 0.5 ? 0.35 : -0.45) + (rand() - 0.5) * 0.25;
    ctx.strokeStyle = `rgba(92,92,92,${(0.10 + rand() * 0.14).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.5);
  return tex;
}

function createWaterRippleTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const h =
        0.5 +
        0.22 * Math.sin(u * 3 + Math.cos(v * 2) * 1.4) +
        0.18 * Math.cos(v * 4 - Math.sin(u * 3) * 1.1) +
        0.10 * Math.sin((u + v) * 6);
      const val = Math.max(0, Math.min(255, Math.floor(h * 255)));
      const idx = (y * size + x) * 4;
      d[idx] = val;
      d[idx + 1] = val;
      d[idx + 2] = val;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.5);
  return tex;
}

export function createBrickMaterials() {
  const microWear = createMicroWearBumpTexture();
  const waterRipple = createWaterRippleTexture();

  const opaquePlastic = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.20,
    metalness: 0.0,
    clearcoat: 0.80,
    clearcoatRoughness: 0.11,
    reflectivity: 0.88,
    bumpMap: microWear,
    bumpScale: 0.010,
    envMapIntensity: 0.62,
  });

  const foliagePlastic = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.26,
    metalness: 0.0,
    clearcoat: 0.60,
    clearcoatRoughness: 0.16,
    reflectivity: 0.78,
    envMapIntensity: 0.55,
  });

  const wetStone = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.12,
    metalness: 0.0,
    clearcoat: 0.88,
    clearcoatRoughness: 0.06,
    reflectivity: 0.94,
    envMapIntensity: 0.78,
  });

  const pearlGold = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.20,
    metalness: 0.68,
    clearcoat: 0.88,
    clearcoatRoughness: 0.10,
    envMapIntensity: 1.05,
  });

  const transWater = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.06,
    metalness: 0.0,
    ior: 1.49,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.60,
    depthWrite: false,
    bumpMap: waterRipple,
    bumpScale: 0.025,
    envMapIntensity: 1.15,
  });

  const clearGlass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.05,
    metalness: 0.0,
    ior: 1.5,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    envMapIntensity: 1.15,
  });

  const smokeClear = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.22,
    metalness: 0.0,
    clearcoat: 0.55,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });

  const lanternGlow = new THREE.MeshPhysicalMaterial({
    color: 0xffd570,
    emissive: 0xffa830,
    emissiveIntensity: 1.0,
    roughness: 0.14,
    metalness: 0.0,
    clearcoat: 0.88,
  });

  const interiorGlow = new THREE.MeshPhysicalMaterial({
    color: 0xf7b25a,
    emissive: 0xf28b24,
    emissiveIntensity: 0.85,
    roughness: 0.36,
    metalness: 0.0,
    clearcoat: 0.25,
  });

  return {
    opaquePlastic,
    foliagePlastic,
    wetStone,
    pearlGold,
    transWater,
    clearGlass,
    smokeClear,
    lanternGlow,
    interiorGlow,
    textures: { microWear, waterRipple },
  };
}

/**
 * Strict Instanced Brick Builder backed by an exact integer 3D occupancy map!
 */
export class BrickBuilder {
  constructor(materials, name = 'BrickGroup', { strict = true, bounds = null } = {}) {
    this.materials = materials;
    this.name = name;
    this.strict = strict;
    this.bounds = bounds;
    this.batches = new Map();
    this.geometries = new Map();
    this.occupied = new Map();
    this.opaqueOccupied = new Set();
    this.pendingStuds = [];
    this.rejectedCount = 0;
    this.skippedCount = 0;
    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();

    this.studGeo = createBlankStudGeometry();
    this.round1x1PlateGeo = createRoundBrickGeometry(0.46, PLATE_H);
    this.leafClusterGeo = createLeafClusterGeometry();
    this.flowerGeo = createFlowerPieceGeometry();
    this.lilyPadGeo = createLilyPadGeometry(0.84, PLATE_H * 0.52);
    this.wheelGeo = createWheelGeometry(0.70, 0.42, 0.28);
  }

  _key(x, y, z) {
    return `${x},${y},${z}`;
  }

  isOccupied(gx, gy, gz) {
    return this.occupied.has(this._key(gx, gy, gz));
  }

  inBounds(gx, gz, w = 1, d = 1) {
    if (!this.bounds) return true;
    return (
      gx >= this.bounds.minX &&
      gx + w <= this.bounds.maxX &&
      gz >= this.bounds.minZ &&
      gz + d <= this.bounds.maxZ
    );
  }

  reserveSpace(gx, gy, gz, w, d, hPlates, tag = 'reserved') {
    const ix = Math.round(gx);
    const iy = Math.round(gy);
    const iz = Math.round(gz);
    for (let x = ix; x < ix + w; x++) {
      for (let z = iz; z < iz + d; z++) {
        for (let y = iy; y < iy + hPlates; y++) {
          const k = this._key(x, y, z);
          if (!this.occupied.has(k)) this.occupied.set(k, tag);
        }
      }
    }
  }

  checkAndClaim(gx, gy, gz, w, d, hPlates, tag = 'brick', { skipIfOccupied = false, ignoreOccupied = false, recordOccupancy = true } = {}) {
    const ix = Math.round(gx);
    const iy = Math.round(gy);
    const iz = Math.round(gz);

    if (!this.inBounds(ix, iz, w, d)) {
      if (skipIfOccupied) {
        this.skippedCount++;
        return false;
      }
      this.rejectedCount++;
      console.warn(`[${this.name}] OUT_OF_BOUNDS rejected (${tag}) at (${ix},${iy},${iz}) size ${w}x${d}x${hPlates}`);
      return false;
    }

    if (!ignoreOccupied) {
      for (let x = ix; x < ix + w; x++) {
        for (let z = iz; z < iz + d; z++) {
          for (let y = iy; y < iy + hPlates; y++) {
            const k = this._key(x, y, z);
            if (this.occupied.has(k)) {
              if (skipIfOccupied) {
                this.skippedCount++;
                return false;
              }
              if (this.strict) {
                this.rejectedCount++;
                console.warn(`[${this.name}] OVERLAP rejected (${tag}) vs (${this.occupied.get(k)}) at (${x},${y},${z})`);
                return false;
              }
            }
          }
        }
      }
    }

    if (recordOccupancy) {
      for (let x = ix; x < ix + w; x++) {
        for (let z = iz; z < iz + d; z++) {
          for (let y = iy; y < iy + hPlates; y++) {
            this.occupied.set(this._key(x, y, z), tag);
          }
        }
      }
    }
    return true;
  }

  _getBoxGeo(w, d, hPlates) {
    const key = `box_${w}_${d}_${hPlates}`;
    if (!this.geometries.has(key)) {
      const bw = w * STUD_PITCH - SEAM_GAP;
      const bd = d * STUD_PITCH - SEAM_GAP;
      const bh = hPlates * PLATE_H;
      this.geometries.set(key, createBeveledBoxGeometry(bw, bh, bd, 0.03));
    }
    return this.geometries.get(key);
  }

  /**
   * Exact height-matched round brick geometry for ANY (size, hPlates) — ZERO floating gaps!
   */
  _getRoundGeo(size, hPlates) {
    const key = `round_${size}_${hPlates}`;
    if (!this.geometries.has(key)) {
      const radius = size * STUD_PITCH * 0.5 - SEAM_GAP * 1.4;
      const segs = size >= 2 ? 22 : 18;
      this.geometries.set(key, createRoundBrickGeometry(radius, hPlates * PLATE_H, segs));
    }
    return this.geometries.get(key);
  }

  _getSlopeGeo(w, d, hPlates, isTile = false) {
    const key = `slope_${w}_${d}_${hPlates}_${isTile ? 't' : 's'}`;
    if (!this.geometries.has(key)) {
      this.geometries.set(key, createSlopeBrickGeometry(w, d, hPlates, isTile));
    }
    return this.geometries.get(key);
  }

  _getCurvedSlopeGeo(w, d, hPlates) {
    const key = `cslope_${w}_${d}_${hPlates}`;
    if (!this.geometries.has(key)) {
      this.geometries.set(key, createCurvedSlopeGeometry(w, d, hPlates));
    }
    return this.geometries.get(key);
  }

  _getArchGeo(spanW, depthD, hPlates) {
    const key = `arch_${spanW}_${depthD}_${hPlates}`;
    if (!this.geometries.has(key)) {
      this.geometries.set(key, createArchBrickGeometry(spanW, depthD, hPlates));
    }
    return this.geometries.get(key);
  }

  _getBalusterGeo(hPlates) {
    const key = `bal_${hPlates}`;
    if (!this.geometries.has(key)) {
      this.geometries.set(key, createBalusterGeometry(hPlates));
    }
    return this.geometries.get(key);
  }

  _getWindowFrameGeo(wStuds, hPlates) {
    const key = `winframe_${wStuds}_${hPlates}`;
    if (!this.geometries.has(key)) {
      this.geometries.set(key, createWindowFrameGeometry(wStuds, hPlates));
    }
    return this.geometries.get(key);
  }

  _getConeGeo(span, hPlates) {
    const key = `cone_${span}_${hPlates}`;
    if (!this.geometries.has(key)) {
      const br = span * STUD_PITCH * 0.50;
      const tr = Math.max(0.10, span * STUD_PITCH * 0.14);
      this.geometries.set(key, createConeBrickGeometry(br, tr, hPlates * PLATE_H, 16));
    }
    return this.geometries.get(key);
  }

  _resolveMaterial(type) {
    switch (type) {
      case 'water': return this.materials.transWater;
      case 'glass': return this.materials.clearGlass;
      case 'smoke': return this.materials.smokeClear;
      case 'lantern': return this.materials.lanternGlow;
      case 'interior': return this.materials.interiorGlow;
      case 'gold': return this.materials.pearlGold;
      case 'foliage': return this.materials.foliagePlastic;
      case 'wetStone': return this.materials.wetStone;
      default: return this.materials.opaquePlastic;
    }
  }

  _isTranslucent(type) {
    return type === 'water' || type === 'glass' || type === 'smoke';
  }

  _addInstance(batchKey, geometry, material, pos, rotEuler, colorHex, scale = null) {
    if (!this.batches.has(batchKey)) {
      this.batches.set(batchKey, { geometry, material, items: [] });
    }
    this._dummy.position.set(pos[0], pos[1], pos[2]);
    if (rotEuler) this._dummy.rotation.set(rotEuler[0], rotEuler[1], rotEuler[2]);
    else this._dummy.rotation.set(0, 0, 0);
    if (scale) this._dummy.scale.set(scale[0], scale[1], scale[2]);
    else this._dummy.scale.set(1, 1, 1);
    this._dummy.updateMatrix();
    this.batches.get(batchKey).items.push({
      matrix: this._dummy.matrix.clone(),
      color: colorHex,
    });
  }

  addBrick({
    gx, gy, gz,
    w = 1, d = 1, hPlates = 3,
    color = BRICK_COLORS.cream,
    studs = true,
    materialType = 'opaque',
    tag = 'brick',
    skipIfOccupied = false,
    ignoreOccupied = false,
    recordOccupancy = true,
  }) {
    const isTrans = this._isTranslucent(materialType);
    if (!this.checkAndClaim(gx, gy, gz, w, d, hPlates, tag, {
      skipIfOccupied,
      ignoreOccupied: ignoreOccupied || isTrans,
      recordOccupancy: recordOccupancy && !isTrans,
    })) {
      return false;
    }

    const mat = this._resolveMaterial(materialType);
    const geo = this._getBoxGeo(w, d, hPlates);
    const cx = (gx + w * 0.5) * STUD_PITCH;
    const cy = gy * PLATE_H;
    const cz = (gz + d * 0.5) * STUD_PITCH;
    this._addInstance(`box_${w}_${d}_${hPlates}_${materialType}`, geo, mat, [cx, cy, cz], null, color);

    const ix = Math.round(gx);
    const iy = Math.round(gy);
    const iz = Math.round(gz);
    if (!isTrans) {
      for (let x = ix; x < ix + w; x++) {
        for (let z = iz; z < iz + d; z++) {
          for (let y = iy; y < iy + hPlates; y++) {
            this.opaqueOccupied.add(this._key(x, y, z));
          }
        }
      }
    }

    if (studs) {
      const topPlate = iy + hPlates;
      for (let x = ix; x < ix + w; x++) {
        for (let z = iz; z < iz + d; z++) {
          this.pendingStuds.push({ gx: x, gy: topPlate, gz: z, color, materialType });
        }
      }
    }
    return true;
  }

  addTile(opts) {
    return this.addBrick({ ...opts, hPlates: 1, studs: false, tag: opts.tag || 'tile' });
  }

  addRound({
    gx, gy, gz,
    size = 1, hPlates = 3,
    color,
    studs = true,
    materialType = 'opaque',
    tag = 'round',
    skipIfOccupied = false,
    ignoreOccupied = false,
    recordOccupancy = true,
    yOffset = 0,
    scale = null,
    rotEuler = null,
  }) {
    if (!ignoreOccupied && !rotEuler && !this.checkAndClaim(gx, gy, gz, size, size, hPlates, tag, { skipIfOccupied, recordOccupancy })) {
      return false;
    }
    const mat = this._resolveMaterial(materialType);
    const geo = this._getRoundGeo(size, hPlates);
    const key = `round_${size}_${hPlates}_${materialType}`;
    const cx = (gx + size * 0.5) * STUD_PITCH;
    const cy = gy * PLATE_H + yOffset;
    const cz = (gz + size * 0.5) * STUD_PITCH;
    this._addInstance(key, geo, mat, [cx, cy, cz], rotEuler, color, scale);

    if (!this._isTranslucent(materialType) && !rotEuler && !scale) {
      const ix = Math.round(gx);
      const iy = Math.round(gy);
      const iz = Math.round(gz);
      for (let x = ix; x < ix + size; x++) {
        for (let z = iz; z < iz + size; z++) {
          for (let y = iy; y < iy + hPlates; y++) {
            this.opaqueOccupied.add(this._key(x, y, z));
          }
        }
      }
    }

    if (studs && !rotEuler && !scale) {
      const topPlate = Math.round(gy + hPlates);
      for (let dx = 0; dx < size; dx++) {
        for (let dz = 0; dz < size; dz++) {
          this.pendingStuds.push({ gx: Math.round(gx) + dx, gy: topPlate, gz: Math.round(gz) + dz, color, materialType });
        }
      }
    }
    return true;
  }

  addRoundTile(opts) {
    return this.addRound({ ...opts, hPlates: 1, studs: false, tag: opts.tag || 'round_tile' });
  }

  addSlope({
    gx, gy, gz,
    w = 1, d = 2, hPlates = 3, dir = 0,
    color, materialType = 'opaque', isTile = false, topStuds = false,
    tag = 'slope', skipIfOccupied = false, ignoreOccupied = false,
  }) {
    const spanX = dir % 2 === 0 ? w : d;
    const spanZ = dir % 2 === 0 ? d : w;
    if (!ignoreOccupied && !this.checkAndClaim(gx, gy, gz, spanX, spanZ, hPlates, tag, { skipIfOccupied })) {
      return false;
    }

    const mat = this._resolveMaterial(materialType);
    const geo = this._getSlopeGeo(w, d, hPlates, isTile);
    const rotY = dir * (Math.PI / 2);
    const cx = (gx + spanX * 0.5) * STUD_PITCH;
    const cy = gy * PLATE_H;
    const cz = (gz + spanZ * 0.5) * STUD_PITCH;
    this._addInstance(`slope_${w}_${d}_${hPlates}_${isTile ? 't' : 's'}_${materialType}`, geo, mat, [cx, cy, cz], [0, rotY, 0], color);

    const ix = Math.round(gx);
    const iy = Math.round(gy);
    const iz = Math.round(gz);
    for (let x = ix; x < ix + spanX; x++) {
      for (let z = iz; z < iz + spanZ; z++) {
        for (let y = iy; y < iy + hPlates; y++) {
          this.opaqueOccupied.add(this._key(x, y, z));
        }
      }
    }

    if (topStuds && !isTile && d >= 2) {
      const topPlate = iy + hPlates;
      for (let i = 0; i < w; i++) {
        let sx = ix;
        let sz = iz;
        if (dir === 0) { sx = ix + i; sz = iz; }
        else if (dir === 1) { sx = ix; sz = iz + (w - 1 - i); }
        else if (dir === 2) { sx = ix + (w - 1 - i); sz = iz + d - 1; }
        else if (dir === 3) { sx = ix + d - 1; sz = iz + i; }
        this.pendingStuds.push({ gx: sx, gy: topPlate, gz: sz, color, materialType });
      }
    }
    return true;
  }

  addSlopeTile(opts) {
    return this.addSlope({ ...opts, isTile: true, topStuds: false, tag: opts.tag || 'slope_tile' });
  }

  addCurvedSlope({
    gx, gy, gz,
    w = 1, d = 2, hPlates = 2, dir = 0,
    color, materialType = 'opaque', tag = 'curved_slope', skipIfOccupied = false,
  }) {
    const spanX = dir % 2 === 0 ? w : d;
    const spanZ = dir % 2 === 0 ? d : w;
    if (!this.checkAndClaim(gx, gy, gz, spanX, spanZ, hPlates, tag, { skipIfOccupied })) {
      return false;
    }
    const mat = this._resolveMaterial(materialType);
    const geo = this._getCurvedSlopeGeo(w, d, hPlates);
    const rotY = dir * (Math.PI / 2);
    const cx = (gx + spanX * 0.5) * STUD_PITCH;
    const cy = gy * PLATE_H;
    const cz = (gz + spanZ * 0.5) * STUD_PITCH;
    this._addInstance(`cslope_${w}_${d}_${hPlates}_${materialType}`, geo, mat, [cx, cy, cz], [0, rotY, 0], color);
    return true;
  }

  addArch({
    gx, gy, gz,
    spanW = 4, depthD = 1, hPlates = 5, dir = 0,
    color, materialType = 'opaque', tag = 'arch', recordOccupancy = true,
  }) {
    const spanX = dir % 2 === 0 ? spanW : depthD;
    const spanZ = dir % 2 === 0 ? depthD : spanW;
    if (!this.checkAndClaim(gx, gy, gz, spanX, spanZ, hPlates, tag, { recordOccupancy })) {
      return false;
    }
    const mat = this._resolveMaterial(materialType);
    const geo = this._getArchGeo(spanW, depthD, hPlates);
    const rotY = dir * (Math.PI / 2);
    const cx = (gx + spanX * 0.5) * STUD_PITCH;
    const cy = gy * PLATE_H;
    const cz = (gz + spanZ * 0.5) * STUD_PITCH;
    this._addInstance(`arch_${spanW}_${depthD}_${hPlates}_${materialType}`, geo, mat, [cx, cy, cz], [0, rotY, 0], color);
    return true;
  }

  addBaluster({ gx, gy, gz, hPlates = 3, color, materialType = 'opaque', tag = 'baluster' }) {
    if (!this.checkAndClaim(gx, gy, gz, 1, 1, hPlates, tag)) return false;
    const mat = this._resolveMaterial(materialType);
    const geo = this._getBalusterGeo(hPlates);
    this._addInstance(`bal_${hPlates}_${materialType}`, geo, mat, [gx + 0.5, gy * PLATE_H, gz + 0.5], null, color);
    return true;
  }

  /**
   * Place a museum-grade 4-sided recessed framed mullioned window WITH exact edge-to-edge clearGlass
   * and optional flush thin louvered shutters (0.20 thick — NEVER bulky protruding blocks!).
   * dir: 0 (+Z front), 1 (+X right), 2 (-Z rear), 3 (-X left)
   */
  addFramedWindow({
    gx, gy, gz,
    wStuds = 3, hPlates = 6,
    dir = 0,
    frameColor = BRICK_COLORS.whitePure,
    shutterColor = null,
    tag = 'window',
  }) {
    const spanX = dir % 2 === 0 ? wStuds : 1;
    const spanZ = dir % 2 === 0 ? 1 : wStuds;
    const cx = (gx + spanX * 0.5) * STUD_PITCH;
    const cy = gy * PLATE_H;
    const cz = (gz + spanZ * 0.5) * STUD_PITCH;
    const rotY = dir * (Math.PI / 2);

    // 1. Crisp 4-sided wooden frame + cross muntin bars seated cleanly inside the masonry wall opening
    const frameGeo = this._getWindowFrameGeo(wStuds, hPlates);
    this._addInstance(`winframe_${wStuds}_${hPlates}_opaque`, frameGeo, this.materials.opaquePlastic, [cx, cy, cz], [0, rotY, 0], frameColor);

    // 2. Edge-to-edge translucent clearGlass filling 100% of the inner frame
    const glassW = Math.max(0.4, wStuds * STUD_PITCH - 0.36);
    const glassH = Math.max(0.4, hPlates * PLATE_H - 0.36);
    const glassKey = `winglass_${wStuds}_${hPlates}`;
    if (!this.geometries.has(glassKey)) {
      this.geometries.set(glassKey, new THREE.BoxGeometry(glassW, glassH, 0.08));
    }
    this._addInstance(glassKey, this.geometries.get(glassKey), this.materials.clearGlass, [cx, cy + hPlates * PLATE_H * 0.5, cz], [0, rotY, 0], BRICK_COLORS.clearGlass);

    // 3. Optional thin realistic slatted louvered shutters (0.20 thick!) hugging facade flush on left & right
    if (shutterColor !== null) {
      const shW = 0.72;
      const shH = hPlates * PLATE_H - 0.08;
      const shT = 0.18;
      const shKey = `shutter_${hPlates}`;
      if (!this.geometries.has(shKey)) {
        this.geometries.set(shKey, createBeveledBoxGeometry(shW, shH, shT, 0.025));
      }
      // Outward normal & lateral tangent by dir
      const nx = dir === 1 ? 1 : (dir === 3 ? -1 : 0);
      const nz = dir === 0 ? 1 : (dir === 2 ? -1 : 0);
      const tx = dir === 0 ? 1 : (dir === 2 ? -1 : 0);
      const tz = dir === 1 ? -1 : (dir === 3 ? 1 : 0);
      const outOff = 0.5 + shT * 0.5 + 0.01;
      const latOff = wStuds * 0.5 + shW * 0.5 + 0.04;

      for (const side of [-1, 1]) {
        const sx = cx + nx * outOff + tx * (side * latOff);
        const sz = cz + nz * outOff + tz * (side * latOff);
        this._addInstance(`${shKey}_opaque`, this.geometries.get(shKey), this.materials.opaquePlastic, [sx, cy + 0.04, sz], [0, rotY, 0], shutterColor);
        // Subtle louver slat ribs across shutter face
        const slatCount = Math.max(3, Math.floor(hPlates * 0.75));
        for (let k = 0; k < slatCount; k++) {
          const sy = cy + 0.24 + (k / Math.max(1, slatCount - 1)) * (shH - 0.44);
          this._addInstance(
            'slat_opaque',
            this._getBoxGeo(1, 1, 1),
            this.materials.opaquePlastic,
            [sx + nx * 0.06, sy, sz + nz * 0.06],
            [0, rotY, 0],
            BRICK_COLORS.slateDark,
            [0.52, 0.14, 0.08]
          );
        }
      }
    }
    // Mark opening occupied cleanly so walls never double-fill it
    this.reserveSpace(gx, gy, gz, spanX, spanZ, hPlates, tag);
  }

  addCone({ gx, gy, gz, span = 1, hPlates = 2, color, materialType = 'opaque', tag = 'cone', ignoreOccupied = false }) {
    if (!ignoreOccupied && !this.checkAndClaim(gx, gy, gz, span, span, hPlates, tag)) return false;
    const mat = this._resolveMaterial(materialType);
    const geo = this._getConeGeo(span, hPlates);
    const cx = (gx + span * 0.5) * STUD_PITCH;
    const cy = gy * PLATE_H;
    const cz = (gz + span * 0.5) * STUD_PITCH;
    this._addInstance(`cone_${span}_${hPlates}_${materialType}`, geo, mat, [cx, cy, cz], null, color);
    return true;
  }

  addLeafCluster({ x, y, z, rotY = 0, tiltX = 0, tiltZ = 0, scale = 1.0, color = BRICK_COLORS.brightGreen }) {
    this._addInstance(
      'leaf_cluster_foliage',
      this.leafClusterGeo,
      this.materials.foliagePlastic,
      [x, y, z],
      [tiltX, rotY, tiltZ],
      color,
      [scale, scale, scale]
    );
  }

  addFlower({ gx, gy, gz, color, centerColor = BRICK_COLORS.butter, yOffset = 0, free = false }) {
    const mat = this.materials.opaquePlastic;
    const cx = (gx + 0.5) * STUD_PITCH;
    const cy = gy * PLATE_H + yOffset;
    const cz = (gz + 0.5) * STUD_PITCH;
    if (!free && !this.checkAndClaim(gx, gy, gz, 1, 1, 1, 'flower', { skipIfOccupied: true })) {
      return false;
    }
    const ry = ((gx * 1.7 + gz * 2.3) % Math.PI);
    this._addInstance('flower_opaque', this.flowerGeo, mat, [cx, cy, cz], [0, ry, 0], color);
    this._addInstance('stud_opaque', this.studGeo, mat, [cx, cy + 0.21, cz], null, centerColor);
    return true;
  }

  addLilyPad({ x, y, z, color = BRICK_COLORS.meadow, rotY = 0, scale = 1.0 }) {
    this._addInstance('lilypad_foliage', this.lilyPadGeo, this.materials.foliagePlastic, [x, y, z], [0, rotY, 0], color, [scale, 1, scale]);
  }

  addWheel({ x, y, z, color = BRICK_COLORS.charcoal, rotEuler = [0, 0, 0], scale = 1.0 }) {
    this._addInstance('wheel_opaque', this.wheelGeo, this.materials.opaquePlastic, [x, y, z], rotEuler, color, [scale, scale, scale]);
  }

  addFreeBox({ x, y, z, w = 1, d = 1, hPlates = 1, color, materialType = 'opaque', rotEuler = [0, 0, 0], scale = [1, 1, 1] }) {
    const mat = this._resolveMaterial(materialType);
    const geo = this._getBoxGeo(w, d, hPlates);
    this._addInstance(`box_${w}_${d}_${hPlates}_${materialType}`, geo, mat, [x, y, z], rotEuler, color, scale);
  }

  placeWallCourseX(gx0, gx1, gy, gz, hPlates, color, stagger = false, skipRanges = [], tag = 'wallX') {
    let x = gx0;
    let first = true;
    while (x < gx1) {
      let skipped = false;
      for (const [a, b] of skipRanges) {
        if (x >= a && x < b) {
          x = b;
          skipped = true;
          break;
        }
      }
      if (skipped) continue;
      let limit = gx1;
      for (const [a] of skipRanges) {
        if (a > x) limit = Math.min(limit, a);
      }
      const rem = limit - x;
      const w = (first && stagger && rem >= 2)
        ? (rem !== 3 ? 2 : 1)
        : (rem >= 4 ? 4 : rem === 3 ? 3 : rem === 2 ? 2 : 1);
      first = false;
      this.addBrick({ gx: x, gy, gz, w, d: 1, hPlates, color, tag });
      x += w;
    }
  }

  placeWallCourseZ(gx, gy, gz0, gz1, hPlates, color, stagger = false, skipRanges = [], tag = 'wallZ') {
    let z = gz0;
    let first = true;
    while (z < gz1) {
      let skipped = false;
      for (const [a, b] of skipRanges) {
        if (z >= a && z < b) {
          z = b;
          skipped = true;
          break;
        }
      }
      if (skipped) continue;
      let limit = gz1;
      for (const [a] of skipRanges) {
        if (a > z) limit = Math.min(limit, a);
      }
      const rem = limit - z;
      const d = (first && stagger && rem >= 2)
        ? (rem !== 3 ? 2 : 1)
        : (rem >= 4 ? 4 : rem === 3 ? 3 : rem === 2 ? 2 : 1);
      first = false;
      this.addBrick({ gx, gy, gz: z, w: 1, d, hPlates, color, tag });
      z += d;
    }
  }

  build() {
    const emittedStuds = new Set();
    for (const s of this.pendingStuds) {
      const k = this._key(s.gx, s.gy, s.gz);
      if (this.opaqueOccupied.has(k) || emittedStuds.has(k)) continue;
      emittedStuds.add(k);
      const mat = this._resolveMaterial(s.materialType);
      const cx = (s.gx + 0.5) * STUD_PITCH;
      const cy = s.gy * PLATE_H;
      const cz = (s.gz + 0.5) * STUD_PITCH;
      this._addInstance(`stud_${s.materialType}`, this.studGeo, mat, [cx, cy, cz], null, s.color);
    }

    const group = new THREE.Group();
    group.name = this.name;
    let totalInstances = 0;

    for (const [key, batch] of this.batches.entries()) {
      const count = batch.items.length;
      if (count === 0) continue;
      totalInstances += count;

      const mesh = new THREE.InstancedMesh(batch.geometry, batch.material, count);
      mesh.name = key;

      const isTrans =
        batch.material === this.materials.transWater ||
        batch.material === this.materials.clearGlass ||
        batch.material === this.materials.smokeClear;

      mesh.castShadow = !isTrans;
      mesh.receiveShadow = !isTrans || batch.material === this.materials.transWater;
      if (isTrans) {
        mesh.renderOrder = batch.material === this.materials.smokeClear ? 4 : 2;
      }

      for (let i = 0; i < count; i++) {
        mesh.setMatrixAt(i, batch.items[i].matrix);
        this._color.setHex(batch.items[i].color);
        const j = 0.992 + (((i * 73 + key.length * 19) % 17) / 17) * 0.016;
        this._color.multiplyScalar(j);
        mesh.setColorAt(i, this._color);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      group.add(mesh);
    }

    group.userData.instanceCount = totalInstances;
    group.userData.drawCalls = this.batches.size;
    group.userData.overlapCount = this.rejectedCount;
    group.userData.skippedCount = this.skippedCount;
    return group;
  }
}
