/**
 * foliageAndIslandKit.js — Zero-Sphere Handcrafted Leafy Foliage, Living Animals & Coastal Lighthouse Island (V6.5)
 *
 * Strictly bans spherical/ball trees & shrubs!
 *  - `createLeafyOliveTree`: Gnarled tapered timber trunk + primary/secondary curved branches + 260–340 instanced
 *    sculpted 3D pointed leaf blades (curved diamond/olive leaves with natural gaps, multi-hue foliage & blossoms/lemons!).
 *  - `createLeafyPlanterShrub`: Real radiating woody stems + arched 3D pointed laurel/rosemary leaves + multi-petal flowers!
 *  - `createClimbingBougainvilleaVine`: Real winding woody vine stem + dozens of distinct heart-shaped 3D leaf blades & blossom clusters!
 *  - `createHarborCat`, `createPerchedPelican`, `createCoastalCrab`, `createCoastalSeagull`: Living handcrafted 3D animals!
 *  - `createLivingLighthouseIsland`: Golden sandy cove beach, layered coastal stone cliffs, stepped footpath w/ timber fence,
 *    Stone Lighthouse Keeper's Cottage (tiled roof, glowing windows, smoking chimney, stone bench, laundry line, barrels),
 *    wooden boat jetty + moored rowboat, branched coastal pines, sea-grass blades, lighthouse beacon, crabs, pelican & seagulls!
 */

import * as THREE from 'three';
import {
  createChamferedBlockGeo as _rawChamfered,
  sculptOrganicGeo,
  applyVerticalAOGradient,
  seededRand,
} from '../../core/tactileDioramaKit.js';
import { createCoastalLighthouse, createCoastalWindmill } from '../../core/oceanAndCoastalKit.js';
import { createChimneySmokePuffs } from '../../core/ambientLifeV6.js';
import {
  createStorybookStreetTree3D,
  createPottedOliveTree3D,
  createPottedCypress3D,
  createSculptedFlowerBox3D,
} from '../../core/sculptedTrees3D.js';

function boxC(w, h, d, bevel = 0.04) {
  const g = _rawChamfered(w, h, d, bevel);
  g.translate(0, -h * 0.5, 0);
  return g;
}

// =========================================================================
// 1. MICRO-SCALE 3D VINE LEAF & COASTAL GRASS BLADE GEOMETRIES (`ERR-56` SAFE!)
// =========================================================================
let _microVineLeafGeo = null;
let _microGrassGeo = null;

function getMicroVineLeafGeo() {
  if (_microVineLeafGeo) return _microVineLeafGeo;
  // Delicate 0.16u V-folded Mediterranean vine/bougainvillea leaf blade (ZERO giant 0.50u paddles!)
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.052, 0.048, 0.036, 0.112);
  shape.quadraticCurveTo(0.014, 0.148, 0.0, 0.166);
  shape.quadraticCurveTo(-0.014, 0.148, -0.036, 0.112);
  shape.quadraticCurveTo(-0.052, 0.048, 0, 0);
  const geo = new THREE.ShapeGeometry(shape, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const t = y / 0.166;
    pos.setZ(i, -t * t * 0.034 + Math.abs(x) * 0.32);
  }
  geo.computeVertexNormals();
  _microVineLeafGeo = geo;
  return geo;
}

function getMicroGrassBladeGeo() {
  if (_microGrassGeo) return _microGrassGeo;
  const shape = new THREE.Shape();
  shape.moveTo(-0.018, 0);
  shape.quadraticCurveTo(0.014, 0.14, 0.0, 0.28);
  shape.quadraticCurveTo(-0.022, 0.14, -0.018, 0);
  const geo = new THREE.ShapeGeometry(shape, 3);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setZ(i, -Math.pow(y / 0.28, 2) * 0.075);
  }
  geo.computeVertexNormals();
  _microGrassGeo = geo;
  return geo;
}

// =========================================================================
// 2. TRUE V7.0 SCULPTED 3D TREES & PLANTERS (`sculptedTrees3D.js` — ZERO BLOBS/PADDLES!)
// =========================================================================

