// world_colliders.mjs — Pure Node.js Zero-WebGL 3D Collider Registry & BVH
// Extracts EXACT world-space OBBs & tilted tapered 3D cylinders (`yMin..yMax` + dynamic `visible(t)`)
// for ALL structures in `aura/arena_world.js` AND `aura/vault_world.js` using exact Three.js XYZ-Euler matrix math.

const { sin, cos, PI, abs, max, min, sqrt, hypot } = Math;

export const VAULT_Y = -105;
export const R_ARENA = 126;

// ============================================================================
// 1. EXACT THREE.JS-IDENTICAL 4x4 MATRIX & VECTOR MATH (ZERO EXTERNAL DEPS)
// ============================================================================

export function mat4Identity() {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

/**
 * Exact equivalent of Three.js:
 *   new THREE.Matrix4().compose(V3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, 'XYZ')), V3(...s))
 * Column-major 16-float layout matching THREE.Matrix4.elements.
 */
export function T4(p, r = [0, 0, 0], s = [1, 1, 1]) {
  const [rx, ry, rz] = r;
  const [sx, sy, sz] = s;
  const a = cos(rx), b = sin(rx);
  const c = cos(ry), d = sin(ry);
  const e = cos(rz), f = sin(rz);

  // R = Rx(rx) * Ry(ry) * Rz(rz)
  const r00 = c * e;
  const r10 = a * f + b * d * e;
  const r20 = b * f - a * d * e;

  const r01 = -c * f;
  const r11 = a * e - b * d * f;
  const r21 = b * e + a * d * f;

  const r02 = d;
  const r12 = -b * c;
  const r22 = a * c;

  return [
    r00 * sx, r10 * sx, r20 * sx, 0,
    r01 * sy, r11 * sy, r21 * sy, 0,
    r02 * sz, r12 * sz, r22 * sz, 0,
    p[0],     p[1],     p[2],     1,
  ];
}

export function mat4Mul(a, b) {
  const out = new Array(16);
  for (let col = 0; col < 4; col++) {
    const b0 = b[col * 4], b1 = b[col * 4 + 1], b2 = b[col * 4 + 2], b3 = b[col * 4 + 3];
    out[col * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
    out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
    out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

function norm3(v) {
  const l = hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

// ============================================================================
// 2. OBB & TAPERED 3D CYLINDER COLLIDER BUILDERS
// ============================================================================

export function makeOBBFromBox({
  id,
  world,
  category,
  parentM = mat4Identity(),
  localPos = [0, 0, 0],
  size,
  localRot = [0, 0, 0],
  visible = () => true,
  meta = {},
}) {
  const M = mat4Mul(parentM, T4(localPos, localRot));
  const ux = norm3([M[0], M[1], M[2]]);
  const uy = norm3([M[4], M[5], M[6]]);
  const uz = norm3([M[8], M[9], M[10]]);
  const sx = hypot(M[0], M[1], M[2]);
  const sy = hypot(M[4], M[5], M[6]);
  const sz = hypot(M[8], M[9], M[10]);

  const center = [M[12], M[13], M[14]];
  const half = [size[0] * 0.5 * sx, size[1] * 0.5 * sy, size[2] * 0.5 * sz];

  const ex = abs(ux[0]) * half[0] + abs(uy[0]) * half[1] + abs(uz[0]) * half[2];
  const ey = abs(ux[1]) * half[0] + abs(uy[1]) * half[1] + abs(uz[1]) * half[2];
  const ez = abs(ux[2]) * half[0] + abs(uy[2]) * half[1] + abs(uz[2]) * half[2];

  const aabb = {
    min: [center[0] - ex, center[1] - ey, center[2] - ez],
    max: [center[0] + ex, center[1] + ey, center[2] + ez],
  };

  return {
    id,
    type: "obb",
    world,
    category,
    center,
    axes: [ux, uy, uz],
    half,
    aabb,
    yMin: aabb.min[1],
    yMax: aabb.max[1],
    visible,
    dynamic: false,
    meta,
  };
}

export function makeCylinderCollider({
  id,
  world,
  category,
  parentM = mat4Identity(),
  localPos = [0, 0, 0],
  rTop,
  rBot,
  height,
  localRot = [0, 0, 0],
  visible = () => true,
  meta = {},
}) {
  const M = mat4Mul(parentM, T4(localPos, localRot));
  const ux = norm3([M[0], M[1], M[2]]);
  const uy = norm3([M[4], M[5], M[6]]);
  const uz = norm3([M[8], M[9], M[10]]);
  const center = [M[12], M[13], M[14]];
  const halfH = height * 0.5;
  const maxR = max(rTop, rBot);

  // Exact bounding box of a tilted tapered cylinder: union of top disk (rTop) & bottom disk (rBot)
  const topC = [center[0] + uy[0] * halfH, center[1] + uy[1] * halfH, center[2] + uy[2] * halfH];
  const botC = [center[0] - uy[0] * halfH, center[1] - uy[1] * halfH, center[2] - uy[2] * halfH];

  // Radial extent along each world axis i is r * sqrt(1 - uy[i]^2)
  const rx = sqrt(max(0, 1 - uy[0] * uy[0]));
  const ry = sqrt(max(0, 1 - uy[1] * uy[1]));
  const rz = sqrt(max(0, 1 - uy[2] * uy[2]));

  const minX = min(topC[0] - rTop * rx, botC[0] - rBot * rx);
  const maxX = max(topC[0] + rTop * rx, botC[0] + rBot * rx);
  const minY = min(topC[1] - rTop * ry, botC[1] - rBot * ry);
  const maxY = max(topC[1] + rTop * ry, botC[1] + rBot * ry);
  const minZ = min(topC[2] - rTop * rz, botC[2] - rBot * rz);
  const maxZ = max(topC[2] + rTop * rz, botC[2] + rBot * rz);

  const aabb = { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] };

  return {
    id,
    type: "cylinder",
    world,
    category,
    center,
    axes: [ux, uy, uz], // uy is the cylinder axis (+halfH -> top, -halfH -> bottom)
    axis: uy,
    halfH,
    height,
    rTop,
    rBot,
    maxR,
    aabb,
    yMin: minY,
    yMax: maxY,
    visible,
    dynamic: false,
    meta,
  };
}

// ============================================================================
// 3. EXACT WORLD EXTRACTORS (`aura/arena_world.js` & `aura/vault_world.js`)
// ============================================================================

/** Default Forbidden Beast visibility predicates matching `aura/film_forbidden_beast.js:175-183` */
export function isForbiddenInVault(t) {
  const isRoarFlash = t >= 58.68 && t < 60.15;
  return (t >= 37.44 && t < 45.64) || isRoarFlash || t >= 80.20;
}

export function defaultArenaVisible(t) {
  return !isForbiddenInVault(t) || t >= 79.10;
}

export function defaultVaultVisible(t) {
  return isForbiddenInVault(t) || t >= 23.0;
}

/**
 * Extracts ALL structures from `aura/arena_world.js`:
 *  - 24 parapet walls (23 curved retaining walls + South Gate Archway piers & lintel at i=6)
 *  - 24 outer colonnade pillars (`r = 158`, `y = 0..58`)
 *  - 4 Royal Pavilion columns (+ dais & canopy roof)
 *  - 14 collapsible columns (with dynamic `evaluateAt(t, st)` matching `setCollapse(k)`!)
 *  - 8 ramp pillars (`gz = 146,168,190,212`, `s = ±1`) + 2 gate wing towers
 */
export function buildArenaColliders({ visible = defaultArenaVisible } = {}) {
  const colliders = [];
  const N_SEG = 24;
  const segW = (2 * PI * (R_ARENA + 8)) / N_SEG + 2.2;
  const I4 = mat4Identity();

  // ---- 1. 24 PARAPET WALLS & 24 OUTER COLONNADE PILLARS (arena_world.js:124-169) ----
  for (let i = 0; i < N_SEG; i++) {
    const a = (i / N_SEG) * PI * 2;
    const ca = cos(a);
    const sa = sin(a);
    const isGateSide = abs(a - PI * 0.5) < 0.26; // i === 6, z ≈ +126
    const segM = T4([ca * R_ARENA, 0, sa * R_ARENA], [0, -a - PI / 2, 0]);

    if (!isGateSide) {
      // Main retaining parapet wall + capstone (`y = 0..14.0`, `zLocal = 4.5`)
      colliders.push(
        makeOBBFromBox({
          id: `arena_parapet_${i}`,
          world: "arena",
          category: "arena_parapet",
          parentM: segM,
          localPos: [0, 7.0, 4.5],
          size: [segW, 14.0, 7.5],
          visible,
          meta: { segIndex: i, parapetBay: i, angleRad: a },
        })
      );
    } else {
      // South Gate Archway (bay 6): twin monumental piers + high arch lintel (archway opening preserved!)
      for (const s of [-1, 1]) {
        colliders.push(
          makeOBBFromBox({
            id: `arena_parapet_${i}_${s < 0 ? "left" : "right"}_pier`,
            world: "arena",
            category: "arena_parapet",
            parentM: segM,
            localPos: [s * (segW * 0.38), 16.0, 5.0],
            size: [segW * 0.30, 32.0, 11.0],
            visible,
            meta: { segIndex: i, parapetBay: i, gatePart: s < 0 ? "left_pier" : "right_pier" },
          })
        );
      }
      colliders.push(
        makeOBBFromBox({
          id: `arena_parapet_${i}_lintel`,
          world: "arena",
          category: "arena_parapet",
          parentM: segM,
          localPos: [0, 30.5, 5.0],
          size: [segW * 1.16, 9.5, 12.5],
          visible,
          meta: { segIndex: i, parapetBay: i, gatePart: "lintel" },
        })
      );
    }

    // Towering Outer Colosseum Colonnade Pillar (`r = 158`, `y = 0..58`)
    const pM = T4([ca * (R_ARENA + 32), 0, sa * (R_ARENA + 32)], [0, -a - PI / 2, 0]);
    colliders.push(
      makeOBBFromBox({
        id: `arena_colonnade_${i}`,
        world: "arena",
        category: "arena_colonnade",
        parentM: pM,
        localPos: [-segW * 0.52, 29.0, 0],
        size: [5.8, 58.0, 6.4],
        visible,
        meta: { segIndex: i, angleRad: a },
      })
    );
  }

  // ---- 2. 4 ROYAL PAVILION COLUMNS + DAIS & CANOPY (arena_world.js:186-215) ----
  const rM = T4([0, 0, -118]);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      colliders.push(
        makeCylinderCollider({
          id: `royal_column_${sx < 0 ? "L" : "R"}_${sz < 0 ? "B" : "F"}`,
          world: "arena",
          category: "royal_pavilion_column",
          parentM: rM,
          localPos: [sx * 14.5, 31.5, 4.0 + sz * 9.0],
          rTop: 1.4,
          rBot: 1.65,
          height: 26.0,
          visible,
          meta: { sx, sz },
        })
      );
    }
  }
  colliders.push(
    makeOBBFromBox({
      id: "royal_pavilion_dais",
      world: "arena",
      category: "royal_pavilion_structure",
      parentM: rM,
      localPos: [0, 9.0, 4.0],
      size: [34.0, 18.0, 22.0],
      visible,
      meta: { supportFor: ["elderKing"] },
    }),
    makeOBBFromBox({
      id: "royal_pavilion_canopy",
      world: "arena",
      category: "royal_pavilion_structure",
      parentM: rM,
      localPos: [0, 46.2, 4.0],
      size: [36.0, 3.4, 24.0],
      visible,
    })
  );

  // ---- 3. 8 RAMP PILLARS + 2 GATE WING TOWERS (arena_world.js:221-244) ----
  for (const gz of [146, 168, 190, 212]) {
    for (const s of [-1, 1]) {
      const px = s * 20;
      colliders.push(
        makeOBBFromBox({
          id: `ramp_pillar_${s < 0 ? "L" : "R"}_${gz}`,
          world: "arena",
          category: "arena_ramp_pillar",
          parentM: I4,
          localPos: [px, 14.7, gz],
          size: [4.8, 29.4, 4.8],
          visible,
          meta: { side: s, gz },
        })
      );
    }
  }
  for (const s of [-1, 1]) {
    colliders.push(
      makeOBBFromBox({
        id: `arena_gate_tower_${s < 0 ? "L" : "R"}`,
        world: "arena",
        category: "arena_gate_tower",
        parentM: I4,
        localPos: [s * 42, 30.0, 134.0],
        size: [22.0, 60.0, 22.0],
        visible,
      })
    );
  }

  // ---- 4. 14 COLLAPSIBLE COLUMNS (arena_world.js:250-266, setCollapse:354-362) ----
  for (let i = 0; i < 14; i++) {
    const a = -PI * 0.85 + (i / 13) * PI * 1.7;
    const r = R_ARENA + 4;
    const base = [cos(a) * r, 32 + (i % 3) * 8, sin(a) * r];
    const inward = [-cos(a), 0, -sin(a)];
    const seed = i * 1.73 + 0.5;
    const h = 12.0 + (i % 4) * 3;
    const size = [5.8, h, 5.8];

    const col = makeOBBFromBox({
      id: `arena_collapsible_${i}`,
      world: "arena",
      category: "arena_collapsible",
      parentM: I4,
      localPos: base,
      size,
      visible,
      meta: { index: i, base, inward, seed, size },
    });
    col.dynamic = true;
    col.evaluateAt = (_t, st) => {
      const k = st?.collapse ?? 0;
      if (k <= 1e-4) return col;
      const u = max(0, min(1, k * 1.35 - (seed % 0.35)));
      const drop = u * u * 38.0;
      const pushIn = u * 16.0;
      const pos = [base[0] + inward[0] * pushIn, max(4.0, base[1] - drop), base[2] + inward[2] * pushIn];
      const rot = [u * 0.85 * sin(seed), u * 0.5 * cos(seed), u * 1.15 * cos(seed * 2)];
      return makeOBBFromBox({
        id: col.id,
        world: "arena",
        category: "arena_collapsible",
        parentM: I4,
        localPos: pos,
        size,
        localRot: rot,
        visible,
        meta: col.meta,
      });
    };
    colliders.push(col);
  }

  return colliders;
}

/**
 * Extracts ALL structures from `aura/vault_world.js`:
 *  - All 16 obsidian monolith walls (`vault_wall_0..15`) with exact `yTop = VAULT_Y + 0.95*h` AND exact tilted OBB `yMax`
 *  - All inner obsidian cathedral pillars (`vault_pillar_*`) supporting `v2` (production), `v1` (shipped v1 with `vault_pillar_6`), or `r1` (all 8)
 *  - Monumental Obsidian Sovereign Throne (seat, backrest, twin armrests, and all 7 jagged crown spires `vault_throne_spire_-3..3`)
 */
export function buildVaultColliders({
  vaultY = VAULT_Y,
  vaultWallMaxH = Infinity,
  vaultPillarMaxH = Infinity,
  vaultVersion = "v2", // "v2" = !(sin(a) > 0.25), "v1" = !(sin(a) > 0.85), "r1" = all 8
  visible = defaultVaultVisible,
} = {}) {
  const colliders = [];
  const rootM = T4([0, vaultY, 0]);
  const I4 = mat4Identity();

  // ---- 1. ALL 16 MONOLITH WALLS + INNER PILLARS (vault_world.js:38-50) ----
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * PI * 2;
    const r = 88 + (i % 3) * 8;
    const rawH = 115 + (i % 4) * 14;
    const h = min(rawH, vaultWallMaxH);
    const tiltZ = i % 2 ? 0.08 : -0.06;
    const yTopNominal = vaultY + 0.95 * h; // exact analytical top: yCenter(vaultY + 0.45*h) + 0.50*h

    const pm = mat4Mul(rootM, T4([cos(a) * r, h * 0.45, sin(a) * r], [0, -a, tiltZ]));
    colliders.push(
      makeOBBFromBox({
        id: `vault_wall_${i}`,
        world: "vault",
        category: "vault_wall",
        parentM: pm,
        localPos: [0, 0, 0],
        size: [34.0, h, 20.0],
        visible,
        meta: {
          index: i,
          angleRad: a,
          radius: r,
          rawH,
          h,
          tiltZ,
          yTop: +yTopNominal.toFixed(3),
          sourceLine: "aura/vault_world.js:38-42",
        },
      })
    );

    // Inner obsidian cathedral pillars (`vault_world.js:44-49`)
    const skipArc =
      vaultVersion === "v2"
        ? sin(a) > 0.25
        : vaultVersion === "v1"
          ? sin(a) > 0.85 // v1 only removed i=4 (+Z axis), leaving i=2 & i=6 (`vault_pillar_6`!)
          : false;
    if (i % 2 === 0 && !skipArc) {
      const ir = 54 + (i % 4) * 4;
      const rawIH = 86 + (i % 3) * 12;
      const ih = min(rawIH, vaultPillarMaxH);
      const yTopPillar = vaultY + ih;
      colliders.push(
        makeCylinderCollider({
          id: `vault_pillar_${i}`,
          world: "vault",
          category: "vault_pillar",
          parentM: rootM,
          localPos: [cos(a) * ir, ih * 0.5, sin(a) * ir],
          rTop: 3.2,
          rBot: 6.4,
          height: ih,
          localRot: [0, a, 0.05 * sin(i)],
          visible,
          meta: {
            index: i,
            angleRad: a,
            radius: ir,
            rawIH,
            ih,
            yTop: +yTopPillar.toFixed(3),
            vaultVersion,
            sourceLine: "aura/vault_world.js:44-49",
          },
        })
      );
    }
  }

  // ---- 2. MONUMENTAL OBSIDIAN THRONE & 7 CROWN SPIRES (vault_world.js:61-95) ----
  const thrM = mat4Mul(rootM, T4([0, 2.0, -20.0]));

  colliders.push(
    makeOBBFromBox({
      id: "vault_throne_seat",
      world: "vault",
      category: "vault_throne",
      parentM: thrM,
      localPos: [0, 12.6, -1.5],
      size: [26.0, 8.2, 18.0],
      visible,
      meta: { supportFor: ["monsterKing"], sourceLine: "aura/vault_world.js:70" },
    }),
    makeOBBFromBox({
      id: "vault_throne_backrest",
      world: "vault",
      category: "vault_throne",
      parentM: thrM,
      localPos: [0, 34.0, -9.8],
      size: [26.0, 40.0, 4.5],
      visible,
      meta: { sourceLine: "aura/vault_world.js:73" },
    })
  );

  for (const s of [-1, 1]) {
    colliders.push(
      makeOBBFromBox({
        id: `vault_throne_arm_${s < 0 ? "L" : "R"}`,
        world: "vault",
        category: "vault_throne",
        parentM: thrM,
        localPos: [s * 14.5, 19.5, 0.5],
        size: [4.2, 12.5, 20.5],
        visible,
        meta: { sourceLine: "aura/vault_world.js:90" },
      })
    );
  }

  // 7 Colossal Jagged Obsidian Crown Spires (`i = -3..3`; `i = 0` is the central throne spire!)
  for (let i = -3; i <= 3; i++) {
    const h = 24.0 - abs(i) * 3.2;
    const x = i * 4.4;
    const ang = -i * 0.16;
    const rBot = 2.6 - abs(i) * 0.25;
    colliders.push(
      makeCylinderCollider({
        id: i === 0 ? "vault_throne_spire" : `vault_throne_spire_${i > 0 ? "R" + i : "L" + abs(i)}`,
        world: "vault",
        category: "vault_throne_spire",
        parentM: thrM,
        localPos: [x, 52.0 + h * 0.38 - abs(i) * 2.2, -9.5],
        rTop: 0.05,
        rBot,
        height: h,
        localRot: [-0.15, 0, ang],
        visible,
        meta: { spireIndex: i, sourceLine: "aura/vault_world.js:79-86" },
      })
    );
  }

  return colliders;
}

// ============================================================================
// 4. EXACT 3D PRIMITIVE INTERSECTION & PENETRATION KERNELS
// ============================================================================

/**
 * Signed distance from 3D point `pt` to an OBB or tapered 3D cylinder.
 * Returns `{ inside, dist, penetration, closestPoint }`:
 *  - When `pt` is INSIDE the solid: `dist = 0`, `penetration > 0` (exact depth to nearest surface).
 *  - When `pt` is OUTSIDE the solid: `dist > 0`, `penetration = -dist`.
 */
export function pointVsCollider(pt, col) {
  const dx = pt[0] - col.center[0];
  const dy = pt[1] - col.center[1];
  const dz = pt[2] - col.center[2];
  const [ux, uy, uz] = col.axes;

  if (col.type === "obb") {
    const lx = dx * ux[0] + dy * ux[1] + dz * ux[2];
    const ly = dx * uy[0] + dy * uy[1] + dz * uy[2];
    const lz = dx * uz[0] + dy * uz[1] + dz * uz[2];
    const [hx, hy, hz] = col.half;

    const ox = abs(lx) - hx;
    const oy = abs(ly) - hy;
    const oz = abs(lz) - hz;

    if (ox <= 0 && oy <= 0 && oz <= 0) {
      // Strictly inside OBB: penetration is minimum distance to any face!
      const pen = min(-ox, -oy, -oz);
      return { inside: true, dist: 0, penetration: pen };
    }
    const qx = max(ox, 0), qy = max(oy, 0), qz = max(oz, 0);
    const dist = hypot(qx, qy, qz);
    return { inside: false, dist, penetration: -dist };
  }

  // Tilted tapered cylinder (cone frustum): local Y along `col.axis` in [-halfH, +halfH]
  const ly = dx * uy[0] + dy * uy[1] + dz * uy[2];
  const px = dx - uy[0] * ly;
  const py = dy - uy[1] * ly;
  const pz = dz - uy[2] * ly;
  const radDist = hypot(px, py, pz);

  const u = max(0, min(1, (ly + col.halfH) / max(1e-6, col.height)));
  const rAtY = col.rBot + (col.rTop - col.rBot) * u;
  const axialOut = abs(ly) - col.halfH;
  const radialOut = radDist - rAtY;

  if (axialOut <= 0 && radialOut <= 0) {
    const pen = min(-axialOut, -radialOut);
    return { inside: true, dist: 0, penetration: pen };
  }
  const dist = hypot(max(radialOut, 0), max(axialOut, 0));
  return { inside: false, dist, penetration: -dist };
}

/**
 * Sphere `(center, radius)` vs OBB or tapered 3D cylinder.
 * Returns `{ hit, insideCenter, dist, penetration }` where `penetration = radius + signedDepth > 0` on overlap.
 */
export function sphereVsCollider(center, radius, col) {
  // Fast AABB reject
  const b = col.aabb;
  if (
    center[0] + radius < b.min[0] || center[0] - radius > b.max[0] ||
    center[1] + radius < b.min[1] || center[1] - radius > b.max[1] ||
    center[2] + radius < b.min[2] || center[2] - radius > b.max[2]
  ) {
    return { hit: false, insideCenter: false, dist: Infinity, penetration: -Infinity };
  }
  const res = pointVsCollider(center, col);
  if (res.inside) {
    return { hit: true, insideCenter: true, dist: 0, penetration: res.penetration + radius, centerDepth: res.penetration };
  }
  if (res.dist < radius) {
    return { hit: true, insideCenter: false, dist: res.dist, penetration: radius - res.dist, centerDepth: 0 };
  }
  return { hit: false, insideCenter: false, dist: res.dist, penetration: radius - res.dist, centerDepth: 0 };
}

/**
 * Exact 3D Segment `P(u) = A + u * (B - A)` (`u ∈ [uMin, uMax]`) vs OBB or tapered 3D cylinder.
 * Uses Kay-Kajiya slab clipping in local space for OBBs, and exact quadratic frustum + cap clipping for cylinders.
 */
export function segmentVsCollider(a, b, col, { uMin = 0.005, uMax = 0.995, inflate = 0 } = {}) {
  const dir = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const segLen = hypot(dir[0], dir[1], dir[2]);
  if (segLen < 1e-6) return null;

  // Fast AABB slab test first
  let t0 = uMin, t1 = uMax;
  for (let k = 0; k < 3; k++) {
    const mn = col.aabb.min[k] - inflate;
    const mx = col.aabb.max[k] + inflate;
    if (abs(dir[k]) < 1e-10) {
      if (a[k] < mn || a[k] > mx) return null;
    } else {
      const inv = 1 / dir[k];
      let s0 = (mn - a[k]) * inv;
      let s1 = (mx - a[k]) * inv;
      if (s0 > s1) { const tmp = s0; s0 = s1; s1 = tmp; }
      t0 = max(t0, s0);
      t1 = min(t1, s1);
      if (t0 > t1) return null;
    }
  }

  const oc = [a[0] - col.center[0], a[1] - col.center[1], a[2] - col.center[2]];
  const [ux, uy, uz] = col.axes;

  // Transform ray into collider local frame
  const ox = dot3(oc, ux), oy = dot3(oc, uy), oz = dot3(oc, uz);
  const dx = dot3(dir, ux), dy = dot3(dir, uy), dz = dot3(dir, uz);

  if (col.type === "obb") {
    let sMin = uMin, sMax = uMax;
    const oArr = [ox, oy, oz], dArr = [dx, dy, dz];
    for (let k = 0; k < 3; k++) {
      const h = col.half[k] + inflate;
      if (abs(dArr[k]) < 1e-10) {
        if (oArr[k] < -h || oArr[k] > h) return null;
      } else {
        const inv = 1 / dArr[k];
        let k0 = (-h - oArr[k]) * inv;
        let k1 = (h - oArr[k]) * inv;
        if (k0 > k1) { const tmp = k0; k0 = k1; k1 = tmp; }
        sMin = max(sMin, k0);
        sMax = min(sMax, k1);
        if (sMin > sMax) return null;
      }
    }
    const uHit = sMin;
    const hitPt = [a[0] + dir[0] * uHit, a[1] + dir[1] * uHit, a[2] + dir[2] * uHit];
    return {
      hit: true,
      u: uHit,
      uExit: sMax,
      dist: uHit * segLen,
      thickness: (sMax - sMin) * segLen,
      point: hitPt,
    };
  }

  // Exact ray vs tapered cylinder (local Y ∈ [-halfH, +halfH], r(y) = rMid + slope * y)
  const hH = col.halfH + inflate;
  let yMinU = uMin, yMaxU = uMax;
  if (abs(dy) < 1e-10) {
    if (oy < -hH || oy > hH) return null;
  } else {
    const inv = 1 / dy;
    let k0 = (-hH - oy) * inv;
    let k1 = (hH - oy) * inv;
    if (k0 > k1) { const tmp = k0; k0 = k1; k1 = tmp; }
    yMinU = max(yMinU, k0);
    yMaxU = min(yMaxU, k1);
    if (yMinU > yMaxU) return null;
  }

  const r0 = (col.rBot + col.rTop) * 0.5 + inflate;
  const slope = (col.rTop - col.rBot) / max(1e-6, col.height);
  // Solve: (ox + u*dx)^2 + (oz + u*dz)^2 <= (r0 + slope*(oy + u*dy))^2
  const rBase = r0 + slope * oy;
  const rStep = slope * dy;
  const A = dx * dx + dz * dz - rStep * rStep;
  const B = 2 * (ox * dx + oz * dz - rBase * rStep);
  const C = ox * ox + oz * oz - rBase * rBase;

  let hitEnter = null, hitExit = null;
  if (abs(A) < 1e-10) {
    if (abs(B) < 1e-10) {
      if (C <= 0) { hitEnter = yMinU; hitExit = yMaxU; }
      else return null;
    } else {
      const root = -C / B;
      if (B < 0) { hitEnter = max(yMinU, root); hitExit = yMaxU; }
      else { hitEnter = yMinU; hitExit = min(yMaxU, root); }
    }
  } else {
    const disc = B * B - 4 * A * C;
    if (disc < 0) {
      if (A < 0) { hitEnter = yMinU; hitExit = yMaxU; }
      else return null;
    } else {
      const sq = sqrt(disc);
      const r1 = (-B - sq) / (2 * A);
      const r2 = (-B + sq) / (2 * A);
      const lo = min(r1, r2), hi = max(r1, r2);
      if (A > 0) {
        hitEnter = max(yMinU, lo);
        hitExit = min(yMaxU, hi);
      } else {
        // Ray goes outside-inside-outside of double cone; check two half-intervals clipped to [yMinU, yMaxU]
        if (yMinU <= lo) { hitEnter = yMinU; hitExit = min(yMaxU, lo); }
        else if (hi <= yMaxU) { hitEnter = max(yMinU, hi); hitExit = yMaxU; }
        else return null;
      }
    }
  }

  if (hitEnter === null || hitEnter > hitExit) return null;
  // Verify radius is positive at hit midpoint
  const uMid = (hitEnter + hitExit) * 0.5;
  if (rBase + rStep * uMid < 0) return null;

  const hitPt = [a[0] + dir[0] * hitEnter, a[1] + dir[1] * hitEnter, a[2] + dir[2] * hitEnter];
  return {
    hit: true,
    u: hitEnter,
    uExit: hitExit,
    dist: hitEnter * segLen,
    thickness: (hitExit - hitEnter) * segLen,
    point: hitPt,
  };
}

// ============================================================================
// 5. FAST 3D BVH (BOUNDING VOLUME HIERARCHY) FOR O(log N) QUERIES
// ============================================================================

function mergeAABB(list) {
  let mn0 = Infinity, mn1 = Infinity, mn2 = Infinity;
  let mx0 = -Infinity, mx1 = -Infinity, mx2 = -Infinity;
  for (let i = 0; i < list.length; i++) {
    const b = list[i].aabb;
    if (b.min[0] < mn0) mn0 = b.min[0];
    if (b.min[1] < mn1) mn1 = b.min[1];
    if (b.min[2] < mn2) mn2 = b.min[2];
    if (b.max[0] > mx0) mx0 = b.max[0];
    if (b.max[1] > mx1) mx1 = b.max[1];
    if (b.max[2] > mx2) mx2 = b.max[2];
  }
  return { min: [mn0, mn1, mn2], max: [mx0, mx1, mx2] };
}

export function buildBVH(items, leafSize = 4) {
  if (!items.length) return null;
  const aabb = mergeAABB(items);
  if (items.length <= leafSize) {
    return { aabb, leaf: true, items };
  }
  const ex = aabb.max[0] - aabb.min[0];
  const ey = aabb.max[1] - aabb.min[1];
  const ez = aabb.max[2] - aabb.min[2];
  const axis = ex >= ey && ex >= ez ? 0 : ey >= ez ? 1 : 2;

  const sorted = items.slice().sort((p, q) => p.center[axis] - q.center[axis]);
  const mid = sorted.length >> 1;
  return {
    aabb,
    leaf: false,
    left: buildBVH(sorted.slice(0, mid), leafSize),
    right: buildBVH(sorted.slice(mid), leafSize),
  };
}

function aabbIntersectsSphere(b, c, r) {
  return !(
    c[0] + r < b.min[0] || c[0] - r > b.max[0] ||
    c[1] + r < b.min[1] || c[1] - r > b.max[1] ||
    c[2] + r < b.min[2] || c[2] - r > b.max[2]
  );
}

function aabbIntersectsSegment(b, a, dir, uMin, uMax, inflate) {
  let t0 = uMin, t1 = uMax;
  for (let k = 0; k < 3; k++) {
    const mn = b.min[k] - inflate;
    const mx = b.max[k] + inflate;
    if (abs(dir[k]) < 1e-10) {
      if (a[k] < mn || a[k] > mx) return false;
    } else {
      const inv = 1 / dir[k];
      let s0 = (mn - a[k]) * inv;
      let s1 = (mx - a[k]) * inv;
      if (s0 > s1) { const tmp = s0; s0 = s1; s1 = tmp; }
      t0 = max(t0, s0);
      t1 = min(t1, s1);
      if (t0 > t1) return false;
    }
  }
  return true;
}

// ============================================================================
// 6. UNIFIED WORLD COLLIDER REGISTRY
// ============================================================================

export function createWorldColliderRegistry({
  includeArena = true,
  includeVault = true,
  vaultY = VAULT_Y,
  vaultWallMaxH = Infinity,
  vaultPillarMaxH = Infinity,
  vaultVersion = "v2",
  arenaVisible = defaultArenaVisible,
  vaultVisible = defaultVaultVisible,
  extraColliders = [],
} = {}) {
  const all = [];
  if (includeArena) all.push(...buildArenaColliders({ visible: arenaVisible }));
  if (includeVault) {
    all.push(
      ...buildVaultColliders({
        vaultY,
        vaultWallMaxH,
        vaultPillarMaxH,
        vaultVersion,
        visible: vaultVisible,
      })
    );
  }
  if (extraColliders.length) all.push(...extraColliders);

  const staticColliders = all.filter((c) => !c.dynamic);
  const dynamicColliders = all.filter((c) => c.dynamic);
  const staticBVH = buildBVH(staticColliders, 4);

  function getStats() {
    const byCategory = {};
    const byWorld = {};
    const parapetBays = new Set();
    for (const c of all) {
      byCategory[c.category] = (byCategory[c.category] || 0) + 1;
      byWorld[c.world] = (byWorld[c.world] || 0) + 1;
      if (c.category === "arena_parapet" && c.meta?.parapetBay !== undefined) {
        parapetBays.add(c.meta.parapetBay);
      }
    }
    return {
      total: all.length,
      staticCount: staticColliders.length,
      dynamicCount: dynamicColliders.length,
      parapetBays: parapetBays.size,
      byWorld,
      byCategory,
    };
  }

  function querySphere(center, radius, t, worldState = null, { ignoreIds = null, ignoreSupportFor = null } = {}) {
    const hits = [];
    const testOne = (col) => {
      if (!col.visible(t, worldState)) return;
      if (ignoreIds && ignoreIds.has(col.id)) return;
      if (ignoreSupportFor && col.meta?.supportFor?.includes(ignoreSupportFor)) return;
      const res = sphereVsCollider(center, radius, col);
      if (res.hit) {
        hits.push({ collider: col, ...res });
      }
    };

    if (staticBVH) {
      const stack = [staticBVH];
      while (stack.length) {
        const node = stack.pop();
        if (!aabbIntersectsSphere(node.aabb, center, radius)) continue;
        if (node.leaf) {
          for (let i = 0; i < node.items.length; i++) testOne(node.items[i]);
        } else {
          if (node.left) stack.push(node.left);
          if (node.right) stack.push(node.right);
        }
      }
    }

    for (let i = 0; i < dynamicColliders.length; i++) {
      const dyn = dynamicColliders[i];
      if (!dyn.visible(t, worldState)) continue;
      const inst = dyn.evaluateAt ? dyn.evaluateAt(t, worldState) : dyn;
      testOne(inst);
    }
    return hits;
  }

  function querySegment(a, b, t, worldState = null, { uMin = 0.005, uMax = 0.995, inflate = 0, ignoreIds = null, ignoreSupportFor = null } = {}) {
    const dir = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const hits = [];

    const testOne = (col) => {
      if (!col.visible(t, worldState)) return;
      if (ignoreIds && ignoreIds.has(col.id)) return;
      if (ignoreSupportFor && col.meta?.supportFor?.includes(ignoreSupportFor)) return;
      const res = segmentVsCollider(a, b, col, { uMin, uMax, inflate });
      if (res) {
        hits.push({ collider: col, ...res });
      }
    };

    if (staticBVH) {
      const stack = [staticBVH];
      while (stack.length) {
        const node = stack.pop();
        if (!aabbIntersectsSegment(node.aabb, a, dir, uMin, uMax, inflate)) continue;
        if (node.leaf) {
          for (let i = 0; i < node.items.length; i++) testOne(node.items[i]);
        } else {
          if (node.left) stack.push(node.left);
          if (node.right) stack.push(node.right);
        }
      }
    }

    for (let i = 0; i < dynamicColliders.length; i++) {
      const dyn = dynamicColliders[i];
      if (!dyn.visible(t, worldState)) continue;
      const inst = dyn.evaluateAt ? dyn.evaluateAt(t, worldState) : dyn;
      testOne(inst);
    }

    hits.sort((x, y) => x.u - y.u);
    return hits;
  }

  /**
   * Cross-world vertical leak detector: checks ALL Vault colliders whose `yMax > maxAllowedVaultY`
   * at any time where BOTH `arena` and `vault` are visible simultaneously.
   */
  function findCrossWorldLeaks(t, worldState = null, { maxAllowedVaultY = -10.0 } = {}) {
    if (!arenaVisible(t, worldState) || !vaultVisible(t, worldState)) return [];
    const leaks = [];
    for (let i = 0; i < all.length; i++) {
      const col = all[i];
      if (col.world !== "vault") continue;
      if (!col.visible(t, worldState)) continue;
      const inst = col.dynamic && col.evaluateAt ? col.evaluateAt(t, worldState) : col;
      if (inst.yMax > maxAllowedVaultY) {
        leaks.push({
          collider: inst,
          yMaxExact: +inst.yMax.toFixed(3),
          yTopNominal: inst.meta?.yTop ?? +inst.yMax.toFixed(3),
          breachAboveLimit: +(inst.yMax - maxAllowedVaultY).toFixed(3),
          protrusionAboveArenaFloor: +(inst.yMax > 0 ? inst.yMax : 0).toFixed(3),
        });
      }
    }
    return leaks;
  }

  return {
    all,
    staticColliders,
    dynamicColliders,
    staticBVH,
    arenaVisible,
    vaultVisible,
    getStats,
    querySphere,
    querySegment,
    findCrossWorldLeaks,
  };
}
