/**
 * vehiclesAndCast.js — Handcrafted Vintage European Town Cars & Living V6.2 Plush Cast
 * for `v63-360-avenue` (strictly honoring `src/worldContract.js` to 0.00 cm precision).
 *
 * Craftsmanship & Engineering Standards:
 *  - Sculpted vintage European miniature town cars (Laika / Pixar handcrafted silhouette):
 *    beveled body shells, lofted tapered hoods, sweeping wheel-arch fenders, brass radiator
 *    grilles + circular hood emblems, twin glowing brass headlamps, red oval tail-lights,
 *    curved chrome/brass bumpers, wooden roof luggage racks + bound suitcases/crates,
 *    transparent cabin glass revealing seated V6.2 Plush Drivers steering inside, and
 *    4 independently spinning spoked rubber-and-brass wheels driven strictly by
 *    Zero-Treadmill `theta = distTraveled / wheelRadius` (wheelRadius = 0.40, bottom y = 0.000).
 *  - ERR-45 compliant: MeshStandardMaterial for all car lacquer, brass, chrome & rubber
 *    (zero MeshPhysicalMaterial clearcoat stalls).
 *  - ERR-50 / ERR-44 compliant: translucent headlight cone beams & lens halos placed strictly
 *    in `atmosScene` (never in main `scene` so GTAOPass never stamps dark squares).
 *  - V6.2 Plush Felt Cast: Hero Walker on East sidewalk, 4 living Balcony Residents planted
 *    strictly at y = 4.42 (arms clearing railings at y = 5.42), and 2 West-sidewalk walkers,
 *    all driven by C1-smooth zero-treadmill `evaluatePathWalk`, `layerGesture`,
 *    `evaluateWithOverlap`, `applyAutoLife`, and `computeLookAtAngles`.
 */

import * as THREE from 'three';
import { WORLD } from './worldContract.js';
import {
  createPlushFeltPuppet,
  EXPRESSION_PRESETS,
} from './plushFeltPuppet3D.js';
import {
  clamp01,
  lerp,
  smoothstep,
  createBaseRigState,
  evaluatePathWalk,
  layerGesture,
  evaluateWithOverlap,
  evaluateKeyframeExpression,
  applyAutoLife,
  computeLookAtAngles,
} from './plushAnimator.js';
import { createChamferedBlockGeo } from './tactileDioramaKit.js';

export const WHEEL_RADIUS = 0.40;
export const CAR_LENGTH = 3.85;
export const CAR_WIDTH = 1.82;

// Exact local-space Bumper-Cam anchor & forward target (0.35u+ forward clearance guaranteed!)
export const BUMPER_CAM_LOCAL = {
  pos: [0.42, 0.80, 1.48],
  look: [0.10, 0.88, 14.0],
};

// Shared procedural textures (lazy-created once)
let _sharedCarTextures = null;

function getSharedCarTextures() {
  if (_sharedCarTextures) return _sharedCarTextures;

  // 1. Soft radial oval ground Contact AO texture under chassis
  const aoC = document.createElement('canvas');
  aoC.width = 256;
  aoC.height = 256;
  const aCtx = aoC.getContext('2d');
  aCtx.clearRect(0, 0, 256, 256);
  const ag = aCtx.createRadialGradient(128, 128, 22, 128, 128, 122);
  ag.addColorStop(0.0, 'rgba(10, 7, 5, 0.86)');
  ag.addColorStop(0.56, 'rgba(14, 10, 7, 0.58)');
  ag.addColorStop(0.84, 'rgba(18, 13, 9, 0.22)');
  ag.addColorStop(1.0, 'rgba(18, 13, 9, 0.0)');
  aCtx.fillStyle = ag;
  aCtx.fillRect(0, 0, 256, 256);
  const carAOTex = new THREE.CanvasTexture(aoC);

  // 2. Soft linear+radial headlight volumetric cone beam texture (for atmosScene)
  const bC = document.createElement('canvas');
  bC.width = 128;
  bC.height = 256;
  const bCtx = bC.getContext('2d');
  // Open CylinderGeometry UV: v=1 at top (lens), v=0 at bottom (far tip)
  const bg = bCtx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0.0, 'rgba(255, 240, 190, 0.68)');
  bg.addColorStop(0.28, 'rgba(255, 232, 168, 0.36)');
  bg.addColorStop(0.68, 'rgba(255, 222, 148, 0.10)');
  bg.addColorStop(1.0, 'rgba(255, 218, 138, 0.0)');
  bCtx.fillStyle = bg;
  bCtx.fillRect(0, 0, 128, 256);
  const beamTex = new THREE.CanvasTexture(bC);

  // 3. Soft radial headlamp bloom halo sprite texture (for atmosScene)
  const hC = document.createElement('canvas');
  hC.width = 128;
  hC.height = 128;
  const hCtx = hC.getContext('2d');
  const hg = hCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  hg.addColorStop(0.0, 'rgba(255, 248, 215, 0.90)');
  hg.addColorStop(0.32, 'rgba(255, 228, 152, 0.44)');
  hg.addColorStop(0.70, 'rgba(255, 206, 118, 0.10)');
  hg.addColorStop(1.0, 'rgba(255, 200, 110, 0.0)');
  hCtx.fillStyle = hg;
  hCtx.fillRect(0, 0, 128, 128);
  const haloTex = new THREE.CanvasTexture(hC);

  // 4. Hand-painted miniature bakery crest decal for the ochre delivery van
  const vC = document.createElement('canvas');
  vC.width = 256;
  vC.height = 128;
  const vCtx = vC.getContext('2d');
  vCtx.fillStyle = '#f6ead2';
  vCtx.fillRect(0, 0, 256, 128);
  vCtx.strokeStyle = '#9e5424';
  vCtx.lineWidth = 6;
  vCtx.strokeRect(8, 8, 240, 112);
  vCtx.strokeStyle = '#d49a38';
  vCtx.lineWidth = 2;
  vCtx.strokeRect(15, 15, 226, 98);
  // Stylized golden croissant / bread wreath emblem (pure illustration, zero text glitches!)
  vCtx.fillStyle = '#c87228';
  vCtx.beginPath();
  vCtx.ellipse(128, 66, 48, 24, 0, 0, Math.PI * 2);
  vCtx.fill();
  vCtx.strokeStyle = '#f4d07c';
  vCtx.lineWidth = 3.5;
  for (let k = -2; k <= 2; k++) {
    vCtx.beginPath();
    vCtx.moveTo(128 + k * 14 - 4, 48);
    vCtx.quadraticCurveTo(128 + k * 14 + 4, 66, 128 + k * 14 - 4, 84);
    vCtx.stroke();
  }
  const bakeryCrestTex = new THREE.CanvasTexture(vC);
  bakeryCrestTex.colorSpace = THREE.SRGBColorSpace;

  _sharedCarTextures = { carAOTex, beamTex, haloTex, bakeryCrestTex };
  return _sharedCarTextures;
}

/**
 * Watertight smooth-lofted tapered vintage European hood geometry.
 * Tapers gracefully from cowl (z = +0.52) to brass radiator grille (z = +1.80)
 * while maintaining generous mathematical clearance around bumperCamAnchor (0.42, 0.80, +1.48).
 */
