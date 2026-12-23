import * as THREE from 'three';
import {
  BRICK_COLORS,
  PLATE_H,
  STUD_PITCH,
  BrickBuilder,
} from './brickEngine.js';

/**
 * Reusable Production Toy-Brick Environment Patterns (Three.js, Zero UI, Zero Overlaps).
 * All helpers follow the Golden Minifigure Scale Standard (puppets ~3.8-4.2u tall at scale 0.50).
 */

/**
 * Build a 100% flush connected lantern head:
 * exact 2-plate glowing globe + 4 wrought-iron corner cage posts + flush cone cap (ZERO air gap!).
 */
export function addConnectedLanternHead(bb, gx, baseGy, gz, tagPrefix = 'lantern') {
  bb.addRound({
    gx, gy: baseGy, gz, size: 1, hPlates: 2,
    color: BRICK_COLORS.lanternGlow, materialType: 'lantern', studs: false,
    tag: `${tagPrefix}_globe`,
  });
  const cx = gx + 0.5;
  const cz = gz + 0.5;
  const postY = baseGy * PLATE_H;
  for (const [dx, dz] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) {
    bb.addFreeBox({
      x: cx + dx, y: postY, z: cz + dz,
      w: 1, d: 1, hPlates: 2,
      color: BRICK_COLORS.charcoal, scale: [0.09, 1.0, 0.09],
    });
  }
  bb.addCone({
    gx, gy: baseGy + 2, gz, span: 1, hPlates: 2,
    color: BRICK_COLORS.charcoal, tag: `${tagPrefix}_cap`,
  });
}

/**
 * 100% Grounded Core Botanical Brick Tree:
 * Sunk multi-segment brick trunk + 4 stud-locked sloped root flares + internal branch forks + lush scalloped canopy.
 */
export function addBotanicalTree(bb, tx, tz, basePlate = 0, trunkPlates = 14, palette = null, scale = 1.15, seed = 1) {
  const cols = palette || [
    BRICK_COLORS.darkGreen,
    BRICK_COLORS.meadow,
    BRICK_COLORS.brightGreen,
    BRICK_COLORS.lime,
  ];

  let y = basePlate - 1;
  const topPlate = basePlate + trunkPlates;
  let seg = 0;
  while (y < topPlate) {
    const hP = Math.min(3, topPlate - y);
    bb.addRound({
      gx: tx, gy: y, gz: tz, size: 1, hPlates: hP,
      color: (seg % 2 === 0) ? BRICK_COLORS.barkBrown : BRICK_COLORS.cedarBrown,
      studs: false, tag: `tree_trunk_${seed}`,
      ignoreOccupied: true, recordOccupancy: y >= basePlate,
      scale: [1.26, 1.0, 1.26],
    });
    y += hP;
    seg++;
  }

  bb.addSlope({ gx: tx - 1, gy: basePlate, gz: tz, w: 1, d: 1, hPlates: 2, dir: 3, color: BRICK_COLORS.darkBrown, tag: `root_w_${seed}`, skipIfOccupied: true });
  bb.addSlope({ gx: tx + 1, gy: basePlate, gz: tz, w: 1, d: 1, hPlates: 2, dir: 1, color: BRICK_COLORS.darkBrown, tag: `root_e_${seed}`, skipIfOccupied: true });
  bb.addSlope({ gx: tx, gy: basePlate, gz: tz - 1, w: 1, d: 1, hPlates: 2, dir: 2, color: BRICK_COLORS.darkBrown, tag: `root_n_${seed}`, skipIfOccupied: true });
  bb.addSlope({ gx: tx, gy: basePlate, gz: tz + 1, w: 1, d: 1, hPlates: 2, dir: 0, color: BRICK_COLORS.darkBrown, tag: `root_s_${seed}`, skipIfOccupied: true });

  const branchPlate = topPlate - 2;
  bb.addBrick({ gx: tx - 1, gy: branchPlate, gz: tz, w: 3, d: 1, hPlates: 1, color: BRICK_COLORS.darkBrown, studs: false, ignoreOccupied: true, recordOccupancy: false });
  bb.addBrick({ gx: tx, gy: branchPlate, gz: tz - 1, w: 1, d: 3, hPlates: 1, color: BRICK_COLORS.darkBrown, studs: false, ignoreOccupied: true, recordOccupancy: false });

  const cx = tx + 0.5;
  const cy = topPlate * PLATE_H;
  const cz = tz + 0.5;

  const rings = [
    { count: 6, rad: 1.85 * scale, dy: -0.45, s: 1.48 * scale, tilt: 0.20, cIdx: 0 },
    { count: 5, rad: 1.32 * scale, dy:  0.35, s: 1.38 * scale, tilt: 0.14, cIdx: 1 },
    { count: 4, rad: 0.78 * scale, dy:  1.05, s: 1.24 * scale, tilt: 0.08, cIdx: 2 },
  ];
  for (const ring of rings) {
    for (let i = 0; i < ring.count; i++) {
      const a = (i / ring.count) * Math.PI * 2 + seed * 0.7 + ring.dy * 0.6;
      const lx = cx + Math.cos(a) * ring.rad;
      const lz = cz + Math.sin(a) * ring.rad;
      const col = cols[(ring.cIdx + (i % 2)) % cols.length];
      bb.addLeafCluster({
        x: lx,
        y: cy + ring.dy + Math.sin(a * 3 + seed) * 0.10,
        z: lz,
        rotY: -a + Math.PI * 0.5,
        tiltX: Math.sin(a) * ring.tilt,
        tiltZ: -Math.cos(a) * ring.tilt,
        scale: ring.s,
        color: col,
      });
    }
  }
  bb.addLeafCluster({ x: cx, y: cy + 1.62 * scale, z: cz, rotY: seed * 1.1, scale: 1.26 * scale, color: cols[cols.length - 1] });
}

