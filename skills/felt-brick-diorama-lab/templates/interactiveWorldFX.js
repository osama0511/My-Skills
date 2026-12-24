import * as THREE from 'three';
import {
  BRICK_COLORS,
  PLATE_H,
  BrickBuilder,
  createBeveledBoxGeometry,
  createRoundBrickGeometry,
} from './brickEngine.js';

/**
 * Interactive Toy-Brick World Physics & VFX Engine
 * ------------------------------------------------
 * 100% pure Three.js, InstancedMesh-pooled 60fps rigid-body brick debris,
 * articulated toy-brick vehicles with spinning wheels & pop-open crash parts,
 * destructible citrus crate barricades, stylized glossy toy-brick explosions,
 * shockwave rings, dynamic lighting flashes, and skid/smoke particle emitters.
 */

const GRAVITY = -26.0;
const STREET_MIN_X = -7.6;
const STREET_MAX_X = 7.6;
const ROAD_HALF_W = 4.0;
const SIDEWALK_Y = PLATE_H; // 0.40
const CAFE_WALL_Z = -16.2;

function seededRand(seedObj) {
  seedObj.s = (seedObj.s * 16807) % 2147483647;
  return (seedObj.s - 1) / 2147483646;
}

/**
 * Build an articulated interlocking toy-brick compact European car with:
 * - 4 independently spinning wheels
 * - detachable front bumper & pop-open hood (for comic crash physics!)
 * - glowing headlights, taillights & optional Barcelona TAXI roof beacon!
 */
function buildBrickCar(materials, {
  bodyColor = 0xf4c430,     // Barcelona Taxi Yellow
  upperColor = 0x1a1d21,    // Barcelona Taxi Black hood/roof
  isTaxi = true,
  name = 'BrickCar',
} = {}) {
  const root = new THREE.Group();
  root.name = name;

  const chassis = new THREE.Group();
  chassis.name = `${name}_Chassis`;
  root.add(chassis);

  // Main solid brick body built with BrickBuilder (oriented facing +Z!)
  const bb = new BrickBuilder(materials, `${name}_Body`, { strict: false });

  // Lower wheelbase deck (sitting cleanly above wheel hubs at y = 0.42)
  bb.addFreeBox({ x: 0, y: 0.44, z: 0.0, w: 2, d: 4, hPlates: 1, color: BRICK_COLORS.charcoal, scale: [1.04, 0.85, 1.06] });

  // Side doors & lower fenders (facing +Z, width ~2.2u, length ~4.3u)
  bb.addFreeBox({ x: 0, y: 0.72, z: -0.20, w: 2, d: 3, hPlates: 2, color: bodyColor, scale: [1.10, 1.0, 1.02] });
  // Rear trunk deck + dark spoiler trim
  bb.addFreeBox({ x: 0, y: 0.72, z: -1.78, w: 2, d: 1, hPlates: 2, color: upperColor, scale: [1.08, 0.96, 0.78] });
  // Rear bumper (chrome/pale stone)
  bb.addFreeBox({ x: 0, y: 0.46, z: -2.18, w: 2, d: 1, hPlates: 1, color: BRICK_COLORS.paleStone, scale: [1.12, 0.75, 0.28] });

  // Glowing red taillights
  for (const sx of [-0.76, 0.76]) {
    bb.addFreeBox({ x: sx, y: 0.96, z: -2.18, w: 1, d: 1, hPlates: 1, color: BRICK_COLORS.coral, scale: [0.42, 0.56, 0.14] });
  }

  // Upper cabin pillars + tinted translucent polycarbonate windshield & side windows
  bb.addFreeBox({ x: 0, y: 1.50, z: -0.35, w: 2, d: 2, hPlates: 2, color: BRICK_COLORS.clearGlass, materialType: 'glass', scale: [0.96, 0.95, 1.08] });
  // Corner A/B/C window pillars
  for (const [px, pz] of [[-0.86, 0.56], [0.86, 0.56], [-0.86, -1.26], [0.86, -1.26]]) {
    bb.addFreeBox({ x: px, y: 1.50, z: pz, w: 1, d: 1, hPlates: 2, color: upperColor, scale: [0.22, 1.0, 0.22] });
  }
  // Glossy interlocking cabin roof cap + blank studs
  bb.addFreeBox({ x: 0, y: 2.26, z: -0.35, w: 2, d: 2, hPlates: 1, color: upperColor, scale: [1.02, 0.88, 1.12] });

  // Optional iconic Barcelona Yellow-and-Black TAXI glowing roof sign!
  if (isTaxi) {
    bb.addFreeBox({ x: 0, y: 2.60, z: -0.25, w: 1, d: 1, hPlates: 1, color: BRICK_COLORS.lanternGlow, materialType: 'lantern', scale: [0.85, 0.72, 0.44] });
    // Iconic yellow door stripe accent
    for (const sx of [-1.08, 1.08]) {
      bb.addFreeBox({ x: sx, y: 1.06, z: -0.20, w: 1, d: 2, hPlates: 1, color: bodyColor, scale: [0.10, 0.80, 0.95] });
    }
  }

  // Front grille & glowing twin round-brick headlights
  bb.addFreeBox({ x: 0, y: 0.72, z: 1.72, w: 2, d: 1, hPlates: 2, color: upperColor, scale: [1.06, 0.92, 0.76] });
  bb.addFreeBox({ x: 0, y: 0.80, z: 2.10, w: 1, d: 1, hPlates: 1, color: BRICK_COLORS.charcoal, scale: [0.92, 0.75, 0.14] });
  for (const sx of [-0.74, 0.74]) {
    bb.addFreeBox({ x: sx, y: 0.98, z: 2.12, w: 1, d: 1, hPlates: 1, color: BRICK_COLORS.lanternGlow, materialType: 'lantern', scale: [0.38, 0.56, 0.18] });
  }

  chassis.add(bb.build());

  // Articulated Pop-Open Hood Pivot (flips upward on collision!)
  const hoodPivot = new THREE.Group();
  hoodPivot.position.set(0, 1.44, 0.82);
  const hoodBB = new BrickBuilder(materials, `${name}_Hood`, { strict: false });
  hoodBB.addFreeBox({ x: 0, y: 0.0, z: 0.62, w: 2, d: 1, hPlates: 1, color: upperColor, scale: [0.98, 0.58, 1.24] });
  hoodPivot.add(hoodBB.build());
  chassis.add(hoodPivot);

  // Detachable Front Chrome Bumper (pops off & joins flying brick debris on crash!)
  const bumperBB = new BrickBuilder(materials, `${name}_Bumper`, { strict: false });
  bumperBB.addFreeBox({ x: 0, y: 0.44, z: 2.18, w: 2, d: 1, hPlates: 1, color: BRICK_COLORS.paleStone, scale: [1.14, 0.78, 0.30] });
  const frontBumper = bumperBB.build();
  chassis.add(frontBumper);

  // 4 Independently Spinning Toy-Brick Wheels with chrome rims
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.36, 12);
  rimGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: BRICK_COLORS.black, roughness: 0.78 });
  const rimMat = new THREE.MeshStandardMaterial({ color: BRICK_COLORS.paleStone, roughness: 0.25, metalness: 0.6 });

  const wheels = [];
  for (const [wx, wz] of [[-1.08, 1.28], [1.08, 1.28], [-1.08, -1.24], [1.08, -1.24]]) {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.46, wz);
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    wg.add(tire, rim);
    root.add(wg);
    wheels.push(wg);
  }

  return {
    root,
    chassis,
    hoodPivot,
    frontBumper,
    wheels,
    spinWheels(distDelta) {
      const ang = distDelta / 0.46;
      for (const w of wheels) w.rotation.x += ang;
    },
  };
}

