/**
 * bespokePropsKit.js — OPTIONAL REFERENCE (Mediterranean Coastal Village & Workshop Craft Kit)
 * ⚠️ DO NOT import into unrelated biomes (Desert, Snow, Canyon, Sci-Fi). Study the beveling & recessed-detail technique!
 */

import * as THREE from 'three';
import {
  createChamferedBlockGeo as _rawChamfered,
  sculptOrganicGeo,
  seededRand,
} from '../../core/tactileDioramaKit.js';
import { createSculptedFlowerBox3D } from '../../core/sculptedTrees3D.js';
import { makeArabicSignTexture } from '../../core/signTextureKit.js';

export function boxC(w, h, d, bevel = 0.035) {
  const g = _rawChamfered(w, h, d, bevel);
  g.translate(0, -h * 0.5, 0);
  return g;
}

// =========================================================================
// 1. RICH PROCEDURAL TEXTURES (WINDOW GLOW, BLUEPRINT, SHIP CLOCK, QUILT)
// =========================================================================
export function createWindowGlowTex(seed = 1, warmHex = '#ffd88c') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 384;
  const ctx = c.getContext('2d');
  const rng = seededRand(seed);
  const g = ctx.createLinearGradient(0, 0, 0, 384);
  g.addColorStop(0, '#9e5620');
  g.addColorStop(0.28, warmHex);
  g.addColorStop(0.78, '#ffe9b2');
  g.addColorStop(1, '#b86e2a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 384);

  // Soft interior room depth + tied-back curtains + warm pendant lamp halo
  ctx.fillStyle = 'rgba(72, 36, 18, 0.42)';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(86, 0); ctx.quadraticCurveTo(48, 140, 14, 240); ctx.lineTo(44, 384); ctx.lineTo(0, 384); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(256, 0); ctx.lineTo(170, 0); ctx.quadraticCurveTo(208, 140, 242, 240); ctx.lineTo(212, 384); ctx.lineTo(256, 384); ctx.closePath(); ctx.fill();

  const lx = 108 + rng() * 40;
  const lg = ctx.createRadialGradient(lx, 124, 6, lx, 124, 96);
  lg.addColorStop(0, 'rgba(255,252,232,0.95)');
  lg.addColorStop(0.45, 'rgba(255,214,126,0.42)');
  lg.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = lg; ctx.fillRect(0, 0, 256, 384);

  // Subtle shelf/books silhouette at bottom pane
  ctx.fillStyle = 'rgba(62, 36, 20, 0.25)';
  ctx.fillRect(58, 305, 140, 79);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBoatBlueprintTex() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 384;
  const ctx = c.getContext('2d');
  // Rich aged Prussian maritime blueprint paper
  const g = ctx.createLinearGradient(0, 0, 512, 384);
  g.addColorStop(0, '#18426e'); g.addColorStop(1, '#123254');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 384);
  // Subtle drafting grid
  ctx.strokeStyle = 'rgba(180, 224, 255, 0.14)'; ctx.lineWidth = 1;
  for (let x = 24; x < 512; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 384); ctx.stroke(); }
  for (let y = 24; y < 384; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke(); }
  // Double technical border
  ctx.strokeStyle = 'rgba(225, 244, 255, 0.82)'; ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, 480, 352);
  ctx.lineWidth = 1.2; ctx.strokeRect(24, 24, 464, 336);
  // Side-profile wooden fishing boat hull lines + keel + mast + rudder!
  ctx.strokeStyle = '#eef8ff'; ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(64, 152); ctx.quadraticCurveTo(210, 174, 360, 146);
  ctx.lineTo(344, 218); ctx.quadraticCurveTo(210, 236, 94, 214); ctx.closePath();
  ctx.stroke();
  // Rib vertical frame lines inside hull
  ctx.lineWidth = 1.4;
  for (let rx = 110; rx <= 320; rx += 30) {
    ctx.beginPath(); ctx.moveTo(rx, 156); ctx.lineTo(rx - 4, 220); ctx.stroke();
  }
  // Mast & gaff sail outline
  ctx.lineWidth = 2.0;
  ctx.beginPath(); ctx.moveTo(206, 160); ctx.lineTo(206, 52); ctx.lineTo(306, 134); ctx.closePath(); ctx.stroke();
  // Cross-section midship rib diagram on right
  ctx.beginPath(); ctx.arc(416, 194, 46, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.arc(416, 194, 34, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(416, 132); ctx.lineTo(416, 254); ctx.stroke();
  // Title block bottom-right
  ctx.strokeRect(324, 294, 154, 58);
  ctx.fillStyle = '#dff3ff'; ctx.font = 'bold 16px monospace';
  ctx.fillText('HULL NO. 14', 342, 318);
  ctx.font = '12px monospace';
  ctx.fillText('SCALE 1:12  KEEL', 338, 338);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createClockDialTex(isGauge = false) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f6ecd6'; ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#2d241c'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(128, 128, 114, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.lineWidth = i % 3 === 0 ? 6 : 3;
    ctx.strokeStyle = isGauge && i >= 9 ? '#b82820' : '#261e16';
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
    ctx.lineTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106);
    ctx.stroke();
  }
  ctx.strokeStyle = isGauge ? '#b82820' : '#1c1814';
  ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(isGauge ? 186 : 162, isGauge ? 74 : 84); ctx.stroke();
  if (!isGauge) {
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128, 52); ctx.stroke();
  }
  ctx.fillStyle = '#b47e28'; ctx.beginPath(); ctx.arc(128, 128, 9, 0, Math.PI * 2); ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// =========================================================================
// 2. UNIVERSAL HIGH-CRAFT ARCHITECTURAL COMPONENTS (WINDOWS, DOORS, ROOFS)
// =========================================================================

/**
 * Deeply recessed 3D Coastal Window with carved stone sill, twin corbels, header cornice,
 * 3D crossed mullions, louvered slatted wooden shutters & optional leafy windowbox!
 * Applied to EVERY building in 360° -> ZERO flat sticker windows!
 */
