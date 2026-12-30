import * as THREE from 'three';

/**
 * Automated Visual Audit Engineer for Three.js scenes (3D & 2.5D, 16:9 & 9:16).
 *
 * Shared Coordinate Contract:
 * - Three.js standard right-handed Y-up (`WORLD_UP = (0, 1, 0)`).
 * - `camForward` = unit viewing direction (`camera.getWorldDirection(...)`), horizontal `camForwardXZ`.
 * - `camRight = cross(camForward, WORLD_UP).normalize()` (Screen Right `+X`).
 * - `camUp = cross(camRight, camForward).normalize()` (Screen Up `+Y`).
 * - NDC via `.project(camera)`: `x in [-1, 1]` (left->right), `y in [-1, 1]` (bottom->top), `z in [-1, 1]` (near->far).
 * - `headroomRatio = (1 - maxNdcY) / 2`, `footroomRatio = (minNdcY + 1) / 2`.
 */

const WORLD_UP = new THREE.Vector3(0, 1, 0);

const BOX_EDGES = [
  [0, 1], [2, 3], [4, 5], [6, 7], // X edges
  [0, 2], [1, 3], [4, 6], [5, 7], // Y edges
  [0, 4], [1, 5], [2, 6], [3, 7], // Z edges
];

const ROLE_PRIORITIES = {
  hero: 10,
  lead: 10,
  primary: 10,
  protagonist: 10,
  secondary: 5,
  supporting: 5,
  background: 1,
  extra: 1,
};

export const DEFAULT_OPTIONS = Object.freeze({
  aspectPreset: 'auto',          // 'auto' | '9:16' | '16:9'
  shotType: 'standard',          // 'standard' | 'closeup' | 'medium' | 'wide' | 'establishing'
  failOnWarnings: false,
  maxOverlapRatio: 0.10,
  criticalOverlapRatio: 0.15,
  maxPropOcclusionRatio: 0.05,
  tangentTolerance: 0.03,        // normalized screen units (= 0.06 NDC)
  sideMargin: 0.04,              // normalized screen width margin per side
  minHeadroom: null,             // auto: 0.04 (16:9), 0.08 (9:16)
  maxHeadroom: null,             // auto: 0.30 (16:9), 0.35 (9:16)
  hardHeadClipNdcY: 0.98,
  bottomUiSafeRatio: null,       // auto: 0.22 (9:16), 0 (16:9)
  flatThicknessRatio: 0.05,      // local minDim / midDim threshold for 2.5D auto-detection
  minGrazingAngleDeg: 25,        // 2.5D warning threshold
  criticalGrazingAngleDeg: 12,   // 2.5D error threshold
  clearanceNdc: 0.06,            // horizontal buffer added when separating overlaps/occlusions
  headroomBufferNdc: 0.02,       // headroom clearance buffer when stepping back
  edgeBufferNdc: 0.02,           // inward buffer when correcting edge clips
  headHeightRatio: 0.92,
  eyeHeightRatio: 0.91,
  chestHeightRatio: 0.65,
});

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function roundNum(v, decimals = 6) {
  if (!Number.isFinite(v)) return 0;
  const factor = 10 ** decimals;
  const r = Math.round(v * factor) / factor;
  return Object.is(r, -0) ? 0 : r;
}

function vecToPlain(v, decimals = 6) {
  return {
    x: roundNum(v.x, decimals),
    y: roundNum(v.y, decimals),
    z: roundNum(v.z, decimals),
  };
}

/**
 * Compute camera world position and standard basis vectors per the shared math contract.
 */
export function getCameraBasis(camera) {
  camera.updateMatrixWorld(true);
  if (typeof camera.updateProjectionMatrix === 'function') {
    camera.updateProjectionMatrix();
  }
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();

  const camPos = new THREE.Vector3();
  camera.getWorldPosition(camPos);

  const camForward = camera.getWorldDirection(new THREE.Vector3());
  if (camForward.lengthSq() < 1e-12) {
    camForward.set(0, 0, -1);
  } else {
    camForward.normalize();
  }

  const camRight = new THREE.Vector3().crossVectors(camForward, WORLD_UP);
  if (camRight.lengthSq() < 1e-8) {
    // Degenerate straight-up / straight-down camera fallback: extract camera local +X.
    camRight.setFromMatrixColumn(camera.matrixWorld, 0);
    if (camRight.lengthSq() < 1e-12) {
      camRight.set(1, 0, 0);
    }
  }
  camRight.normalize();

  const camUp = new THREE.Vector3().crossVectors(camRight, camForward).normalize();

  const camForwardXZ = new THREE.Vector3(camForward.x, 0, camForward.z);
  if (camForwardXZ.lengthSq() < 1e-8) {
    // Fallback when looking straight vertically: project camUp onto XZ.
    camForwardXZ.set(camUp.x, 0, camUp.z);
    if (camForwardXZ.lengthSq() < 1e-8) {
      camForwardXZ.set(0, 0, -1);
    }
  }
  camForwardXZ.normalize();

  const toCam = camForward.clone().negate();
  const toCamXZ = camForwardXZ.clone().negate();

  const camRightXZ = new THREE.Vector3(camRight.x, 0, camRight.z);
  if (camRightXZ.lengthSq() < 1e-8) {
    camRightXZ.set(1, 0, 0);
  } else {
    camRightXZ.normalize();
  }

  return { camPos, camForward, camForwardXZ, toCam, toCamXZ, camRight, camRightXZ, camUp };
}

function resolveAspect(camera, options) {
  let aspectRatio = options.aspectRatio;
  if (!(typeof aspectRatio === 'number' && Number.isFinite(aspectRatio) && aspectRatio > 0)) {
    if (camera.isPerspectiveCamera || (typeof camera.aspect === 'number' && Number.isFinite(camera.aspect) && camera.aspect > 0)) {
      aspectRatio = camera.aspect;
    } else if (
      camera.isOrthographicCamera &&
      Number.isFinite(camera.right - camera.left) &&
      Number.isFinite(camera.top - camera.bottom) &&
      Math.abs(camera.top - camera.bottom) > 1e-8
    ) {
      aspectRatio = Math.abs((camera.right - camera.left) / (camera.top - camera.bottom));
    } else {
      aspectRatio = 16 / 9;
    }
  }

  let aspectPreset = options.aspectPreset || 'auto';
  if (aspectPreset !== '9:16' && aspectPreset !== '16:9') {
    if (aspectRatio <= 0.75) {
      aspectPreset = '9:16';
    } else if (aspectRatio >= 1.2) {
      aspectPreset = '16:9';
    } else {
      aspectPreset = 'square';
    }
  }

  return { aspectRatio, aspectPreset };
}

function resolveOptions(camera, rawOptions = {}) {
  const merged = { ...DEFAULT_OPTIONS, ...(rawOptions || {}) };
  const { aspectRatio, aspectPreset } = resolveAspect(camera, merged);
  const isVertical = aspectPreset === '9:16';

  const minHeadroom = merged.minHeadroom != null ? merged.minHeadroom : (isVertical ? 0.08 : 0.04);
  const maxHeadroom = merged.maxHeadroom != null ? merged.maxHeadroom : (isVertical ? 0.35 : 0.30);
  const bottomUiSafeRatio = merged.bottomUiSafeRatio != null ? merged.bottomUiSafeRatio : (isVertical ? 0.22 : 0);

  return {
    ...merged,
    aspectRatio,
    aspectPreset,
    isVertical,
    minHeadroom,
    maxHeadroom,
    bottomUiSafeRatio,
    tangentTolNdc: merged.tangentTolerance * 2,
    safeMinX: -1 + 2 * merged.sideMargin,
    safeMaxX: 1 - 2 * merged.sideMargin,
    maxAllowedNdcY: 1 - 2 * minHeadroom,
    bottomUiMaxNdcY: -1 + 2 * bottomUiSafeRatio,
  };
}

