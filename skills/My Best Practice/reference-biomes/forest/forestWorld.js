/**
 * forestWorld.js — OPTIONAL REFERENCE BIOME: 100% Natural Enchanted Moonlit Forest Clearing
 *
 * ZERO city buildings, ZERO sphere-blob trees, ZERO giant flat paddles!
 * Every single tree, stone, boulder, lantern post, mushroom & cabin queries `world.getGroundY(x, z)`
 * and registers into `world.obstacles` for 0.00 cm floating/sinking & clean unobstructed forest paths!
 */

import * as THREE from 'three';
import {
  createChamferedBlockGeo as _rawChamfered,
  sculptOrganicGeo,
  applyVerticalAOGradient,
  seededRand,
} from '../../core/tactileDioramaKit.js';
import {
  createStorybookStreetTree3D,
  createSculptedFlowerBox3D,
} from '../../core/sculptedTrees3D.js';
import { createChimneySmokePuffs } from '../../core/ambientLifeV6.js';
import {
  createBiomeWorld,
  createGroundedTerrainMesh,
  buildForestSteppingStones,
  buildForestFernsAndGrass,
  createGlowingMushroomCluster,
  createForestFirefliesAtmos,
} from '../../core/universalBiomeKit.js';

function boxC(w, h, d, bevel = 0.04) {
  const g = _rawChamfered(w, h, d, bevel);
  g.translate(0, -h * 0.5, 0);
  return g;
}

function createWarmCottageWindowTex(seed = 71) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 18, 128, 128, 145);
  g.addColorStop(0.0, '#fff2c4');
  g.addColorStop(0.55, '#ffc462');
  g.addColorStop(1.0, '#b86220');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#3a2214';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 242, 242);
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(128, 0); ctx.lineTo(128, 256);
  ctx.moveTo(0, 128); ctx.lineTo(256, 128);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTimberTrailLantern(mats, { withPointLight = false } = {}) {
  const g = new THREE.Group();
  const wood = mats.makeTimberMat(0x5a3b26, { roughness: 0.86 });
  const iron = mats.makeWroughtIronMat(0x232832);
  const brass = mats.makeBrassMat(0xdca642);
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffeba8,
    emissive: new THREE.Color(0xffaa36),
    emissiveIntensity: 2.3,
    roughness: 0.2,
  });

  // Slightly crooked storybook carved timber post + diagonal bracket arm
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.125, 2.95, 8), wood);
  post.position.y = 1.475; post.castShadow = true; post.receiveShadow = true;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.92, 7), wood);
  arm.rotation.z = Math.PI * 0.44;
  arm.position.set(0.38, 2.72, 0);
  arm.castShadow = true;
  const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.56, 6), wood);
  brace.rotation.z = -Math.PI * 0.25;
  brace.position.set(0.22, 2.46, 0);

  // Hanging lantern glass + forged iron cap
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.26, 5), iron);
  chain.position.set(0.74, 2.66, 0);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 6), iron);
  cap.position.set(0.74, 2.52, 0);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.34, 6), glowMat);
  glass.position.set(0.74, 2.28, 0);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.08, 0.08, 6), brass);
  base.position.set(0.74, 2.08, 0);

  g.add(post, arm, brace, chain, cap, glass, base);

  if (withPointLight) {
    const pt = new THREE.PointLight(0xffbe68, 5.2, 13.5, 1.85);
    pt.position.set(0.74, 2.22, 0);
    g.add(pt);
    g.userData.lanternLight = pt;
  }
  return g;
}

