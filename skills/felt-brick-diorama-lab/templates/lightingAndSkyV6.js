/**
 * lightingAndSkyV6.js — Tactile Cinema Lighting, Light Gobos, GTAO & Filmic Grading Engine (v6.0.1)
 *
 * Upgrades v5.x lighting into genuine Laika / Pixar stop-motion miniature photography:
 *  1. 6 Physically Calibrated Lighting Moods (zero AmbientLight, mood-capped HemisphereLight,
 *     >= 3200K Warm/Cool split, opposite Silhouette Rim at theta = -150 deg, decay = 2 practicals).
 *  2. High-Contrast Light Gobos (`SpotLight.map`, decay = 0): projects crisp dappled olive-branch
 *     or window-mullion shadows across cobblestones and warm plaster walls (/3d-scene-life!).
 *  3. True `GTAOPass` (Ground-Truth Ambient Occlusion) inside `EffectComposer` for velvety crevice
 *     & contact occlusion under eaves, cobblestones, crates & plush boots.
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
    interiorMode: false,
    zenith: 0x3b6ea5,
    midSky: 0x99b8d4,
    horizon: 0xffc684,
    lowerHaze: 0xe6ad7c,
    deepBelow: 0x3d333c,
    sunColor: 0xffcf88,       // 3300K Rich Golden Dawn Key (never #FFFFFF!)
    sunPos: [20, 15, 13],     // ~32° 3/4 raking key carving stone & plaster relief
    sunIntensity: 1.95,       // Sculptural warm key (Key/(Fill+Hemi) = 16.25:1!)
    hemiSky: 0x7a9fd0,        // #7A9FD0 Cool sky shadow bounce
    hemiGround: 0x5c422c,     // Warm terracotta & sandstone bounce
    hemiIntensity: 0.06,      // Tightly restrained ambient lift (Fill+Hemi = 0.12)
    fillColor: 0x7a9fd0,      // #7A9FD0 Cool opposite shadow fill
    fillPos: [-22, 11, 14],
    fillIntensity: 0.06,
    rimColor: 0xffe4ae,       // Warm golden back-rim separating plush silhouette
    rimPos: [-16, 15, -20],
    rimIntensity: 1.45,
    goboIntensity: 2.35,      // Lush dappled olive canopy without ACES beige blowout
    goboColor: 0xffd28a,
    fogColor: 0xe8c4a0,
    fogNear: 22,              // 0% hero haze (d <= 20), 35-55% warm aerial lift on BG!
    fogFar: 74,
    exposure: 0.94,
    envIntensity: 0.48,
    puppetEmissiveScale: 0.28,
    bloomStrength: 0.13,
    bloomThreshold: 0.90,
    gradeWarmth: 0.045,
    gradeShadowCool: 0.055,
    vignetteStrength: 0.22,
    grainStrength: 0.004,
    grade: {
      shadowTint: [0.88, 0.94, 1.06],
      highlightTint: [1.06, 1.01, 0.93],
      contrast: 1.08,
      saturation: 1.06,
      exposure: 0.94,
      vignette: 0.22,
      grain: 0.004,
    },
    envWarm: [2.4, 1.88, 1.28],
    envCool: [0.85, 1.15, 1.68],
  },
  morning_sunlit: {
    interiorMode: false,
    zenith: 0x4c8cc8,
    midSky: 0x96c8ed,
    horizon: 0xf7ecd7,
    lowerHaze: 0xd9e3ea,
    deepBelow: 0x4c6882,
    sunColor: 0xffe8be,       // #FFE8BE Warm morning sun split
    sunPos: [24, 14.6, 18],   // ~26.0° raking elevation (zero harsh hat/bangs forehead shadows!)
    sunIntensity: 2.05,       // Crisp sculptural key (Key/(Fill+Hemi) = 10.25:1!)
    hemiSky: 0x7ca4d8,        // #7CA4D8 Cool sky shadow fill
    hemiGround: 0x6b5844,
    hemiIntensity: 0.11,      // Ambient lift cut >70% vs flat daylight wash
    fillColor: 0x7ca4d8,      // #7CA4D8 Cool opposite shadow bounce
    fillPos: [-24, 13, 18],
    fillIntensity: 0.09,
    rimColor: 0xfff3de,
    rimPos: [-18, 16, -22],
    rimIntensity: 1.30,
    goboIntensity: 2.10,
    goboColor: 0xffefd0,
    fogColor: 0xe6edf2,
    fogNear: 25,
    fogFar: 82,
    exposure: 0.90,
    envIntensity: 0.45,
    puppetEmissiveScale: 0.25,
    bloomStrength: 0.09,
    bloomThreshold: 0.92,
    gradeWarmth: 0.028,
    gradeShadowCool: 0.048,
    vignetteStrength: 0.19,
    grainStrength: 0.004,
    grade: {
      shadowTint: [0.89, 0.95, 1.07],
      highlightTint: [1.04, 1.01, 0.95],
      contrast: 1.07,
      saturation: 1.05,
      exposure: 0.90,
      vignette: 0.19,
      grain: 0.004,
    },
    envWarm: [2.1, 1.92, 1.62],
    envCool: [0.92, 1.24, 1.68],
  },
  cozy_hearth_interior: {
    interiorMode: true,       // True shadow-sealed interior mode: zero outdoor sky/gobo/PMREM ceiling leak!
    zenith: 0x16121a,
    midSky: 0x241c20,
    horizon: 0x452b1d,
    lowerHaze: 0x2b1b14,
    deepBelow: 0x120d0c,
    sunColor: 0xffaa52,       // Outdoor sun disabled in interiorMode (interiorKeyLight drives hero shadows!)
    sunPos: [9, 7.5, 6],
    sunIntensity: 0.0,
    interiorKeyColor: 0xffaa52,     // 2600K Warm amber hearth/lamp shadow-casting key
    interiorKeyPos: [2.4, 3.4, 2.2], // Inside enclosed room ceiling bounds (avoid roof self-occlusion!)
    interiorKeyTarget: [0, 1.0, 0],
    interiorKeyIntensity: 2.55,     // Key/(Fill+Hemi) = 7.97:1 — rich contrast while keeping opposite-facing dialogue readable!
    hemiSky: 0x425285,        // Subtle cool-indigo ceiling bounce (prevents pitch-black opposite faces)
    hemiGround: 0x6b3d20,     // Warm timber floor bounce
    hemiIntensity: 0.14,
    fillColor: 0x5c73ad,      // Soft interior opposite shadow fill
    fillPos: [-8, 5.5, 8],
    fillIntensity: 0.18,
    rimColor: 0xffc070,
    rimPos: [-10, 10, -12],
    rimIntensity: 1.15,
    goboIntensity: 0.0,       // Suppressed outdoor canopy gobo in sealed interior
    goboColor: 0xffbf74,
    fogColor: 0x2a1e18,
    fogNear: 20,
    fogFar: 58,
    exposure: 1.02,
    envIntensity: 0.28,       // Controlled interior reflection without ceiling leak!
    puppetEmissiveScale: 0.52,
    bloomStrength: 0.20,
    bloomThreshold: 0.82,
    gradeWarmth: 0.065,
    gradeShadowCool: 0.065,
    vignetteStrength: 0.30,
    grainStrength: 0.004,
    grade: {
      shadowTint: [0.82, 0.88, 1.08],
      highlightTint: [1.09, 0.99, 0.86],
      contrast: 1.12,
      saturation: 1.08,
      exposure: 0.98,
      vignette: 0.30,
      grain: 0.004,
    },
    envWarm: [1.45, 0.95, 0.52],
    envCool: [0.32, 0.42, 0.72],
  },
  twilight_lanterns: {
    interiorMode: false,
    zenith: 0x132240,
    midSky: 0x263f6b,
    horizon: 0x806a7c,
    lowerHaze: 0x3f4763,
    deepBelow: 0x121726,
    sunColor: 0x9bb8e8,
    sunPos: [-20, 18, 12],
    sunIntensity: 1.48,       // Key/(Fill+Hemi) = 8.71:1
    hemiSky: 0x5c7eb8,
    hemiGround: 0x3d2f2c,
    hemiIntensity: 0.08,
    fillColor: 0x4d6ca8,
    fillPos: [18, 12, 16],
    fillIntensity: 0.09,
    rimColor: 0xaad0ff,
    rimPos: [16, 18, -18],
    rimIntensity: 1.35,
    goboIntensity: 1.45,
    goboColor: 0x98b8e8,
    fogColor: 0x2c3c5c,
    fogNear: 18,
    fogFar: 60,
    exposure: 0.96,
    envIntensity: 0.45,
    puppetEmissiveScale: 0.80,
    bloomStrength: 0.22,
    bloomThreshold: 0.80,
    gradeWarmth: 0.02,
    gradeShadowCool: 0.085,
    vignetteStrength: 0.28,
    grainStrength: 0.004,
    grade: {
      shadowTint: [0.84, 0.92, 1.10],
      highlightTint: [1.03, 0.99, 0.94],
      contrast: 1.10,
      saturation: 1.06,
      exposure: 0.96,
      vignette: 0.28,
      grain: 0.004,
    },
    envWarm: [1.85, 1.38, 0.95],
    envCool: [0.78, 1.08, 1.70],
  },
  stormy_rain: {
    interiorMode: false,
    zenith: 0x1e2c3c,
    midSky: 0x364a5c,
    horizon: 0x627482,
    lowerHaze: 0x41505c,
    deepBelow: 0x18212a,
    sunColor: 0xb6cde0,
    sunPos: [-16, 19, 14],
    sunIntensity: 1.55,       // Key/(Fill+Hemi) = 7.75:1
    hemiSky: 0x748da3,
    hemiGround: 0x3a3e42,
    hemiIntensity: 0.10,
    fillColor: 0x5d778e,
    fillPos: [18, 12, 14],
    fillIntensity: 0.10,
    rimColor: 0xc8e0f5,
    rimPos: [16, 16, -18],
    rimIntensity: 1.45,
    goboIntensity: 0.95,
    goboColor: 0xaac4d8,
    fogColor: 0x4b5c6b,
    fogNear: 16,
    fogFar: 54,
    exposure: 0.94,
    envIntensity: 0.42,
    puppetEmissiveScale: 0.72,
    bloomStrength: 0.16,
    bloomThreshold: 0.84,
    gradeWarmth: -0.02,
    gradeShadowCool: 0.075,
    vignetteStrength: 0.28,
    grainStrength: 0.004,
    grade: {
      shadowTint: [0.86, 0.93, 1.06],
      highlightTint: [0.97, 1.00, 1.04],
      contrast: 1.10,
      saturation: 0.94,
      exposure: 0.94,
      vignette: 0.28,
      grain: 0.004,
    },
    envWarm: [1.30, 1.40, 1.58],
    envCool: [0.90, 1.15, 1.42],
  },
  moonlit_sapphire_courtyard: {
    interiorMode: false,
    zenith: 0x081228,
    midSky: 0x152b56,
    horizon: 0x2f588e,
    lowerHaze: 0x1b3256,
    deepBelow: 0x0a1324,
    sunColor: 0x8fbdf5,       // 9500K Crisp Silvery-Sapphire Moonlight Key (preserved & intact!)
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
    envIntensity: 1.0,
    puppetEmissiveScale: 0.95,
    bloomStrength: 0.16,
    bloomThreshold: 0.86,
    gradeWarmth: -0.02,       // Cool moonlit cinema balance (zero yellow cast!)
    gradeShadowCool: 0.10,
    vignetteStrength: 0.28,
    grainStrength: 0.004,
    grade: {
      shadowTint: [0.85, 0.93, 1.10],
      highlightTint: [0.98, 1.00, 1.03],
      contrast: 1.08,
      saturation: 1.04,
      exposure: 0.84,
      vignette: 0.28,
      grain: 0.004,
    },
    envWarm: [1.28, 1.68, 2.38],
    envCool: [0.68, 1.08, 1.98],
  },
  crimson_dawn: {
    interiorMode: false,
    zenith: 0x263864,
    midSky: 0x7b5e7a,
    horizon: 0xff9466,
    lowerHaze: 0xd47d64,
    deepBelow: 0x291c28,
    sunColor: 0xffad6c,
    sunPos: [26, 12, 12],     // ~22.7° low dramatic crimson-dawn raking key
    sunIntensity: 2.05,       // Key/(Fill+Hemi) = 10.25:1
    hemiSky: 0x8ea0d4,
    hemiGround: 0x6b3f30,
    hemiIntensity: 0.10,
    fillColor: 0x687eb8,
    fillPos: [-22, 12, 16],
    fillIntensity: 0.10,
    rimColor: 0xffc88c,
    rimPos: [-18, 14, -20],
    rimIntensity: 1.65,
    goboIntensity: 2.45,
    goboColor: 0xffb472,
    fogColor: 0xd48e76,
    fogNear: 20,
    fogFar: 68,
    exposure: 0.95,
    envIntensity: 0.48,
    puppetEmissiveScale: 0.42,
    bloomStrength: 0.18,
    bloomThreshold: 0.84,
    gradeWarmth: 0.068,
    gradeShadowCool: 0.06,
    vignetteStrength: 0.25,
    grainStrength: 0.004,
    grade: {
      shadowTint: [0.86, 0.90, 1.09],
      highlightTint: [1.08, 0.98, 0.90],
      contrast: 1.09,
      saturation: 1.08,
      exposure: 0.95,
      vignette: 0.25,
      grain: 0.004,
    },
    envWarm: [2.5, 1.55, 1.0],
    envCool: [0.80, 1.0, 1.65],
  },
};

export function getMoodContrastRatio(moodKey = 'golden_village') {
  const m = V6_LIGHTING_MOODS[moodKey] || V6_LIGHTING_MOODS.golden_village;
  const key = m.interiorMode ? (m.interiorKeyIntensity ?? m.sunIntensity) : m.sunIntensity;
  const ambient = Math.max(0.001, (m.fillIntensity ?? 0) + (m.hemiIntensity ?? 0));
  return +(key / ambient).toFixed(2);
}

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
  const skyScale = m.interiorMode ? 0.22 : (m.envIntensity ?? 1.0);
  const bgMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uTop: { value: new THREE.Color(m.interiorMode ? m.deepBelow : m.midSky).multiplyScalar(skyScale) },
      uMid: { value: new THREE.Color(m.interiorMode ? m.lowerHaze : m.horizon).multiplyScalar(skyScale) },
      uBot: { value: new THREE.Color(m.hemiGround).multiplyScalar(Math.min(1.0, skyScale * 1.15)) },
    },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uTop,uMid,uBot; varying vec3 vP; void main(){ float y=vP.y; vec3 c = y>0.0 ? mix(uMid,uTop,pow(y,0.65)) : mix(uMid,uBot,pow(-y,0.6)); gl_FragColor=vec4(c,1.0); }`,
  });
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), bgMat));

  const pScale = m.interiorMode ? 0.32 : (m.envIntensity ?? 1.0);
  const addPanel = (pos, size, rgb) => {
    const p = new THREE.Mesh(
      new THREE.PlaneGeometry(size[0], size[1]),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(rgb[0] * pScale, rgb[1] * pScale, rgb[2] * pScale), side: THREE.DoubleSide })
    );
    p.position.set(...pos);
    p.lookAt(0, 0, 0);
    envScene.add(p);
  };
  addPanel([20, 22, 14], [18, 12], m.envWarm);
  addPanel([-22, 16, 12], [16, 12], m.envCool);
  // Suppress overhead ceiling softbox in shadow-sealed interiorMode (prevents bright ceiling leak!)
  if (!m.interiorMode) {
    addPanel([0, 28, -4], [22, 14], [m.envWarm[0] * 0.72, m.envWarm[1] * 0.72, m.envWarm[2] * 0.72]);
  }
  addPanel([-12, 14, -22], [14, 10], [m.envWarm[0] * 0.9, m.envWarm[1] * 0.85, m.envWarm[2] * 0.7]);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt;
}

/**
 * Post-ToneMap Cinema Filmic Color Grade Shader (operates STRICTLY AFTER OutputPass on [0..1] sRGB!)
 * Multiplicative split-tone colorimetry (ZERO black-lifting washout, zero HDR negative-channel inversion!)
 */