/**
 * Build a charming destructible stack of Mediterranean wooden citrus crates +
 * red-and-white striped street barrier resting cleanly on the cobblestones.
 */
function buildCitrusCrateStack(materials, center = [0.0, 0.0, 1.2]) {
  const bb = new BrickBuilder(materials, 'DestructibleCitrusCrates', { strict: false });

  // Grounded red-and-white striped sawhorse barrier in front of crates
  for (const sx of [-1.25, 1.25]) {
    bb.addFreeBox({ x: sx, y: 0.0, z: -0.78, w: 1, d: 1, hPlates: 3, color: BRICK_COLORS.charcoal, scale: [0.26, 1.0, 0.26] });
  }
  for (let i = 0; i < 6; i++) {
    bb.addFreeBox({
      x: -1.25 + i * 0.50, y: 0.88, z: -0.78, w: 1, d: 1, hPlates: 1,
      color: i % 2 === 0 ? BRICK_COLORS.coral : BRICK_COLORS.whitePure,
      scale: [0.48, 0.92, 0.24],
    });
  }

  // Base row: 3 wooden crates + 2nd tier 2 crates (sleek 2-tier height so live traffic behind stays 100% visible!)
  const cratePositions = [
    [-1.18, 0.0, 0.05, BRICK_COLORS.cedarBrown],
    [ 0.00, 0.0, 0.05, BRICK_COLORS.warmWood],
    [ 1.18, 0.0, 0.05, BRICK_COLORS.cedarBrown],
    [-0.58, 1.16, 0.05, BRICK_COLORS.warmWood],
    [ 0.58, 1.16, 0.05, BRICK_COLORS.cedarBrown],
  ];

  const pieceOrigins = [];
  for (const [cx, cy, cz, col] of cratePositions) {
    bb.addFreeBox({ x: cx, y: cy, z: cz, w: 1, d: 1, hPlates: 3, color: col, scale: [1.06, 0.96, 1.06] });
    // Corner timber trim
    bb.addFreeBox({ x: cx, y: cy + 0.06, z: cz, w: 1, d: 1, hPlates: 1, color: BRICK_COLORS.darkBrown, scale: [1.10, 0.28, 1.10] });
    bb.addFreeBox({ x: cx, y: cy + 0.96, z: cz, w: 1, d: 1, hPlates: 1, color: BRICK_COLORS.darkBrown, scale: [1.10, 0.28, 1.10] });
    // Bright Mediterranean oranges peeking out the top of every crate!
    for (const [ox, oz] of [[-0.26, -0.22], [0.24, -0.18], [-0.18, 0.24], [0.26, 0.24]]) {
      bb.addFreeBox({ x: cx + ox, y: cy + 1.14, z: cz + oz, w: 1, d: 1, hPlates: 1, color: BRICK_COLORS.tangerine, scale: [0.34, 0.74, 0.34] });
    }
    pieceOrigins.push({ x: center[0] + cx, y: center[1] + cy + 0.58, z: center[2] + cz, col });
  }

  const group = bb.build();
  group.position.set(center[0], center[1], center[2]);
  return { group, center: new THREE.Vector3(...center), pieceOrigins };
}

/**
 * Create the complete Interactive Barcelona Street Physics, Traffic & Explosion Controller.
 */