function normalizeEntries(entries, prefix) {
  if (!Array.isArray(entries)) return [];
  const usedIds = new Set();
  const result = [];

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (!entry) continue;

    const isDescriptor =
      typeof entry === 'object' &&
      entry.object &&
      typeof entry.object.updateMatrixWorld === 'function';

    const object = isDescriptor ? entry.object : entry;
    if (!object || typeof object.updateMatrixWorld !== 'function') {
      continue;
    }

    const ud = object.userData || {};
    const baseId =
      (isDescriptor && entry.id != null ? String(entry.id) : null) ||
      (ud.id != null ? String(ud.id) : null) ||
      (object.name && String(object.name).trim() ? String(object.name).trim() : `${prefix}_${i}`);

    let id = baseId;
    let suffix = 1;
    while (usedIds.has(id)) {
      id = `${baseId}_${suffix++}`;
    }
    usedIds.add(id);

    const name =
      (isDescriptor && entry.name != null ? String(entry.name) : null) ||
      (object.name && String(object.name).trim() ? String(object.name).trim() : id);

    const role = (isDescriptor && entry.role) || ud.role || null;
    const roleKey = typeof role === 'string' ? role.toLowerCase() : '';
    const defaultPriority = ROLE_PRIORITIES[roleKey] ?? 0;
    const explicitPriority = isDescriptor && typeof entry.priority === 'number'
      ? entry.priority
      : (typeof ud.priority === 'number' ? ud.priority : null);
    const priority = explicitPriority != null ? explicitPriority : defaultPriority;

    const explicitIs25D = isDescriptor && typeof entry.is25D === 'boolean'
      ? entry.is25D
      : (typeof ud.is25D === 'boolean' ? ud.is25D : null);

    const rawPlaneNormal = (isDescriptor && entry.planeNormal) || ud.planeNormal || null;
    const planeNormalSpace =
      (isDescriptor && entry.planeNormalSpace) ||
      ud.planeNormalSpace ||
      (isDescriptor && entry.worldPlaneNormal ? 'world' : 'local');
    const worldPlaneNormal = (isDescriptor && entry.worldPlaneNormal) || ud.worldPlaneNormal || null;

    const isOtsFg = Boolean(
      (isDescriptor && entry.isOtsFg === true) ||
      ud.isOtsFg === true ||
      roleKey === 'ots_fg'
    );

    const allowCrop = isOtsFg || Boolean(
      (isDescriptor && entry.allowCrop != null ? entry.allowCrop : ud.allowCrop) || false
    );

    result.push({
      id,
      name,
      role,
      priority,
      object,
      explicitIs25D,
      rawPlaneNormal: worldPlaneNormal || rawPlaneNormal,
      planeNormalSpace,
      isOtsFg,
      allowCrop,
      headHeightRatio: isDescriptor && typeof entry.headHeightRatio === 'number' ? entry.headHeightRatio : null,
      eyeHeightRatio: isDescriptor && typeof entry.eyeHeightRatio === 'number' ? entry.eyeHeightRatio : null,
      chestHeightRatio: isDescriptor && typeof entry.chestHeightRatio === 'number' ? entry.chestHeightRatio : null,
    });
  }

  return result;
}

/**
 * Compute world-space Box3 of `root`, strictly skipping any hidden node (`obj.visible === false`)
 * and its entire descendant subtree. Prevents hidden mouth/prop/costume alternates from inflating bounds.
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

/**
 * Inspect local scaled geometry bounds to auto-detect 2.5D flat cutout/plane objects
 * and identify the thin local plane normal axis. Skips invisible subtrees.
 */
function inspectLocalFlatness(object, flatThicknessRatio) {
  if (!object || object.visible === false) {
    return { autoIs25D: false, isSprite: false, localThinAxis: new THREE.Vector3(0, 0, 1) };
  }
  if (object.isSprite) {
    return { autoIs25D: true, isSprite: true, localThinAxis: new THREE.Vector3(0, 0, 1) };
  }

  const rootPos = new THREE.Vector3();
  const rootQuat = new THREE.Quaternion();
  const rootScale = new THREE.Vector3();
  object.matrixWorld.decompose(rootPos, rootQuat, rootScale);

  // Unrotate & untranslate into object's orientation while preserving world scale.
  const unrotate = new THREE.Matrix4()
    .compose(rootPos, rootQuat, new THREE.Vector3(1, 1, 1))
    .invert();

  const localBox = new THREE.Box3();
  const corner = new THREE.Vector3();
  const childMatrix = new THREE.Matrix4();
  let foundMesh = false;
  let allSprites = true;
  let sawRenderable = false;

  const visitVisible = (child) => {
    if (!child || child.visible === false) return;
    if (child.isSprite) {
      sawRenderable = true;
    } else if (child.isMesh && child.geometry) {
      sawRenderable = true;
      allSprites = false;
      const geom = child.geometry;
      if (!geom.boundingBox) {
        geom.computeBoundingBox();
      }
      if (geom.boundingBox && !geom.boundingBox.isEmpty()) {
        childMatrix.multiplyMatrices(unrotate, child.matrixWorld);
        const bMin = geom.boundingBox.min;
        const bMax = geom.boundingBox.max;

        for (let mask = 0; mask < 8; mask++) {
          corner.set(
            (mask & 1) ? bMax.x : bMin.x,
            (mask & 2) ? bMax.y : bMin.y,
            (mask & 4) ? bMax.z : bMin.z
          );
          corner.applyMatrix4(childMatrix);
          localBox.expandByPoint(corner);
        }
        foundMesh = true;
      }
    }
    const children = child.children;
    if (children && children.length > 0) {
      for (let i = 0; i < children.length; i++) {
        visitVisible(children[i]);
      }
    }
  };

  visitVisible(object);

  if (sawRenderable && allSprites) {
    return { autoIs25D: true, isSprite: true, localThinAxis: new THREE.Vector3(0, 0, 1) };
  }

  if (!foundMesh || localBox.isEmpty()) {
    return { autoIs25D: false, isSprite: false, localThinAxis: new THREE.Vector3(0, 0, 1) };
  }

  const size = localBox.getSize(new THREE.Vector3());
  const axes = [
    { dim: Math.abs(size.x), normal: new THREE.Vector3(1, 0, 0) },
    { dim: Math.abs(size.y), normal: new THREE.Vector3(0, 1, 0) },
    { dim: Math.abs(size.z), normal: new THREE.Vector3(0, 0, 1) },
  ].sort((a, b) => a.dim - b.dim);

  const minDim = axes[0].dim;
  const midDim = axes[1].dim;
  const autoIs25D = midDim > 1e-6 && (minDim / midDim) < flatThicknessRatio;

  return {
    autoIs25D,
    isSprite: false,
    localThinAxis: axes[0].normal,
  };
}

function getWorldPlaneNormal(actor, flatness) {
  let vec = null;
  if (actor.rawPlaneNormal) {
    vec = actor.rawPlaneNormal.isVector3
      ? actor.rawPlaneNormal.clone()
      : new THREE.Vector3(
          Number(actor.rawPlaneNormal.x) || 0,
          Number(actor.rawPlaneNormal.y) || 0,
          Number(actor.rawPlaneNormal.z) || 0
        );
    if (vec.lengthSq() < 1e-12) {
      vec = flatness.localThinAxis.clone();
    } else {
      vec.normalize();
    }

    if (actor.planeNormalSpace === 'world') {
      return vec;
    }
  } else {
    vec = flatness.localThinAxis.clone();
  }

  const worldQuat = new THREE.Quaternion();
  actor.object.getWorldQuaternion(worldQuat);
  return vec.applyQuaternion(worldQuat).normalize();
}

function getBox8Corners(box) {
  const { min, max } = box;
  return [
    new THREE.Vector3(min.x, min.y, min.z), // 0
    new THREE.Vector3(max.x, min.y, min.z), // 1
    new THREE.Vector3(min.x, max.y, min.z), // 2
    new THREE.Vector3(max.x, max.y, min.z), // 3
    new THREE.Vector3(min.x, min.y, max.z), // 4
    new THREE.Vector3(max.x, min.y, max.z), // 5
    new THREE.Vector3(min.x, max.y, max.z), // 6
    new THREE.Vector3(max.x, max.y, max.z), // 7
  ];
}

function getCameraNearZ(camera) {
  const near = typeof camera.near === 'number' && Number.isFinite(camera.near) ? camera.near : 0.1;
  if (camera.isPerspectiveCamera) {
    return -Math.max(near, 1e-4);
  }
  return -near;
}

function projectWorldPointSafe(point, camera, nearZ) {
  const camPt = point.clone().applyMatrix4(camera.matrixWorldInverse);
  const inFrontOfNear = camPt.z <= nearZ;
  if (!inFrontOfNear) {
    return {
      inFrontOfNear: false,
      camDepth: -camPt.z,
      ndc: null,
    };
  }
  const ndc = point.clone().project(camera);
  if (!Number.isFinite(ndc.x) || !Number.isFinite(ndc.y) || !Number.isFinite(ndc.z)) {
    return {
      inFrontOfNear: false,
      camDepth: -camPt.z,
      ndc: null,
    };
  }
  return {
    inFrontOfNear: true,
    camDepth: -camPt.z,
    ndc,
  };
}

