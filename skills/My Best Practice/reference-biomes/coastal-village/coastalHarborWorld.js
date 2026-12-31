/**
 * coastalHarborWorld.js — OPTIONAL REFERENCE BIOME: Mediterranean Coastal Village & Harbor
 *
 * ⚠️ STRICT ANTI-COPY-PASTE POLICY:
 *  - Reuse/adapt this module ONLY when building a Mediterranean coastal village / harbor town.
 *  - NEVER import into Desert, Forest, Snow Mountain, Canyon, Jungle, or Sci-Fi worlds!
 */

import * as THREE from 'three';
import {
  sculptOrganicGeo,
  applyVerticalAOGradient,
  seededRand,
} from '../../core/tactileDioramaKit.js';
import { createChimneySmokePuffs } from '../../core/ambientLifeV6.js';
import {
  createGorgeousTactileOcean,
  createHandcraftedSailboat,
  createHarborBuoy,
  evaluateWaveHeight,
} from '../../core/oceanAndCoastalKit.js';
import {
  createLeafyOliveTree,
  createLeafyPlanterShrub,
  createClimbingBougainvilleaVine,
  createHarborCat,
  createPerchedPelican,
  createCoastalSeagull,
  createLivingLighthouseIsland,
} from './foliageAndIslandKit.js';
import {
  boxC,
  createWindowGlowTex,
  createCraftedWindow,
  createCraftedDoor,
  addTiledPitchedRoof,
  addArchitecturalTrimToBuilding,
  createStoneTreeWell,
  createOrnateTownFountain,
  createCraftedStreetBench,
  createCoastalBicycle,
  createChalkboardAFrame,
  createAmphoraCluster,
  createStrappedLifebuoy,
  createDrapedLaundryLine,
  createShipAnchor,
  createLobsterTrap,
} from './bespokePropsKit.js';
import { WORLD } from './coastalContract.js';
import { makeArabicSignTexture } from '../../core/signTextureKit.js';

// =========================================================================
// 1. CALIBRATED COBBLESTONE ROAD & WARM WEATHERED FLAGSTONE SIDEWALK TEXTURES
// =========================================================================
function createCobbleSquareTextures(wetMode = false) {
  const w = 1024, h = 1024;
  const colC = document.createElement('canvas');
  colC.width = w; colC.height = h;
  const ctx = colC.getContext('2d');
  const rng = seededRand(7721);

  ctx.fillStyle = wetMode ? '#1e2734' : '#4a4339';
  ctx.fillRect(0, 0, w, h);

  const rows = 28, cols = 28;
  const rw = w / cols, rh = h / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * rw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * rw + off, y = r * rh;
      const v = rng();
      if (wetMode) {
        const b = 38 + Math.floor(v * 26);
        ctx.fillStyle = `rgb(${b - 7},${b - 1},${b + 14})`;
      } else {
        const base = 92 + Math.floor(v * 34);
        const warmTint = rng() > 0.62 ? 14 : 5;
        ctx.fillStyle = `rgb(${base + warmTint + 8},${base + warmTint * 0.5},${base - 11})`;
      }
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, rw - 4, rh - 4, 5);
      ctx.fill();
    }
  }
  for (let i = 0; i < 48; i++) {
    const gx = rng() * w, gy = rng() * h, rad = 36 + rng() * 90;
    const g = ctx.createRadialGradient(gx, gy, 4, gx, gy, rad);
    g.addColorStop(0, wetMode ? 'rgba(12, 22, 38, 0.30)' : 'rgba(66, 56, 42, 0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
  }

  const rghC = document.createElement('canvas');
  rghC.width = w; rghC.height = h;
  const rCtx = rghC.getContext('2d');
  rCtx.fillStyle = wetMode ? 'rgb(88,88,88)' : 'rgb(196,196,196)';
  rCtx.fillRect(0, 0, w, h);

  const map = new THREE.CanvasTexture(colC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 12);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const roughnessMap = new THREE.CanvasTexture(rghC);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(6, 12);
  return { map, roughnessMap };
}

/**
 * Calibrated Warm Weathered Sandstone & Terracotta-Bordered Flagstone Sidewalk Texture!
 * (Darker mid-value albedo RGB 128..162 + dark mossy mortar seams so daylight NEVER blows it out white!)
 */
function createFlagstoneSidewalkTex(isNight = false) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  const rng = seededRand(8842);

  // Deep cool-slate mossy mortar joints for crisp v63-360-avenue stone contrast
  ctx.fillStyle = isNight ? '#1f2838' : '#41403e';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    let x = 0;
    while (x < 512) {
      const sw = 68 + Math.floor(rng() * 64);
      const v = rng();
      if (isNight) {
        const b = 52 + Math.floor(v * 26);
        ctx.fillStyle = `rgb(${b - 6},${b + 4},${b + 20})`;
      } else {
        // Rich satin travertine & cool Mediterranean slate flagstones (zero washed beige!)
        const isTerr = v > 0.80;
        const isSlate = v < 0.25;
        const base = 112 + Math.floor(v * 34);
        ctx.fillStyle = isTerr
          ? `rgb(${base + 18},${base - 14},${base - 24})`
          : (isSlate
              ? `rgb(${base - 16},${base - 8},${base + 6})`
              : `rgb(${base + 4},${base + 1},${base - 6})`);
      }
      ctx.beginPath();
      ctx.roundRect(x + 4, r * rh + 4, Math.min(sw, 512 - x) - 8, rh - 8, 5);
      ctx.fill();
      // Subtle veined travertine mineral line across each stone slab!
      ctx.fillStyle = isNight ? 'rgba(18,26,42,0.22)' : 'rgba(56,52,48,0.14)';
      ctx.fillRect(x + 10, r * rh + 12, Math.max(8, Math.min(sw, 512 - x) - 20), 5);
      x += sw;
    }
  }
  // Subtle damp/aged weathering washes across the pavement
  for (let i = 0; i < 24; i++) {
    const gx = rng() * 512, gy = rng() * 512, rad = 28 + rng() * 56;
    const g = ctx.createRadialGradient(gx, gy, 4, gx, gy, rad);
    g.addColorStop(0, isNight ? 'rgba(14,22,38,0.28)' : 'rgba(76,66,48,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createBarberPoleTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8f5ec'; ctx.fillRect(0, 0, 256, 512);
  for (let i = -6; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#c9332b' : '#245896';
    ctx.beginPath();
    ctx.moveTo(0, i * 68); ctx.lineTo(256, i * 68 + 136);
    ctx.lineTo(256, i * 68 + 162); ctx.lineTo(0, i * 68 + 26);
    ctx.closePath(); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// =========================================================================
// 2. BESPOKE PROPS (HOOPED BARRELS, CAFE SETS, MARKET CRATES, STREETLAMPS)
// =========================================================================
function createHoopedBarrel(mats, scale = 1.0) {
  const g = new THREE.Group();
  const staveMat = mats.makeTimberMat(0x6d4728);
  const hoopMat = mats.makeWroughtIronMat(0x282c32);
  const pts = [
    new THREE.Vector2(0.01, 0.00), new THREE.Vector2(0.32, 0.00), new THREE.Vector2(0.38, 0.24),
    new THREE.Vector2(0.40, 0.45), new THREE.Vector2(0.38, 0.66), new THREE.Vector2(0.32, 0.88),
    new THREE.Vector2(0.01, 0.88),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), staveMat);
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  for (const [hy, hr] of [[0.14, 0.365], [0.34, 0.398], [0.56, 0.398], [0.74, 0.365]]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(hr, 0.018, 6, 18), hoopMat);
    hoop.rotation.x = Math.PI / 2; hoop.position.y = hy;
    g.add(hoop);
  }
  g.scale.setScalar(scale);
  return g;
}

function createCoastalCafeSet(mats, { parasol = false, parasolHex = 0x2c6478 } = {}) {
  const g = new THREE.Group();
  const ironMat = mats.makeWroughtIronMat(0x272b30);
  const woodMat = mats.makeTimberMat(0x7c512d);
  const clothMat = mats.makePlasterMat(0xf4ead6);
  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0x2a6c82, roughness: 0.26, metalness: 0.1 });

  // Bistro table with scalloped draped tablecloth, curved iron scroll legs & tea service!
  const tblTop = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.07, 18), woodMat);
  tblTop.position.y = 0.74; tblTop.castShadow = true; tblTop.receiveShadow = true;
  const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.66, 0.22, 18), clothMat);
  cloth.position.y = 0.67;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.72, 10), ironMat);
  stem.position.y = 0.36;
  for (let l = 0; l < 3; l++) {
    const a = (l / 3) * Math.PI * 2;
    const legC = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.22, 0),
      new THREE.Vector3(Math.cos(a) * 0.20, 0.12, Math.sin(a) * 0.20),
      new THREE.Vector3(Math.cos(a) * 0.34, 0.02, Math.sin(a) * 0.34),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(legC, 8, 0.024, 6, false), ironMat));
  }
  // Ceramic teapot, sugar dish & 2 saucers with cups
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.10, 10, 8), ceramicMat);
  pot.scale.set(1.0, 0.85, 1.0); pot.position.set(-0.08, 0.85, -0.06);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.028, 0.12, 6), ceramicMat);
  spout.position.set(0.02, 0.87, -0.06); spout.rotation.z = -0.8;
  g.add(tblTop, cloth, stem, pot, spout);
  for (const [ux, uz] of [[0.20, 0.10], [-0.22, 0.16]]) {
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.06, 0.018, 10), clothMat); saucer.position.set(ux, 0.785, uz);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.075, 10), clothMat); cup.position.set(ux, 0.83, uz);
    g.add(saucer, cup);
  }

  // Two Crafted 4-Legged Bistro Chairs with Curved Backrests & Seat Cushions!
  for (const [cx, cz, ry] of [[-0.86, 0.08, Math.PI * 0.48], [0.86, -0.06, -Math.PI * 0.52]]) {
    const ch = new THREE.Group();
    ch.position.set(cx, 0, cz); ch.rotation.y = ry;
    const seat = new THREE.Mesh(boxC(0.46, 0.055, 0.44, 0.016), woodMat); seat.position.y = 0.46; seat.castShadow = true;
    const cush = new THREE.Mesh(boxC(0.40, 0.045, 0.38, 0.02), mats.makePlasterMat(parasolHex)); cush.position.y = 0.50;
    ch.add(seat, cush);
    for (const [lx, lz] of [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.17], [0.18, 0.17]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.020, 0.46, 6), ironMat);
      leg.position.set(lx, 0.23, lz); ch.add(leg);
    }
    // Curved bentwood/iron hoop backrest
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.022, 6, 14, Math.PI), ironMat);
    hoop.position.set(0, 0.78, -0.19);
    for (const bx of [-0.20, 0.20]) {
      const stile = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 6), ironMat);
      stile.position.set(bx, 0.62, -0.19); ch.add(stile);
    }
    for (const by of [0.64, 0.78]) {
      const slat = new THREE.Mesh(boxC(0.36, 0.055, 0.028, 0.008), woodMat);
      slat.position.set(0, by, -0.19); ch.add(slat);
    }
    ch.add(hoop);
    g.add(ch);
  }

  if (parasol) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 2.55, 8), woodMat); pole.position.y = 1.28;
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.48, 0.46, 12, 1, true),
      new THREE.MeshStandardMaterial({ color: parasolHex, roughness: 0.85, side: THREE.DoubleSide })
    );
    canopy.position.y = 2.48; canopy.castShadow = true;
    const trimRing = new THREE.Mesh(new THREE.TorusGeometry(1.46, 0.032, 6, 20), clothMat);
    trimRing.rotation.x = Math.PI / 2; trimRing.position.y = 2.26;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), woodMat); finial.position.y = 2.74;
    g.add(pole, canopy, trimRing, finial);
  }
  return g;
}

function createFilledMarketCrate(mats, { contents = 'oranges' } = {}) {
  const g = new THREE.Group();
  const woodMat = mats.makeTimberMat(0x9a6d3c);
  const darkWood = mats.makeTimberMat(0x6e4a26);
  const floor = new THREE.Mesh(boxC(0.88, 0.06, 0.64, 0.015), darkWood); floor.position.y = 0.04;
  // Corner wooden posts + slatted side planks (true handcrafted crate!)
  for (const [cx, cz] of [[-0.41, -0.29], [0.41, -0.29], [-0.41, 0.29], [0.41, 0.29]]) {
    const p = new THREE.Mesh(boxC(0.07, 0.48, 0.07, 0.01), darkWood); p.position.set(cx, 0.24, cz); g.add(p);
  }
  for (const sy of [0.15, 0.36]) {
    const sL = new THREE.Mesh(boxC(0.04, 0.16, 0.62, 0.008), woodMat); sL.position.set(-0.43, sy, 0);
    const sR = new THREE.Mesh(boxC(0.04, 0.16, 0.62, 0.008), woodMat); sR.position.set( 0.43, sy, 0);
    const sF = new THREE.Mesh(boxC(0.86, 0.16, 0.04, 0.008), woodMat); sF.position.set(0, sy,  0.31);
    const sB = new THREE.Mesh(boxC(0.86, 0.16, 0.04, 0.008), woodMat); sB.position.set(0, sy, -0.31);
    g.add(sL, sR, sF, sB);
  }
  g.add(floor);

  if (contents === 'fish') {
    const iceMat = new THREE.MeshStandardMaterial({ color: 0xdaf2ff, roughness: 0.25 });
    const fishMat = new THREE.MeshStandardMaterial({ color: 0x8eaac4, roughness: 0.22, metalness: 0.65 });
    const iceBed = new THREE.Mesh(boxC(0.76, 0.16, 0.52, 0.03), iceMat); iceBed.position.y = 0.34;
    g.add(iceBed);
    for (let i = 0; i < 5; i++) {
      const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.24, 5, 8), fishMat);
      f.rotation.z = Math.PI / 2; f.rotation.y = (i % 2 - 0.5) * 0.4;
      f.position.set(-0.22 + (i % 3) * 0.22, 0.46, -0.10 + Math.floor(i / 3) * 0.20);
      g.add(f);
    }
  } else {
    const itemMat = new THREE.MeshStandardMaterial({ color: contents === 'lemons' ? 0xf2c934 : 0xe87b24, roughness: 0.52 });
    for (let i = 0; i < 10; i++) {
      const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.095, 9, 7), itemMat);
      fruit.position.set(-0.28 + (i % 4) * 0.18, 0.38 + (i > 5 ? 0.12 : 0), -0.12 + (Math.floor(i / 4) % 2) * 0.22);
      g.add(fruit);
    }
  }
  return g;
}

/**
 * Ornate Coastal Streetlamp mounted cleanly on a carved octagonal limestone pedestal!
 */