export function createCraftedWindow(mats, {
  width = 1.48,
  height = 1.88,
  isNight = false,
  shutterHex = 0x2c5c74,
  trimHex = 0xcbbba0,
  frameHex = 0x4b301c,
  withShutters = true,
  withFlowerbox = false,
  flowerHex = 0xe44a5e,
  seed = 101,
} = {}) {
  const g = new THREE.Group();
  const trimMat = mats.makeStoneMat(trimHex);
  const frameMat = mats.makeTimberMat(frameHex);
  const shutterMat = mats.makeTimberMat(shutterHex);
  const ironMat = mats.makeWroughtIronMat(0x282c32);

  // Outer carved stone surround (hollow 4-piece frame so glass sits genuinely RECESSED!)
  const fThick = 0.14, fDepth = 0.22;
  const topJ = new THREE.Mesh(boxC(width + fThick * 2 + 0.14, 0.18, fDepth + 0.08, 0.03), trimMat);
  topJ.position.set(0, height * 0.5 + 0.08, fDepth * 0.5);
  const sill = new THREE.Mesh(boxC(width + fThick * 2 + 0.22, 0.16, fDepth + 0.22, 0.03), trimMat);
  sill.position.set(0, -height * 0.5 - 0.07, fDepth * 0.5 + 0.08);
  const jambL = new THREE.Mesh(boxC(fThick, height, fDepth, 0.025), trimMat);
  jambL.position.set(-(width * 0.5 + fThick * 0.5), 0, fDepth * 0.5);
  const jambR = new THREE.Mesh(boxC(fThick, height, fDepth, 0.025), trimMat);
  jambR.position.set( (width * 0.5 + fThick * 0.5), 0, fDepth * 0.5);
  g.add(topJ, sill, jambL, jambR);

  // Twin carved stone corbel brackets supporting the sill!
  for (const s of [-1, 1]) {
    const corbel = new THREE.Mesh(boxC(0.14, 0.20, 0.22, 0.025), trimMat);
    corbel.position.set(s * (width * 0.36), -height * 0.5 - 0.24, fDepth * 0.5 + 0.04);
    g.add(corbel);
  }

  // Warm illuminated interior glass recessed inside surround + true 3D crossed wooden mullions!
  const wTex = createWindowGlowTex(seed);
  const pane = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({
      map: wTex,
      emissive: 0xffc66c,
      emissiveMap: wTex,
      emissiveIntensity: isNight ? 1.42 : 0.48,
      roughness: 0.28,
    })
  );
  pane.position.set(0, 0, 0.07);
  const mulV = new THREE.Mesh(boxC(0.07, height, 0.09, 0.012), frameMat);
  mulV.position.set(0, 0, 0.14);
  const mulH1 = new THREE.Mesh(boxC(width, 0.07, 0.09, 0.012), frameMat);
  mulH1.position.set(0, height * 0.16, 0.14);
  const mulH2 = new THREE.Mesh(boxC(width, 0.06, 0.08, 0.012), frameMat);
  mulH2.position.set(0, -height * 0.18, 0.14);
  g.add(pane, mulV, mulH1, mulH2);

  // True 3D Louvered Slatted Wooden Shutters with Iron Hinges!
  if (withShutters) {
    const shW = Math.min(0.62, width * 0.44);
    const shH = height - 0.04;
    for (const s of [-1, 1]) {
      const shGrp = new THREE.Group();
      shGrp.position.set(s * (width * 0.5 + fThick + shW * 0.46), 0, fDepth + 0.02);
      shGrp.rotation.y = s * -0.22;
      const shBack = new THREE.Mesh(boxC(shW, shH, 0.06, 0.015), shutterMat);
      shGrp.add(shBack);
      // 6 sculpted horizontal louver slats catching raking light!
      const slats = 6;
      for (let k = 0; k < slats; k++) {
        const sy = -shH * 0.40 + (k / (slats - 1)) * (shH * 0.80);
        const slat = new THREE.Mesh(boxC(shW - 0.10, 0.09, 0.045, 0.008), shutterMat);
        slat.position.set(0, sy, 0.032);
        slat.rotation.x = 0.34;
        shGrp.add(slat);
      }
      // Twin forged iron shutter hinges
      for (const hy of [-shH * 0.34, shH * 0.34]) {
        const hinge = new THREE.Mesh(boxC(0.16, 0.055, 0.04, 0.006), ironMat);
        hinge.position.set(-s * (shW * 0.36), hy, 0.04);
        shGrp.add(hinge);
      }
      g.add(shGrp);
    }
  }

  // Optional V7.0 Sculpted 3D Terracotta Windowbox w/ 5-Petal Flowers (`sculptedTrees3D.js`, ZERO spheres!)
  if (withFlowerbox) {
    const fBox = createSculptedFlowerBox3D(mats, {
      width: width + 0.06,
      height: 0.28,
      depth: 0.32,
      flowerHex,
      seed: seed + 17,
    });
    fBox.position.set(0, -height * 0.5 - 0.22, fDepth + 0.14);
    g.add(fBox);
  }

  return g;
}

/**
 * High-Detail 3D Carved Doorway (stone steps, deep surround, recessed paneled leaf,
 * forged iron strap hinges, brass handle & ring knocker, glowing transom & wall lantern!)
 */
export function createCraftedDoor(mats, {
  width = 1.72,
  height = 3.22,
  isNight = false,
  doorHex = 0x5c3a22,
  trimHex = 0xc6b49a,
  withTransom = true,
  withStep = true,
  withLantern = true,
  doubleDoor = false,
} = {}) {
  const g = new THREE.Group();
  const doorMat = mats.makeTimberMat(doorHex);
  const darkPanelMat = mats.makeTimberMat(new THREE.Color(doorHex).multiplyScalar(0.78).getHex());
  const trimMat = mats.makeStoneMat(trimHex);
  const ironMat = mats.makeWroughtIronMat(0x282c32);
  const brassMat = mats.makeBrassMat(0xdca544);

  // Carved Stone Threshold Step
  if (withStep) {
    const st = new THREE.Mesh(boxC(width + 0.62, 0.16, 0.58, 0.03), trimMat);
    st.position.set(0, 0.08, 0.30); st.receiveShadow = true;
    g.add(st);
  }

  // Deep Carved Stone/Timber Door Surround (recessed behind leaf -> ZERO ERR-44 Z-fighting!)
  const fW = 0.20, fD = 0.22;
  const topH = withTransom ? height + 0.58 : height;
  const jL = new THREE.Mesh(boxC(fW, topH, fD, 0.03), trimMat); jL.position.set(-(width * 0.5 + fW * 0.5), topH * 0.5, fD * 0.5);
  const jR = new THREE.Mesh(boxC(fW, topH, fD, 0.03), trimMat); jR.position.set( (width * 0.5 + fW * 0.5), topH * 0.5, fD * 0.5);
  const lintel = new THREE.Mesh(boxC(width + fW * 2 + 0.22, 0.26, fD + 0.10, 0.04), trimMat);
  lintel.position.set(0, topH + 0.12, fD * 0.5 + 0.04);
  g.add(jL, jR, lintel);

  // Warm Glowing Transom Window above Door!
  if (withTransom) {
    const trBar = new THREE.Mesh(boxC(width + 0.08, 0.10, fD, 0.02), trimMat);
    trBar.position.set(0, height + 0.03, fD * 0.5);
    const trGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(width - 0.06, 0.44),
      new THREE.MeshStandardMaterial({ color: 0xffe4a4, emissive: 0xffb244, emissiveIntensity: isNight ? 1.55 : 0.48, roughness: 0.3 })
    );
    trGlass.position.set(0, height + 0.30, 0.10);
    g.add(trBar, trGlass);
    for (const mx of [-width * 0.22, width * 0.22]) {
      const m = new THREE.Mesh(boxC(0.055, 0.46, 0.08, 0.01), darkPanelMat);
      m.position.set(mx, height + 0.30, 0.14);
      g.add(m);
    }
  }

  // Carved Recessed Paneled Door Leaf (or Double Doors!) sitting cleanly at `z = 0.13`
  const leaf = new THREE.Mesh(boxC(width, height, 0.12, 0.025), doorMat);
  leaf.position.set(0, height * 0.5, 0.12); leaf.castShadow = true; leaf.receiveShadow = true;
  g.add(leaf);

  if (doubleDoor) {
    const seam = new THREE.Mesh(boxC(0.045, height - 0.08, 0.04, 0.008), darkPanelMat);
    seam.position.set(0, height * 0.5, 0.185);
    g.add(seam);
    for (const sx of [-1, 1]) {
      const cx = sx * (width * 0.25);
      for (const [py, ph] of [[height * 0.72, height * 0.36], [height * 0.28, height * 0.34]]) {
        const pan = new THREE.Mesh(boxC(width * 0.36, ph, 0.045, 0.012), darkPanelMat);
        pan.position.set(cx, py, 0.185);
        g.add(pan);
      }
      for (const hy of [height * 0.20, height * 0.80]) {
        const strap = new THREE.Mesh(boxC(width * 0.30, 0.09, 0.03, 0.006), ironMat);
        strap.position.set(sx * (width * 0.34), hy, 0.20);
        g.add(strap);
      }
      const pull = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 6, 12), ironMat);
      pull.position.set(sx * 0.16, height * 0.44, 0.22);
      g.add(pull);
    }
  } else {
    for (const [py, ph] of [[height * 0.72, height * 0.36], [height * 0.28, height * 0.34]]) {
      const pan = new THREE.Mesh(boxC(width * 0.68, ph, 0.045, 0.014), darkPanelMat);
      pan.position.set(0, py, 0.185);
      g.add(pan);
    }
    for (const hy of [height * 0.20, height * 0.80]) {
      const strap = new THREE.Mesh(boxC(width * 0.40, 0.085, 0.03, 0.006), ironMat);
      strap.position.set(-width * 0.29, hy, 0.20);
      g.add(strap);
    }
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), brassMat);
    knob.position.set(width * 0.34, height * 0.44, 0.22);
    const knocker = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 6, 12), brassMat);
    knocker.position.set(0, height * 0.58, 0.22);
    g.add(knob, knocker);
  }

  // Wall-mounted Wrought-Iron Coastal Lantern flanking the door!
  if (withLantern) {
    const lx = width * 0.5 + fW + 0.22, ly = height * 0.84;
    const arm = new THREE.Mesh(boxC(0.06, 0.06, 0.34, 0.01), ironMat); arm.position.set(lx, ly + 0.18, 0.17);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.14, 6), ironMat); cap.position.set(lx, ly + 0.12, 0.30);
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.08, 0.28, 6),
      new THREE.MeshStandardMaterial({ color: 0xffe4a0, emissive: 0xffac38, emissiveIntensity: isNight ? 2.4 : 0.95, roughness: 0.22 })
    );
    glass.position.set(lx, ly - 0.06, 0.30);
    g.add(arm, cap, glass);
  }

  return g;
}

