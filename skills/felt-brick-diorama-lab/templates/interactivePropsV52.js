/**
 * interactivePropsV52.js — Felt-on-Bricks Studio v5.2 Multi-Part Articulated & Destructible Prop Kit
 *
 * Replaces static monolithic `.glb` props with 6 modular, rigged, zero-clipping,
 * 60/40 Hybrid PBR animated object systems:
 *  1. createArticulatedBreakableCart      — 4 independent Zero-Treadmill wheels, real axle snap,
 *                                           chassis drop, gyroscopic wheel tumble, plank shatter
 *  2. createDestructibleCrateStack        — multi-plank slatted crates + coopered rolling barrels
 *                                           + spilling oranges, burlap sacks & glossy toy bricks
 *  3. createBoilingPotAndHearth           — brick hearth + 3D animated flames + embers + hammered
 *                                           copper pot + rattling lid + bubbling soup + swirling steam
 *  4. createHingedInteractiveDoor         — brick arch doorway + real hingePivot + rotating brass
 *                                           handle + knock spring/dust + golden light spill
 *  5. createAnimatedTownClock             — Roman-numeral turret clock + independent hands + pendulum
 *                                           + cinematic Time-Lapse Spin mode
 *  6. createShatteringCounterBadge        — live progressive cracks + 14 real 3D falling shards +
 *                                           smoke wisp + charred `0` -> golden reassembly `1000`
 *  7. createSmartRainAndRipplingPuddles   — camera near-exclusion rain (>1.85u safe!) + glossy
 *                                           rippling puddles + triggered 3D wheel splash crown
 *  8. createWindSwayShopSign              — wrought-iron bracket + storm-reactive hinged signboard
 */

import * as THREE from 'three';
import {
  seededRand,
  clamp01,
  lerp,
  smoothstep,
  applyHitStop,
  computeWheelAngle,
  evaluateBouncingBody,
  evaluateDetachedWheel,
  evaluateRollingBarrel,
  evaluateSpringImpulse,
  evaluateWindSway,
  evaluateTimeLapseClock,
} from './objectPhysics.js';

// =============================================================================
// SHARED MATERIAL HELPERS (MATCHING 60/40 HYBRID DIORAMA LOOK)
// =============================================================================
function makeWoodMat(textures, color = 0x8d5b34, roughness = 0.72) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.04,
    normalMap: textures?.woodNormal || null,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: textures?.woodRough || null,
  });
}

function makeIronMat(color = 0x2a2d34) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.42,
    metalness: 0.82,
  });
}

function makeBrassMat(color = 0xdba441) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.28,
    metalness: 0.86,
  });
}

function makeGlossyBrickMat(color) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.16,
    metalness: 0.02,
    clearcoat: 0.78,
    clearcoatRoughness: 0.14,
  });
}

function makeOrangeMat(textures) {
  return new THREE.MeshStandardMaterial({
    color: 0xf47b1c,
    roughness: 0.42,
    metalness: 0.0,
    normalMap: textures?.citrusNormal || null,
    normalScale: new THREE.Vector2(0.6, 0.6),
  });
}

function makeBurlapMat(textures, color = 0xc5a578) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.92,
    metalness: 0.0,
    normalMap: textures?.burlapNormal || null,
    normalScale: new THREE.Vector2(0.95, 0.95),
  });
}

function createToyBrickCube(color, size = 0.24) {
  const g = new THREE.Group();
  const mat = makeGlossyBrickMat(color);
  const body = new THREE.Mesh(new THREE.BoxGeometry(size, size * 0.85, size), mat);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  const stud = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.28, size * 0.28, size * 0.22, 14), mat);
  stud.position.y = size * 0.52;
  stud.castShadow = true;
  g.add(stud);
  return g;
}

function createCitrusMesh(orangeMat, leafMat, radius = 0.115) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(radius, 14, 12), orangeMat);
  body.scale.set(1.0, 0.94, 1.0);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  const stem = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.26, radius * 0.34, 6), leafMat);
  stem.position.y = radius * 0.92;
  g.add(stem);
  return g;
}

function createSpokedWheel(woodMat, ironMat, brassMat, radius = 0.44, thickness = 0.11) {
  const wheel = new THREE.Group();

  // Outer iron tire band
  const tire = new THREE.Mesh(
    new THREE.TorusGeometry(radius - thickness * 0.22, thickness * 0.28, 12, 28),
    ironMat
  );
  tire.rotation.y = Math.PI * 0.5;
  tire.castShadow = true;
  tire.receiveShadow = true;
  wheel.add(tire);

  // Wooden inner felloe rim
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(radius - thickness * 0.56, thickness * 0.34, 10, 24),
    woodMat
  );
  rim.rotation.y = Math.PI * 0.5;
  rim.castShadow = true;
  rim.receiveShadow = true;
  wheel.add(rim);

  // 8 crisp wooden spokes (makes rolling rotation immediately legible on camera!)
  const spokeGeo = new THREE.CylinderGeometry(0.024, 0.032, radius * 1.72, 8);
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(spokeGeo, woodMat);
    spoke.rotation.x = (i * Math.PI) / 4;
    spoke.castShadow = true;
    wheel.add(spoke);
  }

  // Painted contrasting white/cream radial stripe on ONE spoke pair so spin reads at 30fps!
  const markerMat = new THREE.MeshStandardMaterial({ color: 0xeadbc4, roughness: 0.65 });
  const markerSpoke = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, radius * 1.65, 8), markerMat);
  markerSpoke.rotation.x = 0.0;
  wheel.add(markerSpoke);

  // Central wooden hub + brass cap
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.095, thickness * 1.45, 14),
    woodMat
  );
  hub.rotation.z = Math.PI * 0.5;
  hub.castShadow = true;
  wheel.add(hub);

  const brassCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.058, thickness * 1.72, 12),
    brassMat
  );
  brassCap.rotation.z = Math.PI * 0.5;
  wheel.add(brassCap);

  return wheel;
}

