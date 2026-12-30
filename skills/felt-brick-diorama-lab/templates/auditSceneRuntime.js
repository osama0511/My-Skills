/**
 * auditSceneRuntime.js — V7.2 Unified Runtime 3D Physical, Sightline, Framing & Continuity Auditor
 *
 * Clean Browser + Node ES Module (zero DOM/window dependencies).
 * Enforces 5 real quantitative gates at runtime across every beat:
 *   1. Ground Contact (`soleY` vs `getGroundY(x, z)`): detects floating (> maxFloorFloat) & sinking (< -maxFloorSink)
 *   2. 3D Interpenetration: visible AABB overlap depth (> maxInterpenetration) actor-vs-actor & actor-vs-solidMeshes
 *   3. Multi-Ray Mesh Sightline (`THREE.Raycaster`): 3 rays (head, chest, shoulder) against solidMeshes (>= 2/3 occluded fails)
 *   4. Viewport Framing & Headroom: near-plane-safe NDC projection of focus actor (head clip, off-screen, too tiny)
 *   5. Intra-Beat Continuity / Anti-Snap: `t + 1/60` delta check catching camera (> 3.5u) or actor (> 1.2u) teleports
 *
 * Output matches the exact schema validated by `preflightGate.mjs`:
 *   { passed, generatedAt, duration, stats, beats: [...], errors: [...], warnings: [...], samples: [...] }
 */

