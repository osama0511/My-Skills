/**
 * studioShell.js — V7.2 Universal Biome-Agnostic Cinema Scene Shell
 *
 * Works identically for ANY story biome (Forest, City, Harbor, Desert, Interior, Space):
 *  - WebGL2 renderer (antialias: false backbuffer for EffectComposer memory savings) + 35mm PerspectiveCamera
 *  - Calibrated `setupTactileLightingV6` (7 moods, ±18u crisp shadow frustum, shadow-sealed interior, GTAO, isolated `atmosScene`)
 *  - Safe opaque-depth `BokehPass` (optional `halfResBokeh` / `?halfResBokeh=1` / `?lowMem=1`) +
 *    multiplicative split-tone `StudioFilmicWhipShader` (ZERO black-lift washout, 0.004 film grain!)
 *  - Shared `createTactileMaterialPack` + `createAmbientLifeController`
 */

import * as THREE from 'three';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { createTactileMaterialPack } from './tactileDioramaKit.js';
import { setupTactileLightingV6 } from './lightingAndSkyV6.js';
import { createAmbientLifeController } from './ambientLifeV6.js';
import { resolveExportProfile } from './exportProfiles.js';

/**
 * Post-ToneMap Multiplicative Split-Tone Filmic Color Grade + Directional Whip-Blur Shader (ERR-49 safe!)
 * Replaces additive black-lifting shadows so deep blacks remain pure velvety black while honoring mood.grade!
 */
