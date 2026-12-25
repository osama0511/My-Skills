import * as THREE from 'three';

// Shared procedural wool-felt & cardstock bump + cylindrical 2.5D normal textures
let _feltBumpTex = null;
let _paperBumpTex = null;
let _contactShadowTex = null;
let _cylindricalNormalTex = null;

/**
 * Procedural cylindrical normal map (threejs-scene-director §5.3):
 * Breaks the 2.5D Flat-Normal Trap so real Three.js Key, Fill, and opposite Rim lights
 * produce authentic cross-body shading & crisp edge rim highlights on layered felt cutouts!
 */
function createCylindricalNormalMap(bendStrength = 0.68, width = 64) {
  if (_cylindricalNormalTex) return _cylindricalNormalTex;
  const data = new Uint8Array(width * 4);
  for (let i = 0; i < width; i++) {
    const u = (i / (width - 1)) * 2 - 1;
    const nx = u * bendStrength;
    const nz = Math.sqrt(Math.max(0.01, 1 - nx * nx));
    data[i * 4 + 0] = Math.round((nx * 0.5 + 0.5) * 255);
    data[i * 4 + 1] = 128;
    data[i * 4 + 2] = Math.round((nz * 0.5 + 0.5) * 255);
    data[i * 4 + 3] = 255;
  }
  _cylindricalNormalTex = new THREE.DataTexture(data, width, 1, THREE.RGBAFormat);
  _cylindricalNormalTex.colorSpace = THREE.NoColorSpace;
  _cylindricalNormalTex.needsUpdate = true;
  return _cylindricalNormalTex;
}

function createFeltBumpTexture() {
  if (_feltBumpTex) return _feltBumpTex;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  let seed = 4201;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  // Fine wool-felt fiber cross-hatch
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 3 + rand() * 8;
    const ang = rand() * Math.PI * 2;
    const v = 90 + Math.floor(rand() * 85);
    ctx.strokeStyle = `rgba(${v},${v},${v},0.28)`;
    ctx.lineWidth = 0.8 + rand() * 0.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  _feltBumpTex = new THREE.CanvasTexture(c);
  _feltBumpTex.wrapS = THREE.RepeatWrapping;
  _feltBumpTex.wrapT = THREE.RepeatWrapping;
  _feltBumpTex.repeat.set(0.55, 0.55);
  return _feltBumpTex;
}

function createPaperBumpTexture() {
  if (_paperBumpTex) return _paperBumpTex;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  let seed = 9187;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 112 + Math.floor(rand() * 34);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  _paperBumpTex = new THREE.CanvasTexture(c);
  _paperBumpTex.wrapS = THREE.RepeatWrapping;
  _paperBumpTex.wrapT = THREE.RepeatWrapping;
  return _paperBumpTex;
}

function createContactShadowTexture() {
  if (_contactShadowTex) return _contactShadowTex;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  // Deep grounded neutral charcoal-umber AO shadow (ZERO purple/blue halo on bright floors, crisp on dark rugs!)
  g.addColorStop(0, 'rgba(12, 8, 6, 0.94)');
  g.addColorStop(0.55, 'rgba(16, 12, 10, 0.58)');
  g.addColorStop(1, 'rgba(16, 12, 10, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  _contactShadowTex = new THREE.CanvasTexture(c);
  return _contactShadowTex;
}

/**
 * Handcrafted mottled wool-felt PBR material (exported so crowd puppets match hero craft style 1:1!).
 * Mottled fiber albedo CanvasTexture guarantees macro close-ups NEVER read as smooth matte plastic.
 */
export function makeFeltMat(hex) {
  const base = new THREE.Color(hex);
  const sheenCol = new THREE.Color(
    Math.min(1, base.r * 1.16 + 0.14),
    Math.min(1, base.g * 1.16 + 0.14),
    Math.min(1, base.b * 1.16 + 0.14)
  );
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, 128, 128);
  let s = (Math.round(base.r * 997) + Math.round(base.g * 571) + Math.round(base.b * 313) + 17) | 0;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  for (let i = 0; i < 650; i++) {
    const x = rnd() * 128;
    const y = rnd() * 128;
    const len = 3 + rnd() * 7;
    const ang = rnd() * Math.PI * 2;
    ctx.strokeStyle = rnd() > 0.5 ? 'rgba(255,248,236,0.14)' : 'rgba(20,12,8,0.15)';
    ctx.lineWidth = 0.8 + rnd() * 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  const albedoTex = new THREE.CanvasTexture(c);
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  albedoTex.wrapS = THREE.RepeatWrapping;
  albedoTex.wrapT = THREE.RepeatWrapping;
  albedoTex.repeat.set(0.65, 0.65);

  return new THREE.MeshPhysicalMaterial({
    map: albedoTex,
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
    sheen: 0.72,
    sheenRoughness: 0.82,
    sheenColor: sheenCol,
    normalMap: createCylindricalNormalMap(0.68),
    normalScale: new THREE.Vector2(0.85, 0.85),
    bumpMap: createFeltBumpTexture(),
    bumpScale: 0.048,
    envMapIntensity: 0.32,
    shadowSide: THREE.DoubleSide,
  });
}

function makeCardstockMat(hex) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hex),
    roughness: 0.86,
    metalness: 0.0,
    sheen: 0.20,
    sheenRoughness: 0.88,
    normalMap: createCylindricalNormalMap(0.55),
    normalScale: new THREE.Vector2(0.75, 0.75),
    bumpMap: createPaperBumpTexture(),
    bumpScale: 0.012,
    envMapIntensity: 0.36,
    shadowSide: THREE.DoubleSide,
  });
}