function createHarborLamp(mats, isNight = false) {
  const g = new THREE.Group();
  const stoneMat = mats.makeStoneMat(0x938b80);
  const ironMat = mats.makeWroughtIronMat(0x272a30);
  const brassMat = mats.makeBrassMat(0xdca744);
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: new THREE.Color(0xffb44c),
    emissiveIntensity: isNight ? 2.4 : 1.15,
    roughness: 0.24,
  });
  // Carved octagonal stone sidewalk pad + wrought-iron fluted base!
  const stonePad = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.24, 8), stoneMat);
  stonePad.position.y = 0.12; stonePad.castShadow = true; stonePad.receiveShadow = true;
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.62, 10), ironMat); plinth.position.y = 0.52;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.095, 3.65, 10), ironMat); pole.position.y = 2.60;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 8, 14), brassMat); collar.rotation.x = Math.PI / 2; collar.position.y = 4.30;
  // Twin iron decorative scroll brackets below lantern!
  for (const s of [-1, 1]) {
    const scr = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 6, 12, Math.PI), ironMat);
    scr.position.set(s * 0.15, 4.18, 0); scr.rotation.z = s * -Math.PI / 2;
    g.add(scr);
  }
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.56, 6), glassMat); lantern.position.y = 4.64;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.30, 6), ironMat); cap.position.y = 5.06;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), brassMat); finial.position.y = 5.24;
  pole.castShadow = true;
  g.add(stonePad, plinth, pole, collar, lantern, cap, finial);
  return { root: g, glassMat };
}

// =========================================================================
// 3. BESPOKE LANDMARK BUILDINGS (ALL USING HIGH-CRAFT WINDOWS & DOORS!)
// =========================================================================

function buildBespokeBakery(mats, isNight, seed = 201) {
  const g = new THREE.Group();
  const W = 8.8, D = 5.6, H = 12.2;
  const frontZ = D * 0.5;
  const wallMat = mats.makePlasterMat(0xe2c394, { vertexColors: true });
  const stonePlinth = mats.makeStoneMat(0x958b7d);
  const darkWood = mats.makeTimberMat(0x4a2f1b);

  const bodyGeo = boxC(W, H - 0.96, D, 0.09);
  applyVerticalAOGradient(bodyGeo, { bottomColor: 0x7a6650, topColor: 0xfff6e8, bottomPower: 0.46 });
  const body = new THREE.Mesh(bodyGeo, wallMat);
  body.position.y = 0.96 + (H - 0.96) * 0.5; body.castShadow = true; body.receiveShadow = true;
  g.add(body);

  addArchitecturalTrimToBuilding(g, mats, {
    width: W, height: H, depth: D, plinthHex: 0xa59682, trimHex: 0xc2b298,
    withQuoins: false, withBalcony: true, balconyY: WORLD.BALCONY_Y, withDownspout: true,
  });

  // Half-Timber Corner Beams & Diagonal Tudor Braces
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(boxC(0.30, H, 0.30, 0.03), darkWood);
    post.position.set(sx * (W * 0.5 - 0.06), H * 0.5, frontZ + 0.04);
    const brace = new THREE.Mesh(boxC(0.18, 1.65, 0.22, 0.02), darkWood);
    brace.position.set(sx * (W * 0.5 - 0.85), WORLD.BALCONY_Y + 0.65, frontZ + 0.06);
    brace.rotation.z = sx * 0.55;
    g.add(post, brace);
  }

  addTiledPitchedRoof(g, mats, { width: W, depth: D, baseY: H, peakH: 2.55, tileHex: 0xc25838, seed });
  const chim = new THREE.Mesh(boxC(1.05, 2.5, 1.05, 0.05), stonePlinth); chim.position.set(W * 0.28, H + 1.65, -0.4);
  const chimCap = new THREE.Mesh(boxC(1.24, 0.22, 1.24, 0.04), mats.makeTerracottaMat(0xb85234)); chimCap.position.set(W * 0.28, H + 2.95, -0.4);
  g.add(chim, chimCap);

  // Crafted Oak Bakery Door w/ Transom, Hinges, Brass Knocker & Wall Lantern!
  const bDoor = createCraftedDoor(mats, {
    width: 1.76, height: WORLD.DOOR_HEIGHT, isNight,
    doorHex: 0x5c3a22, trimHex: 0xb2a38d, withTransom: false, withStep: true, withLantern: true,
  });
  bDoor.position.set(-W * 0.22, 0, frontZ);
  g.add(bDoor);

  // Recessed Warm Brick-Oven Bakery Display Window + Interior Shelf!
  const winX = W * 0.20, winY = 2.05;
  const fT = new THREE.Mesh(boxC(3.15, 0.16, 0.26, 0.03), darkWood); fT.position.set(winX, winY + 1.10, frontZ + 0.08);
  const fB = new THREE.Mesh(boxC(3.24, 0.18, 0.36, 0.03), stonePlinth); fB.position.set(winX, winY - 1.10, frontZ + 0.12);
  const fL = new THREE.Mesh(boxC(0.16, 2.28, 0.26, 0.03), darkWood); fL.position.set(winX - 1.50, winY, frontZ + 0.08);
  const fR = new THREE.Mesh(boxC(0.16, 2.28, 0.26, 0.03), darkWood); fR.position.set(winX + 1.50, winY, frontZ + 0.08);
  const ovenGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.85, 2.05), new THREE.MeshStandardMaterial({ color: 0xefa652, emissive: 0xdc7620, emissiveIntensity: isNight ? 1.35 : 0.62, roughness: 0.82 }));
  ovenGlow.position.set(winX, winY, frontZ + 0.08);
  const innerShelf = new THREE.Mesh(boxC(2.82, 0.10, 0.34, 0.02), darkWood); innerShelf.position.set(winX, winY - 0.32, frontZ + 0.16);
  const mulV = new THREE.Mesh(boxC(0.08, 2.10, 0.10, 0.015), darkWood); mulV.position.set(winX, winY, frontZ + 0.20);
  const mulH = new THREE.Mesh(boxC(2.90, 0.08, 0.10, 0.015), darkWood); mulH.position.set(winX, winY + 0.24, frontZ + 0.20);
  g.add(fT, fB, fL, fR, ovenGlow, innerShelf, mulV, mulH);

  // Exterior Slatted Timber Bread Stall + Woven Wicker Baskets of Sourdough & Baguettes!
  const stall = new THREE.Group(); stall.position.set(winX, 0, frontZ + 0.82);
  const sTop = new THREE.Mesh(boxC(2.55, 0.10, 1.05, 0.025), mats.makePlasterMat(0x8c5e34)); sTop.position.set(0, 0.90, 0); sTop.rotation.x = 0.14; sTop.castShadow = true;
  const sApron = new THREE.Mesh(boxC(2.42, 0.72, 0.88, 0.03), mats.makePlasterMat(0x6e4726)); sApron.position.set(0, 0.44, -0.02); sApron.castShadow = true;
  for (let i = -3; i <= 3; i++) {
    const slat = new THREE.Mesh(boxC(0.24, 0.66, 0.05, 0.01), mats.makePlasterMat(0x865932)); slat.position.set(i * 0.34, 0.44, 0.44); stall.add(slat);
  }
  stall.add(sTop, sApron);
  const basketMat = mats.makePlasterMat(0xc89a58), crustMat = mats.makeTerracottaMat(0xd68834), paleCrust = mats.makePlasterMat(0xebc074);
  for (let b = -1; b <= 1; b++) {
    const bx = b * 0.78;
    const bsk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.25, 0.18, 14), basketMat); bsk.position.set(bx, 0.98, 0.02); bsk.rotation.x = 0.14; bsk.castShadow = true; stall.add(bsk);
    if (b === 0) {
      for (let k = -1; k <= 1; k++) {
        const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.38, 6, 10), crustMat);
        bag.position.set(bx + k * 0.11, 1.15, 0.02); bag.rotation.set(0.32, 0, k * 0.22); stall.add(bag);
      }
    } else {
      const boule = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), crustMat); boule.scale.set(1.15, 0.68, 1.05); boule.position.set(bx, 1.10, 0.04);
      const flour = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), paleCrust); flour.scale.set(1.0, 0.25, 0.9); flour.position.set(bx, 1.24, 0.04);
      stall.add(boule, flour);
    }
  }
  g.add(stall);

  // Burlap Flour Sacks & Stacked Birch Firewood
  const sackMat = mats.makePlasterMat(0xe5d6b8);
  for (let s = 0; s < 2; s++) {
    const sack = new THREE.Mesh(sculptOrganicGeo(new THREE.SphereGeometry(0.34, 16, 12), 0.04, 900 + s), sackMat);
    sack.scale.set(0.95, 1.28, 0.85); sack.position.set(-W * 0.40 - s * 0.46, 0.42, frontZ + 0.56 + s * 0.10); sack.castShadow = true; g.add(sack);
  }
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3 - row; col++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.68, 8), darkWood);
      log.rotation.x = Math.PI / 2; log.position.set(W * 0.43 + (col - (2 - row) * 0.5) * 0.18, 0.10 + row * 0.15, frontZ + 0.52); g.add(log);
    }
  }

  // Striped Awning + Arabic Sign (`المخبز`)
  const awn = new THREE.Mesh(boxC(W * 0.84, 0.12, 1.55, 0.03), mats.makeAwningMat());
  awn.position.set(0, 3.48, frontZ + 0.78); awn.rotation.x = 0.24; awn.castShadow = true;
  g.add(awn);
  const signTex = makeArabicSignTexture('المخبز', { subText: 'خبز الصباح الدافئ', bgHex: '#4c2614', borderHex: '#e4b354', textHex: '#fff5dc', fontSize: 62, subFontSize: 28 });
  const signBoard = new THREE.Mesh(boxC(3.48, 0.92, 0.14, 0.03), darkWood); signBoard.position.set(0, 4.48, frontZ + 0.18);
  const signFace = new THREE.Mesh(new THREE.PlaneGeometry(3.34, 0.82), new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffe4b0, emissiveMap: signTex, emissiveIntensity: isNight ? 0.52 : 0.14, roughness: 0.62 }));
  signFace.position.set(0, 4.48, frontZ + 0.265);
  g.add(signBoard, signFace);

  // Upper Floor Crafted Recessed Louvered Windows + Leafy Windowboxes!
  for (const [wy, rowIdx] of [[WORLD.BALCONY_Y + 1.48, 0], [WORLD.BALCONY_Y + 4.72, 1]]) {
    for (const wx of [-W * 0.23, W * 0.23]) {
      const win = createCraftedWindow(mats, {
        width: 1.40, height: 1.80, isNight, shutterHex: 0x8c3f28, trimHex: 0xb5a690,
        withShutters: true, withFlowerbox: true, flowerHex: rowIdx === 0 ? 0xe0485a : 0xf2ad38,
        seed: seed + rowIdx * 23 + Math.round(wx * 7),
      });
      win.position.set(wx, wy, frontZ);
      g.add(win);
    }
  }

  return { root: g, chimneyTopLocal: new THREE.Vector3(W * 0.28, H + 3.05, -0.4) };
}

