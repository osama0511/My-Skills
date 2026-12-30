// cinema_world.js — Grand Living 360° Fantasy Village Avenue for Aura Monte-Carlo WebGL2 Engine
// Solves "tiny houses & dead environment": builds towering 2-3 story timber-stone townhouses (2.2-2.6x scale!),
// a carved stone entrance archway with flaming braziers, glowing wrought-iron street lanterns, layered 3D sculpted
// trees, street crates/barrels/walls, rising chimney smoke positions, and animated reacting villagers!
import { THREE, M, grp, rnd, reseed } from "./gl.js";
import { merge } from "./chars.js";
import { T4 } from "./world.js";
import { townMat } from "./town.js";

const { sin, cos, PI, atan2, hypot } = Math;
const R = (a, b) => a + (b - a) * rnd();

/**
 * Build a grand, towering, enclosed 9:16 medieval fantasy avenue along Z = +36 .. -145 (`road half-width = 13u`).
 * Returns `{ root, obstacles, chimneys, braziers, lanterns, villagerSpots, updateVillagers }`.
 */
export function buildGrandVillage() {
  reseed(707);
  const L = [];
  const obstacles = [];
  const chimneys = [];
  const braziers = [];
  const lanterns = [];

  const pushGeo = (g, M4, col) => L.push([g, M4, col]);
  const addBox = (baseM, p, s, col, r = [0, 0, 0]) =>
    pushGeo(new THREE.BoxGeometry(s[0], s[1], s[2]), baseM.clone().multiply(T4(p, r)), col);
  const addCyl = (baseM, p, rt, rb, h, col, seg = 10, r = [0, 0, 0]) =>
    pushGeo(new THREE.CylinderGeometry(rt, rb, h, seg), baseM.clone().multiply(T4(p, r)), col);

  const TIMBER = [0.11, 0.052, 0.025, 1];
  const DARK_WOOD = [0.18, 0.088, 0.038, 1];
  const STONE = [0.34, 0.31, 0.28, 5];
  const DARK_STONE = [0.22, 0.20, 0.19, 5];
  const IRON = [0.045, 0.048, 0.058, 3];
  const GOLD_GLOW = [1.0, 0.62, 0.20, 4];
  const FIRE_GLOW = [1.25, 0.52, 0.10, 4];
  const BANNER_RED = [0.46, 0.06, 0.05, 2];
  const BANNER_GOLD = [0.85, 0.58, 0.16, 2];

  // =========================================================================
  // 1. TOWERING 2-TO-3-STORY TIMBER & STONE TOWNHOUSES (scale ~2.1-2.5x!)
  //    Encloses BOTH sides of the road (`x = ±27..33`) for dramatic 9:16 canyon framing!
  // =========================================================================
  const houseSpecs = [
    // [x, z, width, depth, height, roofH, yaw, hasBalcony]
    [-29,  16, 18, 16, 24, 13,  0.04, true],
    [ 30,  12, 19, 17, 26, 14, -0.05, true],
    [-28, -14, 20, 17, 28, 15,  0.03, true],
    [ 29, -18, 18, 16, 25, 13, -0.04, false],
    [-31, -68, 21, 18, 30, 16,  0.05, true],
    [ 31, -72, 20, 18, 29, 15, -0.03, true],
    [-29, -104, 19, 17, 27, 14, 0.02, false],
    [ 30, -108, 21, 18, 31, 16, -0.04, true],
    [-36, -138, 22, 18, 28, 15, 0.12, false],
    [ 36, -140, 22, 18, 28, 15, -0.12, false],
  ];

  const wallPalettes = [
    [0.64, 0.52, 0.36],
    [0.58, 0.44, 0.30],
    [0.68, 0.58, 0.44],
    [0.52, 0.42, 0.34],
  ];
  const roofPalettes = [
    [0.24, 0.055, 0.032],
    [0.14, 0.11, 0.15],
    [0.28, 0.09, 0.04],
    [0.16, 0.08, 0.06],
  ];

  houseSpecs.forEach(([x, z, a, b, h, rh, ry, hasBalcony], idx) => {
    const wall = wallPalettes[idx % wallPalettes.length];
    const roof = roofPalettes[idx % roofPalettes.length];
    const sideSign = x < 0 ? 1 : -1; // +1 faces +X (toward road), -1 faces -X (toward road)
    const M4 = T4([x, 0, z], [0, ry, 0]);

    // Ground-floor stone plinth (heavy foundation grounding the house!)
    const hBase = h * 0.34;
    addBox(M4, [0, hBase / 2, 0], [a + 0.6, hBase, b + 0.6], STONE);
    // Upper timber-plaster story (slightly overhanging medieval jetty!)
    const hUp = h - hBase;
    const ua = a + 1.3;
    const ub = b + 1.2;
    addBox(M4, [0, hBase + hUp / 2, 0], [ua, hUp, ub], [...wall, 5]);

    // Carved corner timbers, mid-belt cornice & diagonal braces
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBox(M4, [sx * (ua / 2), hBase + hUp / 2, sz * (ub / 2)], [1.1, hUp, 1.1], TIMBER);
      }
      addBox(M4, [sx * (ua / 2), hBase + 0.2, 0], [0.9, 1.0, ub + 0.6], TIMBER);
      addBox(M4, [sx * (ua / 2), hBase + hUp * 0.52, 0], [0.6, 0.85, ub + 0.3], TIMBER);
      addBox(M4, [sx * (ua / 2), h, 0], [0.8, 1.0, ub + 0.4], TIMBER);
      // Cross braces on road-facing wall
      addBox(M4, [sx * (ua / 2 + 0.05), hBase + hUp * 0.26, ub * 0.24], [0.45, hUp * 0.48, 0.6], TIMBER, [0.55, 0, 0]);
      addBox(M4, [sx * (ua / 2 + 0.05), hBase + hUp * 0.26, -ub * 0.24], [0.45, hUp * 0.48, 0.6], TIMBER, [-0.55, 0, 0]);
    }
    for (const sz of [-1, 1]) {
      addBox(M4, [0, hBase + 0.2, sz * (ub / 2)], [ua + 0.6, 1.0, 0.9], TIMBER);
      addBox(M4, [0, hBase + hUp * 0.52, sz * (ub / 2)], [ua + 0.3, 0.85, 0.6], TIMBER);
      addBox(M4, [0, h, sz * (ub / 2)], [ua + 0.4, 1.0, 0.8], TIMBER);
    }

    // Pitched roof slopes with generous medieval eaves overhang
    const ang = atan2(rh, ub / 2);
    const slopeLen = hypot(rh, ub / 2) + 2.4;
    for (const sz of [-1, 1]) {
      addBox(M4, [0, h + rh / 2 - 0.35, sz * (ub / 4) * 1.06], [ua + 3.2, 0.9, slopeLen], [...roof, 2], [sz * ang, 0, 0]);
    }
    // Roof gable triangles on +-X ends
    const tri = new THREE.BufferGeometry();
    const q = [];
    for (const sx of [-1, 1]) {
      const X0 = sx * (ua / 2);
      q.push(X0, h, -ub / 2, X0, h, ub / 2, X0, h + rh, 0);
    }
    tri.setAttribute("position", new THREE.BufferAttribute(new Float32Array(q), 3));
    tri.setAttribute("normal", new THREE.BufferAttribute(new Float32Array([-1, 0, 0, -1, 0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0]), 3));
    tri.setIndex([0, 1, 2, 3, 4, 5]);
    pushGeo(tri, M4.clone(), [...wall, 5]);

    // Tall stone chimney + cap (record world top for rising smoke!)
    const chX = -sideSign * (ua * 0.24);
    const chZ = ub * 0.16;
    const chTopY = h + rh * 1.25;
    addBox(M4, [chX, h + rh * 0.72, chZ], [2.6, rh * 1.05, 2.6], DARK_STONE);
    addBox(M4, [chX, chTopY, chZ], [3.3, 0.8, 3.3], STONE);
    chimneys.push([x + chX, chTopY + 0.8, z + chZ]);

    // Warm glowing mullioned windows on road-facing wall + North/South faces!
    const roadX = sideSign * (ua / 2 + 0.12);
    const addWinRoad = (wy, wz, ww = 3.0, wh = 3.6) => {
      addBox(M4, [roadX, wy, wz], [0.35, wh, ww], GOLD_GLOW);
      // Window cross mullions + stone sill + wooden shutters!
      addBox(M4, [roadX + sideSign * 0.14, wy, wz], [0.32, wh + 0.2, 0.35], TIMBER);
      addBox(M4, [roadX + sideSign * 0.14, wy, wz], [0.32, 0.35, ww + 0.2], TIMBER);
      addBox(M4, [roadX + sideSign * 0.32, wy - wh / 2 - 0.22, wz], [0.95, 0.45, ww + 0.9], STONE);
      for (const s2 of [-1, 1]) {
        addBox(M4, [roadX + sideSign * 0.18, wy, wz + s2 * (ww / 2 + 0.75)], [0.28, wh, 1.25], DARK_WOOD, [0, s2 * 0.22, 0]);
      }
    };
    addWinRoad(hBase + hUp * 0.30, -ub * 0.24);
    addWinRoad(hBase + hUp * 0.30,  ub * 0.24);
    addWinRoad(hBase + hUp * 0.74, 0, 3.6, 3.8);
    // Warm end-gable windows facing the avenue vistas (+Z / -Z)
    for (const sz of [-1, 1]) {
      const fz = sz * (ub / 2 + 0.12);
      addBox(M4, [-ua * 0.22, hBase + hUp * 0.52, fz], [3.0, 3.6, 0.35], GOLD_GLOW);
      addBox(M4, [-ua * 0.22, hBase + hUp * 0.52, fz + sz * 0.14], [0.32, 3.7, 0.32], TIMBER);
      addBox(M4, [-ua * 0.22, hBase + hUp * 0.52, fz + sz * 0.14], [3.1, 0.32, 0.32], TIMBER);
      addBox(M4, [ ua * 0.22, hBase + hUp * 0.52, fz], [3.0, 3.6, 0.35], GOLD_GLOW);
      addBox(M4, [ ua * 0.22, hBase + hUp * 0.52, fz + sz * 0.14], [0.32, 3.7, 0.32], TIMBER);
      addBox(M4, [ ua * 0.22, hBase + hUp * 0.52, fz + sz * 0.14], [3.1, 0.32, 0.32], TIMBER);
    }

    // Carved wooden road-facing doorway + striped fabric awning!
    const doorX = sideSign * (a / 2 + 0.32);
    addBox(M4, [doorX, 4.2, 0], [0.6, 8.4, 4.6], DARK_WOOD);
    addBox(M4, [doorX + sideSign * 0.2, 8.5, 0], [1.4, 0.9, 5.6], STONE);
    addBox(M4, [doorX + sideSign * 2.0, 9.6, 0], [4.2, 0.4, 6.2], idx % 2 === 0 ? BANNER_RED : BANNER_GOLD, [0, 0, -sideSign * 0.35]);

    // Optional projecting wooden balcony with iron railing
    if (hasBalcony) {
      const by = hBase + hUp * 0.08;
      const bx = sideSign * (ua / 2 + 1.8);
      addBox(M4, [bx, by, 0], [3.6, 0.65, 9.2], DARK_WOOD);
      addBox(M4, [bx + sideSign * 1.65, by + 1.8, 0], [0.3, 0.35, 9.2], IRON);
      for (let k = -4; k <= 4; k++) {
        addBox(M4, [bx + sideSign * 1.65, by + 0.95, k * 1.05], [0.22, 1.7, 0.22], IRON);
      }
    }

    obstacles.push({ id: `townhouse_${idx}`, x, z, radius: Math.max(a, b) * 0.54, yMin: -2, yMax: h + rh });
  });

  // =========================================================================
  // 2. GRAND CARVED STONE VILLAGE ARCHWAY GATE (`z = -46`, wide clearance!)
  // =========================================================================
  {
    const gz = -46;
    const gM = T4([0, 0, gz]);
    for (const s of [-1, 1]) {
      // Heavy twin stone towers flanking the avenue at x = ±18.5
      addBox(gM, [s * 18.5, 13.5, 0], [5.8, 27, 6.4], STONE);
      addBox(gM, [s * 18.5, 1.5, 0], [7.0, 3.0, 7.6], DARK_STONE);
      addBox(gM, [s * 18.5, 27.5, 0], [6.8, 1.6, 7.4], DARK_STONE);
      // Roof spire cap on each gate pillar
      addBox(gM, [s * 18.5, 31.2, 0], [4.8, 6.0, 5.2], [0.14, 0.11, 0.16, 2]);
      // Flaming brass brazier pedestal facing the road (`x = ±14.2`)
      addBox(gM, [s * 14.2, 4.2, 3.6], [2.6, 8.4, 2.6], DARK_STONE);
      addCyl(gM, [s * 14.2, 9.0, 3.6], 1.75, 1.15, 1.4, IRON, 8);
      pushGeo(new THREE.SphereGeometry(1.15, 10, 8), gM.clone().multiply(T4([s * 14.2, 10.1, 3.6], [0, 0, 0], [1, 1.35, 1])), FIRE_GLOW);
      braziers.push([s * 14.2, 10.5, gz + 3.6]);
      // Hanging crimson & gold heraldic banners
      addBox(gM, [s * 18.5, 16.5, 3.45], [2.8, 10.5, 0.25], BANNER_RED);
      addBox(gM, [s * 18.5, 16.5, 3.62], [0.85, 9.6, 0.18], BANNER_GOLD);
      obstacles.push({ id: `arch_pillar_${s > 0 ? "R" : "L"}`, x: s * 18.5, z: gz, radius: 4.2, yMin: -2, yMax: 34 });
    }
    // Overhead carved stone arch bridge spanning x = -18 .. +18 at y = 26..31 (plenty of clearance for hero & dragon!)
    addBox(gM, [0, 28.2, 0], [34.0, 4.6, 5.4], STONE);
    addBox(gM, [0, 31.0, 0], [36.0, 1.3, 6.2], DARK_STONE);
    // Crenellations along top of the archway
    for (let cx = -14; cx <= 14; cx += 4.0) {
      addBox(gM, [cx, 32.8, 2.2], [2.2, 2.4, 1.6], STONE);
      addBox(gM, [cx, 32.8, -2.2], [2.2, 2.4, 1.6], STONE);
    }
    // Central glowing gold crest emblem on the arch
    addBox(gM, [0, 28.2, 2.9], [3.6, 3.6, 0.45], BANNER_GOLD, [0, 0, PI / 4]);
    addBox(gM, [0, 28.2, 3.1], [1.8, 1.8, 0.35], GOLD_GLOW, [0, 0, PI / 4]);
  }

  // =========================================================================
  // 3. WARM GLOWING WROUGHT-IRON STREET LANTERN POSTS (living avenue rhythm!)
  // =========================================================================
  const lanternZs = [18, -6, -30, -60, -86, -112];
  for (const lz of lanternZs) {
    for (const s of [-1, 1]) {
      const lx = s * 14.2;
      const lM = T4([lx, 0, lz]);
      addCyl(lM, [0, 0.9, 0], 0.72, 0.92, 1.8, DARK_STONE, 8);
      addCyl(lM, [0, 6.8, 0], 0.24, 0.36, 11.4, IRON, 8);
      // Curved bracket reaching slightly inward toward the road
      addBox(lM, [-s * 1.15, 12.1, 0], [2.6, 0.28, 0.28], IRON);
      addBox(lM, [-s * 0.7, 11.3, 0], [1.8, 0.22, 0.22], IRON, [0, 0, s * 0.65]);
      // Hanging warm glowing glass lantern housing
      const gx = -s * 2.25;
      addCyl(lM, [gx, 11.45, 0], 0.32, 0.88, 0.55, IRON, 6);
      addCyl(lM, [gx, 10.55, 0], 0.68, 0.54, 1.35, GOLD_GLOW, 6);
      addCyl(lM, [gx, 9.75, 0], 0.58, 0.34, 0.35, IRON, 6);
      lanterns.push([lx + gx, 10.5, lz]);
      obstacles.push({ id: `lantern_${s > 0 ? "R" : "L"}_${lz}`, x: lx, z: lz, radius: 1.2, yMin: -1, yMax: 13 });
    }
  }

  // =========================================================================
  // 4. SCULPTED LAYERED 3D TREES (multi-tier organic foliage — ZERO sphere blobs!)
  // =========================================================================
  const treeSpots = [
    [-19,   2, 1.15], [ 20,  -2, 1.20],
    [-20, -32, 1.25], [ 20, -34, 1.15],
    [-20, -56, 1.20], [ 21, -58, 1.30],
    [-20, -90, 1.25], [ 20, -92, 1.20],
    [-22, -124, 1.35], [22, -124, 1.35],
  ];
  treeSpots.forEach(([tx, tz, sc], ti) => {
    const tM = T4([tx, 0, tz], [0, ti * 1.1, 0]);
    const leafCol = ti % 3 === 0 ? [0.16, 0.27, 0.09, 2] : ti % 3 === 1 ? [0.44, 0.22, 0.05, 2] : [0.22, 0.30, 0.10, 2];
    const leafTip = [leafCol[0] * 1.25, leafCol[1] * 1.22, leafCol[2] * 1.15, 2];
    // Tapered organic trunk + roots
    addCyl(tM, [0, 5.2 * sc, 0], 0.65 * sc, 1.15 * sc, 10.4 * sc, DARK_WOOD, 8);
    // 4 layered staggered faceted conifer/storybook bough tiers (ZERO smooth sphere blobs!)
    for (let k = 0; k < 4; k++) {
      const y = (7.2 + k * 3.1) * sc;
      const rad = (5.2 - k * 1.05) * sc;
      const hh = (4.2 - k * 0.45) * sc;
      pushGeo(new THREE.ConeGeometry(rad, hh, 7, 1), tM.clone().multiply(T4([0, y, 0], [0, k * 0.48, 0])), k >= 2 ? leafTip : leafCol);
    }
    obstacles.push({ id: `tree_${ti}`, x: tx, z: tz, radius: 2.2 * sc, yMin: -1, yMax: 22 * sc });
  });

  // =========================================================================
  // 5. LOW STONE SIDEWALK CURBS, WOODEN BARRELS & CRATES (rich meso/micro craft!)
  // =========================================================================
  const curbSegs = [16, -2, -24, -64, -84, -104];
  for (const cz of curbSegs) {
    for (const s of [-1, 1]) {
      // Low carved stone garden wall along sidewalk edge (`x = ±16.8`)
      addBox(T4([s * 16.8, 1.35, cz]), [0, 0, 0], [1.4, 2.7, 14.5], STONE);
      addBox(T4([s * 16.8, 2.85, cz]), [0, 0, 0], [1.8, 0.45, 15.0], DARK_STONE);
      // Stacked wooden barrels & crates near house doorways
      const px = s * 15.2;
      addCyl(T4([px, 1.5, cz + 3.2]), [0, 0, 0], 1.1, 1.0, 3.0, DARK_WOOD, 10);
      addCyl(T4([px, 1.5, cz + 3.2]), [0, 0.85, 0], 1.14, 1.14, 0.22, IRON, 10);
      addCyl(T4([px, 1.5, cz + 3.2]), [0, -0.85, 0], 1.14, 1.14, 0.22, IRON, 10);
      addBox(T4([px - s * 0.3, 1.25, cz - 3.0], [0, 0.35 * s, 0]), [0, 0, 0], [2.4, 2.5, 2.4], DARK_WOOD);
      addBox(T4([px - s * 0.2, 3.4, cz - 3.1], [0, -0.22 * s, 0]), [0, 0, 0], [1.9, 1.9, 1.9], TIMBER);
    }
  }

  const mat = townMat({ kB: 1.85 });
  const root = grp();
  const mesh = M(merge(L), mat, null, root);
  root.mesh = mesh;
  root.U = mat.U;

  // Safe sidewalk spots for animated villagers reacting to the Dragon & Hero!
  const villagerSpots = [
    { x: -12.4, z:   8, yaw:  1.15 },
    { x:  12.2, z:  -4, yaw: -1.20 },
    { x: -12.5, z: -22, yaw:  1.35 },
    { x:  12.4, z: -34, yaw: -1.45 },
    { x: -12.2, z: -60, yaw:  1.25 },
    { x:  12.5, z: -68, yaw: -1.35 },
    { x: -12.4, z: -88, yaw:  1.10 },
    { x:  12.2, z: -92, yaw: -1.15 },
  ];

  /** Animate living villagers along both sidewalks (auto-culled beyond 58u from Hero for fast GPU shadows!). */
  function updateVillagers(X, ts, dragonPos, hitT, lightningActive, heroPos = null) {
    X.folk.visible = true;
    X.far.visible = false;
    X.fk.forEach((p, i) => {
      const sp = villagerSpots[i];
      if (!sp) {
        p.root.visible = false;
        return;
      }
      if (heroPos && hypot(heroPos[0] - sp.x, heroPos[2] - sp.z) > 58) {
        p.root.visible = false;
        return;
      }
      p.root.visible = true;
      const distD = hypot(dragonPos[0] - sp.x, dragonPos[2] - sp.z);
      const panic = lightningActive ? 0.92 : distD < 48 ? Math.max(0, 1 - distD / 48) * 0.85 : 0.15;
      const postHit = ts > hitT + 0.35;
      p.root.position.set(sp.x, 0, sp.z);
      p.root.rotation.y = sp.yaw;
      p.root.scale.setScalar(p.s);
      p.act(ts, {
        bowl: false, // NO soup bowls! Clean fantasy villagers!
        hx: postHit ? -0.45 : -0.55 - 0.15 * panic, // Looking up at the colossal Dragon!
        scare: postHit ? 0.0 : panic,
        smile: postHit ? 0.85 : 0,
        wide: postHit ? 1.2 : 1.35,
        mouth: panic > 0.55 ? 0.45 : 0,
      });
    });
  }

  return { root, obstacles, chimneys, braziers, lanterns, villagerSpots, updateVillagers };
}
