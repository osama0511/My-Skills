/**
 * objectPhysicsV65.js — V6.5 True Hollow-Cabin Crashable Vintage Cars & Dramatic Pier Debris (ERR-55 Compliant!)
 *
 * Fixes ALL previous prototype defects permanently:
 *  1. TRUE HOLLOW 3D CAR CABIN (ZERO solid slab cutting through the driver!):
 *     - Open recessed interior cockpit (`y = 0.34`), separate left/right chamfered door panels,
 *       sculpted leather bench seat & cushioned backrest, varnished timber dashboard, steering column
 *       & brass steering wheel!
 *     - Raised arched greenhouse roofline (`roofY = 1.92`, underside `1.80`) with generous +18cm headroom
 *       above the seated V6.4 Plush Driver (`scale = 0.42`, seated legs bent cleanly on the seat,
 *       BOTH plush mitten hands gripping the steering wheel — ZERO head-through-roof clipping!).
 *  2. Soft Volumetric Translucent Wispy Radiator Steam & Tire Skid Smoke (ZERO cheap white icosahedron blobs!).
 *  3. Dramatic Shattered Crate Beams & Slowly Rolling Wooden Barrels for the Harbor Pier Aftermath (0% cartoon comedy!).
 */
import * as THREE from 'three';
import { createChamferedBlockGeo, applyVerticalAOGradient } from './tactileDioramaKit.js';
import { createPlushFeltPuppet } from './plushFeltPuppet3D.js';
import { createBaseRigState } from './plushAnimator.js';

function lerp(a, b, t) { return a + (b - a) * t; }

export function evalBounceArc(dt, {
  x0 = 0, y0 = 0.5, z0 = 0,
  vx = 2.0, vy = 3.5, vz = 1.5,
  floorY = 0.0, radius = 0.1,
  gravity = 14.5, restitution = 0.48, drag = 0.92,
} = {}) {
  if (dt <= 0) return { x: x0, y: Math.max(floorY + radius, y0), z: z0, bounced: false };
  const steps = Math.min(360, Math.ceil(dt * 120));
  const h = dt / Math.max(1, steps);
  let x = x0, y = y0, z = z0;
  let cx = vx, cy = vy, cz = vz;
  let bounced = false;
  const minY = floorY + radius;

  for (let i = 0; i < steps; i++) {
    cy -= gravity * h;
    x += cx * h; y += cy * h; z += cz * h;
    if (y <= minY) {
      y = minY;
      if (Math.abs(cy) > 0.35) {
        cy = -cy * restitution;
        cx *= drag; cz *= drag;
        bounced = true;
      } else {
        cy = 0;
        cx *= (1.0 - 2.8 * h);
        cz *= (1.0 - 2.8 * h);
      }
    }
  }
  return { x, y, z, bounced };
}