function buildBespokeBarberShop(mats, isNight, seed = 202) {
  const g = new THREE.Group();
  const W = 8.4, D = 5.4, H = 11.4;
  const frontZ = D * 0.5;
  const wallMat = mats.makePlasterMat(0xbad1cc, { vertexColors: true });
  const creamTrim = mats.makeStoneMat(0xdcd3c2);
  const tealWood = mats.makeTimberMat(0x1c4e64);
  const darkWood = mats.makeTimberMat(0x482f1c);
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd0d8e0, metalness: 0.88, roughness: 0.22 });
  const brassMat = mats.makeBrassMat(0xdca544);

  const bodyGeo = boxC(W, H, D, 0.08);
  applyVerticalAOGradient(bodyGeo, { bottomColor: 0x6e7b7a, topColor: 0xf4faf8, bottomPower: 0.46 });
  const body = new THREE.Mesh(bodyGeo, wallMat); body.position.y = H * 0.5; body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  addArchitecturalTrimToBuilding(g, mats, {
    width: W, height: H, depth: D, plinthHex: 0xb8ad9c, trimHex: 0xe4dac6,
    withQuoins: true, withBalcony: true, balconyY: WORLD.BALCONY_Y, withDownspout: true,
  });
  addTiledPitchedRoof(g, mats, { width: W, depth: D, baseY: H, peakH: 2.1, tileHex: 0xb6543a, seed });

  // Crafted Painted Teal Barber Door + Flippable `مغلق للراحة` Sign!
  const bDoor = createCraftedDoor(mats, {
    width: 1.74, height: WORLD.DOOR_HEIGHT, isNight,
    doorHex: 0x1f5266, trimHex: 0xe4dac6, withTransom: false, withStep: true, withLantern: false,
  });
  bDoor.position.set(-W * 0.22, 0, frontZ);
  g.add(bDoor);
  const fTex = makeArabicSignTexture('مغلق للراحة', { width: 384, height: 156, bgHex: '#6b1d1c', borderHex: '#f0c670', textHex: '#fff5e0', fontSize: 52 });
  const fPlate = new THREE.Mesh(boxC(1.16, 0.46, 0.04, 0.015), darkWood); fPlate.position.set(-W * 0.22, 2.02, frontZ + 0.24);
  const fFace = new THREE.Mesh(new THREE.PlaneGeometry(1.10, 0.40), new THREE.MeshStandardMaterial({ map: fTex, emissive: 0xffe4b8, emissiveMap: fTex, emissiveIntensity: isNight ? 0.45 : 0.12 }));
  fFace.position.set(-W * 0.22, 2.02, frontZ + 0.27);
  g.add(fPlate, fFace);

  // UPGRADED REAL 3D RECESSED BARBER DISPLAY WINDOW (Sculpted Red Vintage Barber Chair, Chrome Footrest, Vanity Counter, Tonic Bottles & Brass Mirror!)
  const winX = W * 0.20, winY = 2.02;
  const fTop = new THREE.Mesh(boxC(3.08, 0.16, 0.34, 0.03), tealWood); fTop.position.set(winX, winY + 1.08, frontZ + 0.10);
  const fBot = new THREE.Mesh(boxC(3.22, 0.20, 0.46, 0.03), creamTrim); fBot.position.set(winX, winY - 1.12, frontZ + 0.16);
  const fL   = new THREE.Mesh(boxC(0.16, 2.24, 0.34, 0.03), tealWood); fL.position.set(winX - 1.46, winY, frontZ + 0.10);
  const fR   = new THREE.Mesh(boxC(0.16, 2.24, 0.34, 0.03), tealWood); fR.position.set(winX + 1.46, winY, frontZ + 0.10);
  const roomBack = new THREE.Mesh(new THREE.PlaneGeometry(2.78, 2.06), new THREE.MeshStandardMaterial({ color: 0xf4d8a4, emissive: 0xe69f3e, emissiveIntensity: isNight ? 1.25 : 0.52 }));
  roomBack.position.set(winX, winY, frontZ + 0.04);
  // Brass Framed Oval/Arch Barber Mirror + Wooden Vanity Shelf w/ Colored Tonic Bottles!
  const bMirror = new THREE.Mesh(boxC(1.18, 0.92, 0.06, 0.02), brassMat); bMirror.position.set(winX + 0.48, winY + 0.34, frontZ + 0.08);
  const bMirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.00, 0.74), new THREE.MeshStandardMaterial({ color: 0xcbe4f0, roughness: 0.12, metalness: 0.65 })); bMirrorGlass.position.set(winX + 0.48, winY + 0.34, frontZ + 0.12);
  const bShelf = new THREE.Mesh(boxC(1.22, 0.08, 0.24, 0.015), darkWood); bShelf.position.set(winX + 0.48, winY - 0.22, frontZ + 0.14);
  for (let b = 0; b < 3; b++) {
    const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.22, 8), new THREE.MeshStandardMaterial({ color: [0x2c86a8, 0x3b8c52, 0xc86a28][b], roughness: 0.18 }));
    bot.position.set(winX + 0.16 + b * 0.22, winY - 0.07, frontZ + 0.16); g.add(bot);
  }
  // Sculpted Vintage Red-Leather & Chrome Barber Chair (pedestal, footrest, cushion, curved back, headrest, chrome arms!)
  const bCh = new THREE.Group(); bCh.position.set(winX - 0.46, winY - 0.94, frontZ + 0.18);
  const redLth = mats.makeTerracottaMat(0xb82e26);
  bCh.add(
    new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.30, 0.06, 12), chromeMat),
    (() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.34, 8), chromeMat); m.position.y = 0.20; return m; })(),
    (() => { const m = new THREE.Mesh(boxC(0.56, 0.12, 0.34, 0.03), redLth); m.position.y = 0.40; return m; })(),
    (() => { const m = new THREE.Mesh(boxC(0.54, 0.48, 0.10, 0.03), redLth); m.position.set(0, 0.68, -0.14); return m; })(),
    (() => { const m = new THREE.Mesh(boxC(0.24, 0.14, 0.08, 0.025), redLth); m.position.set(0, 1.00, -0.14); return m; })(),
    (() => { const m = new THREE.Mesh(boxC(0.42, 0.04, 0.12, 0.01), chromeMat); m.position.set(0, 0.18, 0.18); return m; })(),
    (() => { const m = new THREE.Mesh(boxC(0.06, 0.22, 0.30, 0.015), chromeMat); m.position.set(-0.28, 0.56, 0.0); return m; })(),
    (() => { const m = new THREE.Mesh(boxC(0.06, 0.22, 0.30, 0.015), chromeMat); m.position.set( 0.28, 0.56, 0.0); return m; })()
  );
  const mulV = new THREE.Mesh(boxC(0.07, 2.04, 0.09, 0.012), creamTrim); mulV.position.set(winX, winY, frontZ + 0.24);
  const mulH = new THREE.Mesh(boxC(2.78, 0.07, 0.09, 0.012), creamTrim); mulH.position.set(winX, winY + 0.22, frontZ + 0.24);
  g.add(fTop, fBot, fL, fR, roomBack, bMirror, bMirrorGlass, bShelf, bCh, mulV, mulH);

  // Rotating Striped Glass Barber Pole
  const poleGroup = new THREE.Group(); poleGroup.position.set(-W * 0.41, 2.38, frontZ + 0.32);
  const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), brassMat); capTop.position.y = 0.64;
  const capBot = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), brassMat); capBot.position.y = -0.64;
  const barberPoleSpin = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 1.20, 16), new THREE.MeshStandardMaterial({ map: createBarberPoleTex(), roughness: 0.28, metalness: 0.08 }));
  poleGroup.add(capTop, capBot, barberPoleSpin);
  g.add(poleGroup);

  // Handcrafted Wrought-Iron & Slatted Waiting Bench outside Barber Shop!
  const bench = createCraftedStreetBench(mats, { woodHex: 0x5c3a20, ironHex: 0x1e3844 });
  bench.position.set(winX, 0, frontZ + 0.74);
  g.add(bench);

  // Awning + Sign (`الحلاق`)
  const awn = new THREE.Mesh(boxC(W * 0.82, 0.12, 1.50, 0.03), new THREE.MeshStandardMaterial({ color: 0x20546b, roughness: 0.88, side: THREE.DoubleSide }));
  awn.position.set(0, 3.48, frontZ + 0.74); awn.rotation.x = 0.24; awn.castShadow = true;
  const awnTrim = new THREE.Mesh(boxC(W * 0.82, 0.18, 0.06, 0.015), creamTrim); awnTrim.position.set(0, 3.24, frontZ + 1.46);
  g.add(awn, awnTrim);

  const signTex = makeArabicSignTexture('الحلاق', { bgHex: '#173e54', borderHex: '#e4b354', textHex: '#fff5dc', fontSize: 72 });
  const signBoard = new THREE.Mesh(boxC(3.25, 0.90, 0.14, 0.03), darkWood); signBoard.position.set(0, 4.48, frontZ + 0.18);
  const signFace = new THREE.Mesh(new THREE.PlaneGeometry(3.12, 0.80), new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffe4b0, emissiveMap: signTex, emissiveIntensity: isNight ? 0.52 : 0.14 }));
  signFace.position.set(0, 4.48, frontZ + 0.265);
  g.add(signBoard, signFace);

  for (const wx of [-W * 0.22, W * 0.22]) {
    const win = createCraftedWindow(mats, {
      width: 1.38, height: 1.80, isNight, shutterHex: 0x1f5266, trimHex: 0xe4dac6,
      withShutters: true, withFlowerbox: true, flowerHex: 0xf4a83a, seed: seed + Math.round(wx * 9),
    });
    win.position.set(wx, WORLD.BALCONY_Y + 1.55, frontZ);
    g.add(win);
  }
  return { root: g, barberPoleSpin };
}

function buildBespokeFamilyHome(mats, isNight, seed = 203) {
  const g = new THREE.Group();
  const W = 9.2, D = 5.8, H = 13.4;
  const frontZ = D * 0.5;
  const limeWall = mats.makePlasterMat(0xe0d1b8, { vertexColors: true });
  const stoneTrim = mats.makeStoneMat(0xb5a792);

  const bodyGeo = boxC(W, H, D, 0.09);
  applyVerticalAOGradient(bodyGeo, { bottomColor: 0x7b6a56, topColor: 0xfff8ec, bottomPower: 0.46 });
  const body = new THREE.Mesh(bodyGeo, limeWall); body.position.y = H * 0.5; body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  addArchitecturalTrimToBuilding(g, mats, {
    width: W, height: H, depth: D, plinthHex: 0xb0a089, trimHex: 0xc8b89d,
    withQuoins: true, withBalcony: true, balconyY: WORLD.BALCONY_Y, withDownspout: true,
  });
  addTiledPitchedRoof(g, mats, { width: W, depth: D, baseY: H, peakH: 2.6, tileHex: 0xbd5638, seed });
  const chim = new THREE.Mesh(boxC(0.95, 2.3, 0.95, 0.05), stoneTrim); chim.position.set(-W * 0.26, H + 1.6, -0.5);
  g.add(chim);

  // Crafted Coastal Oak Door + Archway + Lantern + Living Room Louvered Window + Climbing Bougainvillea!
  const door = createCraftedDoor(mats, {
    width: 1.80, height: WORLD.DOOR_HEIGHT, isNight,
    doorHex: 0x694226, trimHex: 0xc3b298, withTransom: true, withStep: true, withLantern: true,
  });
  door.position.set(-W * 0.18, 0, frontZ);
  g.add(door);

  const lrWin = createCraftedWindow(mats, {
    width: 1.96, height: 1.88, isNight, shutterHex: 0x285874, trimHex: 0xc3b298,
    withShutters: true, withFlowerbox: true, flowerHex: 0xe64a62, seed: seed + 19,
  });
  lrWin.position.set(W * 0.22, 2.20, frontZ);
  g.add(lrWin);

  const vine = createClimbingBougainvilleaVine(mats, { height: 6.6, seed: 612 });
  vine.position.set(W * 0.44, 0.25, frontZ + 0.16);
  g.add(vine);

  for (const [wy, rIdx] of [[WORLD.BALCONY_Y + 1.50, 0], [WORLD.BALCONY_Y + 4.95, 1]]) {
    for (const wx of [-W * 0.22, W * 0.22]) {
      const win = createCraftedWindow(mats, {
        width: 1.40, height: 1.82, isNight, shutterHex: 0x285874, trimHex: 0xc3b298,
        withShutters: true, withFlowerbox: true, flowerHex: rIdx === 0 ? 0xe64a62 : 0xf4b642,
        seed: seed + rIdx * 31 + Math.round(wx * 5),
      });
      win.position.set(wx, wy, frontZ);
      g.add(win);
    }
  }
  return { root: g, chimneyTopLocal: new THREE.Vector3(-W * 0.26, H + 2.85, -0.5) };
}

/**
 * 4) REBUILT HARBOR CARPENTER & SHIPWRIGHT PORTICO (`نجار الميناء` — Real Pitched Tiled Porch Roof,
 *    Stone-Based Braced Timber Posts, Crafted Double Doors, Sawhorse w/ Cedar Plank, Oars, Nets & Crates!)
 */
function buildBespokeCarpenterPortico(mats, isNight, seed = 305) {
  const g = new THREE.Group();
  const W = 8.8, D = 5.4, H = 12.0;
  const frontZ = D * 0.5;
  const wallMat = mats.makePlasterMat(0xd4bc95, { vertexColors: true });
  const woodMat = mats.makeTimberMat(0x5c3a20);
  const darkWood = mats.makeTimberMat(0x422816);
  const stoneMat = mats.makeStoneMat(0x8e867c);

  const bodyGeo = boxC(W, H, D, 0.08);
  applyVerticalAOGradient(bodyGeo, { bottomColor: 0x746450, topColor: 0xfdf5e6, bottomPower: 0.46 });
  const body = new THREE.Mesh(bodyGeo, wallMat); body.position.y = H * 0.5; body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  addArchitecturalTrimToBuilding(g, mats, {
    width: W, height: H, depth: D, plinthHex: 0x968c7d, trimHex: 0xc2b298,
    withQuoins: true, withBalcony: false, withDownspout: true,
  });
  addTiledPitchedRoof(g, mats, { width: W, depth: D, baseY: H, peakH: 2.3, tileHex: 0xaa4d32, seed });

  // Heavy Timber Veranda with Carved Stone Column Plinths, Diagonal Knee-Braces & Exposed Rafters!
  const porchGroup = new THREE.Group();
  porchGroup.position.set(0, 0, frontZ);
  const pBeam = new THREE.Mesh(boxC(W * 0.92, 0.24, 0.26, 0.03), darkWood);
  pBeam.position.set(0, 3.24, 1.72);
  const pRoof = new THREE.Mesh(boxC(W * 0.94, 0.14, 2.18, 0.03), mats.makeTerracottaMat(0xb65436));
  pRoof.position.set(0, 3.62, 0.98); pRoof.rotation.x = 0.28; pRoof.castShadow = true;
  porchGroup.add(pBeam, pRoof);
  // Curved terracotta tile ribs across porch roof!
  for (let t = -7; t <= 7; t++) {
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 2.12, 6, 1, false, 0, Math.PI), mats.makeTerracottaMat(t % 2 === 0 ? 0xbd5838 : 0xa5492e));
    rib.rotation.x = Math.PI / 2 + 0.28; rib.position.set(t * 0.52, 3.70, 0.98);
    porchGroup.add(rib);
  }
  for (const px of [-W * 0.42, 0.25, W * 0.42]) {
    const sPad = new THREE.Mesh(boxC(0.42, 0.46, 0.42, 0.03), stoneMat); sPad.position.set(px, 0.23, 1.72);
    const col = new THREE.Mesh(boxC(0.24, 2.86, 0.24, 0.03), woodMat); col.position.set(px, 1.86, 1.72); col.castShadow = true;
    for (const s of [-1, 1]) {
      if ((px < -3 && s < 0) || (px > 3 && s > 0)) continue;
      const brace = new THREE.Mesh(boxC(0.14, 0.72, 0.14, 0.02), darkWood);
      brace.position.set(px + s * 0.26, 2.94, 1.72); brace.rotation.z = s * -0.75;
      porchGroup.add(brace);
    }
    porchGroup.add(sPad, col);
  }
  g.add(porchGroup);

  // Arabic Sign (`نجار الميناء`)
  const signTex = makeArabicSignTexture('نجار الميناء', { bgHex: '#2c241e', borderHex: '#e0ad4c', textHex: '#fff4d8', fontSize: 64 });
  const signBoard = new THREE.Mesh(boxC(3.45, 0.90, 0.14, 0.03), darkWood); signBoard.position.set(0, 4.48, frontZ + 0.18);
  const signFace = new THREE.Mesh(new THREE.PlaneGeometry(3.30, 0.80), new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffe4b0, emissiveMap: signTex, emissiveIntensity: isNight ? 0.5 : 0.14 }));
  signFace.position.set(0, 4.48, frontZ + 0.265);
  g.add(signBoard, signFace);

  // Crafted Double Carpenter Workshop Doors + Recessed Window beside it!
  const cDoor = createCraftedDoor(mats, {
    width: 2.15, height: WORLD.DOOR_HEIGHT, isNight,
    doorHex: 0x52341e, trimHex: 0xb6a892, withTransom: false, withStep: true, withLantern: true, doubleDoor: true,
  });
  cDoor.position.set(-W * 0.20, 0, frontZ);
  const cWin = createCraftedWindow(mats, {
    width: 1.56, height: 1.68, isNight, shutterHex: 0x3b6646, trimHex: 0xb6a892,
    withShutters: true, withFlowerbox: false, seed: seed + 41,
  });
  cWin.position.set(W * 0.25, 2.05, frontZ);
  g.add(cDoor, cWin);

  // Wooden Carpenter Sawhorse cradling a cedar plank + Painted Boat Oars + Lobster Trap + Market Crates!
  const sawhorse = new THREE.Group(); sawhorse.position.set(W * 0.22, 0, frontZ + 1.05); sawhorse.rotation.y = 0.15;
  const shTop = new THREE.Mesh(boxC(1.35, 0.10, 0.16, 0.015), darkWood); shTop.position.y = 0.72;
  const plank = new THREE.Mesh(boxC(1.85, 0.06, 0.28, 0.012), mats.makePlasterMat(0xb8864c)); plank.position.y = 0.80; plank.rotation.y = 0.12;
  for (const sx of [-0.52, 0.52]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(boxC(0.08, 0.78, 0.08, 0.01), darkWood);
      leg.position.set(sx, 0.36, sz * 0.18); leg.rotation.x = sz * 0.26; sawhorse.add(leg);
    }
  }
  sawhorse.add(shTop, plank);
  g.add(sawhorse);

  for (let o = 0; o < 2; o++) {
    const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 2.85, 8), mats.makePlasterMat(0xa87a46));
    oar.position.set(W * 0.44 + o * 0.20, 1.42, frontZ + 0.34); oar.rotation.z = -0.12 + o * 0.07;
    const blade = new THREE.Mesh(boxC(0.20, 0.72, 0.04, 0.01), mats.makePlasterMat(0x285a74));
    blade.position.set(W * 0.44 + o * 0.20 + 0.14, 0.42, frontZ + 0.36);
    g.add(oar, blade);
  }
  const fishCrate = createFilledMarketCrate(mats, { contents: 'fish' }); fishCrate.position.set(-W * 0.40, 0, frontZ + 1.02); fishCrate.rotation.y = 0.24;
  const trap = createLobsterTrap(mats, 0.92); trap.position.set(W * 0.34, 0, frontZ + 1.15); trap.rotation.y = -0.45;
  g.add(fishCrate, trap);

  // Upper Story Crafted Windows + Leafy Flowerboxes!
  for (const [wy, rowIdx] of [[WORLD.BALCONY_Y + 1.55, 0], [WORLD.BALCONY_Y + 4.75, 1]]) {
    if (wy + 1.0 > H) continue;
    for (const wx of [-W * 0.24, W * 0.24]) {
      const win = createCraftedWindow(mats, {
        width: 1.40, height: 1.78, isNight, shutterHex: 0x3b6646, trimHex: 0xc2b298,
        withShutters: true, withFlowerbox: rowIdx === 0, flowerHex: 0xe64a5e, seed: seed + rowIdx * 19 + Math.round(wx * 5),
      });
      win.position.set(wx, wy, frontZ);
      g.add(win);
    }
  }
  return { root: g };
}