function makeGlossyEyeMat() {
  return new THREE.MeshPhysicalMaterial({
    color: 0x1b120e,
    roughness: 0.03,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.2,
  });
}

function makeBrassMat() {
  return new THREE.MeshStandardMaterial({
    color: 0xc99a3e,
    roughness: 0.36,
    metalness: 0.78,
  });
}

/**
 * Create a thick beveled 2.5D cutout centered around z = 0 with crisp soft edges.
 */
function extrudeCutout(shape, depth = 0.22, bevel = 0.045) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.02, depth - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 32,
  });
  geo.translate(0, 0, -(depth - bevel * 2) / 2);
  geo.computeVertexNormals();
  return geo;
}

function squircleShape(rx, ry, cheekBulge = 0.06, power = 2.2) {
  const shape = new THREE.Shape();
  const segs = 64;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const sx = Math.sign(ca) * Math.pow(Math.abs(ca), 2 / power);
    const sy = Math.sign(sa) * Math.pow(Math.abs(sa), 2 / power);
    const bulge = sa < 0 ? 1 + cheekBulge * Math.pow(Math.abs(sa), 1.4) : 1;
    const x = sx * rx * bulge;
    const y = sy * ry;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function roundedRectShape(w, h, r) {
  const hw = w / 2;
  const hh = h / 2;
  const rr = Math.min(r, hw, hh);
  const s = new THREE.Shape();
  s.moveTo(-hw + rr, -hh);
  s.lineTo(hw - rr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rr);
  s.lineTo(hw, hh - rr);
  s.quadraticCurveTo(hw, hh, hw - rr, hh);
  s.lineTo(-hw + rr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rr);
  s.lineTo(-hw, -hh + rr);
  s.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
  return s;
}

function capsuleShape(w, h) {
  return roundedRectShape(w, h, w * 0.48);
}

function addRunningStitches(parent, x0, x1, y, z, count, mat) {
  const geo = new THREE.CapsuleGeometry(0.025, 0.09, 4, 6);
  geo.rotateZ(Math.PI / 2);
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x0 + (x1 - x0) * t, y, z);
    parent.add(m);
  }
}

function addBrassButton(parent, x, y, z, radius, brassMat, threadMat) {
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.06, 16), brassMat);
  btn.rotation.x = Math.PI / 2;
  btn.position.set(x, y, z);
  btn.castShadow = true;
  parent.add(btn);

  const barGeo = new THREE.BoxGeometry(radius * 0.9, 0.025, 0.03);
  const b1 = new THREE.Mesh(barGeo, threadMat);
  b1.position.set(x, y, z + 0.035);
  b1.rotation.z = Math.PI / 4;
  parent.add(b1);
  const b2 = new THREE.Mesh(barGeo, threadMat);
  b2.position.set(x, y, z + 0.035);
  b2.rotation.z = -Math.PI / 4;
  parent.add(b2);
}

/**
 * Archetype recipes ported directly from /felt-chibi-characters (zero fixed character names).
 */
export const PUPPET_RECIPES = {
  explorer: {
    hairStyle: 'curly_beanie',
    outfitStyle: 'utility_vest',
    palette: {
      skin: '#ecc3a0',
      cheek: '#de7a6a',
      nose: '#d89378',
      hair: '#3a251b',
      hat: '#d89b30',
      hatBand: '#ba7e22',
      shirt: '#ece2ce',
      mainOutfit: '#496947',
      pants: '#5c4535',
      accent: '#c95542',
      shoe: '#3e291f',
      thread: '#f5ead4',
    },
  },
  storyteller: {
    hairStyle: 'space_buns',
    outfitStyle: 'pleated_jumper',
    palette: {
      skin: '#f3d3b8',
      cheek: '#e7867c',
      nose: '#d89882',
      hair: '#2e2538',
      hat: '#e2a338',
      hatBand: '#397d88',
      shirt: '#c95b45',
      mainOutfit: '#2c5e6e',
      pants: '#f2e9da',
      accent: '#82aa9b',
      shoe: '#7b4a2f',
      thread: '#f4e5c4',
    },
  },
};

/**
 * Reaction presets (angle degrees in Z-plane: positive swings L arm out/up, negative swings R arm out/up).
 */