export function createInteractiveBarcelonaFX(materials, {
  onCameraShake = () => {},
  onPuppetReaction = () => {},
  onCameraAction = () => {},
  onStatusChange = () => {},
} = {}) {
  const root = new THREE.Group();
  root.name = 'BarcelonaInteractiveFX';

  // 1. Destructible 2-Tier Citrus Crate Barricade in the mid-street lane (z = +0.5, clear of puppets & traffic!)
  const crateStack = buildCitrusCrateStack(materials, [0.0, 0.0, 0.5]);
  root.add(crateStack.group);

  // 2. Hero Runaway Barcelona Yellow-and-Black Taxi (for Crash & Action Sequence)
  const heroTaxi = buildBrickCar(materials, {
    bodyColor: 0xf4c430,
    upperColor: 0x1a1d21,
    isTaxi: true,
    name: 'Hero_BarcelonaTaxi',
  });
  heroTaxi.root.position.set(0.0, 0.0, -9.8);
  heroTaxi.root.visible = false;
  root.add(heroTaxi.root);

  // 3. Ambient Patrol Toy-Brick Car (Coral-Red European Compact cruising smoothly in the background lane!)
  const ambientCar = buildBrickCar(materials, {
    bodyColor: 0xc93b2c,
    upperColor: 0xf4ead6,
    isTaxi: false,
    name: 'Ambient_RedCompact',
  });
  ambientCar.root.position.set(-1.6, 0.0, -9.4);
  root.add(ambientCar.root);

  // 4. Pooled InstancedMesh Rigid-Body Toy-Brick Debris (160 glossy ABS bricks + 120 round studs/oranges!)
  const MAX_DEBRIS_BRICKS = 160;
  const MAX_DEBRIS_STUDS = 120;
  const brickDebrisGeo = createBeveledBoxGeometry(0.68, 0.44, 0.68, 0.04);
  const studDebrisGeo = createRoundBrickGeometry(0.24, 0.28, 12);

  const debrisBricksMesh = new THREE.InstancedMesh(brickDebrisGeo, materials.opaquePlastic, MAX_DEBRIS_BRICKS);
  debrisBricksMesh.castShadow = true;
  debrisBricksMesh.receiveShadow = true;
  debrisBricksMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  debrisBricksMesh.frustumCulled = false;
  root.add(debrisBricksMesh);

  const debrisStudsMesh = new THREE.InstancedMesh(studDebrisGeo, materials.opaquePlastic, MAX_DEBRIS_STUDS);
  debrisStudsMesh.castShadow = true;
  debrisStudsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  debrisStudsMesh.frustumCulled = false;
  root.add(debrisStudsMesh);

  // 5. Stylized Toy-Brick Fireball, Smoke & Skid Dust Instanced Particle Pools!
  const MAX_FIRE = 90;
  const MAX_SMOKE = 110;
  const puffGeo = new THREE.IcosahedronGeometry(0.55, 1);

  const fireMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const fireMesh = new THREE.InstancedMesh(puffGeo, fireMat, MAX_FIRE);
  fireMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  fireMesh.frustumCulled = false;
  root.add(fireMesh);

  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.0,
    transparent: true,
    opacity: 0.78,
  });
  const smokeMesh = new THREE.InstancedMesh(puffGeo, smokeMat, MAX_SMOKE);
  smokeMesh.castShadow = false;
  smokeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  smokeMesh.frustumCulled = false;
  root.add(smokeMesh);

  // Expanding Additive Cobblestone Shockwave Ring + Dynamic Explosion Flash PointLight!
  const shockwaveRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.92, 32),
    new THREE.MeshBasicMaterial({
      color: 0xffb84d,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  shockwaveRing.rotation.x = -Math.PI / 2;
  shockwaveRing.position.set(0.0, 0.08, 1.2);
  shockwaveRing.visible = false;
  root.add(shockwaveRing);

  const blastLight = new THREE.PointLight(0xff9c38, 0.0, 28, 2);
  blastLight.position.set(0.0, 2.2, 1.2);
  root.add(blastLight);

  // Internal Simulation Arrays
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

  const debrisBricks = [];
  const debrisStuds = [];
  const fireParticles = [];
  const smokeParticles = [];

  for (let i = 0; i < MAX_DEBRIS_BRICKS; i++) {
    debrisBricks.push({
      active: false, sleeping: false,
      pos: new THREE.Vector3(), vel: new THREE.Vector3(),
      rot: new THREE.Euler(), angVel: new THREE.Vector3(),
      scale: new THREE.Vector3(1, 1, 1),
    });
    debrisBricksMesh.setMatrixAt(i, zeroMat);
    debrisBricksMesh.setColorAt(i, tmpColor.setHex(0xffffff));
  }
  for (let i = 0; i < MAX_DEBRIS_STUDS; i++) {
    debrisStuds.push({
      active: false, sleeping: false,
      pos: new THREE.Vector3(), vel: new THREE.Vector3(),
      rot: new THREE.Euler(), angVel: new THREE.Vector3(),
      scale: 1.0,
    });
    debrisStudsMesh.setMatrixAt(i, zeroMat);
    debrisStudsMesh.setColorAt(i, tmpColor.setHex(0xffffff));
  }
  for (let i = 0; i < MAX_FIRE; i++) {
    fireParticles.push({
      active: false, age: 0, life: 1,
      pos: new THREE.Vector3(), vel: new THREE.Vector3(),
      startScale: 0.5, endScale: 2.0,
    });
    fireMesh.setMatrixAt(i, zeroMat);
    fireMesh.setColorAt(i, tmpColor.setHex(0xffaa33));
  }
  for (let i = 0; i < MAX_SMOKE; i++) {
    smokeParticles.push({
      active: false, age: 0, life: 1,
      pos: new THREE.Vector3(), vel: new THREE.Vector3(),
      startScale: 0.4, endScale: 1.8,
    });
    smokeMesh.setMatrixAt(i, zeroMat);
    smokeMesh.setColorAt(i, tmpColor.setHex(0xc8ccd2));
  }

  // Simulation State
  const rng = { s: 7741 };
  const fxState = {
    trafficEnabled: true,
    trafficPhase: 0,
    taxiState: 'idle', // 'idle' | 'charging' | 'crashed'
    taxiZ: -9.8,
    taxiSpeed: 0,
    taxiRecoilTimer: 0,
    hoodAngle: 0,
    cratesIntact: true,
    blastFlash: 0,
    shockwaveAge: -1,
    engineSmokeTimer: 0,
    hitStopTimer: 0,
    actionSeqActive: false,
    actionSeqTime: 0,
    actionFlags: { crashFired: false, boomFired: false, recoilFired: false },
  };

  let nextBrickIdx = 0;
  let nextStudIdx = 0;
  let nextFireIdx = 0;
  let nextSmokeIdx = 0;

  function spawnBrickDebris(pos, vel, colorHex, sx = 1, sy = 1, sz = 1) {
    const idx = nextBrickIdx;
    const p = debrisBricks[idx];
    nextBrickIdx = (nextBrickIdx + 1) % MAX_DEBRIS_BRICKS;
    p.active = true;
    p.sleeping = false;
    p.pos.copy(pos);
    p.vel.copy(vel);
    p.rot.set(seededRand(rng) * 6, seededRand(rng) * 6, seededRand(rng) * 6);
    p.angVel.set((seededRand(rng) - 0.5) * 14, (seededRand(rng) - 0.5) * 14, (seededRand(rng) - 0.5) * 14);
    p.scale.set(sx, sy, sz);
    debrisBricksMesh.setColorAt(idx, tmpColor.setHex(colorHex));
    if (debrisBricksMesh.instanceColor) debrisBricksMesh.instanceColor.needsUpdate = true;
  }

  function spawnStudDebris(pos, vel, colorHex, scale = 1.0) {
    const idx = nextStudIdx;
    const p = debrisStuds[idx];
    nextStudIdx = (nextStudIdx + 1) % MAX_DEBRIS_STUDS;
    p.active = true;
    p.sleeping = false;
    p.pos.copy(pos);
    p.vel.copy(vel);
    p.rot.set(seededRand(rng) * 6, seededRand(rng) * 6, seededRand(rng) * 6);
    p.angVel.set((seededRand(rng) - 0.5) * 18, (seededRand(rng) - 0.5) * 18, (seededRand(rng) - 0.5) * 18);
    p.scale = scale;
    debrisStudsMesh.setColorAt(idx, tmpColor.setHex(colorHex));
    if (debrisStudsMesh.instanceColor) debrisStudsMesh.instanceColor.needsUpdate = true;
  }

  function spawnFire(pos, vel, colorHex, startScale, endScale, life) {
    const idx = nextFireIdx;
    const p = fireParticles[idx];
    nextFireIdx = (nextFireIdx + 1) % MAX_FIRE;
    p.active = true;
    p.age = 0;
    p.life = life;
    p.pos.copy(pos);
    p.vel.copy(vel);
    p.startScale = startScale;
    p.endScale = endScale;
    fireMesh.setColorAt(idx, tmpColor.setHex(colorHex));
    if (fireMesh.instanceColor) fireMesh.instanceColor.needsUpdate = true;
  }

  function spawnSmoke(pos, vel, colorHex, startScale, endScale, life) {
    const idx = nextSmokeIdx;
    const p = smokeParticles[idx];
    nextSmokeIdx = (nextSmokeIdx + 1) % MAX_SMOKE;
    p.active = true;
    p.age = 0;
    p.life = life;
    p.pos.copy(pos);
    p.vel.copy(vel);
    p.startScale = startScale;
    p.endScale = endScale;
    smokeMesh.setColorAt(idx, tmpColor.setHex(colorHex));
    if (smokeMesh.instanceColor) smokeMesh.instanceColor.needsUpdate = true;
  }

  /**
   * Shatter the citrus crate barricade into 85+ physics-driven bouncing toy bricks & oranges!
   */
  function shatterCrates(forwardBoost = 7.5) {
    if (!fxState.cratesIntact) return;
    fxState.cratesIntact = false;
    crateStack.group.visible = false;

    const brickPalette = [
      BRICK_COLORS.cedarBrown,
      BRICK_COLORS.warmWood,
      BRICK_COLORS.darkBrown,
      BRICK_COLORS.coral,
      BRICK_COLORS.whitePure,
      BRICK_COLORS.paleStone,
    ];

    // Burst wooden crate bricks & striped barrier planks
    for (let i = 0; i < 62; i++) {
      const origin = crateStack.pieceOrigins[i % crateStack.pieceOrigins.length];
      const pos = new THREE.Vector3(
        origin.x + (seededRand(rng) - 0.5) * 1.4,
        Math.max(0.35, origin.y + (seededRand(rng) - 0.5) * 0.8),
        origin.z + (seededRand(rng) - 0.5) * 0.9
      );
      const spreadX = (seededRand(rng) - 0.5) * 11.5;
      const upY = 4.5 + seededRand(rng) * 8.8;
      const fwdZ = forwardBoost * (0.45 + seededRand(rng) * 0.95);
      const col = brickPalette[Math.floor(seededRand(rng) * brickPalette.length)];
      const sx = 0.65 + seededRand(rng) * 0.85;
      const sy = 0.55 + seededRand(rng) * 0.65;
      const sz = 0.65 + seededRand(rng) * 0.85;
      spawnBrickDebris(pos, new THREE.Vector3(spreadX, upY, fwdZ), col, sx, sy, sz);
    }

    // Burst 48 bright Mediterranean orange citrus studs & loose barrier studs rolling past puppets!
    for (let i = 0; i < 48; i++) {
      const origin = crateStack.pieceOrigins[i % crateStack.pieceOrigins.length];
      const pos = new THREE.Vector3(
        origin.x + (seededRand(rng) - 0.5) * 1.5,
        origin.y + 0.5 + seededRand(rng) * 0.6,
        origin.z + (seededRand(rng) - 0.5) * 0.8
      );
      const vel = new THREE.Vector3(
        (seededRand(rng) - 0.5) * 12.0,
        5.5 + seededRand(rng) * 9.5,
        forwardBoost * (0.65 + seededRand(rng) * 1.15)
      );
      const col = i % 5 === 0 ? BRICK_COLORS.butter : BRICK_COLORS.tangerine;
      spawnStudDebris(pos, vel, col, 0.95 + seededRand(rng) * 0.45);
    }

    // White impact dust cloud puff burst
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      spawnSmoke(
        new THREE.Vector3(Math.cos(a) * 0.8, 0.8 + seededRand(rng) * 0.7, 1.2 + Math.sin(a) * 0.6),
        new THREE.Vector3(Math.cos(a) * 3.8, 1.8 + seededRand(rng) * 2.5, Math.sin(a) * 3.8 + 1.5),
        0xe8e4dc,
        0.45, 1.55, 0.95 + seededRand(rng) * 0.45
      );
    }
  }

  /**
   * Trigger a runaway Barcelona Taxi smash-into-crates sequence!
   */
  function triggerCrash() {
    if (!fxState.cratesIntact) {
      resetFX(false);
    }
    fxState.taxiState = 'charging';
    fxState.taxiZ = -10.2;
    fxState.taxiSpeed = 16.5;
    fxState.taxiRecoilTimer = 0;
    fxState.hoodAngle = 0;
    heroTaxi.root.visible = true;
    heroTaxi.root.position.set(0.0, 0.0, fxState.taxiZ);
    heroTaxi.root.rotation.set(0, 0, 0);
    heroTaxi.chassis.rotation.set(0, 0, 0);
    heroTaxi.hoodPivot.rotation.x = 0;
    heroTaxi.frontBumper.visible = true;
    ambientCar.root.visible = false;
    onStatusChange('FX: Runaway Taxi Crash!');
  }

  /**
   * Trigger a dramatic stylized Glossy Toy-Brick Explosion with fireball, shockwave,
   * dynamic lighting flash, rising smoke plume & bouncing fiery shrapnel!
   */
  function triggerExplosion(originVec = null) {
    const c = originVec
      ? originVec.clone()
      : new THREE.Vector3(0.0, 1.15, fxState.taxiState === 'crashed' ? fxState.taxiZ + 1.4 : 1.2);

    // If crates are still intact, blast them radially outward!
    if (fxState.cratesIntact) {
      shatterCrates(4.5);
    }

    // Pop taxi hood if present & crashed
    if (heroTaxi.root.visible) {
      fxState.hoodAngle = 1.12;
      heroTaxi.frontBumper.visible = false;
    }

    // Blinding warm explosion flash PointLight + expanding cobblestone shockwave ring!
    fxState.blastFlash = 1.0;
    blastLight.position.set(c.x, c.y + 1.4, c.z);
    fxState.shockwaveAge = 0;
    shockwaveRing.position.set(c.x, 0.08, c.z);
    shockwaveRing.visible = true;

    // 3-stage glossy fireball cluster (white-hot core -> bright yellow -> rich orange -> crimson)
    const fireCols = [0xfff8dc, 0xffe066, 0xff922b, 0xf76707, 0xd9480f];
    for (let i = 0; i < 42; i++) {
      const theta = seededRand(rng) * Math.PI * 2;
      const phi = (seededRand(rng) - 0.15) * Math.PI * 0.55;
      const spd = 2.2 + seededRand(rng) * 7.8;
      const vel = new THREE.Vector3(
        Math.cos(theta) * Math.cos(phi) * spd,
        Math.abs(Math.sin(phi)) * spd + 2.5,
        Math.sin(theta) * Math.cos(phi) * spd
      );
      const col = fireCols[Math.min(fireCols.length - 1, Math.floor(seededRand(rng) * fireCols.length))];
      spawnFire(
        c.clone().add(new THREE.Vector3((seededRand(rng) - 0.5) * 0.8, seededRand(rng) * 0.5, (seededRand(rng) - 0.5) * 0.8)),
        vel,
        col,
        0.55 + seededRand(rng) * 0.45,
        2.1 + seededRand(rng) * 1.4,
        0.48 + seededRand(rng) * 0.42
      );
    }

    // Billowing stylized toy-brick smoke plume rising above the fireball!
    const smokeCols = [0x4a4e54, 0x6c727a, 0x9aa0a8, 0xc8ccd2];
    for (let i = 0; i < 38; i++) {
      const a = seededRand(rng) * Math.PI * 2;
      const rSpd = 1.2 + seededRand(rng) * 4.4;
      spawnSmoke(
        c.clone().add(new THREE.Vector3(Math.cos(a) * 0.6, 0.4 + seededRand(rng) * 0.9, Math.sin(a) * 0.6)),
        new THREE.Vector3(Math.cos(a) * rSpd, 3.2 + seededRand(rng) * 5.2, Math.sin(a) * rSpd),
        smokeCols[Math.floor(seededRand(rng) * smokeCols.length)],
        0.65 + seededRand(rng) * 0.45,
        2.45 + seededRand(rng) * 1.5,
        1.45 + seededRand(rng) * 1.15
      );
    }

    // 70+ fiery charred bricks & glowing ember studs bouncing off the cobblestones!
    const shrapnelCols = [BRICK_COLORS.charcoal, BRICK_COLORS.tangerine, BRICK_COLORS.coral, BRICK_COLORS.butter, BRICK_COLORS.darkStone];
    for (let i = 0; i < 42; i++) {
      const a = seededRand(rng) * Math.PI * 2;
      const spd = 4.5 + seededRand(rng) * 9.5;
      spawnBrickDebris(
        c.clone().add(new THREE.Vector3((seededRand(rng) - 0.5) * 0.8, 0.5 + seededRand(rng) * 0.6, (seededRand(rng) - 0.5) * 0.8)),
        new THREE.Vector3(Math.cos(a) * spd, 6.5 + seededRand(rng) * 10.5, Math.sin(a) * spd + 2.0),
        shrapnelCols[i % shrapnelCols.length],
        0.55 + seededRand(rng) * 0.65,
        0.45 + seededRand(rng) * 0.55,
        0.55 + seededRand(rng) * 0.65
      );
    }
    for (let i = 0; i < 46; i++) {
      const a = seededRand(rng) * Math.PI * 2;
      const spd = 5.0 + seededRand(rng) * 11.5;
      spawnStudDebris(
        c.clone().add(new THREE.Vector3(0, 0.7, 0)),
        new THREE.Vector3(Math.cos(a) * spd, 7.5 + seededRand(rng) * 11.0, Math.sin(a) * spd + 2.5),
        i % 2 === 0 ? BRICK_COLORS.lanternGlow : BRICK_COLORS.tangerine,
        0.85 + seededRand(rng) * 0.55
      );
    }

    // Hit-stop punch + strong camera blast shake + puppet Shocked jump!
    fxState.hitStopTimer = 0.045;
    onCameraShake(0.52, 0.58);
    onPuppetReaction('Shocked', 'Shocked');
    onStatusChange('FX: Brick Explosion!');
  }

  /**
   * 6-Second Full Viral Shorts Interactive Action Sequence!
   * Choreographs Camera + Runaway Taxi + Crate Smash + Toy-Brick Explosion + Puppet Reactions!
   */
  function playActionSequence() {
    resetFX(false);
    fxState.actionSeqActive = true;
    fxState.actionSeqTime = 0;
    fxState.actionFlags = { crashFired: false, boomFired: false, recoilFired: false };
    ambientCar.root.visible = false;
    onPuppetReaction('Talk_Open', 'Happy');
    onCameraAction('crane_drop_punch');
    onStatusChange('ACTION SEQ: 6s Viral Stunt');
  }

  function setTraffic(enabled) {
    fxState.trafficEnabled = Boolean(enabled);
    if (fxState.taxiState === 'idle' && !fxState.actionSeqActive) {
      ambientCar.root.visible = fxState.trafficEnabled;
    }
  }

  function resetFX(restoreTraffic = true) {
    fxState.actionSeqActive = false;
    fxState.actionSeqTime = 0;
    fxState.taxiState = 'idle';
    fxState.taxiZ = -9.8;
    fxState.taxiSpeed = 0;
    fxState.taxiRecoilTimer = 0;
    fxState.hoodAngle = 0;
    fxState.cratesIntact = true;
    fxState.blastFlash = 0;
    fxState.shockwaveAge = -1;
    fxState.hitStopTimer = 0;
    blastLight.intensity = 0;
    shockwaveRing.visible = false;

    crateStack.group.visible = true;
    heroTaxi.root.visible = false;
    heroTaxi.chassis.rotation.set(0, 0, 0);
    heroTaxi.hoodPivot.rotation.x = 0;
    heroTaxi.frontBumper.visible = true;
    ambientCar.root.visible = restoreTraffic && fxState.trafficEnabled;

    for (let i = 0; i < MAX_DEBRIS_BRICKS; i++) {
      debrisBricks[i].active = false;
      debrisBricksMesh.setMatrixAt(i, zeroMat);
    }
    debrisBricksMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < MAX_DEBRIS_STUDS; i++) {
      debrisStuds[i].active = false;
      debrisStudsMesh.setMatrixAt(i, zeroMat);
    }
    debrisStudsMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < MAX_FIRE; i++) {
      fireParticles[i].active = false;
      fireMesh.setMatrixAt(i, zeroMat);
    }
    fireMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < MAX_SMOKE; i++) {
      smokeParticles[i].active = false;
      smokeMesh.setMatrixAt(i, zeroMat);
    }
    smokeMesh.instanceMatrix.needsUpdate = true;

    onPuppetReaction('Neutral', 'Neutral');
    onStatusChange('');
  }

  function update(elapsed, rawDt) {
    // Brief comic hit-stop freeze right on impact!
    if (fxState.hitStopTimer > 0) {
      fxState.hitStopTimer = Math.max(0, fxState.hitStopTimer - rawDt);
      return;
    }
    const dt = Math.min(0.04, rawDt);

    // 1. Orchestrated 6-Second Action Sequence Timeline
    if (fxState.actionSeqActive) {
      fxState.actionSeqTime += dt;
      const t = fxState.actionSeqTime;
      if (t >= 0.95 && !fxState.actionFlags.crashFired) {
        fxState.actionFlags.crashFired = true;
        triggerCrash();
      }
      if (t >= 2.75 && !fxState.actionFlags.boomFired) {
        fxState.actionFlags.boomFired = true;
        triggerExplosion(new THREE.Vector3(0.0, 1.2, 0.9));
      }
      if (t >= 4.25 && !fxState.actionFlags.recoilFired) {
        fxState.actionFlags.recoilFired = true;
        onPuppetReaction('Thinking', 'Shocked');
        onCameraAction('recoil_pull_reveal');
      }
      if (t >= 6.0) {
        fxState.actionSeqActive = false;
        onStatusChange('');
      }
    }

    // 2. Ambient Background Patrol Traffic (smooth European compact car cruising upper cobbles safely!)
    if (fxState.trafficEnabled && fxState.taxiState === 'idle' && !fxState.actionSeqActive) {
      ambientCar.root.visible = true;
      fxState.trafficPhase += dt * 0.55;
      // Smooth wide figure-oval loop across upper cobblestone square (z in [-9.0, -3.2], x in [-2.65, +2.65])
      // Clearly visible cruising past BOTH sides of the 2-tier crate barricade!
      const ph = fxState.trafficPhase;
      const prevX = ambientCar.root.position.x;
      const prevZ = ambientCar.root.position.z;
      const nx = Math.sin(ph) * 2.65;
      const nz = -6.1 + Math.cos(ph) * 2.85;
      const dx = nx - prevX;
      const dz = nz - prevZ;
      const stepDist = Math.hypot(dx, dz);
      ambientCar.root.position.set(nx, 0.0, nz);
      if (stepDist > 0.0005) {
        ambientCar.root.rotation.y = Math.atan2(dx, dz);
        ambientCar.spinWheels(stepDist);
      }
      // Subtle springy engine suspension bob
      ambientCar.chassis.position.y = Math.abs(Math.sin(elapsed * 14.0)) * 0.032;
    }

    // 3. Hero Runaway Taxi Physics & Collision Trigger
    if (fxState.taxiState === 'charging') {
      const dz = fxState.taxiSpeed * dt;
      fxState.taxiZ += dz;
      heroTaxi.root.position.set(Math.sin(elapsed * 26) * 0.05, 0.0, fxState.taxiZ);
      heroTaxi.spinWheels(dz);
      // Forward pitch dive while speeding + subtle tire-skid dust puffs near barricade!
      heroTaxi.chassis.rotation.x = 0.045;
      if (fxState.taxiZ > -4.0 && Math.random() < 0.65) {
        spawnSmoke(
          new THREE.Vector3((Math.random() - 0.5) * 1.4, 0.25, fxState.taxiZ - 1.5),
          new THREE.Vector3((Math.random() - 0.5) * 1.5, 1.1, -2.5),
          0xe2ded6, 0.26, 0.92, 0.55
        );
      }

      // IMPACT MOMENT! Taxi front hits Citrus Crate Barricade at z ≈ -1.2 (front bumper at +0.9!)
      if (fxState.taxiZ >= -1.2) {
        fxState.taxiZ = -1.2;
        fxState.taxiState = 'crashed';
        fxState.taxiRecoilTimer = 0.65;
        fxState.hoodAngle = 1.02;
        heroTaxi.frontBumper.visible = false;

        // Spawn popped chrome bumper bricks flying forward
        spawnBrickDebris(
          new THREE.Vector3(0.0, 0.6, 0.8),
          new THREE.Vector3(-2.4, 6.2, 7.6),
          BRICK_COLORS.paleStone, 1.5, 0.55, 0.45
        );
        shatterCrates(7.2);
        fxState.hitStopTimer = 0.048;
        onCameraShake(0.36, 0.44);
        onPuppetReaction('Shocked', 'Shocked');
      }
    } else if (fxState.taxiState === 'crashed') {
      // Comic 3/4 sideways skid-yaw (+0.34 rad) so yellow/black doors + popped smoking hood showcase cleanly in 9:16!
      heroTaxi.root.rotation.y += (0.34 - heroTaxi.root.rotation.y) * Math.min(1, dt * 9);
      if (fxState.taxiRecoilTimer > 0) {
        fxState.taxiRecoilTimer = Math.max(0, fxState.taxiRecoilTimer - dt);
        const k = fxState.taxiRecoilTimer / 0.65;
        heroTaxi.chassis.rotation.x = -Math.sin(k * Math.PI * 3.0) * 0.14 * k;
        heroTaxi.chassis.rotation.z = Math.cos(k * Math.PI * 2.5) * 0.10 * k;
        heroTaxi.root.position.z = -1.2 - Math.sin(k * Math.PI) * 0.38;
      } else {
        heroTaxi.chassis.rotation.set(0, 0, 0);
        heroTaxi.root.position.z = -1.2;
      }
      heroTaxi.hoodPivot.rotation.x += (-fxState.hoodAngle - heroTaxi.hoodPivot.rotation.x) * Math.min(1, dt * 12);

      // Continuous comic engine smoke wisps curling out of popped hood!
      fxState.engineSmokeTimer += dt;
      if (fxState.engineSmokeTimer >= 0.16) {
        fxState.engineSmokeTimer = 0;
        spawnSmoke(
          new THREE.Vector3(0.42 + (Math.random() - 0.5) * 0.4, 1.62, heroTaxi.root.position.z + 1.25),
          new THREE.Vector3((Math.random() - 0.5) * 0.8, 2.2 + Math.random() * 1.1, (Math.random() - 0.5) * 0.6),
          0xb4bac2, 0.28, 1.15, 1.5
        );
      }
    }

    // 4. Dynamic Explosion Flash Light & Cobblestone Shockwave Ring
    if (fxState.blastFlash > 0) {
      fxState.blastFlash = Math.max(0, fxState.blastFlash - dt * 2.3);
      const flicker = 0.85 + Math.sin(elapsed * 48) * 0.15;
      blastLight.intensity = fxState.blastFlash * fxState.blastFlash * 320.0 * flicker;
    } else {
      blastLight.intensity = 0;
    }

    if (fxState.shockwaveAge >= 0) {
      fxState.shockwaveAge += dt;
      const p = fxState.shockwaveAge / 0.52;
      if (p >= 1.0) {
        fxState.shockwaveAge = -1;
        shockwaveRing.visible = false;
      } else {
        const s = 0.8 + p * 11.5;
        shockwaveRing.scale.set(s, s, 1);
        shockwaveRing.material.opacity = (1 - p) * (1 - p) * 0.85;
      }
    }

    // 5. Step Rigid-Body Brick Debris Physics (Ground + Sidewalk + Facade Rebounds!)
    let bricksDirty = false;
    for (let i = 0; i < MAX_DEBRIS_BRICKS; i++) {
      const p = debrisBricks[i];
      if (!p.active || p.sleeping) continue;
      bricksDirty = true;

      p.vel.y += GRAVITY * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.rot.x += p.angVel.x * dt;
      p.rot.y += p.angVel.y * dt;
      p.rot.z += p.angVel.z * dt;

      // Exact floor height: sunken cobbles (y = 0) vs raised sidewalks (y = 0.4)
      const floorY = (Math.abs(p.pos.x) > ROAD_HALF_W ? SIDEWALK_Y : 0.0) + 0.22 * p.scale.y;
      if (p.pos.y < floorY) {
        p.pos.y = floorY;
        if (Math.abs(p.vel.y) > 1.2) {
          p.vel.y = -p.vel.y * 0.40;
          p.vel.x *= 0.76;
          p.vel.z *= 0.76;
          p.angVel.multiplyScalar(0.68);
        } else {
          p.vel.y = 0;
          p.vel.x *= 0.72;
          p.vel.z *= 0.72;
          p.angVel.multiplyScalar(0.55);
          // Flatten rotation gently onto cobblestone face when settling
          p.rot.x *= 0.80;
          p.rot.z *= 0.80;
          if (p.vel.lengthSq() < 0.04) {
            p.sleeping = true;
          }
        }
      }

      // Facade, Cafe Wall & Foreground Camera-Safe Elastic Rebounds (keeps settled cobble debris crisp!)
      if (p.pos.x < STREET_MIN_X) { p.pos.x = STREET_MIN_X; p.vel.x = Math.abs(p.vel.x) * 0.55; }
      if (p.pos.x > STREET_MAX_X) { p.pos.x = STREET_MAX_X; p.vel.x = -Math.abs(p.vel.x) * 0.55; }
      if (p.pos.z < CAFE_WALL_Z) { p.pos.z = CAFE_WALL_Z; p.vel.z = Math.abs(p.vel.z) * 0.55; }
      if (p.pos.z > 13.6) { p.pos.z = 13.6; p.vel.z = -Math.abs(p.vel.z) * 0.35; }

      dummy.position.copy(p.pos);
      dummy.rotation.copy(p.rot);
      dummy.scale.copy(p.scale);
      dummy.updateMatrix();
      debrisBricksMesh.setMatrixAt(i, dummy.matrix);
    }
    if (bricksDirty) debrisBricksMesh.instanceMatrix.needsUpdate = true;

    // Step Round Citrus/Ember Studs Physics
    let studsDirty = false;
    for (let i = 0; i < MAX_DEBRIS_STUDS; i++) {
      const p = debrisStuds[i];
      if (!p.active || p.sleeping) continue;
      studsDirty = true;

      p.vel.y += GRAVITY * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.rot.x += p.angVel.x * dt;
      p.rot.z += p.angVel.z * dt;

      const floorY = (Math.abs(p.pos.x) > ROAD_HALF_W ? SIDEWALK_Y : 0.0) + 0.14 * p.scale;
      if (p.pos.y < floorY) {
        p.pos.y = floorY;
        if (Math.abs(p.vel.y) > 1.1) {
          p.vel.y = -p.vel.y * 0.48;
          p.vel.x *= 0.82;
          p.vel.z *= 0.82;
          p.angVel.multiplyScalar(0.75);
        } else {
          p.vel.y = 0;
          p.vel.x *= 0.84;
          p.vel.z *= 0.84;
          if (p.vel.lengthSq() < 0.03) p.sleeping = true;
        }
      }
      if (p.pos.x < STREET_MIN_X) { p.pos.x = STREET_MIN_X; p.vel.x = Math.abs(p.vel.x) * 0.6; }
      if (p.pos.x > STREET_MAX_X) { p.pos.x = STREET_MAX_X; p.vel.x = -Math.abs(p.vel.x) * 0.6; }
      if (p.pos.z > 13.6) { p.pos.z = 13.6; p.vel.z = -Math.abs(p.vel.z) * 0.35; }

      dummy.position.copy(p.pos);
      dummy.rotation.copy(p.rot);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      debrisStudsMesh.setMatrixAt(i, dummy.matrix);
    }
    if (studsDirty) debrisStudsMesh.instanceMatrix.needsUpdate = true;

    // 6. Step Stylized Fireball & Smoke Particle Pools
    let fireDirty = false;
    for (let i = 0; i < MAX_FIRE; i++) {
      const p = fireParticles[i];
      if (!p.active) continue;
      fireDirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        fireMesh.setMatrixAt(i, zeroMat);
        continue;
      }
      const k = p.age / p.life;
      p.pos.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(Math.pow(0.18, dt)); // crisp explosive drag
      p.vel.y += 3.5 * dt;
      const env = Math.sin(k * Math.PI);
      const sc = (p.startScale + (p.endScale - p.startScale) * Math.sqrt(k)) * Math.max(0.01, env);
      dummy.position.copy(p.pos);
      dummy.rotation.set(p.age * 3, p.age * 2, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      fireMesh.setMatrixAt(i, dummy.matrix);
    }
    if (fireDirty) fireMesh.instanceMatrix.needsUpdate = true;

    let smokeDirty = false;
    for (let i = 0; i < MAX_SMOKE; i++) {
      const p = smokeParticles[i];
      if (!p.active) continue;
      smokeDirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        smokeMesh.setMatrixAt(i, zeroMat);
        continue;
      }
      const k = p.age / p.life;
      p.pos.addScaledVector(p.vel, dt);
      p.vel.x *= Math.pow(0.45, dt);
      p.vel.z *= Math.pow(0.45, dt);
      p.vel.y *= Math.pow(0.65, dt);
      const fade = k < 0.2 ? k / 0.2 : Math.max(0, 1 - (k - 0.2) / 0.8);
      const sc = (p.startScale + (p.endScale - p.startScale) * k) * Math.max(0.01, fade);
      dummy.position.copy(p.pos);
      dummy.rotation.set(p.age * 0.9, p.age * 1.2, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      smokeMesh.setMatrixAt(i, dummy.matrix);
    }
    if (smokeDirty) smokeMesh.instanceMatrix.needsUpdate = true;
  }

  return {
    root,
    triggerCrash,
    triggerExplosion,
    playActionSequence,
    setTraffic,
    resetFX,
    update,
    getFXState() {
      let activeBricks = 0;
      let activeStuds = 0;
      let activeFire = 0;
      let activeSmoke = 0;
      for (const b of debrisBricks) if (b.active) activeBricks++;
      for (const s of debrisStuds) if (s.active) activeStuds++;
      for (const f of fireParticles) if (f.active) activeFire++;
      for (const m of smokeParticles) if (m.active) activeSmoke++;
      return {
        trafficEnabled: fxState.trafficEnabled,
        taxiState: fxState.taxiState,
        cratesIntact: fxState.cratesIntact,
        actionSeqActive: fxState.actionSeqActive,
        activeBricks,
        activeStuds,
        activeFire,
        activeSmoke,
      };
    },
  };
}
