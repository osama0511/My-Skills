/**
 * lightingAndSkyV6.js — Tactile Cinema Lighting, Light Gobos, GTAO & Filmic Grading Engine (v6.0.1)
 *
 * Upgrades lighting into genuine stop-motion miniature cinema photography:
 *  1. 9 Physically Calibrated Single-Mood Lighting Presets (incl. `desert_golden_dunes` & `alpine_crisp_snow`,
 *     zero AmbientLight, mood-capped HemisphereLight, >= 3200K Warm/Cool split, opposite Silhouette Rim at
 *     theta = -150 deg, decay = 2 practicals).
 *  2. High-Contrast Light Gobos (`SpotLight.map`, decay = 0): projects crisp dappled canopy-branch,
 *     palm-frond, stone-archway, or window-mullion shadows across ground & walls.
 *  3. True `GTAOPass` (Ground-Truth Ambient Occlusion) inside `EffectComposer` for velvety crevice
 *     & contact occlusion under eaves, cobblestones, crates & grounded props.
 *  4. SAFE Post-ToneMap `FilmicGradeShaderPass` (runs strictly AFTER `OutputPass` on clamped [0..1]
 *     sRGB values — zero HDR negative-channel inversion!).
 *  5. Miniature Studio PMREM 4-Panel Softbox IBL + Painterly Cumulus Sky Dome.
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const V6_LIGHTING_MOODS = {
  golden_village: {
    zenith: 0x1b457c,         // Deep Mediterranean cobalt sky matching v63 jewel-tone contrast!
    midSky: 0x4e80b4,
    horizon: 0xffba74,
    lowerHaze: 0xd09e74,
    deepBelow: 0x24212e,
    sunColor: 0xffc97e,       // 3300K Rich Golden Dawn Raking Key
    sunPos: [22, 15, 11],     // Lower raking angle carving crisp architectural relief & deep shadows!
    sunIntensity: 1.52,
    hemiSky: 0x6296e0,        // Cool sapphire shadow fill (prevents washed beige shadows!)
    hemiGround: 0x4c3a2c,
    hemiIntensity: 0.28,      // Dramatic chiaroscuro shadow contrast
    fillColor: 0x5484cc,
    fillPos: [-22, 11, 14],
    fillIntensity: 0.32,
    rimColor: 0xffe0a6,
    rimPos: [-16, 15, -20],
    rimIntensity: 1.55,
    goboIntensity: 3.15,      // Crisp dappled sunlit olive canopy projector
    goboColor: 0xffcc7e,
    fogColor: 0x9ab0ca,       // Cool coastal aerial perspective (replaces warm beige wash!)
    fogNear: 28,
    fogFar: 86,
    exposure: 0.84,
    bloomStrength: 0.14,
    bloomThreshold: 0.86,
    gradeWarmth: 0.015,
    gradeShadowCool: 0.085,
    vignetteStrength: 0.24,
    grainStrength: 0.012,
    envWarm: [2.5, 1.85, 1.25],
    envCool: [0.85, 1.22, 1.92],
  },
  morning_sunlit: {
    zenith: 0x1d589c,
    midSky: 0x5894cc,
    horizon: 0xebdcb8,
    lowerHaze: 0xb8ccd8,
    deepBelow: 0x2b3f56,
    sunColor: 0xffe4bc,
    sunPos: [24, 18, 14],
    sunIntensity: 1.65,
    hemiSky: 0x689ee8,
    hemiGround: 0x54483a,
    hemiIntensity: 0.30,
    fillColor: 0x5c8fd8,
    fillPos: [-24, 13, 18],
    fillIntensity: 0.30,
    rimColor: 0xffedd2,
    rimPos: [-18, 20, -22],
    rimIntensity: 1.38,
    goboIntensity: 2.35,
    goboColor: 0xffebd0,
    fogColor: 0xaac4dc,
    fogNear: 28,
    fogFar: 90,
    exposure: 0.83,
    bloomStrength: 0.10,
    bloomThreshold: 0.90,
    gradeWarmth: 0.005,
    gradeShadowCool: 0.080,
    vignetteStrength: 0.22,
    grainStrength: 0.011,
    envWarm: [2.2, 1.95, 1.62],
    envCool: [0.88, 1.25, 1.88],
  },
  cozy_hearth_interior: {
    zenith: 0x1a1722,
    midSky: 0x2d2428,
    horizon: 0x5c3a26,
    lowerHaze: 0x3b261c,
    deepBelow: 0x140e0e,
    sunColor: 0xffb462,
    sunPos: [14, 12, 10],
    sunIntensity: 1.15,
    hemiSky: 0x5a74a8,
    hemiGround: 0x4f301c,
    hemiIntensity: 0.18,
    fillColor: 0x526ea6,
    fillPos: [-16, 10, 14],
    fillIntensity: 0.24,
    rimColor: 0xffc478,
    rimPos: [-12, 13, -14],
    rimIntensity: 1.35,
    goboIntensity: 2.45,
    goboColor: 0xffbc70,
    fogColor: 0x2b1e1a,
    fogNear: 24,
    fogFar: 68,
    exposure: 0.88,
    bloomStrength: 0.18,
    bloomThreshold: 0.82,
    gradeWarmth: 0.045,
    gradeShadowCool: 0.065,
    vignetteStrength: 0.27,
    grainStrength: 0.014,
    envWarm: [2.5, 1.65, 0.98],
    envCool: [0.58, 0.74, 1.15],
  },
  twilight_lanterns: {
    zenith: 0x132240,
    midSky: 0x263f6b,
    horizon: 0x806a7c,
    lowerHaze: 0x3f4763,
    deepBelow: 0x121726,
    sunColor: 0x9bb8e8,
    sunPos: [-20, 22, 12],
    sunIntensity: 1.05,
    hemiSky: 0x5c7eb8,
    hemiGround: 0x3d2f2c,
    hemiIntensity: 0.24,
    fillColor: 0x4d6ca8,
    fillPos: [18, 12, 16],
    fillIntensity: 0.28,
    rimColor: 0xaad0ff,
    rimPos: [16, 18, -18],
    rimIntensity: 1.35,
    goboIntensity: 1.3,
    goboColor: 0x98b8e8,
    fogColor: 0x2c3c5c,
    fogNear: 18,
    fogFar: 60,
    exposure: 0.98,
    bloomStrength: 0.22,
    bloomThreshold: 0.80,
    gradeWarmth: 0.02,
    gradeShadowCool: 0.08,
    vignetteStrength: 0.30,
    grainStrength: 0.018,
    envWarm: [2.0, 1.48, 1.0],
    envCool: [0.82, 1.12, 1.75],
  },
  stormy_rain: {
    zenith: 0x1e2c3c,
    midSky: 0x364a5c,
    horizon: 0x627482,
    lowerHaze: 0x41505c,
    deepBelow: 0x18212a,
    sunColor: 0xb6cde0,
    sunPos: [-16, 24, 14],
    sunIntensity: 1.25,
    hemiSky: 0x748da3,
    hemiGround: 0x3a3e42,
    hemiIntensity: 0.30,
    fillColor: 0x5d778e,
    fillPos: [18, 12, 14],
    fillIntensity: 0.35,
    rimColor: 0xc8e0f5,
    rimPos: [16, 16, -18],
    rimIntensity: 1.45,
    goboIntensity: 0.95,
    goboColor: 0xaac4d8,
    fogColor: 0x4b5c6b,
    fogNear: 16,
    fogFar: 54,
    exposure: 0.96,
    bloomStrength: 0.16,
    bloomThreshold: 0.84,
    gradeWarmth: -0.02,
    gradeShadowCool: 0.07,
    vignetteStrength: 0.28,
    grainStrength: 0.018,
    envWarm: [1.35, 1.45, 1.62],
    envCool: [0.95, 1.20, 1.48],
  },
  moonlit_sapphire_courtyard: {
    zenith: 0x081228,
    midSky: 0x152b56,
    horizon: 0x2f588e,
    lowerHaze: 0x1b3256,
    deepBelow: 0x0a1324,
    sunColor: 0x8fbdf5,       // 9500K Crisp Silvery-Sapphire Moonlight Key (zero yellow wash!)
    sunPos: [20, 18, 15],
    sunIntensity: 1.18,
    hemiSky: 0x4b7cc9,        // Rich nocturnal royal-blue sky dome fill
    hemiGround: 0x1d2e4a,     // Cool marble night bounce
    hemiIntensity: 0.40,
    fillColor: 0x3b66ad,
    fillPos: [-22, 12, 14],
    fillIntensity: 0.36,
    rimColor: 0xa6d4ff,       // Crisp silver-blue moonlit silhouette rim
    rimPos: [-16, 16, -20],
    rimIntensity: 1.48,
    goboIntensity: 2.15,      // Soft cool moonlit archway gobo across marble floor
    goboColor: 0x7cb4f4,
    fogColor: 0x1c3358,
    fogNear: 24,
    fogFar: 86,
    exposure: 0.84,
    bloomStrength: 0.16,
    bloomThreshold: 0.86,
    gradeWarmth: -0.02,       // Cool moonlit cinema balance (zero yellow cast!)
    gradeShadowCool: 0.10,
    vignetteStrength: 0.28,
    grainStrength: 0.014,
    envWarm: [1.28, 1.68, 2.38],
    envCool: [0.68, 1.08, 1.98],
  },
  crimson_dawn: {
    zenith: 0x263864,
    midSky: 0x7b5e7a,
    horizon: 0xff9466,
    lowerHaze: 0xd47d64,
    deepBelow: 0x291c28,
    sunColor: 0xffad6c,
    sunPos: [26, 12, 12],
    sunIntensity: 1.75,
    hemiSky: 0x8ea0d4,
    hemiGround: 0x6b3f30,
    hemiIntensity: 0.26,
    fillColor: 0x687eb8,
    fillPos: [-22, 12, 16],
    fillIntensity: 0.32,
    rimColor: 0xffc88c,
    rimPos: [-18, 14, -20],
    rimIntensity: 1.65,
    goboIntensity: 3.1,
    goboColor: 0xffb472,
    fogColor: 0xd48e76,
    fogNear: 20,
    fogFar: 68,
    exposure: 0.96,
    bloomStrength: 0.18,
    bloomThreshold: 0.84,
    gradeWarmth: 0.075,
    gradeShadowCool: 0.055,
    vignetteStrength: 0.26,
    grainStrength: 0.016,
    envWarm: [3.0, 1.85, 1.18],
    envCool: [0.92, 1.12, 1.82],
  },
  desert_golden_dunes: {
    zenith: 0x164a8a,         // Deep vivid desert cerulean zenith
    midSky: 0x4b87c2,
    horizon: 0xffc986,        // Sun-baked warm desert gold horizon
    lowerHaze: 0xdca772,
    deepBelow: 0x3b2a1e,
    sunColor: 0xffd28c,       // 3600K Sculptural Raking Sandstone Sun Key
    sunPos: [26, 14, 12],     // Low raking angle carving crisp wind-rippled sand dune crests!
    sunIntensity: 1.72,
    hemiSky: 0x5c7ec8,        // Cool violet-indigo desert sky fill (prevents muddy beige shadows!)
    hemiGround: 0x8a5b32,     // Warm ochre sand bounce
    hemiIntensity: 0.28,
    fillColor: 0x5a72b8,
    fillPos: [-24, 11, 15],
    fillIntensity: 0.30,
    rimColor: 0xffe4ad,
    rimPos: [-18, 13, -22],
    rimIntensity: 1.62,
    goboIntensity: 2.95,      // Crisp palm-frond or sandstone archway shadow pattern
    goboColor: 0xffd48e,
    fogColor: 0xd8b288,       // Warm sunlit desert aerial perspective
    fogNear: 30,
    fogFar: 96,
    exposure: 0.85,
    bloomStrength: 0.13,
    bloomThreshold: 0.88,
    gradeWarmth: 0.038,
    gradeShadowCool: 0.075,
    vignetteStrength: 0.23,
    grainStrength: 0.012,
    envWarm: [2.75, 1.95, 1.25],
    envCool: [0.82, 1.05, 1.85],
  },
  alpine_crisp_snow: {
    zenith: 0x133c78,         // Crisp high-altitude sapphire sky
    midSky: 0x4e86cc,
    horizon: 0xdceeff,        // Luminous icy mountain mist horizon
    lowerHaze: 0xaecae6,
    deepBelow: 0x20344d,
    sunColor: 0xfff0d6,       // 5600K Clean Alpine Winter Sunlight
    sunPos: [22, 17, 15],
    sunIntensity: 1.58,
    hemiSky: 0x6296e8,        // Vibrant cobalt snow-shadow bounce (never dirty gray!)
    hemiGround: 0x446894,
    hemiIntensity: 0.34,
    fillColor: 0x5688dc,
    fillPos: [-22, 13, 16],
    fillIntensity: 0.34,
    rimColor: 0xe6f4ff,
    rimPos: [-16, 18, -20],
    rimIntensity: 1.48,
    goboIntensity: 2.25,
    goboColor: 0xfff4e0,
    fogColor: 0xb8d4ee,
    fogNear: 28,
    fogFar: 94,
    exposure: 0.82,
    bloomStrength: 0.12,
    bloomThreshold: 0.90,
    gradeWarmth: 0.008,
    gradeShadowCool: 0.092,
    vignetteStrength: 0.22,
    grainStrength: 0.011,
    envWarm: [2.25, 2.18, 2.02],
    envCool: [0.78, 1.22, 2.08],
  },
};

export function physicalLightIntensity(targetIrradiance, distanceToSubject, decay = 2) {
  if (decay === 0) return targetIrradiance;
  return targetIrradiance * Math.pow(Math.max(distanceToSubject, 0.25), decay);
}

/**
 * Generates a crisp, organic Light Gobo cookie (dappled olive-branch sunlight pools OR window mullions)
 * for `SpotLight.map` — casts unmistakable, warm dappled shadow rhythm across cobblestones & plaster!
 */