function createLoftedHoodGeometry() {
  // Stations: [z, halfWidth, baseY, shoulderY, crownY]
  const stations = [
    [0.52, 0.50, 0.36, 0.84, 0.96],
    [0.74, 0.44, 0.36, 0.79, 0.91],
    [0.98, 0.37, 0.36, 0.72, 0.84],
    [1.22, 0.30, 0.36, 0.64, 0.76],
    [1.46, 0.255, 0.36, 0.57, 0.69],
    [1.64, 0.240, 0.37, 0.54, 0.66],
    [1.77, 0.230, 0.39, 0.52, 0.64],
  ];

  // Cross-section profile points (counter-clockwise looking from +Z so outward normals face out!)
  // Generates a smooth flat-bottomed, rounded-shoulder, domed-crown arch with 15 points per ring
  const ringPts = 16;
  const ringOf = ([z, hw, by, sy, cy]) => {
    const pts = [];
    // Bottom-right -> right flank -> rounded shoulder -> domed top -> left shoulder -> left flank -> bottom-left
    const angCount = ringPts - 2; // 14 points sweeping from right-base around top to left-base
    for (let i = 0; i < angCount; i++) {
      const u = i / (angCount - 1); // 0 = right (-X or +X): sweep theta from 0 to PI
      const th = u * Math.PI;
      // Superellipse-like vintage hood arch: vertical lower sides, soft rounded shoulders, domed crown
      const c = Math.cos(th);
      const s = Math.sin(th);
      const x = Math.sign(c) * Math.pow(Math.abs(c), 0.78) * hw;
      const archH = cy - by;
      const y = by + Math.pow(Math.max(0, s), 0.66) * archH;
      // Subtle blend toward shoulder height on flanks
      const yBlended = lerp(y, sy, Math.pow(Math.sin(th * 2), 2) * 0.14);
      pts.push([x, yBlended, z]);
    }
    // Close bottom flat pan
    pts.push([-hw * 0.88, by, z]);
    pts.push([hw * 0.88, by, z]);
    return pts;
  };

  const rings = stations.map(ringOf);
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const vCoord = r / (rings.length - 1);
    for (let p = 0; p < ring.length; p++) {
      positions.push(ring[p][0], ring[p][1], ring[p][2]);
      uvs.push(p / ring.length, vCoord);
    }
  }

  const stride = ringPts;
  for (let r = 0; r < rings.length - 1; r++) {
    for (let p = 0; p < stride; p++) {
      const pNext = (p + 1) % stride;
      const a = r * stride + p;
      const b = r * stride + pNext;
      const c = (r + 1) * stride + pNext;
      const d = (r + 1) * stride + p;
      // Strictly OUTWARD counter-clockwise winding as z increases from r to r+1!
      indices.push(a, b, d, b, c, d);
    }
  }

  // Front cap (z = 1.77, outward +Z) & rear cap (z = 0.52, outward -Z)
  const addCap = (ringIdx, reverse) => {
    const ring = rings[ringIdx];
    const cIdx = positions.length / 3;
    const zVal = stations[ringIdx][0];
    const yMid = (stations[ringIdx][2] + stations[ringIdx][4]) * 0.5;
    positions.push(0, yMid, zVal);
    uvs.push(0.5, 0.5);
    const base = ringIdx * stride;
    for (let p = 0; p < stride; p++) {
      const pNext = (p + 1) % stride;
      if (reverse) indices.push(cIdx, base + pNext, base + p);
      else indices.push(cIdx, base + p, base + pNext);
    }
  };
  addCap(0, true);
  addCap(rings.length - 1, false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a gracefully swept vintage wheel-arch fender (extruded YZ arch rotated to X)
 * with generous rounded bevels and clean wheel-well clearance.
 */
function createVintageFenderGeo({
  zStart,
  zWheel,
  zEnd,
  yCrest = 0.84,
  yFrontLip = 0.42,
  yRearLip = 0.34,
  wellRadius = 0.46,
  width = 0.25,
  bevel = 0.036,
}) {
  const shape = new THREE.Shape();
  // Shape coords: X = z (forward along car), Y = y (upward)
  // Trace outer top silhouette from rear -> over crest -> front apron
  shape.moveTo(zStart, yRearLip);
  shape.bezierCurveTo(
    lerp(zStart, zWheel, 0.35), yCrest * 0.92,
    lerp(zStart, zWheel, 0.72), yCrest * 1.03,
    zWheel, yCrest
  );
  shape.bezierCurveTo(
    lerp(zWheel, zEnd, 0.24), yCrest * 0.96,
    lerp(zWheel, zEnd, 0.50), lerp(yFrontLip, yCrest, 0.18),
    zEnd, yFrontLip
  );
  // Rounded lower front tip turning back into wheel well
  shape.lineTo(zEnd - 0.06, Math.max(0.28, yFrontLip - 0.09));
  shape.lineTo(zWheel + wellRadius, 0.34);
  // Inner semi-circular wheel-well cutout centered cleanly at axle y = 0.40 -> +4cm clearance above 0.40u rubber tires!
  shape.absarc(zWheel, 0.40, wellRadius - 0.03, 0.02, Math.PI - 0.02, false);
  shape.lineTo(zStart + 0.06, Math.max(0.27, yRearLip - 0.06));
  shape.closePath();

  const extrudeDepth = Math.max(0.05, width - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 16,
  });
  // ExtrudeGeometry builds in XY and extrudes along +Z.
  // Rotate -PI/2 around Y maps: shape X -> +Z (forward), shape Y -> +Y (up), extrude Z -> -X!
  geo.translate(0, 0, -extrudeDepth * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the main beveled vintage cabin tub + curved rear boot shell (ExtrudeGeometry in YZ extruded along X).
 */
function createCabinTubGeo(variant = 'sedan') {
  const shape = new THREE.Shape();
  // Shape X = car Z, Shape Y = car Y
  if (variant === 'van') {
    // Delivery van lower body runs full depth to rear doors
    shape.moveTo(-1.74, 0.34);
    shape.lineTo(0.54, 0.34);
    shape.lineTo(0.58, 0.94);
    shape.lineTo(-1.66, 0.94);
    shape.quadraticCurveTo(-1.76, 0.92, -1.76, 0.74);
    shape.quadraticCurveTo(-1.78, 0.42, -1.74, 0.34);
  } else if (variant === 'coupe') {
    // Sportier fastback curved tail
    shape.moveTo(-1.74, 0.36);
    shape.lineTo(0.54, 0.34);
    shape.lineTo(0.58, 0.94);
    shape.lineTo(-0.84, 0.94);
    shape.bezierCurveTo(-1.28, 0.94, -1.62, 0.80, -1.74, 0.56);
    shape.quadraticCurveTo(-1.78, 0.44, -1.74, 0.36);
  } else {
    // Classic rounded European town sedan trunk
    shape.moveTo(-1.74, 0.36);
    shape.lineTo(0.54, 0.34);
    shape.lineTo(0.58, 0.94);
    shape.lineTo(-0.96, 0.94);
    shape.bezierCurveTo(-1.38, 0.92, -1.64, 0.82, -1.75, 0.58);
    shape.quadraticCurveTo(-1.78, 0.44, -1.74, 0.36);
  }
  shape.closePath();

  const bevel = 0.11;
  const bodyCoreW = 1.12; // Total width = 1.12 + 2*0.11 = 1.34u (tucked cleanly inside fenders!)
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: bodyCoreW,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geo.translate(0, 0, -bodyCoreW * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a single handcrafted spoked rubber-and-brass miniature vintage wheel (radius strictly 0.400u).
 */
function createSpokedVintageWheel(mats, {
  rimColor = 0x9c2228,
  brassMat,
  rubberMat,
  whitewallMat,
  side = 1, // +1 = left (+X), -1 = right (-X)
}) {
  const wheelGroup = new THREE.Group();
  wheelGroup.name = side > 0 ? 'Wheel_L' : 'Wheel_R';

  // Sculpted outer rubber tire: majorRadius 0.285 + tube 0.115 = 0.4000u EXACT!
  const tireGeo = new THREE.TorusGeometry(0.285, 0.115, 16, 28);
  tireGeo.rotateY(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, rubberMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  wheelGroup.add(tire);

  // Cream vintage whitewall ring on outward-facing sidewall
  const wwGeo = new THREE.TorusGeometry(0.228, 0.032, 10, 24);
  wwGeo.rotateY(Math.PI / 2);
  wwGeo.scale(0.36, 1.0, 1.0);
  const whitewall = new THREE.Mesh(wwGeo, whitewallMat);
  whitewall.position.set(side * 0.098, 0, 0);
  wheelGroup.add(whitewall);

  // Painted steel wheel rim barrel
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    roughness: 0.34,
    metalness: 0.28,
    envMapIntensity: 0.95,
  });
  const rimBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.212, 0.15, 22), rimMat);
  rimBarrel.rotation.z = Math.PI / 2;
  rimBarrel.castShadow = true;
  wheelGroup.add(rimBarrel);

  // 8 Antique brass spokes radiating cleanly across the wheel face
  const spokeGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.38, 6);
  for (let k = 0; k < 4; k++) {
    const spoke = new THREE.Mesh(spokeGeo, brassMat);
    spoke.rotation.x = (k * Math.PI) / 4;
    spoke.position.set(side * 0.078, 0, 0);
    wheelGroup.add(spoke);
  }

  // Domed antique brass center hubcap + knock-off spinner nut
  const hubGeo = new THREE.SphereGeometry(0.096, 14, 10);
  hubGeo.scale(0.46, 1.0, 1.0);
  const hubcap = new THREE.Mesh(hubGeo, brassMat);
  hubcap.position.set(side * 0.088, 0, 0);
  wheelGroup.add(hubcap);

  const spinner = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.068, 4, 8), brassMat);
  spinner.position.set(side * 0.128, 0, 0);
  wheelGroup.add(spinner);

  return wheelGroup;
}

/**
 * Builds a handcrafted wooden slat roof luggage rack + tied vintage suitcase & parcel/crate.
 */
function createRoofLuggageRack(mats, brassMat, { isVan = false } = {}) {
  const rack = new THREE.Group();
  rack.name = 'RoofLuggageRack';

  const woodMat = mats?.makeTimberMat
    ? mats.makeTimberMat(0xa67448)
    : new THREE.MeshStandardMaterial({ color: 0xa67448, roughness: 0.72, metalness: 0.04 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x7e4222, roughness: 0.68, metalness: 0.06 });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x3b2214, roughness: 0.78, metalness: 0.04 });
  const parcelMat = new THREE.MeshStandardMaterial({ color: 0xd9c298, roughness: 0.88, metalness: 0.0 });

  const rackW = isVan ? 0.96 : 0.86;
  const rackD = isVan ? 0.96 : 0.70;

  // 4 Curved brass feet gripping roof rails
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.085, 8), brassMat);
      foot.position.set(sx * (rackW * 0.46), 0.03, sz * (rackD * 0.44));
      rack.add(foot);
    }
  }

  // Tubular brass surround gallery rail
  const hw = rackW * 0.48;
  const hd = rackD * 0.48;
  const railCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-hw, 0.11, -hd),
      new THREE.Vector3(hw, 0.11, -hd),
      new THREE.Vector3(hw, 0.11, hd),
      new THREE.Vector3(-hw, 0.11, hd),
    ],
    true,
    'catmullrom',
    0.18
  );
  const rail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 32, 0.018, 8, true), brassMat);
  rail.castShadow = true;
  rack.add(rail);

  // Carved wooden roof slats
  const slatGeo = createChamferedBlockGeo(rackW - 0.06, 0.024, 0.075, 0.008);
  const slatCount = isVan ? 5 : 4;
  for (let i = 0; i < slatCount; i++) {
    const slat = new THREE.Mesh(slatGeo, woodMat);
    const zPos = lerp(-hd + 0.08, hd - 0.08, i / (slatCount - 1));
    slat.position.set(0, 0.052, zPos);
    slat.castShadow = true;
    rack.add(slat);
  }

  if (isVan) {
    // Pair of miniature wooden bakery bread crates stacked warmly
    const crateGeo = createChamferedBlockGeo(0.42, 0.22, 0.36, 0.022);
    const crate1 = new THREE.Mesh(crateGeo, woodMat);
    crate1.position.set(-0.20, 0.074, -0.10);
    crate1.rotation.y = 0.08;
    crate1.castShadow = true;
    rack.add(crate1);

    const crate2 = new THREE.Mesh(createChamferedBlockGeo(0.36, 0.18, 0.32, 0.020), parcelMat);
    crate2.position.set(0.22, 0.074, 0.08);
    crate2.rotation.y = -0.12;
    crate2.castShadow = true;
    rack.add(crate2);
  } else {
    // Vintage beveled leather suitcase with leather straps + brass clasps + tilted parchment parcel!
    const caseGeo = createChamferedBlockGeo(0.56, 0.20, 0.38, 0.036);
    const suitcase = new THREE.Mesh(caseGeo, leatherMat);
    suitcase.position.set(-0.08, 0.072, -0.02);
    suitcase.rotation.y = 0.09;
    suitcase.castShadow = true;
    rack.add(suitcase);

    // Twin leather luggage straps wrapped around suitcase
    for (const sx of [-0.15, 0.15]) {
      const strap = new THREE.Mesh(createChamferedBlockGeo(0.042, 0.215, 0.398, 0.008), strapMat);
      strap.position.set(sx, 0.0, 0);
      suitcase.add(strap);
      const buckle = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.007, 6, 12), brassMat);
      buckle.position.set(sx, 0.11, 0.195);
      suitcase.add(buckle);
    }

    // Small tied brown-paper parcel perched neatly beside/atop suitcase
    const parcel = new THREE.Mesh(createChamferedBlockGeo(0.28, 0.13, 0.24, 0.024), parcelMat);
    parcel.position.set(0.18, 0.268, 0.02);
    parcel.rotation.y = -0.22;
    parcel.castShadow = true;
    rack.add(parcel);
  }

  return rack;
}

/**
 * Creates a handcrafted Laika/Pixar-grade miniature vintage European town car!
 *
 * Dimensions: length ≈ 3.85u, width ≈ 1.82u, wheelRadius = 0.40u (tire bottoms strictly y = 0.000).
 * Local +Z = Forward, +Y = Up, +X = Driver's Left.
 */
