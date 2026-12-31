/**
 * interiorsWorld.js — OPTIONAL REFERENCE BIOME: Cluttered Boatbuilder Workshop & Cozy Coastal Cottage Bedroom
 *
 * Demonstrates cinema-grade interior craft (dedicated `cozy_hearth_interior` mood ONLY):
 *  1. `buildBoatWorkshopInterior`: Shadow-board tool wall, marine engine workbench, cast-iron vise, open toolbox,
 *     shipwright's ledger parchment, timber beams, half-built boat ribs, swaying overhead enamel lamp.
 *  2. `buildFamilyBedroomInterior`: Molded beadboard wainscoting, exposed ceiling joists, wide-plank floor,
 *     contoured patchwork quilt four-poster bed, carved nightstand w/ reading lamp & chamomile tea tin,
 *     Shaker wall peg rail, bookshelf, fringed woven rug, and a 100% REAL 3D ocean + island outside the window!
 */

import * as THREE from 'three';
import { sculptOrganicGeo } from '../../core/tactileDioramaKit.js';
import {
  createGorgeousTactileOcean,
  createHandcraftedSailboat,
} from '../../core/oceanAndCoastalKit.js';
import {
  createLeafyPlanterShrub,
  createCoastalSeagull,
  createLivingLighthouseIsland,
} from '../coastal-village/foliageAndIslandKit.js';
import {
  boxC,
  createStrappedLifebuoy,
  createDetailedWorkshopToolWall,
  createDetailedWorkbenchProps,
  createClockDialTex,
  addTiledPitchedRoof,
  createCraftedWindow,
} from '../coastal-village/bespokePropsKit.js';
import { makeSignTexture, makeParchmentNoteTexture } from '../../core/signTextureKit.js';

function createPlankFloorTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5c3c22'; ctx.fillRect(0, 0, 512, 512);
  const planks = 8, ph = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const shade = 114 + (i % 3) * 14 - (i % 2) * 8;
    ctx.fillStyle = `rgb(${shade + 22},${shade - 10},${shade - 36})`;
    ctx.fillRect(0, i * ph + 2, 512, ph - 4);
    const jx = ((i * 173 + 90) % 420) + 45;
    ctx.fillStyle = '#3f2614'; ctx.fillRect(jx, i * ph, 3, ph);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 3); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Rich multi-layered Storybook Coastal Seascape Painting (Sunset clouds, rocky lighthouse cliff, ocean reflection, schooner!)
 */