// =============================================================================
// 1. ARTICULATED BREAKABLE CARGO CART (ZERO-TREADMILL WHEELS + AXLE SNAP + CRASH!)
// =============================================================================
export function createArticulatedBreakableCart(textures, { floorY = 2.8, seed = 42 } = {}) {
  const root = new THREE.Group();
  root.name = 'v52_articulated_cart';

  const rand = seededRand(seed);
  const woodDark = makeWoodMat(textures, 0x6f4324, 0.74);
  const woodMid = makeWoodMat(textures, 0x9b6438, 0.70);
  const woodLight = makeWoodMat(textures, 0xc38c58, 0.66);
  const ironMat = makeIronMat(0x282c33);
  const brassMat = makeBrassMat(0xdfaa45);
  const orangeMat = makeOrangeMat(textures);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b7a38, roughness: 0.55 });
  const burlapMat = makeBurlapMat(textures, 0xc9a87a);

  const WHEEL_R = 0.44;
  const WHEEL_T = 0.11;
  const HALF_W = 0.68;
  const FRONT_Z = 0.78;
  const REAR_Z = -0.74;

  // Main cart chassis container (tilts/drops on axle snap!)
  const chassisPivot = new THREE.Group();
  root.add(chassisPivot);

  const chassisBody = new THREE.Group();
  chassisPivot.add(chassisBody);

  // Undercarriage timber rails & axles
  const bedY = 0.14;
  const floorDeck = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.09, 1.98), woodDark);
  floorDeck.position.set(0, bedY, 0);
  floorDeck.castShadow = true;
  floorDeck.receiveShadow = true;
  chassisBody.add(floorDeck);

  // Rear axle (intact) & Front axle (left half intact + jagged broken right stub!)
  const rearAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, HALF_W * 2.15, 10), ironMat);
  rearAxle.rotation.z = Math.PI * 0.5;
  rearAxle.position.set(0, 0, REAR_Z);
  chassisBody.add(rearAxle);

  const frontAxleLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, HALF_W * 1.48, 10), ironMat);
  frontAxleLeft.rotation.z = Math.PI * 0.5;
  frontAxleLeft.position.set(-HALF_W * 0.34, 0, FRONT_Z);
  chassisBody.add(frontAxleLeft);

  // Broken wooden/iron stub revealed when FR wheel snaps off
  const brokenStub = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.052, 0.24, 7), woodLight);
  brokenStub.rotation.z = Math.PI * 0.5;
  brokenStub.position.set(HALF_W * 0.48, -0.02, FRONT_Z);
  chassisBody.add(brokenStub);

  // Front pulling shafts (wooden handles extending toward +Z)
  for (const sx of [-0.46, 0.46]) {
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.85), woodMid);
    shaft.position.set(sx, bedY + 0.08, 1.36);
    shaft.rotation.x = -0.10;
    shaft.castShadow = true;
    chassisBody.add(shaft);
  }
  const crossHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 1.06, 10), woodDark);
  crossHandle.rotation.z = Math.PI * 0.5;
  crossHandle.position.set(0, bedY + 0.12, 1.76);
  chassisBody.add(crossHandle);

  // Corner brass brackets on deck
  for (const sx of [-0.58, 0.58]) {
    for (const sz of [-0.94, 0.94]) {
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.13, 0.12), brassMat);
      br.position.set(sx, bedY + 0.02, sz);
      chassisBody.add(br);
    }
  }

  // 4 INDEPENDENT SPOKED WHEELS (NEVER FUSED!)
  const wheelDefs = {
    FL: { x: -HALF_W, z: FRONT_Z },
    FR: { x: +HALF_W, z: FRONT_Z },
    RL: { x: -HALF_W, z: REAR_Z },
    RR: { x: +HALF_W, z: REAR_Z },
  };
  const wheels = {};
  for (const [key, pos] of Object.entries(wheelDefs)) {
    const w = createSpokedWheel(woodMid, ironMat, brassMat, WHEEL_R, WHEEL_T);
    w.position.set(pos.x, 0, pos.z);
    if (key === 'FR') {
      // FR lives in its own detached world container when snapped, parented to root!
      // Before snap it tracks chassisBody's exact FR hub transform seamlessly.
      root.add(w);
    } else {
      chassisBody.add(w);
    }
    wheels[key] = w;
  }

  // DETACHABLE CART SIDEBOARDS & CARGO (parented to `root` so they fly freely on crash!)
  const breakableBoards = [];
  const boardConfigs = [
    // Left side wall (2 stacked planks + 2 posts)
    { size: [0.075, 0.24, 1.94], localPos: [-0.60, bedY + 0.22, 0], mat: woodMid, vel: [-2.8, 3.6, 2.2], ang: [4.2, 2.8, 5.5] },
    { size: [0.075, 0.22, 1.94], localPos: [-0.60, bedY + 0.49, 0], mat: woodLight, vel: [-3.6, 4.9, 2.8], ang: [-5.1, 3.2, 6.4] },
    // Right side wall (2 stacked planks)
    { size: [0.075, 0.24, 1.94], localPos: [0.60, bedY + 0.22, 0], mat: woodMid, vel: [2.9, 3.8, 1.9], ang: [3.8, -3.5, -5.2] },
    { size: [0.075, 0.22, 1.94], localPos: [0.60, bedY + 0.49, 0], mat: woodLight, vel: [3.8, 5.2, 2.5], ang: [-4.4, -2.9, -6.8] },
    // Front gate plank
    { size: [1.22, 0.36, 0.075], localPos: [0, bedY + 0.28, 0.96], mat: woodDark, vel: [0.6, 4.4, 5.2], ang: [7.2, 1.8, -2.1] },
    // Rear tailboard plank
    { size: [1.22, 0.38, 0.075], localPos: [0, bedY + 0.30, -0.96], mat: woodDark, vel: [-0.9, 3.8, -1.4], ang: [-5.5, 2.2, 1.8] },
  ];
  for (const cfg of boardConfigs) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...cfg.size), cfg.mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    breakableBoards.push({
      mesh,
      localPos: new THREE.Vector3(...cfg.localPos),
      halfH: Math.min(...cfg.size) * 0.52,
      vel: cfg.vel,
      ang: cfg.ang,
    });
  }

  // Pre-loaded Cargo riding inside the cart bed (spills dynamically on crash!)
  const cartCargo = [];
  const brickPalette = [0xd95b43, 0x3f7cac, 0xe8b84b, 0x3b8c75];
  for (let i = 0; i < 12; i++) {
    let mesh, halfH;
    if (i < 6) {
      mesh = createCitrusMesh(orangeMat, leafMat, 0.125);
      halfH = 0.12;
    } else if (i < 8) {
      mesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), burlapMat);
      mesh.scale.set(1.18, 0.72, 0.94);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      halfH = 0.17;
    } else {
      mesh = createToyBrickCube(brickPalette[i % brickPalette.length], 0.24);
      halfH = 0.11;
    }
    const lx = (rand() - 0.5) * 0.84;
    const lz = (rand() - 0.5) * 1.38;
    const ly = bedY + halfH + 0.05 + (i % 2) * 0.16;
    root.add(mesh);
    cartCargo.push({
      mesh,
      localPos: new THREE.Vector3(lx, ly, lz),
      halfH,
      vel: [(rand() - 0.5) * 4.8, 3.2 + rand() * 3.8, 2.6 + rand() * 4.4],
      ang: [(rand() - 0.5) * 12, (rand() - 0.5) * 10, (rand() - 0.5) * 12],
    });
  }

  // 10 WOOD SPLINTERS + BRASS BOLT bursting right out of FR axle hub at `tSnap`!
  const snapSplinters = [];
  for (let i = 0; i < 10; i++) {
    const isBolt = i === 0;
    const mesh = isBolt
      ? new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.10, 6), brassMat)
      : new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.036, 0.22 + rand() * 0.20), i % 2 === 0 ? woodLight : woodDark);
    mesh.castShadow = true;
    mesh.visible = false;
    root.add(mesh);
    snapSplinters.push({
      mesh,
      vel: [1.8 + rand() * 3.4, 3.0 + rand() * 3.6, (rand() - 0.25) * 3.8],
      ang: [(rand() - 0.5) * 18, (rand() - 0.5) * 18, (rand() - 0.5) * 18],
      halfH: 0.03,
    });
  }

  // 14 IMPACT DUST PUFFS bursting at `tCrash`
  const dustMat = new THREE.MeshStandardMaterial({
    color: 0xe6d3b5,
    roughness: 0.98,
    metalness: 0.0,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const dustPuffs = [];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 + rand() * 0.24, 1), dustMat.clone());
    m.visible = false;
    root.add(m);
    const angle = (i / 14) * Math.PI * 2 + rand() * 0.4;
    dustPuffs.push({
      mesh: m,
      dirX: Math.cos(angle) * (0.9 + rand() * 1.4),
      dirZ: Math.sin(angle) * (0.9 + rand() * 1.4),
      upSpeed: 0.65 + rand() * 0.95,
      baseScale: 0.7 + rand() * 0.8,
      delay: rand() * 0.08,
    });
  }

  // Reusable math scratch
  const _tmpV = new THREE.Vector3();
  const _tmpQ = new THREE.Quaternion();

  function update(t, {
    startPos = [-0.25, floorY, -4.4],
    crashPos = [-0.25, floorY, 0.75],
    tStart = 0.0,
    tSnap = 1.35,
    tCrash = 2.62,
    hitStopDur = 0.048,
  } = {}) {
    const tEff = applyHitStop(t, tCrash, hitStopDur);

    const dx = crashPos[0] - startPos[0];
    const dz = crashPos[2] - startPos[2];
    const totalDist = Math.hypot(dx, dz) || 1;
    const dirX = dx / totalDist;
    const dirZ = dz / totalDist;
    const headingYaw = Math.atan2(dirX, dirZ);

    // Non-linear accelerating downhill motion from tStart -> tCrash, then crisp crash rebound!
    let progress = 0;
    let rebound = 0;
    if (tEff <= tStart) {
      progress = 0;
    } else if (tEff < tCrash) {
      const u = clamp01((tEff - tStart) / Math.max(tCrash - tStart, 0.01));
      // Accelerating downhill cart (gravity pull increases speed!)
      progress = 0.26 * u + 0.74 * (u * u * 0.85 + u * u * u * 0.15);
    } else {
      progress = 1.0;
      const dtC = tEff - tCrash;
      // Snappy rebound backward 0.24u and settle
      rebound = -0.26 * smoothstep(0, 0.18, dtC) + 0.05 * Math.sin(dtC * 16) * Math.exp(-dtC * 8);
    }

    const travelDist = progress * totalDist + rebound;
    const curX = startPos[0] + dirX * travelDist;
    const curZ = startPos[2] + dirZ * travelDist;

    // Axle snap physics: FR corner drops onto broken stub & scrapes!
    const snapU = smoothstep(tSnap, tSnap + 0.19, tEff);
    const snapBounce = evaluateSpringImpulse(tEff, [tSnap + 0.16], { freq: 24, damping: 8, amp: 0.065 });
    const crashU = smoothstep(tCrash, tCrash + 0.24, tEff);
    const roadRattle = (tEff < tCrash)
      ? Math.sin(travelDist * 11.5) * 0.018 + Math.sin(travelDist * 23.0) * 0.008
      : 0;
    const scrapeJolt = (tEff >= tSnap && tEff < tCrash)
      ? Math.sin(tEff * 34.0) * 0.025 * snapU
      : 0;

    // Chassis world transform
    const dropY = -0.17 * snapU - 0.06 * crashU;
    chassisPivot.position.set(curX, floorY + WHEEL_R + dropY + roadRattle + snapBounce + scrapeJolt, curZ);
    chassisPivot.rotation.set(0, headingYaw, 0);

    // Pitch forward slightly onto broken FR corner + roll right!
    chassisBody.rotation.set(
      0.13 * snapU - 0.16 * crashU + Math.sin(tEff * 22) * 0.018 * snapU * (1 - crashU),
      0.06 * snapU - 0.18 * crashU,
      -0.24 * snapU - 0.14 * crashU + snapBounce * 0.9
    );
    chassisPivot.updateMatrixWorld(true);

    // ZERO-TREADMILL WHEEL ROTATION (deltaTheta = travelDist / WHEEL_R)
    const wheelSpin = computeWheelAngle(travelDist, WHEEL_R);
    wheels.FL.rotation.x = wheelSpin;
    wheels.RL.rotation.x = wheelSpin;
    wheels.RR.rotation.x = wheelSpin;

    // Snap world position of FR wheel at exact tSnap (computed deterministically!)
    const uSnap = clamp01((tSnap - tStart) / Math.max(tCrash - tStart, 0.01));
    const distAtSnap = (0.26 * uSnap + 0.74 * (uSnap * uSnap * 0.85 + uSnap * uSnap * uSnap * 0.15)) * totalDist;
    const snapCartX = startPos[0] + dirX * distAtSnap;
    const snapCartZ = startPos[2] + dirZ * distAtSnap;
    const rightX = Math.cos(headingYaw);
    const rightZ = -Math.sin(headingYaw);
    const frSnapWorld = [
      snapCartX + rightX * HALF_W + dirX * FRONT_Z,
      floorY + WHEEL_R,
      snapCartZ + rightZ * HALF_W + dirZ * FRONT_Z,
    ];
    const spinAtSnap = computeWheelAngle(distAtSnap, WHEEL_R);

    // 1. Detached FR Wheel pops clearly outward so camera immediately sees the broken axle stub!
    if (tEff < tSnap) {
      _tmpV.set(HALF_W, 0, FRONT_Z);
      chassisBody.localToWorld(_tmpV);
      wheels.FR.position.copy(_tmpV);
      chassisBody.getWorldQuaternion(_tmpQ);
      wheels.FR.quaternion.copy(_tmpQ);
      wheels.FR.rotateX(wheelSpin);
    } else {
      const dw = evaluateDetachedWheel(tEff, tSnap, {
        startPos: [frSnapWorld[0] + rightX * 0.24, frSnapWorld[1], frSnapWorld[2] + rightZ * 0.24],
        dir: [dirX, 0, dirZ],
        outward: [rightX, 0, rightZ],
        initialSpeed: 3.45,
        wheelRadius: WHEEL_R,
        wheelThickness: WHEEL_T,
        floorY,
        spinAngleAtSnap: spinAtSnap,
        toppleStart: 0.76,
        toppleDur: 0.54,
      });
      wheels.FR.position.copy(dw.pos);
      wheels.FR.rotation.order = 'YZX';
      wheels.FR.rotation.set(dw.spinAngle, dw.headingYaw, -dw.tiltAngle);
    }

    // Snap Splinters flying from FR hub on axle break!
    for (const sp of snapSplinters) {
      if (tEff < tSnap) {
        sp.mesh.visible = false;
      } else {
        sp.mesh.visible = true;
        const body = evaluateBouncingBody(tEff, tSnap, {
          startPos: frSnapWorld,
          vel: sp.vel,
          angVel: sp.ang,
          floorY,
          halfHeight: sp.halfH,
          restitution: 0.36,
          restRotX: 0,
          restRotZ: 0,
        });
        sp.mesh.position.copy(body.pos);
        sp.mesh.rotation.copy(body.rot);
      }
    }

    // Breakable Cart Sideboards: bolted onto chassis before tCrash -> SHATTER & BOUNCE after tCrash!
    for (const b of breakableBoards) {
      if (tEff < tCrash) {
        _tmpV.copy(b.localPos);
        chassisBody.localToWorld(_tmpV);
        b.mesh.position.copy(_tmpV);
        chassisBody.getWorldQuaternion(_tmpQ);
        b.mesh.quaternion.copy(_tmpQ);
      } else {
        // Compute exact world position at impact instant
        const startW = [
          crashPos[0] + rightX * b.localPos.x + dirX * b.localPos.z,
          floorY + WHEEL_R - 0.17 + b.localPos.y,
          crashPos[2] + rightZ * b.localPos.x + dirZ * b.localPos.z,
        ];
        const body = evaluateBouncingBody(tEff, tCrash, {
          startPos: startW,
          vel: b.vel,
          rot0: [0, headingYaw, 0],
          angVel: b.ang,
          floorY,
          halfHeight: b.halfH,
          restitution: 0.38,
          restRotX: Math.PI * 0.5,
          restRotZ: 0,
        });
        b.mesh.position.copy(body.pos);
        b.mesh.rotation.copy(body.rot);
      }
    }

    // Pre-loaded Cargo inside cart -> spills & bounces outward on tCrash!
    for (const c of cartCargo) {
      if (tEff < tCrash) {
        _tmpV.copy(c.localPos);
        _tmpV.y += Math.abs(roadRattle) * 1.8;
        chassisBody.localToWorld(_tmpV);
        c.mesh.position.copy(_tmpV);
        chassisBody.getWorldQuaternion(_tmpQ);
        c.mesh.quaternion.copy(_tmpQ);
      } else {
        const startW = [
          crashPos[0] + rightX * c.localPos.x + dirX * c.localPos.z,
          floorY + WHEEL_R - 0.17 + c.localPos.y,
          crashPos[2] + rightZ * c.localPos.x + dirZ * c.localPos.z,
        ];
        const body = evaluateBouncingBody(tEff, tCrash, {
          startPos: startW,
          vel: c.vel,
          angVel: c.ang,
          floorY,
          halfHeight: c.halfH,
          restitution: 0.52,
        });
        c.mesh.position.copy(body.pos);
        c.mesh.rotation.copy(body.rot);
      }
    }

    // Volumetric Impact Dust Cloud at crash point
    const dustOriginX = crashPos[0] + dirX * 1.15;
    const dustOriginZ = crashPos[2] + dirZ * 1.15;
    for (const dp of dustPuffs) {
      const dtD = tEff - (tCrash + dp.delay);
      if (dtD <= 0 || dtD > 1.35) {
        dp.mesh.visible = false;
      } else {
        dp.mesh.visible = true;
        const u = clamp01(dtD / 1.35);
        const expand = 1 - Math.exp(-3.8 * dtD);
        dp.mesh.position.set(
          dustOriginX + dp.dirX * expand * 1.35,
          floorY + 0.25 + dp.upSpeed * dtD * (1 - 0.35 * u),
          dustOriginZ + dp.dirZ * expand * 1.35
        );
        const s = dp.baseScale * (0.45 + expand * 1.55);
        dp.mesh.scale.setScalar(s);
        dp.mesh.material.opacity = Math.sin(clamp01(dtD / 0.14) * Math.PI * 0.5) * (1 - u) * (1 - u) * 0.58;
      }
    }

    return {
      cartPos: new THREE.Vector3(curX, floorY, curZ),
      travelDist,
      snapped: tEff >= tSnap,
      crashed: tEff >= tCrash,
    };
  }

  return { root, wheels, chassisPivot, update };
}