/**
 * Rich Multi-Tier Open Horizon Tree:
 * Tapered multi-segment trunk sunk 2p into hillside + 4-sided sloped roots + moss/flowers
 * + visible dark branch forks + 4-tier 24-cluster rounded sculptural dome canopy!
 */
export function addDetailedHorizonTree(bb, tx, tz, baseH, { trunkH = 14, scale = 1.1, palette = null, seed = 0 } = {}) {
  const cols = palette || [
    BRICK_COLORS.pineDark,
    BRICK_COLORS.darkGreen,
    BRICK_COLORS.meadow,
    BRICK_COLORS.brightGreen,
    BRICK_COLORS.lime,
    BRICK_COLORS.sunLime,
  ];

  // Sturdy 2x2 lower trunk sunk 2 plates into hillside
  for (let y = baseH - 2; y < baseH + 4; y += 3) {
    const segH = Math.min(3, baseH + 4 - y);
    bb.addRound({
      gx: tx, gy: y, gz: tz, size: 2, hPlates: segH,
      color: ((y - baseH) % 6 === 0) ? BRICK_COLORS.darkBrown : BRICK_COLORS.barkBrown,
      studs: false,
    });
  }
  // Tapered upper ribbed trunk segments
  let segIdx = 0;
  for (let y = baseH + 4; y < baseH + trunkH; y += 3) {
    const segH = Math.min(3, baseH + trunkH - y);
    bb.addRound({
      gx: tx + 0.5, gy: y, gz: tz + 0.5, size: 1, hPlates: segH,
      color: segIdx % 2 === 0 ? BRICK_COLORS.barkBrown : BRICK_COLORS.cedarBrown,
      studs: false, scale: [1.58, 1.0, 1.58],
      ignoreOccupied: true, recordOccupancy: false,
    });
    segIdx++;
  }

  // 4-sided stud-locked root flares + moss & wildflower undergrowth
  bb.addSlope({ gx: tx - 1, gy: baseH, gz: tz,     w: 2, d: 1, hPlates: 2, dir: 3, color: BRICK_COLORS.darkBrown });
  bb.addSlope({ gx: tx + 2, gy: baseH, gz: tz,     w: 2, d: 1, hPlates: 2, dir: 1, color: BRICK_COLORS.darkBrown });
  bb.addSlope({ gx: tx,     gy: baseH, gz: tz - 1, w: 2, d: 1, hPlates: 2, dir: 2, color: BRICK_COLORS.darkBrown });
  bb.addSlope({ gx: tx,     gy: baseH, gz: tz + 2, w: 2, d: 1, hPlates: 2, dir: 0, color: BRICK_COLORS.darkBrown });
  bb.addLeafCluster({ x: tx - 0.6, y: baseH * PLATE_H + 0.14, z: tz + 2.3, rotY: seed * 1.1, scale: 0.72, color: BRICK_COLORS.darkGreen });
  bb.addLeafCluster({ x: tx + 2.5, y: baseH * PLATE_H + 0.14, z: tz - 0.4, rotY: seed * 1.7, scale: 0.66, color: BRICK_COLORS.olive });
  bb.addFlower({ gx: tx - 1, gy: baseH, gz: tz + 2, color: seed % 2 === 0 ? BRICK_COLORS.butter : BRICK_COLORS.coral, free: true });

  // Visible dark-brown brick branch forks radiating under canopy
  const brGy = baseH + trunkH - 2;
  bb.addBrick({ gx: tx - 1, gy: brGy, gz: tz,     w: 4, d: 2, hPlates: 1, color: BRICK_COLORS.darkBrown, studs: false });
  bb.addBrick({ gx: tx,     gy: brGy, gz: tz - 1, w: 2, d: 4, hPlates: 1, color: BRICK_COLORS.barkBrown, studs: false });
  bb.addSlope({ gx: tx - 2, gy: brGy + 1, gz: tz,     w: 2, d: 1, hPlates: 2, dir: 3, color: BRICK_COLORS.barkBrown });
  bb.addSlope({ gx: tx + 2, gy: brGy + 1, gz: tz,     w: 2, d: 1, hPlates: 2, dir: 1, color: BRICK_COLORS.barkBrown });

  // Full 4-tier rounded sculptural dome canopy
  const cx = tx + 1.0;
  const cz = tz + 1.0;
  const topY = (baseH + trunkH) * PLATE_H;
  const tiers = [
    { count: 8, rad: 2.35 * scale, dy: -0.52, s: 1.72 * scale, tilt: 0.26, c0: 0, c1: 1 },
    { count: 7, rad: 1.85 * scale, dy:  0.42, s: 1.62 * scale, tilt: 0.18, c0: 1, c1: 2 },
    { count: 5, rad: 1.18 * scale, dy:  1.32, s: 1.48 * scale, tilt: 0.12, c0: 2, c1: 3 },
    { count: 3, rad: 0.55 * scale, dy:  2.05, s: 1.32 * scale, tilt: 0.06, c0: 4, c1: 5 },
  ];
  for (let ti = 0; ti < tiers.length; ti++) {
    const tr = tiers[ti];
    for (let k = 0; k < tr.count; k++) {
      const a = (k / tr.count) * Math.PI * 2 + seed * 0.65 + ti * 0.52;
      const jitterR = 1.0 + Math.sin(k * 2.7 + seed) * 0.10;
      bb.addLeafCluster({
        x: cx + Math.cos(a) * tr.rad * jitterR,
        y: topY + tr.dy + Math.sin(a * 3 + seed) * 0.16,
        z: cz + Math.sin(a) * tr.rad * jitterR,
        rotY: -a + Math.PI * 0.5,
        tiltX: Math.sin(a) * tr.tilt,
        tiltZ: -Math.cos(a) * tr.tilt,
        scale: tr.s,
        color: cols[k % 2 === 0 ? tr.c0 : tr.c1],
      });
    }
  }
  bb.addLeafCluster({ x: cx, y: topY + 2.55 * scale, z: cz, rotY: seed * 1.3, scale: 1.24 * scale, color: cols[5] });
}