import * as THREE from 'three';

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const BOX_EDGES = [
  [0, 1], [2, 3], [4, 5], [6, 7],
  [0, 2], [1, 3], [4, 6], [5, 7],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

const GROUND_NAME_RX = /(?:^|[\s_\-.])(ground|terrain|floor|road|path|sidewalk|soil|water|ocean|sea|grass|fern|moss|stepping)(?:$|[\s_\-.])/i;
const SKY_FX_NAME_RX = /(?:^|[\s_\-.])(sky|dome|backdrop|horizon|cloud|star|moon|sun|fog|shaft|mote|firefly|particle|glow|halo|shadow|ao|footshadow)(?:$|[\s_\-.])/i;

function roundNum(v, decimals = 4) {
  if (!Number.isFinite(v)) return 0;
  const f = 10 ** decimals;
  const r = Math.round(v * f) / f;
  return Object.is(r, -0) ? 0 : r;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function isEffectivelyVisible(obj) {
  let cur = obj;
  while (cur) {
    if (cur.visible === false) return false;
    cur = cur.parent;
  }
  return true;
}

function hasAuditIgnore(obj) {
  let cur = obj;
  while (cur) {
    if (cur.userData && cur.userData.auditIgnore === true) return true;
    cur = cur.parent;
  }
  return false;
}

/**
 * Computes the world-space Box3 of `root`, strictly skipping any hidden node (`obj.visible === false`)
 * and its entire descendant subtree. Handles Mesh, InstancedMesh, SkinnedMesh, Points, Line, and Sprite.
 *
 * @param {THREE.Object3D} root
 * @param {THREE.Box3} [target]
 * @returns {THREE.Box3}
 */
export function computeVisibleBox3(root, target = new THREE.Box3()) {
  target.makeEmpty();
  if (!root || root.visible === false) return target;

  root.updateMatrixWorld(true);
  const tmpBox = new THREE.Box3();
  const instBox = new THREE.Box3();
  const instMatrix = new THREE.Matrix4();
  const worldMatrix = new THREE.Matrix4();
  const sPos = new THREE.Vector3();
  const sQuat = new THREE.Quaternion();
  const sScale = new THREE.Vector3();

  const visit = (node) => {
    if (!node || node.visible === false) return;

    if (node.isInstancedMesh && node.geometry) {
      const geom = node.geometry;
      if (!geom.boundingBox) geom.computeBoundingBox();
      if (geom.boundingBox && !geom.boundingBox.isEmpty()) {
        const count = typeof node.count === 'number' ? node.count : 0;
        for (let i = 0; i < count; i++) {
          node.getMatrixAt(i, instMatrix);
          worldMatrix.multiplyMatrices(node.matrixWorld, instMatrix);
          instBox.copy(geom.boundingBox).applyMatrix4(worldMatrix);
          target.union(instBox);
        }
      }
    } else if (node.isSkinnedMesh && node.geometry) {
      if (typeof node.computeBoundingBox === 'function') {
        node.computeBoundingBox();
      }
      const b = node.boundingBox || node.geometry.boundingBox;
      if (b && !b.isEmpty()) {
        tmpBox.copy(b).applyMatrix4(node.matrixWorld);
        target.union(tmpBox);
      }
    } else if ((node.isMesh || node.isPoints || node.isLine) && node.geometry) {
      const geom = node.geometry;
      if (!geom.boundingBox) geom.computeBoundingBox();
      if (geom.boundingBox && !geom.boundingBox.isEmpty()) {
        tmpBox.copy(geom.boundingBox).applyMatrix4(node.matrixWorld);
        target.union(tmpBox);
      }
    } else if (node.isSprite) {
      node.matrixWorld.decompose(sPos, sQuat, sScale);
      const hx = Math.abs(sScale.x) * 0.5;
      const hy = Math.abs(sScale.y) * 0.5;
      const hz = Math.max(hx, hy) * 0.1;
      tmpBox.min.set(sPos.x - hx, sPos.y - hy, sPos.z - hz);
      tmpBox.max.set(sPos.x + hx, sPos.y + hy, sPos.z + hz);
      target.union(tmpBox);
    }

    const children = node.children;
    if (children && children.length > 0) {
      for (let i = 0; i < children.length; i++) {
        visit(children[i]);
      }
    }
  };

  visit(root);
  return target;
}

function isPuppetObject(obj) {
  if (!obj || typeof obj !== 'object') return false;
  const ud = obj.userData || {};
  if (ud.isPlushPuppet === true || Boolean(ud.puppetRig)) return true;
  // Direct properties (when puppet wrapper or augmented Object3D carries refs)
  if (obj.headGroup && obj.bodyRoot) return true;
  // Named hierarchy check on Object3D
  if (typeof obj.getObjectByName === 'function') {
    const hasHead = Boolean(obj.getObjectByName('headGroup'));
    const hasBody = Boolean(obj.getObjectByName('bodyRoot'));
    if (hasHead && hasBody) return true;
  }
  if (obj.name === 'PlushFeltPuppet3D') return true;
  return false;
}

function isDescendantOf(child, potentialAncestor) {
  let cur = child;
  while (cur) {
    if (cur === potentialAncestor) return true;
    cur = cur.parent;
  }
  return false;
}

function normalizeProvidedActors(actors) {
  if (!Array.isArray(actors)) return [];
  const out = [];
  const seen = new Set();

  for (let i = 0; i < actors.length; i++) {
    const entry = actors[i];
    if (!entry) continue;

    let obj = null;
    let id = null;
    let name = null;
    let airborne = false;
    let headGroup = null;
    let legL = null;
    let legR = null;

    if (entry.isObject3D) {
      obj = entry;
    } else if (entry.object && entry.object.isObject3D) {
      obj = entry.object;
      id = entry.id || null;
      name = entry.name || null;
      airborne = Boolean(entry.airborne);
      headGroup = entry.headGroup || null;
      legL = entry.legL || null;
      legR = entry.legR || null;
    } else if (entry.root && entry.root.isObject3D) {
      // Direct return value from createPlushFeltPuppet()
      obj = entry.root;
      id = entry.id || entry.name || null;
      name = entry.name || null;
      airborne = Boolean(entry.airborne);
      headGroup = entry.headGroup || null;
      legL = entry.legL || null;
      legR = entry.legR || null;
    }

    if (!obj || seen.has(obj.uuid)) continue;
    seen.add(obj.uuid);

    const resolvedName = String(name || obj.name || id || `actor_${i}`);
    const resolvedId = String(id || obj.userData?.id || resolvedName);
    out.push({
      id: resolvedId,
      name: resolvedName,
      object: obj,
      airborne: airborne || Boolean(obj.userData?.airborne),
      headGroup: headGroup || obj.headGroup || (typeof obj.getObjectByName === 'function' ? obj.getObjectByName('headGroup') : null),
      legL,
      legR,
      autoDiscovered: false,
    });
  }

  return out;
}

function discoverActorsInScene(scene, existingActors) {
  const result = [...existingActors];
  if (!scene || typeof scene.traverse !== 'function') {
    return { actors: result, autoDiscoveredIds: [] };
  }

  const coveredRoots = existingActors.map((a) => a.object);
  const autoDiscoveredIds = [];
  const usedIds = new Set(existingActors.map((a) => a.id));

  const visit = (node) => {
    if (!node || node.visible === false || hasAuditIgnore(node)) return;

    // Skip if already represented by a provided actor
    if (coveredRoots.some((r) => r === node || isDescendantOf(node, r))) return;

    if (node !== scene && isPuppetObject(node)) {
      // Avoid adding an ancestor of an already-registered actor if they refer to the same puppet
      if (!coveredRoots.some((r) => isDescendantOf(r, node))) {
        const baseId = String(node.userData?.id || node.name || `puppet_${result.length}`);
        let id = baseId;
        let k = 1;
        while (usedIds.has(id)) id = `${baseId}_${k++}`;
        usedIds.add(id);

        result.push({
          id,
          name: String(node.name || id),
          object: node,
          airborne: Boolean(node.userData?.airborne),
          headGroup: node.headGroup || (typeof node.getObjectByName === 'function' ? node.getObjectByName('headGroup') : null),
          legL: null,
          legR: null,
          autoDiscovered: true,
        });
        coveredRoots.push(node);
        autoDiscoveredIds.push(id);
      }
      // Do not descend into puppet children looking for nested puppets
      return;
    }

    const children = node.children;
    if (children && children.length > 0) {
      for (let i = 0; i < children.length; i++) {
        visit(children[i]);
      }
    }
  };

  visit(scene);
  return { actors: result, autoDiscoveredIds };
}

function collectActorSubtreeUuids(actors) {
  const set = new Set();
  for (const a of actors) {
    if (!a.object || typeof a.object.traverse !== 'function') continue;
    a.object.traverse((n) => set.add(n.uuid));
  }
  return set;
}

function isTransparentFxMesh(mesh) {
  if (mesh.userData?.isSolidObstacle === true) return false;
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  if (!mats.length) return false;
  return mats.every((m) => m && ((m.transparent && (m.opacity ?? 1) < 0.5) || m.depthWrite === false));
}

function resolveSolidMeshes(scene, providedSolidMeshes, actorMeshUuids) {
  const entries = [];
  const seen = new Set();

  const addMesh = (mesh, label) => {
    if (!mesh || !mesh.isMesh || !mesh.geometry) return;
    if (seen.has(mesh.uuid) || actorMeshUuids.has(mesh.uuid)) return;
    if (hasAuditIgnore(mesh)) return;
    seen.add(mesh.uuid);
    entries.push({
      id: label || mesh.userData?.id || mesh.name || `solid_${entries.length}`,
      mesh,
    });
  };

  if (Array.isArray(providedSolidMeshes)) {
    for (let i = 0; i < providedSolidMeshes.length; i++) {
      const item = providedSolidMeshes[i];
      if (!item) continue;
      const obj = item.isObject3D ? item : (item.object && item.object.isObject3D ? item.object : null);
      const label = (!item.isObject3D && (item.id || item.name)) || obj?.name || `solid_${i}`;
      if (!obj) continue;
      if (obj.isMesh) {
        addMesh(obj, label);
      } else if (typeof obj.traverse === 'function') {
        obj.traverse((child) => {
          if (child.isMesh && !hasAuditIgnore(child) && !isTransparentFxMesh(child)) {
            addMesh(child, child.name ? `${label}/${child.name}` : label);
          }
        });
      }
    }
    return entries;
  }

  // Auto-discover solid meshes from scene
  if (!scene || typeof scene.traverse !== 'function') return entries;
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const size = new THREE.Vector3();

  scene.traverse((obj) => {
    if (!obj || !obj.isMesh || !obj.geometry) return;
    if (actorMeshUuids.has(obj.uuid)) return;
    if (hasAuditIgnore(obj)) return;
    if (obj.userData?.isGround || obj.userData?.isSky || obj.userData?.isParticle) return;

    // Check names along immediate object & parent for ground/sky/particle heuristics
    const selfName = obj.name || '';
    const parentName = obj.parent?.name || '';
    if (obj.userData?.isSolidObstacle !== true) {
      if (GROUND_NAME_RX.test(selfName) || SKY_FX_NAME_RX.test(selfName) || SKY_FX_NAME_RX.test(parentName)) {
        return;
      }
      if (isTransparentFxMesh(obj)) return;
    }

    computeVisibleBox3(obj, box);
    if (box.isEmpty()) return;
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z);
    const vol = size.x * size.y * size.z;

    if (obj.userData?.isSolidObstacle !== true) {
      // Skip giant sky domes / enclosing horizons
      if (maxDim > 55) return;
      // Skip wide flat ground/road slabs
      if (size.y < 0.25 && Math.max(size.x, size.z) > 10) return;
      // Skip tiny particles / clutter
      if (maxDim < 0.12 || vol < 0.004) return;
    }

    addMesh(obj, selfName || parentName || `solid_${entries.length}`);
  });

  return entries;
}

function aabbPenetration(boxA, boxB) {
  const ox = Math.min(boxA.max.x, boxB.max.x) - Math.max(boxA.min.x, boxB.min.x);
  if (ox <= 0) return null;
  const oy = Math.min(boxA.max.y, boxB.max.y) - Math.max(boxA.min.y, boxB.min.y);
  if (oy <= 0) return null;
  const oz = Math.min(boxA.max.z, boxB.max.z) - Math.max(boxA.min.z, boxB.min.z);
  if (oz <= 0) return null;
  return { ox, oy, oz, depth: Math.min(ox, oy, oz) };
}

function getCameraNearZ(camera) {
  const near = typeof camera.near === 'number' && Number.isFinite(camera.near) ? camera.near : 0.1;
  return camera.isPerspectiveCamera ? -Math.max(near, 1e-4) : -near;
}

function projectPointSafe(worldPt, camera, nearZ) {
  const camPt = worldPt.clone().applyMatrix4(camera.matrixWorldInverse);
  if (camPt.z > nearZ) {
    return { inFront: false, depth: -camPt.z, ndc: null };
  }
  const ndc = worldPt.clone().project(camera);
  if (!Number.isFinite(ndc.x) || !Number.isFinite(ndc.y) || !Number.isFinite(ndc.z)) {
    return { inFront: false, depth: -camPt.z, ndc: null };
  }
  return { inFront: true, depth: -camPt.z, ndc };
}

function projectBoxNdcSafe(box, camera) {
  const { min, max } = box;
  const corners = [
    new THREE.Vector3(min.x, min.y, min.z),
    new THREE.Vector3(max.x, min.y, min.z),
    new THREE.Vector3(min.x, max.y, min.z),
    new THREE.Vector3(max.x, max.y, min.z),
    new THREE.Vector3(min.x, min.y, max.z),
    new THREE.Vector3(max.x, min.y, max.z),
    new THREE.Vector3(min.x, max.y, max.z),
    new THREE.Vector3(max.x, max.y, max.z),
  ];
  const nearZ = getCameraNearZ(camera);
  const camPts = corners.map((c) => c.clone().applyMatrix4(camera.matrixWorldInverse));

  let inFrontCount = 0;
  for (let i = 0; i < 8; i++) {
    if (camPts[i].z <= nearZ) inFrontCount++;
  }
  if (inFrontCount === 0) {
    return { behindCamera: true, ndc: null, visibleNdc: null };
  }

  const pts = [];
  for (let i = 0; i < 8; i++) {
    if (camPts[i].z <= nearZ) pts.push(corners[i]);
  }
  if (inFrontCount < 8) {
    for (let e = 0; e < BOX_EDGES.length; e++) {
      const [a, b] = BOX_EDGES[e];
      const za = camPts[a].z;
      const zb = camPts[b].z;
      if ((za <= nearZ) !== (zb <= nearZ) && Math.abs(zb - za) > 1e-12) {
        const t = clamp((nearZ - za) / (zb - za), 0, 1);
        pts.push(corners[a].clone().lerp(corners[b], t));
      }
    }
  }

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of pts) {
    const q = p.clone().project(camera);
    if (!Number.isFinite(q.x) || !Number.isFinite(q.y)) continue;
    if (q.x < minX) minX = q.x;
    if (q.x > maxX) maxX = q.x;
    if (q.y < minY) minY = q.y;
    if (q.y > maxY) maxY = q.y;
  }
  if (!Number.isFinite(minX)) {
    return { behindCamera: true, ndc: null, visibleNdc: null };
  }
  return {
    behindCamera: false,
    ndc: { minX, maxX, minY, maxY },
    visibleNdc: {
      minX: clamp(minX, -1, 1),
      maxX: clamp(maxX, -1, 1),
      minY: clamp(minY, -1, 1),
      maxY: clamp(maxY, -1, 1),
    },
  };
}