// =============================================================================
// 2. DESTRUCTIBLE MARKET CRATE & ROLLING BARREL STACK
// =============================================================================
export function createDestructibleCrateStack(textures, {
  origin = [-0.25, 2.8, 2.25],
  floorY = 2.8,
  seed = 108,
} = {}) {
  const root = new THREE.Group();
  root.name = 'v52_destructible_crates';

  const rand = seededRand(seed);
  const crateWood = makeWoodMat(textures, 0xb88148, 0.72);
  const crateDark = makeWoodMat(textures, 0x84542c, 0.76);
  const barrelWood = makeWoodMat(textures, 0x764526, 0.68);
  const ironMat = makeIronMat(0x2c3037);
  const orangeMat = makeOrangeMat(textures);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b7a38, roughness: 0.55 });
  const burlapMat = makeBurlapMat(textures, 0xcab086);

  const pieces = [];

  // Helper: build a REAL multi-plank slatted wooden crate (10 separate shatterable planks!)
  function addSlattedCrate(cx, cy, cz, size = 0.78, yaw = 0) {
    const half = size * 0.5;
    const plankT = 0.055;
    const plankH = size * 0.27;

    // 4 corner posts
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.085, size, 0.085), crateDark);
        post.castShadow = true;
        post.receiveShadow = true;
        root.add(post);
        const px = cx + sx * (half - 0.045);
        const pz = cz + sz * (half - 0.045);
        pieces.push({
          mesh: post,
          restPos: [px, cy + half, pz],
          restRot: [0, yaw, 0],
          halfH: 0.045,
          vel: [sx * (1.8 + rand() * 2.8) + (rand() - 0.5) * 1.4, 2.8 + rand() * 3.6, 2.6 + rand() * 3.8],
          ang: [(rand() - 0.5) * 12, (rand() - 0.5) * 10, (rand() - 0.5) * 12],
          restRotX: Math.PI * 0.5,
          restRotZ: 0,
        });
      }
    }

    // 8 horizontal side slats (front, back, left, right — 2 tiers each)
    const tiers = [0.22, 0.68];
    for (const ty of tiers) {
      // Front & Back slats
      for (const sz of [-1, 1]) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(size, plankH, plankT), crateWood);
        slat.castShadow = true;
        slat.receiveShadow = true;
        root.add(slat);
        pieces.push({
          mesh: slat,
          restPos: [cx, cy + ty * size, cz + sz * (half - plankT * 0.5)],
          restRot: [0, yaw, 0],
          halfH: plankT * 0.52,
          vel: [(rand() - 0.5) * 5.2, 2.6 + rand() * 4.4, 2.4 + sz * 1.4 + rand() * 3.6],
          ang: [(rand() - 0.5) * 14, (rand() - 0.5) * 12, (rand() - 0.5) * 14],
          restRotX: Math.PI * 0.5,
          restRotZ: 0,
        });
      }
      // Left & Right slats
      for (const sx of [-1, 1]) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(plankT, plankH, size - 0.08), crateWood);
        slat.castShadow = true;
        slat.receiveShadow = true;
        root.add(slat);
        pieces.push({
          mesh: slat,
          restPos: [cx + sx * (half - plankT * 0.5), cy + ty * size, cz],
          restRot: [0, yaw, 0],
          halfH: plankT * 0.52,
          vel: [sx * (2.6 + rand() * 3.2), 2.8 + rand() * 4.0, 2.2 + rand() * 3.8],
          ang: [(rand() - 0.5) * 14, (rand() - 0.5) * 12, (rand() - 0.5) * 14],
          restRotX: 0,
          restRotZ: Math.PI * 0.5,
        });
      }
    }
  }

  // Build pyramid of 3 slatted market crates cleanly seated on floorY!
  addSlattedCrate(origin[0] - 0.44, floorY, origin[2], 0.78, 0.04);
  addSlattedCrate(origin[0] + 0.44, floorY, origin[2] + 0.04, 0.78, -0.05);
  addSlattedCrate(origin[0] + 0.02, floorY + 0.78, origin[2] + 0.02, 0.72, 0.08);

  // Fill crates with 12 vibrant oranges + 10 colorful glossy toy bricks + 2 burlap sacks!
  const brickCols = [0xd95b43, 0x3b7fb6, 0xebc046, 0x3a9478, 0xd86b90];
  for (let i = 0; i < 24; i++) {
    let mesh, halfH;
    if (i < 12) {
      mesh = createCitrusMesh(orangeMat, leafMat, 0.12);
      halfH = 0.118;
    } else if (i < 22) {
      mesh = createToyBrickCube(brickCols[i % brickCols.length], 0.22);
      halfH = 0.105;
    } else {
      mesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), burlapMat);
      mesh.scale.set(1.12, 0.76, 0.92);
      mesh.castShadow = true;
      halfH = 0.18;
    }
    const tier = i < 10 ? 0 : 1;
    const rx = origin[0] + (rand() - 0.5) * (tier === 0 ? 1.15 : 0.45);
    const ry = floorY + (tier === 0 ? 0.55 + rand() * 0.22 : 1.38 + rand() * 0.18);
    const rz = origin[2] + (rand() - 0.5) * 0.45;
    root.add(mesh);
    pieces.push({
      mesh,
      restPos: [rx, ry, rz],
      restRot: [rand() * 0.4, rand() * 3.1, rand() * 0.4],
      halfH,
      vel: [(rand() - 0.5) * 6.2, 3.0 + rand() * 4.8, 2.2 + rand() * 4.6],
      ang: [(rand() - 0.5) * 16, (rand() - 0.5) * 14, (rand() - 0.5) * 16],
      restRotX: null,
      restRotZ: null,
    });
  }

  // 2 COOPERED OAK BARRELS flanking the crates (tip over & roll away realistically!)
  function createCooperedBarrel(r = 0.34, h = 0.88) {
    const g = new THREE.Group();
    const pts = [
      new THREE.Vector2(r * 0.80, -h * 0.5),
      new THREE.Vector2(r * 0.96, -h * 0.24),
      new THREE.Vector2(r, 0),
      new THREE.Vector2(r * 0.96, h * 0.24),
      new THREE.Vector2(r * 0.80, h * 0.5),
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), barrelWood);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    // Caps
    const capGeo = new THREE.CircleGeometry(r * 0.80, 18);
    const topCap = new THREE.Mesh(capGeo, crateDark);
    topCap.rotation.x = -Math.PI * 0.5;
    topCap.position.y = h * 0.495;
    g.add(topCap);
    const botCap = new THREE.Mesh(capGeo, crateDark);
    botCap.rotation.x = Math.PI * 0.5;
    botCap.position.y = -h * 0.495;
    g.add(botCap);
    // 3 dark iron hoops
    for (const [hy, hr] of [[-h * 0.34, r * 0.90], [0, r * 1.015], [h * 0.34, r * 0.90]]) {
      const hoop = new THREE.Mesh(new THREE.CylinderGeometry(hr, hr, 0.055, 18, 1, true), ironMat);
      hoop.position.y = hy;
      g.add(hoop);
    }
    return g;
  }

  const barrels = [
    {
      mesh: createCooperedBarrel(0.34, 0.86),
      startPos: [origin[0] - 1.16, floorY, origin[2] - 0.10],
      rollDir: [-0.72, 0, 0.70],
      speed: 3.1,
      r: 0.34,
      h: 0.86,
    },
    {
      mesh: createCooperedBarrel(0.32, 0.82),
      startPos: [origin[0] + 1.12, floorY, origin[2] + 0.08],
      rollDir: [0.68, 0, 0.74],
      speed: 3.4,
      r: 0.32,
      h: 0.82,
    },
  ];
  for (const b of barrels) root.add(b.mesh);

  function update(t, { tCrash = 2.62, hitStopDur = 0.048 } = {}) {
    const tEff = applyHitStop(t, tCrash, hitStopDur);

    for (const p of pieces) {
      if (tEff < tCrash) {
        p.mesh.position.set(...p.restPos);
        p.mesh.rotation.set(...p.restRot);
      } else {
        const b = evaluateBouncingBody(tEff, tCrash, {
          startPos: p.restPos,
          vel: p.vel,
          rot0: p.restRot,
          angVel: p.ang,
          floorY,
          halfHeight: p.halfH,
          restitution: p.restRotX === null ? 0.56 : 0.34,
          restRotX: p.restRotX,
          restRotZ: p.restRotZ,
        });
        p.mesh.position.copy(b.pos);
        p.mesh.rotation.copy(b.rot);
      }
    }

    for (const br of barrels) {
      const state = evaluateRollingBarrel(tEff, tCrash, {
        startPos: br.startPos,
        rollDir: br.rollDir,
        initialSpeed: br.speed,
        barrelRadius: br.r,
        barrelHeight: br.h,
        floorY,
      });
      br.mesh.position.copy(state.pos);
      br.mesh.rotation.order = 'YXZ';
      br.mesh.rotation.set(state.tipAngle, state.yaw, state.rollAngle);
    }
  }

  return { root, update };
}