/**
 * Full-scale 2-story neighboring village house (14x10 studs) for Open Horizon mode
 * matching the Golden Minifigure Scale of hero buildings.
 */
export function addNeighborHouse(bb, cx, cz, baseH, {
  roofCol = BRICK_COLORS.terracotta,
  roofAlt = BRICK_COLORS.amberRoof,
  wallCol = BRICK_COLORS.peachWall,
  shutterCol = BRICK_COLORS.slateRoof,
} = {}) {
  const w = 14;
  const d = 10;
  bb.addBrick({ gx: cx, gy: baseH - 3, gz: cz, w, d, hPlates: 6, color: BRICK_COLORS.warmGray, studs: false });
  bb.addBrick({ gx: cx, gy: baseH + 3, gz: cz, w, d, hPlates: 9, color: wallCol, studs: false });
  bb.addBrick({ gx: cx, gy: baseH + 12, gz: cz, w, d, hPlates: 1, color: BRICK_COLORS.darkBrown, studs: false });
  bb.addBrick({ gx: cx, gy: baseH + 13, gz: cz, w, d, hPlates: 8, color: BRICK_COLORS.creamWarm, studs: false });

  for (let ti = 0; ti < 4; ti++) {
    const gy = baseH + 21 + ti * 2;
    const col = ti % 2 === 0 ? roofCol : roofAlt;
    bb.addSlopeTile({ gx: cx - 1, gy, gz: cz + d - 1 - ti, w: w + 2, d: 2, hPlates: 2, dir: 0, color: col });
    bb.addSlopeTile({ gx: cx - 1, gy, gz: cz - 1 + ti, w: w + 2, d: 2, hPlates: 2, dir: 2, color: col });
  }
  bb.addTile({ gx: cx - 1, gy: baseH + 29, gz: cz + 4, w: w + 2, d: 2, color: roofAlt });
  bb.addBrick({ gx: cx + w - 4, gy: baseH + 23, gz: cz + 4, w: 2, d: 2, hPlates: 11, color: BRICK_COLORS.brickRed, studs: false });
  bb.addTile({ gx: cx + w - 4, gy: baseH + 34, gz: cz + 4, w: 2, d: 2, color: BRICK_COLORS.darkStone });

  bb.addBrick({ gx: cx + 2, gy: baseH + 3, gz: cz + d, w: 3, d: 1, hPlates: 8, color: BRICK_COLORS.cedarBrown, studs: false });
  bb.addCurvedSlope({ gx: cx + 2, gy: baseH + 11, gz: cz + d, w: 3, d: 2, hPlates: 2, dir: 0, color: roofCol });
  bb.addBrick({ gx: cx + 8, gy: baseH + 5, gz: cz + d, w: 3, d: 1, hPlates: 5, color: BRICK_COLORS.interiorGlow, materialType: 'interior', studs: false });
  bb.addBrick({ gx: cx + 2, gy: baseH + 15, gz: cz + d, w: 3, d: 1, hPlates: 5, color: BRICK_COLORS.interiorGlow, materialType: 'interior', studs: false });
  bb.addBrick({ gx: cx + 8, gy: baseH + 15, gz: cz + d, w: 3, d: 1, hPlates: 5, color: BRICK_COLORS.interiorGlow, materialType: 'interior', studs: false });
  bb.addTile({ gx: cx + 8, gy: baseH + 4, gz: cz + d, w: 3, d: 1, color: shutterCol });
  bb.addTile({ gx: cx + 2, gy: baseH + 14, gz: cz + d, w: 3, d: 1, color: shutterCol });
  bb.addTile({ gx: cx + 8, gy: baseH + 14, gz: cz + d, w: 3, d: 1, color: shutterCol });
}