/**
 * Curved Mediterranean Terracotta Barrel-Tile Roof with exposed carved timber rafters & ridge caps!
 */
export function addTiledPitchedRoof(parent, mats, {
  width,
  depth,
  baseY,
  peakH = 2.4,
  tileHex = 0xc25b3a,
  seed = 11,
} = {}) {
  const rng = seededRand(seed);
  const darkTimber = mats.makeTimberMat(0x4a2f1c);
  const tileMat = mats.makeTerracottaMat(0xffffff);
  const palette = [tileHex, 0xb24e30, 0xd4714a, 0xa0462c, 0xc7623e];

  const slopeLen = Math.hypot(depth * 0.5 + 0.78, peakH + 0.35);
  const slopeAng = Math.atan2(peakH, depth * 0.5);
  for (const sz of [-1, 1]) {
    const deck = new THREE.Mesh(boxC(width + 0.92, 0.20, slopeLen, 0.03), darkTimber);
    deck.position.set(0, baseY + peakH * 0.5 - 0.10, sz * (depth * 0.25 + 0.18));
    deck.rotation.x = sz * slopeAng;
    deck.castShadow = true; deck.receiveShadow = true;
    parent.add(deck);
  }
  // Exposed carved timber eave rafters along front & back overhang
  const numRaf = Math.max(6, Math.round(width * 0.9));
  for (let i = 0; i < numRaf; i++) {
    const rx = -(width * 0.46) + (i / (numRaf - 1)) * (width * 0.92);
    const raf = new THREE.Mesh(boxC(0.15, 0.17, 0.98, 0.02), darkTimber);
    raf.position.set(rx, baseY - 0.26, depth * 0.5 + 0.42);
    raf.rotation.x = slopeAng;
    parent.add(raf);
  }

  // Instanced curved terracotta barrel tiles + clay ridge cap row!
  const cols = Math.max(8, Math.round(width * 1.45));
  const rows = 5;
  const tileGeo = new THREE.CylinderGeometry(0.18, 0.21, 0.78, 7, 1, false, 0, Math.PI);
  tileGeo.rotateX(Math.PI / 2);
  const inst = new THREE.InstancedMesh(tileGeo, tileMat, cols * rows * 2);
  inst.castShadow = true; inst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  let idx = 0;
  for (const sz of [-1, 1]) {
    for (let c = 0; c < cols; c++) {
      const x = -((width + 0.65) * 0.5) + ((c + 0.5) / cols) * (width + 0.65);
      for (let r = 0; r < rows; r++) {
        const f = (r + 0.5) / rows;
        const z = sz * (0.24 + f * (depth * 0.5 + 0.55));
        const y = baseY + peakH - f * (peakH + 0.34) + 0.12;
        dummy.position.set(x, y, z);
        dummy.rotation.set(sz * slopeAng + (rng() - 0.5) * 0.04, (rng() - 0.5) * 0.04, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
        cTmp.setHex(palette[Math.floor(rng() * palette.length)]);
        inst.setColorAt(idx, cTmp);
        idx++;
      }
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  parent.add(inst);

  // Ridge cap cylinder running along peak
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, width + 0.85, 8, 1, false, 0, Math.PI), mats.makeTerracottaMat(tileHex));
  ridge.rotation.z = Math.PI / 2;
  ridge.position.set(0, baseY + peakH + 0.10, 0);
  parent.add(ridge);
}

/**
 * Adds stone plinth, alternating corner quoins, stringcourse floor cornice, copper downspout & Juliet balcony
 * so EVERY background/flanking/hillside building has the EXACT same studio-grade richness as hero shops!
 */
export function addArchitecturalTrimToBuilding(group, mats, {
  width,
  height,
  depth,
  plinthHex = 0x9c8f7d,
  trimHex = 0xc8b89e,
  withQuoins = true,
  withBalcony = false,
  balconyY = 5.35,
  withDownspout = true,
} = {}) {
  const fz = depth * 0.5;
  const plinthMat = mats.makeStoneMat(plinthHex);
  const trimMat = mats.makeStoneMat(trimHex);
  const copperMat = new THREE.MeshStandardMaterial({ color: 0x5c7c72, roughness: 0.48, metalness: 0.52 });
  const ironMat = mats.makeWroughtIronMat(0x282c32);

  // Ground Stone Plinth + Molded Cap
  const plinth = new THREE.Mesh(boxC(width + 0.24, 0.96, depth + 0.20, 0.045), plinthMat);
  plinth.position.y = 0.48; plinth.castShadow = true; plinth.receiveShadow = true;
  const pCap = new THREE.Mesh(boxC(width + 0.30, 0.12, depth + 0.26, 0.025), trimMat);
  pCap.position.y = 0.98;
  group.add(plinth, pCap);

  // Mid-height Stringcourse Cornice Band + Top Dentil Roof Cornice!
  const midBand = new THREE.Mesh(boxC(width + 0.24, 0.22, depth + 0.22, 0.03), trimMat);
  midBand.position.y = Math.min(height - 2.6, balconyY - 0.12);
  const topCornice = new THREE.Mesh(boxC(width + 0.38, 0.30, depth + 0.36, 0.04), trimMat);
  topCornice.position.y = height - 0.14;
  group.add(midBand, topCornice);

  // Alternating Carved Limestone Corner Quoins
  if (withQuoins) {
    const count = Math.floor((height - 1.5) / 1.12);
    for (let q = 0; q < count; q++) {
      for (const sx of [-1, 1]) {
        const qw = q % 2 === 0 ? 0.56 : 0.38;
        const quoin = new THREE.Mesh(boxC(qw, 0.56, 0.20, 0.025), trimMat);
        quoin.position.set(sx * (width * 0.5 - qw * 0.44), 1.42 + q * 1.10, fz + 0.04);
        group.add(quoin);
      }
    }
  }

  // Patinated Copper Rainwater Downspout Pipe tucked along one corner!
  if (withDownspout) {
    const pipeX = width * 0.5 - 0.14;
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, height - 0.4, 8), copperMat);
    pipe.position.set(pipeX, height * 0.5, fz + 0.12);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.36, 8), copperMat);
    spout.position.set(pipeX, 0.22, fz + 0.24); spout.rotation.x = 0.65;
    group.add(pipe, spout);
  }

  // Wrought-Iron Juliet Balcony with Stone Corbels & Vertical Balusters
  if (withBalcony && height > balconyY + 2.8) {
    const bw = Math.min(width * 0.56, 4.4);
    const slab = new THREE.Mesh(boxC(bw, 0.22, 1.05, 0.035), trimMat);
    slab.position.set(0, balconyY, fz + 0.52); slab.castShadow = true;
    const topR = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.10, 0.07, 0.07), ironMat);
    topR.position.set(0, balconyY + 0.88, fz + 0.98);
    group.add(slab, topR);
    for (const sx of [-bw * 0.36, bw * 0.36]) {
      const corb = new THREE.Mesh(boxC(0.24, 0.46, 0.72, 0.03), trimMat);
      corb.position.set(sx, balconyY - 0.30, fz + 0.36);
      group.add(corb);
    }
    for (let rx = -bw * 0.46; rx <= bw * 0.46 + 0.01; rx += 0.34) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.88, 6), ironMat);
      bar.position.set(rx, balconyY + 0.44, fz + 0.98);
      group.add(bar);
    }
  }
}

// =========================================================================
// 3. HANDCRAFTED STREET LIFE & TOWN SQUARE MONUMENTS
// =========================================================================

/**
 * Carved Octagonal Stone-Masonry Tree Well with mounded garden soil, moss stones & pebbles
 * (100% REPLACES ugly smooth bright-orange plastic cylinders!)
 */