/**
 * Project a world-space Box3 via its 8 corners while clipping any edges that
 * straddle the camera near plane so behind-camera corners never invert NDC.
 */
function projectBox3Safe(box, camera) {
  const corners = getBox8Corners(box);
  const nearZ = getCameraNearZ(camera);

  const camPts = corners.map((c) => c.clone().applyMatrix4(camera.matrixWorldInverse));

  let cornersInFront = 0;
  let cornersBehindCamera = 0;
  let cornersBehindNear = 0;
  let minCamDepth = Infinity;
  let maxCamDepth = -Infinity;

  for (let i = 0; i < 8; i++) {
    const z = camPts[i].z;
    const depth = -z;
    if (depth < minCamDepth) minCamDepth = depth;
    if (depth > maxCamDepth) maxCamDepth = depth;

    if (z <= nearZ) {
      cornersInFront++;
    } else {
      cornersBehindNear++;
      if (z >= 0) cornersBehindCamera++;
    }
  }

  if (cornersInFront === 0) {
    return {
      behindCamera: true,
      partiallyBehindCamera: false,
      cornersBehindCamera,
      cornersBehindNear,
      minCamDepth,
      maxCamDepth,
      ndc: null,
      visibleNdc: null,
    };
  }

  const sampleWorldPts = [];
  for (let i = 0; i < 8; i++) {
    if (camPts[i].z <= nearZ) {
      sampleWorldPts.push(corners[i]);
    }
  }

  // Clip edges crossing z_cam = nearZ to obtain exact frustum-entry boundary points.
  if (cornersBehindNear > 0) {
    for (let e = 0; e < BOX_EDGES.length; e++) {
      const [a, b] = BOX_EDGES[e];
      const za = camPts[a].z;
      const zb = camPts[b].z;
      const aIn = za <= nearZ;
      const bIn = zb <= nearZ;
      if (aIn !== bIn) {
        const dz = zb - za;
        if (Math.abs(dz) > 1e-12) {
          const t = clamp((nearZ - za) / dz, 0, 1);
          sampleWorldPts.push(corners[a].clone().lerp(corners[b], t));
        }
      }
    }
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < sampleWorldPts.length; i++) {
    const p = sampleWorldPts[i].clone().project(camera);
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) continue;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }

  if (!Number.isFinite(minX)) {
    return {
      behindCamera: true,
      partiallyBehindCamera: false,
      cornersBehindCamera,
      cornersBehindNear,
      minCamDepth,
      maxCamDepth,
      ndc: null,
      visibleNdc: null,
    };
  }

  const ndc = { minX, maxX, minY, maxY, minZ, maxZ };
  const visibleNdc = {
    minX: clamp(minX, -1, 1),
    maxX: clamp(maxX, -1, 1),
    minY: clamp(minY, -1, 1),
    maxY: clamp(maxY, -1, 1),
  };

  return {
    behindCamera: false,
    partiallyBehindCamera: cornersBehindNear > 0,
    cornersBehindCamera,
    cornersBehindNear,
    minCamDepth,
    maxCamDepth,
    ndc,
    visibleNdc,
  };
}

function makeRaySafeBox(box) {
  const padded = box.clone();
  const eps = 1e-4;
  if (padded.max.x - padded.min.x < eps) {
    const mid = (padded.min.x + padded.max.x) * 0.5;
    padded.min.x = mid - eps * 0.5;
    padded.max.x = mid + eps * 0.5;
  }
  if (padded.max.y - padded.min.y < eps) {
    const mid = (padded.min.y + padded.max.y) * 0.5;
    padded.min.y = mid - eps * 0.5;
    padded.max.y = mid + eps * 0.5;
  }
  if (padded.max.z - padded.min.z < eps) {
    const mid = (padded.min.z + padded.max.z) * 0.5;
    padded.min.z = mid - eps * 0.5;
    padded.max.z = mid + eps * 0.5;
  }
  return padded;
}

function measureActor(actor, camera, basis, opts, isCharacter) {
  actor.object.updateMatrixWorld(true);

  const worldBox = computeVisibleBox3(actor.object);
  const emptyBounds =
    worldBox.isEmpty() ||
    !Number.isFinite(worldBox.min.x) ||
    !Number.isFinite(worldBox.max.x) ||
    !Number.isFinite(worldBox.min.y) ||
    !Number.isFinite(worldBox.max.y) ||
    !Number.isFinite(worldBox.min.z) ||
    !Number.isFinite(worldBox.max.z);

  const flatness = inspectLocalFlatness(actor.object, opts.flatThicknessRatio);
  const is25D = actor.explicitIs25D != null ? actor.explicitIs25D : flatness.autoIs25D;

  if (emptyBounds) {
    return {
      ...actor,
      is25D,
      isSprite: flatness.isSprite,
      emptyBounds: true,
      behindCamera: false,
      partiallyBehindCamera: false,
      cornersBehindNear: 0,
      outOfFrame: true,
      worldBox,
      rayBox: null,
      worldCenter: new THREE.Vector3(),
      worldSize: new THREE.Vector3(),
      cameraDistance: 0,
      cameraDepth: 0,
      minCamDepth: 0,
      maxCamDepth: 0,
      ndc: null,
      visibleNdc: null,
      screenWidthRatio: 0,
      screenHeightRatio: 0,
      headroomRatio: null,
      footroomRatio: null,
      anchors: null,
      grazingAngleDeg: null,
    };
  }

  const worldCenter = worldBox.getCenter(new THREE.Vector3());
  const worldSize = worldBox.getSize(new THREE.Vector3());
  const toCenter = worldCenter.clone().sub(basis.camPos);
  const cameraDistance = toCenter.length();
  const cameraDepth = toCenter.dot(basis.camForward);

  const proj = projectBox3Safe(worldBox, camera);
  const rayBox = makeRaySafeBox(worldBox);

  let outOfFrame = proj.behindCamera;
  let screenWidthRatio = 0;
  let screenHeightRatio = 0;
  let headroomRatio = null;
  let footroomRatio = null;

  if (!proj.behindCamera && proj.ndc && proj.visibleNdc) {
    const visW = Math.max(0, proj.visibleNdc.maxX - proj.visibleNdc.minX);
    const visH = Math.max(0, proj.visibleNdc.maxY - proj.visibleNdc.minY);
    const beyondFar = proj.ndc.minZ > 1;
    outOfFrame =
      beyondFar ||
      proj.ndc.maxX < -1 ||
      proj.ndc.minX > 1 ||
      proj.ndc.maxY < -1 ||
      proj.ndc.minY > 1 ||
      (visW <= 1e-9 && visH <= 1e-9);

    screenWidthRatio = visW / 2;
    screenHeightRatio = visH / 2;
    headroomRatio = (1 - proj.ndc.maxY) / 2;
    footroomRatio = (proj.ndc.minY + 1) / 2;
  }

  let anchors = null;
  let grazingAngleDeg = null;

  if (isCharacter) {
    const nearZ = getCameraNearZ(camera);
    const hHead = actor.headHeightRatio ?? opts.headHeightRatio;
    const hEye = actor.eyeHeightRatio ?? opts.eyeHeightRatio;
    const hChest = actor.chestHeightRatio ?? opts.chestHeightRatio;

    const headWorld = new THREE.Vector3(worldCenter.x, worldBox.min.y + worldSize.y * hHead, worldCenter.z);
    const eyeWorld = new THREE.Vector3(worldCenter.x, worldBox.min.y + worldSize.y * hEye, worldCenter.z);
    const chestWorld = new THREE.Vector3(worldCenter.x, worldBox.min.y + worldSize.y * hChest, worldCenter.z);

    anchors = {
      headTop: { world: headWorld, ...projectWorldPointSafe(headWorld, camera, nearZ) },
      eye: { world: eyeWorld, ...projectWorldPointSafe(eyeWorld, camera, nearZ) },
      chest: { world: chestWorld, ...projectWorldPointSafe(chestWorld, camera, nearZ) },
    };

    if (is25D && !flatness.isSprite) {
      const worldNormal = getWorldPlaneNormal(actor, flatness);
      const toCam = basis.camPos.clone().sub(worldCenter);
      if (toCam.lengthSq() > 1e-12) {
        toCam.normalize();
        const absDot = clamp(Math.abs(worldNormal.dot(toCam)), 0, 1);
        grazingAngleDeg = THREE.MathUtils.radToDeg(Math.asin(absDot));
      } else {
        grazingAngleDeg = 90;
      }
    }
  }

  return {
    ...actor,
    is25D,
    isSprite: flatness.isSprite,
    emptyBounds: false,
    behindCamera: proj.behindCamera,
    partiallyBehindCamera: proj.partiallyBehindCamera,
    cornersBehindNear: proj.cornersBehindNear,
    outOfFrame,
    worldBox,
    rayBox,
    worldCenter,
    worldSize,
    cameraDistance,
    cameraDepth,
    minCamDepth: proj.minCamDepth,
    maxCamDepth: proj.maxCamDepth,
    ndc: proj.ndc,
    visibleNdc: proj.visibleNdc,
    screenWidthRatio,
    screenHeightRatio,
    headroomRatio,
    footroomRatio,
    anchors,
    grazingAngleDeg,
  };
}