/**
 * Collector's Black Tiled Display Plinth framed strictly OUTSIDE `bounds`.
 */
export function buildCollectorPlinth(materials, bounds = { minX: -18, maxX: 18, minZ: -18, maxZ: 18 }) {
  const bb = new BrickBuilder(materials, 'CollectorPlinth', { strict: false });
  const x0 = bounds.minX - 1;
  const x1 = bounds.maxX + 1;
  const z0 = bounds.minZ - 1;
  const z1 = bounds.maxZ + 1;

  bb.addBrick({ gx: x0 - 1, gy: -3, gz: z0 - 1, w: x1 - x0 + 2, d: z1 - z0 + 2, hPlates: 1, color: BRICK_COLORS.charcoal, studs: false });
  for (let x = x0; x < x1; x += 2) {
    const w = Math.min(2, x1 - x);
    const isCorner = x === x0 || x + w === x1;
    bb.addBrick({ gx: x, gy: -2, gz: z0, w, d: 1, hPlates: 1, color: BRICK_COLORS.black, studs: false });
    bb.addBrick({ gx: x, gy: -2, gz: z1 - 1, w, d: 1, hPlates: 1, color: BRICK_COLORS.black, studs: false });
    bb.addTile({ gx: x, gy: -1, gz: z0, w, d: 1, color: isCorner ? BRICK_COLORS.darkStone : BRICK_COLORS.black });
    bb.addTile({ gx: x, gy: -1, gz: z1 - 1, w, d: 1, color: isCorner ? BRICK_COLORS.darkStone : BRICK_COLORS.black });
  }
  for (let z = z0 + 1; z < z1 - 1; z += 2) {
    const d = Math.min(2, z1 - 1 - z);
    bb.addBrick({ gx: x0, gy: -2, gz: z, w: 1, d, hPlates: 1, color: BRICK_COLORS.black, studs: false });
    bb.addBrick({ gx: x1 - 1, gy: -2, gz: z, w: 1, d, hPlates: 1, color: BRICK_COLORS.black, studs: false });
    bb.addTile({ gx: x0, gy: -1, gz: z, w: 1, d, color: BRICK_COLORS.black });
    bb.addTile({ gx: x1 - 1, gy: -1, gz: z, w: 1, d, color: BRICK_COLORS.black });
  }
  return bb.build();
}