const REACTION_POSES = {
  Neutral: { armL: -18, foreL: 10, armR: 18, foreR: -10, headTilt: 0, expr: 'Neutral' },
  Happy: { armL: 118, foreL: 18, armR: -118, foreR: -18, headTilt: 4, expr: 'Happy' },
  Shocked: { armL: 92, foreL: 48, armR: -92, foreR: -48, headTilt: -3, expr: 'Shocked' },
  Angry: { armL: 34, foreL: -68, armR: -34, foreR: 68, headTilt: 0, expr: 'Angry' },
  Thinking: { armL: 28, foreL: -62, armR: -78, foreR: -66, headTilt: -8, expr: 'Thinking' },
  Talk_Open: { armL: 38, foreL: 22, armR: 18, foreR: -10, headTilt: 3, expr: 'Talk_Open' },
};

/**
 * Build a 2.5D Layered Felt & Cardstock Chibi Puppet scaled to match the toy-brick village (~7.8 units tall).
 * Follows the exact symmetric depth ladder (Back -Z -> Front +Z facing camera):
 *   Back Hair (-0.16) -> Legs (-0.09) -> Neck (-0.12) -> Core (0) -> Front Hair (+0.06)
 *   -> Outfit (+0.14) -> Face (+0.16..+0.28) -> Details (+0.23) -> Arms (+0.26) -> Hat (+0.32)
 */