export function createStoneTreeWell(mats, { radius = 0.82, seed = 404 } = {}) {
  const g = new THREE.Group();
  const rng = seededRand(seed);
  const stoneCols = [0x9e907b, 0x8f826f, 0xada08a, 0x847868];
  const soilMat = mats.makeStoneMat(0x3f2e1f, { roughness: 0.96 });
  const mossMat = mats.makeStoneMat(0x496136, { roughness: 0.92 });

  // 8 Individual Beveled Ashlar Stone Curb Blocks arranged in an Octagon!
  const sides = 8;
  const segLen = 2 * radius * Math.tan(Math.PI / sides) + 0.04;
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const block = new THREE.Mesh(boxC(segLen * 0.95, 0.44, 0.24, 0.03), mats.makeStoneMat(stoneCols[i % stoneCols.length]));
    block.position.set(Math.sin(a) * radius, 0.22, Math.cos(a) * radius);
    block.rotation.y = a;
    block.castShadow = true; block.receiveShadow = true;
    const cap = new THREE.Mesh(boxC(segLen * 1.02, 0.10, 0.30, 0.025), mats.makeStoneMat(0xb6a892));
    cap.position.set(Math.sin(a) * radius, 0.48, Math.cos(a) * radius);
    cap.rotation.y = a;
    cap.castShadow = true; cap.receiveShadow = true;
    g.add(block, cap);
  }
  // Stepped dark garden earth bed inside stone well (ERR-56 clean!)
  const soilBed = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.84, radius * 0.90, 0.30, 8), soilMat);
  soilBed.position.y = 0.22; soilBed.receiveShadow = true;
  const soilCrown = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.80, 0.10, 8), soilMat);
  soilCrown.position.y = 0.40; soilCrown.receiveShadow = true;
  g.add(soilBed, soilCrown);

  // Natural mossy beveled coastal border stones nestled on the soil
  for (let p = 0; p < 7; p++) {
    const pa = rng() * Math.PI * 2;
    const pd = 0.28 + rng() * (radius * 0.42);
    const pw = 0.14 + rng() * 0.08;
    const peb = new THREE.Mesh(boxC(pw, 0.08 + rng() * 0.04, pw * 0.82, 0.025), p % 2 === 0 ? mossMat : mats.makeStoneMat(0x887e72));
    peb.position.set(Math.cos(pa) * pd, 0.42, Math.sin(pa) * pd);
    peb.rotation.y = rng() * Math.PI;
    g.add(peb);
  }
  return g;
}

/**
 * Multi-Tier Carved Mediterranean Stone Town Fountain with rippled water, scalloped bowl & 4 arched water jets!
 */
export function createOrnateTownFountain(mats) {
  const g = new THREE.Group();
  const stoneWarm = mats.makePlasterMat(0xb8aa94);
  const stoneDark = mats.makePlasterMat(0x8e8372);
  const bronzeMat = mats.makeBrassMat(0xb88b3a);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x2b86a6,
    roughness: 0.12,
    metalness: 0.18,
    transmission: 0.25,
    transparent: true,
    opacity: 0.90,
  });
  const jetMat = new THREE.MeshStandardMaterial({
    color: 0xc2f0ff,
    emissive: 0x4ca8cc,
    emissiveIntensity: 0.28,
    roughness: 0.10,
    transparent: true,
    opacity: 0.78,
  });

  // 1. Stepped Stone Base Plinth + Octagonal Ashlar Outer Wall + Molded Seating Rim!
  const stepBase = new THREE.Mesh(new THREE.CylinderGeometry(1.94, 2.02, 0.16, 8), stoneDark);
  stepBase.position.y = 0.08; stepBase.receiveShadow = true;
  g.add(stepBase);

  const sides = 8, rWall = 1.62, segLen = 2 * rWall * Math.tan(Math.PI / sides);
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const panel = new THREE.Mesh(boxC(segLen * 0.94, 0.62, 0.24, 0.03), stoneWarm);
    panel.position.set(Math.sin(a) * rWall, 0.44, Math.cos(a) * rWall);
    panel.rotation.y = a; panel.castShadow = true; panel.receiveShadow = true;
    const coping = new THREE.Mesh(boxC(segLen * 1.05, 0.14, 0.36, 0.03), mats.makePlasterMat(0xcac0ac));
    coping.position.set(Math.sin(a) * rWall, 0.78, Math.cos(a) * rWall);
    coping.rotation.y = a; coping.castShadow = true; coping.receiveShadow = true;
    const pil = new THREE.Mesh(boxC(0.24, 0.72, 0.28, 0.03), stoneDark);
    const ca = a + Math.PI / sides;
    pil.position.set(Math.sin(ca) * (rWall + 0.06), 0.48, Math.cos(ca) * (rWall + 0.06));
    pil.rotation.y = ca;
    g.add(panel, coping, pil);
  }

  // 2. Shimmering Turquoise Water Surface + Concentric Splash Rings
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.48, 0.10, 20), waterMat);
  pool.position.y = 0.64;
  g.add(pool);
  const rippleMat = new THREE.MeshStandardMaterial({ color: 0xe2f8ff, roughness: 0.2, transparent: true, opacity: 0.55 });
  const ripples = [];
  for (let r = 0; r < 2; r++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68 + r * 0.34, 0.018, 6, 24), rippleMat);
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.70;
    g.add(ring);
    ripples.push(ring);
  }

  // 3. Sculpted LatheGeometry Fluted Stone Pedestal + Scalloped Upper Water Bowl! (BOTTOM -> TOP ERR-13!)
  const pedPts = [
    new THREE.Vector2(0.01, 0.00), new THREE.Vector2(0.56, 0.00), new THREE.Vector2(0.46, 0.22),
    new THREE.Vector2(0.32, 0.45), new THREE.Vector2(0.25, 0.82), new THREE.Vector2(0.34, 1.12),
    new THREE.Vector2(0.22, 1.24), new THREE.Vector2(0.76, 1.46), new THREE.Vector2(0.84, 1.56),
    new THREE.Vector2(0.74, 1.58), new THREE.Vector2(0.58, 1.42), new THREE.Vector2(0.20, 1.38),
    new THREE.Vector2(0.18, 1.92), new THREE.Vector2(0.26, 2.02), new THREE.Vector2(0.14, 2.16),
    new THREE.Vector2(0.01, 2.26),
  ];
  const ped = new THREE.Mesh(new THREE.LatheGeometry(pedPts, 16), stoneWarm);
  ped.position.y = 0.56; ped.castShadow = true; ped.receiveShadow = true;
  const upperPool = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.60, 0.06, 16), waterMat);
  upperPool.position.y = 2.06;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), bronzeMat);
  finial.scale.set(0.85, 1.35, 0.85); finial.position.y = 2.86;
  g.add(ped, upperPool, finial);

  // 4. Four Bronze Spouts + Arched Translucent Falling Water Streams!
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.24, 8), bronzeMat);
    spout.position.set(Math.cos(a) * 0.22, 2.48, Math.sin(a) * 0.22);
    spout.rotation.z = -Math.cos(a) * 1.1; spout.rotation.x = Math.sin(a) * 1.1;
    // Upper arc from spire spout into upper bowl
    const arc1 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.28, 2.50, Math.sin(a) * 0.28),
      new THREE.Vector3(Math.cos(a) * 0.46, 2.44, Math.sin(a) * 0.46),
      new THREE.Vector3(Math.cos(a) * 0.56, 2.08, Math.sin(a) * 0.56),
    ]);
    // Lower cascade overflowing from upper bowl lip into main basin!
    const arc2 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.78, 2.10, Math.sin(a) * 0.78),
      new THREE.Vector3(Math.cos(a) * 1.02, 1.65, Math.sin(a) * 1.02),
      new THREE.Vector3(Math.cos(a) * 1.12, 0.70, Math.sin(a) * 1.12),
    ]);
    g.add(
      spout,
      new THREE.Mesh(new THREE.TubeGeometry(arc1, 10, 0.024, 6, false), jetMat),
      new THREE.Mesh(new THREE.TubeGeometry(arc2, 12, 0.030, 6, false), jetMat)
    );
  }

  return {
    root: g,
    update(t) {
      ripples.forEach((rk, i) => {
        const s = 0.85 + ((t * 0.55 + i * 0.5) % 1.0) * 0.42;
        rk.scale.set(s, s, 1);
      });
    },
  };
}

/**
 * Handcrafted Wrought-Iron & Slatted Wood Street Bench with scrolled armrests!
 */