function createAlleyArchConnector(mats, isNight) {
  const g = new THREE.Group();
  const stoneMat = mats.makePlasterMat(0xcbb99d);
  const ironMat = mats.makeWroughtIronMat(0x282c32);
  const backSeal = new THREE.Mesh(boxC(2.2, 8.2, 0.45, 0.04), mats.makePlasterMat(0xc3b094)); backSeal.position.set(0, 4.1, -1.6);
  const topSpan = new THREE.Mesh(boxC(2.2, 3.6, 1.25, 0.05), stoneMat); topSpan.position.set(0, 6.2, 0);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.18, 8, 16, Math.PI), stoneMat); arch.position.set(0, 3.55, 0.52);
  for (let rx = -0.78; rx <= 0.78; rx += 0.26) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.75, 6), ironMat); bar.position.set(rx, 1.38, 0.25); g.add(bar);
  }
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.30, 6), new THREE.MeshStandardMaterial({ color: 0xffe49e, emissive: 0xffae3c, emissiveIntensity: isNight ? 2.2 : 0.9 }));
  lamp.position.set(0, 4.25, 0.65);
  g.add(backSeal, topSpan, arch, lamp);
  return g;
}

// =========================================================================
// 4. ZERO-OVERLAP TERRACED MEDITERRANEAN HILLSIDE VILLAGE (SOUTH HORIZON!)
// =========================================================================
function buildMediterraneanHillsideSouthSeal(mats, ambientLife, isNight) {
  const g = new THREE.Group();
  g.position.set(0, 0, WORLD.SOUTH_GATE_Z - 2.5); // Group origin z = 26.0!
  const stoneMat = mats.makePlasterMat(0xb8a890);
  const darkStone = mats.makePlasterMat(0x8e8272);

  // 1) CLEAN 5.0u-WIDE CENTRAL COBBLESTONE STAIRWAY (`x ∈ [-2.5, +2.5], z = 0.0 -> 8.8, y = 0.0 -> 3.60`)
  const stepCount = 10;
  for (let s = 0; s < stepCount; s++) {
    const sy = 0.18 + s * 0.36;
    const sz = 0.44 + s * 0.88;
    const step = new THREE.Mesh(boxC(5.0, 0.36, 0.94, 0.035), s % 2 === 0 ? stoneMat : mats.makePlasterMat(0xc0b098));
    step.position.set(0, sy, sz); step.receiveShadow = true; step.castShadow = true;
    g.add(step);
    // Stepped Horizontal Stone Parapet Blocks flanking stairs (`x = ±2.80`) — ZERO tilted intersecting wedges!
    if (s % 2 === 0) {
      for (const sx of [-2.82, 2.82]) {
        const block = new THREE.Mesh(boxC(0.58, sy + 0.85, 1.76, 0.04), darkStone);
        block.position.set(sx, (sy + 0.85) * 0.5, sz + 0.44); block.castShadow = true; block.receiveShadow = true;
        const cap = new THREE.Mesh(boxC(0.68, 0.12, 1.84, 0.03), stoneMat);
        cap.position.set(sx, sy + 0.90, sz + 0.44);
        g.add(block, cap);
      }
    }
  }
  // Potted Leafy Flowers perched neatly on the bottom & middle stone parapet caps!
  for (const [px, py, pz, flw, sd] of [
    [-2.82, 1.14, 0.88, 0xe44a5e, 571], [ 2.82, 1.14, 0.88, 0xf2b038, 572],
    [-2.82, 2.58, 4.40, 0xe8627a, 573], [ 2.82, 2.58, 4.40, 0xe44a5e, 574],
  ]) {
    const pot = createLeafyPlanterShrub(mats, { potType: 'terracotta', flowerHex: flw, leafCount: 22, scale: 0.72, seed: sd });
    pot.position.set(px, py, pz); g.add(pot);
  }

  // 2) UPPER STONE LANDING PLAZA (`z = 8.8 -> 13.6, y = 3.60`) + MEDITERRANEAN VILLAGE STONE ARCHWAY!
  const landing = new THREE.Mesh(boxC(19.0, 3.60, 7.6, 0.05), darkStone);
  landing.position.set(0, 1.80, 12.6); landing.receiveShadow = true;
  g.add(landing);
  // Decorative Carved Stone Archway w/ Keystones (slender open profile so Hilltop Villa shines cleanly through & above!)
  for (const sx of [-2.82, 2.82]) {
    const pier = new THREE.Mesh(boxC(0.74, 4.1, 0.82, 0.04), stoneMat);
    pier.position.set(sx, 3.60 + 2.05, 9.0); pier.castShadow = true;
    const cap = new THREE.Mesh(boxC(0.92, 0.18, 0.98, 0.03), mats.makePlasterMat(0xcac0ac));
    cap.position.set(sx, 7.68, 9.0);
    g.add(pier, cap);
  }
  const archRing = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.30, 10, 24, Math.PI), stoneMat);
  archRing.position.set(0, 7.45, 9.0);
  // Raised carved stone voussoir keystones crowning the arch!
  for (let k = -3; k <= 3; k++) {
    const ka = Math.PI * 0.5 + k * 0.34;
    const ks = new THREE.Mesh(boxC(0.28, 0.44, 0.42, 0.025), mats.makePlasterMat(0xc8bba4));
    ks.position.set(Math.cos(ka) * 2.78, 7.45 + Math.sin(ka) * 2.78, 9.0);
    ks.rotation.z = ka - Math.PI * 0.5;
    g.add(ks);
  }
  const archLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.38, 6), new THREE.MeshStandardMaterial({ color: 0xffe6a6, emissive: 0xffb242, emissiveIntensity: isNight ? 2.4 : 1.0 }));
  archLamp.position.set(0, 9.62, 9.0);
  g.add(archRing, archLamp);

  // 3) ZERO-OVERLAP COLORFUL TERRACED MEDITERRANEAN COTTAGES (Front AND Stair-Facing Side Walls + Rich Center Hilltop Villa!)
  const cottages = [
    { x: -7.0, y: 0.0, z:  3.4, w: 5.8, h: 8.8, d: 4.4, col: 0xe3a57d, sh: 0x2c5e74, roof: 0xb85234, sd: 511, door: true, sideStair: -1 },
    { x:  7.0, y: 0.0, z:  3.4, w: 5.8, h: 9.2, d: 4.4, col: 0xc2d8dc, sh: 0x8a4228, roof: 0xc45e3e, sd: 512, door: true, sideStair:  1 },
    { x: -7.2, y: 3.6, z: 14.6, w: 6.0, h: 8.6, d: 4.4, col: 0xecdbb6, sh: 0x3b6c4a, roof: 0xae4c30, sd: 513, door: false, sideStair: 0 },
    { x:  7.2, y: 3.6, z: 14.6, w: 6.0, h: 9.0, d: 4.4, col: 0xe5bf8a, sh: 0x2a5470, roof: 0xc05c3c, sd: 514, door: false, sideStair: 0 },
    { x: -13.2, y: 2.2, z: 9.6, w: 6.2, h: 9.4, d: 4.6, col: 0xe7d2bc, sh: 0x7a3e28, roof: 0xb85438, sd: 515, door: false, sideStair: 0 },
    { x:  13.2, y: 2.2, z: 9.6, w: 6.2, h: 9.2, d: 4.6, col: 0xd0dfd0, sh: 0x2d586e, roof: 0xba5638, sd: 516, door: false, sideStair: 0 },
    { x:   0.0, y: 4.6, z: 17.8, w: 7.8, h: 10.6, d: 4.8, col: 0xefe0c4, sh: 0x2a5c78, roof: 0xc45c3c, sd: 517, door: true, isHeroVilla: true, sideStair: 0 },
  ];
  for (const c of cottages) {
    const cg = new THREE.Group();
    cg.position.set(c.x, c.y, c.z);
    cg.rotation.y = Math.PI; // Facing North (-Z) right toward the town square!
    const bGeo = boxC(c.w, c.h, c.d, 0.08);
    applyVerticalAOGradient(bGeo, { bottomColor: 0x7a6856, topColor: 0xfff8ec, bottomPower: 0.46 });
    const body = new THREE.Mesh(bGeo, mats.makePlasterMat(c.col, { vertexColors: true }));
    body.position.y = c.h * 0.5; body.castShadow = true; body.receiveShadow = true;
    cg.add(body);
    addArchitecturalTrimToBuilding(cg, mats, {
      width: c.w, height: c.h, depth: c.d, plinthHex: 0x9c8f7d, trimHex: 0xcabaa0,
      withQuoins: true, withBalcony: c.h >= 9.0, balconyY: c.isHeroVilla ? 4.85 : 4.45, withDownspout: true,
    });
    addTiledPitchedRoof(cg, mats, { width: c.w, depth: c.d, baseY: c.h, peakH: 2.0, tileHex: c.roof, seed: c.sd });

    const fz = c.d * 0.5;
    if (c.isHeroVilla) {
      // RICHLY DETAILED CENTER HILLTOP VILLA (3 full stories of crafted shuttered windows, flowerboxes, balcony, vine & cornice!)
      const vDoor = createCraftedDoor(mats, {
        width: 1.78, height: 2.95, isNight, doorHex: 0x5c3820, trimHex: 0xcabaa0,
        withTransom: true, withStep: true, withLantern: true,
      });
      vDoor.position.set(0, 0, fz);
      cg.add(vDoor);
      for (const sx of [-2.45, 2.45]) {
        const gw = createCraftedWindow(mats, {
          width: 1.24, height: 1.62, isNight, shutterHex: c.sh, trimHex: 0xcabaa0,
          withShutters: true, withFlowerbox: true, flowerHex: 0xe44a5e, seed: c.sd + (sx > 0 ? 7 : 3),
        });
        gw.position.set(sx, 2.25, fz); cg.add(gw);
      }
      // Mid-story (y=6.2) AND Upper-story (y=8.85) windows clearly shining ABOVE the stone village arch!
      for (const [wy, rIdx] of [[6.25, 0], [8.85, 1]]) {
        for (const wx of [-2.35, 0.0, 2.35]) {
          const uw = createCraftedWindow(mats, {
            width: wx === 0 ? 1.38 : 1.18, height: rIdx === 1 ? 1.36 : 1.64, isNight,
            shutterHex: rIdx === 1 ? 0x8a3f28 : c.sh, trimHex: 0xcabaa0,
            withShutters: true, withFlowerbox: true, flowerHex: rIdx === 0 ? 0xe44a5e : 0xf4be3c,
            seed: c.sd + rIdx * 31 + Math.round(wx * 5),
          });
          uw.position.set(wx, wy, fz); cg.add(uw);
        }
      }
      const vVine = createClimbingBougainvilleaVine(mats, { height: 7.4, seed: 625 });
      vVine.position.set(-3.45, 0.3, fz + 0.14); cg.add(vVine);
    } else {
      if (c.door) {
        const dr = createCraftedDoor(mats, {
          width: 1.56, height: 2.85, isNight, doorHex: 0x5c3a22, trimHex: 0xc8b89d,
          withTransom: false, withStep: true, withLantern: true,
        });
        dr.position.set(-c.w * 0.22, 0, fz); cg.add(dr);
      }
      for (const [wy, row] of [[2.25, 0], [5.85, 1]]) {
        if (wy + 1.1 > c.h) continue;
        for (const wx of [-c.w * 0.23, c.w * 0.23]) {
          if (row === 0 && c.door && wx < 0) continue;
          const win = createCraftedWindow(mats, {
            width: 1.24, height: 1.58, isNight, shutterHex: c.sh, trimHex: 0xcabaa0,
            withShutters: true, withFlowerbox: row === 1, flowerHex: c.sd % 2 === 0 ? 0xe44a5e : 0xf2b238,
            seed: c.sd + row * 17 + Math.round(wx * 5),
          });
          win.position.set(wx, wy, fz); cg.add(win);
        }
      }
      // FULL CRAFTED SIDE-WALL DETAILS ON STAIR-FACING WALLS OF LEFT & RIGHT HILLSIDE HOUSES (ZERO BLANK SIDE WALLS!)
      if (c.sideStair !== 0) {
        // Because cg is rotated Math.PI, local -X faces +X world (stairs for Left house) and local +X faces -X world (stairs for Right house)!
        const sideLocalX = c.sideStair < 0 ? -c.w * 0.5 : c.w * 0.5;
        const sideRotY = c.sideStair < 0 ? -Math.PI / 2 : Math.PI / 2;
        for (const [wy, row] of [[2.65, 0], [6.05, 1]]) {
          const swin = createCraftedWindow(mats, {
            width: 1.22, height: 1.56, isNight, shutterHex: c.sh, trimHex: 0xcabaa0,
            withShutters: true, withFlowerbox: true, flowerHex: row === 0 ? 0xf2b238 : 0xe44a5e,
            seed: c.sd + 90 + row * 11,
          });
          swin.position.set(sideLocalX, wy, 0.0); swin.rotation.y = sideRotY;
          cg.add(swin);
        }
        // Climbing Bougainvillea Vine + Stone Quoins framing the stair-facing side wall!
        const sVine = createClimbingBougainvilleaVine(mats, { height: 6.2, seed: c.sd + 300 });
        sVine.position.set(sideLocalX + (c.sideStair < 0 ? -0.14 : 0.14), 0.35, 1.45);
        sVine.rotation.y = sideRotY;
        cg.add(sVine);
      }
    }
    g.add(cg);
  }

  // 4) SCULPTED DRAPED LAUNDRY LINE strung cleanly between Lower Left & Right Cottages (`x = -4.1 -> +4.1`)!
  const laundry = createDrapedLaundryLine(mats, ambientLife, [-4.15, 7.1, 2.4], [4.15, 7.1, 2.4], 0.72);
  g.add(laundry);

  // 5) BRANCHED LEAFY OLIVE & LEMON TREES STRICTLY IN OPEN TERRACE POCKETS (`>= 2.8u` CLEAR OF EVERY WALL!)
  for (const [tx, ty, tz, sp, sd] of [
    [-6.6, 1.8,  8.8, 'olive', 540],
    [ 6.6, 1.8,  8.8, 'lemon', 541],
    [-3.6, 3.6, 14.4, 'pine',  542],
    [ 3.6, 3.6, 14.4, 'olive', 543],
  ]) {
    const tr = createLeafyOliveTree(mats, { seed: sd, scale: 0.88, species: sp });
    tr.position.set(tx, ty, tz);
    g.add(tr);
    if (ambientLife) ambientLife.registerSway(tr, 0.018, 1.1, sd * 0.2);
  }

  return g;
}