export function createLightGoboTexture(style = 'canopy') {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (style === 'window') {
    ctx.fillStyle = '#080808';
    ctx.fillRect(0, 0, size, size);
    ctx.filter = 'blur(8px)';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(68, 56, 174, 186);
    ctx.fillRect(270, 56, 174, 186);
    ctx.fillRect(68, 270, 174, 186);
    ctx.fillRect(270, 270, 174, 186);
    ctx.filter = 'none';
  } else if (style === 'palm_fronds') {
    // Crisp arched desert palm-frond shadow cookie for sandy courtyards & oases!
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.filter = 'blur(4px)';
    ctx.strokeStyle = '#0a0a0a';
    ctx.lineCap = 'round';
    const fronds = [
      { ox: 40, oy: 470, ang: -0.95, len: 430 },
      { ox: 60, oy: 460, ang: -0.58, len: 440 },
      { ox: 475, oy: 95, ang: 2.35, len: 410 },
      { ox: 460, oy: 120, ang: 2.75, len: 400 },
    ];
    for (const f of fronds) {
      const ex = f.ox + Math.cos(f.ang) * f.len;
      const ey = f.oy + Math.sin(f.ang) * f.len;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(f.ox, f.oy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      const nx = -Math.sin(f.ang), ny = Math.cos(f.ang);
      ctx.lineWidth = 9;
      for (let k = 1; k <= 14; k++) {
        const u = k / 15;
        const bx = f.ox + (ex - f.ox) * u;
        const by = f.oy + (ey - f.oy) * u;
        const blade = (1 - Math.abs(u - 0.5) * 1.4) * 76;
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + nx * blade * s + Math.cos(f.ang) * 26, by + ny * blade * s + Math.sin(f.ang) * 26);
          ctx.stroke();
        }
      }
    }
    ctx.filter = 'none';
    const rad = ctx.createRadialGradient(size / 2, size / 2, size * 0.28, size / 2, size / 2, size * 0.50);
    rad.addColorStop(0, 'rgba(0,0,0,0)');
    rad.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, size, size);
  } else if (style === 'archway') {
    // Sculptural courtyard/temple archway sunbeam gobo!
    ctx.fillStyle = '#080808';
    ctx.fillRect(0, 0, size, size);
    ctx.filter = 'blur(9px)';
    ctx.fillStyle = '#ffffff';
    for (const cx of [146, 366]) {
      ctx.beginPath();
      ctx.arc(cx, 182, 74, Math.PI, 0);
      ctx.lineTo(cx + 74, 438);
      ctx.lineTo(cx - 74, 438);
      ctx.closePath();
      ctx.fill();
    }
    ctx.filter = 'none';
  } else {
    // Dense, high-contrast sunlit olive-leaf shadow cookie: crisp dappled sun pools & dark twig filigree!
    ctx.fillStyle = '#0e0e0e';
    ctx.fillRect(0, 0, size, size);

    ctx.filter = 'blur(6px)';
    ctx.fillStyle = '#ffffff';
    const sunPools = [
      [256, 256, 48, 34, -0.3], [175, 215, 42, 28, 0.4], [340, 210, 46, 30, -0.5],
      [210, 325, 44, 30, 0.2],  [318, 320, 42, 28, -0.3], [262, 165, 40, 26, 0.15],
      [145, 295, 38, 25, 0.5],  [378, 280, 38, 24, -0.5], [258, 382, 42, 26, 0.1],
      [195, 135, 36, 24, -0.25],[335, 140, 36, 24, 0.35], [125, 175, 32, 22, 0.3],
      [395, 185, 34, 22, -0.35],[155, 385, 36, 24, -0.2], [358, 378, 36, 24, 0.25],
    ];
    for (const [cx, cy, rx, ry, rot] of sunPools) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.filter = 'blur(3px)';
    ctx.strokeStyle = '#0a0a0a';
    ctx.lineCap = 'round';
    const branches = [
      [[40, 140], [230, 230], [460, 175], 16],
      [[70, 360], [260, 270], [450, 340], 14],
      [[170, 60], [250, 250], [210, 450], 12],
      [[340, 75], [295, 240], [330, 445], 11],
    ];
    for (const [p0, p1, p2, lw] of branches) {
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]);
      ctx.stroke();
    }
    ctx.filter = 'none';

    const rad = ctx.createRadialGradient(size / 2, size / 2, size * 0.26, size / 2, size / 2, size * 0.50);
    rad.addColorStop(0, 'rgba(0,0,0,0)');
    rad.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Painterly Sky Dome with Soft Golden/Storybook Cumulus Clouds positioned in the visible horizon band!
 */