export const StudioFilmicWhipShader = {
  uniforms: {
    tDiffuse:       { value: null },
    uShadowTint:    { value: new THREE.Vector3(0.88, 0.94, 1.06) },
    uHighlightTint: { value: new THREE.Vector3(1.06, 1.01, 0.93) },
    uContrast:      { value: 1.08 },
    uSaturation:    { value: 1.05 },
    uVignette:      { value: 0.24 },
    uGrain:         { value: 0.004 },
    uTime:          { value: 0.0 },
    uWhipBlurVec:   { value: new THREE.Vector2(0, 0) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 uShadowTint;
    uniform vec3 uHighlightTint;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uTime;
    uniform vec2 uWhipBlurVec;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 baseTex = texture2D(tDiffuse, vUv);
      vec3 col = baseTex.rgb;

      float blurMag = length(uWhipBlurVec);
      if (blurMag > 0.0005) {
        vec3 acc = col * 0.28;
        float wSum = 0.28;
        for (int i = -3; i <= 3; i++) {
          if (i == 0) continue;
          float fi = float(i) / 3.0;
          float w = 1.0 - abs(fi) * 0.45;
          vec2 suv = clamp(vUv + uWhipBlurVec * fi, vec2(0.002), vec2(0.998));
          acc += texture2D(tDiffuse, suv).rgb * w;
          wSum += w;
        }
        col = acc / wSum;
      }

      col = clamp(col, 0.0, 1.0);
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));

      // Multiplicative split-tone grade: zero additive black lift!
      vec3 splitTint = mix(uShadowTint, uHighlightTint, smoothstep(0.14, 0.78, lum));
      col = clamp(col * splitTint, 0.0, 1.0);

      // Gentle contrast around midtone pivot + subtle S-curve
      col = clamp((col - 0.42) * uContrast + 0.42, 0.0, 1.0);
      vec3 sCurve = col * col * (3.0 - 2.0 * col);
      col = mix(col, sCurve, 0.10);

      // Luma-preserving saturation
      float lum2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = clamp(mix(vec3(lum2), col, uSaturation), 0.0, 1.0);

      // Optical lens vignette
      vec2 d = vUv - 0.5;
      col *= clamp(1.0 - dot(d, d) * uVignette * 1.85, 0.62, 1.0);

      // Restrained H.264-friendly film grain (0.004 default, rolled off in deep blacks)
      float grainMask = smoothstep(0.02, 0.18, lum2);
      col += (hash12(vUv * 920.0 + fract(uTime * 17.3)) - 0.5) * uGrain * grainMask;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), baseTex.a);
    }
  `,
};

function readUrlBoolFlag(keys) {
  if (typeof window === 'undefined' || !window.location?.search) return false;
  const params = new URLSearchParams(window.location.search);
  return keys.some((k) => {
    const v = params.get(k);
    return v === '1' || v === 'true';
  });
}

export function createStudioShell(opts = {}) {
  const {
    profileId = 'draft_1080p30',
    mood = 'moonlit_sapphire_courtyard',
    goboStyle = 'canopy',
    goboTarget = [0, 0.3, 0],
    shadowFrustum = undefined,
    shadowExtent = undefined,
    seed = 712026,
    near = 0.20,
    far = 260,
    grade = null,
    halfResBokeh = undefined,
    antialias = false,
    preserveDrawingBuffer = true,
    interiorMode = null,
    interiorKeyPos = null,
    interiorKeyTarget = null,
  } = opts;

  const profile = resolveExportProfile(profileId);
  const W = profile.width;
  const H = profile.height;
  const FPS = profile.fps;
  const frustum = shadowFrustum ?? shadowExtent ?? 18;
  const useHalfResBokeh = halfResBokeh !== undefined
    ? Boolean(halfResBokeh)
    : readUrlBoolFlag(['halfResBokeh', 'lowMem']);

  // EffectComposer renders into its own RT -> backbuffer antialias: false saves MSAA VRAM!
  // preserveDrawingBuffer defaults true for 100% Playwright two-step seek(t) + toDataURL() safety;
  // callers using preserveDrawingBuffer: false can use shell.captureFrameDataURL().
  const renderer = new THREE.WebGLRenderer({
    antialias,
    preserveDrawingBuffer,
    powerPreference: 'high-performance',
  });
  renderer.setSize(W, H);
  renderer.setPixelRatio(1);
  if (typeof document !== 'undefined' && document.body) {
    document.body.appendChild(renderer.domElement);
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, W / H, near, far);
  camera.filmGauge = 35;

  const lighting = setupTactileLightingV6({
    renderer,
    scene,
    camera,
    width: W,
    height: H,
    mood,
    goboStyle,
    goboTarget,
    shadowFrustum: frustum,
    interiorMode,
    interiorKeyPos,
    interiorKeyTarget,
    enableGTAO: true,
    gtaoHalfRes: profile.gtaoHalfRes,
  });

  lighting.sunLight.shadow.camera.left = -frustum;
  lighting.sunLight.shadow.camera.right = frustum;
  lighting.sunLight.shadow.camera.top = frustum;
  lighting.sunLight.shadow.camera.bottom = -frustum;
  lighting.sunLight.shadow.camera.updateProjectionMatrix();

  // Exact V7 Cinema Post-Processing Chain (opaque-depth BokehPass + clamped post-ACES StudioFilmicWhipShader)
  const bokehPass = new BokehPass(scene, camera, {
    focus: 7.5,
    aperture: 0.00018,
    maxblur: 0.0052,
  });
  const bokehW = useHalfResBokeh ? Math.max(360, Math.round(W * 0.5)) : W;
  const bokehH = useHalfResBokeh ? Math.max(640, Math.round(H * 0.5)) : H;
  bokehPass.setSize(bokehW, bokehH);

  const whipPass = new ShaderPass(StudioFilmicWhipShader);
  const passes = lighting.composer.passes;
  const atmosIdx = passes.indexOf(lighting.atmosPass);
  if (atmosIdx >= 0) passes.splice(atmosIdx + 1, 0, bokehPass);
  const oldGradeIdx = passes.indexOf(lighting.gradePass);
  if (oldGradeIdx >= 0) passes.splice(oldGradeIdx, 1, whipPass);

  // Wire whipPass as the active filmic grade pass so lighting.updateAtmosphere & setGrade drive it live!
  lighting.setActiveGradePass(whipPass);

  function setGrade(gradeOverrides = {}) {
    if (!gradeOverrides) return lighting.grade;
    const normalized = { ...gradeOverrides };
    // Backward-compatibility shim for legacy { warmth, shadowCool } callers
    if (!normalized.highlightTint && gradeOverrides.warmth !== undefined) {
      const w = gradeOverrides.warmth;
      normalized.highlightTint = [1.0 + w, 1.0 + w * 0.35, 1.0 - w * 0.55];
    }
    if (!normalized.shadowTint && gradeOverrides.shadowCool !== undefined) {
      const sc = gradeOverrides.shadowCool;
      normalized.shadowTint = [1.0 - sc * 0.45, 1.0 + sc * 0.05, 1.0 + sc * 0.85];
    }
    return lighting.setGrade(normalized);
  }

  if (grade) {
    setGrade(grade);
  }

  const mats = createTactileMaterialPack(seed);
  const ambientLife = createAmbientLifeController();

  function applyCameraAndPost(camState, t) {
    camera.filmGauge = 35;
    camera.setFocalLength(Math.max(24, Math.min(92, camState.focalMm)));
    camera.up.set(0, 1, 0);
    camera.position.copy(camState.pos);
    camera.lookAt(camState.target);
    if (Math.abs(camState.rollDeg || 0) > 0.005) {
      camera.rotateZ(THREE.MathUtils.degToRad(camState.rollDeg));
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    camState.fov = camera.fov;

    bokehPass.uniforms['focus'].value = Math.max(1.2, camState.focusDist ?? camState.pos.distanceTo(camState.target));
    bokehPass.uniforms['aperture'].value = camState.dofAperture ?? 0.00018;
    whipPass.uniforms.uTime.value = t;
    whipPass.uniforms.uWhipBlurVec.value.copy(camState.whipBlurVec);
  }

  function renderFrame() {
    lighting.composer.render();
  }

  function captureFrameDataURL(mime = 'image/jpeg', quality = profile.jpegQuality ?? 0.93) {
    lighting.composer.render();
    return renderer.domElement.toDataURL(mime, quality);
  }

  return {
    profile, W, H, FPS,
    halfResBokeh: useHalfResBokeh,
    shadowFrustum: frustum,
    renderer, scene, camera, lighting, bokehPass, whipPass, filmicPass: whipPass,
    mats, ambientLife,
    setGrade,
    applyCameraAndPost,
    renderFrame,
    captureFrameDataURL,
  };
}