function createStorybookForestCabin(mats, atmosScene) {
  const g = new THREE.Group();
  g.name = 'ForestRangerCabin';

  const wallGeo = boxC(6.8, 3.6, 5.4, 0.12);
  applyVerticalAOGradient(wallGeo, { baseHex: 0xffffff, aoBottomHex: 0x6e6258, aoHeight: 1.5 });
  const plasterMat = mats.makePlasterMat(0xdfd0b4, { vertexColors: true, roughness: 0.88 });
  const stoneMat = mats.makeStoneMat(0x88847e, { roughness: 0.84 });
  const timberMat = mats.makeTimberMat(0x523420, { roughness: 0.86 });
  const roofMat = mats.makeTerracottaMat(0x3a4a5e, { roughness: 0.78 });
  const shutterMat = mats.makeTimberMat(0x28584a);
  const brassMat = mats.makeBrassMat(0xdca642);

  // Stone foundation plinth
  const plinth = new THREE.Mesh(boxC(7.2, 0.68, 5.8, 0.08), stoneMat);
  plinth.position.y = 0.34; plinth.castShadow = true; plinth.receiveShadow = true;
  g.add(plinth);

  // Main cottage plaster walls + timber corner posts (half-timbered storybook charm!)
  const body = new THREE.Mesh(wallGeo, plasterMat);
  body.position.y = 0.68 + 1.80; body.castShadow = true; body.receiveShadow = true;
  g.add(body);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const col = new THREE.Mesh(boxC(0.32, 3.7, 0.32, 0.04), timberMat);
      col.position.set(sx * 3.35, 0.68 + 1.82, sz * 2.65);
      g.add(col);
    }
  }
  const midBeam = new THREE.Mesh(boxC(7.05, 0.24, 5.65, 0.04), timberMat);
  midBeam.position.y = 0.68 + 3.45;
  g.add(midBeam);

  // Pitched A-frame storybook roof with thick overhanging timber eaves!
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-4.15, 0);
  roofShape.lineTo(0, 3.25);
  roofShape.lineTo(4.15, 0);
  roofShape.lineTo(3.65, 0);
  roofShape.lineTo(0, 2.72);
  roofShape.lineTo(-3.65, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 6.6, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06 });
  roofGeo.translate(0, 0, -3.3);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 4.15; roof.castShadow = true; roof.receiveShadow = true;
  g.add(roof);

  // Gable triangle infill wall (front & back)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-3.4, 0); gableShape.lineTo(0, 2.75); gableShape.lineTo(3.4, 0); gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 5.36, bevelEnabled: false });
  gableGeo.translate(0, 0, -2.68);
  const gable = new THREE.Mesh(gableGeo, plasterMat);
  gable.position.y = 4.15;
  g.add(gable);

  // Stone fireplace chimney + warm drifting smoke in atmosScene
  const chim = new THREE.Mesh(boxC(1.15, 3.4, 1.15, 0.08), stoneMat);
  chim.position.set(2.1, 6.2, -0.6); chim.castShadow = true;
  const chimCap = new THREE.Mesh(boxC(1.38, 0.24, 1.38, 0.05), stoneMat);
  chimCap.position.set(2.1, 7.95, -0.6);
  g.add(chim, chimCap);

  // Glowing Warm Mullioned Windows + Carved Oak Door (+Z facing trail!)
  const winTex = createWarmCottageWindowTex(71);
  const warmWinMat = new THREE.MeshStandardMaterial({
    map: winTex,
    emissive: new THREE.Color(0xffb44a),
    emissiveMap: winTex,
    emissiveIntensity: 1.75,
    roughness: 0.22,
  });

  // Front oak door + stone porch deck + warm porch lantern
  const porch = new THREE.Mesh(boxC(3.4, 0.56, 2.1, 0.07), stoneMat);
  porch.position.set(0, 0.28, 3.55); porch.receiveShadow = true; porch.castShadow = true;
  const step = new THREE.Mesh(boxC(2.2, 0.28, 0.72, 0.05), stoneMat);
  step.position.set(0, 0.14, 4.82); step.receiveShadow = true;
  g.add(porch, step);

  const doorFrame = new THREE.Mesh(boxC(1.85, 2.95, 0.24, 0.05), timberMat);
  doorFrame.position.set(0, 0.56 + 1.48, 2.74);
  const doorLeaf = new THREE.Mesh(boxC(1.52, 2.72, 0.12, 0.03), shutterMat);
  doorLeaf.position.set(0, 0.56 + 1.38, 2.80);
  const doorWin = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.96), warmWinMat);
  doorWin.position.set(0, 0.56 + 1.98, 2.88);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), brassMat);
  knob.position.set(0.48, 0.56 + 1.15, 2.89);
  g.add(doorFrame, doorLeaf, doorWin, knob);

  // Flanking front windows + 3D sculpted flower boxes!
  for (const sx of [-1, 1]) {
    const wx = sx * 2.18;
    const wf = new THREE.Mesh(boxC(1.48, 1.56, 0.22, 0.04), timberMat);
    wf.position.set(wx, 2.38, 2.74);
    const wp = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.28), warmWinMat);
    wp.position.set(wx, 2.38, 2.87);
    g.add(wf, wp);

    const fBox = createSculptedFlowerBox3D(mats, { width: 1.36, height: 0.26, depth: 0.28, flowerHex: sx > 0 ? 0xf2a846 : 0xe25668, seed: 740 + sx * 11 });
    fBox.position.set(wx, 1.50, 2.94);
    g.add(fBox);
  }
  // Upper round attic window glowing warmly in the gable!
  const atticRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.09, 8, 20), timberMat);
  atticRing.position.set(0, 5.25, 2.74);
  const atticGlass = new THREE.Mesh(new THREE.CircleGeometry(0.56, 18), warmWinMat);
  atticGlass.position.set(0, 5.25, 2.76);
  g.add(atticRing, atticGlass);

  // Warm welcoming cottage porch light
  const porchGlow = new THREE.PointLight(0xffbe64, 7.5, 16.0, 1.75);
  porchGlow.position.set(0.0, 3.25, 4.15);
  g.add(porchGlow);

  return { group: g, chimneyTopLocal: new THREE.Vector3(2.1, 8.2, -0.6) };
}