export function createPainterlyStorybookSky(moodKey = 'golden_village') {
  const m = V6_LIGHTING_MOODS[moodKey] || V6_LIGHTING_MOODS.golden_village;
  const geo = new THREE.SphereGeometry(190, 48, 32);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(...m.sunPos).normalize() },
      uZenith: { value: new THREE.Color(m.zenith) },
      uMidSky: { value: new THREE.Color(m.midSky) },
      uHorizon: { value: new THREE.Color(m.horizon) },
      uLowerHaze: { value: new THREE.Color(m.lowerHaze) },
      uDeepBelow: { value: new THREE.Color(m.deepBelow) },
      uSunColor: { value: new THREE.Color(m.sunColor) },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uZenith;
      uniform vec3 uMidSky;
      uniform vec3 uHorizon;
      uniform vec3 uLowerHaze;
      uniform vec3 uDeepBelow;
      uniform vec3 uSunColor;
      uniform float uTime;
      varying vec3 vDir;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.04; a *= 0.5; }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float y = d.y;
        vec3 col;
        if (y >= 0.0) {
          col = mix(uHorizon, uMidSky, smoothstep(0.0, 0.24, y));
          col = mix(col, uZenith, smoothstep(0.20, 0.78, y));
        } else {
          col = mix(uHorizon, uLowerHaze, smoothstep(0.0, -0.16, y));
          col = mix(col, uDeepBelow, smoothstep(-0.10, -0.55, y));
        }

        // Soft painterly cumulus clouds drifting slowly across visible upper horizon band
        if (y > 0.03) {
          vec2 uv = d.xz / (y + 0.24) * 1.15 + vec2(uTime * 0.008, 0.0);
          float c = fbm(uv);
          float cloudMask = smoothstep(0.45, 0.72, c) * smoothstep(0.04, 0.15, y) * smoothstep(0.72, 0.22, y);
          float sunLit = 0.55 + 0.45 * max(dot(d, uSunDir), 0.0);
          vec3 cloudCol = mix(uMidSky * 1.06, uHorizon * 1.14 + uSunColor * 0.16, sunLit);
          col = mix(col, cloudCol, cloudMask * 0.62);
        }

        float sunDot = max(dot(d, uSunDir), 0.0);
        col += uSunColor * (pow(sunDot, 9.0) * 0.34 + smoothstep(0.994, 0.999, sunDot) * 1.10);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'PainterlyStorybookSky';
  return mesh;
}