function getSampleFractions(samplesPerBeat) {
  const n = Math.max(1, Math.floor(samplesPerBeat || 3));
  if (n === 3) return [0.08, 0.50, 0.92];
  if (n === 1) return [0.50];
  if (n === 2) return [0.15, 0.85];
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push(0.08 + (0.84 * i) / (n - 1));
  }
  return out;
}

function normalizeBeats(beats, duration) {
  if (Array.isArray(beats) && beats.length > 0) {
    return beats.map((b, idx) => {
      const start = Number(b.start);
      const end = Number(b.end);
      const dur = Number.isFinite(b.duration)
        ? Number(b.duration)
        : (Number.isFinite(start) && Number.isFinite(end) ? end - start : NaN);
      return {
        id: String(b.id || `beat_${idx + 1}`),
        start: Number.isFinite(start) ? start : 0,
        end: Number.isFinite(end) ? end : (Number.isFinite(start) && Number.isFinite(dur) ? start + dur : 0),
        duration: Number.isFinite(dur) ? +dur.toFixed(4) : NaN,
        wide: Boolean(b.wide || b.shotType === 'wide' || b.shotType === 'establishing'),
        focusActorId: b.focusActorId || b.focusActor || null,
      };
    });
  }

  const totalDur = Number.isFinite(duration) && duration > 0 ? duration : 0;
  if (totalDur <= 0) {
    return [{ id: 'static_frame', start: 0, end: 0, duration: 0, wide: false, focusActorId: null }];
  }
  const chunkCount = Math.max(1, Math.round(totalDur / 1.5));
  const step = totalDur / chunkCount;
  const out = [];
  for (let i = 0; i < chunkCount; i++) {
    const start = +(i * step).toFixed(4);
    const end = i === chunkCount - 1 ? +totalDur.toFixed(4) : +((i + 1) * step).toFixed(4);
    out.push({
      id: `beat_${i + 1}`,
      start,
      end,
      duration: +(end - start).toFixed(4),
      wide: false,
      focusActorId: null,
    });
  }
  return out;
}