export function createCraftedStreetBench(mats, { woodHex = 0x6f4728, ironHex = 0x263230 } = {}) {
  const g = new THREE.Group();
  const woodMat = mats.makePlasterMat(woodHex);
  const ironMat = mats.makeWroughtIronMat(ironHex);
  const brassMat = mats.makeBrassMat(0xdca644);

  // Contoured slatted wooden seat (4 slats) & backrest (3 slats)
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(boxC(1.92, 0.05, 0.11, 0.012), woodMat);
    slat.position.set(0, 0.46 + (i === 0 ? 0.015 : 0), -0.18 + i * 0.13);
    slat.castShadow = true; slat.receiveShadow = true;
    g.add(slat);
  }
  for (let i = 0; i < 3; i++) {
    const bSlat = new THREE.Mesh(boxC(1.92, 0.11, 0.045, 0.012), woodMat);
    bSlat.position.set(0, 0.68 + i * 0.15, -0.27 - i * 0.03);
    bSlat.rotation.x = -0.18; bSlat.castShadow = true;
    g.add(bSlat);
  }
  // Ornate Wrought-Iron Side Frames, Legs & Curved Scroll Armrests!
  for (const sx of [-0.84, 0.84]) {
    const legF = new THREE.Mesh(boxC(0.06, 0.46, 0.06, 0.01), ironMat); legF.position.set(sx, 0.23,  0.19);
    const legB = new THREE.Mesh(boxC(0.06, 0.96, 0.06, 0.01), ironMat); legB.position.set(sx, 0.48, -0.24); legB.rotation.x = -0.10;
    const arm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, 0.46, 0.22),
      new THREE.Vector3(sx, 0.68, 0.20),
      new THREE.Vector3(sx, 0.70, -0.04),
      new THREE.Vector3(sx, 0.68, -0.24),
    ]), 10, 0.026, 6, false), ironMat);
    const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 12), ironMat);
    scroll.rotation.y = Math.PI / 2; scroll.position.set(sx, 0.32, 0.0);
    g.add(legF, legB, arm, scroll);
  }
  // Brass rivets on seat slats
  for (const sx of [-0.84, 0.84]) {
    const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 5), brassMat);
    bolt.position.set(sx, 0.495, 0.16); g.add(bolt);
  }
  return g;
}

/**
 * Vintage Coastal Bicycle with spoked wheels, handlebars, leather seat & front wicker basket of baguettes/flowers!
 */
export function createCoastalBicycle(mats, { frameHex = 0x2e6f7e } = {}) {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: frameHex, roughness: 0.38, metalness: 0.42 });
  const tireMat = mats.makeWroughtIronMat(0x222428);
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd2da, metalness: 0.85, roughness: 0.24 });
  const leatherMat = mats.makePlasterMat(0x6e3d20);
  const basketMat = mats.makePlasterMat(0xc49552);

  // Two spoked wheels (radius = 0.34)
  for (const wx of [-0.54, 0.54]) {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.036, 8, 22), tireMat);
    tire.position.set(wx, 0.36, 0); tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.014, 6, 20), chromeMat);
    rim.position.set(wx, 0.36, 0);
    g.add(tire, rim);
    for (let s = 0; s < 6; s++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.60, 4), chromeMat);
      spoke.position.set(wx, 0.36, 0); spoke.rotation.z = (s / 6) * Math.PI;
      g.add(spoke);
    }
  }
  // Tubular Diamond Frame
  function tube(a, b, r = 0.022, mat = frameMat) {
    const p1 = new THREE.Vector3(...a), p2 = new THREE.Vector3(...b);
    const len = p1.distanceTo(p2);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 7), mat);
    m.position.copy(p1).add(p2).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
    g.add(m);
  }
  tube([-0.54, 0.36, 0], [-0.10, 0.38, 0]);
  tube([-0.54, 0.36, 0], [-0.22, 0.82, 0]);
  tube([-0.10, 0.38, 0], [-0.22, 0.82, 0]);
  tube([-0.10, 0.38, 0], [ 0.36, 0.86, 0]);
  tube([-0.22, 0.82, 0], [ 0.36, 0.86, 0]);
  tube([ 0.54, 0.36, 0], [ 0.34, 1.02, 0]); // Fork & stem
  // Handlebars & Saddle
  tube([0.34, 1.02, -0.26], [0.34, 1.02, 0.26], 0.018, chromeMat);
  const saddle = new THREE.Mesh(boxC(0.24, 0.07, 0.14, 0.025), leatherMat);
  saddle.position.set(-0.24, 0.90, 0);
  g.add(saddle);

  // Front Wicker Basket with two crusty baguettes & blossoms!
  const bsk = new THREE.Mesh(boxC(0.26, 0.24, 0.34, 0.03), basketMat);
  bsk.position.set(0.52, 0.88, 0); bsk.castShadow = true;
  const bag1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.28, 5, 8), mats.makeTerracottaMat(0xd68834));
  bag1.position.set(0.54, 1.06, -0.06); bag1.rotation.z = -0.35;
  const bag2 = bag1.clone(); bag2.position.set(0.50, 1.08, 0.06); bag2.rotation.z = -0.22;
  g.add(bsk, bag1, bag2);
  return g;
}

/**
 * Hinged Wooden A-Frame Chalkboard Menu Sign with crisp Arabic text!
 */
export function createChalkboardAFrame(mats, title = 'خبز طازج', subText = 'يومياً عند الفجر') {
  const g = new THREE.Group();
  const woodMat = mats.makePlasterMat(0x5c3c22);
  const tex = makeArabicSignTexture(title, {
    subText, width: 320, height: 380,
    bgHex: '#242b2e', borderHex: '#c8b48c', textHex: '#f5f2e8', subHex: '#e8c474',
    fontSize: 56, subFontSize: 28,
  });
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(0, 0.56, s * 0.18); leg.rotation.x = s * -0.22;
    const frame = new THREE.Mesh(boxC(0.76, 1.14, 0.06, 0.015), woodMat); frame.castShadow = true;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.86), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.90 }));
    board.position.set(0, 0.05, s * 0.036);
    if (s < 0) board.rotation.y = Math.PI;
    leg.add(frame, board);
    g.add(leg);
  }
  return g;
}

/**
 * Mediterranean Terracotta Amphorae / Ceramic Water Jugs cluster!
 */
export function createAmphoraCluster(mats, seed = 212) {
  const g = new THREE.Group();
  const clay1 = mats.makeTerracottaMat(0xbc6444);
  const clay2 = mats.makePlasterMat(0xcbb292);
  const pts = [
    new THREE.Vector2(0.01, 0.00), new THREE.Vector2(0.14, 0.00), new THREE.Vector2(0.24, 0.24),
    new THREE.Vector2(0.22, 0.44), new THREE.Vector2(0.10, 0.62), new THREE.Vector2(0.13, 0.74),
    new THREE.Vector2(0.10, 0.76),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  for (const [ax, az, sc, mat] of [[0, 0, 1.0, clay1], [0.34, 0.16, 0.74, clay2]]) {
    const jug = new THREE.Group();
    jug.position.set(ax, 0, az); jug.scale.setScalar(sc);
    const body = new THREE.Mesh(geo, mat); body.castShadow = true; jug.add(body);
    for (const s of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.10, 0.022, 6, 10, Math.PI), mat);
      h.rotation.z = s * -Math.PI / 2; h.position.set(s * 0.16, 0.54, 0);
      jug.add(h);
    }
    g.add(jug);
  }
  return g;
}

/**
 * Authentic Red-and-White Canvas-Strapped Maritime Lifebuoy with Looped Perimeter Grab Rope!
 */
export function createStrappedLifebuoy(mats, scale = 1.0) {
  const g = new THREE.Group();
  const redMat = mats.makeTerracottaMat(0xc8382c);
  const whiteMat = mats.makePlasterMat(0xf4eee0);
  const ropeMat = mats.makePlasterMat(0xc8aa74);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.125, 12, 24), redMat);
  ring.castShadow = true;
  g.add(ring);

  // 4 Crisp White Canvas Band Straps around the torus
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.132, 0.16, 12), whiteMat);
    strap.position.set(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0);
    strap.rotation.z = a;
    g.add(strap);
  }
  // Looped braided perimeter grab rope festooned between the 4 straps!
  for (let i = 0; i < 4; i++) {
    const a1 = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const a2 = ((i + 1) / 4) * Math.PI * 2 + Math.PI / 4;
    const am = (a1 + a2) * 0.5;
    const rPts = [
      new THREE.Vector3(Math.cos(a1) * 0.53, Math.sin(a1) * 0.53, 0.04),
      new THREE.Vector3(Math.cos(am) * 0.64, Math.sin(am) * 0.64, 0.04),
      new THREE.Vector3(Math.cos(a2) * 0.53, Math.sin(a2) * 0.53, 0.04),
    ];
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rPts), 8, 0.022, 6, false), ropeMat));
  }
  g.scale.setScalar(scale);
  return g;
}