/**
 * Miniature Studio 4-Panel Softbox PMREM Environment
 */
export function buildMiniatureSoftboxEnvV6(renderer, moodKey = 'golden_village') {
  const m = V6_LIGHTING_MOODS[moodKey] || V6_LIGHTING_MOODS.golden_village;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const bgMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uTop: { value: new THREE.Color(m.midSky) },
      uMid: { value: new THREE.Color(m.horizon) },
      uBot: { value: new THREE.Color(m.hemiGround) },
    },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uTop,uMid,uBot; varying vec3 vP; void main(){ float y=vP.y; vec3 c = y>0.0 ? mix(uMid,uTop,pow(y,0.65)) : mix(uMid,uBot,pow(-y,0.6)); gl_FragColor=vec4(c,1.0); }`,
  });
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), bgMat));

  const addPanel = (pos, size, rgb) => {
    const p = new THREE.Mesh(
      new THREE.PlaneGeometry(size[0], size[1]),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(rgb[0], rgb[1], rgb[2]), side: THREE.DoubleSide })
    );
    p.position.set(...pos);
    p.lookAt(0, 0, 0);
    envScene.add(p);
  };
  addPanel([20, 22, 14], [18, 12], m.envWarm);
  addPanel([-22, 16, 12], [16, 12], m.envCool);
  addPanel([0, 28, -4], [22, 14], [m.envWarm[0] * 0.72, m.envWarm[1] * 0.72, m.envWarm[2] * 0.72]);
  addPanel([-12, 14, -22], [14, 10], [m.envWarm[0] * 0.9, m.envWarm[1] * 0.85, m.envWarm[2] * 0.7]);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt;
}

/**
 * Post-ToneMap Cinema Filmic Color Grade Shader (operates STRICTLY AFTER OutputPass on [0..1] sRGB!)
 * Zero HDR negative-channel inversion!
 */
export const FilmicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uWarmth: { value: 0.055 },
    uShadowCool: { value: 0.045 },
    uVignette: { value: 0.22 },
    uGrain: { value: 0.014 },
    uTime: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uWarmth;
    uniform float uShadowCool;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uTime;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = clamp(tex.rgb, 0.0, 1.0);
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));

      // Gentle highlight warmth & cool slate shadow split toning (Laika / Pixar colorimetry)
      vec3 hiTint = vec3(1.0 + uWarmth, 1.0 + uWarmth * 0.42, 1.0 - uWarmth * 0.48);
      vec3 shTint = vec3(1.0 - uShadowCool * 0.40, 1.0 + uShadowCool * 0.08, 1.0 + uShadowCool * 0.72);
      col = clamp(col * mix(shTint, hiTint, smoothstep(0.16, 0.80, luma)), 0.0, 1.0);

      // Safe [0..1] subtle S-curve micro-contrast
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.14);

      // Soft optical lens vignette
      vec2 d = (vUv - 0.5) * vec2(1.0, 1.25);
      float vig = 1.0 - dot(d, d) * uVignette * 1.40;
      col *= clamp(vig, 0.66, 1.0);

      // Whisper-subtle stop-motion film grain (deterministic per time)
      float g = (rand(vUv * 420.0 + fract(uTime * 13.7)) - 0.5) * uGrain;
      col = clamp(col + vec3(g), 0.0, 1.0);

      gl_FragColor = vec4(col, tex.a);
    }
  `,
};