// =========================================================================
// 5. HANDCRAFTED MARITIME TIMBER BOATHOUSE EXTERIOR (`ورشة القوارب` — COMPLETE V3 MAKEOVER!)
// =========================================================================
function buildHandcraftedBoathouseExterior(mats, atmosScene, isNight) {
  const wsGroup = new THREE.Group();
  wsGroup.name = 'HandcraftedMaritimeBoathouse';
  wsGroup.position.set(WORLD.WORKSHOP_EXT.x, WORLD.PIER_Y, WORLD.WORKSHOP_EXT.z);

  const stoneMat = mats.makeStoneMat(isNight ? 0x5c6472 : 0x867f75);
  const plankWall = mats.makeTimberMat(isNight ? 0x354d62 : 0x3d5870);  // Weathered maritime blue-grey timber!
  const battenMat = mats.makeTimberMat(isNight ? 0x253748 : 0x2d4254);
  const timberDark = mats.makeTimberMat(0x462d1a);
  const timberWarm = mats.makeTimberMat(0x78502e);
  const ironMat = mats.makeWroughtIronMat(0x282c34);
  const brassMat = mats.makeBrassMat(0xdca442);

  // 1) Heavy Stone Foundation Plinth + Timber Sill Beams
  const plinth = new THREE.Mesh(boxC(8.6, 0.72, 11.7, 0.05), stoneMat);
  plinth.position.set(0.0, 0.36, 0); plinth.castShadow = true; plinth.receiveShadow = true;
  wsGroup.add(plinth);

  // 2) Main Boathouse Shell with Real Recessed Hollow Doorway Alcove (`x = -4.1`)
  const wsBack = new THREE.Mesh(boxC(5.2, 6.2, 11.4, 0.06), plankWall); wsBack.position.set(1.5, 3.1, 0); wsBack.castShadow = true; wsBack.receiveShadow = true;
  const wsFrontL = new THREE.Mesh(boxC(3.2, 6.2, 4.05, 0.05), plankWall); wsFrontL.position.set(-2.5, 3.1, 3.68); wsFrontL.castShadow = true; wsFrontL.receiveShadow = true;
  const wsFrontR = new THREE.Mesh(boxC(3.2, 6.2, 4.05, 0.05), plankWall); wsFrontR.position.set(-2.5, 3.1, -3.68); wsFrontR.castShadow = true; wsFrontR.receiveShadow = true;
  const wsFrontTop = new THREE.Mesh(boxC(3.2, 2.55, 3.4, 0.05), plankWall); wsFrontTop.position.set(-2.5, 4.925, 0); wsFrontTop.castShadow = true;
  wsGroup.add(wsBack, wsFrontL, wsFrontR, wsFrontTop);

  // 3) Physical Board-and-Batten Vertical Timber Strips + Exposed Heavy Oak Corner Posts & Braces!
  for (let bz = -5.4; bz <= 5.41; bz += 0.60) {
    if (Math.abs(bz) < 1.65) {
      // Short battens above the doorway
      const tb = new THREE.Mesh(boxC(0.07, 2.45, 0.09, 0.01), battenMat);
      tb.position.set(-4.12, 4.92, bz); wsGroup.add(tb);
    } else {
      const fb = new THREE.Mesh(boxC(0.07, 5.48, 0.09, 0.01), battenMat);
      fb.position.set(-4.12, 3.45, bz); wsGroup.add(fb);
    }
  }
  for (let bx = -3.8; bx <= 3.81; bx += 0.65) {
    const sb = new THREE.Mesh(boxC(0.09, 5.48, 0.07, 0.01), battenMat);
    sb.position.set(bx, 3.45, 5.72); wsGroup.add(sb);
  }
  // Heavy Exposed Dark-Oak Corner Posts, Eave Beams & Diagonal Knee-Braces!
  for (const [cx, cz] of [[-4.08, 5.66], [-4.08, -5.66], [4.08, 5.66], [4.08, -5.66]]) {
    const post = new THREE.Mesh(boxC(0.32, 6.28, 0.32, 0.03), timberDark);
    post.position.set(cx, 3.14, cz); post.castShadow = true; wsGroup.add(post);
  }
  const eaveBeamW = new THREE.Mesh(boxC(0.34, 0.30, 11.7, 0.03), timberDark); eaveBeamW.position.set(-4.12, 6.10, 0);
  const eaveBeamS = new THREE.Mesh(boxC(8.50, 0.30, 0.34, 0.03), timberDark); eaveBeamS.position.set(0, 6.10, 5.72);
  const midGirtS  = new THREE.Mesh(boxC(8.46, 0.22, 0.24, 0.025), timberDark); midGirtS.position.set(0, 3.85, 5.72);
  wsGroup.add(eaveBeamW, eaveBeamS, midGirtS);

  // 4) OVERHANGING PITCHED TERRACOTTA BARREL-TILE ROOF + TRIANGULAR TIMBER GABLE TRUSS + STOVE CHIMNEY!
  const roofPivot = new THREE.Group();
  roofPivot.rotation.y = Math.PI / 2; // Ridge runs North-South so slopes shed cleanly West & East!
  addTiledPitchedRoof(roofPivot, mats, { width: 11.6, depth: 8.4, baseY: 6.15, peakH: 2.55, tileHex: 0xa64a32, seed: 590 });
  wsGroup.add(roofPivot);

  // Triangular Timber Gable Wall & Decorative Truss Beams on South & North Ends!
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-4.15, 0); gableShape.lineTo(4.15, 0); gableShape.lineTo(0, 2.48); gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.28, bevelEnabled: false });
  for (const gz of [5.48, -5.74]) {
    const gable = new THREE.Mesh(gableGeo, timberWarm);
    gable.position.set(0, 6.15, gz); gable.castShadow = true;
    wsGroup.add(gable);
  }
  // Exposed Gable King-Post & Circular Maritime Louver Vent on South Gable!
  const kingPost = new THREE.Mesh(boxC(0.24, 2.30, 0.16, 0.02), timberDark); kingPost.position.set(0, 7.30, 5.78);
  const ventRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.07, 8, 16), timberDark); ventRim.position.set(0, 7.15, 5.82);
  const ventBack = new THREE.Mesh(new THREE.CircleGeometry(0.38, 16), mats.makePlasterMat(0x28323c)); ventBack.position.set(0, 7.15, 5.79);
  wsGroup.add(kingPost, ventRim, ventBack);

  // Rusty Forged-Iron Workshop Stove Chimney Pipe + Rain Cap + Rising Wispy Smoke!
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 2.45, 10), ironMat); pipe.position.set(1.4, 8.6, -2.6);
  const pipeCap = new THREE.Mesh(new THREE.ConeGeometry(0.40, 0.26, 10), ironMat); pipeCap.position.set(1.4, 9.96, -2.6);
  wsGroup.add(pipe, pipeCap);

  // 5) REAL 3D WORKSHOP INTERIOR VISIBLE THROUGH AJAR DOOR CRACK!
  const wsAlcoveBack = new THREE.Mesh(boxC(0.18, 3.6, 3.5, 0.02), mats.makePlasterMat(0x523620)); wsAlcoveBack.position.set(-1.15, 1.8, 0);
  const wsInnerBench = new THREE.Mesh(boxC(1.25, 1.05, 2.8, 0.03), timberWarm); wsInnerBench.position.set(-1.85, 0.525, 0);
  const wsInnerEngine = new THREE.Mesh(boxC(0.75, 0.65, 0.85, 0.04), ironMat); wsInnerEngine.position.set(-1.85, 1.38, -0.2);
  const wsInnerLamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffe8aa, emissive: 0xffa634, emissiveIntensity: 3.0 })); wsInnerLamp.position.set(-2.35, 2.72, 0);
  const wsInnerPt = new THREE.PointLight(0xffaa42, isNight ? 22.0 : 8.0, 10.0, 2); wsInnerPt.position.set(-2.35, 2.35, 0);
  wsGroup.add(wsAlcoveBack, wsInnerBench, wsInnerEngine, wsInnerLamp, wsInnerPt);

  // 6) THREE WIDE TIMBER-AND-STONE ENTRANCE STEPS (EXACT WORLD.BOATHOUSE_STEPS CONTRACT -> 0.00cm SINK!)
  const stepMat = mats.makeStoneMat(isNight ? 0x6b6760 : 0x928a7c);
  // World x = 10.4 + localX: Step0 [4.46..5.02] (center -5.66), Step1 [5.02..5.58] (center -5.10), Step2/Landing [5.58..6.22] (center -4.50)
  const stepConfigs = [
    { localX: -5.66, w: 0.56, topY: 0.22, mat: timberWarm },
    { localX: -5.10, w: 0.56, topY: 0.44, mat: timberWarm },
    { localX: -4.50, w: 0.64, topY: 0.66, mat: stepMat },
  ];
  for (const sc of stepConfigs) {
    const st = new THREE.Mesh(boxC(sc.w, sc.topY, 3.86, 0.025), sc.mat);
    st.position.set(sc.localX, sc.topY * 0.5, 0); st.castShadow = true; st.receiveShadow = true;
    wsGroup.add(st);
  }
  // Sturdy timber step cheek rails & iron mooring posts flanking the wide steps (`z = ±1.98`)!
  for (const sz of [-1.98, 1.98]) {
    const cheek = new THREE.Mesh(boxC(1.76, 0.48, 0.16, 0.025), timberDark);
    cheek.position.set(-5.06, 0.34, sz); cheek.rotation.z = 0.36;
    const nPost = new THREE.Mesh(boxC(0.18, 1.15, 0.18, 0.025), timberDark);
    nPost.position.set(-5.92, 0.58, sz); nPost.castShadow = true;
    wsGroup.add(cheek, nPost);
  }

  const jambL = new THREE.Mesh(boxC(0.28, 3.60, 0.24, 0.03), timberDark); jambL.position.set(-4.14, 2.46,  1.72);
  const jambR = new THREE.Mesh(boxC(0.28, 3.60, 0.24, 0.03), timberDark); jambR.position.set(-4.14, 2.46, -1.72);
  const lintel = new THREE.Mesh(boxC(0.38, 0.28, 3.96, 0.03), timberDark); lintel.position.set(-4.16, 4.30, 0);
  // Warm 4-pane glowing transom window directly above the double barn doors!
  const trPane = new THREE.Mesh(new THREE.PlaneGeometry(3.16, 0.44), new THREE.MeshStandardMaterial({ color: 0xffe29c, emissive: 0xffa838, emissiveIntensity: isNight ? 1.8 : 0.65 }));
  trPane.position.set(-4.16, 3.94, 0); trPane.rotation.y = -Math.PI / 2;
  wsGroup.add(jambL, jambR, lintel, trPane);

  function buildBarnDoorLeaf(sideSign) {
    const leafGrp = new THREE.Group();
    const w = 1.58, h = 2.96;
    const midZ = -sideSign * w * 0.5;
    // Deep recessed tongue-and-groove individual vertical cedar planks (ZERO flat orange box!)
    const plankCount = 5;
    const pw = (w - 0.20) / plankCount;
    for (let p = 0; p < plankCount; p++) {
      const pz = -sideSign * (0.10 + (p + 0.5) * pw);
      const plk = new THREE.Mesh(boxC(0.11, h - 0.16, pw - 0.022, 0.012), mats.makePlasterMat(p % 2 === 0 ? 0x764c2a : 0x674123));
      plk.position.set(0.01, h * 0.5, pz); plk.castShadow = true;
      leafGrp.add(plk);
    }
    // Deep chamfered outer framing stiles & top/mid/bottom rails!
    const topRail = new THREE.Mesh(boxC(0.18, 0.24, w, 0.022), timberDark); topRail.position.set(-0.02, h - 0.12, midZ);
    const botRail = new THREE.Mesh(boxC(0.18, 0.26, w, 0.022), timberDark); botRail.position.set(-0.02, 0.13, midZ);
    const midRail = new THREE.Mesh(boxC(0.18, 0.22, w, 0.022), timberDark); midRail.position.set(-0.02, h * 0.48, midZ);
    const stileA  = new THREE.Mesh(boxC(0.18, h, 0.18, 0.02), timberDark); stileA.position.set(-0.02, h * 0.5, -sideSign * 0.09);
    const stileB  = new THREE.Mesh(boxC(0.18, h, 0.18, 0.02), timberDark); stileB.position.set(-0.02, h * 0.5, -sideSign * (w - 0.09));
    // Glowing 4-pane recessed upper workshop door window inset in upper half of EACH door leaf!
    const wFrame = new THREE.Mesh(boxC(0.16, 0.88, 0.92, 0.018), timberDark); wFrame.position.set(-0.02, h * 0.72, midZ);
    const wGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.72), new THREE.MeshStandardMaterial({ color: 0xffe49e, emissive: 0xffa634, emissiveIntensity: isNight ? 1.65 : 0.55 }));
    wGlass.position.set(-0.11, h * 0.72, midZ); wGlass.rotation.y = -Math.PI / 2;
    const wMulV = new THREE.Mesh(boxC(0.05, 0.74, 0.055, 0.008), timberDark); wMulV.position.set(-0.12, h * 0.72, midZ);
    const wMulH = new THREE.Mesh(boxC(0.05, 0.055, 0.78, 0.008), timberDark); wMulH.position.set(-0.12, h * 0.72, midZ);
    // Lower diagonal oak brace
    const lowBrace = new THREE.Mesh(boxC(0.15, 1.32, 0.16, 0.018), timberDark);
    lowBrace.position.set(-0.02, h * 0.25, midZ); lowBrace.rotation.x = sideSign * -0.78;
    // Forged Iron T-Hinges with raised rivet heads + Heavy Iron Ring Handle & Latch Plate!
    for (const hy of [0.46, 2.52]) {
      const strap = new THREE.Mesh(boxC(0.045, 0.11, 0.78, 0.008), ironMat); strap.position.set(-0.11, hy, -sideSign * 0.42);
      const tBar  = new THREE.Mesh(boxC(0.05, 0.34, 0.10, 0.008), ironMat); tBar.position.set(-0.11, hy, -sideSign * 0.10);
      leafGrp.add(strap, tBar);
    }
    const latchPlate = new THREE.Mesh(boxC(0.05, 0.34, 0.14, 0.01), ironMat); latchPlate.position.set(-0.11, h * 0.48, -sideSign * (w - 0.22));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.024, 6, 12), brassMat);
    ring.rotation.y = Math.PI / 2; ring.position.set(-0.15, h * 0.46, -sideSign * (w - 0.22));
    leafGrp.add(topRail, botRail, midRail, stileA, stileB, wFrame, wGlass, wMulV, wMulH, lowBrace, latchPlate, ring);
    return leafGrp;
  }

  // Swing BOTH Barn Doors INWARD (+X into glowing workshop alcove!) so Step 3 landing (`x=5.72`) is 100% OPEN!
  // Note: buildBarnDoorLeaf(1) extends -Z so Ry = -0.95 swings free edge to +X (INWARD); Leaf(-1) extends +Z so Ry = +0.20 swings +X (INWARD)!
  const wsDoorL = new THREE.Group(); wsDoorL.position.set(-4.18, 0.66, 1.60);
  wsDoorL.add(buildBarnDoorLeaf(1)); wsDoorL.rotation.y = -0.95;
  const wsDoorR = new THREE.Group(); wsDoorR.position.set(-4.18, 0.66, -1.60);
  wsDoorR.add(buildBarnDoorLeaf(-1)); wsDoorR.rotation.y = 0.20;
  wsGroup.add(wsDoorL, wsDoorR);

  // 7) CRAFTED RECESSED HARBOR WINDOWS + SIGNBOARD + MARITIME HANGING LANTERN + STRAPPED LIFEBUOYS!
  const wsWestWin = createCraftedWindow(mats, {
    width: 1.58, height: 1.68, isNight, shutterHex: 0x5c361e, trimHex: 0x462d1a,
    withShutters: true, withFlowerbox: false, seed: 507,
  });
  wsWestWin.position.set(-4.12, 2.68, -3.72); wsWestWin.rotation.y = -Math.PI / 2;
  wsGroup.add(wsWestWin);

  const wsSouthWin = createCraftedWindow(mats, {
    width: 1.92, height: 1.72, isNight, shutterHex: 0x5c361e, trimHex: 0x462d1a,
    withShutters: true, withFlowerbox: true, flowerHex: 0xe64a5e, seed: 509,
  });
  wsSouthWin.position.set(-0.4, 2.55, 5.72);
  wsGroup.add(wsSouthWin);

  // Framed Cedar Arabic Sign (`ورشة القوارب`) cleanly mounted above Transom with Iron Hanging Chains!
  const wsSignTex = makeArabicSignTexture('ورشة القوارب', { bgHex: '#203142', borderHex: '#e2ae4e', textHex: '#fff4d8', fontSize: 60 });
  const wsSign = new THREE.Mesh(boxC(0.18, 1.08, 4.02, 0.03), timberDark); wsSign.position.set(-4.24, 4.86, 0);
  const wsSignFace = new THREE.Mesh(new THREE.PlaneGeometry(3.84, 0.94), new THREE.MeshStandardMaterial({ map: wsSignTex, emissive: 0xffe0a4, emissiveMap: wsSignTex, emissiveIntensity: isNight ? 0.58 : 0.16 }));
  wsSignFace.position.set(-4.35, 4.86, 0); wsSignFace.rotation.y = -Math.PI / 2;
  // Wall-mounted Ornate Ship's Lantern hanging beside sign
  const lanArm = new THREE.Mesh(boxC(0.62, 0.07, 0.07, 0.01), ironMat); lanArm.position.set(-4.42, 4.22, 2.25);
  const lanCap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 6), brassMat); lanCap.position.set(-4.68, 4.08, 2.25);
  const lanGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.34, 6), new THREE.MeshStandardMaterial({ color: 0xffe6a6, emissive: 0xffa838, emissiveIntensity: isNight ? 2.6 : 1.1 }));
  lanGlass.position.set(-4.68, 3.84, 2.25);
  const wsLight = new THREE.PointLight(0xffa43c, isNight ? 24.0 : 8.0, 16.0, 2); wsLight.position.set(-5.2, 2.8, 0.2);
  wsGroup.add(wsSign, wsSignFace, lanArm, lanCap, lanGlass, wsLight);

  // Handcrafted Red-and-White Strapped Lifebuoys (ZERO plain red donuts!)
  const buoyW = createStrappedLifebuoy(mats, 1.0);
  buoyW.position.set(-4.26, 2.48, 3.55); buoyW.rotation.y = -Math.PI / 2;
  const buoyS = createStrappedLifebuoy(mats, 1.05);
  buoyS.position.set(-2.65, 2.55, 5.84);
  wsGroup.add(buoyW, buoyS);

  // 8) AUTHENTIC MARITIME EXTERIOR PROPS: Wooden Skiff Hull Ribs on Sawhorses, Forged Ship Anchor, Oars & Lobster Traps!
  const skiff = new THREE.Group(); skiff.position.set(-4.85, 0, -3.55); skiff.rotation.y = 0.08;
  const skKeel = new THREE.Mesh(boxC(0.14, 0.14, 3.2, 0.02), timberWarm); skKeel.position.y = 0.62; skiff.add(skKeel);
  for (let r = 0; r < 5; r++) {
    const rb = new THREE.Mesh(new THREE.TorusGeometry(0.56 * (0.65 + Math.sin(((r + 0.5) / 5) * Math.PI) * 0.45), 0.045, 6, 12, Math.PI), timberWarm);
    rb.rotation.z = Math.PI; rb.position.set(0, 1.18, -1.2 + r * 0.60); skiff.add(rb);
  }
  for (const tz of [-0.9, 0.9]) {
    const trs = new THREE.Mesh(boxC(0.86, 0.60, 0.14, 0.02), timberDark); trs.position.set(0, 0.30, tz); skiff.add(trs);
  }
  const anchor = createShipAnchor(mats, 1.0); anchor.position.set(-4.52, 0.02, 2.45); anchor.rotation.set(0, 0.35, 0.24);
  const trap1 = createLobsterTrap(mats, 0.95); trap1.position.set(-4.72, 0.0, 4.45); trap1.rotation.y = 0.42;
  const trap2 = createLobsterTrap(mats, 0.88); trap2.position.set(-4.70, 0.38, 4.48); trap2.rotation.y = -0.25;
  for (let o = 0; o < 2; o++) {
    const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 2.75, 8), mats.makePlasterMat(0xa87a46));
    oar.position.set(-4.36, 1.38, 2.88 + o * 0.24); oar.rotation.x = 0.12 - o * 0.06; oar.rotation.z = 0.14;
    wsGroup.add(oar);
  }
  wsGroup.add(skiff, anchor, trap1, trap2);

  // Rising warm wood-stove chimney smoke (in atmosScene ERR-50!)
  const chimSmoke = createChimneySmokePuffs({
    origin: [WORLD.WORKSHOP_EXT.x + 1.4, WORLD.PIER_Y + 10.1, WORLD.WORKSHOP_EXT.z - 2.6],
    count: 7, color: isNight ? 0x9ab4d6 : 0xf2e8da, opacity: 0.20,
  });
  atmosScene.add(chimSmoke.group);

  return { root: wsGroup, doors: { left: wsDoorL, right: wsDoorR }, chimSmoke };
}