function computeRectOverlap(rectA, rectB) {
  if (!rectA || !rectB) {
    return { intersectionArea: 0, areaA: 0, areaB: 0, iou: 0, overlapRatio: 0, coverageA: 0, coverageB: 0 };
  }
  const areaA = Math.max(0, rectA.maxX - rectA.minX) * Math.max(0, rectA.maxY - rectA.minY);
  const areaB = Math.max(0, rectB.maxX - rectB.minX) * Math.max(0, rectB.maxY - rectB.minY);

  const interW = Math.max(0, Math.min(rectA.maxX, rectB.maxX) - Math.max(rectA.minX, rectB.minX));
  const interH = Math.max(0, Math.min(rectA.maxY, rectB.maxY) - Math.max(rectA.minY, rectB.minY));
  const intersectionArea = interW * interH;

  const minArea = Math.min(areaA, areaB);
  const unionArea = areaA + areaB - intersectionArea;

  return {
    intersectionArea,
    areaA,
    areaB,
    iou: unionArea > 1e-12 ? intersectionArea / unionArea : 0,
    overlapRatio: minArea > 1e-12 ? intersectionArea / minArea : 0,
    coverageA: areaA > 1e-12 ? intersectionArea / areaA : 0,
    coverageB: areaB > 1e-12 ? intersectionArea / areaB : 0,
  };
}

function buildSightlineRay(camera, basis, targetWorldPoint) {
  if (camera.isOrthographicCamera) {
    const rel = targetWorldPoint.clone().sub(basis.camPos);
    const depth = rel.dot(basis.camForward);
    const origin = targetWorldPoint.clone().addScaledVector(basis.camForward, -(depth + 1));
    return {
      ray: new THREE.Ray(origin, basis.camForward.clone()),
      distToTarget: depth + 1,
    };
  }
  const dir = targetWorldPoint.clone().sub(basis.camPos);
  const distToTarget = dir.length();
  if (distToTarget < 1e-9) {
    return { ray: null, distToTarget: 0 };
  }
  dir.divideScalar(distToTarget);
  return {
    ray: new THREE.Ray(basis.camPos.clone(), dir),
    distToTarget,
  };
}

/**
 * Test sightline rays from camera to target character's key anchors (headTop, eye, chest)
 * against a potential occluder's 3D Box3.
 */
function testLosOcclusion(camera, basis, occluder, targetChar) {
  if (!occluder.rayBox || !targetChar.anchors) return [];
  const blockedAnchors = [];
  const hitPoint = new THREE.Vector3();
  const anchorKeys = ['headTop', 'eye', 'chest'];

  for (let i = 0; i < anchorKeys.length; i++) {
    const key = anchorKeys[i];
    const anchor = targetChar.anchors[key];
    if (!anchor || !anchor.inFrontOfNear) continue;

    const { ray, distToTarget } = buildSightlineRay(camera, basis, anchor.world);
    if (!ray || distToTarget <= 1e-6) continue;

    const hit = ray.intersectBox(occluder.rayBox, hitPoint);
    if (hit !== null) {
      const hitDist = ray.origin.distanceTo(hit);
      if (hitDist > 1e-5 && hitDist < distToTarget - 1e-4) {
        blockedAnchors.push(key);
      }
    }
  }

  return blockedAnchors;
}

function getProjectionHalfExtents(camera, depth, aspectRatio) {
  const zoom = typeof camera.zoom === 'number' && Number.isFinite(camera.zoom) && camera.zoom > 0
    ? camera.zoom
    : 1;

  if (camera.isOrthographicCamera) {
    const halfW = Math.abs(camera.right - camera.left) / (2 * zoom);
    const halfH = Math.abs(camera.top - camera.bottom) / (2 * zoom);
    return { halfW, halfH, isPerspective: false, tanHalfV: 0 };
  }

  const fovDeg = typeof camera.fov === 'number' && Number.isFinite(camera.fov) ? camera.fov : 50;
  const vFovRad = THREE.MathUtils.degToRad(fovDeg);
  const tanHalfV = Math.tan(vFovRad / 2) / zoom;
  const safeDepth = Math.max(depth, 1e-3);
  const halfH = safeDepth * tanHalfV;
  const halfW = halfH * aspectRatio;
  return { halfW, halfH, isPerspective: true, tanHalfV };
}

/**
 * Compute world-space distance along +camForwardXZ needed so that all top corners of
 * a head-clipped character drop below targetMaxNdcY.
 */
function computeHeadroomStepBack(char, camera, basis, opts) {
  if (!char.ndc || char.behindCamera || char.outOfFrame) return null;

  const targetMaxNdcY = opts.maxAllowedNdcY - opts.headroomBufferNdc;
  if (char.ndc.maxY <= opts.maxAllowedNdcY) return null;

  const zoom = typeof camera.zoom === 'number' && Number.isFinite(camera.zoom) && camera.zoom > 0
    ? camera.zoom
    : 1;

  if (!camera.isOrthographicCamera && targetMaxNdcY > 0.05) {
    const fovDeg = typeof camera.fov === 'number' && Number.isFinite(camera.fov) ? camera.fov : 50;
    const tanHalfV = Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2) / zoom;

    const u = basis.camForwardXZ;
    const uFwd = u.dot(basis.camForward);
    const uUp = u.dot(basis.camUp);
    const denom = targetMaxNdcY * tanHalfV * uFwd - uUp;

    if (denom > 1e-4) {
      const corners = getBox8Corners(char.worldBox);
      let maxRequiredStep = 0;

      for (let i = 0; i < corners.length; i++) {
        const c = corners[i];
        const camPt = c.clone().applyMatrix4(camera.matrixWorldInverse);
        const d0 = -camPt.z;
        if (d0 <= 1e-4) continue;
        const yCam0 = camPt.y;
        const ndcY0 = yCam0 / (d0 * tanHalfV);
        if (ndcY0 > targetMaxNdcY) {
          const s = (yCam0 - targetMaxNdcY * tanHalfV * d0) / denom;
          if (Number.isFinite(s) && s > maxRequiredStep) {
            maxRequiredStep = s;
          }
        }
      }

      if (maxRequiredStep > 0 && maxRequiredStep < Math.max(char.cameraDepth * 4, 25)) {
        return {
          depthStep: maxRequiredStep,
          verticalOffset: 0,
          offsetVec: basis.camForwardXZ.clone().multiplyScalar(maxRequiredStep),
        };
      }
    }
  }

  // Fallback for orthographic cameras or steep downward pitch: lower character along -camUp.
  const { halfH } = getProjectionHalfExtents(camera, char.cameraDepth, opts.aspectRatio);
  const deltaNdcY = targetMaxNdcY - char.ndc.maxY;
  const worldDy = deltaNdcY * halfH;
  return {
    depthStep: 0,
    verticalOffset: worldDy,
    offsetVec: basis.camUp.clone().multiplyScalar(worldDy),
  };
}

/**
 * Deterministic solver for world-space suggestedOffsets across overlap, LOS occlusion,
 * prop occlusion, horizontal edge clipping, out-of-frame, and headroom clipping.
 */