/**
 * Full V6 Tactile Cinema Lighting + Light Gobo + GTAO + Post-ToneMap Filmic Grade Rig!
 */
export function setupTactileLightingV6({
  renderer,
  scene,
  camera,
  width = 1080,
  height = 1920,
  mood = 'golden_village',
  enableGTAO = true,
  gtaoHalfRes = false,
  goboStyle = 'canopy',
  goboTarget = [0, 0, -1.5],
} = {}) {
  const m = V6_LIGHTING_MOODS[mood] || V6_LIGHTING_MOODS.golden_village;

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = m.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const skyDome = createPainterlyStorybookSky(mood);
  scene.add(skyDome);

  const envRT = buildMiniatureSoftboxEnvV6(renderer, mood);
  scene.environment = envRT.texture;
  scene.fog = new THREE.Fog(m.fogColor, m.fogNear, m.fogFar);

  // 1. Mood-capped HemisphereLight (zero AmbientLight per /threejs-scene-director!)
  const hemiLight = new THREE.HemisphereLight(m.hemiSky, m.hemiGround, m.hemiIntensity);
  scene.add(hemiLight);

  // 2. Primary Key Sun (tight shadow frustum <= 0.016m/texel for crisp soft PCF shadows!)
  const sunLight = new THREE.DirectionalLight(m.sunColor, m.sunIntensity);
  sunLight.position.set(...m.sunPos);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 75;
  const sBound = 16;
  sunLight.shadow.camera.left = -sBound;
  sunLight.shadow.camera.right = sBound;
  sunLight.shadow.camera.top = sBound;
  sunLight.shadow.camera.bottom = -sBound;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.025;
  sunLight.shadow.radius = 2.2;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // 3. Opposite Cool Fill Light (castShadow = false)
  const fillLight = new THREE.DirectionalLight(m.fillColor, m.fillIntensity);
  fillLight.position.set(...m.fillPos);
  scene.add(fillLight);

  // 4. Opposite Backlight Silhouette Rim (theta = -150 deg -> crisp architectural & foliage rim separation!)
  const rimLight = new THREE.DirectionalLight(m.rimColor, m.rimIntensity);
  rimLight.position.set(...m.rimPos);
  scene.add(rimLight);

  // 5. V6 Light Gobo Projector (tight ~28-deg cone & decay = 0 so dappled olive-leaf sun pools read vividly!)
  const goboTex = createLightGoboTexture(goboStyle);
  const goboLight = new THREE.SpotLight(m.goboColor, m.goboIntensity, 56, Math.PI / 6.2, 0.28, 0.0);
  goboLight.position.set(m.sunPos[0] * 0.52, m.sunPos[1] * 0.85, m.sunPos[2] * 0.58);
  goboLight.target.position.set(...goboTarget);
  goboLight.map = goboTex;
  goboLight.castShadow = false;
  scene.add(goboLight);
  scene.add(goboLight.target);

  // Separate Transparent Atmosphere Overlay Scene (sun shafts, dust motes, chimney smoke)
  // Rendered AFTER GTAOPass with clear=false so GTAOPass NEVER stamps dark squares on transparent quads (ERR-44!)
  const atmosScene = new THREE.Scene();

  // 6. EffectComposer: RenderPass(opaque) -> GTAOPass(opaque) -> RenderPass(atmos, clear=false) -> Bloom -> OutputPass -> FilmicGrade!
  const composer = new EffectComposer(renderer);
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  let gtaoPass = null;
  if (enableGTAO) {
    const gtaoW = gtaoHalfRes ? Math.max(360, Math.round(width * 0.5)) : width;
    const gtaoH = gtaoHalfRes ? Math.max(640, Math.round(height * 0.5)) : height;
    gtaoPass = new GTAOPass(scene, camera, gtaoW, gtaoH);
    gtaoPass.output = GTAOPass.OUTPUT.Default;
    gtaoPass.updateGtaoMaterial({
      radius: 0.72,
      distanceExponent: 1.75,
      thickness: 1.5,
      scale: 1.12,
      samples: 14,
      distanceFallOff: 0.9,
    });
    gtaoPass.updatePdMaterial({
      lumaPhi: 8.5,
      depthPhi: 2.0,
      normalPhi: 3.0,
      radius: 3.0,
      rings: 2,
      samples: 12,
    });
    gtaoPass.blendIntensity = 0.84;
    composer.addPass(gtaoPass);
  }

  const atmosPass = new RenderPass(atmosScene, camera);
  atmosPass.clear = false;
  atmosPass.clearDepth = false;
  composer.addPass(atmosPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    m.bloomStrength,
    0.40,
    m.bloomThreshold
  );
  composer.addPass(bloomPass);

  // CRITICAL: OutputPass (ACESFilmicToneMapping + linear->sRGB) MUST precede FilmicGradeShaderPass!
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  const gradePass = new ShaderPass(FilmicGradeShader);
  gradePass.uniforms.uWarmth.value = m.gradeWarmth;
  gradePass.uniforms.uShadowCool.value = m.gradeShadowCool;
  gradePass.uniforms.uVignette.value = m.vignetteStrength;
  gradePass.uniforms.uGrain.value = m.grainStrength;
  composer.addPass(gradePass);

  function updateAtmosphere(t) {
    skyDome.material.uniforms.uTime.value = t;
    gradePass.uniforms.uTime.value = t;
    // Gentle organic breeze shimmer on dappled olive Gobo shadow pattern!
    goboLight.target.position.x = goboTarget[0] + Math.sin(t * 0.95) * 0.36;
    goboLight.target.position.z = goboTarget[2] + Math.cos(t * 0.72) * 0.28;
  }

  return {
    composer,
    atmosScene,
    renderPass,
    atmosPass,
    gtaoPass,
    bloomPass,
    outputPass,
    gradePass,
    skyDome,
    hemiLight,
    sunLight,
    fillLight,
    rimLight,
    goboLight,
    envRT,
    updateAtmosphere,
  };
}