/**
 * Draped Sculpted Coastal Laundry Line with curved shirts, towels, billowing sheets & wooden clothespins!
 * (100% REPLACES rigid flat rectangular boxes!)
 */
export function createDrapedLaundryLine(mats, ambientLife, startPos, endPos, sag = 0.80) {
  const g = new THREE.Group();
  const ropeMat = mats.makePlasterMat(0x52463a);
  const pinMat = mats.makePlasterMat(0xb68a4c);
  const p0 = new THREE.Vector3(...startPos);
  const p1 = new THREE.Vector3(...endPos);
  const pts = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    const p = p0.clone().lerp(p1, u);
    p.y -= Math.sin(u * Math.PI) * sag;
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.018, 5, false), ropeMat));

  const items = [
    { u: 0.16, type: 'shirt', col: 0xf4ece0 },
    { u: 0.32, type: 'towel', col: 0x2f6b8c },
    { u: 0.48, type: 'sheet', col: 0xf2d9a2 },
    { u: 0.65, type: 'shirt', col: 0xd05c44 },
    { u: 0.82, type: 'towel', col: 0x52825e },
  ];
  const lineDir = p1.clone().sub(p0).normalize();
  const lineYaw = Math.atan2(lineDir.x, lineDir.z) - Math.PI / 2;

  items.forEach((it, idx) => {
    const anchor = curve.getPoint(it.u);
    const pivot = new THREE.Group();
    pivot.position.copy(anchor);
    pivot.rotation.y = lineYaw;
    const clothMat = new THREE.MeshStandardMaterial({ color: it.col, roughness: 0.90, side: THREE.DoubleSide });

    if (it.type === 'shirt') {
      // Sculpted draped T-shirt shape with flared sleeves & softly rippling hem!
      const shape = new THREE.Shape();
      shape.moveTo(-0.34, 0.0); shape.lineTo(0.34, 0.0);
      shape.lineTo(0.46, -0.24); shape.lineTo(0.30, -0.34);
      shape.lineTo(0.24, -0.22); shape.lineTo(0.24, -0.78);
      shape.quadraticCurveTo(0, -0.84, -0.24, -0.78);
      shape.lineTo(-0.24, -0.22); shape.lineTo(-0.30, -0.34);
      shape.lineTo(-0.46, -0.24); shape.closePath();
      const geo = new THREE.ShapeGeometry(shape, 5);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i);
        pos.setZ(i, Math.sin(x * 7.5 + idx) * 0.045 * Math.min(1, Math.abs(y) / 0.5) + Math.pow(Math.abs(y), 1.6) * 0.14);
      }
      geo.computeVertexNormals();
      pivot.add(new THREE.Mesh(geo, clothMat));
    } else {
      // Curved billowing coastal sheet or striped beach towel!
      const w = it.type === 'sheet' ? 0.92 : 0.56;
      const h = it.type === 'sheet' ? 1.05 : 0.84;
      const geo = new THREE.PlaneGeometry(w, h, 8, 8);
      geo.translate(0, -h * 0.5, 0);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i);
        const f = Math.abs(y) / h;
        pos.setZ(i, Math.sin(x * 6.0 + idx) * 0.055 * f + f * f * 0.18);
      }
      geo.computeVertexNormals();
      pivot.add(new THREE.Mesh(geo, clothMat));
    }
    // Pair of wooden clothespins clipping the top edge to the line!
    for (const px of [-0.18, 0.18]) {
      const pin = new THREE.Mesh(boxC(0.032, 0.11, 0.032, 0.005), pinMat);
      pin.position.set(px, 0.02, 0);
      pivot.add(pin);
    }
    g.add(pivot);
    if (ambientLife) ambientLife.registerSway(pivot, 0.10, 1.9, idx * 0.9);
  });

  return g;
}

/**
 * Forged Iron Ship Anchor + Wooden Lobster Trap (for Boathouse Pier & Lighthouse Island!)
 */
export function createShipAnchor(mats, scale = 1.0) {
  const g = new THREE.Group();
  const ironMat = mats.makeWroughtIronMat(0x2c3036);
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.25, 8), ironMat);
  shank.position.y = 0.65;
  const stock = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.68, 8), ironMat);
  stock.rotation.z = Math.PI / 2; stock.position.y = 1.08;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.026, 6, 14), ironMat);
  ring.position.y = 1.32;
  const flukeArc = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.048, 8, 16, Math.PI * 0.95), ironMat);
  flukeArc.rotation.z = Math.PI * 1.02; flukeArc.position.y = 0.44;
  for (const s of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.22, 4), ironMat);
    tip.position.set(s * 0.42, 0.48, 0); tip.rotation.z = -s * 0.25;
    g.add(tip);
  }
  g.add(shank, stock, ring, flukeArc);
  g.scale.setScalar(scale);
  return g;
}

export function createLobsterTrap(mats, scale = 1.0) {
  const g = new THREE.Group();
  const slatMat = mats.makePlasterMat(0x7c5a38);
  const netMat = new THREE.MeshStandardMaterial({ color: 0x3b4844, roughness: 0.92, wireframe: true });
  const base = new THREE.Mesh(boxC(0.92, 0.07, 0.58, 0.015), slatMat); base.position.y = 0.035;
  const archGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.90, 10, 1, false, 0, Math.PI);
  archGeo.rotateZ(Math.PI / 2);
  const dome = new THREE.Mesh(archGeo, netMat); dome.position.y = 0.08;
  g.add(base, dome);
  for (let i = 0; i < 5; i++) {
    const a = (i / 4) * Math.PI;
    const slat = new THREE.Mesh(boxC(0.94, 0.035, 0.06, 0.008), slatMat);
    slat.position.set(0, 0.08 + Math.sin(a) * 0.29, Math.cos(a) * 0.29);
    slat.rotation.x = -a + Math.PI / 2;
    g.add(slat);
  }
  g.scale.setScalar(scale);
  return g;
}

// =========================================================================
// 4. REAL 3D SCULPTED WORKSHOP TOOLS, BENCH VISE, TOOLBOX & MARINE ENGINE!
// =========================================================================

/**
 * Builds an authentic, cluttered Boatbuilder's Tool Shadow-Board Wall with REAL 3D sculpted tools,
 * shelves stocked with paint tins & oil jars, pinned boat-hull blueprint, brass marine clock & strapped lifebuoy!
 */
