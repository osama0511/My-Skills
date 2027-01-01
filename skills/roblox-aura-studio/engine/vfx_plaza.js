// vfx_plaza.js — True-Scale Spacious Grand Battle Courtyard for Roblox Aura Studio (V8.6 — ERR-27!)
// Solves cramped streets & oversized characters:
//   - Expands the medieval village halls to 1.75x (`55-78u` tall) across a wide `102u` open courtyard!
//   - Sets true cinematic character-to-architecture scale:
//       HERO_SCALE = 0.42 (`~5.5u` tall — 1/11th the height of surrounding medieval halls!)
//       BOSS_SCALE = 0.54 (`~11.8u` tall — towering 2.1x over Hero, yet dwarfed by the 65u architecture!)
//   - Adds a grand 32u-radius carved cobblestone battle plaza + 6 perimeter stone braziers (`floorY = 0.14`)
import { THREE, M, grp, mat } from "./gl.js";
import { buildGrandVillage } from "./cinema_world.js";

const { sin, cos, PI } = Math;

export const HERO_SCALE = 0.42;
export const ALLY_SCALE = 0.42;
export const BOSS_SCALE = 0.54;
export const HERO_STRIDE = 3.92 * HERO_SCALE; // Exact zero-treadmill stride length for scaled Hero!
export const PLAZA_FLOOR_Y = 0.14;

export function buildGrandBattlePlaza() {
  const root = grp();

  // 1. Monumental 1.75x Medieval Village framing a 102u-wide spacious open plaza!
  const village = buildGrandVillage();
  village.root.scale.setScalar(1.75);
  village.root.position.set(0, 0, -24);
  root.add(village.root);

  // 2. Wide carved cobblestone battle dais (radius = 30u, top surface at y = 0.14!)
  const stoneMat = mat(9, { cA: [0.27, 0.25, 0.23], kA: 0.88, kB: 0.15, kC: 0.25 });
  const trimMat = mat(9, { cA: [0.36, 0.33, 0.29], kA: 0.82, kB: 0.15, kC: 0.5 });
  const darkStone = mat(9, { cA: [0.16, 0.15, 0.15], kA: 0.86, kB: 0.10, kC: 0.8 });
  const emberMat = mat(10, { cA: [2.8, 1.05, 0.18], kA: 1.0 });

  const daisGeo = new THREE.CylinderGeometry(28.5, 30.2, 0.28, 48);
  const dais = M(daisGeo, stoneMat, [0, 0.0, 0], root);
  dais.receiveShadow = true;

  const rimGeo = new THREE.TorusGeometry(28.6, 0.34, 8, 56);
  rimGeo.rotateX(PI * 0.5);
  M(rimGeo, trimMat, [0, 0.14, 0], root);

  // 6 Monumental Perimeter Stone Pillars + Warm Brazier Bowls at radius = 29u (zero camera clutter!)
  const pilGeo = new THREE.CylinderGeometry(0.85, 1.15, 4.2, 8);
  const bowlGeo = new THREE.CylinderGeometry(1.45, 0.72, 0.9, 10);
  const coalGeo = new THREE.SphereGeometry(0.85, 10, 8);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + PI / 6;
    const px = cos(a) * 29.2;
    const pz = sin(a) * 29.2;
    M(pilGeo, darkStone, [px, 2.1, pz], root);
    M(bowlGeo, darkStone, [px, 4.5, pz], root);
    const ember = M(coalGeo, emberMat, [px, 4.85, pz], root, { noCast: true });
    ember.scale.set(1.0, 0.55, 1.0);
  }

  return { root, village, floorY: PLAZA_FLOOR_Y };
}

/**
 * Standard per-frame setup for any true-scale Grand Battle Plaza scene.
 * Enforces ERR-27 (true human-vs-architecture scale) & hides tiny stock props automatically!
 */
export function setupPlazaStage(X, mood, plaza, ...visible) {
  X.base(mood, "f", plaza.root, ...visible);
  // Hide tiny stock cottages & market stalls; keep monumental Castle, Mountains & short neat grass!
  X.cb.visible = false;
  X.cf.visible = false;
  X.stall.visible = false;
  X.fb.visible = false;
  X.ff.visible = false;
  X.ca.visible = true;
  X.mf.visible = true;
  X.mb.visible = true;
  X.wf.visible = true;
  X.wb.visible = true;
  X.wf.scale.y = 0.24;
  X.wb.scale.y = 0.24;

  // Apply true cinema scale to characters & hide Ally's soup ladle in action/magic scenes
  if (X.N) {
    X.N.root.scale.setScalar(HERO_SCALE);
    X.N.face.U.kA.value = 1;
    X.N.face.U.kB.value = 0; // Original hero face (no Nox plaster!)
  }
  if (X.J) {
    X.J.root.scale.setScalar(ALLY_SCALE);
    if (X.J.ladle) X.J.ladle.visible = false;
    if (X.J.pot) X.J.pot.visible = false;
  }
  if (X.K) {
    X.K.root.scale.setScalar(BOSS_SCALE);
  }
}