function createRichCoastalPaintingTex() {
  const c = document.createElement('canvas'); c.width = 480; c.height = 360;
  const ctx = c.getContext('2d');
  // Warm golden-hour coastal sky gradient
  const sg = ctx.createLinearGradient(0, 0, 0, 210);
  sg.addColorStop(0, '#366494'); sg.addColorStop(0.55, '#d49e6a'); sg.addColorStop(1, '#fae0a8');
  ctx.fillStyle = sg; ctx.fillRect(0, 0, 480, 215);
  // Warm low golden sun & soft painted clouds
  const sunG = ctx.createRadialGradient(345, 165, 8, 345, 165, 86);
  sunG.addColorStop(0, 'rgba(255,250,218,0.95)'); sunG.addColorStop(0.4, 'rgba(255,204,118,0.45)'); sunG.addColorStop(1, 'rgba(255,190,100,0)');
  ctx.fillStyle = sunG; ctx.fillRect(220, 60, 240, 170);
  ctx.fillStyle = 'rgba(255,238,210,0.62)';
  for (const [cx, cy, rx, ry] of [[115, 72, 62, 16], [230, 56, 75, 18], [385, 88, 52, 14]]) {
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Distant rocky lighthouse headland on left
  ctx.fillStyle = '#4c5c6c';
  ctx.beginPath(); ctx.moveTo(0, 215); ctx.lineTo(42, 162); ctx.lineTo(126, 176); ctx.lineTo(165, 215); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f6efe2'; ctx.fillRect(68, 126, 16, 46);
  ctx.fillStyle = '#b83c2c'; ctx.fillRect(68, 138, 16, 10); ctx.fillRect(66, 118, 20, 8);
  // Deep coastal sea with golden sun shimmer ripples!
  const og = ctx.createLinearGradient(0, 215, 0, 360);
  og.addColorStop(0, '#2a6b8c'); og.addColorStop(1, '#143c58');
  ctx.fillStyle = og; ctx.fillRect(0, 215, 480, 145);
  ctx.fillStyle = 'rgba(255,222,148,0.52)';
  for (let i = 0; i < 14; i++) {
    const rw = 66 - i * 3;
    ctx.fillRect(345 - rw * 0.5 + Math.sin(i * 1.4) * 14, 222 + i * 9, rw, 3);
  }
  // Detailed rigged wooden coastal schooner sailing right!
  ctx.fillStyle = '#4a2b18';
  ctx.beginPath(); ctx.moveTo(168, 242); ctx.lineTo(298, 240); ctx.lineTo(278, 266); ctx.lineTo(186, 266); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d4a254'; ctx.fillRect(178, 248, 108, 4);
  ctx.fillStyle = '#361f12'; ctx.fillRect(228, 128, 5, 116);
  ctx.fillStyle = '#fbf4e4';
  ctx.beginPath(); ctx.moveTo(234, 132); ctx.quadraticCurveTo(282, 182, 290, 232); ctx.lineTo(234, 232); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#efe3cc';
  ctx.beginPath(); ctx.moveTo(226, 148); ctx.quadraticCurveTo(192, 188, 178, 232); ctx.lineTo(226, 232); ctx.closePath(); ctx.fill();
  // Little painted seagulls
  ctx.strokeStyle = '#323a44'; ctx.lineWidth = 2;
  for (const [gx, gy] of [[156, 108], [182, 96], [286, 114]]) {
    ctx.beginPath(); ctx.moveTo(gx - 8, gy + 2); ctx.quadraticCurveTo(gx - 3, gy - 4, gx, gy); ctx.quadraticCurveTo(gx + 3, gy - 4, gx + 8, gy + 2); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Stitched Coastal Patchwork Quilt Texture (muted sea-glass teal, soft indigo, warm sand & cream squares w/ stitch dashes!)
 */
function createPatchworkQuiltTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  const palette = ['#2a5d76', '#3d748a', '#c9a675', '#d9ccb2', '#234c64', '#547e7a'];
  const n = 6, cell = 512 / n;
  for (let r = 0; r < n; r++) {
    for (let k = 0; k < n; k++) {
      ctx.fillStyle = palette[(r * 3 + k * 2) % palette.length];
      ctx.fillRect(k * cell, r * cell, cell, cell);
      // Hand-stitched diamond quilt lines!
      ctx.strokeStyle = 'rgba(248, 240, 224, 0.34)';
      ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
      ctx.strokeRect(k * cell + 5, r * cell + 5, cell - 10, cell - 10);
      ctx.beginPath(); ctx.moveTo(k * cell, r * cell); ctx.lineTo((k + 1) * cell, (r + 1) * cell); ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// =========================================================================
// 1. V3 CLUTTERED MARITIME BOAT WORKSHOP INTERIOR!
// =========================================================================
export function buildBoatWorkshopInterior(scene, mats, atmosScene, ambientLife) {
  const root = new THREE.Group();
  root.name = 'BoatWorkshopInteriorV3';
  scene.add(root);

  const W = 11.6, H = 5.6, D = 9.8;
  const floorMat = new THREE.MeshStandardMaterial({ map: createPlankFloorTex(), roughness: 0.84 });
  const wallPlankMat = mats.makePlasterMat(0x364857);
  const wainscotMat = mats.makePlasterMat(0x4e4a44);
  const beamMat = mats.makePlasterMat(0x3f2a1b);
  const benchMat = mats.makePlasterMat(0x7c5330);
  const ironMat = mats.makeWroughtIronMat(0x2a3038);
  const brassMat = mats.makeBrassMat(0xdba240);
  const ropeMat = mats.makePlasterMat(0xc8aa74);

  const floor = new THREE.Mesh(boxC(W + 0.6, 0.30, D + 0.6, 0.03), floorMat);
  floor.position.set(0, -0.15, 0); floor.receiveShadow = true; root.add(floor);

  const backWall = new THREE.Mesh(boxC(W, H, 0.36, 0.04), wallPlankMat); backWall.position.set(0, H * 0.5, -D * 0.5); backWall.receiveShadow = true;
  const leftWall = new THREE.Mesh(boxC(0.36, H, D, 0.04), wallPlankMat); leftWall.position.set(-W * 0.5, H * 0.5, 0); leftWall.receiveShadow = true;
  const rightWall = new THREE.Mesh(boxC(0.36, H, D, 0.04), wallPlankMat); rightWall.position.set(W * 0.5, H * 0.5, 0); rightWall.receiveShadow = true;
  const frontWall = new THREE.Mesh(boxC(W, H, 0.36, 0.04), wallPlankMat); frontWall.position.set(0, H * 0.5, D * 0.5);
  root.add(backWall, leftWall, rightWall, frontWall);

  // Horizontal Wainscoting, Vertical Exposed Structural Timber Wall Studs & Ceiling Beams!
  const wainBack = new THREE.Mesh(boxC(W - 0.3, 1.55, 0.42, 0.04), wainscotMat); wainBack.position.set(0, 0.775, -D * 0.5 + 0.06);
  const wainLeft = new THREE.Mesh(boxC(0.42, 1.55, D - 0.3, 0.04), wainscotMat); wainLeft.position.set(-W * 0.5 + 0.06, 0.775, 0);
  const wainRight = new THREE.Mesh(boxC(0.42, 1.55, D - 0.3, 0.04), wainscotMat); wainRight.position.set(W * 0.5 - 0.06, 0.775, 0);
  root.add(wainBack, wainLeft, wainRight);
  for (const sx of [-4.6, -2.8, 2.8, 4.6]) {
    const stud = new THREE.Mesh(boxC(0.22, H, 0.24, 0.025), beamMat); stud.position.set(sx, H * 0.5, -D * 0.5 + 0.20); root.add(stud);
  }

  const ceiling = new THREE.Mesh(boxC(W + 0.6, 0.32, D + 0.6, 0.04), beamMat); ceiling.position.set(0, H + 0.14, 0); root.add(ceiling);
  for (let rz = -3.8; rz <= 3.8; rz += 1.9) {
    const beam = new THREE.Mesh(boxC(W - 0.2, 0.34, 0.30, 0.03), beamMat); beam.position.set(0, H - 0.18, rz); root.add(beam);
  }

  // Stormy Moonlit Harbor Window on Left Wall with 3D Mullions & Sill!
  const winGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.75), new THREE.MeshStandardMaterial({ color: 0x4e80b8, emissive: 0x265288, emissiveIntensity: 1.25 }));
  winGlow.position.set(-W * 0.5 + 0.21, 3.15, -1.6); winGlow.rotation.y = Math.PI / 2;
  const winFrame = new THREE.Mesh(boxC(0.18, 1.95, 2.30, 0.03), beamMat); winFrame.position.set(-W * 0.5 + 0.18, 3.15, -1.6);
  const wMulV = new THREE.Mesh(boxC(0.08, 1.80, 0.08, 0.01), beamMat); wMulV.position.set(-W * 0.5 + 0.24, 3.15, -1.6);
  const wMulH = new THREE.Mesh(boxC(0.08, 0.08, 2.15, 0.01), beamMat); wMulH.position.set(-W * 0.5 + 0.24, 3.15, -1.6);
  root.add(winGlow, winFrame, wMulV, wMulH);

  // Heavy Scarred Mechanic's Workbench with Cluttered Lower Storage Shelf!
  const benchY = 1.05;
  const benchTop = new THREE.Mesh(boxC(4.8, 0.16, 1.68, 0.035), benchMat);
  benchTop.position.set(-0.2, benchY, -2.2); benchTop.castShadow = true; benchTop.receiveShadow = true;
  root.add(benchTop);
  for (const lx of [-2.35, 1.95]) {
    for (const lz of [-2.85, -1.55]) {
      const leg = new THREE.Mesh(boxC(0.18, benchY, 0.18, 0.025), beamMat); leg.position.set(lx, benchY * 0.5, lz); leg.castShadow = true; root.add(leg);
    }
  }
  const lowerShelf = new THREE.Mesh(boxC(4.35, 0.10, 1.25, 0.02), beamMat); lowerShelf.position.set(-0.2, 0.32, -2.2); root.add(lowerShelf);
  // Clutter on Lower Shelf: Marine Paint Buckets, Coiled Rope & Spare Parts Box!
  for (let b = 0; b < 3; b++) {
    const bkt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.38, 12), new THREE.MeshStandardMaterial({ color: [0x2a5c76, 0x9e3e2c, 0x8a929a][b], roughness: 0.45, metalness: 0.35 }));
    bkt.position.set(-1.65 + b * 0.52, 0.56, -2.15 + (b % 2) * 0.18); root.add(bkt);
  }
  for (let r = 0; r < 3; r++) {
    const rCoil = new THREE.Mesh(new THREE.TorusGeometry(0.24 + r * 0.05, 0.042, 6, 14), ropeMat);
    rCoil.rotation.x = Math.PI / 2; rCoil.position.set(0.35, 0.42 + r * 0.07, -2.10); root.add(rCoil);
  }
  const spareBox = new THREE.Mesh(boxC(0.88, 0.44, 0.68, 0.025), mats.makePlasterMat(0x885c34));
  spareBox.position.set(1.25, 0.58, -2.18); spareBox.rotation.y = -0.14; root.add(spareBox);

  // REAL 3D WORKBENCH PROPS: Detailed Marine Engine, Cast-Iron Bench Vise, Open Red Toolbox, Wrenches & Shavings!
  const wbProps = createDetailedWorkbenchProps(mats);
  wbProps.root.position.set(-0.08, benchY + 0.08, -2.18);
  root.add(wbProps.root);

  // REALISTIC HAND-SIZED SHIPWRIGHT LEDGER NOTE (`0.30 x 0.22u` — True 1:1 Scale!)
  const noteGroup = new THREE.Group();
  noteGroup.position.set(0.34, benchY + 0.088, -1.64); noteGroup.rotation.y = -0.10;
  const noteTex = makeParchmentNoteTexture({
    title: 'WORKSHOP LOG',
    lines: ['Cedar Planks Ready', 'Brass Fittings Checked', 'Hull Rib #4 Glued'],
    weathered: true,
  });
  const notePaper = new THREE.Mesh(
    new THREE.BoxGeometry(0.30, 0.006, 0.22),
    [
      new THREE.MeshStandardMaterial({ color: 0xd4c09c, roughness: 0.96 }),
      new THREE.MeshStandardMaterial({ color: 0xd4c09c, roughness: 0.96 }),
      new THREE.MeshStandardMaterial({ map: noteTex, roughness: 0.98, metalness: 0.0 }),
      new THREE.MeshStandardMaterial({ color: 0xd4c09c, roughness: 0.96 }),
      new THREE.MeshStandardMaterial({ color: 0xd4c09c, roughness: 0.96 }),
      new THREE.MeshStandardMaterial({ color: 0xd4c09c, roughness: 0.96 }),
    ]
  );
  const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.008, 0.18, 6), mats.makePlasterMat(0xd49a38));
  pencil.rotation.z = Math.PI / 2; pencil.rotation.y = 0.32; pencil.position.set(0.24, 0.012, 0.05);
  const coinGeo = sculptOrganicGeo(new THREE.SphereGeometry(0.075, 16, 12), 0.010, 444); coinGeo.computeVertexNormals();
  const coinPouch = new THREE.Mesh(coinGeo, mats.makePlasterMat(0x7c4628));
  coinPouch.scale.set(1.0, 0.72, 1.0); coinPouch.position.set(-0.24, 0.052, -0.05);
  const rag = new THREE.Mesh(boxC(0.24, 0.024, 0.18, 0.01), mats.makePlasterMat(0xb8a892));
  rag.position.set(0.32, 0.012, -0.18); rag.rotation.y = 0.42;
  noteGroup.add(notePaper, pencil, coinPouch, rag);
  root.add(noteGroup);

  // Brass Hurricane Desk Lamp + Swaying Enamel Overhead Hanging Lamp
  const deskLamp = new THREE.Group(); deskLamp.position.set(1.52, benchY + 0.08, -2.54);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.15, 12), brassMat); lampBase.position.y = 0.075;
  const lampGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.30, 12), new THREE.MeshStandardMaterial({ color: 0xffe49e, emissive: 0xffa634, emissiveIntensity: 1.9, roughness: 0.22 })); lampGlass.position.y = 0.30;
  const lampCap = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.11, 12), brassMat); lampCap.position.y = 0.51;
  deskLamp.add(lampBase, lampGlass, lampCap); root.add(deskLamp);
  const deskPt = new THREE.PointLight(0xffb454, 3.6, 9.0, 2); deskPt.position.set(1.22, benchY + 0.85, -2.15);
  root.add(deskPt); ambientLife.registerFlicker(deskPt, 3.6, 0.07, 2.1);

  const hangLampPivot = new THREE.Group(); hangLampPivot.position.set(0.0, H - 0.15, -1.8);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.9, 6), ironMat); chain.position.y = -0.95;
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.28, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0x264438, roughness: 0.45, metalness: 0.4, side: THREE.DoubleSide })); shade.position.y = -1.96;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffb444, emissiveIntensity: 2.8 })); bulb.position.y = -2.06;
  const hangPt = new THREE.PointLight(0xffb452, 22.0, 18.0, 2); hangPt.position.y = -2.35;
  hangLampPivot.add(chain, shade, bulb, hangPt); root.add(hangLampPivot);
  ambientLife.registerSway(hangLampPivot, 0.032, 0.85, 0.0);
  ambientLife.registerFlicker(hangPt, 22.0, 0.07, 0.8);

  // AUTHENTIC SCULPTED TOOL SHADOW-BOARD WALL + SHELVES + BLUEPRINT + MARINE CLOCK + STRAPPED LIFEBUOY!
  const toolWall = createDetailedWorkshopToolWall(mats);
  toolWall.position.set(-0.2, 2.62, -D * 0.5 + 0.24);
  root.add(toolWall);

  const lifeRing = createStrappedLifebuoy(mats, 1.05);
  lifeRing.position.set(3.55, 2.88, -D * 0.5 + 0.30);
  root.add(lifeRing);

  // Half-Built Wooden Boat Hull Ribs on Sawhorse Trestles + Stacked Iron-Strapped Crates!
  const boatRibs = new THREE.Group(); boatRibs.position.set(3.8, 0.0, -1.2); boatRibs.rotation.y = -0.35;
  const keel = new THREE.Mesh(boxC(0.22, 0.24, 4.2, 0.03), benchMat); keel.position.y = 0.88; boatRibs.add(keel);
  for (let r = 0; r < 6; r++) {
    const rz = -1.65 + r * 0.66;
    const widthScale = 0.55 + Math.sin(((r + 0.5) / 6) * Math.PI) * 0.65;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.95 * widthScale, 0.07, 7, 16, Math.PI), benchMat);
    rib.rotation.z = Math.PI; rib.position.set(0, 1.85, rz); boatRibs.add(rib);
  }
  for (const tz of [-1.2, 1.2]) {
    const trestle = new THREE.Mesh(boxC(1.2, 0.85, 0.22, 0.02), beamMat); trestle.position.set(0, 0.425, tz); boatRibs.add(trestle);
  }
  root.add(boatRibs);

  const crateMat = mats.makePlasterMat(0x966738);
  for (const [x, y, z, w, h, d, ry] of [
    [-4.3, 0, -3.5, 1.15, 0.95, 1.05, 0.12], [-4.2, 0.95, -3.5, 0.82, 0.72, 0.82, -0.22],
    [-4.4, 0, 1.4, 1.05, 0.88, 1.00, 0.08], [3.9, 0, -3.8, 1.20, 0.95, 1.10, -0.15],
  ]) {
    const cr = new THREE.Mesh(boxC(w, h, d, 0.04), crateMat);
    cr.position.set(x, y + h * 0.5, z); cr.rotation.y = ry; cr.castShadow = true; cr.receiveShadow = true; root.add(cr);
  }

  return {
    root,
    benchTopY: benchY + 0.08,
    enginePos: new THREE.Vector3(-0.36, benchY + 0.08, -2.40),
    notePos: noteGroup.position.clone(),
    update(t) { wbProps.flywheelGrp.rotation.x = t * 0.35; },
  };
}