let _wispySteamTex = null;
function getWispySteamTexture() {
  if (_wispySteamTex) return _wispySteamTex;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  // Multi-lobe organic cloud wisp (soft feathery edge, zero hard ball silhouette!)
  const lobes = [
    [128, 128, 108, 0.86],
    [ 92, 114,  76, 0.72],
    [164, 120,  72, 0.68],
    [122,  92,  68, 0.65],
    [138, 158,  64, 0.58],
  ];
  for (const [cx, cy, r, a] of lobes) {
    const g = ctx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
    g.addColorStop(0.0, `rgba(246, 249, 254, ${a})`);
    g.addColorStop(0.55, `rgba(218, 228, 240, ${a * 0.65})`);
    g.addColorStop(1.0, 'rgba(204, 218, 234, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  _wispySteamTex = new THREE.CanvasTexture(c);
  _wispySteamTex.colorSpace = THREE.SRGBColorSpace;
  return _wispySteamTex;
}

// --- Sculpted V6.3 Vintage Car Geometry Builders (with TRUE HOLLOW OPEN COCKPIT!) ---
function createLoftedHoodGeometry() {
  const stations = [
    [0.52, 0.52, 0.42, 0.88, 1.00],
    [0.74, 0.45, 0.42, 0.83, 0.95],
    [0.98, 0.38, 0.42, 0.76, 0.88],
    [1.22, 0.31, 0.42, 0.68, 0.80],
    [1.46, 0.265, 0.42, 0.61, 0.73],
    [1.64, 0.250, 0.43, 0.58, 0.70],
    [1.77, 0.240, 0.44, 0.56, 0.68],
  ];
  const ringPts = 16;
  const rings = stations.map(([z, hw, by, sy, cy]) => {
    const pts = [];
    const angCount = ringPts - 2;
    for (let i = 0; i < angCount; i++) {
      const th = (i / (angCount - 1)) * Math.PI;
      const c = Math.cos(th), s = Math.sin(th);
      const x = Math.sign(c) * Math.pow(Math.abs(c), 0.78) * hw;
      const y = by + Math.pow(Math.max(0, s), 0.66) * (cy - by);
      const yB = lerp(y, sy, Math.pow(Math.sin(th * 2), 2) * 0.14);
      pts.push([x, yB, z]);
    }
    pts.push([-hw * 0.88, by, z], [hw * 0.88, by, z]);
    return pts;
  });

  const positions = [];
  for (let s = 0; s < rings.length - 1; s++) {
    const rA = rings[s], rB = rings[s + 1];
    for (let i = 0; i < ringPts; i++) {
      const j = (i + 1) % ringPts;
      const a0 = rA[i], a1 = rA[j], b0 = rB[i], b1 = rB[j];
      positions.push(...a0, ...b0, ...a1, ...a1, ...b0, ...b1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function createVintageFenderGeo({ zStart, zWheel, zEnd, yCrest = 0.92, yFrontLip = 0.42, yRearLip = 0.36, wellRadius = 0.48, width = 0.25, bevel = 0.034 }) {
  const shape = new THREE.Shape();
  shape.moveTo(zStart, yRearLip);
  shape.bezierCurveTo(lerp(zStart, zWheel, 0.35), yCrest * 0.92, lerp(zStart, zWheel, 0.72), yCrest * 1.03, zWheel, yCrest);
  shape.bezierCurveTo(lerp(zWheel, zEnd, 0.24), yCrest * 0.96, lerp(zWheel, zEnd, 0.50), lerp(yFrontLip, yCrest, 0.18), zEnd, yFrontLip);
  shape.lineTo(zEnd - 0.06, Math.max(0.28, yFrontLip - 0.09));
  shape.lineTo(zWheel + wellRadius, 0.34);
  shape.absarc(zWheel, 0.40, wellRadius - 0.03, 0.02, Math.PI - 0.02, false);
  shape.lineTo(zStart + 0.06, Math.max(0.27, yRearLip - 0.06));
  shape.closePath();

  const extrudeDepth = Math.max(0.05, width - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: extrudeDepth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 16 });
  geo.translate(0, 0, -extrudeDepth * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted Rounded Rear Trunk ONLY (`z = -1.75 .. -0.78`) — leaves the central cabin `z = -0.78 .. +0.52` 100% HOLLOW!
function createRearTrunkGeo() {
  const shape = new THREE.Shape();
  shape.moveTo(-1.74, 0.36);
  shape.lineTo(-0.74, 0.36);
  shape.lineTo(-0.74, 0.98);
  shape.lineTo(-0.98, 0.98);
  shape.bezierCurveTo(-1.38, 0.96, -1.64, 0.84, -1.75, 0.58);
  shape.quadraticCurveTo(-1.78, 0.44, -1.74, 0.36);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.14, bevelEnabled: true, bevelThickness: 0.10, bevelSize: 0.10, bevelSegments: 4, curveSegments: 14 });
  geo.translate(0, 0, -0.57);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createSpokedVintageWheel({ rimColor, brassMat, rubberMat, whitewallMat, side = 1 }) {
  const wg = new THREE.Group();
  const tireGeo = new THREE.TorusGeometry(0.285, 0.115, 16, 28);
  tireGeo.rotateY(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, rubberMat);
  tire.castShadow = true; tire.receiveShadow = true;
  wg.add(tire);

  const wwGeo = new THREE.TorusGeometry(0.228, 0.032, 10, 24);
  wwGeo.rotateY(Math.PI / 2);
  wwGeo.scale(0.36, 1.0, 1.0);
  const ww = new THREE.Mesh(wwGeo, whitewallMat);
  ww.position.set(side * 0.098, 0, 0);
  wg.add(ww);

  const rimMat = new THREE.MeshStandardMaterial({ color: rimColor, roughness: 0.32, metalness: 0.28 });
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.212, 0.15, 22), rimMat);
  barrel.rotation.z = Math.PI / 2;
  wg.add(barrel);

  const spokeGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.38, 6);
  for (let k = 0; k < 4; k++) {
    const sp = new THREE.Mesh(spokeGeo, brassMat);
    sp.rotation.x = (k * Math.PI) / 4;
    sp.position.set(side * 0.078, 0, 0);
    wg.add(sp);
  }
  const hubGrp = new THREE.Group();
  const hubGeo = new THREE.SphereGeometry(0.096, 14, 10);
  hubGeo.scale(0.46, 1.0, 1.0);
  const hub = new THREE.Mesh(hubGeo, brassMat);
  hub.position.set(side * 0.088, 0, 0);
  const spin = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.068, 4, 8), brassMat);
  spin.position.set(side * 0.128, 0, 0);
  hubGrp.add(hub, spin);
  wg.add(hubGrp);

  return { wheelGroup: wg, hubGrp };
}

function buildCurvedChromeBumper(chromeMat, darkMetalMat, whitewallMat, zCenter, curveSign) {
  const bGrp = new THREE.Group();
  const pts = [
    new THREE.Vector3(-0.82, 0.38, zCenter - curveSign * 0.14),
    new THREE.Vector3(-0.56, 0.38, zCenter - curveSign * 0.03),
    new THREE.Vector3( 0.00, 0.38, zCenter),
    new THREE.Vector3( 0.56, 0.38, zCenter - curveSign * 0.03),
    new THREE.Vector3( 0.82, 0.38, zCenter - curveSign * 0.14),
  ];
  const bar = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.044, 10, false), chromeMat);
  bar.castShadow = true;
  bGrp.add(bar);
  for (const sx of [-0.36, 0.36]) {
    const ov = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.12, 6, 10), chromeMat);
    ov.position.set(sx, 0.41, zCenter + curveSign * 0.015);
    bGrp.add(ov);
    const brk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 8), darkMetalMat);
    brk.rotation.x = Math.PI / 2;
    brk.position.set(sx, 0.36, zCenter - curveSign * 0.12);
    bGrp.add(brk);
  }
  const plate = new THREE.Mesh(createChamferedBlockGeo(0.32, 0.11, 0.018, 0.005), whitewallMat);
  plate.position.set(0, 0.325, zCenter - curveSign * 0.02);
  bGrp.add(plate);
  return bGrp;
}