/**
 * Delegates 100% to V7.0 `createStorybookStreetTree3D` (gnarled CatmullRomCurve3 trunks +
 * micro-scale 0.13-0.19u V-folded veined leaves w/ Inner-Crown AO — ZERO 0.50u paddles or spheres!).
 */
export function createLeafyOliveTree(mats, {
  seed = 101,
  scale = 1.0,
  species = 'olive', // 'olive' | 'lemon' | 'citrus' | 'oak' | 'maple' | 'pine'
  withStoneWell = false,
} = {}) {
  const mappedSpecies = species === 'lemon' ? 'citrus' : species;
  return createStorybookStreetTree3D(mats, {
    species: mappedSpecies,
    seed,
    scale,
    withStoneWell,
  });
}

/**
 * Delegates 100% to V7.0 `sculptedTrees3D.js` potted olive trees, feathery cypress spires,
 * and sculpted 5-petal balcony flower boxes (ZERO SphereGeometry foliage blobs!).
 */
export function createLeafyPlanterShrub(mats, {
  potType = 'terracotta', // 'terracotta' | 'windowbox' | 'ground'
  flowerHex = 0xe24a5c,
  scale = 1.0,
  seed = 301,
} = {}) {
  if (potType === 'windowbox') {
    const fb = createSculptedFlowerBox3D(mats, {
      width: 1.22,
      height: 0.28,
      depth: 0.30,
      flowerHex: flowerHex || 0xe24a5c,
      seed,
    });
    fb.scale.setScalar(scale);
    return fb;
  }
  // Compact indoor sill/stool bonsai potted olive when scale < 0.72
  if (scale < 0.72) {
    return createPottedOliveTree3D(mats, {
      variant: seed % 2,
      seed,
      scale: scale * 0.48,
      withCitrus: false,
    });
  }
  // Outdoor sidewalks alternate lush Mediterranean Potted Olive & Feathery Cypress Spires!
  if (seed % 3 === 0) {
    return createPottedCypress3D(mats, {
      variant: seed % 2,
      seed,
      scale: scale * 0.62,
    });
  }
  return createPottedOliveTree3D(mats, {
    variant: seed % 2,
    seed,
    scale: scale * 0.72,
    withCitrus: flowerHex === 0xf2ae38 || flowerHex === 0xf2b438 || flowerHex === 0xf5d448,
  });
}

/**
 * Climbing Mediterranean Bougainvillea Vine with real woody stem + 96 micro-scale 3D leaf blades & crimson bracts!
 */
export function createClimbingBougainvilleaVine(mats, { height = 5.4, seed = 610 } = {}) {
  const g = new THREE.Group();
  const rng = seededRand(seed);
  const barkMat = mats.makeTimberMat(0x523926);

  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    pts.push(new THREE.Vector3(Math.sin(u * Math.PI * 2.4) * 0.42, u * height, Math.cos(u * Math.PI * 1.6) * 0.08));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.042, 6, false), barkMat);
  g.add(stem);

  const leafGeo = getMicroVineLeafGeo();
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, side: THREE.DoubleSide });
  const count = 96;
  const inst = new THREE.InstancedMesh(leafGeo, leafMat, count);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const cols = [0x2b5830, 0x3b6e38, 0x4b8242, 0xc83052, 0xde4668];
  for (let i = 0; i < count; i++) {
    const u = 0.06 + (i / count) * 0.92;
    const p = curve.getPoint(u);
    dummy.position.set(p.x + (rng() - 0.5) * 0.46, p.y + (rng() - 0.5) * 0.22, p.z + 0.05 + rng() * 0.14);
    dummy.rotation.set(0.32 + rng() * 1.0, (rng() - 0.5) * Math.PI, (rng() - 0.5) * 0.7);
    const sc = 0.85 + rng() * 0.55;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(cols[rng() < 0.34 ? (3 + Math.floor(rng() * 2)) : Math.floor(rng() * 3)]);
    inst.setColorAt(i, cTmp);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  g.add(inst);
  return g;
}

// =========================================================================
// 3. LIVING HANDCRAFTED 3D ANIMALS (HARBOR CAT, PELICAN, CRABS, SEAGULLS!)
// =========================================================================

