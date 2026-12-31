/**
 * environmentShell.js — Biome-Agnostic Tactile Cinema Graphics & Lighting Shell
 *
 * Pure environment & graphics pipeline ONLY (ZERO characters, ZERO character animation, ZERO camera choreography):
 *  - WebGL2 renderer (ACESFilmicToneMapping + PCFSoftShadowMap + sRGB)
 *  - Dedicated single-mood `setupTactileLightingV6` (9 calibrated moods incl. Desert & Snow + Light Gobo + PMREM Softbox IBL)
 *  - Exact post-processing chain:
 *      RenderPass(opaque scene) -> GTAOPass -> RenderPass(atmosScene, clear=false) ->
 *      BokehPass(opaque depth) -> UnrealBloomPass -> OutputPass -> FilmicGradeShader(clamped [0..1])
 *  - Shared `createTactileMaterialPack` + `createAmbientLifeController`
 *  - Neutral `setStaticView` helper for look-dev environment rendering & inspection
 */

import * as THREE from 'three';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { createTactileMaterialPack } from './tactileDioramaKit.js';
import { setupTactileLightingV6 } from './lightingAndSkyV6.js';
import { createAmbientLifeController } from './ambientLifeV6.js';
import { resolveExportProfile } from './exportProfiles.js';

export function createEnvironmentShell({
  profileId = 'draft_1080p30',
  width = null,
  height = null,
  mood = 'golden_village',
  goboStyle = 'canopy',
  goboTarget = [0, 0.3, 0],
  shadowExtent = 34,
  seed = 712026,
  near = 0.20,
  far = 260,
  enableGTAO = true,
  enableBokeh = true,
  bokehFocus = 8.5,
  bokehAperture = 0.00016,
  bokehMaxBlur = 0.0048,
  grade = null,
  mountEl = null,
} = {}) {
  const profile = resolveExportProfile(profileId);
  const W = width ?? profile.width;
  const H = height ?? profile.height;
  const FPS = profile.fps;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(W, H);
  renderer.setPixelRatio(1);
  if (mountEl) {
    mountEl.appendChild(renderer.domElement);
  } else if (typeof document !== 'undefined' && document.body) {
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
    enableGTAO,
    gtaoHalfRes: profile.gtaoHalfRes,
  });

  lighting.sunLight.shadow.camera.left = -shadowExtent;
  lighting.sunLight.shadow.camera.right = shadowExtent;
  lighting.sunLight.shadow.camera.top = shadowExtent;
  lighting.sunLight.shadow.camera.bottom = -shadowExtent;
  lighting.sunLight.shadow.camera.updateProjectionMatrix();

  // Optional opaque-depth optical BokehPass inserted strictly AFTER atmosPass and BEFORE Bloom/Output/FilmicGrade
  let bokehPass = null;
  if (enableBokeh) {
    bokehPass = new BokehPass(scene, camera, {
      focus: bokehFocus,
      aperture: bokehAperture,
      maxblur: bokehMaxBlur,
    });
    bokehPass.setSize(W, H);
    const passes = lighting.composer.passes;
    const atmosIdx = passes.indexOf(lighting.atmosPass);
    if (atmosIdx >= 0) passes.splice(atmosIdx + 1, 0, bokehPass);
  }

  // Optional artistic color grade overrides (post-OutputPass clamped [0..1] FilmicGradeShader)
  if (grade && lighting.gradePass) {
    if (grade.warmth != null) lighting.gradePass.uniforms.uWarmth.value = grade.warmth;
    if (grade.shadowCool != null) lighting.gradePass.uniforms.uShadowCool.value = grade.shadowCool;
    if (grade.vignette != null) lighting.gradePass.uniforms.uVignette.value = grade.vignette;
    if (grade.grain != null) lighting.gradePass.uniforms.uGrain.value = grade.grain;
  }

  const mats = createTactileMaterialPack(seed);
  const ambientLife = createAmbientLifeController();

  /**
   * Neutral static viewpoint helper for look-dev environment rendering & inspection.
   * Plug in your own camera system externally if animating a full shot.
   */
  function setStaticView({
    pos = [0, 3.2, 10],
    target = [0, 1.8, 0],
    focalMm = 42,
    focusDist = null,
    dofAperture = bokehAperture,
  } = {}) {
    camera.filmGauge = 35;
    camera.setFocalLength(Math.max(20, Math.min(100, focalMm)));
    camera.up.set(0, 1, 0);
    if (Array.isArray(pos)) camera.position.set(pos[0], pos[1], pos[2]);
    else camera.position.copy(pos);
    const tgt = Array.isArray(target) ? new THREE.Vector3(target[0], target[1], target[2]) : target;
    camera.lookAt(tgt);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    if (bokehPass) {
      bokehPass.uniforms['focus'].value = Math.max(1.2, focusDist ?? camera.position.distanceTo(tgt));
      bokehPass.uniforms['aperture'].value = dofAperture;
    }
  }

  function updateEnvironment(t = 0) {
    lighting.updateAtmosphere(t);
    ambientLife.update(t);
  }

  function renderFrame(t = null) {
    if (t != null) updateEnvironment(t);
    lighting.composer.render();
  }

  return {
    profile, W, H, FPS,
    renderer, scene, camera, lighting, bokehPass,
    mats, ambientLife,
    setStaticView,
    updateEnvironment,
    renderFrame,
  };
}