// =============================================================================
// 3. BOILING COPPER SOUP POT + RATTLING LID + 3D ANIMATED HEARTH FLAMES + SWIRLING STEAM
// =============================================================================
export function createBoilingPotAndHearth(textures, { seed = 21 } = {}) {
  const root = new THREE.Group();
  root.name = 'v52_boiling_pot_hearth';
  const rand = seededRand(seed);

  const stoneMat = makeGlossyBrickMat(0xd4c2a3);
  const brickRedMat = makeGlossyBrickMat(0xb65239);
  const sootMat = new THREE.MeshStandardMaterial({ color: 0x1a1514, roughness: 0.95 });
  const ironMat = makeIronMat(0x25272d);
  const copperMat = new THREE.MeshPhysicalMaterial({
    color: 0xc96b38,
    roughness: 0.24,
    metalness: 0.88,
    clearcoat: 0.45,
    clearcoatRoughness: 0.22,
  });
  const brassMat = makeBrassMat(0xe5b24c);
  const woodMat = makeWoodMat(textures, 0x8a5832, 0.72);

  // Cozy Brick-and-Stone Stove / Hearth Pedestal (seated flush at y = 0!)
  const baseBlock = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.72, 1.18), stoneMat);
  baseBlock.position.y = 0.36;
  baseBlock.castShadow = true;
  baseBlock.receiveShadow = true;
  root.add(baseBlock);

  // Decorative top brick rim with glossy studs
  const rimBlock = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.14, 1.26), brickRedMat);
  rimBlock.position.y = 0.79;
  rimBlock.castShadow = true;
  rimBlock.receiveShadow = true;
  root.add(rimBlock);
  for (const sx of [-0.56, -0.28, 0.28, 0.56]) {
    for (const sz of [-0.46, 0.46]) {
      const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.045, 14), brickRedMat);
      stud.position.set(sx, 0.88, sz);
      root.add(stud);
    }
  }

  // Open arched firebox recess facing +Z (recessed soot backplate + flanking cheeks so 3D flames are 100% visible!)
  const fireboxBack = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.52), sootMat);
  fireboxBack.position.set(0, 0.32, 0.595);
  root.add(fireboxBack);
  for (const sx of [-0.41, 0.41]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.54, 0.16), stoneMat);
    cheek.position.set(sx, 0.32, 0.64);
    cheek.castShadow = true;
    root.add(cheek);
  }
  const hearthLip = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.22), brickRedMat);
  hearthLip.position.set(0, 0.04, 0.66);
  root.add(hearthLip);

  // Charred firewood logs sitting visibly inside the open firebox opening!
  for (const [lx, ly, lz, rz] of [[-0.14, 0.14, 0.65, 0.22], [0.12, 0.15, 0.64, -0.28]]) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.068, 0.44, 10), woodMat);
    log.rotation.z = Math.PI * 0.5 + rz;
    log.position.set(lx, ly, lz);
    root.add(log);
  }

  // 9 SCULPTED 3D ANIMATED FLAME TONGUES blazing visibly in front of the soot backplate!
  const flames = [];
  const flameCols = [0xff4b12, 0xff8a18, 0xffe44d];
  for (let i = 0; i < 9; i++) {
    const tier = i % 3;
    const mat = new THREE.MeshBasicMaterial({
      color: flameCols[tier],
      transparent: true,
      opacity: tier === 2 ? 0.98 : 0.88,
    });
    const r = tier === 0 ? 0.115 : tier === 1 ? 0.088 : 0.058;
    const h = tier === 0 ? 0.40 : tier === 1 ? 0.32 : 0.24;
    const geo = new THREE.ConeGeometry(r, h, 8);
    geo.translate(0, h * 0.5, 0);
    const f = new THREE.Mesh(geo, mat);
    const bx = (rand() - 0.5) * 0.44;
    const bz = 0.64 + tier * 0.025 + (rand() - 0.5) * 0.03;
    f.position.set(bx, 0.14, bz);
    root.add(f);
    flames.push({ mesh: f, bx, bz, phase: rand() * 6.28, speed: 9.5 + rand() * 7.0, tier });
  }

  // 10 RISING GLOWING EMBERS
  const embers = [];
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xffd24c });
  for (let i = 0; i < 10; i++) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), emberMat);
    root.add(e);
    embers.push({ mesh: e, phase: rand(), sx: (rand() - 0.5) * 0.44, sz: 0.67 + (rand() - 0.5) * 0.06 });
  }

  // Dynamic flickering hearth PointLight!
  const hearthLight = new THREE.PointLight(0xff7b28, 3.8, 5.5, 2);
  hearthLight.position.set(0, 0.45, 0.85);
  root.add(hearthLight);

  // Iron pot trivet grate on top of stove (y = 0.88)
  const grate = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.032, 8, 22), ironMat);
  grate.rotation.x = Math.PI * 0.5;
  grate.position.y = 0.90;
  root.add(grate);

  // HAMMERED COPPER SOUP POT (y = 0.91..1.55)
  const potPts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.34, 0.0),
    new THREE.Vector2(0.46, 0.18),
    new THREE.Vector2(0.47, 0.40),
    new THREE.Vector2(0.41, 0.56),
    new THREE.Vector2(0.45, 0.62),
    new THREE.Vector2(0.39, 0.62),
    new THREE.Vector2(0.39, 0.48),
  ];
  const potBody = new THREE.Mesh(new THREE.LatheGeometry(potPts, 28), copperMat);
  potBody.position.y = 0.91;
  potBody.castShadow = true;
  potBody.receiveShadow = true;
  root.add(potBody);

  // Brass side handles
  for (const sx of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.10, 0.022, 8, 16, Math.PI), brassMat);
    handle.position.set(sx * 0.46, 1.32, 0);
    handle.rotation.z = sx * -Math.PI * 0.5;
    root.add(handle);
  }

  // RICH GOLDEN-AMBER SOUP SURFACE + 8 ANIMATED 3D BOILING BUBBLES!
  const soupMat = new THREE.MeshPhysicalMaterial({
    color: 0xe89b2d,
    emissive: 0x4a2406,
    emissiveIntensity: 0.35,
    roughness: 0.18,
    clearcoat: 0.85,
  });
  const soupSurface = new THREE.Mesh(new THREE.CircleGeometry(0.385, 24), soupMat);
  soupSurface.rotation.x = -Math.PI * 0.5;
  soupSurface.position.y = 1.45;
  root.add(soupSurface);

  const bubbles = [];
  for (let i = 0; i < 8; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), soupMat);
    const ang = (i / 8) * Math.PI * 2 + rand() * 0.5;
    const rad = 0.06 + rand() * 0.24;
    b.position.set(Math.cos(ang) * rad, 1.45, Math.sin(ang) * rad);
    root.add(b);
    bubbles.push({ mesh: b, phase: rand(), speed: 1.5 + rand() * 1.1 });
  }

  // SEPARATE WOODEN LADLE (cleanly tucked into the open right rim gap — ZERO lid clipping!)
  const ladlePivot = new THREE.Group();
  ladlePivot.position.set(0.28, 1.46, 0.14);
  root.add(ladlePivot);
  const ladleStem = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.026, 0.60, 8), woodMat);
  ladleStem.position.set(0.08, 0.24, 0.04);
  ladleStem.rotation.z = -0.52;
  ladlePivot.add(ladleStem);

  // SEPARATE ARTICULATED COPPER LID (hinged on left rim so right side stays cleanly open for ladle + steam!)
  const lidGroup = new THREE.Group();
  lidGroup.position.set(-0.36, 1.53, 0);
  root.add(lidGroup);
  const lidInner = new THREE.Group();
  lidInner.position.set(0.34, 0, 0);
  lidGroup.add(lidInner);
  const lidDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.415, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.36),
    copperMat
  );
  lidDome.position.y = -0.14;
  lidDome.scale.set(1, 0.62, 1);
  lidDome.castShadow = true;
  lidInner.add(lidDome);
  const lidRim = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.024, 8, 24), brassMat);
  lidRim.rotation.x = Math.PI * 0.5;
  lidRim.position.y = 0.01;
  lidInner.add(lidRim);
  const lidArch = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.020, 8, 16, Math.PI), brassMat);
  lidArch.position.y = 0.11;
  lidInner.add(lidArch);

  // 18 SWIRLING ORGANIC STEAM PLUMES escaping around the tilted lid gap!
  const steamPuffs = [];
  for (let i = 0; i < 18; i++) {
    const sMat = new THREE.MeshStandardMaterial({
      color: 0xfff8ee,
      roughness: 1.0,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13 + rand() * 0.07, 1), sMat);
    root.add(puff);
    steamPuffs.push({
      mesh: puff,
      phase: i / 18,
      swirlDir: i % 2 === 0 ? 1 : -1,
      baseAngle: (i / 18) * Math.PI * 2,
      driftX: (rand() - 0.5) * 0.25,
    });
  }

  function update(t, { boilIntensity = 1.0 } = {}) {
    // 1. Hearth flames + embers + flickering light
    for (const fl of flames) {
      const fWave = Math.sin(t * fl.speed + fl.phase);
      const fWave2 = Math.cos(t * fl.speed * 1.63 + fl.phase);
      fl.mesh.scale.set(
        0.85 + 0.22 * fWave2,
        (0.75 + 0.42 * (fWave * 0.5 + 0.5)) * (0.6 + 0.4 * boilIntensity),
        0.85 + 0.22 * fWave
      );
      fl.mesh.rotation.z = fWave * 0.22;
      fl.mesh.rotation.x = fWave2 * 0.15;
    }
    for (const em of embers) {
      const u = (t * 0.72 + em.phase) % 1.0;
      em.mesh.position.set(
        em.sx + Math.sin(u * 9.0 + em.phase * 6) * 0.08,
        0.22 + u * 0.55,
        em.sz + u * 0.14
      );
      em.mesh.scale.setScalar(Math.sin(u * Math.PI) * 1.1);
    }
    hearthLight.intensity = (3.4 + Math.sin(t * 17.0) * 0.55 + Math.cos(t * 29.0) * 0.35) * (0.5 + 0.5 * boilIntensity);

    // 2. Rhythmic boiling lid rattle + big steam-pressure hops (hinged cleanly at left rim -> ZERO ladle clip!)
    const popTimes = [0.45, 1.15, 1.85, 2.55, 3.25, 3.95];
    const popBounce = Math.abs(evaluateSpringImpulse(t, popTimes, { freq: 22.0, damping: 7.5, amp: 0.12 }));
    const microJitter = Math.sin(t * 36.0) * 0.012 * boilIntensity;
    lidGroup.position.set(-0.36, 1.53 + popBounce * 0.55 + Math.abs(microJitter) * 0.6, 0);
    lidGroup.rotation.set(
      Math.sin(t * 14.0) * 0.035,
      Math.sin(t * 6.5) * 0.04,
      0.34 + popBounce * 1.45 + microJitter * 2.2
    );

    // 3. Boiling soup bubbles swelling & popping
    for (const b of bubbles) {
      const u = (t * b.speed + b.phase) % 1.0;
      const s = u < 0.78 ? Math.sin((u / 0.78) * Math.PI * 0.5) * 1.15 : (1 - (u - 0.78) / 0.22) * 1.4;
      b.mesh.scale.set(s, s * 0.72, s);
      b.mesh.position.y = 1.44 + u * 0.03;
    }

    // 4. Gentle simmering wooden ladle stir
    ladlePivot.rotation.set(Math.sin(t * 2.6) * 0.08, t * 0.45, Math.cos(t * 2.6) * 0.06);

    // 5. Organic helical swirling steam venting from lid rim
    for (const sp of steamPuffs) {
      const u = (t * 0.55 + sp.phase) % 1.0;
      const angle = sp.baseAngle + u * 3.8 * sp.swirlDir;
      const spreadR = 0.26 * (1 - u * 0.35) + u * 0.28;
      sp.mesh.position.set(
        Math.cos(angle) * spreadR + sp.driftX * u,
        1.56 + u * 1.48,
        Math.sin(angle) * spreadR * 0.65
      );
      const scale = 0.42 + u * 1.65;
      sp.mesh.scale.set(scale, scale * 0.88, scale);
      sp.mesh.rotation.set(u * 2.1, u * 3.2 * sp.swirlDir, 0);
      sp.mesh.material.opacity = Math.sin(clamp01(u / 0.22) * Math.PI * 0.5) * Math.pow(1 - u, 1.55) * 0.46 * boilIntensity;
    }
  }

  return { root, lidGroup, hearthLight, update };
}