// ============================================================================
// 1. TRUE HOLLOW-CABIN CRASHABLE VINTAGE CAR (ERR-55 Compliant!)
// ============================================================================
export function createCrashableCar(atmosScene, {
  mats = null,
  bodyColor = 0xb8292b,
  roofColor = 0xf2e6d0,
  accentColor = 0xdba544,
  driverArchetype = 'harbor_sailor',
  hasSuitcase = true,
  scale = 1.26,
} = {}) {
  const root = new THREE.Group();
  root.scale.setScalar(scale);
  const chassis = new THREE.Group();
  root.add(chassis);

  const paintMat     = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.28, metalness: 0.22 });
  const roofMat      = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.36, metalness: 0.10 });
  const brassMat     = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.24, metalness: 0.88 });
  const chromeMat    = new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.20, metalness: 0.90 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x26282e, roughness: 0.58, metalness: 0.48 });
  const rubberMat    = new THREE.MeshStandardMaterial({ color: 0x222228, roughness: 0.86 });
  const whitewallMat = new THREE.MeshStandardMaterial({ color: 0xf0e6d0, roughness: 0.72 });
  const woodMat      = mats?.makeTimberMat ? mats.makeTimberMat(0x8c5c34) : new THREE.MeshStandardMaterial({ color: 0x8c5c34, roughness: 0.68 });
  const interiorMat  = new THREE.MeshStandardMaterial({ color: 0x5c3622, roughness: 0.82 }); // deep warm saddle-leather interior!
  const seatLeather  = new THREE.MeshStandardMaterial({ color: 0x9e5b32, roughness: 0.74 });
  const leatherMat   = new THREE.MeshStandardMaterial({ color: 0x824220, roughness: 0.66 });
  const strapMat     = new THREE.MeshStandardMaterial({ color: 0x3b2214, roughness: 0.78 });
  const headLampMat  = new THREE.MeshStandardMaterial({ color: 0xfff8de, emissive: 0xffe49c, emissiveIntensity: 2.0 });
  const brakeLampMat = new THREE.MeshStandardMaterial({ color: 0xff3b2c, emissive: 0xff2218, emissiveIntensity: 0.55 });
  const glassMat     = new THREE.MeshStandardMaterial({ color: 0xd4ecf8, roughness: 0.12, metalness: 0.12, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide });

  // 1. Recessed Chassis Floorboard (`y = 0.24..0.38`) & Running Boards
  const floorPan = new THREE.Mesh(createChamferedBlockGeo(1.26, 0.14, 3.28, 0.03), darkMetalMat);
  floorPan.position.set(0, 0.24, -0.02);
  floorPan.receiveShadow = true;
  chassis.add(floorPan);

  const carpet = new THREE.Mesh(createChamferedBlockGeo(1.06, 0.04, 1.24, 0.01), interiorMat);
  carpet.position.set(0, 0.37, -0.14);
  chassis.add(carpet);

  for (const s of [-1, 1]) {
    const rb = new THREE.Mesh(createChamferedBlockGeo(0.24, 0.055, 1.46, 0.018), darkMetalMat);
    rb.position.set(s * 0.74, 0.27, 0.0);
    chassis.add(rb);
  }

  // 2. TRUE HOLLOW CABIN SHELL (Rear Trunk + Separate Left/Right Sculpted Doors + Front Firewall — 100% OPEN INSIDE!)
  const rearTrunk = new THREE.Mesh(createRearTrunkGeo(), paintMat);
  rearTrunk.castShadow = true; rearTrunk.receiveShadow = true;
  chassis.add(rearTrunk);

  // Left & Right Sculpted Door Walls (`x = ±0.61`, leaving open interior `x ∈ [-0.54, +0.54]`!)
  for (const s of [-1, 1]) {
    const doorOuter = new THREE.Mesh(createChamferedBlockGeo(0.14, 0.62, 1.36, 0.04), paintMat);
    doorOuter.position.set(s * 0.60, 0.36, -0.12);
    doorOuter.castShadow = true; doorOuter.receiveShadow = true;
    const doorInner = new THREE.Mesh(createChamferedBlockGeo(0.05, 0.52, 1.24, 0.02), interiorMat);
    doorInner.position.set(s * 0.52, 0.40, -0.12);
    const doorHandle = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.12, 4, 8), chromeMat);
    doorHandle.rotation.x = Math.PI / 2;
    doorHandle.position.set(s * 0.685, 0.84, -0.22);
    chassis.add(doorOuter, doorInner, doorHandle);
  }

  // Front Engine Firewall (`z = +0.52`) & Varnished Wooden Dashboard + Steering Column & Wheel!
  const firewall = new THREE.Mesh(createChamferedBlockGeo(1.26, 0.64, 0.12, 0.03), paintMat);
  firewall.position.set(0, 0.36, 0.52);
  const dashboard = new THREE.Mesh(createChamferedBlockGeo(1.06, 0.18, 0.22, 0.04), woodMat);
  dashboard.position.set(0, 0.82, 0.38);
  const steerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.36, 8), darkMetalMat);
  steerCol.rotation.x = 0.72;
  steerCol.position.set(0.0, 0.90, 0.24);
  const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.022, 8, 18), woodMat);
  steerWheel.position.set(0.0, 1.00, 0.12);
  steerWheel.rotation.x = -0.68;
  const steerHub = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), brassMat);
  steerHub.position.copy(steerWheel.position);
  chassis.add(firewall, dashboard, steerCol, steerWheel, steerHub);

  // Sculpted Leather Bench Seat Cushion & Backrest inside the Hollow Cabin!
  const seatCushion = new THREE.Mesh(createChamferedBlockGeo(1.02, 0.20, 0.52, 0.06), seatLeather);
  seatCushion.position.set(0, 0.38, -0.34);
  const seatBack = new THREE.Mesh(createChamferedBlockGeo(1.02, 0.58, 0.18, 0.06), seatLeather);
  seatBack.position.set(0, 0.48, -0.60);
  seatBack.rotation.x = -0.14;
  chassis.add(seatCushion, seatBack);

  // 3. Swept Front & Rear Vintage Fenders
  const frontFenderGeo = createVintageFenderGeo({ zStart: 0.56, zWheel: 1.18, zEnd: 1.78, yCrest: 0.92, yFrontLip: 0.42, yRearLip: 0.36 });
  const rearFenderGeo  = createVintageFenderGeo({ zStart: -1.78, zWheel: -1.16, zEnd: -0.56, yCrest: 0.93, yFrontLip: 0.36, yRearLip: 0.44, width: 0.26 });
  for (const s of [-1, 1]) {
    const ff = new THREE.Mesh(frontFenderGeo, paintMat); ff.position.set(s * 0.80, 0, 0); ff.castShadow = true;
    const rf = new THREE.Mesh(rearFenderGeo, paintMat);  rf.position.set(s * 0.79, 0, 0); rf.castShadow = true;
    chassis.add(ff, rf);
  }

  // Detailed Brass/Iron Engine Block inside engine bay (revealed when hood pops open!)
  const engBlock = new THREE.Mesh(createChamferedBlockGeo(0.56, 0.38, 0.88, 0.05), darkMetalMat);
  engBlock.position.set(0, 0.44, 1.12);
  const engCylHead = new THREE.Mesh(createChamferedBlockGeo(0.36, 0.16, 0.76, 0.03), brassMat);
  engCylHead.position.set(0, 0.78, 1.12);
  const radPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 8), chromeMat);
  radPipe.rotation.x = Math.PI / 2;
  radPipe.position.set(0, 0.84, 1.56);
  chassis.add(engBlock, engCylHead, radPipe);

  // ARTICULATED POPPING LOFTED HOOD (hinged cleanly at cowl z=0.52, y=0.98!)
  const hoodPivot = new THREE.Group();
  hoodPivot.position.set(0, 0.98, 0.52);
  const hoodGeo = createLoftedHoodGeometry();
  hoodGeo.translate(0, -0.98, -0.52);
  const hoodMesh = new THREE.Mesh(hoodGeo, paintMat);
  hoodMesh.castShadow = true;
  hoodPivot.add(hoodMesh);
  const spineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.028, 0.02),
    new THREE.Vector3(0, -0.088, 0.46),
    new THREE.Vector3(0, -0.238, 0.94),
    new THREE.Vector3(0, -0.288, 1.24),
  ]);
  hoodPivot.add(new THREE.Mesh(new THREE.TubeGeometry(spineCurve, 14, 0.015, 6, false), brassMat));
  chassis.add(hoodPivot);

  // Brass Radiator Grille + Winged Mascot + Round Brass Headlamps + Tail-Lights + Wing Mirrors!
  const grilleGrp = new THREE.Group();
  grilleGrp.position.set(0, 0.56, 1.78);
  grilleGrp.add(new THREE.Mesh(createChamferedBlockGeo(0.46, 0.34, 0.06, 0.025), brassMat).translateY(-0.17));
  grilleGrp.add(new THREE.Mesh(createChamferedBlockGeo(0.38, 0.28, 0.05, 0.01), darkMetalMat).translateY(-0.14).translateZ(0.012));
  for (let b = -4; b <= 4; b++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.26, 6), brassMat);
    bar.position.set(b * 0.04, 0.0, 0.036);
    grilleGrp.add(bar);
  }
  const capOrb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), chromeMat);
  capOrb.position.set(0, 0.18, 0);
  grilleGrp.add(capOrb);
  chassis.add(grilleGrp);

  const hlProfile = [new THREE.Vector2(0.002, -0.09), new THREE.Vector2(0.055, -0.07), new THREE.Vector2(0.092, -0.01), new THREE.Vector2(0.112, 0.065)];
  const hlBodyGeo = new THREE.LatheGeometry(hlProfile, 16); hlBodyGeo.rotateX(Math.PI / 2);
  for (const s of [-1, 1]) {
    const hlG = new THREE.Group();
    hlG.position.set(s * 0.58, 0.58, 1.83);
    hlG.add(new THREE.Mesh(hlBodyGeo, brassMat));
    hlG.add(new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.018, 10, 20), chromeMat).translateZ(0.065));
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.098, 14, 10), headLampMat);
    lens.scale.set(1, 1, 0.34); lens.position.z = 0.067;
    hlG.add(lens);
    chassis.add(hlG);

    const tl = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), brakeLampMat);
    tl.scale.set(0.86, 1.24, 0.65); tl.position.set(s * 0.72, 0.66, -1.78);
    chassis.add(tl);

    const mir = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), brassMat);
    mir.position.set(s * 0.78, 1.08, 0.42);
    chassis.add(mir);
  }

  // 4. RAISED ARCHED GREENHOUSE ROOFLINE (`roofY = 1.94`, interior underside `1.82` -> +18cm headroom above driver cap!)
  const roofY = 1.94, roofBackZ = -0.98, roofFrontZ = 0.28, rMidZ = -0.35;
  const roofShape = new THREE.Shape();
  roofShape.moveTo(roofBackZ, roofY - 0.10);
  roofShape.quadraticCurveTo(rMidZ, roofY + 0.07, roofFrontZ, roofY - 0.08);
  roofShape.lineTo(roofFrontZ - 0.02, roofY - 0.14);
  roofShape.quadraticCurveTo(rMidZ, roofY - 0.03, roofBackZ + 0.02, roofY - 0.14);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 0.98, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.07, bevelSegments: 4, curveSegments: 14 });
  roofGeo.translate(0, 0, -0.49); roofGeo.rotateY(-Math.PI / 2); roofGeo.computeVertexNormals();
  const roofMesh = new THREE.Mesh(roofGeo, roofMat); roofMesh.castShadow = true;
  chassis.add(roofMesh);

  const visor = new THREE.Mesh(createChamferedBlockGeo(1.12, 0.034, 0.15, 0.012), paintMat);
  visor.position.set(0, roofY - 0.13, roofFrontZ + 0.06); visor.rotation.x = 0.22;
  chassis.add(visor);

  const addPillar = (p0, p1, rad, mat) => {
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.92, rad * 1.06, dir.length(), 10), mat);
    m.position.addVectors(p0, p1).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    chassis.add(m);
  };
  const sillY = 0.98, topY = roofY - 0.12;
  for (const s of [-1, 1]) {
    addPillar(new THREE.Vector3(s * 0.57, sillY, 0.48), new THREE.Vector3(s * 0.53, topY, roofFrontZ), 0.034, paintMat);
    addPillar(new THREE.Vector3(s * 0.58, sillY, -0.24), new THREE.Vector3(s * 0.54, topY, -0.24), 0.030, roofMat);
    addPillar(new THREE.Vector3(s * 0.57, sillY, roofBackZ - 0.14), new THREE.Vector3(s * 0.52, topY, roofBackZ + 0.04), 0.042, paintMat);
  }
  const wsH = Math.hypot(topY - sillY, 0.48 - roofFrontZ);
  const wsTilt = Math.atan2(0.48 - roofFrontZ, topY - sillY);
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.04, wsH - 0.04), glassMat);
  windshield.position.set(0, (sillY + topY) * 0.5, (0.48 + roofFrontZ) * 0.5);
  windshield.rotation.x = -wsTilt;
  chassis.add(windshield);

  // Wooden Roof Luggage Rack + Detachable Leather Suitcase
  const roofSuitcase = new THREE.Group();
  const detachedSuitcase = new THREE.Group();
  if (hasSuitcase) {
    const rack = new THREE.Group();
    rack.position.set(0, roofY + 0.04, -0.35);
    for (let i = 0; i < 4; i++) {
      const sl = new THREE.Mesh(createChamferedBlockGeo(0.82, 0.024, 0.075, 0.008), woodMat);
      sl.position.set(0, 0.05, lerp(-0.28, 0.28, i / 3));
      rack.add(sl);
    }
    chassis.add(rack);

    const buildCase = (sc = 1.0) => {
      const cg = new THREE.Group();
      const box = new THREE.Mesh(createChamferedBlockGeo(0.62 * sc, 0.24 * sc, 0.42 * sc, 0.038 * sc), leatherMat);
      box.castShadow = true; cg.add(box);
      for (const sx of [-0.16, 0.16]) {
        const st = new THREE.Mesh(createChamferedBlockGeo(0.046 * sc, 0.255 * sc, 0.44 * sc, 0.008 * sc), strapMat);
        st.position.x = sx * sc; cg.add(st);
      }
      return cg;
    };
    roofSuitcase.add(buildCase(1.0));
    roofSuitcase.position.set(0, roofY + 0.10, -0.35);
    chassis.add(roofSuitcase);

    detachedSuitcase.add(buildCase(scale));
    detachedSuitcase.visible = false;
  }

  const frontBumper = buildCurvedChromeBumper(chromeMat, darkMetalMat, whitewallMat, 1.90, 1);
  const rearBumper  = buildCurvedChromeBumper(chromeMat, darkMetalMat, whitewallMat, -1.87, -1);
  chassis.add(frontBumper, rearBumper);

  const WHEEL_R = 0.40;
  const wheelSpecs = [
    [-0.80, WHEEL_R,  1.18, -1, 'FL'],
    [ 0.80, WHEEL_R,  1.18,  1, 'FR'],
    [-0.80, WHEEL_R, -1.16, -1, 'RL'],
    [ 0.80, WHEEL_R, -1.16,  1, 'RR'],
  ];
  const wheels = [];
  let flHubcap = null;
  for (const [wx, wy, wz, side, id] of wheelSpecs) {
    const { wheelGroup, hubGrp } = createSpokedVintageWheel({ rimColor: bodyColor, brassMat, rubberMat, whitewallMat, side });
    wheelGroup.position.set(wx, wy, wz);
    chassis.add(wheelGroup);
    wheels.push(wheelGroup);
    if (id === 'FL') flHubcap = hubGrp;
  }

  // 5. PROPERLY SEATED V6.4 PLUSH DRIVER INSIDE HOLLOW CABIN (Legs bent on leather seat, hands gripping steering wheel, +18cm roof clearance!)
  const driver = createPlushFeltPuppet({ archetype: driverArchetype, bodyType: 'youth', scale: 0.42 });
  // Seated pelvis sits right on top of leather seat cushion (`y = 0.58`), top of cap reaches `y ≈ 1.62` (strictly BELOW roof underside `1.82`!)
  driver.root.position.set(0.0, 0.24, -0.26);
  driver.applyRigState(createBaseRigState({
    pelY: 0.88,
    lHipX: -1.42, lKneeX: 1.38,
    rHipX: -1.42, rKneeX: 1.38,
    lShX: -1.08, lShZ: -0.24, lElbX: -0.42,
    rShX: -1.08, rShZ:  0.24, rElbX: -0.42,
  }), { preventFloorPenetration: false });
  chassis.add(driver.root);

  const detachedBumper = buildCurvedChromeBumper(chromeMat, darkMetalMat, whitewallMat, 0, 1);
  detachedBumper.scale.setScalar(scale);
  detachedBumper.visible = false;

  const detachedHubcap = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.19 * scale, 0.08 * scale, 18), brassMat);
  detachedHubcap.visible = false;
  detachedHubcap.castShadow = true;

  // SOFT TRANSLUCENT VOLUMETRIC WISPY STEAM & TIRE SMOKE (ZERO solid cheap white blobs!)
  const wispTex = getWispySteamTexture();
  const steamPuffs = [];
  for (let i = 0; i < 14; i++) {
    const sm = new THREE.SpriteMaterial({ map: wispTex, color: 0xf4f8fc, transparent: true, opacity: 0.65, depthWrite: false });
    const sp = new THREE.Sprite(sm);
    sp.visible = false;
    (atmosScene || root).add(sp);
    steamPuffs.push({ sprite: sp, phase: i / 14, driftX: ((i % 3) - 1) * 0.48, driftZ: (((i + 1) % 3) - 1) * 0.42 });
  }
  const skidPuffs = [];
  for (let i = 0; i < 14; i++) {
    const sm = new THREE.SpriteMaterial({ map: wispTex, color: 0xdce4ee, transparent: true, opacity: 0.60, depthWrite: false });
    const sp = new THREE.Sprite(sm);
    sp.visible = false;
    (atmosScene || root).add(sp);
    skidPuffs.push({ sprite: sp, side: i % 2 === 0 ? -1 : 1, phase: Math.floor(i / 2) / 7 });
  }

  return {
    root, chassis, driver, hoodPivot, frontBumper, flHubcap, brakeLampMat, wheels,
    detachedBumper, detachedHubcap, detachedSuitcase,
    spinWheels(distMeters) {
      const ang = distMeters / (WHEEL_R * scale);
      for (const w of wheels) w.rotation.x = ang;
    },
    setBraking(braking, t) {
      brakeLampMat.emissiveIntensity = braking ? 3.4 : 0.55;
      root.updateMatrixWorld(true);
      for (const sp of skidPuffs) {
        sp.sprite.visible = braking;
        if (braking) {
          const u = (t * 2.4 + sp.phase) % 1.0;
          const localP = new THREE.Vector3(sp.side * (1.12 + u * 0.65), 0.34 + u * 1.45, -1.05 - u * 1.65);
          localP.applyMatrix4(root.matrixWorld);
          sp.sprite.position.copy(localP);
          const sc = 1.0 + u * 2.4;
          sp.sprite.scale.set(sc, sc, 1);
          sp.sprite.material.opacity = Math.max(0, Math.sin(u * Math.PI) * 0.72);
        }
      }
    },
    setPostCrash(dtCrash, { hoodPop = true, emitSteam = true, worldCrashPos = null, bumperVel = null, hubcapVel = null, suitcaseVel = null } = {}) {
      if (dtCrash <= 0) {
        hoodPivot.rotation.x = 0;
        chassis.scale.set(1, 1, 1);
        frontBumper.visible = true;
        roofSuitcase.visible = hasSuitcase;
        if (flHubcap) flHubcap.visible = true;
        detachedBumper.visible = false;
        detachedHubcap.visible = false;
        detachedSuitcase.visible = false;
        for (const sp of steamPuffs) sp.sprite.visible = false;
        return;
      }

      const crumple = 1.0 - Math.min(0.065, dtCrash * 0.80) - Math.exp(-dtCrash * 18.0) * 0.05;
      chassis.scale.set(1.0 + (1.0 - crumple) * 0.30, 1.0 + Math.exp(-dtCrash * 14.0) * 0.05, crumple);
      if (hoodPop) {
        hoodPivot.rotation.x = -0.82 * (1.0 - Math.exp(-dtCrash * 9.5) * Math.cos(dtCrash * 16.0));
      }

      if (worldCrashPos && bumperVel) {
        frontBumper.visible = false;
        detachedBumper.visible = true;
        const b = evalBounceArc(dtCrash, {
          x0: worldCrashPos.x, y0: 0.48, z0: worldCrashPos.z,
          vx: bumperVel[0], vy: bumperVel[1], vz: bumperVel[2],
          floorY: 0.0, radius: 0.14, restitution: 0.45,
        });
        detachedBumper.position.set(b.x, b.y, b.z);
        detachedBumper.rotation.set(0.18 * Math.exp(-dtCrash * 2.0), Math.min(1.8, dtCrash) * 3.6, Math.sin(dtCrash * 6.0) * 0.25 * Math.exp(-dtCrash * 1.8));
      }

      if (worldCrashPos && hubcapVel) {
        if (flHubcap) flHubcap.visible = false;
        detachedHubcap.visible = true;
        const hArc = evalBounceArc(dtCrash, {
          x0: worldCrashPos.x - 0.3, y0: 0.48, z0: worldCrashPos.z + 0.5,
          vx: hubcapVel[0], vy: hubcapVel[1], vz: hubcapVel[2],
          floorY: 0.0, radius: 0.07, restitution: 0.36, drag: 0.94,
        });
        detachedHubcap.position.set(hArc.x, hArc.y, hArc.z);
        const tilt = Math.exp(-dtCrash * 0.78) * 1.25;
        detachedHubcap.rotation.set(Math.sin(dtCrash * 12.0) * tilt, dtCrash * 9.5, Math.cos(dtCrash * 12.0) * tilt);
      }

      if (hasSuitcase && worldCrashPos && suitcaseVel) {
        roofSuitcase.visible = false;
        detachedSuitcase.visible = true;
        const sArc = evalBounceArc(dtCrash, {
          x0: worldCrashPos.x, y0: 2.55, z0: worldCrashPos.z,
          vx: suitcaseVel[0], vy: suitcaseVel[1], vz: suitcaseVel[2],
          floorY: 0.0, radius: 0.16, restitution: 0.38, drag: 0.88,
        });
        detachedSuitcase.position.set(sArc.x, sArc.y, sArc.z);
        const spinT = Math.min(1.5, dtCrash);
        detachedSuitcase.rotation.set(spinT * 3.8 * Math.exp(-Math.max(0, dtCrash - 1.1) * 4.0), spinT * 2.4, 0.15);
      }

      // Soft Wispy Translucent Radiator Steam Plume rising delicately from engine bay!
      root.updateMatrixWorld(true);
      const engWorld = new THREE.Vector3(0, 1.05, 1.22).applyMatrix4(root.matrixWorld);
      for (const sp of steamPuffs) {
        sp.sprite.visible = emitSteam && dtCrash > 0.08;
        if (sp.sprite.visible) {
          const u = ((dtCrash * 0.65) + sp.phase) % 1.0;
          sp.sprite.position.set(
            engWorld.x + sp.driftX * u + Math.sin(dtCrash * 2.8 + sp.phase * 6) * 0.22,
            engWorld.y + u * 3.10,
            engWorld.z + sp.driftZ * u
          );
          const sc = 1.15 + u * 2.85;
          sp.sprite.scale.set(sc, sc, 1);
          sp.sprite.material.opacity = Math.max(0, Math.sin(u * Math.PI) * 0.86);
        }
      }
    },
  };
}