function getActorSoleY(actor, fullBox) {
  // Prefer boot ankle/sole meshes if provided so held props cannot falsely skew ground contact
  if (actor.legL?.ankle && actor.legR?.ankle) {
    const bL = computeVisibleBox3(actor.legL.ankle);
    const bR = computeVisibleBox3(actor.legR.ankle);
    const mins = [];
    if (!bL.isEmpty()) mins.push(bL.min.y);
    if (!bR.isEmpty()) mins.push(bR.min.y);
    if (mins.length > 0) return Math.min(...mins);
  }
  return fullBox.min.y;
}

function isAirborneActor(actor, allowAirborneSet) {
  if (actor.airborne) return true;
  if (allowAirborneSet.has(actor.id.toLowerCase())) return true;
  if (allowAirborneSet.has(actor.name.toLowerCase())) return true;
  if (actor.object?.name && allowAirborneSet.has(actor.object.name.toLowerCase())) return true;
  return false;
}

/**
 * Runs the unified 5-gate runtime 3D scene audit across all beats and samples.
 */
export function runSceneAudit({
  scene,
  camera,
  actors = null,
  getGroundY = null,
  solidMeshes = null,
  beats = null,
  duration = null,
  evalAtTime = null,
  samplesPerBeat = 3,
  maxFloorFloat = 0.09,
  maxFloorSink = 0.07,
  maxInterpenetration = 0.18,
  allowAirborneNames = [],
  focusActorId = null,
} = {}) {
  if (!scene) throw new Error('runSceneAudit requires `scene` (THREE.Scene)');
  if (!camera) throw new Error('runSceneAudit requires `camera` (THREE.Camera)');

  const errors = [];
  const warnings = [];
  const samples = [];

  const allowAirborneSet = new Set(
    (Array.isArray(allowAirborneNames) ? allowAirborneNames : []).map((s) => String(s).toLowerCase())
  );

  // Evaluate initial state before discovery so animated puppets/meshes are initialized
  if (typeof evalAtTime === 'function') {
    evalAtTime(0);
  }
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);

  const providedActors = normalizeProvidedActors(actors);
  const { actors: resolvedActors, autoDiscoveredIds } = discoverActorsInScene(scene, providedActors);

  if (providedActors.length > 0 && autoDiscoveredIds.length > 0) {
    warnings.push({
      code: 'AUTO_DISCOVERED_ACTOR',
      beatId: null,
      t: 0,
      message: `Caller passed ${providedActors.length} actor(s) but scene contains ${autoDiscoveredIds.length} additional visible puppet(s) (${autoDiscoveredIds.join(', ')}) — automatically included in audit!`,
    });
  }

  const actorMeshUuids = collectActorSubtreeUuids(resolvedActors);
  const solidEntries = resolveSolidMeshes(scene, solidMeshes, actorMeshUuids);

  const normalizedBeats = normalizeBeats(beats, duration);
  const resolvedDuration = Number.isFinite(duration)
    ? duration
    : normalizedBeats.reduce((m, b) => Math.max(m, Number.isFinite(b.end) ? b.end : 0), 0);

  const fractions = getSampleFractions(samplesPerBeat);
  const raycaster = new THREE.Raycaster();
  const camPos = new THREE.Vector3();
  const camForward = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const rayDir = new THREE.Vector3();
  const tmpPos = new THREE.Vector3();
  const tmpCenter = new THREE.Vector3();
  const tmpSize = new THREE.Vector3();
  const dt = 1 / 60;

  const beatSummaries = [];

  for (const beat of normalizedBeats) {
    const beatErrStart = errors.length;
    const beatWarnStart = warnings.length;
    const beatSpan = Number.isFinite(beat.duration) && beat.duration > 0
      ? beat.duration
      : Math.max(0, beat.end - beat.start);
    const beatFractions = beatSpan > 0 ? fractions : [0];

    for (const u of beatFractions) {
      const t = +(beat.start + beatSpan * u).toFixed(4);

      if (typeof evalAtTime === 'function') {
        evalAtTime(t);
      }
      scene.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);
      if (typeof camera.updateProjectionMatrix === 'function') {
        camera.updateProjectionMatrix();
      }
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();

      camera.getWorldPosition(camPos);
      camera.getWorldDirection(camForward).normalize();
      camRight.crossVectors(camForward, WORLD_UP);
      if (camRight.lengthSq() < 1e-8) camRight.set(1, 0, 0);
      else camRight.normalize();
      const nearZ = getCameraNearZ(camera);

      // Measure all currently visible actors
      const activeActors = [];
      for (const actor of resolvedActors) {
        if (!isEffectivelyVisible(actor.object)) continue;
        const box = computeVisibleBox3(actor.object);
        if (box.isEmpty()) continue;

        box.getCenter(tmpCenter);
        box.getSize(tmpSize);
        actor.object.getWorldPosition(tmpPos);
        const soleY = getActorSoleY(actor, box);
        const proj = projectBoxNdcSafe(box, camera);

        const headWorld = actor.headGroup
          ? actor.headGroup.getWorldPosition(new THREE.Vector3())
          : new THREE.Vector3(tmpCenter.x, box.min.y + tmpSize.y * 0.86, tmpCenter.z);
        const headTopWorld = new THREE.Vector3(tmpCenter.x, box.max.y, tmpCenter.z);
        const chestWorld = new THREE.Vector3(tmpCenter.x, box.min.y + tmpSize.y * 0.58, tmpCenter.z);
        const feetWorld = new THREE.Vector3(tmpCenter.x, soleY, tmpCenter.z);
        const shoulderOffset = Math.min(Math.max(tmpSize.x, tmpSize.z) * 0.24, 0.20);
        const shoulderWorld = new THREE.Vector3(
          tmpCenter.x + camRight.x * shoulderOffset,
          box.min.y + tmpSize.y * 0.68,
          tmpCenter.z + camRight.z * shoulderOffset
        );

        const headTopProj = projectPointSafe(headTopWorld, camera, nearZ);
        const chestProj = projectPointSafe(chestWorld, camera, nearZ);
        const feetProj = projectPointSafe(feetWorld, camera, nearZ);

        activeActors.push({
          actor,
          box,
          center: tmpCenter.clone(),
          size: tmpSize.clone(),
          worldPos: tmpPos.clone(),
          soleY,
          headWorld,
          headTopWorld,
          chestWorld,
          feetWorld,
          shoulderWorld,
          proj,
          headTopProj,
          chestProj,
          feetProj,
          distToCam: camPos.distanceTo(chestWorld),
        });
      }

      // Compute visible solid mesh list & AABBs once per sample
      const visibleSolidMeshes = [];
      const solidBoxes = [];
      for (const se of solidEntries) {
        if (!isEffectivelyVisible(se.mesh)) continue;
        const sb = computeVisibleBox3(se.mesh);
        if (sb.isEmpty()) continue;
        visibleSolidMeshes.push(se.mesh);
        solidBoxes.push({ id: se.id, mesh: se.mesh, box: sb });
      }

      // -----------------------------------------------------------------
      // GATE 1: GROUND CONTACT (`soleY` vs `getGroundY(x, z)`)
      // -----------------------------------------------------------------
      if (typeof getGroundY === 'function') {
        for (const a of activeActors) {
          if (isAirborneActor(a.actor, allowAirborneSet)) continue;
          const groundY = getGroundY(a.worldPos.x, a.worldPos.z);
          if (!Number.isFinite(groundY)) {
            errors.push({
              code: 'GROUND_NAN',
              beatId: beat.id,
              t,
              actorId: a.actor.id,
              message: `getGroundY(${roundNum(a.worldPos.x, 2)}, ${roundNum(a.worldPos.z, 2)}) returned non-finite value for "${a.actor.id}"`,
            });
            continue;
          }
          const deltaY = a.soleY - groundY;
          if (deltaY > maxFloorFloat) {
            errors.push({
              code: 'GROUND_FLOAT',
              beatId: beat.id,
              t,
              actorId: a.actor.id,
              measured: { soleY: roundNum(a.soleY), groundY: roundNum(groundY), deltaY: roundNum(deltaY) },
              threshold: { maxFloorFloat },
              message: `Actor "${a.actor.id}" floats +${roundNum(deltaY, 3)}u above ground (soleY=${roundNum(a.soleY, 3)}, groundY=${roundNum(groundY, 3)}, max=${maxFloorFloat})`,
            });
          } else if (deltaY < -maxFloorSink) {
            errors.push({
              code: 'GROUND_SINK',
              beatId: beat.id,
              t,
              actorId: a.actor.id,
              measured: { soleY: roundNum(a.soleY), groundY: roundNum(groundY), deltaY: roundNum(deltaY) },
              threshold: { maxFloorSink },
              message: `Actor "${a.actor.id}" sinks ${roundNum(deltaY, 3)}u below ground (soleY=${roundNum(a.soleY, 3)}, groundY=${roundNum(groundY, 3)}, maxSink=${maxFloorSink})`,
            });
          }
        }
      }

      // -----------------------------------------------------------------
      // GATE 2: 3D INTERPENETRATION (Actor-Actor & Actor-Obstacle)
      // -----------------------------------------------------------------
      for (let i = 0; i < activeActors.length; i++) {
        const a = activeActors[i];
        for (let j = i + 1; j < activeActors.length; j++) {
          const b = activeActors[j];
          const pen = aabbPenetration(a.box, b.box);
          if (pen && pen.depth > maxInterpenetration) {
            errors.push({
              code: 'ACTOR_INTERPENETRATION',
              beatId: beat.id,
              t,
              actorId: `${a.actor.id}<->${b.actor.id}`,
              measured: {
                depth: roundNum(pen.depth),
                overlapX: roundNum(pen.ox),
                overlapY: roundNum(pen.oy),
                overlapZ: roundNum(pen.oz),
              },
              threshold: { maxInterpenetration },
              message: `Actors "${a.actor.id}" and "${b.actor.id}" interpenetrate by ${roundNum(pen.depth, 3)}u (> ${maxInterpenetration}u)`,
            });
          }
        }

        for (const sb of solidBoxes) {
          if (sb.mesh.userData?.allowOverlap === true) continue;
          const pen = aabbPenetration(a.box, sb.box);
          if (pen && pen.depth > maxInterpenetration) {
            errors.push({
              code: 'OBSTACLE_INTERPENETRATION',
              beatId: beat.id,
              t,
              actorId: a.actor.id,
              measured: {
                obstacleId: sb.id,
                depth: roundNum(pen.depth),
                overlapX: roundNum(pen.ox),
                overlapY: roundNum(pen.oy),
                overlapZ: roundNum(pen.oz),
              },
              threshold: { maxInterpenetration },
              message: `Actor "${a.actor.id}" interpenetrates solid obstacle "${sb.id}" by ${roundNum(pen.depth, 3)}u (> ${maxInterpenetration}u)`,
            });
          }
        }
      }

      // Identify focus actor for this sample/beat
      const desiredFocusId = beat.focusActorId || focusActorId;
      let focusActor = null;
      if (desiredFocusId) {
        focusActor = activeActors.find(
          (a) => a.actor.id === desiredFocusId || a.actor.name === desiredFocusId
        ) || null;
      }
      if (!focusActor && activeActors.length > 0) {
        // Pick on-screen actor closest to screen center; fallback to nearest actor
        let bestScore = Infinity;
        for (const a of activeActors) {
          if (a.chestProj.inFront && a.chestProj.ndc) {
            const centerDist = Math.hypot(a.chestProj.ndc.x, a.chestProj.ndc.y);
            if (centerDist < bestScore) {
              bestScore = centerDist;
              focusActor = a;
            }
          }
        }
        if (!focusActor) focusActor = activeActors[0];
      }

      // -----------------------------------------------------------------
      // GATE 3: MULTI-RAY MESH SIGHTLINE (`THREE.Raycaster`, 3 rays)
      // -----------------------------------------------------------------
      if (visibleSolidMeshes.length > 0) {
        for (const a of activeActors) {
          // Always check focus actor; also check any other actor currently inside the camera frustum
          const onScreen = !a.proj.behindCamera && a.proj.ndc &&
            a.proj.ndc.maxX >= -1.05 && a.proj.ndc.minX <= 1.05 &&
            a.proj.ndc.maxY >= -1.05 && a.proj.ndc.minY <= 1.05;
          if (a !== focusActor && !onScreen) continue;

          const targets = [
            { label: 'head', pt: a.headWorld },
            { label: 'chest', pt: a.chestWorld },
            { label: 'shoulder', pt: a.shoulderWorld },
          ];
          const blockedRays = [];

          for (const tgt of targets) {
            rayDir.subVectors(tgt.pt, camPos);
            const distToTarget = rayDir.length();
            if (distToTarget < 1e-4) continue;
            rayDir.divideScalar(distToTarget);

            raycaster.set(camPos, rayDir);
            raycaster.near = 0.01;
            raycaster.far = distToTarget * 0.92;
            const hits = raycaster.intersectObjects(visibleSolidMeshes, false);
            const hit = hits.find((h) => h.distance > 1e-4 && h.distance < distToTarget * 0.92);
            if (hit) {
              blockedRays.push({
                ray: tgt.label,
                blocker: hit.object.name || hit.object.parent?.name || hit.object.uuid.slice(0, 8),
                hitDist: roundNum(hit.distance, 3),
                actorDist: roundNum(distToTarget, 3),
              });
            }
          }

          if (blockedRays.length >= 2) {
            const blockers = [...new Set(blockedRays.map((r) => r.blocker))].join(', ');
            errors.push({
              code: 'SIGHTLINE_OCCLUDED',
              beatId: beat.id,
              t,
              actorId: a.actor.id,
              measured: { occludedRays: blockedRays.length, totalRays: 3, blockedRays },
              threshold: { maxOccludedRays: 1 },
              message: `Sightline to "${a.actor.id}" occluded (${blockedRays.length}/3 rays blocked by ${blockers})`,
            });
          } else if (blockedRays.length === 1) {
            warnings.push({
              code: 'SIGHTLINE_PARTIAL_OCCLUSION',
              beatId: beat.id,
              t,
              actorId: a.actor.id,
              measured: { occludedRays: 1, totalRays: 3, blockedRays },
              message: `Partial sightline grazing on "${a.actor.id}" (1/3 ray hit ${blockedRays[0].blocker})`,
            });
          }
        }
      }

      // -----------------------------------------------------------------
      // GATE 4: VIEWPORT FRAMING & HEADROOM (Focus Actor)
      // -----------------------------------------------------------------
      if (focusActor) {
        const fa = focusActor;
        const headNdc = fa.headTopProj.inFront ? fa.headTopProj.ndc : null;
        const chestNdc = fa.chestProj.inFront ? fa.chestProj.ndc : null;
        const feetNdc = fa.feetProj.inFront ? fa.feetProj.ndc : null;

        const keyPts = [headNdc, chestNdc, feetNdc].filter(Boolean);
        const completelyOffScreen =
          fa.proj.behindCamera ||
          keyPts.length === 0 ||
          (chestNdc && (Math.abs(chestNdc.x) > 1.05 || Math.abs(chestNdc.y) > 1.05) &&
            keyPts.every((p) => Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.05));

        if (completelyOffScreen) {
          errors.push({
            code: 'ACTOR_OFF_SCREEN',
            beatId: beat.id,
            t,
            actorId: fa.actor.id,
            measured: {
              behindCamera: fa.proj.behindCamera,
              chestNdc: chestNdc ? { x: roundNum(chestNdc.x, 3), y: roundNum(chestNdc.y, 3) } : null,
            },
            threshold: { maxAbsNdc: 1.05 },
            message: `Focus actor "${fa.actor.id}" is off-screen or behind camera!`,
          });
        } else {
          if (headNdc && headNdc.y > 0.98) {
            errors.push({
              code: 'HEAD_CLIPPED',
              beatId: beat.id,
              t,
              actorId: fa.actor.id,
              measured: { headNdcY: roundNum(headNdc.y, 3) },
              threshold: { maxHeadNdcY: 0.98 },
              message: `Focus actor "${fa.actor.id}" head clipped at top of frame (ndc.y=${roundNum(headNdc.y, 3)} > 0.98)`,
            });
          } else if (headNdc && headNdc.y > 0.92) {
            warnings.push({
              code: 'HEADROOM_TIGHT',
              beatId: beat.id,
              t,
              actorId: fa.actor.id,
              measured: { headNdcY: roundNum(headNdc.y, 3) },
              message: `Focus actor "${fa.actor.id}" headroom is tight (ndc.y=${roundNum(headNdc.y, 3)})`,
            });
          }

          const heightFrac = fa.proj.visibleNdc
            ? Math.max(0, fa.proj.visibleNdc.maxY - fa.proj.visibleNdc.minY) * 0.5
            : 0;
          if (!beat.wide && heightFrac < 0.08) {
            errors.push({
              code: 'ACTOR_TOO_SMALL',
              beatId: beat.id,
              t,
              actorId: fa.actor.id,
              measured: { heightFrac: roundNum(heightFrac, 4) },
              threshold: { minHeightFrac: 0.08 },
              message: `Focus actor "${fa.actor.id}" is too tiny in frame (heightFrac=${roundNum(heightFrac, 3)} < 0.08 on non-wide beat)`,
            });
          }
        }
      }

      // Record sample telemetry before t + 1/60 probe mutates scene time
      samples.push({
        beatId: beat.id,
        t,
        u: roundNum(u, 3),
        camPos: { x: roundNum(camPos.x, 3), y: roundNum(camPos.y, 3), z: roundNum(camPos.z, 3) },
        focusActorId: focusActor ? focusActor.actor.id : null,
        actors: activeActors.map((a) => ({
          id: a.actor.id,
          pos: { x: roundNum(a.worldPos.x, 3), y: roundNum(a.worldPos.y, 3), z: roundNum(a.worldPos.z, 3) },
          soleY: roundNum(a.soleY, 3),
          headNdcY: a.headTopProj.inFront ? roundNum(a.headTopProj.ndc.y, 3) : null,
          heightFrac: a.proj.visibleNdc ? roundNum((a.proj.visibleNdc.maxY - a.proj.visibleNdc.minY) * 0.5, 4) : 0,
        })),
      });

      // -----------------------------------------------------------------
      // GATE 5: INTRA-BEAT CONTINUITY / ANTI-SNAP (`t + 1/60` delta check)
      // -----------------------------------------------------------------
      if (typeof evalAtTime === 'function' && t + dt < beat.end - 1e-4) {
        const camPos0 = camPos.clone();
        const actorPos0 = new Map(activeActors.map((a) => [a.actor.id, a.worldPos.clone()]));

        evalAtTime(t + dt);
        scene.updateMatrixWorld(true);
        camera.updateMatrixWorld(true);

        const camPos1 = camera.getWorldPosition(new THREE.Vector3());
        const camJump = camPos1.distanceTo(camPos0);
        if (camJump > 3.5) {
          errors.push({
            code: 'CAMERA_INTRA_BEAT_SNAP',
            beatId: beat.id,
            t,
            measured: { deltaDist: roundNum(camJump, 3), dt: roundNum(dt, 4) },
            threshold: { maxCamJumpPerFrame: 3.5 },
            message: `Intra-beat 1-frame camera teleport detected: jumped ${roundNum(camJump, 2)}u (> 3.5u) between t=${t}s and t=${roundNum(t + dt, 4)}s`,
          });
        }

        for (const actor of resolvedActors) {
          const p0 = actorPos0.get(actor.id);
          if (!p0 || !isEffectivelyVisible(actor.object)) continue;
          const p1 = actor.object.getWorldPosition(new THREE.Vector3());
          const aJump = p1.distanceTo(p0);
          if (aJump > 1.2) {
            errors.push({
              code: 'ACTOR_INTRA_BEAT_SNAP',
              beatId: beat.id,
              t,
              actorId: actor.id,
              measured: { deltaDist: roundNum(aJump, 3), dt: roundNum(dt, 4) },
              threshold: { maxActorJumpPerFrame: 1.2 },
              message: `Intra-beat 1-frame actor teleport on "${actor.id}": jumped ${roundNum(aJump, 2)}u (> 1.2u) between t=${t}s and t=${roundNum(t + dt, 4)}s`,
            });
          }
        }
      }
    }

    const beatErrCount = errors.length - beatErrStart;
    const beatWarnCount = warnings.length - beatWarnStart;
    beatSummaries.push({
      id: beat.id,
      start: beat.start,
      end: beat.end,
      duration: beat.duration,
      sampleCount: beatFractions.length,
      errorCount: beatErrCount,
      warningCount: beatWarnCount,
      passed: beatErrCount === 0,
    });
  }

  const errorsByCode = {};
  for (const e of errors) {
    errorsByCode[e.code] = (errorsByCode[e.code] || 0) + 1;
  }

  return {
    passed: errors.length === 0,
    generatedAt: new Date().toISOString(),
    duration: roundNum(resolvedDuration, 3),
    stats: {
      actorCount: resolvedActors.length,
      autoDiscoveredActors: autoDiscoveredIds.length,
      solidMeshCount: solidEntries.length,
      beatCount: beatSummaries.length,
      sampleCount: samples.length,
      errorCount: errors.length,
      warningCount: warnings.length,
      errorsByCode,
    },
    beats: beatSummaries,
    errors,
    warnings,
    samples,
  };
}

export default runSceneAudit;