// =========================================================================
// 6. ARTICULATED TIMBER HARBOR CARGO CRANE
// =========================================================================
function createTimberHarborCrane(mats) {
  const root = new THREE.Group(); root.name = 'WoodenHarborCrane';
  const timberDark = mats.makePlasterMat(0x523722), timberWarm = mats.makePlasterMat(0x885c34);
  const ironMat = mats.makeWroughtIronMat(0x2d323a), ropeMat = mats.makePlasterMat(0xc7a874), crateMat = mats.makePlasterMat(0xa87a48);

  const base = new THREE.Mesh(boxC(2.8, 0.85, 2.8, 0.08), mats.makePlasterMat(0x6e6a62));
  base.position.y = 0.425; base.castShadow = true; base.receiveShadow = true; root.add(base);
  for (const sx of [-0.95, 0.95]) {
    const post = new THREE.Mesh(boxC(0.32, 5.2, 0.32, 0.04), timberDark); post.position.set(sx, 3.25, -0.35); post.castShadow = true;
    const brace = new THREE.Mesh(boxC(0.24, 3.6, 0.24, 0.03), timberWarm); brace.position.set(sx, 2.35, -1.25); brace.rotation.x = 0.48;
    root.add(post, brace);
  }
  const crossBeam = new THREE.Mesh(boxC(2.45, 0.34, 0.42, 0.04), timberDark); crossBeam.position.set(0, 5.65, -0.35);
  const winchDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.55, 16), ropeMat); winchDrum.rotation.z = Math.PI / 2; winchDrum.position.set(0, 1.85, -0.35);
  const gearWheel = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.07, 8, 18), ironMat); gearWheel.rotation.y = Math.PI / 2; gearWheel.position.set(1.12, 1.85, -0.35);
  root.add(crossBeam, winchDrum, gearWheel);

  const boomPivot = new THREE.Group(); boomPivot.position.set(0, 4.95, -0.15);
  const BASE_PITCH = -0.48; boomPivot.rotation.x = BASE_PITCH; root.add(boomPivot);
  const BOOM_LEN = 7.4;
  for (const sx of [-0.46, 0.46]) {
    const spar = new THREE.Mesh(boxC(0.22, 0.26, BOOM_LEN, 0.03), timberWarm); spar.position.set(sx, 0, BOOM_LEN * 0.5); spar.castShadow = true; boomPivot.add(spar);
  }
  for (let i = 0; i < 6; i++) {
    const rung = new THREE.Mesh(boxC(1.06, 0.14, 0.14, 0.02), ironMat); rung.position.set(0, 0, 0.9 + i * 1.15); boomPivot.add(rung);
  }
  const sheave = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.075, 8, 16), ironMat); sheave.rotation.y = Math.PI / 2; sheave.position.set(0, 0, BOOM_LEN); boomPivot.add(sheave);

  const cablePivot = new THREE.Group();
  cablePivot.position.set(0, 4.95 - Math.sin(BASE_PITCH) * BOOM_LEN, -0.15 + Math.cos(BASE_PITCH) * BOOM_LEN);
  root.add(cablePivot);
  const cableLen = 3.9;
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, cableLen, 8), ropeMat); rope.position.y = -cableLen * 0.5;
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 8, 14, Math.PI * 1.45), ironMat); hook.position.y = -cableLen - 0.16;
  cablePivot.add(rope, hook);

  const crateGroup = new THREE.Group(); crateGroup.position.set(0, -cableLen - 1.05, 0);
  const mainCrate = new THREE.Mesh(boxC(1.75, 1.45, 1.55, 0.05), crateMat); mainCrate.castShadow = true; mainCrate.receiveShadow = true; crateGroup.add(mainCrate);
  for (const sx of [-0.62, 0.62]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.50, 1.60), ironMat); band.position.x = sx; crateGroup.add(band);
  }
  const topCrate = new THREE.Mesh(boxC(1.05, 0.78, 0.98, 0.04), mats.makePlasterMat(0x966738));
  topCrate.position.set(0.18, 1.06, 0.04); topCrate.rotation.y = 0.14; topCrate.castShadow = true; crateGroup.add(topCrate);
  cablePivot.add(crateGroup);

  return {
    root, boomPivot, cablePivot, crateGroup,
    update(t) {
      cablePivot.rotation.z = Math.sin(t * 1.55) * 0.055;
      cablePivot.rotation.x = Math.cos(t * 1.12) * 0.035;
      boomPivot.rotation.x = BASE_PITCH + Math.sin(t * 1.55) * 0.008;
    },
  };
}

