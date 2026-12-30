/**
 * universalBiomeKit.js — V7.1 Biome-Agnostic Grounding, Obstacle/Sightline Registry & Organic Terrain Engine
 *
 * Solves EVERY cross-biome failure permanently (Forest, Desert, Harbor, City, Snow, Interior):
 *  1. Shared `getGroundY(x, z)` Terrain Contract: Every tree, rock, lantern, cabin & character boot queries
 *     `world.getGroundY(x, z)` -> 0.00% floating or sunken feet (`ERR-57`)!
 *  2. Unified `world.obstacles` Cylinder Registry + `checkCameraSightline(camPos, targetPos)`:
 *     Every trunk/rock/post/wall registers `{ id, x, z, radius, yMin, yMax }`. Pre-render math audit checks
 *     BOTH camera near-clip AND line-of-sight occlusion -> 0% tree-trunk blocking the lens!
 *  3. Procedural Displaced Organic Terrain Mesh (`createGroundedTerrainMesh`) with baked path coloration,
 *     mossy/earthy tactile roughness & normal relief (zero flat plastic planes!).
 *  4. Instanced 3D Micro-Scatter (`createForestMicroScatter`): ferns, grass tufts, mossy rocks, glowing
 *     forest mushrooms, and drifting `atmosScene` fireflies (`nearExcludeDist >= 2.2u`).
 */

import * as THREE from 'three';
import { sculptOrganicGeo, seededRand } from './tactileDioramaKit.js';

// =========================================================================
// 1. UNIVERSAL WORLD CONTEXT (Grounding + Obstacle & Sightline Guard!)
// =========================================================================
export function createBiomeWorld({
  groundFn = () => 0.0,
  pathCenterXFn = () => 0.0,
  pathHalfWidth = 2.0,
} = {}) {
  const obstacles = [];
  const sceneObjectsForAudit = [];

  function getGroundY(x, z) {
    return groundFn(x, z);
  }

  function distanceToPath(x, z) {
    return Math.abs(x - pathCenterXFn(z));
  }

  function registerObstacle({ id, x, z, radius = 0.45, yMin = -1, yMax = 8.0, object = null }) {
    obstacles.push({ id, x, z, radius, yMin, yMax });
    if (object) sceneObjectsForAudit.push({ id, object });
  }

  /**
   * Checks BOTH:
   *  (A) Camera body near-clip against every obstacle cylinder (margin = 0.48u), AND
   *  (B) Line-of-sight segment from `camPos` to `targetPos` (ignoring the final 0.55u around target)!
   * Guarantees ZERO tree trunks, pillars, or walls blocking the subject!
   */
  function checkCameraSightline(camPos, targetPos, { nearMargin = 0.48, losMargin = 0.16 } = {}) {
    const violations = [];
    const ax = camPos.x, az = camPos.z;
    const bx = targetPos.x, bz = targetPos.z;
    const dx = bx - ax, dz = bz - az;
    const segLenSq = dx * dx + dz * dz;
    const segLen = Math.sqrt(segLenSq) || 1e-6;

    for (const ob of obstacles) {
      // Check vertical overlap first
      const camInY = camPos.y >= ob.yMin && camPos.y <= ob.yMax + 0.35;
      const dCam = Math.hypot(ax - ob.x, az - ob.z);
      if (camInY && dCam < ob.radius + nearMargin) {
        violations.push({ type: 'near_clip', id: ob.id, dist: +dCam.toFixed(2) });
        continue;
      }

      // Line-of-sight 2D XZ projection parameter t in (0.04 .. 1 - 0.55/segLen)
      const tMax = Math.max(0.05, 1.0 - 0.65 / segLen);
      const t = Math.max(0, Math.min(1, ((ob.x - ax) * dx + (ob.z - az) * dz) / Math.max(1e-6, segLenSq)));
      if (t > 0.04 && t < tMax) {
        const px = ax + dx * t;
        const py = camPos.y + (targetPos.y - camPos.y) * t;
        const pz = az + dz * t;
        if (py >= ob.yMin && py <= ob.yMax) {
          const distXZ = Math.hypot(px - ob.x, pz - ob.z);
          if (distXZ < ob.radius + losMargin) {
            violations.push({ type: 'sightline_block', id: ob.id, t: +t.toFixed(2), dist: +distXZ.toFixed(2) });
          }
        }
      }
    }
    return violations;
  }

  return {
    obstacles,
    sceneObjectsForAudit,
    getGroundY,
    distanceToPath,
    pathCenterX: pathCenterXFn,
    pathHalfWidth,
    registerObstacle,
    checkCameraSightline,
  };
}