function computeSuggestedOffsets(charMetrics, overlapPairs, propOcclusions, headClippedIds, edgeClippedIds, outOfFrameIds, camera, basis, opts) {
  const state = new Map();

  for (const c of charMetrics) {
    if (c.emptyBounds || c.behindCamera || !c.ndc) continue;
    state.set(c.id, {
      char: c,
      dxNdc: 0,
      depthStep: 0,
      extraWorldVec: new THREE.Vector3(),
      reasons: new Set(),
      needsLateralFix: false,
    });
  }

  // 1. Headroom clipping step-back (computed first so lateral offsets account for new depth).
  for (const id of headClippedIds) {
    const s = state.get(id);
    if (!s) continue;
    const fix = computeHeadroomStepBack(s.char, camera, basis, opts);
    if (fix) {
      if (fix.depthStep > 0) {
        s.depthStep += fix.depthStep;
      } else {
        s.extraWorldVec.add(fix.offsetVec);
      }
      s.reasons.add('HEAD_CLIPPED');
    }
  }

  // 2. Mark characters needing edge-clip or out-of-frame correction.
  for (const id of edgeClippedIds) {
    const s = state.get(id);
    if (s) {
      s.needsLateralFix = true;
      s.reasons.add('EDGE_CLIPPED');
    }
  }
  for (const id of outOfFrameIds) {
    const s = state.get(id);
    if (s) {
      s.needsLateralFix = true;
      s.reasons.add('OUT_OF_FRAME');
      // If vertically outside viewport, suggest vertical adjustment into frame.
      const { halfH } = getProjectionHalfExtents(camera, s.char.cameraDepth, opts.aspectRatio);
      if (s.char.ndc.minY > 1) {
        const targetMaxY = opts.maxAllowedNdcY - opts.headroomBufferNdc;
        const deltaNdcY = targetMaxY - s.char.ndc.maxY;
        s.extraWorldVec.addScaledVector(basis.camUp, deltaNdcY * halfH);
      } else if (s.char.ndc.maxY < -1) {
        const curCenterY = (s.char.ndc.minY + s.char.ndc.maxY) * 0.5;
        const deltaNdcY = -curCenterY;
        s.extraWorldVec.addScaledVector(basis.camUp, deltaNdcY * halfH);
      }
    }
  }

  // 3. Iterative 1D NDC horizontal separation solver for overlaps, LOS, prop occlusion, and edges.
  const maxIterations = 10;
  const safeMinX = opts.safeMinX;
  const safeMaxX = opts.safeMaxX;
  const clearance = opts.clearanceNdc;

  for (let iter = 0; iter < maxIterations; iter++) {
    let anyChange = false;

    // 3a. Character-to-character overlap & LOS separation.
    for (let i = 0; i < overlapPairs.length; i++) {
      const pair = overlapPairs[i];
      const sA = state.get(pair.nearerId);
      const sB = state.get(pair.fartherId);
      if (!sA || !sB) continue;

      const aMin = sA.char.ndc.minX + sA.dxNdc;
      const aMax = sA.char.ndc.maxX + sA.dxNdc;
      const bMin = sB.char.ndc.minX + sB.dxNdc;
      const bMax = sB.char.ndc.maxX + sB.dxNdc;
      const aCenter = (aMin + aMax) * 0.5;
      const bCenter = (bMin + bMax) * 0.5;

      // Determine left vs right assignment deterministically.
      let leftState;
      let rightState;
      if (Math.abs(aCenter - bCenter) > 1e-4) {
        leftState = aCenter < bCenter ? sA : sB;
        rightState = aCenter < bCenter ? sB : sA;
      } else {
        // Dead-center tie-breaker: preserve higher-priority actor; otherwise push nearer left, farther right.
        const roomLeftOfPair = Math.max(0, Math.min(aMin, bMin) - safeMinX);
        const roomRightOfPair = Math.max(0, safeMaxX - Math.max(aMax, bMax));
        if (sA.char.priority > sB.char.priority) {
          if (roomRightOfPair >= roomLeftOfPair) {
            leftState = sA;
            rightState = sB;
          } else {
            leftState = sB;
            rightState = sA;
          }
        } else if (sB.char.priority > sA.char.priority) {
          if (roomRightOfPair >= roomLeftOfPair) {
            leftState = sB;
            rightState = sA;
          } else {
            leftState = sA;
            rightState = sB;
          }
        } else {
          leftState = sA;
          rightState = sB;
        }
      }

      const lMin = leftState.char.ndc.minX + leftState.dxNdc;
      const lMax = leftState.char.ndc.maxX + leftState.dxNdc;
      const rMin = rightState.char.ndc.minX + rightState.dxNdc;
      const rMax = rightState.char.ndc.maxX + rightState.dxNdc;

      const requiredSep = (lMax - rMin) + clearance;
      if (requiredSep <= 1e-5) continue;

      const roomL = Math.max(0, lMin - safeMinX);
      const roomR = Math.max(0, safeMaxX - rMax);

      let wL = 0.5;
      let wR = 0.5;
      if (leftState.char.priority > rightState.char.priority) {
        wL = 0;
        wR = 1;
      } else if (rightState.char.priority > leftState.char.priority) {
        wL = 1;
        wR = 0;
      }

      let shiftL = requiredSep * wL;
      let shiftR = requiredSep * wR;

      if (roomL + roomR >= requiredSep) {
        if (shiftL > roomL) {
          const overflow = shiftL - roomL;
          shiftL = roomL;
          shiftR = Math.min(roomR, shiftR + overflow);
        } else if (shiftR > roomR) {
          const overflow = shiftR - roomR;
          shiftR = roomR;
          shiftL = Math.min(roomL, shiftL + overflow);
        }
      } else {
        // Very tight frame: push toward safe edges and apply remaining separation proportionally.
        const remain = requiredSep - (roomL + roomR);
        shiftL = roomL + remain * wL;
        shiftR = roomR + remain * wR;
      }

      if (shiftL > 1e-6) {
        leftState.dxNdc -= shiftL;
        leftState.needsLateralFix = true;
        for (const r of pair.reasons) leftState.reasons.add(r);
        anyChange = true;
      }
      if (shiftR > 1e-6) {
        rightState.dxNdc += shiftR;
        rightState.needsLateralFix = true;
        for (const r of pair.reasons) rightState.reasons.add(r);
        anyChange = true;
      }
    }

    // 3b. Background prop-in-front occlusion avoidance (static prop obstacle).
    for (let i = 0; i < propOcclusions.length; i++) {
      const occ = propOcclusions[i];
      const sC = state.get(occ.charId);
      if (!sC || !occ.propNdc) continue;

      const cMin = sC.char.ndc.minX + sC.dxNdc;
      const cMax = sC.char.ndc.maxX + sC.dxNdc;
      const pMin = occ.propNdc.minX;
      const pMax = occ.propNdc.maxX;

      if (cMax <= pMin - clearance * 0.5 || cMin >= pMax + clearance * 0.5) continue;

      const shiftLeftMag = (cMax - pMin) + clearance;
      const shiftRightMag = (pMax - cMin) + clearance;
      const fitsLeft = (cMin - shiftLeftMag) >= safeMinX;
      const fitsRight = (cMax + shiftRightMag) <= safeMaxX;

      let chosenDelta = 0;
      if (fitsLeft && fitsRight) {
        chosenDelta = shiftLeftMag <= shiftRightMag ? -shiftLeftMag : shiftRightMag;
      } else if (fitsRight) {
        chosenDelta = shiftRightMag;
      } else if (fitsLeft) {
        chosenDelta = -shiftLeftMag;
      } else {
        chosenDelta = shiftLeftMag <= shiftRightMag ? -shiftLeftMag : shiftRightMag;
      }

      if (Math.abs(chosenDelta) > 1e-6) {
        sC.dxNdc += chosenDelta;
        sC.needsLateralFix = true;
        sC.reasons.add('PROP_OCCLUSION');
        anyChange = true;
      }
    }

    // 3c. Edge clipping & out-of-frame clamping for characters that disallow cropping.
    for (const s of state.values()) {
      if (s.char.allowCrop) continue;
      if (!s.needsLateralFix) continue;

      const curMin = s.char.ndc.minX + s.dxNdc;
      const curMax = s.char.ndc.maxX + s.dxNdc;
      const curWidth = curMax - curMin;
      const safeSpan = safeMaxX - safeMinX;

      if (curWidth > safeSpan) {
        // Wider than entire safe frame: center horizontally and step back to fit.
        const centerShift = -((curMin + curMax) * 0.5);
        if (Math.abs(centerShift) > 1e-5) {
          s.dxNdc += centerShift;
          anyChange = true;
        }
        if (!camera.isOrthographicCamera && s.depthStep === 0 && safeSpan > 0.1) {
          const scaleFactor = (curWidth / (safeSpan - opts.edgeBufferNdc * 2));
          if (scaleFactor > 1.01) {
            s.depthStep = s.char.cameraDepth * (scaleFactor - 1);
          }
        }
      } else if (curMin < safeMinX - 1e-5) {
        const needed = (safeMinX - curMin) + (edgeClippedIds.has(s.char.id) || outOfFrameIds.has(s.char.id) ? opts.edgeBufferNdc : 0);
        s.dxNdc += Math.min(needed, Math.max(0, safeMaxX - curMax));
        anyChange = true;
      } else if (curMax > safeMaxX + 1e-5) {
        const needed = (curMax - safeMaxX) + (edgeClippedIds.has(s.char.id) || outOfFrameIds.has(s.char.id) ? opts.edgeBufferNdc : 0);
        s.dxNdc -= Math.min(needed, Math.max(0, curMin - safeMinX));
        anyChange = true;
      }
    }

    if (!anyChange) break;
  }

  // 4. Convert each character's NDC shift + depth step into exact world-space THREE.Vector3.
  const suggestedOffsets = [];
  for (const s of state.values()) {
    const c = s.char;
    const totalVec = new THREE.Vector3();

    if (Math.abs(s.dxNdc) > 1e-5 || s.depthStep > 1e-5) {
      const d0 = Math.max(c.cameraDepth, 1e-3);
      // Use back-corner depth when separating laterally so the widest-depth corner also clears.
      const effectiveDepth = Math.max(d0, Number.isFinite(c.maxCamDepth) ? c.maxCamDepth : d0);
      const d1 = effectiveDepth + s.depthStep;

      if (camera.isOrthographicCamera) {
        const { halfW } = getProjectionHalfExtents(camera, d1, opts.aspectRatio);
        const worldDx = s.dxNdc * halfW;
        totalVec.addScaledVector(basis.camRight, worldDx);
      } else {
        const { tanHalfV } = getProjectionHalfExtents(camera, d1, opts.aspectRatio);
        const tanHalfW = tanHalfV * opts.aspectRatio;
        const origCenterNdcX = (c.ndc.minX + c.ndc.maxX) * 0.5;
        // Exact formula: worldDx = (ΔndcX / 2) * (2 * d * tan(vFovRad/2) * aspect),
        // compensated for perspective convergence when depthStep > 0.
        const worldDx = (s.dxNdc * d1 + origCenterNdcX * s.depthStep) * tanHalfW;
        totalVec.addScaledVector(basis.camRight, worldDx);
      }

      if (s.depthStep > 1e-5) {
        totalVec.addScaledVector(basis.camForwardXZ, s.depthStep);
      }
    }

    totalVec.add(s.extraWorldVec);

    if (totalVec.lengthSq() > 1e-8 && s.reasons.size > 0) {
      const offsetPlain = vecToPlain(totalVec, 4);
      const reasons = Array.from(s.reasons);
      suggestedOffsets.push({
        id: c.id,
        offset: offsetPlain,
        vector: totalVec,
        reasons,
        toJSON() {
          return {
            id: this.id,
            offset: this.offset,
            vector: vecToPlain(this.vector, 6),
            reasons: this.reasons,
          };
        },
      });
    }
  }

  return suggestedOffsets;
}