/**
 * Seamless Open Horizon rolling brick meadow strictly OUTSIDE `coreBounds`,
 * aligned flush at y = 0.0 (zero border curb!) and extending out to +-102 studs past fogFar!
 */
export function buildOpenHorizonBase(materials, coreBounds = { minX: -18, maxX: 18, minZ: -18, maxZ: 18 }, heightFn = null) {
  const bb = new BrickBuilder(materials, 'HorizonExtension', { strict: false });
  const getH = heightFn || ((gx, gz) => {
    const dx = gx < coreBounds.minX ? coreBounds.minX - gx : (gx >= coreBounds.maxX ? gx - (coreBounds.maxX - 1) : 0);
    const dz = gz < coreBounds.minZ ? coreBounds.minZ - gz : (gz >= coreBounds.maxZ ? gz - (coreBounds.maxZ - 1) : 0);
    if (Math.hypot(dx, dz) <= 3) return 0;
    const wave = Math.sin(gx * 0.08 + 1.1) * Math.cos(gz * 0.075 - 0.5) * 0.5 + 0.5;
    const rearBias = gz < coreBounds.minZ ? Math.max(0, coreBounds.minZ - gz) * 0.22 : 0;
    const sideBias = Math.max(0, Math.abs(gx) - (coreBounds.maxX + 4)) * 0.09;
    return Math.min(18, Math.round((rearBias + sideBias) * (0.45 + wave * 0.9)));
  });

  const step = 4;
  for (let gz = -102; gz < 90; gz += step) {
    for (let gx = -102; gx < 102; gx += step) {
      if (gx >= coreBounds.minX && gx < coreBounds.maxX && gz >= coreBounds.minZ && gz < coreBounds.maxZ) continue;
      const h = getH(gx + 2, gz + 2);
      const col = h > 11
        ? BRICK_COLORS.lime
        : h > 5
          ? BRICK_COLORS.olive
          : ((Math.abs(gx + gz) % 8 === 0) ? BRICK_COLORS.olive : BRICK_COLORS.meadow);
      bb.addBrick({ gx, gy: -2, gz, w: step, d: step, hPlates: Math.max(2, h + 2), color: col, studs: true, materialType: 'foliage' });
    }
  }
  return { bb, getH };
}