// =============================================================================
// 4. HINGED INTERACTIVE DOOR (KNOCK VIBRATION + DUST + HANDLE TURN + LIGHT SPILL)
// =============================================================================
export function createHingedInteractiveDoor(textures, { doorWidth = 1.18, doorHeight = 2.05 } = {}) {
  const root = new THREE.Group();
  root.name = 'v52_hinged_door';

  const wallMat = makeGlossyBrickMat(0xdfcfb4);
  const stoneTrim = makeGlossyBrickMat(0xc3ac8b);
  const woodOak = makeWoodMat(textures, 0x764726, 0.68);
  const woodTrim = makeWoodMat(textures, 0x543119, 0.74);
  const ironMat = makeIronMat(0x282c32);
  const brassMat = makeBrassMat(0xe7b64a);

  // Brick facade wall around doorway (left pillar, right pillar, header lintel, threshold)
  const jambW = 0.46;
  const wallDepth = 0.44;
  for (const sx of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(jambW, doorHeight + 0.65, wallDepth), wallMat);
    pillar.position.set(sx * (doorWidth * 0.5 + jambW * 0.5), (doorHeight + 0.65) * 0.5, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    root.add(pillar);

    // Decorative stone quoins / trim
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.11, doorHeight + 0.08, wallDepth + 0.06), stoneTrim);
    trim.position.set(sx * (doorWidth * 0.5 + 0.055), doorHeight * 0.5 + 0.04, 0);
    root.add(trim);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorWidth + jambW * 2 + 0.14, 0.58, wallDepth + 0.08), stoneTrim);
  lintel.position.set(0, doorHeight + 0.36, 0);
  lintel.castShadow = true;
  lintel.receiveShadow = true;
  root.add(lintel);

  const threshold = new THREE.Mesh(new THREE.BoxGeometry(doorWidth + 0.36, 0.08, wallDepth + 0.22), stoneTrim);
  threshold.position.set(0, 0.04, 0.05);
  threshold.receiveShadow = true;
  root.add(threshold);

  // Warm glowing painted cottage interior backdrop behind door (revealed dramatically when door swings open!)
  const intCanvas = document.createElement('canvas');
  intCanvas.width = 256;
  intCanvas.height = 512;
  const iCtx = intCanvas.getContext('2d');
  const ig = iCtx.createRadialGradient(128, 300, 18, 128, 280, 260);
  ig.addColorStop(0, '#fff4cc');
  ig.addColorStop(0.45, '#ffbe64');
  ig.addColorStop(1, '#8c421e');
  iCtx.fillStyle = ig;
  iCtx.fillRect(0, 0, 256, 512);
  // Warm silhouetted kitchen shelf & hanging lantern inside room
  iCtx.fillStyle = 'rgba(72,32,14,0.45)';
  iCtx.fillRect(16, 165, 224, 16);
  iCtx.fillRect(16, 360, 224, 22);
  iCtx.beginPath();
  iCtx.arc(128, 108, 26, 0, Math.PI * 2);
  iCtx.fillStyle = '#fff9df';
  iCtx.fill();
  const intTex = new THREE.CanvasTexture(intCanvas);
  intTex.colorSpace = THREE.SRGBColorSpace;
  const interiorGlowMat = new THREE.MeshBasicMaterial({ map: intTex });
  const interiorBackdrop = new THREE.Mesh(new THREE.PlaneGeometry(doorWidth + 0.04, doorHeight + 0.02), interiorGlowMat);
  interiorBackdrop.position.set(0, doorHeight * 0.5 + 0.06, -wallDepth * 0.46);
  root.add(interiorBackdrop);

  // Volumetric golden light spill wedge pouring onto floor when door opens!
  const spillMat = new THREE.MeshBasicMaterial({
    color: 0xffd578,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const spillGeo = new THREE.PlaneGeometry(doorWidth * 1.15, 2.25);
  spillGeo.rotateX(-Math.PI * 0.5);
  spillGeo.translate(0, 0.025, 1.18);
  const floorSpill = new THREE.Mesh(spillGeo, spillMat);
  root.add(floorSpill);

  const doorLight = new THREE.PointLight(0xffbe5c, 0.0, 6.5, 2);
  doorLight.position.set(0, 1.35, -0.15);
  root.add(doorLight);

  // REAL HINGE PIVOT AT EXACT LEFT JAMB EDGE (`x = -doorWidth * 0.5`)!
  const hingePivot = new THREE.Group();
  hingePivot.position.set(-doorWidth * 0.5, 0.08, 0.06);
  root.add(hingePivot);

  const doorLeaf = new THREE.Group();
  hingePivot.add(doorLeaf);

  // Solid planked wooden door panel offset by +doorWidth*0.5 from hinge!
  const panel = new THREE.Mesh(new THREE.BoxGeometry(doorWidth - 0.02, doorHeight - 0.04, 0.11), woodOak);
  panel.position.set(doorWidth * 0.5, (doorHeight - 0.04) * 0.5, 0);
  panel.castShadow = true;
  panel.receiveShadow = true;
  doorLeaf.add(panel);

  // Vertical plank grooves + horizontal Z-brace & wrought iron hinge straps
  for (const hy of [0.35, doorHeight - 0.42]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.135), ironMat);
    strap.position.set(0.28, hy, 0);
    doorLeaf.add(strap);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(doorWidth - 0.14, 0.11, 0.13), woodTrim);
    bar.position.set(doorWidth * 0.5, hy, 0);
    doorLeaf.add(bar);
  }
  // Recessed upper decorative frame
  const topFrame = new THREE.Mesh(new THREE.BoxGeometry(doorWidth * 0.68, 0.62, 0.132), woodTrim);
  topFrame.position.set(doorWidth * 0.5, doorHeight * 0.68, 0);
  doorLeaf.add(topFrame);

  // Brass door knocker ring in center!
  const knockerPivot = new THREE.Group();
  knockerPivot.position.set(doorWidth * 0.5, doorHeight * 0.62, 0.075);
  doorLeaf.add(knockerPivot);
  const knockerPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.025, 14), brassMat);
  knockerPlate.rotation.x = Math.PI * 0.5;
  knockerPivot.add(knockerPlate);
  const knockerRing = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.018, 8, 18), brassMat);
  knockerRing.position.set(0, -0.075, 0.018);
  knockerPivot.add(knockerRing);

  // SEPARATE ROTATING BRASS LATCH HANDLE (`handlePivot`) on right edge!
  const handlePivot = new THREE.Group();
  handlePivot.position.set(doorWidth - 0.17, doorHeight * 0.46, 0.075);
  doorLeaf.add(handlePivot);
  const escutcheon = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.22, 0.022), brassMat);
  handlePivot.add(escutcheon);
  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.036, 0.042), brassMat);
  lever.position.set(-0.07, 0, 0.038);
  handlePivot.add(lever);

  // 8 CRISP DUST PUFFS bursting around door frame on each knock!
  const knockDust = [];
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.085, 0),
      new THREE.MeshStandardMaterial({ color: 0xe8d9be, transparent: true, opacity: 0, depthWrite: false })
    );
    root.add(m);
    const angle = (i / 8) * Math.PI * 2;
    knockDust.push({
      mesh: m,
      bx: Math.cos(angle) * (doorWidth * 0.44),
      by: doorHeight * 0.52 + Math.sin(angle) * (doorHeight * 0.36),
      dirX: Math.cos(angle) * 0.22,
      dirY: Math.sin(angle) * 0.18,
    });
  }

  function update(t, {
    knockTimes = [0.55, 1.02, 1.48],
    handleTurnStart = 2.05,
    openStart = 2.35,
    openDuration = 1.15,
    openAngleRad = 1.28, // swings inward (-openAngleRad) or outward (+openAngleRad)
    swingInward = true,
  } = {}) {
    // 1. Knock spring vibration on door panel + brass knocker strike!
    const knockVib = evaluateSpringImpulse(t, knockTimes, { freq: 34.0, damping: 11.0, amp: 0.055 });
    let knockerLift = 0;
    let dustWave = 0;
    for (const kt of knockTimes) {
      const dt = t - kt;
      if (dt >= -0.14 && dt < 0.0) {
        knockerLift = Math.max(knockerLift, smoothstep(-0.14, -0.02, dt) * 0.72);
      } else if (dt >= 0 && dt < 0.48) {
        knockerLift = Math.max(knockerLift, Math.abs(Math.sin(dt * 24)) * Math.exp(-dt * 12) * 0.22);
        dustWave = Math.max(dustWave, clamp01(dt / 0.48));
      }
    }
    knockerPivot.rotation.x = -knockerLift;

    // 2. Brass handle presses downward cleanly right before opening!
    const handleDown = smoothstep(handleTurnStart, handleTurnStart + 0.24, t)
      * (1 - smoothstep(openStart + 0.45, openStart + 0.85, t));
    handlePivot.rotation.z = handleDown * 0.58;

    // 3. Door hinge swing with elastic ease-out settle!
    const rawU = clamp01((t - openStart) / Math.max(openDuration, 0.01));
    const easeOutBack = rawU === 0 ? 0 : (1 + 1.15 * Math.pow(rawU - 1, 3) + 0.55 * Math.pow(rawU - 1, 2));
    const openU = rawU < 1 ? easeOutBack : 1.0;
    const dirSign = swingInward ? -1 : 1;
    hingePivot.rotation.y = dirSign * openU * openAngleRad + knockVib;

    // 4. Golden doorway light spill & floor illumination
    const spillIntensity = smoothstep(openStart, openStart + 0.65, t);
    floorSpill.material.opacity = spillIntensity * 0.36;
    floorSpill.scale.set(0.4 + 0.6 * spillIntensity, 1, 0.3 + 0.7 * spillIntensity);
    doorLight.intensity = spillIntensity * 6.5;

    // 5. Knock dust puffs around door seam
    let activeDustDt = -1;
    for (const kt of knockTimes) {
      const dt = t - kt;
      if (dt >= 0 && dt < 0.46) activeDustDt = dt;
    }
    for (const kd of knockDust) {
      if (activeDustDt < 0) {
        kd.mesh.visible = false;
      } else {
        kd.mesh.visible = true;
        const u = clamp01(activeDustDt / 0.46);
        kd.mesh.position.set(
          kd.bx + kd.dirX * u,
          kd.by + kd.dirY * u - 0.08 * u * u,
          0.16 + u * 0.26
        );
        kd.mesh.scale.setScalar(0.55 + u * 1.25);
        kd.mesh.material.opacity = Math.sin(u * Math.PI) * 0.48;
      }
    }
  }

  return { root, hingePivot, handlePivot, update };
}