function serializeCharacterTelemetry(c) {
  const serializeAnchor = (a) => {
    if (!a) return null;
    return {
      world: vecToPlain(a.world, 4),
      ndc: a.ndc ? vecToPlain(a.ndc, 4) : null,
      inFrontOfNear: a.inFrontOfNear,
    };
  };

  return {
    id: c.id,
    name: c.name,
    role: c.role,
    priority: c.priority,
    is25D: c.is25D,
    isOtsFg: Boolean(c.isOtsFg),
    allowCrop: c.allowCrop,
    emptyBounds: c.emptyBounds,
    behindCamera: c.behindCamera,
    partiallyBehindCamera: c.partiallyBehindCamera,
    cornersBehindNear: c.cornersBehindNear,
    outOfFrame: c.outOfFrame,
    cameraDistance: roundNum(c.cameraDistance, 4),
    cameraDepth: roundNum(c.cameraDepth, 4),
    worldCenter: vecToPlain(c.worldCenter, 4),
    worldSize: vecToPlain(c.worldSize, 4),
    ndc: c.ndc
      ? {
          minX: roundNum(c.ndc.minX, 4),
          maxX: roundNum(c.ndc.maxX, 4),
          minY: roundNum(c.ndc.minY, 4),
          maxY: roundNum(c.ndc.maxY, 4),
          minZ: roundNum(c.ndc.minZ, 4),
          maxZ: roundNum(c.ndc.maxZ, 4),
        }
      : null,
    visibleNdc: c.visibleNdc
      ? {
          minX: roundNum(c.visibleNdc.minX, 4),
          maxX: roundNum(c.visibleNdc.maxX, 4),
          minY: roundNum(c.visibleNdc.minY, 4),
          maxY: roundNum(c.visibleNdc.maxY, 4),
        }
      : null,
    screenWidthRatio: roundNum(c.screenWidthRatio, 4),
    screenHeightRatio: roundNum(c.screenHeightRatio, 4),
    headroomRatio: c.headroomRatio != null ? roundNum(c.headroomRatio, 4) : null,
    footroomRatio: c.footroomRatio != null ? roundNum(c.footroomRatio, 4) : null,
    anchors: c.anchors
      ? {
          headTop: serializeAnchor(c.anchors.headTop),
          eye: serializeAnchor(c.anchors.eye),
          chest: serializeAnchor(c.anchors.chest),
        }
      : null,
    grazingAngleDeg: c.grazingAngleDeg != null ? roundNum(c.grazingAngleDeg, 2) : null,
  };
}

/**
 * Audit a Three.js scene for framing, character overlap, line-of-sight occlusion,
 * background prop occlusion/tangents, headroom/safe-margins, and 2.5D grazing angles.
 *
 * @param {THREE.Camera} camera
 * @param {Array<THREE.Object3D | Object>} characters
 * @param {Array<THREE.Object3D | Object>} [backgroundProps=[]]
 * @param {Object} [options={}]
 */