export function createDetailedWorkshopToolWall(mats) {
  const g = new THREE.Group();
  const boardMat = mats.makePlasterMat(0x4c321e);
  const shelfMat = mats.makePlasterMat(0x6c4829);
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xb0bac4, metalness: 0.86, roughness: 0.26 });
  const darkIron = mats.makeWroughtIronMat(0x282d34);
  const woodHandle = mats.makePlasterMat(0xb67d40);
  const brassMat = mats.makeBrassMat(0xdca442);
  const ropeMat = mats.makePlasterMat(0xc8aa74);

  // Back Board-and-Batten Wooden French-Cleat Tool Board (with cleats & border trim!)
  const back = new THREE.Mesh(boxC(5.2, 1.82, 0.09, 0.02), boardMat);
  back.receiveShadow = true;
  g.add(back);
  for (const cy of [-0.55, 0.05, 0.62]) {
    const cleat = new THREE.Mesh(boxC(5.04, 0.08, 0.07, 0.01), shelfMat);
    cleat.position.set(0, cy, 0.06);
    g.add(cleat);
  }

  // 1) BRONZE-BACKED HAND SAW (tapered steel blade + brass spine + sculpted pistol-grip wooden handle!)
  const saw = new THREE.Group(); saw.position.set(-2.05, 0.22, 0.11); saw.rotation.z = -0.06;
  const sawBlade = new THREE.Mesh(boxC(0.18, 0.72, 0.016, 0.003), steelMat); sawBlade.position.y = -0.22;
  const sawSpine = new THREE.Mesh(boxC(0.036, 0.70, 0.028, 0.004), brassMat); sawSpine.position.set(-0.08, -0.22, 0);
  const sawGrip = new THREE.Mesh(boxC(0.22, 0.26, 0.045, 0.015), woodHandle); sawGrip.position.set(0.02, 0.22, 0);
  saw.add(sawBlade, sawSpine, sawGrip);
  g.add(saw);

  // 2) CLAW HAMMER (ash handle + forged steel hammer face & curved claw!)
  const hammer = new THREE.Group(); hammer.position.set(-1.46, 0.24, 0.11);
  const hShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.030, 0.54, 8), woodHandle); hShaft.position.y = -0.14;
  const hHead = new THREE.Mesh(boxC(0.22, 0.085, 0.075, 0.012), darkIron); hHead.position.set(0.02, 0.16, 0);
  const hClaw = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 6), darkIron); hClaw.rotation.z = -1.2; hClaw.position.set(-0.12, 0.14, 0);
  hammer.add(hShaft, hHead, hClaw);
  g.add(hammer);

  // 3) BOATBUILDER'S WOODEN CAULKING MALLET!
  const mallet = new THREE.Group(); mallet.position.set(-0.98, 0.22, 0.12);
  const mShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.50, 8), woodHandle); mShaft.position.y = -0.14;
  const mBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.28, 12), mats.makePlasterMat(0x7a4e28));
  mBarrel.rotation.z = Math.PI / 2; mBarrel.position.set(0, 0.14, 0);
  for (const sx of [-0.10, 0.10]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 6, 12), darkIron);
    ring.rotation.y = Math.PI / 2; ring.position.set(sx, 0.14, 0); mallet.add(ring);
  }
  mallet.add(mShaft, mBarrel);
  g.add(mallet);

  // 4) THREE GRADUATED OPEN-END MECHANIC SPANNERS (Actual C-Jaw Wrench Heads!)
  for (let w = 0; w < 3; w++) {
    const sp = new THREE.Group();
    const sc = 1.0 - w * 0.18;
    sp.position.set(-0.42 + w * 0.28, 0.30, 0.11);
    const bar = new THREE.Mesh(boxC(0.055 * sc, 0.50 * sc, 0.022, 0.005), steelMat);
    const jawT = new THREE.Mesh(new THREE.TorusGeometry(0.068 * sc, 0.024 * sc, 6, 12, Math.PI * 1.45), steelMat);
    jawT.position.y = 0.26 * sc; jawT.rotation.z = Math.PI * 0.72;
    const jawB = new THREE.Mesh(new THREE.TorusGeometry(0.058 * sc, 0.022 * sc, 6, 12, Math.PI * 1.45), steelMat);
    jawB.position.y = -0.26 * sc; jawB.rotation.z = -Math.PI * 0.28;
    sp.add(bar, jawT, jawB);
    g.add(sp);
  }

  // 5) BRASS-AND-MAHOGANY L-SHAPED CARPENTER'S TRY-SQUARE + PAIR OF METAL C-CLAMPS!
  const sq = new THREE.Group(); sq.position.set(0.56, 0.36, 0.11);
  const sqStock = new THREE.Mesh(boxC(0.09, 0.32, 0.04, 0.008), mats.makePlasterMat(0x522a18));
  const sqBlade = new THREE.Mesh(boxC(0.46, 0.075, 0.014, 0.003), steelMat); sqBlade.position.set(0.24, 0.12, 0);
  sq.add(sqStock, sqBlade);
  g.add(sq);

  for (let c = 0; c < 2; c++) {
    const cl = new THREE.Group(); cl.position.set(-1.75 + c * 0.42, -0.44, 0.11);
    const cArc = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.024, 6, 12, Math.PI * 1.35), mats.makeTerracottaMat(0x285674));
    cArc.rotation.z = Math.PI * 0.32;
    const cScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 6), steelMat);
    cScrew.position.set(0.06, -0.10, 0);
    const cBar = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.16, 6), steelMat);
    cBar.rotation.z = Math.PI / 2; cBar.position.set(0.06, -0.22, 0);
    cl.add(cArc, cScrew, cBar);
    g.add(cl);
  }

  // 6) RACK OF TURNED-HANDLE CHISELS & SCREWDRIVERS!
  const handleCols = [0xc4442c, 0xd89e34, 0x2a647c, 0x8a5228];
  for (let t = 0; t < 4; t++) {
    const tx = -0.68 + t * 0.22;
    const hnd = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.18, 8), mats.makePlasterMat(handleCols[t]));
    hnd.position.set(tx, -0.34, 0.12);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, 0.24, 6), steelMat);
    tip.position.set(tx, -0.54, 0.12);
    g.add(hnd, tip);
  }

  // 7) PINNED NAVAL BOAT-HULL BLUEPRINT SCHEMATIC + BRASS THUMBTACKS!
  const bp = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.02), new THREE.MeshStandardMaterial({ map: createBoatBlueprintTex(), roughness: 0.78 }));
  bp.position.set(1.62, 0.02, 0.09); bp.rotation.z = 0.025;
  g.add(bp);
  for (const [tx, ty] of [[1.02, 0.44], [2.20, 0.46], [1.04, -0.42], [2.22, -0.40]]) {
    const tack = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), brassMat);
    tack.position.set(tx, ty, 0.11); g.add(tack);
  }

  // 8) HANGING COIL OF HEMP ROPE ON RIGHT PEG
  for (let r = 0; r < 3; r++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.22 + r * 0.04, 0.026, 7, 16), ropeMat);
    coil.position.set(0.42, -0.42, 0.12 + r * 0.02);
    g.add(coil);
  }

  // 9) UPPER TIMBER WALL SHELF STOCKED WITH MARINE PAINT TINS, AMBER OIL BOTTLES & BOLT JARS!
  const shelf = new THREE.Mesh(boxC(4.8, 0.09, 0.44, 0.02), shelfMat);
  shelf.position.set(0, 1.16, 0.22); shelf.castShadow = true; shelf.receiveShadow = true;
  g.add(shelf);
  for (const bx of [-1.9, 0.0, 1.9]) {
    const brk = new THREE.Mesh(boxC(0.09, 0.30, 0.34, 0.015), darkIron);
    brk.position.set(bx, 0.98, 0.17); g.add(brk);
  }
  // Marine Paint Cans (labeled bands) + Amber Linseed Oil Bottles + Glass Hardware Jars!
  const tinCols = [0x245672, 0xc24432, 0x3b6e4a, 0xd49630];
  for (let i = 0; i < 4; i++) {
    const tx = -1.95 + i * 0.42;
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 12), new THREE.MeshStandardMaterial({ color: 0xb6bec6, metalness: 0.65, roughness: 0.35 }));
    can.position.set(tx, 1.34, 0.22);
    const lbl = new THREE.Mesh(new THREE.CylinderGeometry(0.114, 0.114, 0.16, 12), mats.makePlasterMat(tinCols[i]));
    lbl.position.set(tx, 1.34, 0.22);
    g.add(can, lbl);
  }
  for (let b = 0; b < 3; b++) {
    const bx = 0.25 + b * 0.28;
    const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.072, 0.30 + (b % 2) * 0.07, 10), new THREE.MeshStandardMaterial({ color: b === 1 ? 0x2a6c4c : 0x8a4218, roughness: 0.18, metalness: 0.15 }));
    bot.position.set(bx, 1.36, 0.22);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.045, 0.12, 8), bot.material);
    neck.position.set(bx, 1.54, 0.22);
    g.add(bot, neck);
  }
  // Wooden parts boxes on right of shelf
  const pBox = new THREE.Mesh(boxC(0.65, 0.26, 0.32, 0.02), mats.makePlasterMat(0x885c34));
  pBox.position.set(1.65, 1.34, 0.22);
  g.add(pBox);

  // 10) VINTAGE ROUND BRASS MARINE SHIP'S WALL CLOCK (Top Left!)
  const clk = new THREE.Group(); clk.position.set(-2.98, 0.62, 0.10);
  const clkRim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.40, 0.12, 20), brassMat); clkRim.rotation.x = Math.PI / 2;
  const clkFace = new THREE.Mesh(new THREE.CircleGeometry(0.31, 20), new THREE.MeshStandardMaterial({ map: createClockDialTex(false), roughness: 0.35 }));
  clkFace.position.z = 0.065;
  clk.add(clkRim, clkFace);
  g.add(clk);

  return g;
}

/**
 * Cast-Iron Front Bench Vise + Open Red Mechanic's Toolbox + Curled Wood Shavings + Detailed Marine Boat Engine!
 */