export const FilmicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uShadowTint: { value: new THREE.Vector3(0.88, 0.94, 1.06) },
    uHighlightTint: { value: new THREE.Vector3(1.06, 1.01, 0.93) },
    uContrast: { value: 1.08 },
    uSaturation: { value: 1.05 },
    uWarmth: { value: 0.045 },
    uShadowCool: { value: 0.055 },
    uVignette: { value: 0.22 },
    uGrain: { value: 0.004 },
    uTime: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec3 uShadowTint;
    uniform vec3 uHighlightTint;
    uniform float uContrast;
    uniform float uSaturation;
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

      // Multiplicative shadow/highlight split-toning: pure black stays velvety black!
      vec3 splitTint = mix(uShadowTint, uHighlightTint, smoothstep(0.14, 0.78, luma));
      col = clamp(col * splitTint, 0.0, 1.0);

      // Filmic contrast around midtone pivot + subtle S-curve
      col = clamp((col - 0.42) * uContrast + 0.42, 0.0, 1.0);
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.10);

      // Luma-preserving saturation
      float luma2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = clamp(mix(vec3(luma2), col, uSaturation), 0.0, 1.0);

      // Soft optical lens vignette
      vec2 d = (vUv - 0.5) * vec2(1.0, 1.25);
      float vig = 1.0 - dot(d, d) * uVignette * 1.40;
      col *= clamp(vig, 0.64, 1.0);

      // Whisper-subtle stop-motion film grain rolled off in pitch blacks
      float gMask = smoothstep(0.02, 0.18, luma2);
      float g = (rand(vUv * 420.0 + fract(uTime * 13.7)) - 0.5) * uGrain * gMask;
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
  shadowFrustum = 16,
  interiorMode = null,
  interiorKeyPos = null,
  interiorKeyTarget = null,
} = {}) {
  const m = V6_LIGHTING_MOODS[mood] || V6_LIGHTING_MOODS.golden_village;
  const isInterior = interiorMode !== null ? Boolean(interiorMode) : Boolean(m.interiorMode);

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = m.grade?.exposure ?? m.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const skyDome = createPainterlyStorybookSky(mood);
  skyDome.visible = !isInterior;
  scene.add(skyDome);
  if (isInterior) {
    scene.background = new THREE.Color(m.deepBelow ?? 0x120d0c);
  }

  const envRT = buildMiniatureSoftboxEnvV6(renderer, mood);
  scene.environment = envRT.texture;
  if ('environmentIntensity' in scene) {
    scene.environmentIntensity = m.envIntensity ?? (isInterior ? 0.22 : 1.0);
  }
  scene.fog = new THREE.Fog(m.fogColor, m.fogNear, m.fogFar);

  // 1. Mood-capped HemisphereLight (zero AmbientLight per /threejs-scene-director!)
  const hemiLight = new THREE.HemisphereLight(m.hemiSky, m.hemiGround, m.hemiIntensity);
  scene.add(hemiLight);

  // 2. Primary Key Sun (disabled in shadow-sealed interiorMode so indoor hearth/lamp owns shadows!)
  const sunLight = new THREE.DirectionalLight(m.sunColor, isInterior ? 0.0 : m.sunIntensity);
  sunLight.position.set(...m.sunPos);
  sunLight.castShadow = !isInterior;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 75;
  const sBound = shadowFrustum;
  sunLight.shadow.camera.left = -sBound;
  sunLight.shadow.camera.right = sBound;
  sunLight.shadow.camera.top = sBound;
  sunLight.shadow.camera.bottom = -sBound;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.025;
  sunLight.shadow.radius = 2.2;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // 2B. Shadow-Sealed Interior Hearth / Lamp Key Light (active when interiorMode === true!)
  let interiorKeyLight = null;
  if (isInterior) {
    const keyPos = interiorKeyPos || m.interiorKeyPos || [2.4, 3.4, 2.2];
    const keyTgt = interiorKeyTarget || m.interiorKeyTarget || [0, 1.0, 0];
    interiorKeyLight = new THREE.SpotLight(
      m.interiorKeyColor ?? m.sunColor,
      m.interiorKeyIntensity ?? 2.25,
      28,
      Math.PI / 2.2,
      0.55,
      0.0
    );
    interiorKeyLight.position.set(...keyPos);
    interiorKeyLight.target.position.set(...keyTgt);
    interiorKeyLight.castShadow = true;
    interiorKeyLight.shadow.mapSize.set(2048, 2048);
    interiorKeyLight.shadow.camera.near = 0.5;
    interiorKeyLight.shadow.camera.far = 24;
    interiorKeyLight.shadow.bias = -0.0005;
    interiorKeyLight.shadow.normalBias = 0.025;
    interiorKeyLight.shadow.radius = 2.4;
    scene.add(interiorKeyLight);
    scene.add(interiorKeyLight.target);
  }
  const keyLight = interiorKeyLight || sunLight;

  // 3. Opposite Cool Fill Light (castShadow = false)
  const fillLight = new THREE.DirectionalLight(m.fillColor, m.fillIntensity);
  fillLight.position.set(...m.fillPos);
  scene.add(fillLight);

  // 4. Opposite Backlight Silhouette Rim (theta = -150 deg -> lush plush-felt halo edge!)
  const rimLight = new THREE.DirectionalLight(m.rimColor, m.rimIntensity);
  rimLight.position.set(...m.rimPos);
  scene.add(rimLight);

  // 5. V6 Light Gobo Projector (suppressed in shadow-sealed interiorMode!)
  const goboTex = createLightGoboTexture(goboStyle);
  const effGoboIntensity = isInterior ? 0.0 : m.goboIntensity;
  const goboLight = new THREE.SpotLight(m.goboColor, effGoboIntensity, 56, Math.PI / 6.2, 0.28, 0.0);
  goboLight.position.set(m.sunPos[0] * 0.52, m.sunPos[1] * 0.85, m.sunPos[2] * 0.58);
  goboLight.target.position.set(...goboTarget);
  goboLight.map = goboTex;
  goboLight.castShadow = false;
  goboLight.visible = !isInterior && effGoboIntensity > 0.001;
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
  let activeGradePass = gradePass;
  const currentGrade = {
    shadowTint: [...(m.grade?.shadowTint || [0.90, 0.95, 1.05])],
    highlightTint: [...(m.grade?.highlightTint || [1.04, 1.01, 0.95])],
    contrast: m.grade?.contrast ?? 1.08,
    saturation: m.grade?.saturation ?? 1.05,
    exposure: m.grade?.exposure ?? m.exposure,
    vignette: m.grade?.vignette ?? m.vignetteStrength ?? 0.22,
    grain: m.grade?.grain ?? m.grainStrength ?? 0.004,
  };

  function syncGradeUniforms(pass, g) {
    if (!pass?.uniforms) return;
    const u = pass.uniforms;
    if (u.uShadowTint?.value) u.uShadowTint.value.set(g.shadowTint[0], g.shadowTint[1], g.shadowTint[2]);
    if (u.uHighlightTint?.value) u.uHighlightTint.value.set(g.highlightTint[0], g.highlightTint[1], g.highlightTint[2]);
    if (u.uContrast) u.uContrast.value = g.contrast;
    if (u.uSaturation) u.uSaturation.value = g.saturation;
    if (u.uVignette) u.uVignette.value = g.vignette;
    if (u.uGrain) u.uGrain.value = g.grain;
    if (u.uWarmth && g.warmth !== undefined) u.uWarmth.value = g.warmth;
    if (u.uShadowCool && g.shadowCool !== undefined) u.uShadowCool.value = g.shadowCool;
  }

  function setGrade(overrides = {}) {
    if (!overrides) return currentGrade;
    if (overrides.shadowTint) currentGrade.shadowTint = [...overrides.shadowTint];
    if (overrides.highlightTint) currentGrade.highlightTint = [...overrides.highlightTint];
    if (overrides.contrast !== undefined) currentGrade.contrast = overrides.contrast;
    if (overrides.saturation !== undefined) currentGrade.saturation = overrides.saturation;
    if (overrides.vignette !== undefined) currentGrade.vignette = overrides.vignette;
    if (overrides.grain !== undefined) currentGrade.grain = overrides.grain;
    if (overrides.exposure !== undefined) {
      currentGrade.exposure = overrides.exposure;
      renderer.toneMappingExposure = overrides.exposure;
    }
    syncGradeUniforms(activeGradePass, currentGrade);
    return currentGrade;
  }

  function setActiveGradePass(pass) {
    if (!pass) return;
    activeGradePass = pass;
    syncGradeUniforms(activeGradePass, currentGrade);
  }

  syncGradeUniforms(gradePass, currentGrade);
  composer.addPass(gradePass);

  function updateAtmosphere(t) {
    skyDome.material.uniforms.uTime.value = t;
    if (activeGradePass?.uniforms?.uTime) {
      activeGradePass.uniforms.uTime.value = t;
    }
    // Gentle organic breeze shimmer on dappled olive Gobo shadow pattern (outdoor only)
    if (!isInterior && goboLight.visible) {
      goboLight.target.position.x = goboTarget[0] + Math.sin(t * 0.95) * 0.36;
      goboLight.target.position.z = goboTarget[2] + Math.cos(t * 0.72) * 0.28;
    }
  }

  const contrastRatio = +(keyLight.intensity / Math.max(0.001, fillLight.intensity + hemiLight.intensity)).toFixed(2);

  return {
    composer,
    atmosScene,
    renderPass,
    atmosPass,
    gtaoPass,
    bloomPass,
    outputPass,
    gradePass,
    get activeGradePass() { return activeGradePass; },
    skyDome,
    hemiLight,
    sunLight,
    interiorKeyLight,
    keyLight,
    fillLight,
    rimLight,
    goboLight,
    envRT,
    mood: m,
    moodKey: mood,
    grade: currentGrade,
    interiorMode: isInterior,
    puppetEmissiveScale: m.puppetEmissiveScale ?? 0.45,
    contrastRatio,
    setActiveGradePass,
    setGrade,
    updateAtmosphere,
  };
}