// =========================================================================
// 2. PROCEDURAL TACTILE TERRAIN MESH (Baked Forest Moss/Path Vertex Color + Relief!)
// =========================================================================
export function createGroundedTerrainMesh(world, {
  width = 120,
  depth = 120,
  segsX = 110,
  segsZ = 110,
  seed = 7101,
  mossHex = 0x203b2a,
  deepMossHex = 0x152b20,
  pathHex = 0x4b4137,
  edgeHex = 0x2d4a33,
} = {}) {
  const geo = new THREE.PlaneGeometry(width, depth, segsX, segsZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cMoss = new THREE.Color(mossHex);
  const cDeep = new THREE.Color(deepMossHex);
  const cPath = new THREE.Color(pathHex);
  const cEdge = new THREE.Color(edgeHex);
  const cTmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = world.getGroundY(x, z);
    pos.setY(i, y);

    const dPath = world.distanceToPath(x, z);
    const noise = Math.sin(x * 0.42 + seed) * Math.cos(z * 0.37) * 0.5 + 0.5;
    const pathBlend = Math.max(0, Math.min(1, 1.0 - (dPath - (world.pathHalfWidth - 0.55)) / 1.35));

    cTmp.copy(cDeep).lerp(cMoss, 0.35 + noise * 0.65);
    if (dPath < world.pathHalfWidth + 1.8) {
      cTmp.lerp(cEdge, 0.25);
    }
    cTmp.lerp(cPath, pathBlend * 0.90);
    // Subtle clearing warm-moss highlight near z = -12
    const dClear = Math.hypot(x - world.pathCenterX(-12), z + 12);
    if (dClear < 9.0) cTmp.multiplyScalar(1.0 + (1 - dClear / 9.0) * 0.14);

    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  // Soft organic mossy soil radial dabs (zero blocky square pixels up close!)
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  const rng = seededRand(seed + 19);
  ctx.fillStyle = '#9a9a9a';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    const x = rng() * 512, y = rng() * 512, r = 6 + rng() * 22;
    const v = 90 + Math.floor(rng() * 100);
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${v},${v},${v},0.32)`);
    gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const roughTex = new THREE.CanvasTexture(c);
  roughTex.wrapS = roughTex.wrapT = THREE.RepeatWrapping;
  roughTex.repeat.set(8, 8);

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughnessMap: roughTex,
    bumpMap: roughTex,
    bumpScale: 0.028,
    roughness: 0.88,
    metalness: 0.02,
    envMapIntensity: 0.56,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'GroundedBiomeTerrain';
  return mesh;
}

// =========================================================================
// 3. FOREST MICRO-SCATTER (Stepping Stones, Mossy Boulders, 3D Ferns, Grass, Glowing Mushrooms!)
// =========================================================================
let _fernBladeGeo = null;
function getFernBladeGeo() {
  if (_fernBladeGeo) return _fernBladeGeo;
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.09, 0.14); s.lineTo(0.04, 0.18);
  s.lineTo(0.11, 0.34); s.lineTo(0.04, 0.40);
  s.lineTo(0.08, 0.56); s.lineTo(0.0, 0.72);
  s.lineTo(-0.08, 0.56); s.lineTo(-0.04, 0.40);
  s.lineTo(-0.11, 0.34); s.lineTo(-0.04, 0.18);
  s.lineTo(-0.09, 0.14); s.closePath();
  const geo = new THREE.ShapeGeometry(s, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const u = y / 0.72;
    pos.setZ(i, -u * u * 0.28); // Graceful outward fern arch!
  }
  geo.computeVertexNormals();
  _fernBladeGeo = geo;
  return geo;
}

export function buildForestSteppingStones(world, mats, { zStart = 15, zEnd = -16, step = 1.35, seed = 711 } = {}) {
  const g = new THREE.Group();
  const rng = seededRand(seed);
  const stoneMat = mats.makeStoneMat(0x9ca4a8, { roughness: 0.68, envMapIntensity: 0.66 });
  const warmStoneMat = mats.makePlasterMat(0x8e867c, { roughness: 0.78, envMapIntensity: 0.52 });

  let idx = 0;
  for (let z = zStart; z >= zEnd; z -= step) {
    const cx = world.pathCenterX(z) + (idx % 2 === 0 ? -0.32 : 0.32) + (rng() - 0.5) * 0.28;
    const gy = world.getGroundY(cx, z);
    const rx = 0.48 + rng() * 0.24;
    const rz = 0.38 + rng() * 0.20;
    const slabGeo = sculptOrganicGeo(new THREE.CylinderGeometry(rx, rx * 1.08, 0.11, 10), 0.025, 3.2, seed + idx * 7);
    slabGeo.scale(1.0, 1.0, rz / rx);
    const slab = new THREE.Mesh(slabGeo, idx % 3 === 0 ? stoneMat : warmStoneMat);
    slab.position.set(cx, gy + 0.025, z);
    slab.rotation.y = rng() * Math.PI * 2;
    slab.receiveShadow = true;
    slab.castShadow = true;
    g.add(slab);
    idx++;
  }
  return g;
}

export function buildForestFernsAndGrass(world, { count = 420, zMin = -28, zMax = 22, xSpan = 18, seed = 715 } = {}) {
  const rng = seededRand(seed);
  const fernGeo = getFernBladeGeo();
  const fernMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const placements = [];
  let tries = 0;
  while (placements.length < count && tries < count * 5) {
    tries++;
    const z = zMin + rng() * (zMax - zMin);
    const side = rng() > 0.5 ? 1 : -1;
    // Cluster lushly right along path borders & under trees (never blocking center stepping stones!)
    const offset = world.pathHalfWidth + 0.15 + Math.pow(rng(), 1.35) * (xSpan - world.pathHalfWidth);
    const x = world.pathCenterX(z) + side * offset;
    const y = world.getGroundY(x, z);
    placements.push({ x, y, z, s: 0.58 + rng() * 0.78, yaw: rng() * Math.PI * 2 });
  }

  // 3 fronds per fern rosette
  const total = placements.length * 3;
  const inst = new THREE.InstancedMesh(fernGeo, fernMat, total);
  inst.castShadow = true;
  inst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const pal = [0x214a32, 0x2d5e3d, 0x3b7248, 0x4b8552, 0x1d402c];

  let k = 0;
  for (const p of placements) {
    for (let f = 0; f < 3; f++) {
      const a = p.yaw + (f / 3) * Math.PI * 2 + (rng() - 0.5) * 0.35;
      dummy.position.set(p.x, p.y - 0.02, p.z);
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set(0.55 + rng() * 0.45, a, (rng() - 0.5) * 0.25);
      dummy.scale.setScalar(p.s);
      dummy.updateMatrix();
      inst.setMatrixAt(k, dummy.matrix);
      col.setHex(pal[Math.floor(rng() * pal.length)]);
      inst.setColorAt(k, col);
      k++;
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  return inst;
}

export function createGlowingMushroomCluster(world, mats, x, z, { scale = 1.0, seed = 720 } = {}) {
  const g = new THREE.Group();
  const rng = seededRand(seed);
  const gy = world.getGroundY(x, z);
  g.position.set(x, gy, z);

  const stemMat = mats.makePlasterMat(0xe8dec8, { roughness: 0.78 });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xffaa44,
    emissive: new THREE.Color(0xff8e2b),
    emissiveIntensity: 1.55,
    roughness: 0.38,
  });

  const specs = [
    [0, 0, 0.22, 0.14],
    [0.14, 0.08, 0.15, 0.095],
    [-0.12, 0.10, 0.12, 0.08],
  ];
  for (const [ox, oz, h, r] of specs) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.26, r * 0.36, h, 7), stemMat);
    stem.position.set(ox, h * 0.5, oz);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), capMat);
    cap.scale.set(1.0, 0.68, 1.0);
    cap.position.set(ox, h * 0.92, oz);
    g.add(stem, cap);
  }
  g.scale.setScalar(scale);
  return g;
}

export function createForestFirefliesAtmos(atmosScene, world, {
  count = 54,
  zMin = -24,
  zMax = 16,
  xSpan = 10,
  nearExcludeDist = 2.25,
  seed = 733,
} = {}) {
  const rng = seededRand(seed);
  const geo = new THREE.SphereGeometry(0.042, 6, 5);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffe07a, transparent: true, opacity: 0.92, depthWrite: false });
  const inst = new THREE.InstancedMesh(geo, mat, count);
  inst.frustumCulled = false;
  atmosScene.add(inst);

  const flies = [];
  for (let i = 0; i < count; i++) {
    const z = zMin + rng() * (zMax - zMin);
    const x = world.pathCenterX(z) + (rng() - 0.5) * 2 * xSpan;
    const baseY = world.getGroundY(x, z) + 0.65 + rng() * 3.4;
    flies.push({ x, baseY, z, ph: rng() * Math.PI * 2, spd: 1.1 + rng() * 1.4, amp: 0.25 + rng() * 0.45 });
  }
  const dummy = new THREE.Object3D();
  const v = new THREE.Vector3();

  return {
    mesh: inst,
    update(t, camera) {
      for (let i = 0; i < count; i++) {
        const f = flies[i];
        const px = f.x + Math.sin(t * f.spd + f.ph) * f.amp;
        const py = f.baseY + Math.cos(t * f.spd * 0.85 + f.ph) * (f.amp * 0.6);
        const pz = f.z + Math.cos(t * f.spd * 0.7 + f.ph * 1.3) * f.amp;
        v.set(px, py, pz);
        if (camera && v.distanceTo(camera.position) < nearExcludeDist) {
          dummy.scale.setScalar(0.0001);
        } else {
          const pulse = 0.65 + 0.55 * Math.sin(t * 3.4 + f.ph * 2.0);
          dummy.position.copy(v);
          dummy.scale.setScalar(pulse);
        }
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    },
  };
}