export function createHarborCat(furHex = 0xd9863c, stripeHex = 0x8e4c1d) {
  const g = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: furHex, roughness: 0.88 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf7ebd6, roughness: 0.88 });
  const darkMat = new THREE.MeshStandardMaterial({ color: stripeHex, roughness: 0.86 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x265e32, roughness: 0.15 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0xe68484, roughness: 0.55 });

  // Seated body + plump haunches + white chest bib
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.24, 6, 10), furMat);
  body.position.set(0, 0.22, 0); body.rotation.x = 0.22; body.castShadow = true;
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), creamMat);
  chest.position.set(0, 0.24, 0.08);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), furMat);
  head.position.set(0, 0.44, 0.08); head.castShadow = true;
  g.add(body, chest, head);

  // Pointy cat ears + eyes + tiny pink nose
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.11, 4), furMat);
    ear.position.set(s * 0.085, 0.56, 0.07); ear.rotation.z = -s * 0.22;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), eyeMat);
    eye.position.set(s * 0.052, 0.46, 0.195);
    const paw = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.14, 4, 8), creamMat);
    paw.position.set(s * 0.06, 0.09, 0.12);
    g.add(ear, eye, paw);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), noseMat);
  nose.position.set(0, 0.425, 0.215);
  g.add(nose);

  // Animated curled wagging tail!
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.10, -0.14);
  const tCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.06, 0.12, -0.16),
    new THREE.Vector3(0.02, 0.30, -0.18),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tCurve, 10, 0.032, 6, false), darkMat);
  tailPivot.add(tail);
  g.add(tailPivot);

  return {
    root: g,
    update(t, phase = 0) {
      tailPivot.rotation.z = Math.sin(t * 2.8 + phase) * 0.26;
      head.rotation.y = Math.sin(t * 1.1 + phase) * 0.22;
    },
  };
}

export function createPerchedPelican() {
  const g = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf6f3ea, roughness: 0.82 });
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xd9dde2, roughness: 0.84 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xec9e2a, roughness: 0.52 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.15 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), whiteMat);
  body.scale.set(0.85, 0.95, 1.35); body.position.set(0, 0.38, 0); body.castShadow = true;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.34, 8), whiteMat);
  neck.position.set(0, 0.62, 0.14); neck.rotation.x = 0.22;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), whiteMat);
  head.position.set(0, 0.80, 0.18);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.36, 8), beakMat);
  beak.rotation.x = Math.PI / 2 + 0.15; beak.position.set(0, 0.76, 0.38);
  const pouch = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), beakMat);
  pouch.scale.set(0.7, 0.85, 1.8); pouch.position.set(0, 0.72, 0.34);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 6), beakMat);
    leg.position.set(s * 0.08, 0.11, 0);
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), wingMat);
    wing.scale.set(0.32, 0.75, 1.45); wing.position.set(s * 0.20, 0.40, -0.02);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), eyeMat);
    eye.position.set(s * 0.085, 0.83, 0.23);
    g.add(leg, wing, eye);
  }
  g.add(body, neck, head, beak, pouch);
  return {
    root: g,
    update(t, phase = 0) {
      head.rotation.y = Math.sin(t * 1.4 + phase) * 0.28;
      beak.position.x = Math.sin(head.rotation.y) * 0.18;
      pouch.position.x = beak.position.x * 0.85;
    },
  };
}

export function createCoastalCrab() {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xd4462a, roughness: 0.45 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.2 });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), redMat);
  shell.scale.set(1.25, 0.55, 0.95); shell.position.y = 0.09;
  g.add(shell);
  for (const s of [-1, 1]) {
    const claw = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), redMat);
    claw.scale.set(1.3, 0.7, 0.8); claw.position.set(s * 0.18, 0.12, 0.16);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), eyeMat);
    eye.position.set(s * 0.06, 0.17, 0.12);
    g.add(claw, eye);
    for (let l = 0; l < 3; l++) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.012, 0.16, 5), redMat);
      leg.position.set(s * 0.20, 0.05, -0.06 + l * 0.06);
      leg.rotation.z = s * 0.95;
      g.add(leg);
    }
  }
  return {
    root: g,
    update(t, baseX, baseZ, phase = 0) {
      g.position.set(baseX + Math.sin(t * 1.6 + phase) * 0.45, g.position.y, baseZ);
    },
  };
}