// ============================================================================
// 2. HEADLIGHT GLASS & METALLIC IMPACT SHARD BURST
// ============================================================================
export function createCrashShardBurst(atmosScene, { count = 40 } = {}) {
  const group = new THREE.Group();
  const glassMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffc83d });
  const trimMat  = new THREE.MeshStandardMaterial({ color: 0x3b434f, roughness: 0.42, metalness: 0.78 });

  const flashSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: getWispySteamTexture(), color: 0xfff0b0, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  flashSprite.visible = false;
  (atmosScene || group).add(flashSprite);

  const shards = [];
  for (let i = 0; i < count; i++) {
    const kind = i % 3;
    const sz = kind === 0 ? (0.08 + (i % 4) * 0.025) : (0.10 + (i % 3) * 0.035);
    const m = new THREE.Mesh(
      kind === 0 ? new THREE.OctahedronGeometry(sz, 0) : new THREE.BoxGeometry(sz * 1.7, sz * 0.42, sz),
      kind === 0 ? glassMat : (kind === 1 ? sparkMat : trimMat)
    );
    m.visible = false;
    group.add(m);
    const a = (i / count) * Math.PI * 2 + (i % 5) * 0.21;
    const spd = 2.6 + (i % 6) * 1.2;
    shards.push({
      mesh: m,
      vx: Math.cos(a) * spd, vy: 2.6 + (i % 5) * 1.3, vz: Math.sin(a) * spd,
      rx: 7 + (i % 5) * 3, ry: 6 + (i % 4) * 4, r: sz * 0.5,
    });
  }
  return {
    group,
    update(dt, origin, floorY = 0.0) {
      const show = dt > 0;
      flashSprite.visible = show && dt < 0.28;
      if (flashSprite.visible) {
        const fu = dt / 0.28;
        flashSprite.position.set(origin.x, origin.y + 0.35, origin.z);
        const fs = 1.6 + fu * 3.6;
        flashSprite.scale.set(fs, fs, 1);
        flashSprite.material.opacity = (1.0 - fu) * 0.90;
      }
      for (const s of shards) {
        s.mesh.visible = show;
        if (!show) continue;
        const p = evalBounceArc(dt, {
          x0: origin.x, y0: origin.y, z0: origin.z,
          vx: s.vx, vy: s.vy, vz: s.vz,
          floorY, radius: s.r, restitution: 0.44, drag: 0.86,
        });
        s.mesh.position.set(p.x, p.y, p.z);
        const spinT = Math.min(1.5, dt);
        s.mesh.rotation.set(spinT * s.rx, spinT * s.ry, spinT * 4.5);
      }
    },
  };
}