// =========================================================================
// 2. V3 COZY LIVED-IN COASTAL COTTAGE BEDROOM + 100% REAL 3D OCEAN & ISLAND VIEW!
// =========================================================================
export function buildFamilyBedroomInterior(scene, mats, atmosScene, ambientLife) {
  const root = new THREE.Group();
  root.name = 'FamilyBedroomInteriorV3';
  scene.add(root);

  const W = 9.8, H = 5.0, D = 8.8;
  const plasterMat = mats.makePlasterMat(0xeee2cc);
  const beadboardMat = mats.makePlasterMat(0xd4c6ae);
  const battenMat = mats.makePlasterMat(0xc3b297);
  const walnutMat = mats.makePlasterMat(0x6e4728);
  const darkWalnut = mats.makePlasterMat(0x4d301a);
  const floorMat = new THREE.MeshStandardMaterial({ map: createPlankFloorTex(), roughness: 0.78 });
  const brassMat = mats.makeBrassMat(0xdca442);
  const creamClothMat = mats.makePlasterMat(0xf7efe0);

  const floor = new THREE.Mesh(boxC(W + 0.6, 0.30, D + 0.6, 0.03), floorMat);
  floor.position.set(0, -0.15, 0); floor.receiveShadow = true; root.add(floor);

  // Enclosed Room Walls with REAL Open Coastal Window (`x ∈ [-1.45, +1.45], y ∈ [1.55, 3.85]`)
  const leftWall = new THREE.Mesh(boxC(0.36, H, D, 0.04), plasterMat); leftWall.position.set(-W * 0.5, H * 0.5, 0); leftWall.receiveShadow = true;
  const rightWall = new THREE.Mesh(boxC(0.36, H, D, 0.04), plasterMat); rightWall.position.set(W * 0.5, H * 0.5, 0); rightWall.receiveShadow = true;
  const frontWall = new THREE.Mesh(boxC(W, H, 0.36, 0.04), plasterMat); frontWall.position.set(0, H * 0.5, D * 0.5);
  const bwLeft = new THREE.Mesh(boxC(3.8, H + 0.3, 0.50, 0.04), plasterMat); bwLeft.position.set(-3.35, H * 0.5, -D * 0.5); bwLeft.receiveShadow = true;
  const bwRight = new THREE.Mesh(boxC(3.8, H + 0.3, 0.50, 0.04), plasterMat); bwRight.position.set(3.35, H * 0.5, -D * 0.5); bwRight.receiveShadow = true;
  const bwBot = new THREE.Mesh(boxC(3.2, 1.58, 0.50, 0.04), plasterMat); bwBot.position.set(0, 0.79, -D * 0.5); bwBot.receiveShadow = true;
  const bwTop = new THREE.Mesh(boxC(3.2, 1.25, 0.50, 0.04), plasterMat); bwTop.position.set(0, 4.45, -D * 0.5);
  root.add(leftWall, rightWall, frontWall, bwLeft, bwRight, bwBot, bwTop);

  // Sculpted Vertical Beadboard Lower Wainscoting + Baseboard + Chair Rail + Upper Crown Molding!
  const wRailL = new THREE.Mesh(boxC(0.12, 1.24, D - 0.3, 0.02), beadboardMat); wRailL.position.set(-W * 0.5 + 0.21, 0.62, 0);
  const wRailR = new THREE.Mesh(boxC(0.12, 1.24, D - 0.3, 0.02), beadboardMat); wRailR.position.set( W * 0.5 - 0.21, 0.62, 0);
  const wRailB = new THREE.Mesh(boxC(W - 0.3, 1.24, 0.12, 0.02), beadboardMat); wRailB.position.set(0, 0.62, -D * 0.5 + 0.27);
  const capRailB = new THREE.Mesh(boxC(W - 0.3, 0.10, 0.22, 0.02), walnutMat); capRailB.position.set(0, 1.26, -D * 0.5 + 0.28);
  const capRailL = new THREE.Mesh(boxC(0.22, 0.10, D - 0.3, 0.02), walnutMat); capRailL.position.set(-W * 0.5 + 0.24, 1.26, 0);
  const capRailR = new THREE.Mesh(boxC(0.22, 0.10, D - 0.3, 0.02), walnutMat); capRailR.position.set( W * 0.5 - 0.24, 1.26, 0);
  const crownB = new THREE.Mesh(boxC(W - 0.2, 0.18, 0.22, 0.03), walnutMat); crownB.position.set(0, H - 0.32, -D * 0.5 + 0.28);
  const crownL = new THREE.Mesh(boxC(0.22, 0.18, D - 0.2, 0.03), walnutMat); crownL.position.set(-W * 0.5 + 0.24, H - 0.32, 0);
  root.add(wRailL, wRailR, wRailB, capRailB, capRailL, capRailR, crownB, crownL);
  // Vertical molded beadboard grooves along back & left walls!
  for (let bx = -4.2; bx <= 4.21; bx += 0.42) {
    const bt = new THREE.Mesh(boxC(0.04, 1.18, 0.04, 0.006), battenMat); bt.position.set(bx, 0.62, -D * 0.5 + 0.33); root.add(bt);
  }
  for (let bz = -3.8; bz <= 3.81; bz += 0.42) {
    const bt = new THREE.Mesh(boxC(0.04, 1.18, 0.04, 0.006), battenMat); bt.position.set(-W * 0.5 + 0.27, 0.62, bz); root.add(bt);
  }

  const ceiling = new THREE.Mesh(boxC(W + 0.6, 0.30, D + 0.6, 0.04), darkWalnut); ceiling.position.set(0, H + 0.14, 0); root.add(ceiling);
  for (let rz = -3.4; rz <= 3.4; rz += 1.7) {
    const beam = new THREE.Mesh(boxC(W - 0.2, 0.26, 0.24, 0.03), darkWalnut); beam.position.set(0, H - 0.13, rz); root.add(beam);
  }

  // Deep Carved Coastal Window + Tied-Back Linen Curtains + Real Leafy Sill Plant!
  const sill = new THREE.Mesh(boxC(3.38, 0.16, 0.74, 0.03), walnutMat); sill.position.set(0, 1.54, -D * 0.5 + 0.08);
  const winHeader = new THREE.Mesh(boxC(3.38, 0.16, 0.66, 0.03), walnutMat); winHeader.position.set(0, 3.86, -D * 0.5 + 0.06);
  const mulV = new THREE.Mesh(boxC(0.08, 2.30, 0.10, 0.015), walnutMat); mulV.position.set(0, 2.70, -D * 0.5);
  const mulH = new THREE.Mesh(boxC(2.90, 0.08, 0.10, 0.015), walnutMat); mulH.position.set(0, 2.72, -D * 0.5);
  root.add(sill, winHeader, mulV, mulH);
  const extShutterMat = mats.makePlasterMat(0x285a74);
  for (const s of [-1, 1]) {
    const sh = new THREE.Mesh(boxC(0.75, 2.24, 0.08, 0.02), extShutterMat);
    sh.position.set(s * 1.65, 2.70, -D * 0.5 - 0.36); sh.rotation.y = s * 0.52; root.add(sh);
  }
  const sillPlant = createLeafyPlanterShrub(mats, { potType: 'terracotta', flowerHex: 0xe64e62, leafCount: 24, scale: 0.62, seed: 732 });
  sillPlant.position.set(1.06, 1.62, -D * 0.5 + 0.18); root.add(sillPlant);

  // Brass Curtain Rod w/ Finials + Tied-Back Draped Linen Curtains!
  const cRod = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 3.9, 8), brassMat);
  cRod.rotation.z = Math.PI / 2; cRod.position.set(0, 4.02, -D * 0.5 + 0.34); root.add(cRod);
  for (const sx of [-1.96, 1.96]) {
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), brassMat); fin.position.set(sx, 4.02, -D * 0.5 + 0.34); root.add(fin);
  }
  const curtainL = new THREE.Group(); curtainL.position.set(-1.58, 2.72, -D * 0.5 + 0.34);
  const curtainR = new THREE.Group(); curtainR.position.set( 1.58, 2.72, -D * 0.5 + 0.34);
  const tieMat = mats.makePlasterMat(0xb67e3c);
  for (const [cg, dir] of [[curtainL, -1], [curtainR, 1]]) {
    for (let f = 0; f < 3; f++) {
      const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 2.55, 10), creamClothMat);
      fold.position.set(dir * f * 0.11, 0, f * 0.02); cg.add(fold);
    }
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.028, 6, 14), tieMat);
    tie.rotation.x = Math.PI / 2; tie.position.set(dir * 0.11, -0.35, 0.02); cg.add(tie);
    root.add(cg);
  }
  ambientLife.registerSway(curtainL, 0.022, 1.3, 0.2);
  ambientLife.registerSway(curtainR, 0.022, 1.3, 1.4);

  // -----------------------------------------------------------------------
  // 100% REAL 3D COASTAL EXTERIOR OUTSIDE THE BEDROOM WINDOW!
  // -----------------------------------------------------------------------
  const extGroup = new THREE.Group(); extGroup.name = 'Real3DWindowExteriorWorld'; root.add(extGroup);
  // 1) Handcrafted Mediterranean Neighboring Harbor Cottages outside the window (curved barrel-tile roofs & shuttered windows — ZERO ugly orange pyramid!)
  const extPlaster = mats.makePlasterMat(0xe8d4b2);
  for (const [rx, ry, rz, rw, rd, ryRot, sd] of [[-5.6, -2.5, -12.2, 5.2, 4.0, 0.22, 811], [5.4, -2.6, -13.2, 5.4, 4.2, -0.24, 812]]) {
    const house = new THREE.Group(); house.position.set(rx, ry, rz); house.rotation.y = ryRot;
    const hb = new THREE.Mesh(boxC(rw, 3.4, rd, 0.06), extPlaster); hb.position.y = 1.7; house.add(hb);
    addTiledPitchedRoof(house, mats, { width: rw, depth: rd, baseY: 3.4, peakH: 1.35, tileHex: 0xb85236, seed: sd });
    const ew = createCraftedWindow(mats, { width: 1.15, height: 1.35, isNight: false, shutterHex: 0x2a5870, withShutters: true, withFlowerbox: true, seed: sd });
    ew.position.set(0, 1.9, rd * 0.5); house.add(ew);
    extGroup.add(house);
  }
  const extOceanY = -2.2;
  const extOcean = createGorgeousTactileOcean({
    width: 140, depth: 120, segs: 140, yLevel: extOceanY, shoreZ: -180.0,
    sunDir: new THREE.Vector3(0.42, 0.34, -0.84), horizonColor: 0xffd296, islandZones: [[-4.8, -32.0, 9.5]],
  });
  extOcean.mesh.position.set(0, extOceanY, -70.0); extGroup.add(extOcean.mesh);
  const extIsland = createLivingLighthouseIsland(mats, atmosScene, ambientLife, { origin: [-4.8, extOceanY, -32.0], isNight: false, includeWindmill: false, seed: 951 });
  extIsland.root.scale.setScalar(0.76); extGroup.add(extIsland.root);
  const extBoat = createHandcraftedSailboat({ hullColor: 0xc94232, stripeColor: 0xfaf3e6, woodColor: 0x8a5c34, sailColor: 0xfff8eb, scale: 0.72 });
  extGroup.add(extBoat.root);
  const extGulls = [];
  for (let i = 0; i < 3; i++) {
    const g = createCoastalSeagull(); g.root.scale.setScalar(0.75); extGroup.add(g.root);
    extGulls.push({ gull: g, phase: i * 2.1, y: 2.6 + i * 0.65, z: -17.0 - i * 4.5 });
  }

  // -----------------------------------------------------------------------
  // HANDCRAFTED FOUR-POSTER BED WITH SCULPTED DRAPED PATCHWORK QUILT & STACKED PILLOWS!
  // -----------------------------------------------------------------------
  const bed = new THREE.Group(); bed.position.set(-1.72, 0, -1.55);
  for (const [px, pz, h] of [[-1.12, -1.56, 2.38], [1.12, -1.56, 2.38], [-1.12, 1.54, 1.24], [1.12, 1.54, 1.24]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, h, 12), walnutMat); post.position.set(px, h * 0.5, pz); post.castShadow = true;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.10, 0.024, 8, 14), darkWalnut); collar.rotation.x = Math.PI / 2; collar.position.set(px, h - 0.14, pz);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), brassMat); finial.position.set(px, h + 0.06, pz);
    bed.add(post, collar, finial);
  }
  const hbFrame = new THREE.Mesh(boxC(2.24, 1.72, 0.14, 0.03), walnutMat); hbFrame.position.set(0, 1.38, -1.56); hbFrame.castShadow = true;
  const hbPanelL = new THREE.Mesh(boxC(0.86, 1.24, 0.05, 0.015), darkWalnut); hbPanelL.position.set(-0.52, 1.42, -1.49);
  const hbPanelR = new THREE.Mesh(boxC(0.86, 1.24, 0.05, 0.015), darkWalnut); hbPanelR.position.set( 0.52, 1.42, -1.49);
  const hbCrest = new THREE.Mesh(boxC(2.38, 0.16, 0.20, 0.04), darkWalnut); hbCrest.position.set(0, 2.26, -1.56);
  const fbPanel = new THREE.Mesh(boxC(2.24, 0.62, 0.12, 0.03), walnutMat); fbPanel.position.set(0, 0.66, 1.54);
  const sideRailL = new THREE.Mesh(boxC(0.12, 0.34, 3.04, 0.025), walnutMat); sideRailL.position.set(-1.08, 0.44, 0);
  const sideRailR = new THREE.Mesh(boxC(0.12, 0.34, 3.04, 0.025), walnutMat); sideRailR.position.set( 1.08, 0.44, 0);
  bed.add(hbFrame, hbPanelL, hbPanelR, hbCrest, fbPanel, sideRailL, sideRailR);

  const mattress = new THREE.Mesh(boxC(2.04, 0.34, 2.92, 0.10), creamClothMat); mattress.position.set(0, 0.72, -0.02); mattress.receiveShadow = true;

  // Helper surface function so Quilt & Draped Throw Blanket NEVER intersect or Z-fight (`0.00%` flicker/pulsing!)
  function quiltSurfaceOffset(x, z) {
    const edgeDrop = Math.pow(Math.abs(x) / 1.08, 3.2) * -0.10;
    const bodyMound = Math.exp(-((x * x) / 0.36 + ((z + 0.15) * (z + 0.15)) / 0.95)) * 0.12;
    const ripple = Math.sin(x * 4.8 + z * 3.4) * 0.014;
    return edgeDrop + bodyMound + ripple;
  }

  // SCULPTED SOFTLY CONTOURED STITCHED PATCHWORK QUILT (strictly above mattress top `0.89`, ZERO Z-fighting!)
  const qGeo = new THREE.BoxGeometry(2.14, 0.20, 2.08, 16, 2, 16);
  const qPos = qGeo.attributes.position;
  for (let i = 0; i < qPos.count; i++) {
    const x = qPos.getX(i), y = qPos.getY(i), z = qPos.getZ(i);
    if (y > 0) qPos.setY(i, y + quiltSurfaceOffset(x, z));
  }
  qGeo.computeVertexNormals();
  const quiltMat = new THREE.MeshStandardMaterial({ map: createPatchworkQuiltTex(), roughness: 0.92, metalness: 0.0 });
  const quilt = new THREE.Mesh(qGeo, quiltMat);
  quilt.position.set(0, 1.00, 0.38); quilt.castShadow = true; quilt.receiveShadow = true;

  // Soft cream turned-down linen top sheet fold + Conforming Knitted Ochre Throw Blanket (`+0.032u` strictly ABOVE quilt!)
  const quiltFold = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 1.88, 8, 12), creamClothMat);
  quiltFold.rotation.z = Math.PI / 2; quiltFold.position.set(0, 1.15, -0.60);

  const tbGeo = new THREE.BoxGeometry(2.18, 0.06, 0.56, 16, 2, 6);
  const tbPos = tbGeo.attributes.position;
  for (let i = 0; i < tbPos.count; i++) {
    const x = tbPos.getX(i), y = tbPos.getY(i), zLocal = tbPos.getZ(i);
    const zQuilt = zLocal + 0.72; // Relative to quilt center (1.10 - 0.38 = 0.72)
    tbPos.setY(i, y + quiltSurfaceOffset(x, zQuilt));
  }
  tbGeo.computeVertexNormals();
  const throwBlanket = new THREE.Mesh(tbGeo, mats.makePlasterMat(0xd69648));
  throwBlanket.position.set(0, 1.145, 1.10); throwBlanket.castShadow = true;

  // TWO PLUMP STACKED INDENTED COTTON PILLOWS resting naturally against the carved headboard!
  const pillowGeo = sculptOrganicGeo(new THREE.SphereGeometry(1.0, 22, 16), 0.035, 701); pillowGeo.computeVertexNormals();
  const pillowBack = new THREE.Mesh(pillowGeo, mats.makePlasterMat(0xebe3d4));
  pillowBack.scale.set(0.84, 0.24, 0.44); pillowBack.position.set(0, 1.14, -1.24); pillowBack.rotation.x = 0.62; pillowBack.castShadow = true;
  const pillowFront = new THREE.Mesh(pillowGeo, creamClothMat);
  pillowFront.scale.set(0.76, 0.22, 0.42); pillowFront.position.set(0, 1.02, -0.96); pillowFront.rotation.x = 0.24; pillowFront.castShadow = true;
  bed.add(mattress, quilt, quiltFold, throwBlanket, pillowBack, pillowFront);
  root.add(bed);

  // Carved Wooden Blanket Chest at Foot of Bed + Folded Spare Quilt + Cozy Leather Slippers on Rug!
  const chest = new THREE.Group(); chest.position.set(-1.72, 0, 0.62);
  const chBody = new THREE.Mesh(boxC(1.62, 0.54, 0.62, 0.035), walnutMat); chBody.position.y = 0.29; chBody.castShadow = true;
  const chLid = new THREE.Mesh(boxC(1.70, 0.12, 0.68, 0.04), darkWalnut); chLid.position.y = 0.60;
  const chQuilt = new THREE.Mesh(boxC(0.76, 0.18, 0.48, 0.05), mats.makePlasterMat(0x3a6f82)); chQuilt.position.set(-0.34, 0.74, 0); chQuilt.rotation.y = 0.08;
  for (const bx of [-0.54, 0.54]) {
    const strap = new THREE.Mesh(boxC(0.08, 0.60, 0.66, 0.01), brassMat); strap.position.set(bx, 0.34, 0); chest.add(strap);
  }
  chest.add(chBody, chLid, chQuilt); root.add(chest);

  // Pair of Cozy Leather Bedside Slippers neatly tucked by the bedside rug!
  const slipMat = mats.makePlasterMat(0x7c4628);
  for (let s = 0; s < 2; s++) {
    const sl = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.18, 6, 10), slipMat);
    sl.rotation.x = Math.PI / 2; sl.rotation.z = s === 0 ? 0.18 : -0.10;
    sl.scale.set(1.0, 1.0, 0.55); sl.position.set(-0.38 + s * 0.24, 0.08, -1.25 + s * 0.06);
    root.add(sl);
  }

  // -----------------------------------------------------------------------
  // RICH CARVED NIGHTSTAND (DOILY, LAVENDER PITCHER, VINTAGE BOOKS, LAMP & MEDICINE BOX!)
  // -----------------------------------------------------------------------
  const stand = new THREE.Group(); stand.position.set(0.38, 0, -2.65);
  for (const [lx, lz] of [[-0.44, -0.34], [0.44, -0.34], [-0.44, 0.34], [0.44, 0.34]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.026, 0.88, 8), darkWalnut); leg.position.set(lx, 0.44, lz); leg.castShadow = true; stand.add(leg);
  }
  const stCab = new THREE.Mesh(boxC(0.94, 0.40, 0.72, 0.03), walnutMat); stCab.position.y = 0.64; stCab.castShadow = true;
  const stShelf = new THREE.Mesh(boxC(0.86, 0.06, 0.64, 0.015), darkWalnut); stShelf.position.y = 0.22;
  const stTop = new THREE.Mesh(boxC(1.08, 0.08, 0.84, 0.025), darkWalnut); stTop.position.y = 0.88; stTop.castShadow = true; stTop.receiveShadow = true;
  // Lace doily cloth under bedside lamp!
  const doily = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.008, 16), creamClothMat); doily.position.set(0.14, 0.925, -0.06);
  const drawer = new THREE.Mesh(boxC(0.80, 0.28, 0.05, 0.015), darkWalnut); drawer.position.set(0, 0.64, 0.36);
  const pull = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.012, 6, 12, Math.PI), brassMat); pull.rotation.z = Math.PI; pull.position.set(0, 0.64, 0.40);
  // Stack of 3 Hand-Bound Vintage Books resting on lower nightstand shelf!
  for (let b = 0; b < 3; b++) {
    const bk = new THREE.Mesh(boxC(0.36, 0.07, 0.26, 0.01), mats.makePlasterMat([0x8c3426, 0x2a546e, 0xc2923c][b]));
    bk.position.set(-0.14, 0.28 + b * 0.072, 0.04); bk.rotation.y = (b - 1) * 0.14; stand.add(bk);
  }
  stand.add(stCab, stShelf, stTop, doily, drawer, pull);

  // Glowing Ceramic Bedside Reading Lamp + Chipped Enamel Pitcher w/ Dried Lavender!
  const lampCeramic = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.01, 0), new THREE.Vector2(0.11, 0), new THREE.Vector2(0.14, 0.12),
    new THREE.Vector2(0.09, 0.24), new THREE.Vector2(0.04, 0.32),
  ], 16), new THREE.MeshStandardMaterial({ color: 0x2c6880, roughness: 0.26, metalness: 0.1 }));
  lampCeramic.position.set(0.30, 0.92, -0.16);
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.22, 0.26, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0xffc66e, emissiveIntensity: 0.65, roughness: 0.88, side: THREE.DoubleSide }));
  lampShade.position.set(0.30, 1.32, -0.16);
  const pitcher = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 0.20, 10), creamClothMat); pitcher.position.set(-0.32, 1.02, -0.18);
  const lavMat = mats.makePlasterMat(0x7c5ca0);
  for (let l = -1; l <= 1; l++) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, 0.22, 5), lavMat);
    stem.position.set(-0.32 + l * 0.03, 1.18, -0.18); stem.rotation.z = l * 0.22; stand.add(stem);
  }
  stand.add(lampCeramic, lampShade, pitcher);

  // Ceramic Herbal Tea Tin + Amber Apothecary Bottle + Water Glass!
  const teaTex = makeSignTexture('HERBAL TEA', { width: 320, height: 180, bgHex: '#f7f4ec', borderHex: '#257c5e', textHex: '#1b4e3c', fontSize: 44 });
  const teaBox = new THREE.Mesh(boxC(0.32, 0.20, 0.20, 0.018), new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.75 }));
  teaBox.position.set(-0.18, 1.02, 0.16); teaBox.rotation.y = 0.22;
  const teaLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.16), new THREE.MeshStandardMaterial({ map: teaTex, roughness: 0.65 }));
  teaLabel.position.set(-0.16, 1.02, 0.265); teaLabel.rotation.y = 0.22;
  const amberBottle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.060, 0.22, 12), new THREE.MeshStandardMaterial({ color: 0x8b4416, roughness: 0.18, metalness: 0.15 }));
  amberBottle.position.set(0.08, 1.03, 0.18);
  const bottleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.06, 10), creamClothMat); bottleCap.position.set(0.08, 1.16, 0.18);
  const waterGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.042, 0.15, 12), new THREE.MeshPhysicalMaterial({ color: 0xd8f2ff, roughness: 0.08, transparent: true, opacity: 0.72 }));
  waterGlass.position.set(-0.36, 1.00, 0.04);
  stand.add(teaBox, teaLabel, amberBottle, bottleCap, waterGlass);
  root.add(stand);

  // -----------------------------------------------------------------------
  // RICH WALL DECOR: SEASCAPE ARTWORK, SHAKER PEG RAIL W/ STRAW HAT & COAT, BOOKSHELF, CLOCK, BASKET & FRINGED RUG!
  // -----------------------------------------------------------------------
  // Framed Coastal Seascape mounted cleanly left of bed headboard (`x = -3.62`)!
  const frameBack = new THREE.Mesh(boxC(1.56, 1.18, 0.08, 0.025), darkWalnut); frameBack.position.set(-3.62, 3.04, -D * 0.5 + 0.28);
  const frameTrim = new THREE.Mesh(boxC(1.40, 1.02, 0.04, 0.015), brassMat); frameTrim.position.set(-3.62, 3.04, -D * 0.5 + 0.31);
  const frameArt = new THREE.Mesh(new THREE.PlaneGeometry(1.30, 0.92), new THREE.MeshStandardMaterial({ map: createRichCoastalPaintingTex(), roughness: 0.62 }));
  frameArt.position.set(-3.62, 3.04, -D * 0.5 + 0.335);
  root.add(frameBack, frameTrim, frameArt);

  // Wall-Mounted Wooden Bookshelf on Left Wall (Books, Brass Mantle Clock & Trailing Potted Herb!)
  const wShelf = new THREE.Mesh(boxC(0.44, 0.08, 2.35, 0.02), walnutMat); wShelf.position.set(-W * 0.5 + 0.40, 2.68, -0.8); root.add(wShelf);
  for (const bz of [-1.7, 0.1]) {
    const brk = new THREE.Mesh(boxC(0.32, 0.28, 0.08, 0.015), darkWalnut); brk.position.set(-W * 0.5 + 0.32, 2.50, bz); root.add(brk);
  }
  const bkCols = [0x9e3a2c, 0x2c5672, 0xd8a03c, 0x4b7444, 0x7a4832, 0x3b4d68];
  for (let i = 0; i < 6; i++) {
    const bk = new THREE.Mesh(boxC(0.28, 0.36 + (i % 3) * 0.06, 0.09, 0.012), mats.makePlasterMat(bkCols[i]));
    bk.position.set(-W * 0.5 + 0.42, 2.88, -1.75 + i * 0.13); root.add(bk);
  }
  // Small Brass Mantle Clock on wall shelf!
  const bClk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.08, 16), brassMat); bClk.rotation.z = Math.PI / 2; bClk.position.set(-W * 0.5 + 0.44, 2.88, -0.68);
  const bClkF = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), new THREE.MeshStandardMaterial({ map: createClockDialTex(false), roughness: 0.3 })); bClkF.rotation.y = Math.PI / 2; bClkF.position.set(-W * 0.5 + 0.49, 2.88, -0.68);
  root.add(bClk, bClkF);
  const shelfPlant = createLeafyPlanterShrub(mats, { potType: 'terracotta', flowerHex: 0xf4b642, leafCount: 22, scale: 0.56, seed: 745 });
  shelfPlant.position.set(-W * 0.5 + 0.42, 2.72, -0.05); root.add(shelfPlant);

  // Wooden Shaker Peg Rail on Left Wall holding a Coastal Straw Sunhat & Hung Work Coat!
  const pegRail = new THREE.Mesh(boxC(0.08, 0.14, 1.85, 0.015), walnutMat); pegRail.position.set(-W * 0.5 + 0.22, 1.92, 1.35); root.add(pegRail);
  for (let p = 0; p < 4; p++) {
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 6), darkWalnut);
    peg.rotation.z = Math.PI / 2; peg.position.set(-W * 0.5 + 0.30, 1.92, 0.72 + p * 0.42); root.add(peg);
  }
  const hatMat = mats.makePlasterMat(0xe2c484);
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.03, 16), hatMat); hatBrim.rotation.z = Math.PI / 2; hatBrim.position.set(-W * 0.5 + 0.36, 1.88, 0.72);
  const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.16, 14), hatMat); hatCrown.rotation.z = Math.PI / 2; hatCrown.position.set(-W * 0.5 + 0.44, 1.88, 0.72);
  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.195, 0.04, 14), mats.makePlasterMat(0x285a74)); hatBand.rotation.z = Math.PI / 2; hatBand.position.set(-W * 0.5 + 0.39, 1.88, 0.72);
  // Hung linen jacket hanging naturally on peg 3
  const hungCoat = new THREE.Mesh(boxC(0.16, 0.92, 0.48, 0.05), mats.makePlasterMat(0x4b6376)); hungCoat.position.set(-W * 0.5 + 0.38, 1.44, 1.56);
  root.add(hatBrim, hatCrown, hatBand, hungCoat);

  // Woven Seagrass Blanket Basket + Wooden Plant Stool w/ Trailing Leafy Plant near window corner!
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.30, 0.56, 16), mats.makePlasterMat(0xc49c60)); basket.position.set(1.92, 0.28, -3.52); basket.castShadow = true;
  const bBlanket = new THREE.Mesh(sculptOrganicGeo(new THREE.SphereGeometry(0.32, 14, 10), 0.04, 782), mats.makePlasterMat(0xe8d8be)); bBlanket.scale.set(1.0, 0.65, 1.0); bBlanket.position.set(1.92, 0.58, -3.52);
  root.add(basket, bBlanket);

  // Moved cleanly inward away from corner walls (`x=-3.52, z=-2.88` -> ZERO leaf-into-wall intersection!)
  const pStool = new THREE.Group(); pStool.position.set(-3.52, 0, -2.88);
  const stSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.07, 14), walnutMat); stSeat.position.y = 0.58;
  for (let l = 0; l < 3; l++) {
    const a = (l / 3) * Math.PI * 2;
    const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.60, 7), darkWalnut);
    lg.position.set(Math.cos(a) * 0.19, 0.29, Math.sin(a) * 0.19); lg.rotation.set(Math.sin(a) * 0.14, 0, -Math.cos(a) * 0.14); pStool.add(lg);
  }
  const stoolPlant = createLeafyPlanterShrub(mats, { potType: 'terracotta', flowerHex: 0xe64e62, leafCount: 24, scale: 0.64, seed: 760 });
  stoolPlant.position.y = 0.62; pStool.add(stSeat, stoolPlant); root.add(pStool);

  // Oval Braided-Rope Coastal Mirror on Back Wall right of Window (`x = 2.65, y = 2.75`)!
  const mirGroup = new THREE.Group(); mirGroup.position.set(2.65, 2.78, -D * 0.5 + 0.30);
  const mirRope = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.065, 10, 24), mats.makePlasterMat(0xc8aa74)); mirRope.scale.set(0.76, 1.05, 1.0);
  const mirGlass = new THREE.Mesh(new THREE.CircleGeometry(0.52, 24), new THREE.MeshStandardMaterial({ color: 0xcbe4f2, roughness: 0.10, metalness: 0.72 })); mirGlass.scale.set(0.76, 1.05, 1.0);
  mirGroup.add(mirRope, mirGlass); root.add(mirGroup);

  // Intricate Patterned Woven Coastal Rug + 3D Fringe Tassels (`0.036u`, ZERO Z-fighting!)
  const rugC = document.createElement('canvas'); rugC.width = 512; rugC.height = 384;
  const rctx = rugC.getContext('2d');
  rctx.fillStyle = '#9e4432'; rctx.fillRect(0, 0, 512, 384);
  rctx.strokeStyle = '#ece0c6'; rctx.lineWidth = 16; rctx.strokeRect(20, 20, 472, 344);
  rctx.fillStyle = '#264e66'; rctx.fillRect(52, 52, 408, 280);
  rctx.strokeStyle = '#dfb054'; rctx.lineWidth = 6;
  for (let i = 0; i < 4; i++) rctx.strokeRect(84 + i * 24, 80 + i * 18, 344 - i * 48, 224 - i * 36);
  // Central coastal geometric medallion
  rctx.fillStyle = '#c45b3e'; rctx.beginPath(); rctx.moveTo(256, 118); rctx.lineTo(342, 192); rctx.lineTo(256, 266); rctx.lineTo(170, 192); rctx.closePath(); rctx.fill();
  rctx.strokeStyle = '#f5e8cc'; rctx.lineWidth = 5; rctx.stroke();
  const rugTex = new THREE.CanvasTexture(rugC); rugTex.colorSpace = THREE.SRGBColorSpace;
  // Standard BoxGeometry guarantees exact [0..1] top-face UVs so the full coastal medallion rug fills 100% of the rug!
  const rug = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.036, 2.9), new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.92 }));
  rug.position.set(0.35, 0.018, 0.65); rug.receiveShadow = true; root.add(rug);
  for (const sx of [-2.06, 2.06]) {
    for (let t = -1.25; t <= 1.26; t += 0.22) {
      const tas = new THREE.Mesh(boxC(0.14, 0.018, 0.04, 0.004), creamClothMat);
      tas.position.set(0.35 + sx, 0.012, 0.65 + t); root.add(tas);
    }
  }

  // Spindle-Back Coastal Wooden Chair with Cushioned Seat (`x = 2.95, z = -1.95`)
  const chair = new THREE.Group(); chair.position.set(2.95, 0, -1.95); chair.rotation.y = -0.45;
  const cSeat = new THREE.Mesh(boxC(0.74, 0.08, 0.72, 0.025), walnutMat); cSeat.position.y = 0.54;
  const cCush = new THREE.Mesh(boxC(0.64, 0.07, 0.62, 0.03), mats.makePlasterMat(0xd69648)); cCush.position.y = 0.60;
  const cTopRail = new THREE.Mesh(boxC(0.74, 0.12, 0.09, 0.02), darkWalnut); cTopRail.position.set(0, 1.32, -0.32);
  for (const [lx, lz] of [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.54, 8), darkWalnut); leg.position.set(lx, 0.27, lz); chair.add(leg);
  }
  for (let sp = -2; sp <= 2; sp++) {
    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.74, 6), walnutMat); spindle.position.set(sp * 0.14, 0.92, -0.32); chair.add(spindle);
  }
  chair.add(cSeat, cCush, cTopRail); root.add(chair);

  // Carved Paneled Bedroom Door on Right Wall
  const bDoor = new THREE.Mesh(boxC(0.16, 3.15, 1.65, 0.03), darkWalnut); bDoor.position.set(W * 0.5 - 0.18, 1.575, 1.45);
  const dKnob = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), brassMat); dKnob.position.set(W * 0.5 - 0.30, 1.44, 0.88);
  root.add(bDoor, dKnob);

  // Warm Morning Sunlight Point Pool streaming through the open coastal window!
  const sunBounce = new THREE.PointLight(0xffcb78, 18.0, 14.0, 2); sunBounce.position.set(-0.4, 2.8, -2.5);
  const lampPt = new THREE.PointLight(0xffb85c, 5.5, 6.5, 2); lampPt.position.set(0.66, 1.45, -2.75);
  root.add(sunBounce, lampPt);

  return {
    root,
    bedTopY: 0.96,
    bedCenter: new THREE.Vector3(-1.72, 0.96, -1.55),
    medicinePos: new THREE.Vector3(0.38, 1.05, -2.65),
    update(t) {
      extIsland.update(t);
      const bx = 2.6 + Math.sin(t * 0.25) * 1.4, bz = -21.5;
      const byaw = 1.35 + Math.sin(t * 0.4) * 0.05;
      extBoat.update(t, bx, bz, byaw, extOceanY + 0.08);
      extOcean.update(t, { x: bx, z: bz, yaw: byaw, halfBeam: 0.78, halfLength: 1.95 });
      for (const eg of extGulls) {
        eg.gull.root.position.set(-5.0 + ((t * 1.8 + eg.phase * 2.0) % 12.0), eg.y + Math.sin(t * 1.6 + eg.phase) * 0.35, eg.z);
        eg.gull.root.rotation.y = Math.PI * 0.48;
        eg.gull.flap(t, eg.phase);
      }
    },
  };
}