// =============================================================================
// 5. ANIMATED TOWN CLOCK (INDEPENDENT HANDS + PENDULUM + TIME-LAPSE SPIN)
// =============================================================================
export function createAnimatedTownClock(textures) {
  const root = new THREE.Group();
  root.name = 'v52_animated_town_clock';

  const stoneMat = makeGlossyBrickMat(0xd9c7aa);
  const roofMat = makeGlossyBrickMat(0xb8523a);
  const brassMat = makeBrassMat(0xe5b146);
  const ironMat = makeIronMat(0x23252c);

  // Brick clock turret casing
  const tower = new THREE.Mesh(new THREE.BoxGeometry(1.36, 2.38, 0.72), stoneMat);
  tower.position.y = 1.19;
  tower.castShadow = true;
  tower.receiveShadow = true;
  root.add(tower);

  // Terracotta pitched gable roof cap
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.06, 0.68, 4), roofMat);
  roof.rotation.y = Math.PI * 0.25;
  roof.position.y = 2.72;
  roof.castShadow = true;
  root.add(roof);

  // High-res 512x512 crisp Roman numeral clock dial
  const dialCanvas = document.createElement('canvas');
  dialCanvas.width = 512;
  dialCanvas.height = 512;
  const ctx = dialCanvas.getContext('2d');
  ctx.fillStyle = '#fbf4e4';
  ctx.beginPath();
  ctx.arc(256, 256, 248, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a2d21';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(256, 256, 224, 0, Math.PI * 2);
  ctx.stroke();

  // Minute ticks
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const isHour = i % 5 === 0;
    ctx.strokeStyle = isHour ? '#2b1e14' : '#85705a';
    ctx.lineWidth = isHour ? 7 : 3;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * (isHour ? 196 : 208), 256 + Math.sin(a) * (isHour ? 196 : 208));
    ctx.lineTo(256 + Math.cos(a) * 222, 256 + Math.sin(a) * 222);
    ctx.stroke();
  }
  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = '#241a12';
  ctx.font = 'bold 38px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI * 0.5;
    ctx.fillText(numerals[i], 256 + Math.cos(a) * 162, 256 + Math.sin(a) * 162);
  }
  const dialTex = new THREE.CanvasTexture(dialCanvas);
  dialTex.colorSpace = THREE.SRGBColorSpace;

  const dialY = 1.72;
  const dialZ = 0.37;
  const dialFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.49, 32),
    new THREE.MeshStandardMaterial({ map: dialTex, roughness: 0.45 })
  );
  dialFace.position.set(0, dialY, dialZ);
  root.add(dialFace);

  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.055, 12, 32), brassMat);
  bezel.position.set(0, dialY, dialZ + 0.01);
  root.add(bezel);

  // INDEPENDENT HOUR & MINUTE HANDS (NEVER BAKED!)
  const hourPivot = new THREE.Group();
  hourPivot.position.set(0, dialY, dialZ + 0.032);
  root.add(hourPivot);
  const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.28, 0.018), ironMat);
  hourHand.position.y = 0.11;
  hourPivot.add(hourHand);

  const minutePivot = new THREE.Group();
  minutePivot.position.set(0, dialY, dialZ + 0.048);
  root.add(minutePivot);
  const minuteHand = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.39, 0.016), ironMat);
  minuteHand.position.y = 0.16;
  minutePivot.add(minuteHand);

  const centerPin = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), brassMat);
  centerPin.position.set(0, dialY, dialZ + 0.062);
  root.add(centerPin);

  // Lower recessed pendulum window + swinging brass pendulum!
  const recess = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.78, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x261d17, roughness: 0.92 })
  );
  recess.position.set(0, 0.68, 0.31);
  root.add(recess);

  const pendulumPivot = new THREE.Group();
  pendulumPivot.position.set(0, 1.04, 0.38);
  root.add(pendulumPivot);
  const pRod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.56, 8), brassMat);
  pRod.position.y = -0.28;
  pendulumPivot.add(pRod);
  const pBob = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 18), brassMat);
  pBob.rotation.x = Math.PI * 0.5;
  pBob.position.y = -0.58;
  pendulumPivot.add(pBob);

  function update(t, opts = {}) {
    const c = evaluateTimeLapseClock(t, opts);
    hourPivot.rotation.z = c.hourAngle;
    minutePivot.rotation.z = c.minuteAngle;
    pendulumPivot.rotation.z = c.pendulumAngle;
    return c;
  }

  return { root, hourPivot, minutePivot, pendulumPivot, update };
}