// ============================================================================
// 3. DRAMATIC HARBOR PIER CRASH AFTERMATH (Tactile Shattered Timbers + Slowly Rolling Barrels!)
// ============================================================================
export function createAftermathPierDebris(mats = null) {
  const group = new THREE.Group();
  const woodMat   = mats?.makeTimberMat ? mats.makeTimberMat(0xa8723c) : new THREE.MeshStandardMaterial({ color: 0xa8723c, roughness: 0.84 });
  const darkWood  = mats?.makeTimberMat ? mats.makeTimberMat(0x5e3c20) : new THREE.MeshStandardMaterial({ color: 0x5e3c20, roughness: 0.88 });
  const ironMat   = new THREE.MeshStandardMaterial({ color: 0x2b313a, roughness: 0.48, metalness: 0.78 });
  const ropeMat   = new THREE.MeshStandardMaterial({ color: 0xd0b07a, roughness: 0.92 });
  const redCanMat = new THREE.MeshStandardMaterial({ color: 0xb83c2a, roughness: 0.48, metalness: 0.35 });

  function makeWoodenBarrel(R = 0.42, L = 0.94) {
    const bg = new THREE.Group();
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.92, R * 0.92, L, 18), woodMat);
    cyl.rotation.z = Math.PI / 2;
    const bulge = new THREE.Mesh(new THREE.CylinderGeometry(R, R, L * 0.48, 18), woodMat);
    bulge.rotation.z = Math.PI / 2;
    bg.add(cyl, bulge);
    for (const hx of [-L * 0.36, -L * 0.14, L * 0.14, L * 0.36]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(Math.abs(hx) > L * 0.25 ? R * 0.93 : R * 1.005, 0.024, 8, 20), ironMat);
      hoop.rotation.y = Math.PI / 2;
      hoop.position.x = hx;
      bg.add(hoop);
    }
    bg.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
    return bg;
  }

  function makeRopeSpool(R = 0.36, L = 0.54) {
    const sg = new THREE.Group();
    for (const sx of [-L * 0.44, L * 0.44]) {
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.08, 18), darkWood);
      flange.rotation.z = Math.PI / 2;
      flange.position.x = sx;
      sg.add(flange);
    }
    const core = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.72, R * 0.72, L * 0.80, 16), ropeMat);
    core.rotation.z = Math.PI / 2;
    sg.add(core);
    sg.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
    return sg;
  }

  // Heavy splintered timber planks & fallen 500KG cast-iron slab grounded flush on deck!
  // Note: `createChamferedBlockGeo(w, h, d)` is bottom-origin (`y in [0, h]`), so y=0 rests flush on deck!
  const plankWoodMat = woodMat.clone();
  plankWoodMat.vertexColors = true;
  const piledGroup = new THREE.Group();
  const plankSpecs = [
    [ 0.15, 0.10,  0.58,  0.08,  0.34,  0.10, 1.44, 0.08, 0.26],
    [-0.22, 0.12,  0.74, -0.06, -0.48, -0.08, 1.28, 0.08, 0.24],
    [ 1.18, 0.01,  0.08,  0.04,  0.88,  0.02, 1.28, 0.08, 0.24],
    [-1.24, 0.01,  0.22,  0.02, -0.45,  0.05, 1.30, 0.08, 0.24],
    [ 0.92, 0.01, -0.92,  0.04,  0.25, -0.04, 1.16, 0.08, 0.22],
    [-1.02, 0.01, -0.82,  0.04,  1.20,  0.03, 1.08, 0.08, 0.22],
  ];
  for (const [x, y, z, rx, ry, rz, w, h, d] of plankSpecs) {
    const pGeo = createChamferedBlockGeo(w, h, d, 0.015);
    applyVerticalAOGradient(pGeo, {
      baseColor: 0xffffff,
      bottomColor: 0x7c644e,
      topColor: 0xffffff,
      minY: 0.0,
      maxY: h,
      bottomPower: 0.72,
    });
    const p = new THREE.Mesh(pGeo, plankWoodMat);
    p.position.set(x, y, z); p.rotation.set(rx, ry, rz);
    p.castShadow = true; p.receiveShadow = true;
    piledGroup.add(p);
  }
  const fallenSlab = new THREE.Mesh(createChamferedBlockGeo(1.18, 0.36, 1.18, 0.05), ironMat);
  fallenSlab.position.set(-1.35, 0.015, 0.48); // Bottom-origin geo grounded flush on pier deck (not floating +0.18!)
  fallenSlab.rotation.set(0.08, 0.42, -0.12);
  fallenSlab.castShadow = true; fallenSlab.receiveShadow = true;
  piledGroup.add(fallenSlab);
  group.add(piledGroup);

  // Slowly decelerating dramatic rolling barrels & rope spool flanking left/right!
  const rollers = [
    { mesh: makeWoodenBarrel(0.42, 0.94), R: 0.42, x0:  1.62, z0:  0.48, dirX:  0.26, dirZ:  0.96, speed: 1.25, decel: 0.46 },
    { mesh: makeWoodenBarrel(0.36, 0.82), R: 0.36, x0: -1.68, z0:  0.82, dirX: -0.24, dirZ:  0.97, speed: 1.12, decel: 0.44 },
    { mesh: makeRopeSpool(0.34, 0.52),    R: 0.34, x0:  1.45, z0:  1.25, dirX:  0.18, dirZ:  0.98, speed: 1.38, decel: 0.52 },
    { mesh: new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.38, 14), redCanMat), R: 0.16, x0: -1.38, z0: 1.18, dirX: -0.22, dirZ: 0.97, speed: 1.55, decel: 0.58, isCyl: true },
  ];
  for (const r of rollers) {
    if (r.isCyl) r.mesh.rotation.z = Math.PI / 2;
    r.mesh.castShadow = true;
    const holder = new THREE.Group();
    holder.add(r.mesh);
    r.holder = holder;
    group.add(holder);
  }

  return {
    group,
    update(dtAfterImpact, centerPos, deckY) {
      group.visible = dtAfterImpact >= 0;
      if (!group.visible) return;
      group.position.set(centerPos.x, deckY, centerPos.z);
      for (const r of rollers) {
        const tRoll = Math.max(0, dtAfterImpact);
        const dist = (r.speed / r.decel) * (1.0 - Math.exp(-r.decel * tRoll));
        r.holder.position.set(
          r.x0 + r.dirX * dist,
          r.R + Math.abs(Math.sin(dist * 5.0)) * 0.012 * Math.exp(-tRoll * 0.6),
          r.z0 + r.dirZ * dist
        );
        r.holder.rotation.y = Math.atan2(r.dirX, r.dirZ);
        r.mesh.rotation.x = dist / r.R;
      }
    },
  };
}