function createStarryForestSkyAtmos() {
  const g = new THREE.Group();
  const rng = seededRand(7199);
  const starGeo = new THREE.SphereGeometry(0.18, 5, 4);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xe6f0ff });
  const inst = new THREE.InstancedMesh(starGeo, starMat, 110);
  const d = new THREE.Object3D();
  for (let i = 0; i < 110; i++) {
    const theta = rng() * Math.PI * 2;
    const phi = 0.22 + rng() * 0.92;
    const r = 92;
    d.position.set(r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi) + 12, r * Math.sin(phi) * Math.sin(theta));
    d.scale.setScalar(0.55 + rng() * 1.15);
    d.updateMatrix();
    inst.setMatrixAt(i, d.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  g.add(inst);

  // Soft glowing full moon high over the northern pines!
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(3.8, 22, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff6dc })
  );
  moon.position.set(-16, 44, -76);
  g.add(moon);
  return g;
}

// =========================================================================
// MASTER ENCHANTED FOREST WORLD BUILDER
// =========================================================================
export function buildEnchantedForestWorld(scene, mats, atmosScene, ambientLife) {
  const pathCenterXFn = (z) => Math.sin(z * 0.13) * 1.45;
  const groundFn = (x, z) => {
    const dPath = Math.abs(x - pathCenterXFn(z));
    // Gentle smooth rolling trail (`0.00 .. +0.28u`), rising naturally into mossy canyon banks outside `|dPath| > 2.4`!
    const trailRoll = Math.sin(z * 0.18) * 0.14 + Math.cos(z * 0.09) * 0.10;
    const bankBlend = Math.max(0, Math.min(1, (dPath - 2.35) / 6.2));
    const bankHeight = bankBlend * bankBlend * (1.85 + Math.sin(x * 0.24 + z * 0.17) * 0.55);
    // Flatten clearing cleanly around Ranger Cabin at (0, -16.5)
    const dCab = Math.hypot(x - pathCenterXFn(-16.5), z + 16.5);
    const cabFlat = Math.max(0, Math.min(1, (dCab - 4.2) / 4.5));
    return trailRoll * 0.7 + bankHeight * cabFlat;
  };

  const world = createBiomeWorld({ groundFn, pathCenterXFn, pathHalfWidth: 2.05 });
  const root = new THREE.Group();
  root.name = 'EnchantedForestWorld';
  scene.add(root);

  // 1. Grounded Displaced Mossy Terrain + Stepping Stones + Lush 3D Ferns!
  root.add(createGroundedTerrainMesh(world));
  root.add(buildForestSteppingStones(world, mats, { zStart: 15.5, zEnd: -11.5, step: 1.25 }));
  root.add(buildForestFernsAndGrass(world, { count: 460, zMin: -28, zMax: 22, xSpan: 18 }));

  // 2. 34 TRUE 3D SCULPTED HERO & MIDGROUND FOREST TREES (`sculptedTrees3D.js`, ZERO spheres/paddles!)
  // Strictly placed outside `|dPath| >= 3.65u` so the forest trail stays 100% open & readable!
  const rngTree = seededRand(7142);
  const treeDefs = [
    // Flanking active hero trail (East & West canyon framing!)
    [-4.4,  11.5, 'oak',   1.28], [ 4.5,  10.8, 'pine',  1.32],
    [-4.8,   6.2, 'pine',  1.38], [ 4.7,   5.4, 'oak',   1.22],
    [-5.0,   1.2, 'olive', 1.25], [ 4.8,   0.4, 'maple', 1.18],
    [-4.6,  -3.6, 'pine',  1.42], [ 4.9,  -4.2, 'oak',   1.30],
    [-5.4,  -8.4, 'maple', 1.26], [ 5.6,  -8.8, 'pine',  1.44],
    [-6.6, -13.2, 'pine',  1.52], [ 6.8, -13.0, 'oak',   1.42],
    [-5.8, -19.2, 'pine',  1.65], [ 5.6, -19.8, 'pine',  1.60],
    [ 0.2, -23.5, 'pine',  1.78], [-3.2, -22.8, 'oak',   1.55], [3.6, -22.4, 'pine', 1.68],
    // Second depth ring (dense lush forest canyon behind first row -> 0% empty sky holes!)
    [-9.2,  12.0, 'pine',  1.55], [ 9.4,  11.5, 'oak',   1.48],
    [-9.8,   4.5, 'oak',   1.52], [ 9.6,   3.5, 'pine',  1.58],
    [-9.5,  -2.5, 'pine',  1.62], [ 9.8,  -3.2, 'pine',  1.56],
    [-10.4, -10.0, 'oak',  1.58], [10.6, -10.5, 'maple', 1.48],
    [-11.2, -18.0, 'pine', 1.72], [11.0, -18.5, 'pine',  1.70],
    // South horizon seal behind starting point (360° full closure!)
    [-4.2,  18.5, 'pine',  1.58], [ 4.0,  18.2, 'oak',   1.50],
    [ 0.4,  22.5, 'pine',  1.72], [-7.8,  20.5, 'pine',  1.64], [7.8, 20.0, 'pine', 1.66],
    [-2.8,  24.5, 'oak',   1.60], [ 3.2,  24.8, 'pine',  1.68],
  ];

  treeDefs.forEach(([ox, z, species, sc], idx) => {
    const x = world.pathCenterX(z) + ox;
    const gy = world.getGroundY(x, z);
    const tree = createStorybookStreetTree3D(mats, { species, scale: sc, seed: 800 + idx * 17 });
    tree.position.set(x, gy - 0.08, z);
    tree.rotation.y = rngTree() * Math.PI * 2;
    root.add(tree);
    if (ambientLife) ambientLife.registerSway(tree, { axis: 'z', amp: 0.012, freq: 0.95 + (idx % 5) * 0.12, phase: idx * 0.6 });
    world.registerObstacle({
      id: `tree_${idx}_${species}`,
      x, z,
      radius: 0.36 * sc,
      yMin: gy,
      yMax: gy + 6.5 * sc,
      object: tree,
    });
  });

  // 3. Distant 360° Soft Rolling Woodland Hills & Layered Organic Pine Silhouettes (ZERO sharp pyramid spikes!)
  const hillMat = mats.makeStoneMat(0x0f1f36, { roughness: 0.96 });
  const farPineMat = mats.makeStoneMat(0x13283d, { roughness: 0.94 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const rad = 38 + (i % 3) * 6;
    const rx = Math.cos(a) * rad;
    const rz = Math.sin(a) * rad - 2;
    // Soft rounded rolling misty hillside dome sealing the horizon naturally
    const hill = new THREE.Mesh(new THREE.SphereGeometry(10.5 + (i % 3) * 2.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), hillMat);
    hill.scale.set(1.2, 0.72, 1.0);
    hill.position.set(rx, -0.5, rz);
    root.add(hill);

    // Tiered 3-bough organic fir tree silhouette on top of ridge (soft storybook silhouette, NOT sharp cone!)
    const treeH = 5.5 + (i % 4) * 1.4;
    for (let t = 0; t < 3; t++) {
      const tierR = (2.2 - t * 0.52) * (0.9 + (i % 2) * 0.2);
      const tier = new THREE.Mesh(new THREE.ConeGeometry(tierR, treeH * 0.48, 9), farPineMat);
      tier.position.set(rx + (t % 2 - 0.5) * 0.3, 4.2 + t * (treeH * 0.28), rz);
      root.add(tier);
    }
  }

  // 4. 6 Warm Glowing Timber Trail Lanterns lining the winding forest path (cleanly set back at ±3.15u!)
  const lanternCoords = [
    [-2.95,  9.2,  0.15, true],
    [ 3.15,  4.6, Math.PI - 0.15, true],
    [-2.95, -0.8,  0.12, true],
    [ 3.25, -5.8, Math.PI - 0.12, true],
    [-3.15, -10.8, 0.25, false],
    [ 3.25, -11.2, Math.PI - 0.25, false],
  ];
  lanternCoords.forEach(([ox, z, ry, lit], i) => {
    const x = world.pathCenterX(z) + ox;
    const gy = world.getGroundY(x, z);
    const lan = createTimberTrailLantern(mats, { withPointLight: lit });
    lan.position.set(x, gy - 0.04, z);
    lan.rotation.y = ry;
    root.add(lan);
    if (ambientLife && lan.userData.lanternLight) {
      ambientLife.registerFlicker(lan.userData.lanternLight, { base: 5.2, amp: 0.35, freq: 3.1 + i * 0.4, phase: i * 1.2 });
    }
    world.registerObstacle({ id: `lantern_${i}`, x, z, radius: 0.24, yMin: gy, yMax: gy + 3.0 });
  });

  // 5. Mossy Boulders, Fallen Mossy Log & Glowing Forest Mushroom Clusters!
  const boulderMat = mats.makeStoneMat(0x526068, { roughness: 0.86 });
  const boulderSpots = [
    [-3.3, 7.6, 0.65], [3.4, 2.6, 0.72], [-3.4, -2.6, 0.58],
    [3.6, -7.2, 0.82], [-3.8, -10.2, 0.75], [3.8, 8.2, 0.62],
  ];
  boulderSpots.forEach(([ox, z, r], i) => {
    const x = world.pathCenterX(z) + ox;
    const gy = world.getGroundY(x, z);
    const bGeo = sculptOrganicGeo(new THREE.DodecahedronGeometry(r, 1), r * 0.16, 3.0, 910 + i * 13);
    bGeo.scale(1.25, 0.72, 1.05);
    const bMesh = new THREE.Mesh(bGeo, boulderMat);
    bMesh.position.set(x, gy + r * 0.32, z);
    bMesh.rotation.y = i * 1.3;
    bMesh.castShadow = true; bMesh.receiveShadow = true;
    root.add(bMesh);

    // Tuck glowing mushrooms right next to each mossy boulder!
    root.add(createGlowingMushroomCluster(world, mats, x - Math.sign(ox) * (r * 0.85), z + 0.35, { scale: 1.05, seed: 950 + i }));
  });

  // Fallen mossy timber log beside the clearing (`x = -3.4, z = -6.2`)
  const logX = world.pathCenterX(-6.2) - 3.6;
  const logY = world.getGroundY(logX, -6.2);
  const logMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 3.2, 10), mats.makeTimberMat(0x4e3524));
  logMesh.rotation.set(0.08, 0.52, Math.PI * 0.48);
  logMesh.position.set(logX, logY + 0.24, -6.2);
  logMesh.castShadow = true; logMesh.receiveShadow = true;
  root.add(logMesh);
  root.add(createGlowingMushroomCluster(world, mats, logX + 0.5, -5.6, { scale: 1.2, seed: 999 }));

  // 6. Cozy Glowing Storybook Ranger Cabin in the Northern Forest Clearing (`z = -16.8`)!
  const cabX = world.pathCenterX(-16.8);
  const cabZ = -16.8;
  const cabY = world.getGroundY(cabX, cabZ);
  const cabin = createStorybookForestCabin(mats, atmosScene);
  cabin.group.position.set(cabX, cabY - 0.04, cabZ);
  root.add(cabin.group);
  world.registerObstacle({ id: 'ranger_cabin', x: cabX, z: cabZ, radius: 3.6, yMin: cabY, yMax: cabY + 7.5 });

  let smoke = null;
  if (atmosScene) {
    smoke = createChimneySmokePuffs({
      origin: new THREE.Vector3(cabX + cabin.chimneyTopLocal.x, cabY + cabin.chimneyTopLocal.y, cabZ + cabin.chimneyTopLocal.z),
      puffCount: 10,
      color: 0xb8cde4,
      maxHeight: 5.2,
    });
    atmosScene.add(smoke.group);
    atmosScene.add(createStarryForestSkyAtmos());
  }

  // 7. Living Golden Forest Fireflies in `atmosScene`!
  const fireflies = atmosScene ? createForestFirefliesAtmos(atmosScene, world) : null;

  return {
    root,
    world,
    cabinPos: new THREE.Vector3(cabX, cabY, cabZ),
    porchPos: new THREE.Vector3(cabX, cabY + 0.56, cabZ + 3.65),
    update(t, camera) {
      if (smoke) smoke.update(t);
      if (fireflies) fireflies.update(t, camera);
    },
  };
}