// =============================================================================
// 6. SHATTERING 3D FLOATING WORD-COUNTER MEDALLION (`1 -> CRACKS -> 14 3D SHARDS -> 0 -> 1000!`)
// =============================================================================
export function createShatteringCounterBadge({ floorY = 2.8, seed = 77 } = {}) {
  const root = new THREE.Group();
  root.name = 'v52_shattering_counter';
  const rand = seededRand(seed);

  const brassMat = makeBrassMat(0xe7b64a);
  const charredMat = new THREE.MeshStandardMaterial({ color: 0x383a42, roughness: 0.78, metalness: 0.25 });

  // Outer tactile beveled brass ring frame (stays visible and turns charred at `0`, glows gold at `1000`!)
  const badgeCenter = new THREE.Group();
  root.add(badgeCenter);

  const outerRim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.072, 14, 32), brassMat.clone());
  outerRim.castShadow = true;
  badgeCenter.add(outerRim);

  // Live procedural CanvasTexture for the unbroken face (`1`, `0`, `1000`) + progressive glowing crack web!
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 512;
  faceCanvas.height = 512;
  const ctx = faceCanvas.getContext('2d');
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;

  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    emissive: new THREE.Color(0xff9b28),
    emissiveMap: faceTex,
    emissiveIntensity: 0.55,
    roughness: 0.28,
    metalness: 0.12,
  });
  // Solid beveled ceramic core + UPRIGHT front/back CircleGeometry faces (ZERO 90-degree UV rotation!)
  const faceDisc = new THREE.Group();
  const coreCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.515, 0.515, 0.10, 32),
    new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.35 })
  );
  coreCyl.rotation.x = Math.PI * 0.5;
  coreCyl.castShadow = true;
  faceDisc.add(coreCyl);

  const frontFace = new THREE.Mesh(new THREE.CircleGeometry(0.512, 32), faceMat);
  frontFace.position.z = 0.052;
  faceDisc.add(frontFace);
  const backFace = new THREE.Mesh(new THREE.CircleGeometry(0.512, 32), faceMat);
  backFace.rotation.y = Math.PI;
  backFace.position.z = -0.052;
  faceDisc.add(backFace);
  badgeCenter.add(faceDisc);

  // 14 REAL 3D FACETED CERAMIC/AMBER SHARDS (spawn right on shatter & bounce onto floorY!)
  const shards = [];
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2;
    const rad = 0.12 + (i % 3) * 0.14;
    const sMat = new THREE.MeshStandardMaterial({
      color: 0xffc668,
      emissive: new THREE.Color(0xff8418),
      emissiveIntensity: 0.9,
      roughness: 0.30,
      metalness: 0.18,
    });
    const shard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11 + rand() * 0.07, 0.08 + rand() * 0.06, 0.095, 3 + (i % 3)),
      sMat
    );
    shard.rotation.x = Math.PI * 0.5;
    shard.visible = false;
    shard.castShadow = true;
    root.add(shard);
    shards.push({
      mesh: shard,
      localOff: [Math.cos(angle) * rad, Math.sin(angle) * rad, (rand() - 0.5) * 0.05],
      vel: [Math.cos(angle) * (1.4 + rand() * 2.1), 1.4 + rand() * 2.8, 0.8 + rand() * 1.8],
      ang: [(rand() - 0.5) * 18, (rand() - 0.5) * 16, (rand() - 0.5) * 18],
    });
  }

  // 10 RISING GREY SMOKE CURL PUFFS after shatter (`0` burnout)
  const smokePuffs = [];
  for (let i = 0; i < 10; i++) {
    const sm = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.11 + rand() * 0.06, 1),
      new THREE.MeshStandardMaterial({ color: 0x8b8e96, transparent: true, opacity: 0, depthWrite: false })
    );
    sm.visible = false;
    root.add(sm);
    smokePuffs.push({ mesh: sm, phase: i / 10, swirl: (i % 2 === 0 ? 1 : -1) });
  }

  // 12 GOLDEN STAR SPARKLES bursting on `0 -> 1000` magical dawn reassembly!
  const sparkles = [];
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffe878 });
  for (let i = 0; i < 12; i++) {
    const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), starMat);
    sp.visible = false;
    root.add(sp);
    const a = (i / 12) * Math.PI * 2;
    sparkles.push({ mesh: sp, a, r: 0.72 + rand() * 0.45, phase: rand() * 6.28 });
  }

  // Deterministic crack branch segments across the 512x512 face
  const crackBranches = [
    [[256, 256], [218, 194], [176, 134], [122, 82]],
    [[256, 256], [312, 210], [374, 178], [430, 140]],
    [[256, 256], [282, 326], [336, 392], [380, 444]],
    [[256, 256], [198, 304], [136, 344], [84, 396]],
    [[218, 194], [250, 128], [268, 66]],
    [[312, 210], [348, 268], [428, 286]],
  ];

  function paintFace(label, { bgA = '#3b2416', bgB = '#6e3d19', textColor = '#ffe49e', crackProgress = 0, glowColor = '#ffaa30' } = {}) {
    const grad = ctx.createRadialGradient(256, 256, 28, 256, 256, 250);
    grad.addColorStop(0, bgB);
    grad.addColorStop(1, bgA);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle concentric decorative inner ring
    ctx.strokeStyle = 'rgba(255,232,175,0.28)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(256, 256, 212, 0, Math.PI * 2);
    ctx.stroke();

    // Big crisp numeral
    ctx.fillStyle = textColor;
    ctx.font = label.length >= 4 ? '900 154px "Segoe UI", Arial, sans-serif' : '900 250px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 256, 268);

    // Progressive live branching glowing cracks!
    if (crackProgress > 0.005) {
      for (let bi = 0; bi < crackBranches.length; bi++) {
        const pts = crackBranches[bi];
        const branchStart = (bi / crackBranches.length) * 0.42;
        const localP = clamp01((crackProgress - branchStart) / (1 - branchStart));
        if (localP <= 0) continue;

        const segs = pts.length - 1;
        const drawSegs = localP * segs;

        // Outer amber energy glow along crack
        ctx.strokeStyle = glowColor;
        ctx.lineWidth = 14 * (0.5 + 0.5 * crackProgress);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let s = 0; s < segs; s++) {
          const su = clamp01(drawSegs - s);
          if (su <= 0) break;
          ctx.lineTo(lerp(pts[s][0], pts[s + 1][0], su), lerp(pts[s][1], pts[s + 1][1], su));
        }
        ctx.stroke();

        // Dark fracture core inside glow
        ctx.strokeStyle = '#180d07';
        ctx.lineWidth = 6;
        ctx.stroke();
      }
    }
    faceTex.needsUpdate = true;
  }

  function update(t, {
    basePos = [0, floorY + 2.05, 0],
    tCrackStart = 0.55,
    tShatter = 1.65,
    tReassemble = 2.85,
  } = {}) {
    const hoverY = basePos[1] + Math.sin(t * 2.8) * 0.065;
    let shakeX = 0, shakeY = 0;

    if (t < tShatter) {
      // Phase 1: `1` glows & cracks progressively with escalating high-freq shudder!
      const crackP = smoothstep(tCrackStart, tShatter, t);
      const tremor = crackP * crackP * 0.045;
      shakeX = Math.sin(t * 68) * tremor;
      shakeY = Math.cos(t * 79) * tremor;
      badgeCenter.position.set(basePos[0] + shakeX, hoverY + shakeY, basePos[2]);
      badgeCenter.rotation.set(0, Math.sin(t * 1.4) * 0.14, Math.sin(t * 48) * crackP * 0.06);
      badgeCenter.scale.setScalar(1.0 + crackP * 0.06);
      faceDisc.visible = true;
      outerRim.material.color.setHex(0xe7b64a);
      outerRim.material.emissive.setHex(0x663400);
      outerRim.material.emissiveIntensity = 0.35 + crackP * 1.1;
      faceMat.emissive.setHex(0xff8e22);
      faceMat.emissiveIntensity = 0.52 + crackP * 0.85;
      paintFace('1', { crackProgress: crackP });

      for (const sh of shards) sh.mesh.visible = false;
      for (const sm of smokePuffs) sm.mesh.visible = false;
      for (const sp of sparkles) sp.mesh.visible = false;
    } else if (t < tReassemble) {
      // Phase 2: REAL 3D SHATTER (`14` tumbling embers cooling to charcoal) + charred `0` + rising smoke!
      const dtS = t - tShatter;
      const recoil = Math.exp(-dtS * 9.0) * 0.16;
      badgeCenter.position.set(basePos[0], hoverY - recoil, basePos[2]);
      badgeCenter.rotation.set(recoil * 0.9, Math.sin(t * 1.4) * 0.12, recoil * 0.6);
      badgeCenter.scale.setScalar(1.0);

      // Show dim charred `0` plate slightly after burst
      faceDisc.visible = dtS > 0.14;
      const coolU = clamp01(dtS / 0.75);
      outerRim.material.color.copy(new THREE.Color(0xe7b64a).lerp(charredMat.color, coolU));
      outerRim.material.emissiveIntensity = (1 - coolU) * 0.7;
      faceMat.emissive.setHex(0x3a404c);
      faceMat.emissiveIntensity = 0.12;
      paintFace('0', { bgA: '#1d2028', bgB: '#2f3442', textColor: '#8d96a8', crackProgress: 0 });

      // 14 tumbling 3D shards bouncing on floorY & cooling from orange glow to dark porcelain!
      for (const sh of shards) {
        sh.mesh.visible = true;
        const b = evaluateBouncingBody(t, tShatter, {
          startPos: [basePos[0] + sh.localOff[0], hoverY + sh.localOff[1], basePos[2] + sh.localOff[2]],
          vel: sh.vel,
          angVel: sh.ang,
          floorY,
          halfHeight: 0.05,
          restitution: 0.44,
        });
        sh.mesh.position.copy(b.pos);
        sh.mesh.rotation.copy(b.rot);
        sh.mesh.material.emissiveIntensity = Math.max(0.0, (1 - coolU * 1.1) * 1.4);
        sh.mesh.material.color.copy(new THREE.Color(0xffc668).lerp(new THREE.Color(0x525763), coolU));
      }

      // Rising wispy burnout smoke
      for (const sm of smokePuffs) {
        sm.mesh.visible = true;
        const u = ((dtS * 0.75) + sm.phase) % 1.0;
        const env = smoothstep(0, 0.25, dtS) * (1 - smoothstep(0.85, 1.15, dtS));
        sm.mesh.position.set(
          basePos[0] + Math.sin(u * 6.0) * 0.18 * sm.swirl,
          hoverY + 0.15 + u * 1.15,
          basePos[2] + 0.08
        );
        sm.mesh.scale.setScalar(0.5 + u * 1.4);
        sm.mesh.material.opacity = Math.sin(u * Math.PI) * 0.36 * env;
      }
      for (const sp of sparkles) sp.mesh.visible = false;
    } else {
      // Phase 3: Magical Dawn Reassembly (`0 -> 1000` with radiant golden burst & star sparkles!)
      const dtR = t - tReassemble;
      const popU = clamp01(dtR / 0.42);
      const scalePop = popU < 1 ? (0.72 + 0.38 * Math.sin(popU * Math.PI * 0.78) + 0.18 * popU) : 1.04 + Math.sin(dtR * 4.5) * 0.025;
      badgeCenter.position.set(basePos[0], hoverY + 0.08 * smoothstep(0, 0.4, dtR), basePos[2]);
      badgeCenter.rotation.set(0, Math.sin(t * 1.6) * 0.16, 0);
      badgeCenter.scale.setScalar(scalePop);

      faceDisc.visible = true;
      outerRim.material.color.setHex(0xffd258);
      outerRim.material.emissive.setHex(0xffa420);
      outerRim.material.emissiveIntensity = 0.95 + Math.sin(dtR * 8) * 0.2;
      faceMat.emissive.setHex(0xffbe42);
      faceMat.emissiveIntensity = 0.78;
      paintFace('1000', { bgA: '#4c2c0e', bgB: '#a86416', textColor: '#fff5cc', crackProgress: 0 });

      // Shards still resting quietly on floor (or tucked away)
      for (const sh of shards) {
        const b = evaluateBouncingBody(tReassemble, tShatter, {
          startPos: [basePos[0] + sh.localOff[0], hoverY + sh.localOff[1], basePos[2] + sh.localOff[2]],
          vel: sh.vel,
          angVel: sh.ang,
          floorY,
          halfHeight: 0.05,
          restitution: 0.44,
        });
        // Pull shards smoothly back into glowing badge during first 0.25s of reassembly!
        const suckU = smoothstep(0, 0.28, dtR);
        sh.mesh.visible = suckU < 0.96;
        sh.mesh.position.copy(b.pos).lerp(new THREE.Vector3(basePos[0], hoverY, basePos[2]), suckU * suckU);
        sh.mesh.scale.setScalar(1 - suckU);
        sh.mesh.material.emissiveIntensity = 0.5 + suckU * 2.0;
      }
      for (const sm of smokePuffs) sm.mesh.visible = false;

      // Golden starburst sparkles orbiting the healed `1000` badge!
      for (const sp of sparkles) {
        sp.mesh.visible = true;
        const burst = smoothstep(0, 0.35, dtR);
        const orbit = sp.a + dtR * 1.25;
        const r = sp.r * burst * (0.9 + 0.15 * Math.sin(dtR * 5 + sp.phase));
        sp.mesh.position.set(
          basePos[0] + Math.cos(orbit) * r,
          hoverY + Math.sin(orbit) * r * 0.85,
          basePos[2] + 0.16 + Math.sin(dtR * 4 + sp.phase) * 0.12
        );
        sp.mesh.rotation.set(dtR * 4, dtR * 5, 0);
        sp.mesh.scale.setScalar(Math.max(0.01, burst * (0.7 + 0.4 * Math.sin(dtR * 9 + sp.phase))));
      }
    }
  }

  return { root, badgeCenter, update };
}