export function createDetailedWorkbenchProps(mats) {
  const g = new THREE.Group();
  const ironMat = mats.makeWroughtIronMat(0x2b323b);
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xb2bcc6, metalness: 0.88, roughness: 0.24 });
  const brassMat = mats.makeBrassMat(0xdca442);
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xba683c, metalness: 0.78, roughness: 0.32 });
  const redEnamel = new THREE.MeshStandardMaterial({ color: 0xb83228, roughness: 0.34, metalness: 0.42 });

  // 1) DETAILED TWIN-CYLINDER MARINE BOAT ENGINE (gauges, copper manifold, flywheel + belt, oil drip pan!)
  const engine = new THREE.Group();
  engine.position.set(-0.28, 0.0, -0.22);
  // Dark Stained Metal Oil Drip Pan beneath Engine
  const pan = new THREE.Mesh(boxC(1.48, 0.045, 0.96, 0.015), ironMat); pan.position.set(0, 0.022, 0);
  const oilPuddle = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 0.82), new THREE.MeshStandardMaterial({ color: 0x0c0e12, roughness: 0.14, metalness: 0.35 }));
  oilPuddle.rotation.x = -Math.PI / 2; oilPuddle.position.set(0, 0.048, 0);
  engine.add(pan, oilPuddle);

  const engBlock = new THREE.Mesh(boxC(1.22, 0.60, 0.72, 0.05), new THREE.MeshStandardMaterial({ color: 0x2c4248, roughness: 0.44, metalness: 0.62 }));
  engBlock.position.y = 0.34; engBlock.castShadow = true;
  engine.add(engBlock);
  for (const cx of [-0.28, 0.28]) {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.22, 0.56, 14), ironMat); cyl.position.set(cx, 0.78, 0);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.12, 14), brassMat); head.position.set(cx, 1.10, 0);
    const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.14, 8), mats.makePlasterMat(0xf4eee0)); plug.position.set(cx, 1.20, 0.06);
    engine.add(cyl, head, plug);
    for (let f = 0; f < 4; f++) {
      const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.03, 14), ironMat); fin.position.set(cx, 0.66 + f * 0.10, 0);
      engine.add(fin);
    }
    // Braided dark spark wire arcing from plug to side distributor!
    const wire = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx, 1.26, 0.06),
      new THREE.Vector3(cx * 0.7, 1.32, 0.28),
      new THREE.Vector3(0.45, 0.58, 0.38),
    ]);
    engine.add(new THREE.Mesh(new THREE.TubeGeometry(wire, 10, 0.015, 5, false), ironMat));
  }
  // Copper Exhaust Manifold + Brass Pressure Dial Gauge!
  const exhaust = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 8, 16, Math.PI), copperMat);
  exhaust.position.set(0.0, 0.90, -0.26);
  const gaugeStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.18, 6), brassMat); gaugeStem.position.set(0.66, 0.72, 0.24);
  const gaugeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 14), brassMat); gaugeBody.rotation.x = Math.PI / 2; gaugeBody.position.set(0.66, 0.84, 0.26);
  const gaugeFace = new THREE.Mesh(new THREE.CircleGeometry(0.092, 14), new THREE.MeshStandardMaterial({ map: createClockDialTex(true), roughness: 0.25 })); gaugeFace.position.set(0.66, 0.84, 0.295);
  engine.add(exhaust, gaugeStem, gaugeBody, gaugeFace);

  // Spoked Brass Flywheel + Rubber Drive Belt + Pulley!
  const flywheelGrp = new THREE.Group();
  flywheelGrp.position.set(-0.72, 0.44, 0);
  const fwRim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.065, 10, 18), brassMat); fwRim.rotation.y = Math.PI / 2;
  flywheelGrp.add(fwRim);
  for (let s = 0; s < 3; s++) {
    const spk = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.64, 6), brassMat);
    spk.rotation.x = (s / 3) * Math.PI;
    flywheelGrp.add(spk);
  }
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.52, 10), steelMat);
  axle.rotation.z = Math.PI / 2; axle.position.set(-0.06, 0.44, 0);
  engine.add(flywheelGrp, axle);
  g.add(engine);

  // 2) CAST-IRON FRONT BENCH VISE clamped to left edge of workbench!
  const vise = new THREE.Group(); vise.position.set(-1.92, 0.0, 0.68);
  const vFixed = new THREE.Mesh(boxC(0.32, 0.22, 0.28, 0.025), new THREE.MeshStandardMaterial({ color: 0x264860, roughness: 0.45, metalness: 0.65 }));
  vFixed.position.set(0, 0.11, -0.06);
  const vSlide = new THREE.Mesh(boxC(0.32, 0.20, 0.12, 0.02), vFixed.material); vSlide.position.set(0, 0.10, 0.20);
  const vScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.24, 8), steelMat); vScrew.rotation.x = Math.PI / 2; vScrew.position.set(0, 0.09, 0.30);
  const vTommy = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.36, 6), steelMat); vTommy.rotation.z = Math.PI / 2; vTommy.position.set(0, 0.09, 0.40);
  vise.add(vFixed, vSlide, vScrew, vTommy);
  g.add(vise);

  // 3) OPEN RED-ENAMEL MECHANIC'S TOOLBOX with hinged lid & sticking-out tools!
  const tbox = new THREE.Group(); tbox.position.set(-1.62, 0.0, -0.26); tbox.rotation.y = 0.26;
  const tbBody = new THREE.Mesh(boxC(0.76, 0.32, 0.40, 0.025), redEnamel); tbBody.position.y = 0.16; tbBody.castShadow = true;
  const tbLid = new THREE.Mesh(boxC(0.76, 0.10, 0.40, 0.02), redEnamel); tbLid.position.set(0, 0.44, -0.24); tbLid.rotation.x = -1.25;
  const tbHandle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 12, Math.PI), steelMat); tbHandle.position.set(0, 0.56, -0.34); tbHandle.rotation.x = -1.25;
  const innerWrench = new THREE.Mesh(boxC(0.05, 0.34, 0.02, 0.005), steelMat); innerWrench.position.set(0.18, 0.34, 0.04); innerWrench.rotation.z = -0.32;
  const innerDriver = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.020, 0.28, 7), mats.makePlasterMat(0xdca038)); innerDriver.position.set(-0.18, 0.34, -0.02); innerDriver.rotation.z = 0.28;
  tbox.add(tbBody, tbLid, tbHandle, innerWrench, innerDriver);
  g.add(tbox);

  // 4) COPPER OIL CAN, SCATTERED GEARS/BOLTS, OPEN-END WRENCH & CURLED WOOD SHAVINGS!
  const oilCan = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.125, 0.24, 14), copperMat); oilCan.position.set(-1.12, 0.12, 0.26);
  const oilSpout = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.22, 10), brassMat); oilSpout.position.set(-1.12, 0.31, 0.26); oilSpout.rotation.z = 0.28;
  g.add(oilCan, oilSpout);

  // Sculpted open-end wrench resting on bench beside engine
  const bWr = new THREE.Group(); bWr.position.set(0.88, 0.02, 0.12); bWr.rotation.set(Math.PI / 2, 0, 0.55);
  const bWrJaw = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.022, 6, 12, Math.PI * 1.45), steelMat);
  bWrJaw.position.set(0, 0.22, 0);
  bWr.add(new THREE.Mesh(boxC(0.055, 0.42, 0.02, 0.004), steelMat), bWrJaw);
  g.add(bWr);

  // Scattered brass nuts, gear & curled golden cedar wood shavings!
  const gear = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.026, 6, 12), brassMat);
  gear.rotation.x = Math.PI / 2; gear.position.set(-0.68, 0.028, 0.42);
  g.add(gear);
  const shavMat = mats.makePlasterMat(0xdca862);
  for (let i = 0; i < 6; i++) {
    const curl = new THREE.Mesh(new THREE.TorusGeometry(0.032 + (i % 2) * 0.014, 0.012, 5, 10, Math.PI * 1.6), shavMat);
    curl.position.set(-1.32 + i * 0.14, 0.022, 0.46 + (i % 3 - 1) * 0.08);
    curl.rotation.set(Math.PI / 2 + 0.3, i * 0.8, 0.4);
    g.add(curl);
  }

  return { root: g, flywheelGrp, enginePosLocal: engine.position.clone() };
}
