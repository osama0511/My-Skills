/**
 * ambientLifeV6.js — Living Environment, Optical Bokeh Dust Motes, Chimney Smoke,
 * Animation Markers & Stop-Motion Timing Helper (v6.0.1)
 */

import * as THREE from 'three';

export function stepTimeOnTwos(t, enabled = false, stepFps = 15) {
  if (!enabled) return t;
  return Math.floor(t * stepFps) / stepFps;
}

export function createMarkerTrack(events = []) {
  const sorted = [...events].sort((a, b) => a.t - b.t);
  return {
    events: sorted,
    getPulse(name, t, windowSec = 0.28) {
      let maxP = 0;
      for (const ev of sorted) {
        if (ev.name !== name) continue;
        const dt = t - ev.t;
        if (dt >= 0 && dt <= windowSec) {
          const p = Math.sin((1 - dt / windowSec) * Math.PI);
          if (p > maxP) maxP = p;
        }
      }
      return maxP;
    },
    toJSON() {
      return sorted;
    },
  };
}

/**
 * Generates a velvety circular optical bokeh glow texture for sunlit dust motes (zero sharp hexagons!).
 */
function createSoftDustBokehTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(255, 244, 212, 0.92)');
  g.addColorStop(0.38, 'rgba(255, 224, 158, 0.45)');
  g.addColorStop(0.75, 'rgba(255, 206, 128, 0.10)');
  g.addColorStop(1.0, 'rgba(255, 200, 120, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds soft feathered sunlit volumetric shafts & glowing optical bokeh dust motes
 * strictly respecting ERR-23 camera near-exclusion (> 1.95u -> scale 0).
 */
export function createSunlitAtmosphereV6({
  shaftSpecs = [],
  moteCount = 42,
  moteBounds = { x: [-5.5, 5.5], y: [1.0, 8.2], z: [-9.0, 7.5] },
  moteColor = 0xffe4a8,
  shaftColor = 0xffd488,
  nearExcludeDist = 2.10,
  seed = 6042,
} = {}) {
  const group = new THREE.Group();
  group.name = 'SunlitAtmosphereV6';

  let s = seed >>> 0;
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

  // 1. Soft Feathered Additive Volumetric Sun Shafts (depthWrite: false)
  const shaftCanvas = document.createElement('canvas');
  shaftCanvas.width = 128; shaftCanvas.height = 256;
  const sctx = shaftCanvas.getContext('2d');
  const gradX = sctx.createLinearGradient(0, 0, 128, 0);
  gradX.addColorStop(0.0, 'rgba(255,255,255,0)');
  gradX.addColorStop(0.35, 'rgba(255,255,255,0.85)');
  gradX.addColorStop(0.5, 'rgba(255,255,255,1.0)');
  gradX.addColorStop(0.65, 'rgba(255,255,255,0.85)');
  gradX.addColorStop(1.0, 'rgba(255,255,255,0)');
  sctx.fillStyle = gradX;
  sctx.fillRect(0, 0, 128, 256);
  sctx.globalCompositeOperation = 'destination-in';
  const gradY = sctx.createLinearGradient(0, 0, 0, 256);
  gradY.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  gradY.addColorStop(0.25, 'rgba(255,255,255,0.90)');
  gradY.addColorStop(0.75, 'rgba(255,255,255,0.52)');
  gradY.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  sctx.fillStyle = gradY;
  sctx.fillRect(0, 0, 128, 256);

  const shaftTex = new THREE.CanvasTexture(shaftCanvas);
  const shafts = [];
  for (const sp of shaftSpecs) {
    const mat = new THREE.MeshBasicMaterial({
      color: sp.color ?? shaftColor,
      map: shaftTex,
      transparent: true,
      opacity: sp.opacity ?? 0.13,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sp.width ?? 3.8, sp.height ?? 14.0), mat);
    m.position.set(...sp.pos);
    m.rotation.set(...(sp.rot || [0.06, 0.12, -0.38]));
    m.renderOrder = 8;
    group.add(m);
    shafts.push({ mesh: m, baseOp: sp.opacity ?? 0.13, ph: rand() * Math.PI * 2 });
  }

  // 2. Soft Optical Bokeh Sunlit Dust Motes (Sprite quads -> velvety golden orbs, ZERO harsh hexagons!)
  const dustTex = createSoftDustBokehTexture();
  const motes = [];
  for (let i = 0; i < moteCount; i++) {
    const mat = new THREE.SpriteMaterial({
      map: dustTex,
      color: moteColor,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sp = new THREE.Sprite(mat);
    sp.renderOrder = 9;
    group.add(sp);
    motes.push({
      sprite: sp,
      bx: moteBounds.x[0] + rand() * (moteBounds.x[1] - moteBounds.x[0]),
      by: moteBounds.y[0] + rand() * (moteBounds.y[1] - moteBounds.y[0]),
      bz: moteBounds.z[0] + rand() * (moteBounds.z[1] - moteBounds.z[0]),
      ph: rand() * Math.PI * 2,
      spd: 0.35 + rand() * 0.55,
      size: 0.08 + rand() * 0.11,
    });
  }

  const tmpPos = new THREE.Vector3();

  function update(t, camera) {
    for (const sh of shafts) {
      sh.mesh.material.opacity = sh.baseOp * (0.86 + 0.14 * Math.sin(t * 0.7 + sh.ph));
    }
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      const px = m.bx + Math.sin(t * m.spd + m.ph) * 0.42;
      const py = m.by + Math.cos(t * m.spd * 0.75 + m.ph * 1.3) * 0.28 + ((t * 0.10) % 1.1) - 0.55;
      const pz = m.bz + Math.sin(t * m.spd * 0.6 + m.ph * 0.7) * 0.32;
      tmpPos.set(px, py, pz);

      const pulse = 0.55 + 0.45 * Math.sin(t * 2.1 + m.ph);
      let sc = m.size * (0.80 + 0.35 * pulse);
      if (camera && tmpPos.distanceTo(camera.position) < nearExcludeDist) {
        sc = 0.0001;
      }
      m.sprite.position.copy(tmpPos);
      m.sprite.scale.set(sc, sc, 1);
      m.sprite.material.opacity = 0.36 * pulse;
    }
  }

  return { group, update };
}

export function createChimneySmokePuffs({
  origin = new THREE.Vector3(0, 10, 0),
  puffCount = 9,
  color = 0xeee5d8,
} = {}) {
  const group = new THREE.Group();
  group.name = 'ChimneySmokePuffs';
  const puffGeo = new THREE.IcosahedronGeometry(0.50, 2);
  const puffs = [];
  for (let i = 0; i < puffCount; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.96,
      metalness: 0.0,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const m = new THREE.Mesh(puffGeo, mat);
    group.add(m);
    puffs.push({ mesh: m, phase: i / puffCount });
  }

  function update(t) {
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      const u = (t * 0.22 + p.phase) % 1.0;
      const rise = u * 4.5;
      const driftX = -u * 1.75 + Math.sin(u * 6.0 + i) * 0.22;
      const driftZ = Math.cos(u * 4.5 + i) * 0.26;
      p.mesh.position.set(origin.x + driftX, origin.y + rise, origin.z + driftZ);
      const sc = 0.54 + Math.sin(u * Math.PI) * 1.35 + u * 0.42;
      p.mesh.scale.set(sc * 1.15, sc * 0.90, sc);
      p.mesh.rotation.set(u * 0.8, u * 1.2 + i, 0);
      p.mesh.material.opacity = Math.sin(u * Math.PI) * 0.84;
    }
  }

  return { group, update };
}

export function createAmbientLifeController() {
  const swayTargets = [];
  const flickerLights = [];

  function registerSway(obj, { axis = 'z', amp = 0.04, freq = 1.2, phase = 0, baseRot = null } = {}) {
    swayTargets.push({
      obj,
      axis,
      amp,
      freq,
      phase,
      base: baseRot !== null ? baseRot : obj.rotation[axis],
    });
  }

  function registerFlicker(light, { baseIntensity = null, amp = 0.14, freq = 4.5, phase = 0 } = {}) {
    flickerLights.push({
      light,
      base: baseIntensity !== null ? baseIntensity : light.intensity,
      amp,
      freq,
      phase,
    });
  }

  function update(t) {
    for (const s of swayTargets) {
      const wave = Math.sin(t * s.freq + s.phase) * 0.72 + Math.sin(t * s.freq * 2.13 + s.phase * 1.7) * 0.28;
      s.obj.rotation[s.axis] = s.base + wave * s.amp;
    }
    for (const f of flickerLights) {
      const flk = Math.sin(t * f.freq + f.phase) * 0.65 + Math.sin(t * f.freq * 2.37 + f.phase * 2.1) * 0.35;
      f.light.intensity = f.base * (1.0 + flk * f.amp);
    }
  }

  return { registerSway, registerFlicker, update };
}