export function createCoastalSeagull() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf7f8fa, roughness: 0.78 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.74 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xeea524, roughness: 0.55 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), bodyMat);
  body.scale.set(0.72, 0.62, 1.85);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.16, 6), beakMat);
  beak.rotation.x = Math.PI / 2; beak.position.set(0, 0, 0.34);
  g.add(body, beak);
  const wingL = new THREE.Group(), wingR = new THREE.Group();
  for (const [wg, s] of [[wingL, -1], [wingR, 1]]) {
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.24), bodyMat); inner.position.set(s * 0.28, 0, 0);
    const outer = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 0.18), tipMat); outer.position.set(s * 0.72, -0.02, -0.04); outer.rotation.y = -s * 0.18;
    wg.add(inner, outer); g.add(wg);
  }
  return {
    root: g,
    flap(t, phase = 0) {
      const f = Math.sin(t * 6.8 + phase) * 0.42;
      wingL.rotation.z = f; wingR.rotation.z = -f;
    },
  };
}

// =========================================================================
// 4. V3 SCULPTED LIVING LIGHTHOUSE ISLAND (CRAGGY CLIFFS, TIDE POOLS, DETAILED STONE COTTAGE, ZERO OVERLAP!)
// =========================================================================
export function createLivingLighthouseIsland(mats, atmosScene, ambientLife, {
  origin = [-19.8, -1.65, -42.5],
  isNight = false,
  includeWindmill = false,
  seed = 777,
} = {}) {
  const root = new THREE.Group();
  root.name = includeWindmill ? 'LivingWindmillHeadlandV3' : 'LivingLighthouseIslandV3';
  root.position.set(...origin);
  const rng = seededRand(seed);

  const sandMat = mats.makePlasterMat(isNight ? 0x9b896e : 0xe4c894);
  const meadowMat = mats.makePlasterMat(isNight ? 0x35533c : 0x567e44);
  const cliffWarm = mats.makePlasterMat(isNight ? 0x555c68 : 0x8a7e6e);
  const cliffSlate = mats.makePlasterMat(isNight ? 0x3c4553 : 0x67696d);
  const cliffMoss = mats.makePlasterMat(isNight ? 0x3d5248 : 0x647858);
  const timberMat = mats.makePlasterMat(0x6d4829);
  const darkWood = mats.makePlasterMat(0x462d1a);
  const cottageWall = mats.makePlasterMat(isNight ? 0xcac0b0 : 0xefe3ce);
  const stoneTrim = mats.makePlasterMat(isNight ? 0x88847c : 0xb5a68e);
  const roofMat = mats.makeTerracottaMat(0xb85236);
  const shutterMat = mats.makePlasterMat(0x28566e);
  const winGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe296, emissive: 0xffa838, emissiveIntensity: isNight ? 2.2 : 0.72, roughness: 0.25,
  });

  // 1) Natural Tight Golden Sandy Cove Beach (`scale 10.6 x 1.95 x 9.2` -> stays 5.2u+ CLEAR of harbor buoy!)
  const beachGeo = new THREE.SphereGeometry(1.0, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.50);
  sculptOrganicGeo(beachGeo, 0.045, seed + 5);
  beachGeo.computeVertexNormals();
  const beach = new THREE.Mesh(beachGeo, sandMat);
  beach.scale.set(10.6, 1.95, 9.2);
  beach.position.set(0.6, -0.52, 1.4);
  beach.receiveShadow = true;
  root.add(beach);

  // 2) JAGGED SCULPTED MULTI-CRAG COASTAL CLIFFS & BOULDERS (ZERO smooth concentric wedding-cake cylinders!)
  const cragSpecs = [
    [-1.2, 1.65, -1.2, 6.8, 2.35, 5.8, cliffWarm,  0.22],
    [ 3.2, 1.35, -0.4, 4.4, 1.95, 4.0, cliffSlate, 0.26],
    [-4.6, 1.45,  0.6, 4.2, 2.15, 3.8, cliffSlate, 0.28],
    [-0.6, 2.95, -1.6, 5.8, 1.65, 5.0, meadowMat,  0.14],
  ];
  for (let i = 0; i < cragSpecs.length; i++) {
    const [tx, ty, tz, rx, ry, rz, m, amp] = cragSpecs[i];
    const tGeo = new THREE.DodecahedronGeometry(1.0, 2);
    sculptOrganicGeo(tGeo, amp, seed + i * 31);
    const pos = tGeo.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      let y = pos.getY(v);
      // Flatten summit terrace cleanly for cottage & lighthouse while keeping craggy cliff walls!
      if (y > 0.52) y = 0.52 + (y - 0.52) * 0.14;
      pos.setY(v, y);
    }
    tGeo.computeVertexNormals();
    const mesh = new THREE.Mesh(tGeo, m);
    mesh.scale.set(rx, ry, rz);
    mesh.position.set(tx, ty, tz);
    mesh.castShadow = true; mesh.receiveShadow = true;
    root.add(mesh);
  }
  // Clustered jagged coastal boulders & rock outcrops around waterline & cliff base!
  for (const [bx, by, bz, sx, sy, sz, rot, m] of [
    [-6.6, 0.85,  3.6, 1.75, 1.15, 1.45, 0.5, cliffSlate],
    [-4.4, 0.72,  5.6, 1.35, 0.82, 1.15, 1.2, cliffMoss],
    [ 6.4, 0.88,  2.8, 1.65, 1.10, 1.40, 2.1, cliffWarm],
    [ 7.4, 0.58,  4.4, 1.25, 0.72, 1.05, 0.9, cliffSlate],
    [-7.8, 0.65, -2.2, 1.90, 1.35, 1.60, 1.8, cliffWarm],
    [ 4.8, 1.85, -3.6, 1.60, 1.25, 1.35, 0.3, cliffMoss],
  ]) {
    const bGeo = new THREE.DodecahedronGeometry(1.0, 1);
    sculptOrganicGeo(bGeo, 0.18, seed + Math.round(bx * 13 + bz * 7));
    bGeo.computeVertexNormals();
    const b = new THREE.Mesh(bGeo, m);
    b.scale.set(sx, sy, sz); b.position.set(bx, by, bz); b.rotation.y = rot;
    b.castShadow = true; b.receiveShadow = true;
    root.add(b);
  }

  // Glossy Turquoise Tide Pool nestled among shoreline boulders + tiny orange coastal starfish!
  const tidePool = new THREE.Mesh(
    new THREE.CylinderGeometry(1.35, 1.25, 0.08, 14),
    new THREE.MeshPhysicalMaterial({ color: 0x268ca8, roughness: 0.08, metalness: 0.18, transparent: true, opacity: 0.88 })
  );
  tidePool.scale.set(1.2, 1.0, 0.82); tidePool.position.set(-2.9, 1.08, 5.9);
  root.add(tidePool);
  const starMat = new THREE.MeshStandardMaterial({ color: 0xe65c32, roughness: 0.65 });
  for (let arm = 0; arm < 5; arm++) {
    const a = (arm / 5) * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 4), starMat);
    sp.position.set(-2.6 + Math.cos(a) * 0.09, 1.13, 6.0 + Math.sin(a) * 0.09);
    sp.rotation.set(Math.PI / 2, 0, -a - Math.PI / 2);
    root.add(sp);
  }

  // Swaying Coastal Dune Grass Tufts sprouting around boulders & beach rim!
  const grassGeo = getMicroGrassBladeGeo();
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x587a42, roughness: 0.80, side: THREE.DoubleSide });
  const grassPts = [[-5.2, 1.12, 4.4], [-3.8, 1.32, 4.6], [4.2, 1.22, 4.8], [5.8, 1.05, 3.6], [0.8, 1.26, 6.2]];
  for (const [gx, gy, gz] of grassPts) {
    for (let k = 0; k < 10; k++) {
      const blade = new THREE.Mesh(grassGeo, grassMat);
      const a = (k / 10) * Math.PI * 2 + rng() * 0.4;
      blade.position.set(gx + Math.cos(a) * 0.24, gy, gz + Math.sin(a) * 0.24);
      blade.rotation.set(0.24 + rng() * 0.42, a, 0);
      blade.scale.set(0.85, 1.1 + rng() * 0.55, 0.85);
      root.add(blade);
    }
  }

  // 3) Winding Dry-Stone Footpath Steps + Timber-and-Rope Fence leading from Sandy Cove to Summit!
  const stepMat = mats.makePlasterMat(isNight ? 0x7a7e86 : 0xc4b59c);
  for (let s = 0; s < 9; s++) {
    const u = s / 8;
    const step = new THREE.Mesh(boxC(1.38, 0.22, 0.78, 0.035), stepMat);
    step.position.set(lerpNum(3.4, 0.5, u), 1.32 + u * 2.42, lerpNum(4.6, 0.6, u));
    step.rotation.y = -0.52; step.receiveShadow = true;
    root.add(step);
    if (s % 2 === 0) {
      const fPost = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.92, 6), darkWood);
      fPost.position.set(step.position.x + 0.85, step.position.y + 0.44, step.position.z + 0.30);
      root.add(fPost);
    }
  }

  // 4) Weathered Timber Boat Jetty + Glowing Pier Lantern + Crates + Barrels + Moored Rowboat (ZERO overlap!)
  const jetty = new THREE.Group();
  jetty.position.set(4.8, 1.48, 6.2); jetty.rotation.y = 0.42;
  const jDeck = new THREE.Mesh(boxC(2.15, 0.15, 4.8, 0.03), timberMat); jDeck.castShadow = true; jDeck.receiveShadow = true; jetty.add(jDeck);
  for (const sx of [-0.90, 0.90]) {
    for (const sz of [-1.9, 0, 1.9]) {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.6, 8), darkWood); pile.position.set(sx, -1.0, sz); jetty.add(pile);
    }
  }
  const jPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.1, 8), darkWood); jPost.position.set(-0.88, 1.05, 2.05);
  const jLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.10, 0.30, 6), winGlowMat); jLamp.position.set(-0.88, 2.02, 2.05);
  const jPt = new THREE.PointLight(0xffb452, isNight ? 14.0 : 4.0, 14.0, 2); jPt.position.set(-0.88, 2.0, 2.05);
  const jCrate = new THREE.Mesh(boxC(0.72, 0.62, 0.68, 0.03), timberMat); jCrate.position.set(0.52, 0.38, 1.05); jCrate.rotation.y = 0.25;
  const jBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.68, 10), darkWood); jBarrel.position.set(0.54, 0.42, 0.12);
  jetty.add(jPost, jLamp, jPt, jCrate, jBarrel);
  root.add(jetty);

  // Small Painted Wooden Rowboat pulled cleanly onto the open golden sand (`x=0.8, z=5.8`, 100% clear of buoy!)
  const rowboat = new THREE.Group();
  rowboat.position.set(0.8, 1.38, 5.8); rowboat.rotation.y = -0.35;
  const rbHull = new THREE.Mesh(new THREE.SphereGeometry(0.82, 16, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), mats.makePlasterMat(0x2e6480));
  rbHull.scale.set(0.72, 0.52, 1.68); rbHull.position.y = 0.36;
  const rbTrim = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.045, 6, 18), timberMat);
  rbTrim.scale.set(0.76, 1.72, 1.0); rbTrim.rotation.x = Math.PI / 2; rbTrim.position.y = 0.36;
  const rbSeat = new THREE.Mesh(boxC(1.02, 0.07, 0.26, 0.02), timberMat); rbSeat.position.set(0, 0.33, 0);
  const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.75, 6), timberMat); oar.rotation.x = Math.PI / 2; oar.rotation.z = 0.2; oar.position.set(0.20, 0.40, 0.1);
  rowboat.add(rbHull, rbTrim, rbSeat, oar);
  root.add(rowboat);

  // 5) DETAILED STONE LIGHTHOUSE KEEPER'S COTTAGE (Quoins, Veranda Porch, Recessed Shuttered Windows, Barrel Tiles & Firewood!)
  const cottage = new THREE.Group();
  cottage.position.set(1.8, 3.82, -1.6); cottage.rotation.y = -0.28;
  const cotPlinth = new THREE.Mesh(boxC(4.36, 0.52, 3.56, 0.04), stoneTrim); cotPlinth.position.y = 0.26;
  const cotBody = new THREE.Mesh(boxC(4.2, 2.72, 3.4, 0.06), cottageWall); cotBody.position.y = 1.44; cotBody.castShadow = true; cotBody.receiveShadow = true;
  // Corner stone quoins on Keeper's Cottage!
  for (let q = 0; q < 4; q++) {
    for (const sx of [-1, 1]) {
      const qu = new THREE.Mesh(boxC(q % 2 === 0 ? 0.38 : 0.26, 0.44, 0.16, 0.02), stoneTrim);
      qu.position.set(sx * 1.98, 0.72 + q * 0.58, 1.70); cottage.add(qu);
    }
  }
  // Curved Barrel-Tiled Pitched Cottage Roof + Stone Chimney!
  const cotRoofL = new THREE.Mesh(boxC(4.9, 0.20, 2.45, 0.03), roofMat); cotRoofL.position.set(0, 3.30,  0.94); cotRoofL.rotation.x =  0.48; cotRoofL.castShadow = true;
  const cotRoofR = new THREE.Mesh(boxC(4.9, 0.20, 2.45, 0.03), roofMat); cotRoofR.position.set(0, 3.30, -0.94); cotRoofR.rotation.x = -0.48; cotRoofR.castShadow = true;
  for (let t = -5; t <= 5; t++) {
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.11, 2.38, 6, 1, false, 0, Math.PI), roofMat);
    rib.rotation.x = Math.PI / 2 + 0.48; rib.position.set(t * 0.42, 3.38, 0.94); cottage.add(rib);
  }
  const cotChim = new THREE.Mesh(boxC(0.58, 1.50, 0.58, 0.04), stoneTrim); cotChim.position.set(1.35, 3.85, -0.55);
  const cotChimCap = new THREE.Mesh(boxC(0.72, 0.14, 0.72, 0.03), roofMat); cotChimCap.position.set(1.35, 4.62, -0.55);

  // Recessed Paneled Cottage Door + Timber Veranda Porch w/ Railing & Hanging Warm Lantern!
  const cotDoorFrame = new THREE.Mesh(boxC(1.12, 1.98, 0.16, 0.025), stoneTrim); cotDoorFrame.position.set(-0.92, 1.00, 1.68);
  const cotDoor = new THREE.Mesh(boxC(0.92, 1.84, 0.10, 0.02), darkWood); cotDoor.position.set(-0.92, 0.96, 1.74);
  const cotKnob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshStandardMaterial({ color: 0xdca542, metalness: 0.85, roughness: 0.25 }));
  cotKnob.position.set(-0.62, 0.94, 1.81);
  // Warm Glowing Recessed Mullioned Window + Coastal Blue Shutters!
  const cotWinF = new THREE.Mesh(boxC(1.26, 1.12, 0.18, 0.025), stoneTrim); cotWinF.position.set(0.86, 1.50, 1.68);
  const cotWin = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.92), winGlowMat); cotWin.position.set(0.86, 1.50, 1.78);
  const cMulV = new THREE.Mesh(boxC(0.055, 0.94, 0.07, 0.01), darkWood); cMulV.position.set(0.86, 1.50, 1.80);
  const cMulH = new THREE.Mesh(boxC(1.06, 0.055, 0.07, 0.01), darkWood); cMulH.position.set(0.86, 1.50, 1.80);
  for (const s of [-1, 1]) {
    const sh = new THREE.Mesh(boxC(0.42, 0.96, 0.06, 0.015), shutterMat);
    sh.position.set(0.86 + s * 0.78, 1.50, 1.76); sh.rotation.y = s * -0.18; cottage.add(sh);
  }
  // Covered Timber Porch Floor, Posts, Railing, Firewood Stack & Bench!
  const porchDeck = new THREE.Mesh(boxC(4.30, 0.16, 1.18, 0.025), timberMat); porchDeck.position.set(0, 0.08, 2.26);
  const porchAwning = new THREE.Mesh(boxC(4.35, 0.10, 1.24, 0.02), roofMat); porchAwning.position.set(0, 2.42, 2.24); porchAwning.rotation.x = 0.24;
  for (const px of [-1.96, -0.15, 1.96]) {
    const pp = new THREE.Mesh(boxC(0.14, 2.24, 0.14, 0.02), darkWood); pp.position.set(px, 1.20, 2.74); cottage.add(pp);
  }
  const pRail = new THREE.Mesh(boxC(2.10, 0.07, 0.07, 0.01), darkWood); pRail.position.set(0.92, 0.72, 2.74);
  const cotBench = new THREE.Mesh(boxC(1.30, 0.10, 0.42, 0.02), timberMat); cotBench.position.set(0.92, 0.44, 2.22);
  const pLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.24, 6), winGlowMat); pLantern.position.set(-0.92, 2.15, 2.38);
  const cotLight = new THREE.PointLight(0xffb858, isNight ? 18.0 : 5.0, 16.0, 2); cotLight.position.set(0.5, 2.1, 2.9);
  // Rain barrel & stacked firewood logs beside keeper's cottage wall!
  const rainBar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.62, 10), darkWood); rainBar.position.set(2.38, 0.31, 1.15);
  cottage.add(cotPlinth, cotBody, cotRoofL, cotRoofR, cotChim, cotChimCap, cotDoorFrame, cotDoor, cotKnob, cotWinF, cotWin, cMulV, cMulH, porchDeck, porchAwning, pRail, cotBench, pLantern, cotLight, rainBar);
  root.add(cottage);

  const chimSmoke = createChimneySmokePuffs({
    origin: [origin[0] + 3.1, origin[1] + 8.6, origin[2] - 2.1],
    count: 8, color: isNight ? 0x9ab4d6 : 0xf6eee0, opacity: 0.22,
  });
  atmosScene.add(chimSmoke.group);

  // 6) HERO LANDMARK: Striped Lighthouse OR Rotating Coastal Windmill perched atop summit!
  let landmark = null;
  if (includeWindmill) {
    landmark = createCoastalWindmill();
    landmark.root.position.set(-2.0, 3.82, -1.5); landmark.root.rotation.y = -0.35; root.add(landmark.root);
  } else {
    landmark = createCoastalLighthouse(atmosScene);
    landmark.root.position.set(-2.4, 3.82, -1.5); landmark.root.scale.setScalar(0.95); root.add(landmark.root);
  }

  // 7) REAL BRANCHED LEAFY COASTAL PINE & OLIVE TREES (ZERO GREEN BALLS!)
  for (const [tx, ty, tz, sc, sp, sd] of [
    [-5.2, 3.15,  0.4, 0.88, 'pine',  seed + 11],
    [ 4.6, 2.05,  0.8, 0.82, 'olive', seed + 22],
    [-0.4, 3.82, -4.4, 0.98, 'pine',  seed + 33],
    [ 3.8, 3.65, -3.9, 0.86, 'pine',  seed + 44],
  ]) {
    const tree = createLeafyOliveTree(mats, { seed: sd, scale: sc, species: sp });
    tree.position.set(tx, ty, tz); root.add(tree);
    if (ambientLife) ambientLife.registerSway(tree, 0.022, 1.15, sd * 0.2);
  }

  // 8) LIVING ISLAND ANIMALS (strictly clear of rowboat, jetty & buoy!)
  const animals = [];
  const pelican = createPerchedPelican();
  pelican.root.position.set(5.9, 2.58, 7.6); pelican.root.rotation.y = -0.65; root.add(pelican.root);
  animals.push({ fn: (t) => pelican.update(t, seed * 0.1) });

  const islandCat = createHarborCat(0xe09648, 0x8f4e1c);
  islandCat.root.position.set(2.4, 3.92, 0.72); islandCat.root.rotation.y = -0.35; root.add(islandCat.root);
  animals.push({ fn: (t) => islandCat.update(t, 1.2) });

  for (let c = 0; c < 2; c++) {
    const crab = createCoastalCrab();
    const cx = c === 0 ? -1.4 : 2.8, cz = c === 0 ? 6.8 : 6.4;
    crab.root.position.set(cx, 1.32, cz); root.add(crab.root);
    animals.push({ fn: (t) => crab.update(t, cx, cz, c * 2.1) });
  }

  return {
    root,
    update(t) {
      chimSmoke.update(t);
      if (landmark && landmark.syncBeam) landmark.syncBeam(t);
      if (landmark && landmark.update) landmark.update(t);
      for (const a of animals) a.fn(t);
    },
  };
}

function lerpNum(a, b, u) { return a + (b - a) * u; }