// =============================================================================
// 7. CAMERA-SAFE SMART RAIN + RIPPLING PUDDLES + WHEEL-CONTACT 3D SPLASH CROWN
// =============================================================================
export function createSmartRainAndRipplingPuddles({
  floorY = 2.8,
  puddlePositions = [[-0.25, -1.35, 1.38]],
  rainBounds = { minX: -5.5, maxX: 5.5, minZ: -6.5, maxZ: 5.5, topY: 11.5 },
  rainCount = 180,
  seed = 303,
} = {}) {
  const root = new THREE.Group();
  root.name = 'v52_smart_rain_puddles';
  const rand = seededRand(seed);

  // 1. SMART RAIN STREAKS WITH CAMERA NEAR-EXCLUSION ZONE (`distFromCam > 1.85u`)
  const rainGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.56, 4);
  const rainMat = new THREE.MeshBasicMaterial({
    color: 0xd4e8ff,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  rainMesh.frustumCulled = false;
  root.add(rainMesh);

  const drops = [];
  for (let i = 0; i < rainCount; i++) {
    drops.push({
      x: lerp(rainBounds.minX, rainBounds.maxX, rand()),
      z: lerp(rainBounds.minZ, rainBounds.maxZ, rand()),
      phase: rand(),
      speed: 11.5 + rand() * 4.5,
    });
  }

  // 2. GLOSSY WET PUDDLES + CONTINUOUS CONCENTRIC RAINDROP RIPPLE RINGS (Zero Z-Fighting!)
  const puddles = [];
  const basePuddleMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b4d63,
    roughness: 0.05,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });

  // Enforce strict non-overlap separation + staggered micro-Y so coplanar puddles NEVER Z-fight or flicker!
  const placedPuddles = [];
  for (let pIdx = 0; pIdx < puddlePositions.length; pIdx++) {
    const [px, pz, pr] = puddlePositions[pIdx];
    const overlapsExisting = placedPuddles.some(
      (prev) => Math.hypot(px - prev.px, pz - prev.pz) < (pr + prev.pr) * 1.04
    );
    if (overlapsExisting) continue;
    placedPuddles.push({ px, pz, pr });

    const pGroup = new THREE.Group();
    pGroup.position.set(px, floorY + 0.016 + pIdx * 0.003, pz);
    root.add(pGroup);

    // Organic slightly scalloped single-sheet puddle shape
    const shape = new THREE.Shape();
    const pts = 28;
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const r = pr * (0.88 + 0.12 * Math.sin(a * 3 + px) + 0.07 * Math.cos(a * 5 + pz));
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r * 0.76;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    const disc = new THREE.Mesh(new THREE.ShapeGeometry(shape), basePuddleMat);
    disc.rotation.x = -Math.PI * 0.5;
    disc.receiveShadow = true;
    disc.renderOrder = 2;
    pGroup.add(disc);

    // 10 continuous expanding concentric ripple rings cleanly elevated above puddle (ZERO Z-fighting!)
    const ripples = [];
    for (let r = 0; r < 10; r++) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.84, 1.0, 24),
        new THREE.MeshBasicMaterial({
          color: 0xe2f2ff,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -4,
        })
      );
      ring.rotation.x = -Math.PI * 0.5;
      ring.position.y = 0.014;
      ring.renderOrder = 3;
      pGroup.add(ring);
      const ang = rand() * Math.PI * 2;
      const rad = rand() * pr * 0.55;
      ripples.push({
        mesh: ring,
        ox: Math.cos(ang) * rad,
        oz: Math.sin(ang) * rad * 0.72,
        phase: r / 10,
        maxR: 0.24 + rand() * 0.16,
      });
    }
    puddles.push({ group: pGroup, px, pz, pr, ripples });
  }

  // 3. WHEEL / BOOT 3D SPLASH CROWN (translucent glistening azure water droplets — NOT opaque white eggs!)
  const splashMat = new THREE.MeshPhysicalMaterial({
    color: 0xa6dcff,
    emissive: 0x264b6e,
    emissiveIntensity: 0.25,
    roughness: 0.04,
    metalness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const splashDrops = [];
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.026 + rand() * 0.022, 8, 6), splashMat);
    m.visible = false;
    root.add(m);
    const side = i % 2 === 0 ? -1 : 1;
    splashDrops.push({
      mesh: m,
      offsetX: side * (0.64 + (rand() - 0.5) * 0.18),
      offsetZ: (rand() - 0.5) * 0.60,
      vel: [side * (1.45 + rand() * 2.2), 2.1 + rand() * 2.5, (rand() - 0.3) * 1.9],
      delay: rand() * 0.16,
    });
  }

  const _dummy = new THREE.Object3D();
  const _dropPos = new THREE.Vector3();

  function update(t, {
    camera = null,
    rainIntensity = 1.0,
    windTilt = 0.16,
    nearExcludeDist = 1.85,
    splashEvents = [], // [{ t: 1.15, pos: [-0.25, floorY, -1.35] }]
  } = {}) {
    const spanY = rainBounds.topY - floorY;

    // 1. Update Smart Rain with STRICT Camera Near-Exclusion Zone!
    rainMesh.visible = rainIntensity > 0.02;
    rainMat.opacity = 0.46 * clamp01(rainIntensity);
    if (rainMesh.visible) {
      for (let i = 0; i < rainCount; i++) {
        const d = drops[i];
        const u = ((t * d.speed) / spanY + d.phase) % 1.0;
        const y = rainBounds.topY - u * spanY;
        const x = d.x + u * spanY * windTilt;
        const z = d.z;
        _dropPos.set(x, y, z);

        // Hide any streak within `nearExcludeDist` of camera lens -> ZERO grey bars over faces!
        const tooClose = camera ? _dropPos.distanceTo(camera.position) < nearExcludeDist : false;
        if (tooClose) {
          _dummy.scale.set(0, 0, 0);
        } else {
          _dummy.position.set(x, y, z);
          _dummy.rotation.set(0, 0, -windTilt);
          _dummy.scale.set(1, 0.85 + 0.35 * rainIntensity, 1);
        }
        _dummy.updateMatrix();
        rainMesh.setMatrixAt(i, _dummy.matrix);
      }
      rainMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. Concentric Ripples on every puddle
    for (const p of puddles) {
      for (const rp of p.ripples) {
        const u = (t * 1.35 + rp.phase) % 1.0;
        const r = Math.max(0.01, u * rp.maxR);
        rp.mesh.position.set(rp.ox, 0.014, rp.oz);
        rp.mesh.scale.set(r, r, 1);
        rp.mesh.material.opacity = (1 - u) * (1 - u) * 0.62 * clamp01(rainIntensity + 0.35);
      }
    }

    // 3. Triggered Wheel/Boot 3D Splash Crown!
    let activeEv = null;
    for (const ev of splashEvents) {
      if (t >= ev.t && t < ev.t + 0.85) activeEv = ev;
    }
    for (const sd of splashDrops) {
      if (!activeEv) {
        sd.mesh.visible = false;
      } else {
        const dtS = t - (activeEv.t + sd.delay);
        if (dtS <= 0 || dtS > 0.62) {
          sd.mesh.visible = false;
        } else {
          sd.mesh.visible = true;
          const b = evaluateBouncingBody(t, activeEv.t + sd.delay, {
            startPos: [activeEv.pos[0] + sd.offsetX, floorY + 0.04, activeEv.pos[2] + sd.offsetZ],
            vel: sd.vel,
            floorY,
            halfHeight: 0.03,
            gravity: 15.5,
            restitution: 0.15,
          });
          sd.mesh.position.copy(b.pos);
          const fade = 1 - smoothstep(0.38, 0.62, dtS);
          sd.mesh.scale.set(fade * 0.85, fade * 1.25, fade * 0.85);
        }
      }
    }
  }

  return { root, puddles, update };
}

// =============================================================================
// 8. WIND-SWAY HANGING BAKERY/MARKET SHOP SIGN
// =============================================================================
export function createWindSwayShopSign(textures, { title = 'المخبز', subtitle = 'BAKERY' } = {}) {
  const root = new THREE.Group();
  root.name = 'v52_wind_shop_sign';

  const ironMat = makeIronMat(0x252830);
  const brassMat = makeBrassMat(0xe5b248);
  const woodMat = makeWoodMat(textures, 0x7b4c28, 0.66);

  // Wall post & extended horizontal wrought-iron arm (guaranteed clearance from swinging board!)
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.55, 0.14), ironMat);
  post.position.set(0, 0.775, 0);
  root.add(post);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.07, 0.07), ironMat);
  arm.position.set(0.74, 1.44, 0);
  root.add(arm);

  // Compact corner scroll brace strictly inside x = [0.0..0.34] -> +0.14u clear of signboard left edge!
  const brace = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.055, 0.055), ironMat);
  brace.position.set(0.18, 1.27, 0);
  brace.rotation.z = 0.78;
  root.add(brace);

  // Two fixed iron eyelets welded cleanly under the horizontal arm at x = 0.64 & 1.24
  for (const ex of [0.64, 1.24]) {
    const eyelet = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.014, 8, 14), ironMat);
    eyelet.position.set(ex, 1.39, 0);
    root.add(eyelet);
  }

  // Hinged swinging signboard suspended cleanly OUTBOARD at x = 0.94 with generous 0.21u drop chains!
  const swingPivot = new THREE.Group();
  swingPivot.position.set(0.94, 1.37, 0);
  root.add(swingPivot);

  for (const rx of [-0.30, 0.30]) {
    const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.013, 8, 14), brassMat);
    topRing.rotation.y = Math.PI * 0.5;
    topRing.position.set(rx, -0.045, 0);
    swingPivot.add(topRing);

    const chainRod = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.14, 8), brassMat);
    chainRod.position.set(rx, -0.13, 0);
    swingPivot.add(chainRod);

    const botRing = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.012, 8, 12), brassMat);
    botRing.position.set(rx, -0.21, 0);
    swingPivot.add(botRing);
  }

  // Painted signboard texture
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3b2416';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#e5b248';
  ctx.lineWidth = 14;
  ctx.strokeRect(18, 18, 476, 220);
  ctx.fillStyle = '#fff1cf';
  ctx.font = 'bold 74px "Segoe UI", Tahoma, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 108);
  ctx.fillStyle = '#f2c36b';
  ctx.font = 'bold 38px Georgia, serif';
  ctx.fillText(subtitle, 256, 182);
  const signTex = new THREE.CanvasTexture(c);
  signTex.colorSpace = THREE.SRGBColorSpace;

  // Board top edge sits at y = -0.22 (0.25u below iron arm & 0.16u right of brace -> 0.00 cm clipping!)
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(0.88, 0.46, 0.068),
    [woodMat, woodMat, woodMat, woodMat, new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.48 }), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.48 })]
  );
  board.position.set(0, -0.45, 0);
  board.castShadow = true;
  swingPivot.add(board);

  function update(t, { windStrength = 0.65, phase = 0.4 } = {}) {
    const sway = evaluateWindSway(t, { windStrength, baseFreq: 2.35, phase, gustFreq: 0.65 });
    // Pure single-axis hinge swing around the horizontal arm (X-axis) -> physically accurate & 0% clip!
    swingPivot.rotation.x = sway * 0.58;
    swingPivot.rotation.z = 0;
  }

  return { root, swingPivot, update };
}
