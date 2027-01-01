// grand_plaza_world.js — Spacious Monumental True-Scale 360° Fantasy Battle Plaza for Aura Cinema WebGL2
// True Human-to-Architecture Scale (`Hero = 13.5u ≈ 1.75m` -> `1m ≈ 7.7u`):
//   - Clear open battle plaza width: 84u (`x = ±42`) so Hero, Wolf, Colossal Dragon & 360° cameras have vast breathing room!
//   - Towering 3-to-4-story stone & timber guildhalls (`h = 56–76u`, total w/ roofs `80–106u` = 5x–7x Hero height!) with 17u-tall doors!
//   - Monumental Citadel Gate far downrange (`z = -125`, `76u` tall, `52u` wide opening) framing the epic horizon without colliding with action!
import { THREE, M, grp, reseed } from "./gl.js";
import { merge } from "./chars.js";
import { T4 } from "./world.js";
import { townMat } from "./town.js";

const { sin, cos, PI, atan2, hypot } = Math;

export function buildGrandPlaza() {
  reseed(909);
  const L = [];
  const obstacles = [];

  const pushGeo = (g, M4, col) => L.push([g, M4, col]);
  const addBox = (baseM, p, s, col, r = [0, 0, 0]) =>
    pushGeo(new THREE.BoxGeometry(s[0], s[1], s[2]), baseM.clone().multiply(T4(p, r)), col);
  const addCyl = (baseM, p, rt, rb, h, col, seg = 10, r = [0, 0, 0]) =>
    pushGeo(new THREE.CylinderGeometry(rt, rb, h, seg), baseM.clone().multiply(T4(p, r)), col);

  const TIMBER = [0.11, 0.055, 0.028, 1];
  const DARK_WOOD = [0.16, 0.08, 0.036, 1];
  const STONE = [0.35, 0.32, 0.29, 5];
  const DARK_STONE = [0.22, 0.21, 0.20, 5];
  const PLAZA_STONE = [0.30, 0.28, 0.26, 5];
  const IRON = [0.05, 0.055, 0.065, 3];
  const GOLD_GLOW = [0.95, 0.62, 0.22, 4];
  const FIRE_GLOW = [1.15, 0.48, 0.12, 4];
  const BANNER_RED = [0.46, 0.07, 0.06, 2];
  const BANNER_GOLD = [0.82, 0.58, 0.18, 2];

  // =========================================================================
  // 1. GRAND COBBLESTONE PLAZA PAVING CURBS & WIDE PROMENADE (`x = ±42`)
  // =========================================================================
  const rootM = T4([0, 0, 0]);
  // Low stone promenade curbs flanking the wide 84u battle square
  for (const sx of [-1, 1]) {
    addBox(rootM, [sx * 43.0, 0.6, -32], [4.5, 1.2, 220], DARK_STONE);
    addBox(rootM, [sx * 47.0, 1.1, -32], [6.0, 2.2, 220], PLAZA_STONE);
  }
  // Subtle monumental floor inlay ring in the battle plaza center (`z = -24`)
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * PI * 2;
    addBox(rootM, [cos(a) * 24, 0.12, -24 + sin(a) * 24], [8.5, 0.24, 2.2], DARK_STONE, [0, -a, 0]);
  }

  // =========================================================================
  // 2. MONUMENTAL 3-4 STORY GUILDHALLS & TOWERING MEDIEVAL BUILDINGS (`h = 56..78u`!)
  //    Hero = 13.5u -> Ground floor alone = 22u, Doors = 16.5u tall, Total building w/ roof = 82..106u!
  //    Placed cleanly at `x = ±64..70` so clear central plaza is a spacious 84u wide!
  // =========================================================================
  const buildingSpecs = [
    // [x, z, width, depth, wallH, roofH, yaw]
    [-64,  38, 30, 32, 58, 24,  0.03],
    [ 64,  34, 32, 32, 62, 25, -0.03],
    [-64,   0, 32, 34, 66, 26,  0.02],
    [ 64,  -4, 30, 34, 60, 24, -0.02],
    [-66, -42, 34, 36, 72, 28,  0.04],
    [ 66, -46, 32, 36, 68, 26, -0.03],
    [-64, -84, 32, 34, 64, 25,  0.02],
    [ 64, -88, 34, 34, 70, 27, -0.02],
    // Back-plaza flank towers closing the rear 360° horizon cleanly!
    [-54,  76, 28, 28, 56, 24,  0.18],
    [ 54,  76, 28, 28, 56, 24, -0.18],
  ];

  const wallPalettes = [
    [0.62, 0.52, 0.39],
    [0.56, 0.46, 0.34],
    [0.66, 0.57, 0.45],
    [0.50, 0.43, 0.36],
  ];
  const roofPalettes = [
    [0.23, 0.06, 0.04],
    [0.14, 0.12, 0.17],
    [0.26, 0.09, 0.05],
    [0.16, 0.10, 0.08],
  ];

  buildingSpecs.forEach(([x, z, a, b, h, rh, ry], idx) => {
    const wall = wallPalettes[idx % wallPalettes.length];
    const roof = roofPalettes[idx % roofPalettes.length];
    const sideSign = x < 0 ? 1 : -1;
    const M4 = T4([x, 0, z], [0, ry, 0]);

    // Heavy stone ground story (22u tall -> Hero is 13.5u, authentic human scale!)
    const hBase = 22;
    addBox(M4, [0, hBase / 2, 0], [a + 1.0, hBase, b + 1.0], STONE);
    // Upper 2-3 timber-plaster floors (slight medieval jetty overhang!)
    const hUp = h - hBase;
    const ua = a + 2.4;
    const ub = b + 2.2;
    addBox(M4, [0, hBase + hUp / 2, 0], [ua, hUp, ub], [...wall, 5]);

    // Heavy timber structural frame (corners + 2 floor divider belts!)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBox(M4, [sx * (ua / 2), hBase + hUp / 2, sz * (ub / 2)], [1.8, hUp, 1.8], TIMBER);
      }
      addBox(M4, [sx * (ua / 2), hBase + 0.4, 0], [1.5, 1.8, ub + 1.0], TIMBER);
      addBox(M4, [sx * (ua / 2), hBase + hUp * 0.48, 0], [1.2, 1.4, ub + 0.6], TIMBER);
      addBox(M4, [sx * (ua / 2), h, 0], [1.5, 1.8, ub + 0.8], TIMBER);
    }

    // Steep pitched roof + ridge beam
    const roofW = ua + 4.4;
    const roofD = ub + 4.0;
    const slope = Math.hypot(roofW * 0.5, rh);
    const tilt = atan2(rh, roofW * 0.5);
    for (const s of [-1, 1]) {
      addBox(M4, [s * (roofW * 0.25), h + rh * 0.5, 0], [slope + 1.6, 1.4, roofD], [...roof, 5], [0, 0, -s * tilt]);
    }
    addBox(M4, [0, h + rh + 0.5, 0], [2.0, 2.0, roofD + 1.2], TIMBER);

    // Tall stone chimney
    addBox(M4, [-sideSign * (ua * 0.24), h + rh * 0.85, ub * 0.22], [4.2, rh * 0.72, 4.2], DARK_STONE);

    // Plaza-facing architectural facade: authentic 16.5u tall arched oak door + 2 upper floors of glowing windows!
    const fx = sideSign * (ua / 2 + 0.25);
    const doorX = sideSign * (a / 2 + 0.55);
    addBox(M4, [doorX, 8.2, 0], [1.2, 16.4, 9.2], DARK_WOOD);
    addBox(M4, [doorX + sideSign * 0.2, 16.8, 0], [2.2, 2.2, 11.4], DARK_STONE);
    // Warm lit 2nd & 3rd floor windows (3 columns x 2 rows = true monumental multi-story read!)
    for (const wy of [hBase + hUp * 0.24, hBase + hUp * 0.72]) {
      for (const wz of [-ub * 0.28, 0, ub * 0.28]) {
        addBox(M4, [fx, wy, wz], [0.8, 7.6, 5.4], TIMBER);
        addBox(M4, [fx + sideSign * 0.16, wy, wz], [0.6, 6.2, 4.0], GOLD_GLOW);
        addBox(M4, [fx + sideSign * 0.26, wy, wz], [0.4, 6.2, 0.55], TIMBER);
        addBox(M4, [fx + sideSign * 0.26, wy, wz], [0.4, 0.55, 4.0], TIMBER);
      }
    }
    // Tall crimson-gold hanging guild banners
    if (idx % 2 === 0) {
      addBox(M4, [fx + sideSign * 0.5, hBase + hUp * 0.45, ub * 0.42], [0.35, 18.0, 4.2], BANNER_RED);
      addBox(M4, [fx + sideSign * 0.65, hBase + hUp * 0.45, ub * 0.42], [0.25, 15.0, 1.4], BANNER_GOLD);
    }

    obstacles.push({ id: `guildhall_${idx}`, x, z, radius: Math.max(a, b) * 0.62, yMin: -2, yMax: h + rh + 4 });
  });

  // =========================================================================
  // 3. MONUMENTAL CITADEL ARCHWAY FAR DOWNRANGE (`z = -125`, `76u` tall, `52u` clear span!)
  // =========================================================================
  const archZ = -125;
  const archM = T4([0, 0, archZ]);
  for (const sx of [-1, 1]) {
    addBox(archM, [sx * 34, 34, 0], [16, 68, 16], STONE);
    addBox(archM, [sx * 34, 69, 0], [18.5, 4.5, 18.5], DARK_STONE);
    addBox(archM, [sx * 34, 4, 0], [18.5, 8, 18.5], DARK_STONE);
    addBox(archM, [sx * 34, 32, 8.3], [6.5, 28, 0.5], BANNER_RED);
    addBox(archM, [sx * 34, 32, 8.5], [2.4, 24, 0.4], BANNER_GOLD);
    // Tall glowing stone fire braziers atop flanking plinths
    addCyl(archM, [sx * 24, 6, 12], 3.2, 4.0, 12, DARK_STONE, 10);
    addCyl(archM, [sx * 24, 13.5, 12], 4.2, 2.4, 3.0, IRON, 10);
    pushGeo(new THREE.OctahedronGeometry(2.6, 1), archM.clone().multiply(T4([sx * 24, 16.2, 12])), FIRE_GLOW);
    obstacles.push({ id: sx < 0 ? "citadel_tower_L" : "citadel_tower_R", x: sx * 34, z: archZ, radius: 11.0, yMin: -2, yMax: 76 });
  }
  // Massive stone bridge lintel (`y = 54..66`) + battlements (`y = 66..73`)
  addBox(archM, [0, 58, 0], [68, 11, 13], STONE);
  for (let bx = -36; bx <= 36; bx += 8.0) {
    addBox(archM, [bx, 66.5, 4.5], [4.5, 6.0, 3.2], DARK_STONE);
    addBox(archM, [bx, 66.5, -4.5], [4.5, 6.0, 3.2], DARK_STONE);
  }
  pushGeo(new THREE.OctahedronGeometry(3.8, 0), archM.clone().multiply(T4([0, 58, 7.2])), GOLD_GLOW);

  // =========================================================================
  // 4. TALL STONE PLAZA BRAZIER PILLARS ALONG THE OUTER CURB (`x = ±40`)
  //    Far outside the central 360° camera flight zone (`x ∈ [-32, +32]`)!
  // =========================================================================
  for (const lz of [28, -8, -44, -80]) {
    for (const sx of [-1, 1]) {
      const lx = sx * 40.5;
      const lm = T4([lx, 0, lz]);
      addCyl(lm, [0, 10, 0], 1.2, 1.8, 20, DARK_STONE, 8);
      addCyl(lm, [0, 20.8, 0], 2.4, 1.3, 2.2, IRON, 8);
      pushGeo(new THREE.OctahedronGeometry(1.6, 1), lm.clone().multiply(T4([0, 22.8, 0])), FIRE_GLOW);
      obstacles.push({ id: `brazier_${sx > 0 ? "R" : "L"}_${lz}`, x: lx, z: lz, radius: 2.8, yMin: -1, yMax: 26 });
    }
  }

  const root = grp();
  const staticMesh = M(merge(L), townMat());
  staticMesh.castShadow = true;
  staticMesh.receiveShadow = true;
  root.add(staticMesh);

  // Distant reacting plaza guards/spectators along the outer promenade curbs (`x = ±36`)
  const spectatorSpots = [
    { x: -35, z:  16, yaw:  1.45, idx: 0 },
    { x:  35, z:  10, yaw: -1.45, idx: 1 },
    { x: -36, z: -26, yaw:  1.50, idx: 2 },
    { x:  36, z: -32, yaw: -1.50, idx: 3 },
  ];
  const updateSpectators = (X, ts, dragonPos) => {
    for (const sp of spectatorSpots) {
      const f = X.folk[sp.idx];
      if (!f) continue;
      f.root.visible = true;
      f.root.position.set(sp.x, 0, sp.z);
      const yawToDragon = atan2(dragonPos[0] - sp.x, dragonPos[2] - sp.z);
      f.root.rotation.set(0, yawToDragon, 0);
      f.stand(ts + sp.idx, 0.35, { lean: -0.08 });
      X.arm(f, 0, [3.2, 2.4, 1.6], [0.4, 0.5, 0.5], [-0.5, 0.6, 0.3], { h: "open" });
      X.arm(f, 1, [3.2, 2.4, 1.6], [0.4, 0.5, 0.5], [-0.5, 0.6, 0.3], { h: "open" });
      f.headPose(0.28, 0, 0);
    }
  };

  return { root, obstacles, updateSpectators };
}