export function auditScene(camera, characters = [], backgroundProps = [], options = {}) {
  if (!camera || typeof camera.updateMatrixWorld !== 'function') {
    throw new TypeError('auditScene requires a valid Three.js Camera instance.');
  }

  const basis = getCameraBasis(camera);
  const opts = resolveOptions(camera, options);

  const normalizedChars = normalizeEntries(characters, 'char');
  const normalizedProps = normalizeEntries(backgroundProps, 'prop');

  const charMetrics = normalizedChars.map((c) => measureActor(c, camera, basis, opts, true));
  const propMetrics = normalizedProps.map((p) => measureActor(p, camera, basis, opts, false));

  const violations = [];
  const overlapPairsForSolver = [];
  const propOcclusionsForSolver = [];
  const headClippedIds = new Set();
  const edgeClippedIds = new Set();
  const outOfFrameIds = new Set();

  let maxCharacterOverlapRatio = 0;

  // --- 1. Per-character framing, headroom, margins, UI safe zone, and 2.5D grazing checks ---
  for (let i = 0; i < charMetrics.length; i++) {
    const c = charMetrics[i];

    if (c.emptyBounds) {
      violations.push({
        code: 'EMPTY_BOUNDS',
        severity: 'warning',
        actors: [c.id],
        measured: { emptyBounds: true },
        threshold: { minExtent: 0 },
        message: `Character "${c.id}" has an empty bounding box (no renderable geometry).`,
      });
      continue;
    }

    if (c.behindCamera) {
      violations.push({
        code: 'BEHIND_CAMERA',
        severity: 'error',
        actors: [c.id],
        measured: {
          cameraDepth: roundNum(c.cameraDepth, 4),
          cornersBehindNear: c.cornersBehindNear,
        },
        threshold: { minDepth: roundNum(-getCameraNearZ(camera), 4) },
        message: `Character "${c.id}" is completely behind the camera near plane.`,
      });
      continue;
    }

    if (c.outOfFrame) {
      outOfFrameIds.add(c.id);
      violations.push({
        code: 'OUT_OF_FRAME',
        severity: 'error',
        actors: [c.id],
        measured: {
          ndc: {
            minX: roundNum(c.ndc.minX, 4),
            maxX: roundNum(c.ndc.maxX, 4),
            minY: roundNum(c.ndc.minY, 4),
            maxY: roundNum(c.ndc.maxY, 4),
            minZ: roundNum(c.ndc.minZ, 4),
          },
        },
        threshold: { ndcRange: [-1, 1] },
        message: `Character "${c.id}" is completely outside the camera viewport.`,
      });
      continue;
    }

    // Head clipped check (skipped for OTS foreground framing actors)
    if (!c.isOtsFg && (c.ndc.maxY > opts.hardHeadClipNdcY || c.ndc.maxY > opts.maxAllowedNdcY)) {
      const hardClip = c.ndc.maxY > opts.hardHeadClipNdcY;
      headClippedIds.add(c.id);
      violations.push({
        code: 'HEAD_CLIPPED',
        severity: 'error',
        actors: [c.id],
        measured: {
          maxNdcY: roundNum(c.ndc.maxY, 4),
          headroomRatio: roundNum(c.headroomRatio, 4),
          hardClip,
        },
        threshold: {
          minHeadroom: opts.minHeadroom,
          maxAllowedNdcY: roundNum(opts.maxAllowedNdcY, 4),
          hardHeadClipNdcY: opts.hardHeadClipNdcY,
        },
        message: hardClip
          ? `Character "${c.id}" head is hard-clipped at top of frame (maxNdcY=${roundNum(c.ndc.maxY, 3)}, headroom=${roundNum(c.headroomRatio * 100, 1)}%).`
          : `Character "${c.id}" violates top headroom safe margin (headroom=${roundNum(c.headroomRatio * 100, 1)}% < ${roundNum(opts.minHeadroom * 100, 1)}%).`,
      });
    }

    // Excessive headroom check (skipped for OTS foreground actors and wide / establishing shots)
    const isWideShot = opts.shotType === 'wide' || opts.shotType === 'establishing';
    if (!c.isOtsFg && !isWideShot && c.headroomRatio > opts.maxHeadroom) {
      const extremeThreshold = opts.maxHeadroom + 0.15;
      const severity = c.headroomRatio > extremeThreshold ? 'error' : 'warning';
      violations.push({
        code: 'EXCESSIVE_HEADROOM',
        severity,
        actors: [c.id],
        measured: {
          headroomRatio: roundNum(c.headroomRatio, 4),
          maxNdcY: roundNum(c.ndc.maxY, 4),
        },
        threshold: {
          maxHeadroom: opts.maxHeadroom,
          extremeHeadroom: roundNum(extremeThreshold, 4),
        },
        message: `Character "${c.id}" has excessive headroom (${roundNum(c.headroomRatio * 100, 1)}% > ${roundNum(opts.maxHeadroom * 100, 1)}%).`,
      });
    }

    // Horizontal edge clipping check (skipped when allowCrop or isOtsFg)
    if (!c.isOtsFg && !c.allowCrop) {
      const leftClipped = c.ndc.minX < opts.safeMinX;
      const rightClipped = c.ndc.maxX > opts.safeMaxX;
      if (leftClipped || rightClipped) {
        edgeClippedIds.add(c.id);
        const clippedEdges = [];
        if (leftClipped) clippedEdges.push('left');
        if (rightClipped) clippedEdges.push('right');
        violations.push({
          code: 'EDGE_CLIPPED',
          severity: 'error',
          actors: [c.id],
          measured: {
            minNdcX: roundNum(c.ndc.minX, 4),
            maxNdcX: roundNum(c.ndc.maxX, 4),
            clippedEdges,
          },
          threshold: {
            sideMargin: opts.sideMargin,
            safeMinX: roundNum(opts.safeMinX, 4),
            safeMaxX: roundNum(opts.safeMaxX, 4),
          },
          message: `Character "${c.id}" exceeds horizontal safe margin on ${clippedEdges.join(' & ')} edge (ndcX=[${roundNum(c.ndc.minX, 3)}, ${roundNum(c.ndc.maxX, 3)}], safe=[${roundNum(opts.safeMinX, 3)}, ${roundNum(opts.safeMaxX, 3)}]).`,
        });
      }
    }

    // 9:16 Bottom UI / caption safe zone check (skipped for OTS foreground actors)
    if (!c.isOtsFg && opts.bottomUiSafeRatio > 0) {
      const eyeAnchor = c.anchors && c.anchors.eye && c.anchors.eye.ndc ? c.anchors.eye.ndc.y : null;
      const fallbackEyeY = c.ndc.minY + (c.ndc.maxY - c.ndc.minY) * opts.eyeHeightRatio;
      const eyeNdcY = eyeAnchor != null ? eyeAnchor : fallbackEyeY;
      if (eyeNdcY < opts.bottomUiMaxNdcY) {
        violations.push({
          code: 'BOTTOM_UI_OVERLAP',
          severity: 'warning',
          actors: [c.id],
          measured: { eyeNdcY: roundNum(eyeNdcY, 4) },
          threshold: {
            bottomUiSafeRatio: opts.bottomUiSafeRatio,
            minEyeNdcY: roundNum(opts.bottomUiMaxNdcY, 4),
          },
          message: `Character "${c.id}" face/eye line (ndcY=${roundNum(eyeNdcY, 3)}) falls inside the 9:16 bottom ${Math.round(opts.bottomUiSafeRatio * 100)}% caption/UI safe zone.`,
        });
      }
    }

    // 2.5D Edge-on grazing angle check
    if (c.is25D && !c.isSprite && c.grazingAngleDeg != null && c.grazingAngleDeg < opts.minGrazingAngleDeg) {
      const severity = c.grazingAngleDeg < opts.criticalGrazingAngleDeg ? 'error' : 'warning';
      violations.push({
        code: 'EDGE_ON_25D',
        severity,
        actors: [c.id],
        measured: { grazingAngleDeg: roundNum(c.grazingAngleDeg, 2) },
        threshold: {
          minGrazingAngleDeg: opts.minGrazingAngleDeg,
          criticalGrazingAngleDeg: opts.criticalGrazingAngleDeg,
        },
        message: `2.5D character "${c.id}" is viewed at a shallow grazing angle (${roundNum(c.grazingAngleDeg, 1)}° < ${opts.minGrazingAngleDeg}°) and appears paper-thin.`,
      });
    }
  }

  // --- 2. Character-to-Character 2D overlap & 3D LOS occlusion ---
  for (let i = 0; i < charMetrics.length; i++) {
    const a = charMetrics[i];
    if (a.emptyBounds || a.behindCamera || a.outOfFrame) continue;

    for (let j = i + 1; j < charMetrics.length; j++) {
      const b = charMetrics[j];
      if (b.emptyBounds || b.behindCamera || b.outOfFrame) continue;

      const nearer = a.cameraDepth <= b.cameraDepth ? a : b;
      const farther = a.cameraDepth <= b.cameraDepth ? b : a;
      const isOtsFgPair = nearer.isOtsFg && !farther.isOtsFg;

      const ov = computeRectOverlap(nearer.visibleNdc, farther.visibleNdc);
      if (!isOtsFgPair && ov.overlapRatio > maxCharacterOverlapRatio) {
        maxCharacterOverlapRatio = ov.overlapRatio;
      }

      const rawBlockedAnchors = testLosOcclusion(camera, basis, nearer, farther);
      // For an OTS foreground actor masking a background actor, only headTop / eye occlusion is an error.
      const blockedAnchors = isOtsFgPair
        ? rawBlockedAnchors.filter((k) => k === 'headTop' || k === 'eye')
        : rawBlockedAnchors;
      const hasLosOcclusion = blockedAnchors.length > 0;
      const hasOverlapViolation = !isOtsFgPair && ov.overlapRatio > opts.maxOverlapRatio;

      if (hasLosOcclusion) {
        violations.push({
          code: 'LOS_OCCLUSION',
          severity: 'error',
          actors: [nearer.id, farther.id],
          occluder: nearer.id,
          occluded: farther.id,
          measured: {
            occluder: nearer.id,
            occluded: farther.id,
            blockedAnchors: [...blockedAnchors],
            overlapRatio: roundNum(ov.overlapRatio, 4),
            iou: roundNum(ov.iou, 4),
            occluderDepth: roundNum(nearer.cameraDepth, 4),
            occludedDepth: roundNum(farther.cameraDepth, 4),
          },
          threshold: { maxBlockedAnchors: 0 },
          message: `Line-of-sight occlusion: "${nearer.id}" blocks "${farther.id}" (${blockedAnchors.join(', ')}).`,
        });
      }

      if (hasOverlapViolation) {
        const isCritical = ov.overlapRatio > opts.criticalOverlapRatio || hasLosOcclusion;
        violations.push({
          code: 'CHARACTER_OVERLAP',
          severity: isCritical ? 'error' : 'warning',
          actors: [nearer.id, farther.id],
          occluder: nearer.id,
          occluded: farther.id,
          measured: {
            overlapRatio: roundNum(ov.overlapRatio, 4),
            iou: roundNum(ov.iou, 4),
            intersectionAreaNdc: roundNum(ov.intersectionArea, 4),
            blockedAnchors: [...blockedAnchors],
          },
          threshold: {
            maxOverlapRatio: opts.maxOverlapRatio,
            criticalOverlapRatio: opts.criticalOverlapRatio,
          },
          message: `Characters "${nearer.id}" and "${farther.id}" overlap by ${roundNum(ov.overlapRatio * 100, 1)}% (IoU=${roundNum(ov.iou, 3)}).`,
        });
      }

      if (hasLosOcclusion || hasOverlapViolation) {
        const reasons = [];
        if (hasLosOcclusion) reasons.push('LOS_OCCLUSION');
        if (hasOverlapViolation) reasons.push('CHARACTER_OVERLAP');
        overlapPairsForSolver.push({
          nearerId: nearer.id,
          fartherId: farther.id,
          reasons,
        });
      }
    }
  }

  // --- 3. Background Prop Occlusion & Visual Tangents ---
  for (let i = 0; i < charMetrics.length; i++) {
    const c = charMetrics[i];
    if (c.emptyBounds || c.behindCamera || c.outOfFrame) continue;

    const charCenterX =
      c.anchors && c.anchors.headTop && c.anchors.headTop.ndc
        ? c.anchors.headTop.ndc.x
        : (c.ndc.minX + c.ndc.maxX) * 0.5;
    const charHeadTopY = c.ndc.maxY;

    for (let pIdx = 0; pIdx < propMetrics.length; pIdx++) {
      const p = propMetrics[pIdx];
      if (p.emptyBounds || p.behindCamera || p.outOfFrame) continue;

      const blockedAnchors = testLosOcclusion(camera, basis, p, c);
      const ov = computeRectOverlap(c.visibleNdc, p.visibleNdc);
      const propInFrontByDepth = p.cameraDepth < c.cameraDepth - 1e-3;
      const propBlocksCharacter =
        blockedAnchors.length > 0 ||
        (propInFrontByDepth && ov.coverageA > opts.maxPropOcclusionRatio);

      if (propBlocksCharacter) {
        violations.push({
          code: 'PROP_OCCLUSION',
          severity: 'error',
          actors: [p.id, c.id],
          occluder: p.id,
          occluded: c.id,
          measured: {
            occluder: p.id,
            occluded: c.id,
            overlapRatio: roundNum(ov.coverageA, 4),
            blockedAnchors,
            propDepth: roundNum(p.cameraDepth, 4),
            characterDepth: roundNum(c.cameraDepth, 4),
          },
          threshold: { maxPropOcclusionRatio: opts.maxPropOcclusionRatio },
          message: `Foreground prop "${p.id}" occludes character "${c.id}" (coverage=${roundNum(ov.coverageA * 100, 1)}%${blockedAnchors.length ? `, blocked=${blockedAnchors.join(', ')}` : ''}).`,
        });

        propOcclusionsForSolver.push({
          charId: c.id,
          propId: p.id,
          propNdc: p.ndc,
        });
        continue;
      }

      // Visual tangent check for background props behind the character
      if (p.cameraDepth >= c.cameraDepth - 1e-3) {
        const tol = opts.tangentTolNdc;
        const propWidthNdc = p.ndc.maxX - p.ndc.minX;
        const propCenterX = (p.ndc.minX + p.ndc.maxX) * 0.5;

        // Vertical edge / narrow pole sprouting out of head / silhouette centerline
        const reachesHeadVertically =
          p.ndc.maxY >= charHeadTopY - tol &&
          p.ndc.minY <= charHeadTopY + tol * 2;

        const distLeftEdgeX = Math.abs(p.ndc.minX - charCenterX);
        const distRightEdgeX = Math.abs(p.ndc.maxX - charCenterX);
        const distCenterX = propWidthNdc <= 0.15 ? Math.abs(propCenterX - charCenterX) : Infinity;
        const minVerticalEdgeDist = Math.min(distLeftEdgeX, distRightEdgeX, distCenterX);
        const verticalTangent = reachesHeadVertically && minVerticalEdgeDist <= tol;

        // Horizontal edge grazing character's head top
        const spansHeadHorizontally =
          p.ndc.maxX >= c.ndc.minX - tol &&
          p.ndc.minX <= c.ndc.maxX + tol;
        const distTopEdgeY = Math.abs(p.ndc.maxY - charHeadTopY);
        const distBottomEdgeY = Math.abs(p.ndc.minY - charHeadTopY);
        const minHorizontalEdgeDist = Math.min(distTopEdgeY, distBottomEdgeY);
        const horizontalTangent = spansHeadHorizontally && minHorizontalEdgeDist <= tol;

        if (verticalTangent || horizontalTangent) {
          const tangentTypes = [];
          if (verticalTangent) tangentTypes.push('vertical_centerline');
          if (horizontalTangent) tangentTypes.push('horizontal_head_top');
          const minDistNdc = Math.min(
            verticalTangent ? minVerticalEdgeDist : Infinity,
            horizontalTangent ? minHorizontalEdgeDist : Infinity
          );
          violations.push({
            code: 'VISUAL_TANGENT',
            severity: 'warning',
            actors: [p.id, c.id],
            measured: {
              tangentTypes,
              distanceNdc: roundNum(minDistNdc, 4),
              distanceNormalized: roundNum(minDistNdc / 2, 4),
              propDepth: roundNum(p.cameraDepth, 4),
              characterDepth: roundNum(c.cameraDepth, 4),
            },
            threshold: {
              tangentTolerance: opts.tangentTolerance,
              tangentTolNdc: roundNum(tol, 4),
            },
            message: `Visual tangent: background prop "${p.id}" grazes "${c.id}" (${tangentTypes.join(', ')}, delta=${roundNum(minDistNdc / 2, 4)} screen units).`,
          });
        }
      }
    }
  }

  // --- 4. Compute deterministic world-space suggestedOffsets ---
  const suggestedOffsets = computeSuggestedOffsets(
    charMetrics,
    overlapPairsForSolver,
    propOcclusionsForSolver,
    headClippedIds,
    edgeClippedIds,
    outOfFrameIds,
    camera,
    basis,
    opts
  );

  // --- 5. Summarize & return report ---
  let errorCount = 0;
  let warningCount = 0;
  for (let i = 0; i < violations.length; i++) {
    if (violations[i].severity === 'error') errorCount++;
    else warningCount++;
  }

  const passed = opts.failOnWarnings
    ? errorCount === 0 && warningCount === 0
    : errorCount === 0;

  return {
    passed,
    summary: {
      aspectRatio: roundNum(opts.aspectRatio, 4),
      aspectPreset: opts.aspectPreset,
      totalCharacters: charMetrics.length,
      totalProps: propMetrics.length,
      errorCount,
      warningCount,
      maxCharacterOverlapRatio: roundNum(maxCharacterOverlapRatio, 4),
    },
    characters: charMetrics.map(serializeCharacterTelemetry),
    violations,
    suggestedOffsets,
  };
}