export function createHandcraftedVintageCar(mats, opts = {}) {
  const {
    name = 'HandcraftedVintageCar',
    bodyColor = 0x9c2228,
    roofColor = 0xf2e6ce,
    accentColor = 0xdba544,
    variant = 'sedan', // 'sedan' | 'coupe' | 'van'
    hasRoofRack = false,
    hasSpareTire = variant !== 'van',
    driverOpts = {},
  } = opts;

  const tex = getSharedCarTextures();
  const group = new THREE.Group();
  group.name = name;

  // ERR-45 compliant MeshStandardMaterials (zero clearcoat stalls!)
  const paintMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.24,
    metalness: 0.24,
    envMapIntensity: 1.18,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: roofColor,
    roughness: 0.30,
    metalness: 0.14,
    envMapIntensity: 0.96,
  });
  const brassMat = mats?.makeBrassMat
    ? mats.makeBrassMat(accentColor)
    : new THREE.MeshStandardMaterial({
        color: accentColor,
        roughness: 0.24,
        metalness: 0.88,
        envMapIntensity: 1.24,
      });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe8e2d8,
    roughness: 0.20,
    metalness: 0.90,
    envMapIntensity: 1.22,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x252428,
    roughness: 0.62,
    metalness: 0.42,
    envMapIntensity: 0.65,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x232126,
    roughness: 0.86,
    metalness: 0.04,
    envMapIntensity: 0.32,
  });
  const whitewallMat = new THREE.MeshStandardMaterial({
    color: 0xede2cb,
    roughness: 0.72,
    metalness: 0.02,
  });
  const interiorSeatMat = new THREE.MeshStandardMaterial({
    color: 0xb67d4c,
    roughness: 0.76,
    metalness: 0.02,
  });
  const dashWoodMat = mats?.makeTimberMat
    ? mats.makeTimberMat(0x7c4a26)
    : new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.52, metalness: 0.06 });
  const headlampLensMat = new THREE.MeshStandardMaterial({
    color: 0xfff6d8,
    emissive: new THREE.Color(0xffe8a0),
    emissiveIntensity: 1.85,
    roughness: 0.14,
    metalness: 0.05,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff4636,
    emissive: new THREE.Color(0xff2a1c),
    emissiveIntensity: 1.75,
    roughness: 0.18,
    metalness: 0.08,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xd6eef8,
    roughness: 0.12,
    metalness: 0.14,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // 1. Grounded Soft Contact AO Shadow Plane strictly at y = 0.015 (depthWrite: false)
  const aoMat = new THREE.MeshBasicMaterial({
    map: tex.carAOTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.38, 4.38), aoMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, 0.015, 0.0);
  shadowPlane.renderOrder = 2;
  group.add(shadowPlane);

  // Suspension-mounted sprung body sub-group (allows delicate road micro-vibration without lifting tires!)
  const bodyGroup = new THREE.Group();
  bodyGroup.name = `${name}_Body`;
  group.add(bodyGroup);

  // 2. Chassis Underbody Pan & Curved Running Boards
  const chassisPan = new THREE.Mesh(createChamferedBlockGeo(1.18, 0.14, 3.24, 0.03), darkMetalMat);
  chassisPan.position.set(0, 0.25, -0.02);
  chassisPan.castShadow = true;
  chassisPan.receiveShadow = true;
  bodyGroup.add(chassisPan);

  const runBoardGeo = createChamferedBlockGeo(0.24, 0.055, 1.46, 0.018);
  const runTrimGeo = new THREE.CapsuleGeometry(0.012, 1.38, 4, 8);
  for (const s of [-1, 1]) {
    const rb = new THREE.Mesh(runBoardGeo, darkMetalMat);
    rb.position.set(s * 0.73, 0.27, 0.0);
    rb.castShadow = true;
    rb.receiveShadow = true;
    bodyGroup.add(rb);

    const trim = new THREE.Mesh(runTrimGeo, brassMat);
    trim.rotation.x = Math.PI / 2;
    trim.position.set(s * 0.845, 0.295, 0.0);
    bodyGroup.add(trim);
  }

  // 3. Main Sculpted Cabin Lower Tub & Rounded Trunk
  const tubMesh = new THREE.Mesh(createCabinTubGeo(variant), paintMat);
  tubMesh.castShadow = true;
  tubMesh.receiveShadow = true;
  bodyGroup.add(tubMesh);

  // Glossy brass beltline pinstripe & miniature door handles along both flanks
  for (const s of [-1, 1]) {
    const pinPts = [
      new THREE.Vector3(s * 0.678, 0.88, 0.54),
      new THREE.Vector3(s * 0.684, 0.88, -0.18),
      new THREE.Vector3(s * 0.674, 0.88, variant === 'van' ? -1.58 : -0.98),
    ];
    const pinstripe = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pinPts), 16, 0.013, 6, false),
      brassMat
    );
    bodyGroup.add(pinstripe);

    // Door handle
    const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.11, 4, 8), chromeMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(s * 0.695, 0.81, -0.22);
    bodyGroup.add(handle);
  }

  // 4. Sculpted Swept Vintage Fenders (Front & Rear wheel arches — crest y = 0.90 clears 0.40u tires by +4cm cleanly!)
  const frontFenderGeo = createVintageFenderGeo({
    zStart: 0.56,
    zWheel: 1.18,
    zEnd: 1.78,
    yCrest: 0.91,
    yFrontLip: 0.40,
    yRearLip: 0.34,
    wellRadius: 0.48,
    width: 0.25,
    bevel: 0.034,
  });
  const rearFenderGeo = createVintageFenderGeo({
    zStart: -1.78,
    zWheel: -1.16,
    zEnd: -0.56,
    yCrest: 0.92,
    yFrontLip: 0.34,
    yRearLip: 0.43,
    wellRadius: 0.48,
    width: 0.26,
    bevel: 0.034,
  });

  for (const s of [-1, 1]) {
    const fFend = new THREE.Mesh(frontFenderGeo, paintMat);
    fFend.position.set(s * 0.795, 0, 0);
    fFend.castShadow = true;
    fFend.receiveShadow = true;
    bodyGroup.add(fFend);

    const rFend = new THREE.Mesh(rearFenderGeo, paintMat);
    rFend.position.set(s * 0.785, 0, 0);
    rFend.castShadow = true;
    rFend.receiveShadow = true;
    bodyGroup.add(rFend);
  }

  // 5. Lofted Tapered Curved Vintage Hood + Brass Radiator Grille + Circular Hood Emblem
  const hoodMesh = new THREE.Mesh(createLoftedHoodGeometry(), paintMat);
  hoodMesh.castShadow = true;
  hoodMesh.receiveShadow = true;
  bodyGroup.add(hoodMesh);

  // Gleaming brass center hood spine strip
  const spineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.968, 0.54),
    new THREE.Vector3(0, 0.852, 0.98),
    new THREE.Vector3(0, 0.702, 1.46),
    new THREE.Vector3(0, 0.652, 1.76),
  ]);
  bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(spineCurve, 16, 0.014, 6, false), brassMat));

  // Embossed miniature side engine louver vents on hood flanks
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const lz = 0.76 + k * 0.11;
      const lx = lerp(0.42, 0.31, k / 4);
      const louver = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.13, 4, 6), brassMat);
      louver.position.set(s * lx, 0.58, lz);
      louver.rotation.z = -s * 0.12;
      bodyGroup.add(louver);
    }
  }

  // Vertical Brass Radiator Grille (z = +1.78)
  const grilleGroup = new THREE.Group();
  grilleGroup.position.set(0, 0.52, 1.78);
  bodyGroup.add(grilleGroup);

  // Sculpted brass outer arch shell
  const grilleShell = new THREE.Mesh(createChamferedBlockGeo(0.46, 0.32, 0.06, 0.025), brassMat);
  grilleShell.position.set(0, -0.16, 0);
  grilleShell.castShadow = true;
  grilleGroup.add(grilleShell);

  // Recessed dark radiator core + 9 crisp vertical brass grille bars
  const grilleCore = new THREE.Mesh(createChamferedBlockGeo(0.38, 0.26, 0.05, 0.01), darkMetalMat);
  grilleCore.position.set(0, -0.13, 0.012);
  grilleGroup.add(grilleCore);

  const barGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.24, 6);
  for (let b = -4; b <= 4; b++) {
    const bar = new THREE.Mesh(barGeo, brassMat);
    bar.position.set(b * 0.040, 0.0, 0.036);
    grilleGroup.add(bar);
  }

  // Miniature Circular Hood Emblem & Winged Radiator Cap Mascot
  const emblemBase = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.050, 0.026, 16), brassMat);
  emblemBase.position.set(0, 0.148, -0.01);
  grilleGroup.add(emblemBase);

  const emblemDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.016, 18), paintMat);
  emblemDisc.rotation.x = Math.PI / 2;
  emblemDisc.position.set(0, 0.125, 0.035);
  grilleGroup.add(emblemDisc);

  const emblemRim = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 8, 18), brassMat);
  emblemRim.position.set(0, 0.125, 0.038);
  grilleGroup.add(emblemRim);

  // Delicate miniature winged brass hood ornament perched on top of radiator cap
  const wingOrb = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), chromeMat);
  wingOrb.position.set(0, 0.178, -0.01);
  grilleGroup.add(wingOrb);

  // 6. Twin Round Brass Headlamps (proud vintage bullet pods perched at x = ±0.58, y = 0.56, z = +1.83)
  // Carefully placed so the +X headlamp bezel sits >= 0.36u from bumperCamAnchor (0.42, 0.80, +1.48)
  // while gleaming gracefully at the bottom-left edge of the Beat 6 Bumper-Cam!
  const headlampProfile = [
    new THREE.Vector2(0.002, -0.09),
    new THREE.Vector2(0.050, -0.07),
    new THREE.Vector2(0.088, -0.02),
    new THREE.Vector2(0.106, 0.03),
    new THREE.Vector2(0.110, 0.065),
  ];
  const headlampBodyGeo = new THREE.LatheGeometry(headlampProfile, 18);
  headlampBodyGeo.rotateX(Math.PI / 2); // Cup opens toward +Z!

  const headlightOrigins = [];
  for (const s of [-1, 1]) {
    const hlGroup = new THREE.Group();
    hlGroup.position.set(s * 0.58, 0.56, 1.83);
    bodyGroup.add(hlGroup);

    const housing = new THREE.Mesh(headlampBodyGeo, brassMat);
    housing.castShadow = true;
    hlGroup.add(housing);

    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.018, 10, 22), chromeMat);
    bezel.position.set(0, 0, 0.065);
    hlGroup.add(bezel);

    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.098, 16, 12), headlampLensMat);
    lens.scale.set(1.0, 1.0, 0.34);
    lens.position.set(0, 0, 0.067);
    hlGroup.add(lens);

    // Sculpted brass mounting stalk connecting headlamp down onto front fender apron
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.028, 0.13, 10), brassMat);
    stalk.position.set(s * 0.05, -0.10, -0.02);
    stalk.rotation.z = -s * 0.28;
    hlGroup.add(stalk);

    headlightOrigins.push(new THREE.Vector3(s * 0.58, 0.56, 1.90));
  }

  // 7. Glowing Red Oval Tail-Lights (mounted cleanly on rear fenders)
  for (const s of [-1, 1]) {
    const tlGroup = new THREE.Group();
    tlGroup.position.set(s * 0.72, 0.65, -1.78);
    bodyGroup.add(tlGroup);

    const tlHousing = new THREE.Mesh(new THREE.SphereGeometry(0.074, 14, 10), brassMat);
    tlHousing.scale.set(0.86, 1.24, 0.65);
    tlGroup.add(tlHousing);

    const tlLens = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), tailLightMat);
    tlLens.scale.set(0.84, 1.22, 0.50);
    tlLens.position.set(0, 0, -0.024);
    tlGroup.add(tlLens);
  }

  // 8. Curved Chrome/Brass Front & Rear Bumpers + Overriders
  const makeBumper = (zCenter, curveSign) => {
    const bGrp = new THREE.Group();
    const pts = [
      new THREE.Vector3(-0.82, 0.38, zCenter - curveSign * 0.14),
      new THREE.Vector3(-0.56, 0.38, zCenter - curveSign * 0.03),
      new THREE.Vector3(0.0, 0.38, zCenter),
      new THREE.Vector3(0.56, 0.38, zCenter - curveSign * 0.03),
      new THREE.Vector3(0.82, 0.38, zCenter - curveSign * 0.14),
    ];
    const bar = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.042, 10, false),
      chromeMat
    );
    bar.castShadow = true;
    bGrp.add(bar);

    // Twin vertical rounded bumper overriders + brass mounting brackets
    for (const sx of [-0.36, 0.36]) {
      const ov = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.12, 6, 10), chromeMat);
      ov.position.set(sx, 0.41, zCenter + curveSign * 0.015);
      ov.castShadow = true;
      bGrp.add(ov);

      const brk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 8), darkMetalMat);
      brk.rotation.x = Math.PI / 2;
      brk.position.set(sx, 0.36, zCenter - curveSign * 0.12);
      bGrp.add(brk);
    }

    // Enamelled vintage miniature license plate centered cleanly
    const plate = new THREE.Mesh(createChamferedBlockGeo(0.32, 0.11, 0.018, 0.005), whitewallMat);
    plate.position.set(0, 0.325, zCenter - curveSign * 0.02);
    bGrp.add(plate);
    return bGrp;
  };
  bodyGroup.add(makeBumper(1.90, 1));   // Front bumper (+1.90)
  bodyGroup.add(makeBumper(-1.87, -1)); // Rear bumper (-1.87) -> total length ≈ 3.85u!

  // 9. Miniature Round Side Wing Mirrors
  for (const s of [-1, 1]) {
    const mirGrp = new THREE.Group();
    mirGrp.position.set(s * 0.68, 0.99, 0.42);
    bodyGroup.add(mirGrp);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.012, 0.14, 8), brassMat);
    stem.rotation.z = -s * 0.72;
    stem.position.set(s * 0.055, 0.045, 0);
    mirGrp.add(stem);

    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), brassMat);
    shell.scale.set(1.0, 1.0, 0.56);
    shell.position.set(s * 0.115, 0.095, 0);
    mirGrp.add(shell);

    const mirrorFace = new THREE.Mesh(new THREE.CircleGeometry(0.048, 14), chromeMat);
    mirrorFace.rotation.y = Math.PI;
    mirrorFace.position.set(s * 0.115, 0.095, -0.032);
    mirGrp.add(mirrorFace);
  }

  // 10. Curved Roofline, Window Pillars, Subtle Transparent Glass & Bakery Van Body
  const roofY = variant === 'van' ? 1.78 : 1.66;
  const roofBackZ = variant === 'van' ? -1.60 : (variant === 'coupe' ? -0.82 : -1.00);
  const roofFrontZ = 0.24;

  // Sculpted curved pillowed roof dome cap
  const roofShape = new THREE.Shape();
  const rLen = roofFrontZ - roofBackZ;
  const rMidZ = (roofFrontZ + roofBackZ) * 0.5;
  roofShape.moveTo(roofBackZ, roofY - 0.10);
  roofShape.quadraticCurveTo(rMidZ, roofY + 0.06, roofFrontZ, roofY - 0.08);
  roofShape.lineTo(roofFrontZ - 0.02, roofY - 0.14);
  roofShape.quadraticCurveTo(rMidZ, roofY - 0.04, roofBackZ + 0.02, roofY - 0.14);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 0.96,
    bevelEnabled: true,
    bevelThickness: 0.095,
    bevelSize: 0.075,
    bevelSegments: 4,
    curveSegments: 14,
  });
  roofGeo.translate(0, 0, -0.48);
  roofGeo.rotateY(-Math.PI / 2);
  roofGeo.computeVertexNormals();
  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  bodyGroup.add(roofMesh);

  // Charming overhanging brass/painted sun visor above front windshield
  const visor = new THREE.Mesh(createChamferedBlockGeo(1.10, 0.032, 0.14, 0.012), paintMat);
  visor.position.set(0, roofY - 0.13, roofFrontZ + 0.06);
  visor.rotation.x = 0.22;
  visor.castShadow = true;
  bodyGroup.add(visor);

  // Sculpted window pillars (A-pillars, B-pillars, C-pillars) connecting tub cleanly to curved roof!
  const addPillar = (p0, p1, radius = 0.032, mat = roofMat) => {
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.92, radius * 1.06, len, 10), mat);
    mesh.position.copy(mid);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.castShadow = true;
    bodyGroup.add(mesh);
  };

  const sillY = 0.94;
  const topY = roofY - 0.12;
  for (const s of [-1, 1]) {
    // A-pillar (front windshield frame, gently raked back)
    addPillar(new THREE.Vector3(s * 0.56, sillY, 0.44), new THREE.Vector3(s * 0.52, topY, roofFrontZ), 0.034, paintMat);
    // B-pillar (center door frame)
    addPillar(new THREE.Vector3(s * 0.57, sillY, -0.26), new THREE.Vector3(s * 0.53, topY, -0.26), 0.030, roofMat);
    if (variant !== 'van') {
      // C-pillar (rear cabin frame curving smoothly onto rear deck)
      addPillar(
        new THREE.Vector3(s * 0.56, sillY, roofBackZ - 0.16),
        new THREE.Vector3(s * 0.51, topY, roofBackZ + 0.04),
        0.042,
        paintMat
      );
    }
  }

  // Windshield upper & lower brass trim rails
  const wsTopBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.04, 10), brassMat);
  wsTopBar.rotation.z = Math.PI / 2;
  wsTopBar.position.set(0, topY, roofFrontZ + 0.01);
  bodyGroup.add(wsTopBar);

  // Subtle Semi-Transparent Cabin Glass (front windshield, side windows, rear window)
  // Front windshield tilted cleanly between A-pillars
  const wsH = Math.hypot(topY - sillY, 0.44 - roofFrontZ);
  const wsTilt = Math.atan2(0.44 - roofFrontZ, topY - sillY);
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.02, wsH - 0.04), glassMat);
  windshield.position.set(0, (sillY + topY) * 0.5, (0.44 + roofFrontZ) * 0.5);
  windshield.rotation.x = -wsTilt;
  bodyGroup.add(windshield);

  // Front side window panes (door windows)
  const doorGlassLen = 0.44 - (-0.26) - 0.08;
  for (const s of [-1, 1]) {
    const fSideGlass = new THREE.Mesh(new THREE.PlaneGeometry(doorGlassLen, topY - sillY - 0.05), glassMat);
    fSideGlass.rotation.y = (s * Math.PI) / 2;
    fSideGlass.position.set(s * 0.54, (sillY + topY) * 0.5, 0.08);
    bodyGroup.add(fSideGlass);
  }

  if (variant === 'van') {
    // Enclosed beveled miniature Bakery Delivery Van cargo walls + painted crest panels!
    const cargoWall = new THREE.Mesh(createChamferedBlockGeo(1.14, topY - sillY + 0.04, 1.38, 0.06), paintMat);
    cargoWall.position.set(0, sillY - 0.02, -0.96);
    cargoWall.castShadow = true;
    cargoWall.receiveShadow = true;
    bodyGroup.add(cargoWall);

    const crestMat = new THREE.MeshStandardMaterial({
      map: tex.bakeryCrestTex,
      roughness: 0.62,
      metalness: 0.04,
    });
    for (const s of [-1, 1]) {
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.46), crestMat);
      plaque.rotation.y = (s * Math.PI) / 2;
      plaque.position.set(s * 0.576, sillY + 0.34, -0.96);
      bodyGroup.add(plaque);
    }
    // Rear double-door brass vertical trim + round porthole windows
    const rearSeam = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.76, 8), brassMat);
    rearSeam.position.set(0, sillY + 0.38, -1.66);
    bodyGroup.add(rearSeam);
    for (const sx of [-0.24, 0.24]) {
      const portRim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 8, 18), brassMat);
      portRim.position.set(sx, sillY + 0.46, -1.66);
      bodyGroup.add(portRim);
      const portGlass = new THREE.Mesh(new THREE.CircleGeometry(0.10, 14), glassMat);
      portGlass.rotation.y = Math.PI;
      portGlass.position.set(sx, sillY + 0.46, -1.658);
      bodyGroup.add(portGlass);
    }
  } else {
    // Rear side windows & gently sloped rear window for sedan/coupe
    const rearGlassLen = Math.max(0.32, Math.abs(roofBackZ - -0.26) - 0.12);
    for (const s of [-1, 1]) {
      const rSideGlass = new THREE.Mesh(new THREE.PlaneGeometry(rearGlassLen, topY - sillY - 0.06), glassMat);
      rSideGlass.rotation.y = (s * Math.PI) / 2;
      rSideGlass.position.set(s * 0.54, (sillY + topY) * 0.5, (-0.26 + roofBackZ) * 0.5);
      bodyGroup.add(rSideGlass);
    }
    const rwGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.92, topY - sillY - 0.08), glassMat);
    rwGlass.position.set(0, (sillY + topY) * 0.5, roofBackZ - 0.05);
    rwGlass.rotation.x = 0.28;
    bodyGroup.add(rwGlass);
  }

  // Optional rear trunk-mounted miniature vintage spare tire
  if (hasSpareTire) {
    const spare = createSpokedVintageWheel(mats, {
      rimColor: bodyColor,
      brassMat,
      rubberMat,
      whitewallMat,
      side: 1,
    });
    spare.scale.setScalar(0.78);
    spare.rotation.y = -Math.PI / 2;
    spare.rotation.x = -0.18;
    spare.position.set(0, 0.72, -1.78);
    bodyGroup.add(spare);
  }

  // Optional handcrafted wooden roof luggage rack + suitcase/crates
  if (hasRoofRack) {
    const rack = createRoofLuggageRack(mats, brassMat, { isVan: variant === 'van' });
    rack.position.set(0, roofY + 0.02, variant === 'van' ? -0.96 : -0.44);
    bodyGroup.add(rack);
  }

  // 11. Cozy Interior Cabin: Bench Seat, Wooden Dashboard, Glowing Speedometer & Brass Steering Wheel
  const seatBench = new THREE.Mesh(createChamferedBlockGeo(0.98, 0.16, 0.44, 0.045), interiorSeatMat);
  seatBench.position.set(0, 0.42, -0.34);
  bodyGroup.add(seatBench);

  const seatBack = new THREE.Mesh(createChamferedBlockGeo(0.98, 0.46, 0.14, 0.045), interiorSeatMat);
  seatBack.position.set(0, 0.54, -0.52);
  seatBack.rotation.x = -0.16;
  bodyGroup.add(seatBack);

  const dashboard = new THREE.Mesh(createChamferedBlockGeo(1.02, 0.20, 0.24, 0.035), dashWoodMat);
  dashboard.position.set(0, 0.78, 0.36);
  bodyGroup.add(dashboard);

  // Subtle warm glowing speedometer dial on dashboard
  const dialGlow = new THREE.Mesh(
    new THREE.CircleGeometry(0.052, 14),
    new THREE.MeshStandardMaterial({
      color: 0xfff0cc,
      emissive: new THREE.Color(0xffc864),
      emissiveIntensity: 0.75,
      roughness: 0.3,
    })
  );
  dialGlow.rotation.y = Math.PI;
  dialGlow.position.set(0.14, 0.90, 0.235);
  bodyGroup.add(dialGlow);

  // Steering Column + Carved Wood & Brass Steering Wheel (European LHD at x = +0.14!)
  const steeringPivot = new THREE.Group();
  steeringPivot.position.set(0.14, 1.00, 0.16);
  steeringPivot.rotation.x = 0.52;
  bodyGroup.add(steeringPivot);

  const steerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.024, 0.34, 8), darkMetalMat);
  steerCol.rotation.x = Math.PI / 2;
  steerCol.position.set(0, 0, 0.15);
  steeringPivot.add(steerCol);

  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.020, 10, 22), dashWoodMat);
  steeringPivot.add(wheelRim);

  for (let k = 0; k < 3; k++) {
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.14, 6), brassMat);
    const ang = (k * Math.PI * 2) / 3 + Math.PI / 6;
    sp.position.set(Math.cos(ang) * 0.07, Math.sin(ang) * 0.07, 0);
    sp.rotation.z = ang + Math.PI / 2;
    steeringPivot.add(sp);
  }
  const hornCap = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), brassMat);
  hornCap.scale.set(1.0, 1.0, 0.55);
  steeringPivot.add(hornCap);

  // 12. Miniature V6.2 Plush Driver seated inside the cabin (0.45 * CAR_SCALE 1.26 = 0.567 -> exact 1:1 match with walking Hero!)
  const driverScale = driverOpts.scale ?? 0.45;
  const driver = createPlushFeltPuppet({
    archetype: driverOpts.archetype || 'harbor_sailor',
    bodyType: driverOpts.bodyType || 'youth',
    name: `${name}_Driver`,
    stripedSweater: driverOpts.stripedSweater ?? false,
    hasScarf: driverOpts.hasScarf ?? true,
    hasVest: driverOpts.hasVest ?? false,
    hasCloak: false,
    headgear: driverOpts.headgear || 'sailor_cap',
    beard: driverOpts.beard || 'none',
    tunicColor: driverOpts.tunicColor ?? 0x385878,
    scarfColor: driverOpts.scarfColor ?? 0xdc8828,
    capColor: driverOpts.capColor ?? 0x26384e,
    capCuffColor: driverOpts.capCuffColor ?? 0xc84832,
    skinColor: driverOpts.skinColor ?? 0xeec29e,
    irisColor: driverOpts.irisColor ?? 0x2a7eb8,
    scale: driverScale,
  });
  driver.root.position.set(0.14, 0.34, -0.22);
  bodyGroup.add(driver.root);

  // Subtle warm interior dashboard glow lighting the plush driver's smiling face cleanly through the windshield!
  if (opts.isHero) {
    const cabinGlow = new THREE.PointLight(0xffdca2, 1.85, 2.2, 2);
    cabinGlow.position.set(0.08, 1.18, 0.24);
    bodyGroup.add(cabinGlow);
  }

  const driverSeed = driverOpts.seed ?? 1.7;
  const driverBaseExpr = driverOpts.expression || 'Happy';

  function updateDriver(t, carSpeed = 0) {
    const steerAngle = Math.sin(t * 1.35 + driverSeed) * 0.14;
    steeringPivot.rotation.z = steerAngle;

    // Gentle road suspension micro-bob scaled by speed (keeps tires strictly locked at y = 0.000!)
    const speedFactor = clamp01(carSpeed / 10.0);
    bodyGroup.position.y = Math.sin(t * 11.5 + driverSeed * 3.1) * 0.008 * speedFactor;
    bodyGroup.rotation.z = Math.sin(t * 2.4 + driverSeed) * 0.008 * speedFactor;

    // Seated plush rig: hips/knees tucked cleanly into footwell, both mitten hands on steering wheel!
    const baseRig = createBaseRigState({
      pelY: 0.62,
      torsoLeanX: 0.08,
      torsoYaw: steerAngle * 0.16,
      headYaw: Math.sin(t * 0.72 + driverSeed) * 0.16,
      headPitch: -0.04 + Math.sin(t * 2.6 + driverSeed) * 0.025,
      headRoll: steerAngle * 0.20,
      lHipX: -1.35,
      lKneeX: 1.32,
      rHipX: -1.35,
      rKneeX: 1.32,
      lShX: -1.16 + steerAngle * 0.28,
      lShY: 0.22,
      lShZ: -0.18,
      lElbX: -0.44,
      rShX: -1.16 - steerAngle * 0.28,
      rShY: -0.22,
      rShZ: 0.18,
      rElbX: -0.44,
      handPoseL: 'fist',
      handPoseR: 'fist',
    });

    const lived = applyAutoLife(baseRig, { base: driverBaseExpr }, t, {
      seed: driverSeed,
      walkBlend: 1.0, // disable standing hip sway while seated
      breathAmp: 0.75,
      weightShiftAmp: 0.0,
      blinkPeriod: 2.85,
    });
    driver.applyRigState(lived.rig, { preventFloorPenetration: false });
    driver.composeExpression(lived.expr, t);
  }
  updateDriver(0, 8.0);

  // 13. 4 Independently Spinning Spoked Rubber-and-Brass Wheels (centers strictly at y = WHEEL_RADIUS = 0.400!)
  const wheelCoords = [
    { x: 0.76, z: 1.18, side: 1 },  // Front-Left
    { x: -0.76, z: 1.18, side: -1 }, // Front-Right
    { x: 0.76, z: -1.16, side: 1 },  // Rear-Left
    { x: -0.76, z: -1.16, side: -1 }, // Rear-Right
  ];
  const wheels = wheelCoords.map(({ x, z, side }) => {
    const w = createSpokedVintageWheel(mats, {
      rimColor: bodyColor,
      brassMat,
      rubberMat,
      whitewallMat,
      side,
    });
    w.position.set(x, WHEEL_RADIUS, z);
    group.add(w);
    return w;
  });

  // Zero-Treadmill exact rolling kinematics: wheel.rotation.x = distTraveled / wheelRadius!
  function updateWheels(distTraveled) {
    const theta = distTraveled / WHEEL_RADIUS;
    for (let i = 0; i < wheels.length; i++) {
      wheels[i].rotation.x = theta;
    }
  }

  // 14. Exact Bumper-Cam Anchor & Forward Look Anchor (attached directly to car group!)
  const bumperCamAnchor = new THREE.Object3D();
  bumperCamAnchor.name = `${name}_BumperCamAnchor`;
  bumperCamAnchor.position.set(...BUMPER_CAM_LOCAL.pos);
  group.add(bumperCamAnchor);

  const bumperCamLookAnchor = new THREE.Object3D();
  bumperCamLookAnchor.name = `${name}_BumperCamLookAnchor`;
  bumperCamLookAnchor.position.set(...BUMPER_CAM_LOCAL.look);
  group.add(bumperCamLookAnchor);

  group.userData = {
    wheelRadius: WHEEL_RADIUS,
    bumperCamAnchor,
    bumperCamLookAnchor,
    updateWheels,
    updateDriver,
    headlightOrigins,
  };

  return {
    group,
    bodyGroup,
    wheels,
    wheelRadius: WHEEL_RADIUS,
    bumperCamAnchor,
    bumperCamLookAnchor,
    driver,
    headlightOrigins,
    updateWheels,
    updateDriver,
  };
}