export function createFeltPuppet(recipeKey = 'explorer', worldPos = [0, 0.4, 0], baseYawDeg = 0) {
  const recipe = PUPPET_RECIPES[recipeKey] || PUPPET_RECIPES.explorer;
  const pal = recipe.palette;

  const skinMat = makeCardstockMat(pal.skin);
  const cheekMat = makeFeltMat(pal.cheek);
  const noseMat = makeCardstockMat(pal.nose);
  const hairMat = makeFeltMat(pal.hair);
  const hatMat = makeFeltMat(pal.hat);
  const hatBandMat = makeFeltMat(pal.hatBand);
  const shirtMat = makeFeltMat(pal.shirt);
  const outfitMat = makeFeltMat(pal.mainOutfit);
  const pantsMat = makeFeltMat(pal.pants);
  const accentMat = makeFeltMat(pal.accent);
  const shoeMat = makeFeltMat(pal.shoe);
  const threadMat = makeFeltMat(pal.thread);
  const eyeMat = makeGlossyEyeMat();
  const whiteCatchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const warmIrisMat = new THREE.MeshBasicMaterial({ color: 0x5c3622 });
  const mouthDarkMat = new THREE.MeshBasicMaterial({ color: 0x4b2220 });
  const mouthPinkMat = new THREE.MeshBasicMaterial({ color: 0xd96868 });
  const brassMat = makeBrassMat();

  const root = new THREE.Group();
  root.name = `FeltPuppet_${recipeKey}`;
  root.position.set(worldPos[0], worldPos[1], worldPos[2]);
  root.userData.baseYawRad = (baseYawDeg * Math.PI) / 180;
  root.userData.is25D = true;
  root.userData.planeNormal = new THREE.Vector3(0, 0, 1);
  root.userData.planeNormalSpace = 'local';
  root.rotation.y = root.userData.baseYawRad;

  // Tight Grounded Neutral Charcoal-Umber Contact AO Shadows strictly under boot soles (polygonOffset -> never buried by rugs!)
  const shadowMat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.90,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const shadowDecal = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.4), shadowMat);
  shadowDecal.rotation.x = -Math.PI / 2;
  shadowDecal.position.set(0, 0.018, 0.04);
  shadowDecal.renderOrder = 12;
  root.add(shadowDecal);
  for (const side of [-1, 1]) {
    const bsh = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.72), shadowMat);
    bsh.rotation.x = -Math.PI / 2;
    bsh.position.set(side * 0.68, 0.024, 0.05);
    bsh.renderOrder = 13;
    root.add(bsh);
  }

  // Grounded Waist-Pivot Rig (v4.0): legs remain 100% FLAT & PLANTED on floor/rug while waistPivot leans expressively!
  const feetBounce = new THREE.Group();
  root.add(feetBounce);
  const waistPivot = new THREE.Group();
  waistPivot.position.set(0, 1.56, 0);
  feetBounce.add(waistPivot);
  const bodyBounce = new THREE.Group();
  bodyBounce.position.set(0, -1.56, 0);
  waistPivot.add(bodyBounce);

  const castShadow = (obj) => {
    obj.castShadow = true;
    obj.receiveShadow = true;
    return obj;
  };

  // --- ARTICULATED HINGED LEGS & BOOTS attached to grounded feetBounce (y: 0.0..1.56, z: -0.09) ---
  const buildLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.68, 1.56, -0.09);
    feetBounce.add(hip);
    const leg = castShadow(new THREE.Mesh(extrudeCutout(capsuleShape(0.86, 1.38), 0.22, 0.045), pantsMat));
    leg.position.set(0, -0.58, 0);
    hip.add(leg);
    const shoe = castShadow(new THREE.Mesh(extrudeCutout(roundedRectShape(1.12, 0.56, 0.26), 0.28, 0.05), shoeMat));
    shoe.position.set(side * 0.04, -1.27, 0.11);
    hip.add(shoe);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.07, 0.24), threadMat);
    sole.position.set(side * 0.04, -1.48, 0.12);
    hip.add(sole);
    return hip;
  };
  const legL = buildLeg(-1);
  const legR = buildLeg(1);

  // --- TORSO CORE (y: 1.55..4.15, z: 0.0) ---
  const torsoShape = roundedRectShape(2.68, 2.52, 0.72);
  const torso = castShadow(new THREE.Mesh(extrudeCutout(torsoShape, 0.28, 0.055), shirtMat));
  torso.position.set(0, 2.86, 0.0);
  bodyBounce.add(torso);

  // --- OUTFIT LAYER (z: +0.14) ---
  if (recipe.outfitStyle === 'utility_vest') {
    // Open sage felt vest panels framing cream shirt
    for (const side of [-1, 1]) {
      const panel = castShadow(new THREE.Mesh(extrudeCutout(roundedRectShape(1.02, 2.28, 0.28), 0.20, 0.04), outfitMat));
      panel.position.set(side * 0.80, 2.82, 0.14);
      bodyBounce.add(panel);
      // Pocket
      const pock = new THREE.Mesh(extrudeCutout(roundedRectShape(0.68, 0.52, 0.12), 0.10, 0.02), accentMat);
      pock.position.set(side * 0.78, 2.22, 0.24);
      bodyBounce.add(pock);
      addBrassButton(bodyBounce, side * 0.44, 3.05, 0.26, 0.11, brassMat, threadMat);
    }
    // Red terracotta neckerchief scarf
    const scarf = castShadow(new THREE.Mesh(extrudeCutout(roundedRectShape(1.75, 0.46, 0.20), 0.22, 0.04), accentMat));
    scarf.position.set(0, 3.92, 0.22);
    bodyBounce.add(scarf);
    addRunningStitches(bodyBounce, -1.12, -0.45, 1.88, 0.26, 3, threadMat);
    addRunningStitches(bodyBounce, 0.45, 1.12, 1.88, 0.26, 3, threadMat);
  } else {
    // Pleated teal jumper dress with cream running stitches & brass buttons
    const skirtShape = new THREE.Shape();
    skirtShape.moveTo(-1.18, 1.15);
    skirtShape.lineTo(1.18, 1.15);
    skirtShape.lineTo(1.62, -1.32);
    skirtShape.quadraticCurveTo(0, -1.52, -1.62, -1.32);
    skirtShape.closePath();
    const jumper = castShadow(new THREE.Mesh(extrudeCutout(skirtShape, 0.22, 0.045), outfitMat));
    jumper.position.set(0, 2.66, 0.14);
    bodyBounce.add(jumper);

    const strapL = new THREE.Mesh(extrudeCutout(roundedRectShape(0.42, 0.75, 0.10), 0.16, 0.03), outfitMat);
    strapL.position.set(-0.68, 3.85, 0.18);
    bodyBounce.add(strapL);
    const strapR = strapL.clone();
    strapR.position.x = 0.68;
    bodyBounce.add(strapR);

    addBrassButton(bodyBounce, -0.68, 3.45, 0.27, 0.12, brassMat, threadMat);
    addBrassButton(bodyBounce, 0.68, 3.45, 0.27, 0.12, brassMat, threadMat);
    addRunningStitches(bodyBounce, -1.25, 1.25, 1.56, 0.27, 6, threadMat);
    // Waist ribbon
    const ribbon = new THREE.Mesh(extrudeCutout(roundedRectShape(2.26, 0.28, 0.12), 0.12, 0.025), accentMat);
    ribbon.position.set(0, 2.66, 0.24);
    bodyBounce.add(ribbon);
  }

  // --- NECK (placed strictly behind chin plane to prevent bleed-through) ---
  const neck = new THREE.Mesh(extrudeCutout(capsuleShape(0.82, 0.72), 0.18, 0.03), skinMat);
  neck.position.set(0, 4.18, -0.14);
  bodyBounce.add(neck);

  // --- HEAD GROUP (pivots gently for tilt & thinking pose) ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 4.4, 0);
  bodyBounce.add(headPivot);

  const headCenterY = 1.38;
  const headRx = recipeKey === 'explorer' ? 1.98 : 1.84;
  const headRy = recipeKey === 'explorer' ? 1.72 : 1.66;

  // Back Hair Layer (z: -0.16)
  if (recipe.hairStyle === 'space_buns') {
    const backHair = castShadow(new THREE.Mesh(extrudeCutout(squircleShape(headRx + 0.34, headRy + 0.22, 0.08), 0.26, 0.05), hairMat));
    backHair.position.set(0, headCenterY + 0.08, -0.16);
    headPivot.add(backHair);
    for (const side of [-1, 1]) {
      const bun = castShadow(new THREE.Mesh(extrudeCutout(squircleShape(0.76, 0.74, 0.0, 2.0), 0.28, 0.06), hairMat));
      bun.position.set(side * (headRx + 0.18), headCenterY + 1.36, -0.06);
      headPivot.add(bun);
      const tie = new THREE.Mesh(extrudeCutout(roundedRectShape(0.72, 0.28, 0.12), 0.18, 0.03), hatMat);
      tie.position.set(side * (headRx - 0.14), headCenterY + 0.94, 0.12);
      tie.rotation.z = side * -0.5;
      headPivot.add(tie);
    }
  } else {
    const backHair = castShadow(new THREE.Mesh(extrudeCutout(squircleShape(headRx + 0.28, headRy + 0.18, 0.12), 0.26, 0.05), hairMat));
    backHair.position.set(0, headCenterY + 0.04, -0.16);
    headPivot.add(backHair);
  }

  // Ears
  for (const side of [-1, 1]) {
    const ear = castShadow(new THREE.Mesh(extrudeCutout(squircleShape(0.42, 0.48, 0, 2.0), 0.18, 0.04), skinMat));
    ear.position.set(side * (headRx + 0.10), headCenterY - 0.15, -0.02);
    headPivot.add(ear);
  }

  // Main Cardstock Head Core (z: 0.0)
  const headMesh = castShadow(new THREE.Mesh(extrudeCutout(squircleShape(headRx, headRy, 0.06, 2.2), 0.26, 0.055), skinMat));
  headMesh.position.set(0, headCenterY, 0.0);
  headPivot.add(headMesh);

  // Front Hair Bangs & Side Locks (z: +0.08)
  const bangsShape = new THREE.Shape();
  bangsShape.moveTo(-headRx - 0.1, 0.15);
  bangsShape.quadraticCurveTo(-headRx * 0.9, headRy + 0.35, 0, headRy + 0.35);
  bangsShape.quadraticCurveTo(headRx * 0.9, headRy + 0.35, headRx + 0.1, 0.15);
  bangsShape.quadraticCurveTo(headRx * 0.55, 0.85, headRx * 0.2, 0.52);
  bangsShape.quadraticCurveTo(0, 0.92, -headRx * 0.32, 0.54);
  bangsShape.quadraticCurveTo(-headRx * 0.65, 0.90, -headRx - 0.1, 0.15);
  const bangs = castShadow(new THREE.Mesh(extrudeCutout(bangsShape, 0.28, 0.04), hairMat));
  bangs.position.set(0, headCenterY + 0.08, 0.08);
  headPivot.add(bangs);

  // Warm Yellow Knit Beanie for Explorer archetype (z: +0.20..+0.32)
  if (recipe.hairStyle === 'curly_beanie') {
    const domeShape = new THREE.Shape();
    domeShape.moveTo(-headRx - 0.08, 0.1);
    domeShape.quadraticCurveTo(-headRx * 0.9, 1.55, 0, 1.65);
    domeShape.quadraticCurveTo(headRx * 0.9, 1.55, headRx + 0.08, 0.1);
    domeShape.closePath();
    const dome = castShadow(new THREE.Mesh(extrudeCutout(domeShape, 0.30, 0.055), hatMat));
    dome.position.set(0, headCenterY + 0.82, 0.16);
    headPivot.add(dome);

    const cuff = castShadow(new THREE.Mesh(extrudeCutout(roundedRectShape(headRx * 2.18, 0.64, 0.28), 0.26, 0.055), hatBandMat));
    cuff.position.set(0, headCenterY + 0.98, 0.26);
    headPivot.add(cuff);
    addRunningStitches(headPivot, -1.5, 1.5, headCenterY + 0.98, 0.40, 6, threadMat);
  }

  // Cheeks & Nose (z: +0.16)
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.32, 18), cheekMat);
    cheek.scale.set(1.25, 0.72, 1);
    cheek.position.set(side * 1.12, headCenterY - 0.48, 0.155);
    headPivot.add(cheek);
  }
  const nose = new THREE.Mesh(extrudeCutout(capsuleShape(0.24, 0.18), 0.10, 0.03), noseMat);
  nose.position.set(0, headCenterY - 0.34, 0.18);
  headPivot.add(nose);

  // --- EXPRESSIVE FACE RIG (8 stepped 1-frame expression sets!) ---
  const exprGroups = {};
  const makeExpr = (name) => {
    const g = new THREE.Group();
    g.position.set(0, headCenterY, 0.18);
    g.visible = name === 'Neutral';
    headPivot.add(g);
    exprGroups[name] = g;
    return g;
  };

  const addBeanEye = (parent, x, y, sx = 1, sy = 1, pupilShiftX = 0) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 14), eyeMat);
    eye.scale.set(0.95 * sx, 1.28 * sy, 0.35);
    eye.position.set(x + pupilShiftX, y, 0);
    parent.add(eye);
    const iris = new THREE.Mesh(new THREE.CircleGeometry(0.14, 12), warmIrisMat);
    iris.position.set(x + pupilShiftX, y - 0.10 * sy, 0.095);
    parent.add(iris);
    const hi1 = new THREE.Mesh(new THREE.CircleGeometry(0.08, 12), whiteCatchMat);
    hi1.position.set(x - 0.08 + pupilShiftX, y + 0.12 * sy, 0.105);
    parent.add(hi1);
    const hi2 = new THREE.Mesh(new THREE.CircleGeometry(0.04, 10), whiteCatchMat);
    hi2.position.set(x + 0.09 + pupilShiftX, y - 0.04 * sy, 0.105);
    parent.add(hi2);
  };

  const addBrow = (parent, x, y, rotDeg) => {
    const b = new THREE.Mesh(extrudeCutout(capsuleShape(0.56, 0.16), 0.06, 0.02), hairMat);
    b.position.set(x, y, 0.04);
    b.rotation.z = (rotDeg * Math.PI) / 180;
    parent.add(b);
  };

  // Neutral
  {
    const g = makeExpr('Neutral');
    addBeanEye(g, -0.72, -0.05);
    addBeanEye(g, 0.72, -0.05);
    addBrow(g, -0.72, 0.48, 8);
    addBrow(g, 0.72, 0.48, -8);
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.042, 8, 16, Math.PI), mouthDarkMat);
    smile.rotation.z = Math.PI;
    smile.position.set(0, -0.58, 0.02);
    g.add(smile);
  }

  // Happy (^ ^ crescent eyes + big open smile)
  {
    const g = makeExpr('Happy');
    for (const side of [-1, 1]) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.065, 8, 16, Math.PI), eyeMat);
      arc.position.set(side * 0.72, -0.10, 0.04);
      g.add(arc);
    }
    addBrow(g, -0.72, 0.56, 14);
    addBrow(g, 0.72, 0.56, -14);
    const open = new THREE.Mesh(new THREE.CircleGeometry(0.32, 18, Math.PI, Math.PI), mouthDarkMat);
    open.position.set(0, -0.54, 0.03);
    g.add(open);
    const tongue = new THREE.Mesh(new THREE.CircleGeometry(0.18, 14, Math.PI, Math.PI), mouthPinkMat);
    tongue.position.set(0, -0.66, 0.04);
    g.add(tongue);
  }

  // Shocked (wide white sclera + tiny pupils + O mouth)
  {
    const g = makeExpr('Shocked');
    for (const side of [-1, 1]) {
      const scl = new THREE.Mesh(new THREE.CircleGeometry(0.36, 18), whiteCatchMat);
      scl.position.set(side * 0.72, -0.02, 0.01);
      g.add(scl);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.33, 0.39, 18), eyeMat);
      ring.position.set(side * 0.72, -0.02, 0.02);
      g.add(ring);
      const p = new THREE.Mesh(new THREE.CircleGeometry(0.11, 14), eyeMat);
      p.position.set(side * 0.72, -0.02, 0.03);
      g.add(p);
    }
    addBrow(g, -0.72, 0.64, 18);
    addBrow(g, 0.72, 0.64, -18);
    const oMouth = new THREE.Mesh(new THREE.CircleGeometry(0.24, 16), mouthDarkMat);
    oMouth.scale.set(0.82, 1.15, 1);
    oMouth.position.set(0, -0.74, 0.03);
    g.add(oMouth);
  }

  // Angry (V-furrowed brows + shout mouth)
  {
    const g = makeExpr('Angry');
    addBeanEye(g, -0.72, -0.08, 1.0, 0.85);
    addBeanEye(g, 0.72, -0.08, 1.0, 0.85);
    addBrow(g, -0.68, 0.38, -24);
    addBrow(g, 0.68, 0.38, 24);
    const frown = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 8, 16, Math.PI), mouthDarkMat);
    frown.position.set(0, -0.82, 0.03);
    g.add(frown);
  }

  // Thinking (sideways glancing pupils + asymmetric brows)
  {
    const g = makeExpr('Thinking');
    addBeanEye(g, -0.72, -0.04, 0.96, 1.0, 0.14);
    addBeanEye(g, 0.72, -0.04, 0.96, 1.0, 0.14);
    addBrow(g, -0.72, 0.56, 14);
    addBrow(g, 0.72, 0.40, -6);
    const line = new THREE.Mesh(extrudeCutout(capsuleShape(0.46, 0.08), 0.04, 0.015), mouthDarkMat);
    line.position.set(0.12, -0.70, 0.03);
    line.rotation.z = 0.16;
    g.add(line);
  }

  // Talk_Open
  {
    const g = makeExpr('Talk_Open');
    addBeanEye(g, -0.72, -0.05);
    addBeanEye(g, 0.72, -0.05);
    addBrow(g, -0.72, 0.50, 10);
    addBrow(g, 0.72, 0.50, -10);
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.22, 16), mouthDarkMat);
    m.scale.set(1.1, 0.85, 1);
    m.position.set(0, -0.68, 0.03);
    g.add(m);
  }

  // Closed Blink set
  const blinkGroup = makeExpr('Blink');
  for (const side of [-1, 1]) {
    const lid = new THREE.Mesh(extrudeCutout(capsuleShape(0.48, 0.09), 0.04, 0.015), eyeMat);
    lid.position.set(side * 0.72, -0.08, 0.03);
    blinkGroup.add(lid);
  }
  const bSmile = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.042, 8, 16, Math.PI), mouthDarkMat);
  bSmile.rotation.z = Math.PI;
  bSmile.position.set(0, -0.58, 0.02);
  blinkGroup.add(bSmile);

  // --- ARTICULATED 2-SEGMENT ARMS (cleanly in front of torso z: +0.26) ---
  const buildArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 1.44, 3.68, 0.28);
    bodyBounce.add(shoulder);

    const upper = castShadow(new THREE.Mesh(extrudeCutout(capsuleShape(0.72, 1.15), 0.20, 0.045), recipe.outfitStyle === 'utility_vest' ? shirtMat : outfitMat));
    upper.position.set(0, -0.45, 0);
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.95, 0.03);
    shoulder.add(elbow);

    const forearm = castShadow(new THREE.Mesh(extrudeCutout(capsuleShape(0.64, 0.96), 0.18, 0.04), recipe.outfitStyle === 'utility_vest' ? shirtMat : outfitMat));
    forearm.position.set(0, -0.38, 0);
    elbow.add(forearm);

    const hand = castShadow(new THREE.Mesh(extrudeCutout(squircleShape(0.36, 0.34, 0, 2.0), 0.18, 0.04), skinMat));
    hand.position.set(0, -0.92, 0.03);
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const armL = buildArm(-1);
  const armR = buildArm(1);

  // State machine for expressions, blinks, squash/stretch pops, and Z-Lock tracking
  let activeExpr = 'Neutral';
  let desiredExpr = 'Neutral';
  let reactionTimer = 0;
  let blinkPhase = recipeKey === 'explorer' ? 1.8 : 3.2;
  let targetPose = { ...REACTION_POSES.Neutral };
  let curPose = { ...REACTION_POSES.Neutral };

  const applyExpr = (name) => {
    activeExpr = name;
    for (const [k, grp] of Object.entries(exprGroups)) {
      grp.visible = k === name;
    }
  };

  const setExpression = (name) => {
    desiredExpr = exprGroups[name] ? name : 'Neutral';
    applyExpr(desiredExpr);
  };

  const triggerReaction = (poseName = 'Happy') => {
    const p = REACTION_POSES[poseName] || REACTION_POSES.Happy;
    targetPose = { ...p };
    setExpression(p.expr);
    reactionTimer = 0.28; // crisp ~8-frame pop at 30fps
  };

  const degToRad = (d) => (d * Math.PI) / 180;

  // Apply initial resting pose
  const setPoseInstant = (poseName) => {
    const p = REACTION_POSES[poseName] || REACTION_POSES.Neutral;
    targetPose = { ...p };
    curPose = { ...p };
    armL.shoulder.rotation.z = degToRad(-curPose.armL);
    armL.elbow.rotation.z = degToRad(-curPose.foreL);
    armR.shoulder.rotation.z = degToRad(-curPose.armR);
    armR.elbow.rotation.z = degToRad(-curPose.foreR);
    headPivot.rotation.z = degToRad(curPose.headTilt);
  };
  setPoseInstant('Neutral');

  // Hand-parented prop helper with gravity-lock + hidden-prop Box3 collapse (prevents Three.js phantom EDGE_CLIPPED!)
  const handProps = [];
  const attachHandProp = (side, propObj, { gravityLock = true } = {}) => {
    const arm = side < 0 ? armL : armR;
    arm.handGroup.add(propObj);
    const entry = { side, arm, propObj, gravityLock };
    handProps.push(entry);
    return {
      setVisible(vis) {
        propObj.visible = Boolean(vis);
        // CRITICAL: Box3.setFromObject traverses invisible children -> collapse scale to 0.0001 when hidden!
        propObj.scale.setScalar(vis ? 1 : 0.0001);
      },
    };
  };

  const update = (t, dt, cameraPos, zLockOrOpts = true) => {
    const opts = typeof zLockOrOpts === 'boolean' ? { zLockEnabled: zLockOrOpts } : (zLockOrOpts || {});
    const { zLockEnabled = true, strideSpeed = 0, leanZ = 0, forceYawDeg = null } = opts;

    // 1. 2.5D Clamped-Yaw / Partial Cylindrical Tracking (or explicit 3/4 character-to-character forceYawDeg!)
    if (forceYawDeg !== null) {
      root.rotation.set(0, degToRad(forceYawDeg), 0);
    } else if (cameraPos) {
      const dx = cameraPos.x - root.position.x;
      const dz = cameraPos.z - root.position.z;
      const camYaw = Math.atan2(dx, dz);
      const baseYaw = root.userData.baseYawRad;
      let diff = Math.atan2(Math.sin(baseYaw - camYaw), Math.cos(baseYaw - camYaw));
      const maxBeta = zLockEnabled ? degToRad(38) : degToRad(60);
      diff = zLockEnabled
        ? THREE.MathUtils.clamp(diff * 0.28, -maxBeta, maxBeta)
        : THREE.MathUtils.clamp(diff, -maxBeta, maxBeta);
      root.rotation.set(0, camYaw + diff, 0);
    } else {
      root.rotation.set(0, root.userData.baseYawRad, 0);
    }

    // 2. Gentle living breathing motion + running stride bounce
    const breathe = Math.sin(t * 2.4 + (recipeKey === 'explorer' ? 0 : 1.7)) * 0.015;
    const runHop = strideSpeed > 0 ? Math.abs(Math.sin(t * strideSpeed)) * 0.34 : 0;

    // 3. 7-frame squash & stretch reaction pop (2f anticipation -> 2f stretch overshoot -> 1f land -> 2f settle)
    let sx = 1.0 - breathe * 0.4;
    let sy = 1.0 + breathe;
    let hopY = 0;

    if (reactionTimer > 0) {
      reactionTimer = Math.max(0, reactionTimer - dt);
      const p = 1 - reactionTimer / 0.28; // 0 -> 1
      if (p < 0.24) {
        const k = p / 0.24;
        sy = 1.0 - 0.09 * k;
        sx = 1.0 + 0.07 * k;
      } else if (p < 0.56) {
        const k = (p - 0.24) / 0.32;
        sy = 0.91 + 0.22 * k;
        sx = 1.07 - 0.16 * k;
        hopY = Math.sin(k * Math.PI) * 0.52;
      } else if (p < 0.76) {
        const k = (p - 0.56) / 0.20;
        sy = 1.13 - 0.18 * k;
        sx = 0.91 + 0.14 * k;
      } else {
        const k = (p - 0.76) / 0.24;
        sy = 0.95 + 0.05 * k;
        sx = 1.05 - 0.05 * k;
      }
    }

    waistPivot.scale.set(sx, sy, 1);
    waistPivot.rotation.z = degToRad(leanZ + (strideSpeed > 0 ? Math.sin(t * strideSpeed) * 4.5 : 0));
    feetBounce.position.y = hopY + runHop;
    if (strideSpeed > 0) {
      const sw = Math.sin(t * strideSpeed) * 0.42;
      legL.rotation.x = sw;
      legR.rotation.x = -sw;
    } else {
      legL.rotation.x = 0;
      legR.rotation.x = 0;
    }

    // 4. Smoothly interpolate arm poses & head tilt (armL: + raises UP-OUT, armR: - raises UP-OUT!)
    const damp = Math.min(1, dt * 14);
    curPose.armL += (targetPose.armL - curPose.armL) * damp;
    curPose.foreL += (targetPose.foreL - curPose.foreL) * damp;
    curPose.armR += (targetPose.armR - curPose.armR) * damp;
    curPose.foreR += (targetPose.foreR - curPose.foreR) * damp;
    curPose.headTilt += (targetPose.headTilt - curPose.headTilt) * damp;

    const idleSway = Math.sin(t * 1.9 + (recipeKey === 'explorer' ? 0.5 : 2.1)) * 3.0;
    const runArm = strideSpeed > 0 ? Math.sin(t * strideSpeed) * 32 : 0;
    armL.shoulder.rotation.z = degToRad(-(curPose.armL + idleSway + runArm));
    armL.elbow.rotation.z = degToRad(-curPose.foreL);
    armR.shoulder.rotation.z = degToRad(-(curPose.armR - idleSway - runArm));
    armR.elbow.rotation.z = degToRad(-curPose.foreR);
    headPivot.rotation.z = degToRad(curPose.headTilt + idleSway * 0.25);

    // Keep gravity-locked hand props (lanterns, sacks) hanging vertically plumb regardless of waist/arm tilt!
    for (const hp of handProps) {
      if (hp.gravityLock && hp.propObj.visible) {
        hp.propObj.rotation.z = -(waistPivot.rotation.z + hp.arm.shoulder.rotation.z + hp.arm.elbow.rotation.z);
      }
    }

    // 5. Natural periodic 3-frame blink (NEVER blink during Angry, Happy, Shocked, or Panic!)
    blinkPhase -= dt;
    if (blinkPhase <= 0 && desiredExpr !== 'Happy' && desiredExpr !== 'Shocked' && desiredExpr !== 'Angry') {
      if (blinkPhase > -0.11) {
        if (activeExpr !== 'Blink') applyExpr('Blink');
      } else {
        applyExpr(desiredExpr);
        blinkPhase = 3.2 + ((Math.sin(t * 12.7) + 1) * 1.1);
      }
    } else if (activeExpr === 'Blink' && blinkPhase > 0) {
      applyExpr(desiredExpr);
    }
  };

  return {
    group: root,
    bodyGroup: feetBounce,
    setExpression,
    triggerReaction,
    setPoseInstant,
    attachHandProp,
    update,
  };
}