/**
 * Apply world-space `suggestedOffsets` from an `auditScene` report directly onto the
 * characters array (supporting both raw `THREE.Object3D` and descriptor entries, as well
 * as nested parent transforms).
 *
 * @param {Array<THREE.Object3D | Object>} characters
 * @param {Object} report
 * @param {Object} [options={}]
 * @param {number} [options.scale=1]
 */
export function applySuggestedOffsets(characters, report, options = {}) {
  if (!report || !Array.isArray(report.suggestedOffsets) || report.suggestedOffsets.length === 0) {
    return [];
  }

  const scale = typeof options.scale === 'number' && Number.isFinite(options.scale) ? options.scale : 1;
  const normalized = normalizeEntries(characters, 'char');
  const byId = new Map(normalized.map((entry) => [entry.id, entry.object]));
  const applied = [];

  for (let i = 0; i < report.suggestedOffsets.length; i++) {
    const item = report.suggestedOffsets[i];
    const obj = byId.get(item.id);
    if (!obj) continue;

    const delta = item.vector && item.vector.isVector3
      ? item.vector.clone()
      : new THREE.Vector3(
          Number(item.offset && item.offset.x) || 0,
          Number(item.offset && item.offset.y) || 0,
          Number(item.offset && item.offset.z) || 0
        );
    delta.multiplyScalar(scale);

    obj.updateMatrixWorld(true);
    const worldPos = new THREE.Vector3();
    obj.getWorldPosition(worldPos);
    worldPos.add(delta);

    if (obj.parent) {
      obj.parent.updateMatrixWorld(true);
      obj.parent.worldToLocal(worldPos);
    }

    obj.position.copy(worldPos);
    obj.updateMatrixWorld(true);

    applied.push({
      id: item.id,
      appliedOffset: vecToPlain(delta, 4),
    });
  }

  return applied;
}

export default auditScene;