/**
 * Creates translucent warm headlight volumetric cone beams + soft headlamp halos
 * placed strictly in `atmosScene` (ERR-50 / ERR-44 safe — zero GTAO dark squares!).
 */
function createAtmosHeadlightRig(atmosScene, { isHeroCar = false } = {}) {
  const tex = getSharedCarTextures();
  const rig = new THREE.Group();
  rig.name = isHeroCar ? 'HeroCar_HeadlightBeams' : 'TrafficCar_HeadlightBeams';

  // Open-ended soft volumetric cone pointing along local +Z, tilted gently downward (-5.5 deg) onto cobblestones
  const coneLen = isHeroCar ? 5.2 : 4.6;
  const coneGeo = new THREE.CylinderGeometry(0.11, 0.78, coneLen, 16, 1, true);
  // Rotate so top (radius 0.11) sits at z = 0 and widens forward along +Z to z = +coneLen
  coneGeo.rotateX(-Math.PI / 2);
  coneGeo.translate(0, 0, coneLen * 0.5);

  const beamMat = new THREE.MeshBasicMaterial({
    map: tex.beamTex,
    color: 0xffe8a8,
    transparent: true,
    opacity: isHeroCar ? 0.24 : 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const haloMat = new THREE.MeshBasicMaterial({
    map: tex.haloTex,
    color: 0xfff0be,
    transparent: true,
    opacity: isHeroCar ? 0.42 : 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  for (const s of [-1, 1]) {
    const beam = new THREE.Mesh(coneGeo, beamMat);
    beam.position.set(s * 0.58, 0.56, 1.91);
    beam.rotation.x = 0.095; // gently angles down toward road ahead
    rig.add(beam);

    // Subtle soft headlamp glow halo facing forward (+Z)
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.64), haloMat);
    halo.position.set(s * 0.58, 0.56, 1.93);
    rig.add(halo);
  }

  if (atmosScene) atmosScene.add(rig);
  return rig;
}

// ============================================================================
// DETERMINISTIC CLOSED-FORM TRAFFIC & HERO LOCOMOTION MATH (100% Scrub-Safe!)
// ============================================================================

const TRAFFIC_LOOP_MIN_Z = -65.0;
const TRAFFIC_LOOP_LEN = 128.0; // wraps cleanly outside archways [-65 .. +63]!

function wrapLoopZ(zRaw) {
  const rel = ((zRaw - TRAFFIC_LOOP_MIN_Z) % TRAFFIC_LOOP_LEN + TRAFFIC_LOOP_LEN) % TRAFFIC_LOOP_LEN;
  return TRAFFIC_LOOP_MIN_Z + rel;
}

/**
 * Exact C1-smooth Hero Car analytical velocity & displacement curve (Southbound +Z on x = -2.55):
 *   - Smooth cruise v0 = 8.08 u/s for t <= 9.6s
 *   - Half-cosine S-ramp up to v1 = 11.90 u/s over t in [9.6, 11.6]
 *   - High-thrill Bumper-Cam cruise v1 = 11.90 u/s for t >= 11.6s
 * Exact checkpoints:
 *   - t = 8.4s  -> z = -20.00 (Beat 5 Car Zoom entry!)
 *   - t = 10.6s -> z =  -1.53 (Beat 5 climax / Beat 6 Bumper-Cam mount!)
 *   - t = 13.0s -> z = +26.38 (racing straight toward illuminated South Archway!)
 */
export function evalHeroCarMotion(t, fastMode = false) {
  const v0 = fastMode ? 10.60 : 8.08;
  const v1 = fastMode ? 14.80 : 11.90;
  const dv = v1 - v0;
  const tA = fastMode ? 5.85 : 9.6;
  const tB = fastMode ? 7.05 : 11.6;
  const dur = tB - tA;

  const evalS = (tau) => {
    let extra = 0;
    if (tau > tA && tau < tB) {
      const u = (tau - tA) / dur;
      extra = dv * dur * (0.5 * u - Math.sin(Math.PI * u) / (2 * Math.PI));
    } else if (tau >= tB) {
      extra = dv * dur * 0.5 + dv * (tau - tB);
    }
    return v0 * tau + extra;
  };

  let speed = v0;
  if (t > tA && t < tB) {
    const u = (t - tA) / dur;
    speed = v0 + dv * 0.5 * (1.0 - Math.cos(Math.PI * u));
  } else if (t >= tB) {
    speed = v1;
  }

  const sNow = evalS(t);
  const tRef = fastMode ? 5.25 : 8.4;
  const zRef = fastMode ? -21.0 : -20.0;
  const sAtRef = evalS(tRef);
  const zUnwrapped = zRef + (sNow - sAtRef);
  const zWrapped = wrapLoopZ(zUnwrapped);

  return {
    z: zWrapped,
    zUnwrapped,
    speed,
    distTraveled: sNow + 96.0,
  };
}

export function evalAllTrafficAtTime(t, fastMode = false) {
  const heroM = evalHeroCarMotion(t, fastMode);
  const vNorth = fastMode ? 10.8 : 8.8;

  const southOffsets = [0.0, 32.0, -34.0];
  const south = southOffsets.map((off, idx) => ({
    id: idx === 0 ? 'heroCar' : `southCar_${idx}`,
    lane: 'S',
    x: WORLD.LANE_SOUTH_X,
    z: wrapLoopZ(heroM.zUnwrapped + off),
    yaw: 0,
    speed: heroM.speed,
    distTraveled: heroM.distTraveled + Math.abs(off),
  }));

  const northSpecs = fastMode
    ? [
        { id: 'northCar_sage', zAtZero: 5.50 + vNorth * 7.35 },
        { id: 'northCar_teal', zAtZero: 15.60 + vNorth * 8.05 },
        { id: 'northCar_bakeryVan', zAtZero: 15.60 + 58.0 + vNorth * 8.05 },
      ]
    : [
        { id: 'northCar_sage', zAtZero: 10.20 + vNorth * 11.45 },
        { id: 'northCar_teal', zAtZero: 20.80 + vNorth * 12.35 },
        { id: 'northCar_bakeryVan', zAtZero: 20.80 + 58.0 + vNorth * 12.35 },
      ];
  const north = northSpecs.map((spec) => ({
    id: spec.id,
    lane: 'N',
    x: WORLD.LANE_NORTH_X,
    z: wrapLoopZ(spec.zAtZero - vNorth * t),
    yaw: Math.PI,
    speed: vNorth,
    distTraveled: vNorth * t + 64.0,
  }));

  return { heroM, south, north, all: [...south, ...north] };
}

/**
 * Custom C1-smooth hero walk easing:
 * Starts already in full brisk cruising stride (2.42 u/s) at t = 0.0 (z = +16.500)
 * and settles gently to a stop at t = 13.0 (z = -12.500). Zero negative phase jumps!
 */
function heroWalkEase(u) {
  const x = clamp01(u);
  const uDecel = 11.5 / 13.5; // constant cruise across t = -0.5 .. 11.0s, smooth settle 11.0 .. 13.0s
  const d = 1.0 - uDecel;
  const area = uDecel + 0.5 * d;
  if (x <= uDecel) return clamp01(x / area);
  const z = x - uDecel;
  return clamp01((uDecel + 0.5 * z + (d / (2 * Math.PI)) * Math.sin((Math.PI * z) / d)) / area);
}

const HERO_WALK_WAYPOINTS = [
  { t: -0.5, x: WORLD.HERO_WALK_X, z: WORLD.HERO_Z_START + 0.966667 },
  { t: WORLD.TOTAL_DURATION, x: WORLD.HERO_WALK_X, z: WORLD.HERO_Z_END, ease: heroWalkEase },
];

const HERO_WALK_WAYPOINTS_FAST = [
  { t: -0.4, x: WORLD.HERO_WALK_X, z: 9.75 },
  { t:  8.5, x: WORLD.HERO_WALK_X, z: -11.20, ease: 'linear' },
];

export function evalHeroWalkAtTime(t, fastMode = false) {
  return evaluatePathWalk(fastMode ? HERO_WALK_WAYPOINTS_FAST : HERO_WALK_WAYPOINTS, t, {
    strideLength: fastMode ? 1.02 : 0.98,
    defaultFloorY: WORLD.HERO_WALK_Y,
    startYaw: Math.PI,
    endYaw: Math.PI,
    maxHipSwing: 0.46,
    maxKneeBend: 0.52,
  });
}

// ============================================================================
// MAIN WORLD BUILDER: `buildAvenueCastAndTraffic(scene, mats, atmosScene, opts)`
// ============================================================================

export function buildAvenueCastAndTraffic(scene, mats, atmosScene, { fastMode = false } = {}) {
  const S_HERO = WORLD.PUPPET_HERO_SCALE || 0.58;
  const S_ELDER = WORLD.PUPPET_ELDER_SCALE || 0.64;
  const S_CAR = WORLD.CAR_SCALE || 1.26;

  // --------------------------------------------------------------------------
  // 1. HERO WALKER (ExplorerBoy V6.2 on East Sidewalk walking NORTH -Z, real 1.62u scale!)
  // --------------------------------------------------------------------------
  const hero = createPlushFeltPuppet({
    archetype: 'harbor_sailor',
    name: 'HeroWalker',
    scale: S_HERO,
  });
  scene.add(hero.root);

  const heroExprKeyframes = fastMode
    ? [
        { t: 0.0, expr: 'Happy' },
        { t: 3.1, expr: 'WarmTalk', ease: 'outCubic' },
        { t: 3.5, expr: 'AweSparkle', ease: 'outCubic' },
        { t: 4.3, expr: 'Laugh', ease: 'outCubic' },
        { t: 5.1, expr: 'Happy', ease: 'inOutCubic' },
        { t: 8.5, expr: 'Happy' },
      ]
    : [
        { t: 0.0, expr: 'Happy' },
        { t: 4.8, expr: 'Happy' },
        { t: 5.5, expr: 'WarmTalk', ease: 'outCubic' },
        { t: 6.1, expr: 'AweSparkle', ease: 'outCubic' },
        { t: 7.4, expr: 'Laugh', ease: 'outCubic' },
        { t: 8.3, expr: 'Happy', ease: 'inOutCubic' },
        { t: 13.0, expr: 'Happy' },
      ];

  // --------------------------------------------------------------------------
  // 2. FOUR LIVING BALCONY RESIDENTS (Soles strictly planted at y = 4.90 = 3.02× HeroH!)
  // --------------------------------------------------------------------------
  const bHeroSpec = WORLD.BALCONIES.heroEast;
  const balconyHero = createPlushFeltPuppet({
    archetype: 'spice_merchant',
    bodyType: 'wise_elder',
    name: 'BalconyHero_East',
    vestColor: 0x176675,
    cloakColor: 0x22305c,
    turbanColor: 0xb83526,
    turbanBandColor: 0xe3b54e,
    irisColor: 0xc27022,
    scale: S_ELDER,
  });
  balconyHero.root.position.set(bHeroSpec.x, bHeroSpec.y, bHeroSpec.z);
  balconyHero.root.rotation.y = bHeroSpec.facingYaw;
  scene.add(balconyHero.root);

  const balconyHeroExprKeyframes = fastMode
    ? [
        { t: 0.0, expr: 'Happy' },
        { t: 3.6, expr: 'WarmTalk', ease: 'outCubic' },
        { t: 4.2, expr: 'Laugh', ease: 'outCubic' },
        { t: 5.2, expr: 'AweSparkle', ease: 'outCubic' },
        { t: 6.5, expr: 'Happy', ease: 'inOutCubic' },
        { t: 8.5, expr: 'Happy' },
      ]
    : [
        { t: 0.0, expr: 'Happy' },
        { t: 5.4, expr: 'Happy' },
        { t: 6.0, expr: 'WarmTalk', ease: 'outCubic' },
        { t: 6.6, expr: 'Laugh', ease: 'outCubic' },
        { t: 8.1, expr: 'WarmTalk', ease: 'inOutCubic' },
        { t: 8.8, expr: 'AweSparkle', ease: 'outCubic' },
        { t: 10.6, expr: 'Happy', ease: 'inOutCubic' },
        { t: 13.0, expr: 'Happy' },
      ];

  // Secondary Balcony Resident #1: West Mid (`plump_jolly` cheerful neighbor)
  const bWestMid = WORLD.BALCONIES.westMid;
  const balconyWestMid = createPlushFeltPuppet({
    archetype: 'spice_merchant',
    bodyType: 'plump_jolly',
    name: 'BalconyResident_WestMid',
    beard: 'none',
    headgear: 'sailor_cap',
    stripedSweater: false,
    hasVest: true,
    hasCloak: false,
    hasScarf: true,
    skinColor: 0xd8a07a,
    tunicColor: 0xc86240,
    vestColor: 0x4b6a44,
    scarfColor: 0xf2e4c6,
    capColor: 0x8a2c3a,
    capCuffColor: 0xe0b048,
    irisColor: 0xa45e22,
    scale: S_ELDER * 0.96,
  });
  balconyWestMid.root.position.set(bWestMid.x, bWestMid.y, bWestMid.z);
  balconyWestMid.root.rotation.y = bWestMid.facingYaw;
  scene.add(balconyWestMid.root);

  // Secondary Balcony Resident #2: East South (`slim_agile` cloaked artist)
  const bEastSouth = WORLD.BALCONIES.eastSouth;
  const balconyEastSouth = createPlushFeltPuppet({
    archetype: 'harbor_sailor',
    bodyType: 'slim_agile',
    name: 'BalconyResident_EastSouth',
    stripedSweater: false,
    hasCloak: true,
    hasScarf: false,
    hasVest: false,
    skinColor: 0xf0c8a8,
    tunicColor: 0x3b725c,
    cloakColor: 0x7c2632,
    capColor: 0xd4942a,
    capCuffColor: 0x263e58,
    irisColor: 0x28846a,
    scale: S_HERO * 1.03,
  });
  balconyEastSouth.root.position.set(bEastSouth.x, bEastSouth.y, bEastSouth.z);
  balconyEastSouth.root.rotation.y = bEastSouth.facingYaw;
  scene.add(balconyEastSouth.root);

  // Secondary Balcony Resident #3: West North (`youth` excited observer)
  const bWestNorth = WORLD.BALCONIES.westNorth;
  const balconyWestNorth = createPlushFeltPuppet({
    archetype: 'harbor_sailor',
    bodyType: 'youth',
    name: 'BalconyResident_WestNorth',
    stripedSweater: true,
    hasScarf: true,
    scarfColor: 0xc84032,
    capColor: 0x385c46,
    capCuffColor: 0xe6b448,
    skinColor: 0xcb8e68,
    irisColor: 0x2b84c2,
    scale: S_HERO,
  });
  balconyWestNorth.root.position.set(bWestNorth.x, bWestNorth.y, bWestNorth.z);
  balconyWestNorth.root.rotation.y = bWestNorth.facingYaw;
  scene.add(balconyWestNorth.root);

  // --------------------------------------------------------------------------
  // 3. TWO OPPOSITE-SIDEWALK PEDESTRIANS (West Sidewalk x = -7.95, y = 0.24)
  // --------------------------------------------------------------------------
  const westWalkerSouth = createPlushFeltPuppet({
    archetype: 'harbor_sailor',
    bodyType: 'slim_agile',
    name: 'WestSidewalk_StrollerSouth',
    stripedSweater: false,
    hasScarf: true,
    tunicColor: 0x6b4b7a,
    scarfColor: 0xf2e4cc,
    pantsColor: 0x36323e,
    capColor: 0x263c5a,
    capCuffColor: 0xdca244,
    skinColor: 0xeac09c,
    irisColor: 0x4b6cb4,
    scale: S_HERO * 1.03,
  });
  scene.add(westWalkerSouth.root);

  const westWalkerNorth = createPlushFeltPuppet({
    archetype: 'spice_merchant',
    bodyType: 'plump_jolly',
    name: 'WestSidewalk_StrollerNorth',
    beard: 'full_tufted',
    headgear: 'turban',
    hasVest: true,
    hasCloak: false,
    tunicColor: 0xf3e7d0,
    vestColor: 0xc4842c,
    turbanColor: 0x1e5c68,
    turbanBandColor: 0xe2b44c,
    skinColor: 0xd49c74,
    irisColor: 0x9c5a20,
    scale: S_ELDER * 0.98,
  });
  scene.add(westWalkerNorth.root);

  // Strolling smooth linear-cruise paths (zero overlap: South goes -18 -> +6; North goes +34 -> +10; min gap 4.0u!)
  const westWalkSouthWaypoints = [
    { t: -0.5, x: WORLD.WEST_WALK_X, z: -18.92 },
    { t: 13.5, x: WORLD.WEST_WALK_X, z: 6.92, ease: 'linear' },
  ];
  const westWalkNorthWaypoints = [
    { t: -0.5, x: WORLD.WEST_WALK_X, z: 34.92 },
    { t: 13.5, x: WORLD.WEST_WALK_X, z: 9.08, ease: 'linear' },
  ];

  // --------------------------------------------------------------------------
  // 4. SIX HANDCRAFTED VINTAGE CARS (3 Southbound West Lane + 3 Northbound East Lane)
  // --------------------------------------------------------------------------
  const carConfigs = [
    // Southbound #0: HERO CAR (Crimson-Burgundy + Cream Roof + Brass Trim + Roof Suitcase Rack!)
    {
      id: 'heroCar',
      isHero: true,
      name: 'HeroVintageCar_Crimson',
      bodyColor: 0x9a1e28,
      roofColor: 0xf3e7cf,
      accentColor: 0xe0aa42,
      variant: 'sedan',
      hasRoofRack: true,
      hasSpareTire: true,
      driverOpts: {
        archetype: 'harbor_sailor',
        bodyType: 'youth',
        tunicColor: 0x264b6e,
        scarfColor: 0xe2982a,
        capColor: 0x7c2026,
        capCuffColor: 0xf0dfbc,
        skinColor: 0xf0c6a2,
        expression: 'Happy',
        seed: 1.1,
      },
    },
    // Southbound #1: Midnight-Navy Town Sedan (+32u ahead of Hero Car!)
    {
      id: 'southCar_1',
      isHero: false,
      name: 'SouthCar_MidnightNavy',
      bodyColor: 0x264268,
      roofColor: 0xeee2ca,
      accentColor: 0xdca642,
      variant: 'sedan',
      hasRoofRack: false,
      hasSpareTire: true,
      driverOpts: {
        tunicColor: 0xb65238,
        scarfColor: 0xf0e4c8,
        capColor: 0x243448,
        capCuffColor: 0xdba43c,
        skinColor: 0xd8a078,
        expression: 'WarmTalk',
        seed: 2.3,
      },
    },
    // Southbound #2: Terracotta-Copper Coupe (-34u behind Hero Car!)
    {
      id: 'southCar_2',
      isHero: false,
      name: 'SouthCar_TerracottaCoupe',
      bodyColor: 0xb45234,
      roofColor: 0xf2e6d0,
      accentColor: 0xe0ae48,
      variant: 'coupe',
      hasRoofRack: false,
      hasSpareTire: true,
      driverOpts: {
        tunicColor: 0x3b6650,
        scarfColor: 0xe2b24a,
        capColor: 0x5c3626,
        capCuffColor: 0xe8d4b0,
        skinColor: 0xe4b48e,
        expression: 'Happy',
        seed: 3.7,
      },
    },
    // Northbound #0: Sage-Green Sedan (zips past Bumper-Cam at t = 10.9s!)
    {
      id: 'northCar_sage',
      isHero: false,
      name: 'NorthCar_SageSedan',
      bodyColor: 0x4b7056,
      roofColor: 0xf2e8d2,
      accentColor: 0xdfa844,
      variant: 'sedan',
      hasRoofRack: true,
      hasSpareTire: true,
      driverOpts: {
        tunicColor: 0x8e3a32,
        scarfColor: 0xf0e2c2,
        capColor: 0x2e4a38,
        capCuffColor: 0xdca844,
        skinColor: 0xecc09a,
        expression: 'Happy',
        seed: 4.5,
      },
    },
    // Northbound #1: Cream-Teal Coupe (zips past Bumper-Cam at t = 12.1s!)
    {
      id: 'northCar_teal',
      isHero: false,
      name: 'NorthCar_CreamTealCoupe',
      bodyColor: 0x32727c,
      roofColor: 0xf4ead4,
      accentColor: 0xe2ae46,
      variant: 'coupe',
      hasRoofRack: false,
      hasSpareTire: true,
      driverOpts: {
        tunicColor: 0xc68230,
        scarfColor: 0x244052,
        capColor: 0x88322c,
        capCuffColor: 0xf2e4c4,
        skinColor: 0xd69a74,
        expression: 'WarmTalk',
        seed: 5.9,
      },
    },
    // Northbound #2: Warm-Ochre Miniature Bakery Delivery Van (with bread crates & crest!)
    {
      id: 'northCar_bakeryVan',
      isHero: false,
      name: 'NorthCar_OchreBakeryVan',
      bodyColor: 0xcc882e,
      roofColor: 0xf6ebd4,
      accentColor: 0xdba03a,
      variant: 'van',
      hasRoofRack: true,
      hasSpareTire: false,
      driverOpts: {
        archetype: 'spice_merchant',
        bodyType: 'youth',
        beard: 'none',
        headgear: 'sailor_cap',
        tunicColor: 0xf4ead4,
        scarfColor: 0xb63c2c,
        capColor: 0xf2e8d4,
        capCuffColor: 0xb63c2c,
        skinColor: 0xe8ba96,
        expression: 'Laugh',
        seed: 7.2,
      },
    },
  ];

  const cars = carConfigs.map((cfg) => {
    const car = createHandcraftedVintageCar(mats, cfg);
    // ERR-53 Real-World Scale: scale vintage cars 1.26x (L=4.86u, W=2.28u, Roof=2.09u -> 1.29x taller than Hero!)
    car.group.scale.setScalar(S_CAR);
    scene.add(car.group);
    const beamRig = createAtmosHeadlightRig(atmosScene, { isHeroCar: cfg.isHero });
    if (beamRig) beamRig.scale.setScalar(S_CAR);
    return { cfg, car, beamRig };
  });

  const heroCarEntry = cars[0];
  const heroCar = heroCarEntry.car;

  // Audit cast list for Director Audit (`src/lib/audit-overlap.js`)
  const auditCharacters = [
    { object: hero.root, id: 'hero_walker', role: 'hero' },
    { object: balconyHero.root, id: 'balcony_hero_east', role: 'secondary' },
    { object: balconyWestMid.root, id: 'balcony_west_mid', role: 'background' },
    { object: balconyEastSouth.root, id: 'balcony_east_south', role: 'background' },
    { object: balconyWestNorth.root, id: 'balcony_west_north', role: 'background' },
    { object: westWalkerSouth.root, id: 'west_walker_south', role: 'background' },
    { object: westWalkerNorth.root, id: 'west_walker_north', role: 'background' },
  ];

  // Reusable world vectors returned by update(t)
  const heroPos = new THREE.Vector3();
  const heroEye = new THREE.Vector3();
  const balconyHeroPos = new THREE.Vector3(bHeroSpec.x, bHeroSpec.y, bHeroSpec.z);
  const balconyHeroEye = new THREE.Vector3(bHeroSpec.x, bHeroSpec.y + 1.24, bHeroSpec.z);
  const heroCarPos = new THREE.Vector3();
  const bumperCamPos = new THREE.Vector3();
  const bumperCamLook = new THREE.Vector3();
  const _tmpLook = new THREE.Vector3();

  // --------------------------------------------------------------------------
  // DETERMINISTIC SCRUB-SAFE `update(t)`
  // --------------------------------------------------------------------------
  function update(t) {
    // A. Update All 6 Vintage Cars, Zero-Treadmill Scaled Wheels, Drivers & atmosScene Headlight Cones
    const traffic = evalAllTrafficAtTime(t, fastMode);
    const carPositions = [];
    for (let i = 0; i < cars.length; i++) {
      const state = traffic.all[i];
      const { car, beamRig } = cars[i];
      car.group.position.set(state.x, WORLD.ROAD_Y, state.z);
      car.group.rotation.y = state.yaw;
      // Divide distTraveled by S_CAR because real wheelRadius = 0.40 * S_CAR = 0.504u -> exact Zero-Treadmill!
      car.updateWheels(state.distTraveled / S_CAR);
      car.updateDriver(t, state.speed);
      carPositions.push({ id: state.id, x: state.x, z: state.z, halfW: 1.14, halfL: 2.45 });

      if (beamRig) {
        beamRig.position.set(state.x, WORLD.ROAD_Y + car.bodyGroup.position.y * S_CAR, state.z);
        beamRig.rotation.y = state.yaw;
      }
    }

    // Compute exact world-space Hero Car & Bumper-Cam anchors
    heroCar.group.updateMatrixWorld(true);
    heroCarPos.set(traffic.south[0].x, WORLD.ROAD_Y, traffic.south[0].z);
    heroCar.bumperCamAnchor.getWorldPosition(bumperCamPos);
    heroCar.bumperCamLookAnchor.getWorldPosition(bumperCamLook);

    // B. Update Hero Walker (ExplorerBoy V6.2 walking NORTH along East sidewalk x = 7.95, y = 0.24)
    const heroWalk = evalHeroWalkAtTime(t, fastMode);
    heroPos.copy(heroWalk.pos);
    const heroYaw = heroWalk.yaw;
    hero.root.position.copy(heroPos);
    hero.root.rotation.y = heroYaw;
    heroEye.set(heroPos.x, heroPos.y + 1.08, heroPos.z);

    const lb0 = fastMode ? 3.2 : 5.3;
    const lb1 = fastMode ? 3.6 : 6.0;
    const lb2 = fastMode ? 4.8 : 7.7;
    const lb3 = fastMode ? 5.3 : 8.4;
    const lookBalconyW = smoothstep(lb0, lb1, t) * (1.0 - smoothstep(lb2, lb3, t));
    _tmpLook.set(heroPos.x - 1.2, heroPos.y + 1.08, heroPos.z - 12.0).lerp(balconyHeroEye, lookBalconyW);
    const heroGaze = computeLookAtAngles(heroPos, heroYaw, _tmpLook, {
      headHeight: 1.08,
      maxHeadYaw: 0.68,
      maxHeadPitch: 0.44,
      headFollow: 0.78,
    });

    const hWaveStart = fastMode ? 3.35 : 6.0;
    const hWaveDur = fastMode ? 1.45 : 1.6;
    const evalHeroRig = (tau) => {
      const w = evalHeroWalkAtTime(tau, fastMode);
      let rig = createBaseRigState();
      const wavingNow = tau >= hWaveStart - 0.05 && tau <= hWaveStart + hWaveDur + 0.05;
      rig = w.applyWalkToRig(rig, { armSwingL: true, armSwingR: !wavingNow });
      rig = layerGesture(rig, 'excited_wave', tau, {
        start: hWaveStart,
        duration: hWaveDur,
        side: 'R',
        intensity: 0.96,
        fadeIn: 0.18,
        fadeOut: 0.22,
      });
      rig.headYaw += heroGaze.headYaw;
      rig.headPitch += heroGaze.headPitch;
      return rig;
    };

    const heroOverlapped = evaluateWithOverlap(evalHeroRig, t);
    const heroExprBase = evaluateKeyframeExpression(heroExprKeyframes, t, EXPRESSION_PRESETS);
    heroExprBase.eyeLookX = heroGaze.eyeLookX;
    heroExprBase.eyeLookY = heroGaze.eyeLookY;
    const heroLive = applyAutoLife(heroOverlapped, heroExprBase, t, {
      seed: 0.4,
      walkBlend: heroWalk.walkBlend,
      breathAmp: 0.9,
      weightShiftAmp: 0.7,
      blinkPeriod: 2.75,
    });
    hero.applyRigState(heroLive.rig, { floorY: WORLD.HERO_WALK_Y, preventFloorPenetration: true });
    hero.composeExpression(heroLive.expr, t);

    // C. Update Hero Balcony Resident (`heroEast` at x = 9.42, y = 4.90, z = -2.0)
    const watchHeroW = fastMode
      ? smoothstep(2.8, 3.4, t) * (1.0 - smoothstep(5.0, 5.4, t))
      : smoothstep(4.8, 5.6, t) * (1.0 - smoothstep(7.9, 8.6, t));
    const watchCarW = fastMode
      ? smoothstep(5.0, 5.5, t) * (1.0 - smoothstep(7.2, 7.8, t))
      : smoothstep(8.0, 8.7, t) * (1.0 - smoothstep(11.4, 12.2, t));
    const bLookTarget = new THREE.Vector3(0.0, 2.2, -4.0);
    if (watchHeroW > 0.001) {
      bLookTarget.lerp(heroEye, watchHeroW);
    }
    if (watchCarW > 0.001) {
      _tmpLook.set(heroCarPos.x, 1.35, heroCarPos.z);
      bLookTarget.lerp(_tmpLook, watchCarW);
    }
    const bHeroGaze = computeLookAtAngles(balconyHeroPos, bHeroSpec.facingYaw, bLookTarget, {
      headHeight: 1.24,
      maxHeadYaw: 0.72,
      maxHeadPitch: 0.40,
      headFollow: 0.78,
    });

    const bWaveStart = fastMode ? 3.80 : 5.8;
    const bWaveDur   = fastMode ? 1.35 : 1.7;
    const bOpenStart = fastMode ? 4.95 : 7.25;
    const bOpenDur   = fastMode ? 1.15 : 1.65;
    const evalBalconyHeroRig = (tau) => {
      let rig = createBaseRigState({
        torsoLeanX: 0.04,
        lShX: -0.26,
        lShZ: -0.34,
        lElbX: -0.48,
        rShX: -0.26,
        rShZ: 0.34,
        rElbX: -0.48,
        handPoseL: 'open_welcome',
        handPoseR: 'open_welcome',
      });
      rig = layerGesture(rig, 'excited_wave', tau, {
        start: bWaveStart,
        duration: bWaveDur,
        side: 'R',
        intensity: 1.0,
        fadeIn: 0.18,
        fadeOut: 0.22,
      });
      rig = layerGesture(rig, 'open_welcome', tau, {
        start: bOpenStart,
        duration: bOpenDur,
        side: 'both',
        intensity: 0.85,
        fadeIn: 0.20,
        fadeOut: 0.24,
      });
      // Keep lean modest so torso/arms always clear front railing at x = 8.06, y = 5.42
      rig.torsoLeanX = Math.min(0.12, rig.torsoLeanX);
      rig.headYaw += bHeroGaze.headYaw;
      rig.headPitch += bHeroGaze.headPitch;
      return rig;
    };

    const bHeroOverlapped = evaluateWithOverlap(evalBalconyHeroRig, t);
    const bHeroExprBase = evaluateKeyframeExpression(balconyHeroExprKeyframes, t, EXPRESSION_PRESETS);
    bHeroExprBase.eyeLookX = bHeroGaze.eyeLookX;
    bHeroExprBase.eyeLookY = bHeroGaze.eyeLookY;
    const bHeroLive = applyAutoLife(bHeroOverlapped, bHeroExprBase, t, {
      seed: 2.1,
      walkBlend: 0.0,
      breathAmp: 0.95,
      weightShiftAmp: 0.85,
      blinkPeriod: 2.9,
    });
    balconyHero.applyRigState(bHeroLive.rig, { floorY: bHeroSpec.y, preventFloorPenetration: true });
    balconyHero.composeExpression(bHeroLive.expr, t);

    // D. Update 3 Secondary Living Balcony Residents
    const secondarySpecs = [
      {
        puppet: balconyWestMid,
        spec: bWestMid,
        seed: 3.4,
        waveStart: 3.2,
        waveDur: 2.0,
        waveSide: 'L',
        lookAt: heroPos.z < 10 && t < 8.5 ? heroEye : new THREE.Vector3(heroCarPos.x, 1.3, heroCarPos.z),
        expr: t >= 3.2 && t <= 5.4 ? 'Laugh' : 'Happy',
      },
      {
        puppet: balconyEastSouth,
        spec: bEastSouth,
        seed: 4.8,
        waveStart: 10.6,
        waveDur: 2.2,
        waveSide: 'R',
        lookAt: t < 6.5 ? heroEye : new THREE.Vector3(heroCarPos.x, 1.3, heroCarPos.z),
        expr: t >= 10.6 ? 'WarmTalk' : 'Happy',
      },
      {
        puppet: balconyWestNorth,
        spec: bWestNorth,
        seed: 6.2,
        waveStart: 8.0,
        waveDur: 2.2,
        waveSide: 'R',
        lookAt: new THREE.Vector3(heroCarPos.x, 1.3, heroCarPos.z),
        expr: t >= 8.0 && t <= 10.4 ? 'AweSparkle' : 'Happy',
      },
    ];

    for (const sItem of secondarySpecs) {
      const pPos = new THREE.Vector3(sItem.spec.x, sItem.spec.y, sItem.spec.z);
      const gaze = computeLookAtAngles(pPos, sItem.spec.facingYaw, sItem.lookAt, {
        headHeight: 1.15,
        maxHeadYaw: 0.64,
        maxHeadPitch: 0.36,
      });
      let rig = createBaseRigState({
        torsoLeanX: 0.04,
        lShX: -0.24,
        lShZ: -0.32,
        lElbX: -0.46,
        rShX: -0.24,
        rShZ: 0.32,
        rElbX: -0.46,
      });
      rig = layerGesture(rig, 'excited_wave', t, {
        start: sItem.waveStart,
        duration: sItem.waveDur,
        side: sItem.waveSide,
        intensity: 0.88,
      });
      rig.headYaw += gaze.headYaw;
      rig.headPitch += gaze.headPitch;

      const lived = applyAutoLife(rig, { base: sItem.expr, eyeLookX: gaze.eyeLookX, eyeLookY: gaze.eyeLookY }, t, {
        seed: sItem.seed,
        walkBlend: 0.0,
        breathAmp: 0.9,
        weightShiftAmp: 0.75,
        blinkPeriod: 2.6 + (sItem.seed % 0.7),
      });
      sItem.puppet.applyRigState(lived.rig, { floorY: sItem.spec.y, preventFloorPenetration: true });
      sItem.puppet.composeExpression(lived.expr, t);
    }

    // E. Update 2 Opposite-Sidewalk Pedestrians (West Sidewalk x = -7.35, y = 0.26)
    const westWalkers = [
      { puppet: westWalkerSouth, waypoints: westWalkSouthWaypoints, seed: 8.1, expr: 'Happy' },
      { puppet: westWalkerNorth, waypoints: westWalkNorthWaypoints, seed: 9.4, expr: 'WarmTalk' },
    ];
    for (const ww of westWalkers) {
      const evalW = (tau) =>
        evaluatePathWalk(ww.waypoints, tau, {
          strideLength: 0.96,
          defaultFloorY: WORLD.SIDEWALK_Y,
          maxHipSwing: 0.40,
          maxKneeBend: 0.46,
        });
      const wNow = evalW(t);
      ww.puppet.root.position.copy(wNow.pos);
      ww.puppet.root.rotation.y = wNow.yaw;

      const rigOver = evaluateWithOverlap(
        (tau) => {
          const wt = evalW(tau);
          let r = wt.applyWalkToRig(createBaseRigState());
          r.headYaw += Math.sin(tau * 0.8 + ww.seed) * 0.14;
          return r;
        },
        t
      );
      const lived = applyAutoLife(rigOver, { base: ww.expr }, t, {
        seed: ww.seed,
        walkBlend: wNow.walkBlend,
        breathAmp: 0.85,
        weightShiftAmp: 0.5,
        blinkPeriod: 2.8,
      });
      ww.puppet.applyRigState(lived.rig, { floorY: WORLD.SIDEWALK_Y, preventFloorPenetration: true });
      ww.puppet.composeExpression(lived.expr, t);
    }

    return {
      heroPos: heroPos.clone(),
      heroYaw,
      heroEye: heroEye.clone(),
      balconyHeroPos: balconyHeroPos.clone(),
      balconyHeroEye: balconyHeroEye.clone(),
      heroCarPos: heroCarPos.clone(),
      heroCarSpeed: traffic.heroM.speed,
      bumperCamPos: bumperCamPos.clone(),
      bumperCamLook: bumperCamLook.clone(),
      carPositions,
      auditCharacters,
      heroCarGroup: heroCar.group,
    };
  }

  // Initialize cleanly at t = 0
  update(0);

  return {
    update,
    hero,
    balconyHero,
    balconyResidents: [balconyHero, balconyWestMid, balconyEastSouth, balconyWestNorth],
    westWalkers: [westWalkerSouth, westWalkerNorth],
    cars,
    heroCar,
    heroCarGroup: heroCar.group,
    auditCharacters,
  };
}