// =========================================================================
// 7. MASTER COASTAL HARBOR CAMPUS BUILDER (V3 CINEMA EDITION!)
// =========================================================================
export function buildCoastalHarborWorld(scene, mats, atmosScene, ambientLife, { isNight = false } = {}) {
  const worldGroup = new THREE.Group();
  worldGroup.name = 'CoastalHarborCampusV3';
  scene.add(worldGroup);

  const stoneMat = mats.makeStoneMat(isNight ? 0x525c6e : 0x827c72);
  const darkStoneMat = mats.makeStoneMat(isNight ? 0x3a4354 : 0x5a5750);
  const timberDark = mats.makeTimberMat(0x523722);
  const timberPlank = mats.makeTimberMat(0x825934);
  const ironMat = mats.makeWroughtIronMat(0x282c32);

  const animatedRefs = { barberPoles: [], smokes: [], gulls: [], animals: [], islands: [], updateFns: [] };
  const obstacles = [];

  // -----------------------------------------------------------------------
  // A. COBBLESTONE SQUARE, WARM FLAGSTONE SIDEWALKS & INDIVIDUAL BEVELED CURB STONES!
  // -----------------------------------------------------------------------
  const roadTex = createCobbleSquareTextures(isNight);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex.map, roughnessMap: roadTex.roughnessMap,
    normalMap: mats.textures.mortarNormal, normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: isNight ? 0.56 : 0.88, metalness: isNight ? 0.14 : 0.02,
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(42, 62), roadMat);
  road.rotation.x = -Math.PI / 2; road.position.set(0, WORLD.ROAD_Y, 15.5); road.receiveShadow = true;
  worldGroup.add(road);

  const swTex = createFlagstoneSidewalkTex(isNight);
  const swMat = new THREE.MeshStandardMaterial({
    map: swTex, normalMap: mats.textures.mortarNormal, normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: isNight ? 0.56 : 0.64, metalness: 0.03, envMapIntensity: 0.70,
  });
  const curbBlockGeo = boxC(0.38, WORLD.SIDEWALK_Y + 0.05, 1.26, 0.035);
  const curbMat = mats.makeStoneMat(0xffffff);
  const curbCountPerSide = 36;
  const curbInst = new THREE.InstancedMesh(curbBlockGeo, curbMat, curbCountPerSide * 2);
  curbInst.receiveShadow = true; curbInst.castShadow = true;
  const curbDummy = new THREE.Object3D(), curbCol = new THREE.Color();
  const curbPalette = isNight ? [0x4c5464, 0x555e6e, 0x434b5a] : [0x8e8374, 0x9b8f7e, 0x82786a, 0xa59987];
  let cIdx = 0;

  for (const side of [-1, 1]) {
    // Sidewalk slab starts STRICTLY BEHIND the `0.38u` stone curb blocks (`x = 5.38`) -> ZERO coplanar curb Z-fighting!
    const swSpanW = WORLD.SIDEWALK_W + 3.60;
    const sw = new THREE.Mesh(boxC(swSpanW, WORLD.SIDEWALK_Y + 0.04, 48.0, 0.03), swMat);
    sw.position.set(side * (WORLD.ROAD_HALF_W + 0.39 + swSpanW * 0.5), WORLD.SIDEWALK_Y * 0.5 - 0.02, 9.5);
    sw.receiveShadow = true;
    worldGroup.add(sw);
    // Individual Beveled Ashlar Curb Stones (ZERO stretched 48u curb box!)
    for (let i = 0; i < curbCountPerSide; i++) {
      const cz = -13.8 + i * 1.32;
      curbDummy.position.set(side * (WORLD.ROAD_HALF_W + 0.19), WORLD.SIDEWALK_Y * 0.5 + 0.005, cz);
      curbDummy.rotation.set(0, ((i % 3) - 1) * 0.006, 0);
      curbDummy.updateMatrix();
      curbInst.setMatrixAt(cIdx, curbDummy.matrix);
      curbCol.setHex(curbPalette[(i + (side > 0 ? 1 : 0)) % curbPalette.length]);
      curbInst.setColorAt(cIdx, curbCol);
      cIdx++;
    }
    // Cast-Iron Street Drainage Grates recessed cleanly in the cobble gutter!
    for (const gz of [-6.0, 3.0, 12.0, 21.0]) {
      const grate = new THREE.Mesh(boxC(0.48, 0.025, 0.72, 0.008), ironMat);
      grate.position.set(side * (WORLD.ROAD_HALF_W - 0.30), WORLD.ROAD_Y + 0.012, gz);
      worldGroup.add(grate);
    }
  }
  curbInst.instanceMatrix.needsUpdate = true;
  if (curbInst.instanceColor) curbInst.instanceColor.needsUpdate = true;
  worldGroup.add(curbInst);

  // -----------------------------------------------------------------------
  // B. BESPOKE LANDMARK BUILDINGS + UPGRADED FLANKING TOWNHOUSES + SEALED ARCHWAYS!
  // -----------------------------------------------------------------------
  const bakery = buildBespokeBakery(mats, isNight, 201);
  bakery.root.position.set(-12.4, WORLD.SIDEWALK_Y, WORLD.BAKERY.z); bakery.root.rotation.y = Math.PI / 2;
  worldGroup.add(bakery.root);
  bakery.root.updateMatrixWorld(true);
  const bakChimW = bakery.chimneyTopLocal.clone().applyMatrix4(bakery.root.matrixWorld);
  const bakSmoke = createChimneySmokePuffs({ origin: [bakChimW.x, bakChimW.y, bakChimW.z], count: 10, color: isNight ? 0x9cb4d6 : 0xf4eadc, opacity: 0.22 });
  atmosScene.add(bakSmoke.group); animatedRefs.smokes.push(bakSmoke);

  const barber = buildBespokeBarberShop(mats, isNight, 202);
  barber.root.position.set(-12.3, WORLD.SIDEWALK_Y, WORLD.BARBER.z); barber.root.rotation.y = Math.PI / 2;
  worldGroup.add(barber.root);
  if (barber.barberPoleSpin) animatedRefs.barberPoles.push(barber.barberPoleSpin);

  const familyHome = buildBespokeFamilyHome(mats, isNight, 203);
  familyHome.root.position.set(12.5, WORLD.SIDEWALK_Y, WORLD.FAMILY_HOME.z); familyHome.root.rotation.y = -Math.PI / 2;
  worldGroup.add(familyHome.root);
  familyHome.root.updateMatrixWorld(true);
  const homeChimW = familyHome.chimneyTopLocal.clone().applyMatrix4(familyHome.root.matrixWorld);
  const homeSmoke = createChimneySmokePuffs({ origin: [homeChimW.x, homeChimW.y, homeChimW.z], count: 8, color: isNight ? 0x9ab4d6 : 0xf5ecde, opacity: 0.18 });
  atmosScene.add(homeSmoke.group); animatedRefs.smokes.push(homeSmoke);

  const carpenter = buildBespokeCarpenterPortico(mats, isNight, 305);
  carpenter.root.position.set(12.3, WORLD.SIDEWALK_Y, -3.6); carpenter.root.rotation.y = -Math.PI / 2;
  worldGroup.add(carpenter.root);

  // ALL 4 FLANKING COASTAL TOWNHOUSES UPGRADED TO IDENTICAL STUDIO-GRADE CRAFT (ZERO BARE WALLS/FLAT DOORS!)
  for (const [fx, fz, ry, w, h, wallHex, shHex, roofHex, doorHex, sd] of [
    [-12.3, 14.5,  Math.PI / 2, 8.8, 13.0, 0xdcb48e, 0x3b6646, 0xba583a, 0x5c3820, 301],
    [-12.3, 23.0,  Math.PI / 2, 8.2, 11.4, 0xcfd9de, 0x7a3e28, 0xa84c34, 0x264e62, 302],
    [ 12.4, 16.0, -Math.PI / 2, 8.6, 12.2, 0xe4c9a8, 0x2b5670, 0xc25e3c, 0x5c3820, 303],
    [ 12.4, 24.2, -Math.PI / 2, 8.0, 13.4, 0xd8d0c0, 0x566c44, 0xb25438, 0x3a523e, 304],
  ]) {
    const cg = new THREE.Group();
    cg.position.set(fx, WORLD.SIDEWALK_Y, fz); cg.rotation.y = ry;
    const bGeo = boxC(w, h, 5.2, 0.08);
    applyVerticalAOGradient(bGeo, { bottomColor: 0x766553, topColor: 0xfff8ee, bottomPower: 0.46 });
    const body = new THREE.Mesh(bGeo, mats.makePlasterMat(wallHex, { vertexColors: true })); body.position.y = h * 0.5; body.castShadow = true; body.receiveShadow = true;
    cg.add(body);
    addArchitecturalTrimToBuilding(cg, mats, {
      width: w, height: h, depth: 5.2, plinthHex: 0x9b8e7c, trimHex: 0xc8b89f,
      withQuoins: true, withBalcony: true, balconyY: WORLD.BALCONY_Y, withDownspout: true,
    });
    addTiledPitchedRoof(cg, mats, { width: w, depth: 5.2, baseY: h, peakH: 2.2, tileHex: roofHex, seed: sd });
    const fzWall = 2.6;
    const cDoor = createCraftedDoor(mats, {
      width: 1.72, height: WORLD.DOOR_HEIGHT, isNight, doorHex, trimHex: 0xc2b298,
      withTransom: true, withStep: true, withLantern: true,
    });
    cDoor.position.set(-w * 0.21, 0, fzWall);
    cg.add(cDoor);
    // Decorative Striped Fabric Awning over ground-floor window!
    const gWin = createCraftedWindow(mats, {
      width: 1.64, height: 1.82, isNight, shutterHex: shHex, trimHex: 0xc8b89f,
      withShutters: true, withFlowerbox: true, flowerHex: sd % 2 === 0 ? 0xf2b038 : 0xe44a5e, seed: sd + 9,
    });
    gWin.position.set(w * 0.22, 2.20, fzWall);
    cg.add(gWin);
    for (const [wy, rowIdx] of [[WORLD.BALCONY_Y + 1.48, 0], [WORLD.BALCONY_Y + 4.72, 1]]) {
      if (wy + 1.1 > h) continue;
      for (const wx of [-w * 0.23, w * 0.23]) {
        const win = createCraftedWindow(mats, {
          width: 1.38, height: 1.76, isNight, shutterHex: shHex, trimHex: 0xc8b89f,
          withShutters: true, withFlowerbox: rowIdx === 0, flowerHex: rowIdx === 0 ? 0xe44a5e : 0xf4c244,
          seed: sd + rowIdx * 23 + Math.round(wx * 5),
        });
        win.position.set(wx, wy, fzWall);
        cg.add(win);
      }
    }
    worldGroup.add(cg);
  }

  for (const [ax, az, ry] of [
    [-10.4, -0.6,  Math.PI / 2], [-10.4,  9.5,  Math.PI / 2],
    [ 10.4,  1.4, -Math.PI / 2], [ 10.4, 11.4, -Math.PI / 2],
  ]) {
    const arch = createAlleyArchConnector(mats, isNight);
    arch.position.set(ax, WORLD.SIDEWALK_Y, az); arch.rotation.y = ry;
    worldGroup.add(arch);
  }

  // -----------------------------------------------------------------------
  // C. ZERO-OVERLAP SOUTH HILLSIDE STAIRWAY VILLAGE!
  // -----------------------------------------------------------------------
  worldGroup.add(buildMediterraneanHillsideSouthSeal(mats, ambientLife, isNight));

  // -----------------------------------------------------------------------
  // D. RICH, CONTINUOUS LIVING TOWN SQUARE & SIDEWALK PROPS (ZERO EMPTY STRETCHES!)
  // -----------------------------------------------------------------------
  // 1. Ornate Multi-Tier Carved Stone Town Fountain + Perched Harbor Cat!
  const ftn = createOrnateTownFountain(mats);
  ftn.root.position.set(WORLD.FOUNTAIN.x, 0, WORLD.FOUNTAIN.z);
  const plazaCat = createHarborCat(0xd98438, 0x8a481a);
  plazaCat.root.position.set(1.24, 0.85, -0.62); plazaCat.root.rotation.y = 0.85;
  ftn.root.add(plazaCat.root);
  animatedRefs.animals.push((t) => plazaCat.update(t, 0.4));
  animatedRefs.updateFns.push((t) => ftn.update(t));
  worldGroup.add(ftn.root);

  // 2. Rustic Haystack Handcart pulled cleanly onto West Sidewalk (`x = -7.8, z = 14.8`, ZERO street/wheel clipping!)
  const hayCart = new THREE.Group();
  hayCart.position.set(WORLD.HAY_CART.x, WORLD.SIDEWALK_Y, WORLD.HAY_CART.z); hayCart.rotation.y = 0.12;
  obstacles.push({ id: 'HayCart', object: hayCart });
  const cartBed = new THREE.Mesh(boxC(1.85, 0.18, 2.55, 0.03), timberPlank); cartBed.position.y = 0.68; cartBed.castShadow = true;
  hayCart.add(cartBed);
  for (const sx of [-0.95, 0.95]) {
    const rail = new THREE.Mesh(boxC(0.10, 0.56, 2.45, 0.02), timberDark); rail.position.set(sx, 0.98, 0);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.075, 8, 16), timberDark); wheel.rotation.y = Math.PI / 2; wheel.position.set(sx * 1.06, 0.56, 0);
    hayCart.add(rail, wheel);
  }
  const hayMat = mats.makePlasterMat(0xdfb652);
  for (let h = 0; h < 6; h++) {
    const bale = new THREE.Mesh(sculptOrganicGeo(new THREE.BoxGeometry(0.86, 0.52, 0.96, 4, 3, 4), 0.05, 510 + h), hayMat);
    bale.position.set((h % 2 === 0 ? -0.34 : 0.34), 1.02 + Math.floor(h / 2) * 0.42, (h % 3 - 1) * 0.58);
    bale.rotation.y = (h % 3 - 1) * 0.18; bale.castShadow = true; hayCart.add(bale);
  }
  worldGroup.add(hayCart);

  // 3. Bistro Café Sets, Wrought-Iron Street Benches, Coastal Bicycles, Chalkboard Signs & Amphorae!
  const cafe1 = createCoastalCafeSet(mats, { parasol: true, parasolHex: 0x266278 }); cafe1.position.set(-7.1, WORLD.SIDEWALK_Y, 8.8);
  const cafe2 = createCoastalCafeSet(mats, { parasol: true, parasolHex: 0xc25438 }); cafe2.position.set( 7.2, WORLD.SIDEWALK_Y, 1.4);
  const cafe3 = createCoastalCafeSet(mats, { parasol: false }); cafe3.position.set( 7.2, WORLD.SIDEWALK_Y, 11.4);
  worldGroup.add(cafe1, cafe2, cafe3);

  // Wrought-iron slatted street benches filling previously empty stretches!
  for (const [bx, bz, ry] of [
    [-8.4, -10.8,  Math.PI / 2],
    [ 8.4, -10.6, -Math.PI / 2],
    [-8.4,  17.4,  Math.PI / 2],
    [ 8.4,  14.2, -Math.PI / 2],
    [ 8.4,  21.8, -Math.PI / 2],
  ]) {
    const b = createCraftedStreetBench(mats);
    b.position.set(bx, WORLD.SIDEWALK_Y, bz); b.rotation.y = ry;
    worldGroup.add(b);
  }

  // Vintage Leaned Coastal Bicycles with Wicker Baguette Baskets!
  const bike1 = createCoastalBicycle(mats, { frameHex: 0x2c7280 });
  bike1.position.set(-8.8, WORLD.SIDEWALK_Y, -1.8); bike1.rotation.set(0, Math.PI * 0.54, -0.14);
  const bike2 = createCoastalBicycle(mats, { frameHex: 0xb64b36 });
  bike2.position.set( 8.8, WORLD.SIDEWALK_Y, 10.0); bike2.rotation.set(0, -Math.PI * 0.46, 0.14);
  worldGroup.add(bike1, bike2);

  // Wooden Chalkboard Menu A-Frames outside Bakery & Café!
  const chalk1 = createChalkboardAFrame(mats, 'خبز طازج', 'من الفرن يومياً');
  chalk1.position.set(-7.3, WORLD.SIDEWALK_Y, 1.0); chalk1.rotation.y = 0.62;
  const chalk2 = createChalkboardAFrame(mats, 'قهوة الميناء', 'شاي ونعناع دافئ');
  chalk2.position.set( 6.8, WORLD.SIDEWALK_Y, -0.2); chalk2.rotation.y = -0.58;
  worldGroup.add(chalk1, chalk2);

  // Mediterranean Terracotta Amphorae Clusters by Doorsteps!
  for (const [ax, az, ry] of [[-8.9, 7.2, 0.4], [8.9, 4.2, -0.6], [8.9, 17.6, 0.3], [-8.9, 21.4, -0.4]]) {
    const amp = createAmphoraCluster(mats);
    amp.position.set(ax, WORLD.SIDEWALK_Y, az); amp.rotation.y = ry;
    worldGroup.add(amp);
  }

  // 4. Inset Streetlamps (x = ±5.92 on Carved Stone Pedestals — ZERO curb-edge overhang!) + Overhead Festoon Garlands!
  WORLD.LAMP_POSITIONS.forEach((lp, idx) => {
    const isPier = lp.z < WORLD.PIER_START_Z;
    const lampY = isPier ? WORLD.PIER_Y : WORLD.SIDEWALK_Y;
    const lamp = createHarborLamp(mats, isNight);
    lamp.root.position.set(lp.x, lampY, lp.z);
    worldGroup.add(lamp.root);
    if (idx % 2 === 0) {
      const pt = new THREE.PointLight(0xffb454, isNight ? 18.0 : 5.5, 18.0, 2);
      pt.position.set(lp.x + (lp.x > 0 ? -0.6 : 0.6), lampY + 4.35, lp.z);
      worldGroup.add(pt);
      ambientLife.registerFlicker(pt, pt.intensity, 0.06, idx * 1.3);
    }
  });
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffe6a6, emissive: 0xffb84a, emissiveIntensity: isNight ? 2.6 : 1.15 });
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x24262c });
  for (const gz of [14.0, 3.5, -7.0]) {
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const u = i / 12; pts.push(new THREE.Vector3(-9.4 + u * 18.8, 7.6 - Math.sin(u * Math.PI) * 1.25, gz));
    }
    worldGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.025, 5, false), wireMat));
    for (let b = 1; b < 12; b++) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 6), bulbMat);
      bulb.position.copy(pts[b]); bulb.position.y -= 0.12; worldGroup.add(bulb);
    }
  }

  // 5. TRUE V7.0 SCULPTED 3D OLIVE & CITRUS TREES IN CARVED STONE WELLS (East tree moved to z=12.4 clear of Family Home orbit!)
  for (const [tx, ty, tz, sc, sp, sd] of [
    [-7.8, WORLD.SIDEWALK_Y,  11.2, 0.92, 'olive', 801],
    [ 8.0, WORLD.SIDEWALK_Y,  12.4, 0.90, 'lemon', 802],
    [-7.9, WORLD.SIDEWALK_Y, -10.0, 0.94, 'olive', 803],
    [ 7.9, WORLD.SIDEWALK_Y,  19.2, 0.92, 'lemon', 804],
    [-7.9, WORLD.SIDEWALK_Y,  19.8, 0.92, 'olive', 805],
  ]) {
    const well = createStoneTreeWell(mats, { radius: 0.78, seed: sd });
    well.position.set(tx, ty, tz);
    worldGroup.add(well);
    const tree = createLeafyOliveTree(mats, { seed: sd, scale: sc, species: sp });
    tree.position.set(tx, ty + 0.36, tz);
    worldGroup.add(tree);
    obstacles.push({ id: `Tree_${sd}`, object: tree });
    ambientLife.registerSway(tree, 0.016, 1.05, sd * 0.3);
  }

  // 6. REAL LEAFY POTTED SHRUBS + HOOPED BARRELS + FILLED PRODUCE CRATES ALONG BOTH SIDEWALKS!
  for (const [px, pz, flw, sd] of [
    [-8.8, -0.8, 0xe44a5e, 901], [-8.8, -8.6, 0xf2ae38, 902],
    [ 8.8,  3.2, 0xe44a5e, 903], [ 8.8,  7.8, 0xf5d448, 904],
    [-3.1, 10.6, 0xe44a5e, 905], [ 0.5, 11.8, 0xf2ae38, 906],
    [-8.7, 15.8, 0xe85a6c, 907], [ 8.7, 15.8, 0xf2ae38, 908],
    [-6.6, -12.6, 0xe44a5e, 909], [ 6.6, -12.2, 0xf2b438, 910],
  ]) {
    const isRoad = Math.abs(px) < 4.5;
    const py = isRoad ? WORLD.ROAD_Y : WORLD.SIDEWALK_Y;
    const shrub = createLeafyPlanterShrub(mats, { potType: 'terracotta', flowerHex: flw, leafCount: 34, scale: 1.0, seed: sd });
    shrub.position.set(px, py, pz);
    worldGroup.add(shrub);
  }

  for (const [bx, bz, sc] of [[-8.5, 0.1, 0.96], [8.5, -8.6, 1.02], [-8.4, 10.1, 0.92], [8.5, 13.0, 0.94], [-8.5, 22.8, 0.96]]) {
    const bar = createHoopedBarrel(mats, sc); bar.position.set(bx, WORLD.SIDEWALK_Y, bz); worldGroup.add(bar);
  }
  const cOr = createFilledMarketCrate(mats, { contents: 'oranges' }); cOr.position.set(-8.5, WORLD.SIDEWALK_Y, 1.6); cOr.rotation.y = 0.24;
  const cLem = createFilledMarketCrate(mats, { contents: 'lemons' }); cLem.position.set( 8.4, WORLD.SIDEWALK_Y, -7.2); cLem.rotation.y = -0.18;
  const cOr2 = createFilledMarketCrate(mats, { contents: 'oranges' }); cOr2.position.set( 8.4, WORLD.SIDEWALK_Y, 20.2); cOr2.rotation.y = 0.30;
  worldGroup.add(cOr, cLem, cOr2);

  // -----------------------------------------------------------------------
  // E. NORTH HARBOR STONE QUAY, EAST TIMBER PIER, BOATHOUSE & CRANE!
  // -----------------------------------------------------------------------
  const westQuayWall = new THREE.Mesh(boxC(14.0, 2.8, 2.2, 0.08), darkStoneMat);
  westQuayWall.position.set(-10.2, WORLD.SIDEWALK_Y - 1.4, WORLD.PIER_START_Z);
  const westParapet = new THREE.Mesh(boxC(13.2, 0.96, 0.56, 0.05), stoneMat);
  westParapet.position.set(-9.8, WORLD.SIDEWALK_Y + 0.48, WORLD.PIER_START_Z - 0.55);
  westParapet.castShadow = true; westParapet.receiveShadow = true;
  worldGroup.add(westQuayWall, westParapet);
  for (let bx = -15.0; bx <= -3.8; bx += 2.8) {
    const capPost = new THREE.Mesh(boxC(0.68, 1.18, 0.68, 0.05), stoneMat);
    capPost.position.set(bx, WORLD.SIDEWALK_Y + 0.59, WORLD.PIER_START_Z - 0.55);
    worldGroup.add(capPost);
  }

  const pierRamp = new THREE.Mesh(boxC(16.0, 0.58, 3.6, 0.05), darkStoneMat);
  pierRamp.position.set(5.2, 0.26, WORLD.PIER_START_Z + 1.0); pierRamp.rotation.x = -0.15; pierRamp.receiveShadow = true;
  worldGroup.add(pierRamp);

  const pierW = 17.6, pierCX = 5.8;
  const seawall = new THREE.Mesh(boxC(pierW, 3.4, 14.2, 0.08), darkStoneMat);
  seawall.position.set(pierCX, WORLD.PIER_Y - 1.72, -21.6); seawall.receiveShadow = true;
  worldGroup.add(seawall);

  const plankGeo = boxC(pierW - 0.4, 0.10, 0.52, 0.015);
  const plankInst = new THREE.InstancedMesh(plankGeo, timberPlank, 24); plankInst.receiveShadow = true;
  const dummy = new THREE.Object3D(), cTmp = new THREE.Color();
  for (let i = 0; i < 24; i++) {
    dummy.position.set(pierCX, WORLD.PIER_Y - 0.02, -14.8 - i * 0.58);
    dummy.rotation.set(0, ((i % 3) - 1) * 0.002, 0);
    dummy.updateMatrix(); plankInst.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(i % 2 === 0 ? 0x9b7044 : 0x865d37); plankInst.setColorAt(i, cTmp);
  }
  plankInst.instanceMatrix.needsUpdate = true;
  if (plankInst.instanceColor) plankInst.instanceColor.needsUpdate = true;
  worldGroup.add(plankInst);

  const ropeMat = mats.makePlasterMat(0xc8aa74);
  for (let px = -2.6; px <= 13.4; px += 4.0) {
    const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.34, 4.6, 10), timberDark); piling.position.set(px, WORLD.PIER_Y - 2.1, -28.4);
    const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 0.52, 12), ironMat); bol.position.set(px, WORLD.PIER_Y + 0.26, -27.7);
    const bCap = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.20, 0.12, 12), ironMat); bCap.position.set(px, WORLD.PIER_Y + 0.54, -27.7);
    worldGroup.add(piling, bol, bCap);
  }
  for (const pz of [-17.5, -21.8, -26.0]) {
    const wPile = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.34, 4.6, 10), timberDark); wPile.position.set(-2.85, WORLD.PIER_Y - 2.1, pz);
    const wBol = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.23, 0.50, 12), ironMat); wBol.position.set(-2.35, WORLD.PIER_Y + 0.25, pz);
    worldGroup.add(wPile, wBol);
  }
  const pierPelican = createPerchedPelican();
  pierPelican.root.position.set(-2.35, WORLD.PIER_Y + 0.50, -21.8); pierPelican.root.rotation.y = -Math.PI * 0.45;
  worldGroup.add(pierPelican.root);
  animatedRefs.animals.push((t) => pierPelican.update(t, 1.5));

  for (const [rx, rz] of [[-1.6, -25.8], [3.6, -26.8], [-1.5, -17.8], [4.5, -16.2]]) {
    for (let ring = 0; ring < 3; ring++) {
      const rTorus = new THREE.Mesh(new THREE.TorusGeometry(0.24 + ring * 0.11, 0.052, 7, 16), ropeMat);
      rTorus.rotation.x = Math.PI / 2; rTorus.position.set(rx, WORLD.PIER_Y + 0.06, rz); worldGroup.add(rTorus);
    }
  }
  for (const [bx, bz] of [[-1.4, -20.6], [-0.5, -21.2], [4.2, -25.8], [4.9, -25.0], [-1.6, -15.6]]) {
    const br = createHoopedBarrel(mats, 1.0); br.position.set(bx, WORLD.PIER_Y, bz); worldGroup.add(br);
  }
  // Pier cargo crates neatly stacked at WEST & NORTH-EAST pier edges (central south action lane x in [0..5], z in [-22..-15] 100% UNOBSTRUCTED!)
  const crateMat = mats.makeTimberMat(0x9b6d3c);
  for (const [kx, ky, kz, kw, kh, kd, ry] of [
    [-1.7, WORLD.PIER_Y, -17.2, 1.10, 0.92, 1.02,  0.14],
    [-1.6, WORLD.PIER_Y, -18.6, 0.92, 0.80, 0.88, -0.18],
    [-1.5, WORLD.PIER_Y, -23.2, 1.25, 1.02, 1.12,  0.10],
    [-1.4, WORLD.PIER_Y + 1.02, -23.2, 0.86, 0.72, 0.82, -0.22],
    [ 4.6, WORLD.PIER_Y, -25.8, 1.10, 0.90, 0.98,  0.18],
  ]) {
    const cr = new THREE.Mesh(boxC(kw, kh, kd, 0.04), crateMat);
    cr.position.set(kx, ky + kh * 0.5, kz); cr.rotation.y = ry; cr.castShadow = true; cr.receiveShadow = true; worldGroup.add(cr);
  }
  const pierFishCrate = createFilledMarketCrate(mats, { contents: 'fish' });
  pierFishCrate.position.set(-1.3, WORLD.PIER_Y, -15.9); pierFishCrate.rotation.y = 0.35; worldGroup.add(pierFishCrate);

  // HANDCRAFTED MARITIME TIMBER BOATHOUSE (`ورشة القوارب`)!
  const boathouse = buildHandcraftedBoathouseExterior(mats, atmosScene, isNight);
  worldGroup.add(boathouse.root);
  animatedRefs.smokes.push(boathouse.chimSmoke);

  const crane = createTimberHarborCrane(mats);
  crane.root.position.set(WORLD.CRANE_POS.x, WORLD.PIER_Y, WORLD.CRANE_POS.z);
  crane.root.rotation.y = 0.68; // Boom swung dramatically NW over harbor water -> ZERO foreground camera block!
  worldGroup.add(crane.root);

  // -----------------------------------------------------------------------
  // F. ZERO-CLIP GLSL 3D OCEAN + BOAT + DEEP-WATER BUOY + LIVING LIGHTHOUSE ISLANDS!
  // -----------------------------------------------------------------------
  // Verified radial clearance: LH_POS beach extends South to z=-31.8; BUOY floats strictly in deep water at z=-26.6 (`5.2u` clear!)
  const LH_POS = [-19.8, WORLD.OCEAN_Y, -42.5];
  const WM_POS = [ 24.5, WORLD.OCEAN_Y, -44.0];
  const BUOY_X = -12.4, BUOY_Z = -26.6;

  const ocean = createGorgeousTactileOcean({
    width: 155, depth: 155, segs: 240,
    yLevel: WORLD.OCEAN_Y, shoreZ: -180.0,
    sunDir: isNight ? new THREE.Vector3(-0.35, 0.42, -0.78) : new THREE.Vector3(0.48, 0.50, -0.72),
    horizonColor: isNight ? 0x1b345c : 0xe4c7a4,
    islandZones: [
      [LH_POS[0], LH_POS[2], 11.4],
      [WM_POS[0], WM_POS[2], 11.8],
    ],
  });
  ocean.mesh.position.set(0, WORLD.OCEAN_Y, -78.0);
  const oMat = ocean.material || ocean.mat || ocean.mesh.material;
  if (isNight && oMat && oMat.uniforms) {
    oMat.uniforms.uShallowCol.value.setHex(0x165278);
    oMat.uniforms.uMidCol.value.setHex(0x0d335c);
    oMat.uniforms.uDeepCol.value.setHex(0x071a38);
    oMat.uniforms.uSunCol.value.setHex(0xa8d4ff);
  }
  worldGroup.add(ocean.mesh);

  const boat = createHandcraftedSailboat({ hullColor: 0x2b5d7a, stripeColor: 0xf7eddc, woodColor: 0x8e5e36, sailColor: 0xfdf5e4, scale: 0.86 });
  boat.root.position.set(WORLD.FISHING_BOAT.x, WORLD.OCEAN_Y, WORLD.FISHING_BOAT.z);
  boat.root.rotation.y = WORLD.FISHING_BOAT.yaw;
  worldGroup.add(boat.root);

  const buoy = createHarborBuoy();
  buoy.root.position.set(BUOY_X, WORLD.OCEAN_Y, BUOY_Z);
  worldGroup.add(buoy.root);

  const lhIsland = createLivingLighthouseIsland(mats, atmosScene, ambientLife, { origin: LH_POS, isNight, includeWindmill: false, seed: 777 });
  const wmIsland = createLivingLighthouseIsland(mats, atmosScene, ambientLife, { origin: WM_POS, isNight, includeWindmill: true,  seed: 888 });
  worldGroup.add(lhIsland.root, wmIsland.root);
  animatedRefs.islands.push(lhIsland, wmIsland);

  for (let i = 0; i < 5; i++) {
    const gl = createCoastalSeagull(); worldGroup.add(gl.root);
    animatedRefs.gulls.push({ gull: gl, radius: 11 + i * 3.4, yBase: 9.8 + i * 1.3, phase: i * 1.4, speed: 0.42 + i * 0.05 });
  }

  function update(t) {
    for (const bp of animatedRefs.barberPoles) bp.rotation.y = t * 2.2;
    for (const sm of animatedRefs.smokes) sm.update(t);
    for (const fn of animatedRefs.animals) fn(t);
    for (const fn of animatedRefs.updateFns) fn(t);
    for (const isl of animatedRefs.islands) isl.update(t);
    crane.update(t);

    const bx = WORLD.FISHING_BOAT.x, bz = WORLD.FISHING_BOAT.z;
    const byaw = WORLD.FISHING_BOAT.yaw + Math.sin(t * 0.55) * 0.04;
    const harborDampBoat = 0.24 + 0.76 * Math.max(0, Math.min(1, (-16.0 - bz) / 22.0));
    boat.update(t, bx, bz, byaw, WORLD.OCEAN_Y);
    boat.root.position.y = WORLD.OCEAN_Y + evaluateWaveHeight(bx, bz, t) * harborDampBoat - 0.14;
    ocean.update(t, { x: bx, z: bz, yaw: byaw, halfBeam: 0.88, halfLength: 2.15 });

    const harborDampBuoy = 0.24 + 0.76 * Math.max(0, Math.min(1, (-16.0 - BUOY_Z) / 22.0));
    buoy.update(t, BUOY_X, BUOY_Z);
    buoy.root.position.y = WORLD.OCEAN_Y + evaluateWaveHeight(BUOY_X, BUOY_Z, t) * harborDampBuoy - 0.18;

    for (const gl of animatedRefs.gulls) {
      const a = t * gl.speed + gl.phase;
      gl.gull.root.position.set(Math.cos(a) * gl.radius, gl.yBase + Math.sin(t * 1.5 + gl.phase) * 0.65, -28.0 + Math.sin(a) * gl.radius * 0.65);
      gl.gull.root.rotation.y = -a;
      gl.gull.flap(t, gl.phase);
    }
  }

  return { root: worldGroup, bakery, barber, familyHome, workshopDoors: boathouse.doors, crane, ocean, boat, obstacles, update };
}