/**
 * Zero-Overlap Tapered Brick Rowboat (strict: true -> ZERO Z-fighting!).
 */
export function buildBobbingRowboat(materials, worldPos = [0, -0.02, 0], rotY = -0.42, scale = 0.84) {
  const bb = new BrickBuilder(materials, 'Rowboat', { strict: true });
  bb.addBrick({ gx: -1, gy: 0, gz: -1, w: 3, d: 2, hPlates: 1, color: BRICK_COLORS.darkBrown, studs: false, tag: 'boat_keel' });
  bb.addSlope({ gx: -2, gy: 0, gz: -1, w: 2, d: 1, hPlates: 2, dir: 3, color: BRICK_COLORS.cedarBrown, topStuds: false, tag: 'boat_bow' });
  bb.addSlope({ gx: 2, gy: 0, gz: -1, w: 2, d: 1, hPlates: 2, dir: 1, color: BRICK_COLORS.cedarBrown, topStuds: false, tag: 'boat_stern' });
  bb.addBrick({ gx: -1, gy: 1, gz: -1, w: 3, d: 1, hPlates: 1, color: BRICK_COLORS.cedarBrown, studs: false, tag: 'boat_side_n' });
  bb.addBrick({ gx: -1, gy: 1, gz: 0, w: 3, d: 1, hPlates: 1, color: BRICK_COLORS.cedarBrown, studs: false, tag: 'boat_side_s' });
  bb.addTile({ gx: 0, gy: 2, gz: -1, w: 1, d: 2, color: BRICK_COLORS.tan, tag: 'boat_bench' });
  bb.addFreeBox({ x: 0.4, y: 2.35 * PLATE_H, z: 0.55, w: 3, d: 1, hPlates: 1, color: BRICK_COLORS.warmWood, rotEuler: [0, 0.14, 0], scale: [1.05, 0.35, 0.16] });

  const boat = bb.build();
  boat.position.set(worldPos[0], worldPos[1], worldPos[2]);
  boat.rotation.y = rotY;
  boat.scale.setScalar(scale);
  return boat;
}

/**
 * Drifting Brick-Built Clouds high in the sky dome (deterministic update(t)).
 */
export function buildBrickClouds(materials, defs = null) {
  const cloudsGroup = new THREE.Group();
  cloudsGroup.name = 'BrickClouds';
  const list = defs || [
    { x: -20, y: 31, z: -28, s: 1.15, speed: 0.42 },
    { x:  16, y: 34, z: -32, s: 1.32, speed: 0.32 },
    { x:  -2, y: 36, z: -40, s: 1.05, speed: 0.38 },
  ];
  const entries = list.map((cd) => {
    const bb = new BrickBuilder(materials, 'Cloud', { strict: false });
    bb.addBrick({ gx: -3, gy: 0, gz: -1, w: 6, d: 2, hPlates: 2, color: BRICK_COLORS.whitePure, studs: false });
    bb.addBrick({ gx: -2, gy: 2, gz: -1, w: 4, d: 2, hPlates: 2, color: BRICK_COLORS.whitePure, studs: false });
    bb.addBrick({ gx: 0, gy: 4, gz: -1, w: 2, d: 2, hPlates: 1, color: BRICK_COLORS.whitePure, studs: false });
    const g = bb.build();
    g.position.set(cd.x, cd.y, cd.z);
    g.scale.setScalar(cd.s);
    g.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });
    cloudsGroup.add(g);
    return { mesh: g, baseX: cd.x, speed: cd.speed };
  });

  return {
    cloudsGroup,
    update(t) {
      for (const c of entries) {
        const span = 84;
        c.mesh.position.x = ((((c.baseX + t * c.speed) + span / 2) % span) + span) % span - span / 2;
      }
    },
  };
}
