/**
 * studioShell.js — V7.1 Universal Biome-Agnostic Cinema Scene Shell
 *
 * Works identically for ANY story biome (Forest, City, Harbor, Desert, Interior, Space):
 *  - WebGL2 renderer + 35mm PerspectiveCamera
 *  - Calibrated `setupTactileLightingV6` (7 moods + Light Gobo + GTAOPass halfRes + isolated `atmosScene`)
 *  - Safe opaque-depth `BokehPass` + post-OutputPass `CinemaFilmicWhipShader` (clamped [0..1], zero ERR-49/50!)
 *  - Shared `createTactileMaterialPack` + `createAmbientLifeController`
 */

import * as THREE from 'three';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { createTactileMaterialPack } from './tactileDioramaKit.js';
import { setupTactileLightingV6 } from './lightingAndSkyV6.js';
import { createAmbientLifeController } from './ambientLifeV6.js';
import { CinemaFilmicWhipShader } from './cameraDirectorV63.js';
import { resolveExportProfile } from './exportProfiles.js';

export function createStudioShell({
  profileId = 'draft_1080p30',
  mood = 'moonlit_sapphire_courtyard',
  goboStyle = 'canopy',
  goboTarget = [0, 0.3, 0],
  shadowExtent = 34,
  seed = 712026,
  near = 0.20,
  far = 260,
  grade = null,
} = {}) {
  const profile = resolveExportProfile(profileId);
  const W = profile.width;
  const H = profile.height;
  const FPS = profile.fps;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(W, H);
  renderer.setPixelRatio(1);
  document.body.appendChild(renderer.domElement);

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
    enableGTAO: true,
    gtaoHalfRes: profile.gtaoHalfRes,
  });

  lighting.sunLight.shadow.camera.left = -shadowExtent;
  lighting.sunLight.shadow.camera.right = shadowExtent;
  lighting.sunLight.shadow.camera.top = shadowExtent;
  lighting.sunLight.shadow.camera.bottom = -shadowExtent;
  lighting.sunLight.shadow.camera.updateProjectionMatrix();

  // Exact V7 Cinema Post-Processing Chain (opaque-depth BokehPass + clamped post-ACES CinemaFilmicWhipShader)
  const bokehPass = new BokehPass(scene, camera, {
    focus: 7.5,
    aperture: 0.00018,
    maxblur: 0.0052,
  });
  bokehPass.setSize(W, H);

  const isNight = mood === 'moonlit_sapphire_courtyard' || mood === 'twilight_lanterns' || mood === 'stormy_rain';
  const whipPass = new ShaderPass(CinemaFilmicWhipShader);
  whipPass.uniforms.uWarmth.value = grade?.warmth ?? (isNight ? -0.02 : 0.045);
  whipPass.uniforms.uShadowCool.value = grade?.shadowCool ?? (isNight ? 0.105 : 0.045);
  whipPass.uniforms.uVignette.value = grade?.vignette ?? 0.24;
  whipPass.uniforms.uGrain.value = grade?.grain ?? 0.011;

  const passes = lighting.composer.passes;
  const atmosIdx = passes.indexOf(lighting.atmosPass);
  if (atmosIdx >= 0) passes.splice(atmosIdx + 1, 0, bokehPass);
  const oldGradeIdx = passes.indexOf(lighting.gradePass);
  if (oldGradeIdx >= 0) passes.splice(oldGradeIdx, 1, whipPass);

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

  return {
    profile, W, H, FPS,
    renderer, scene, camera, lighting, bokehPass, whipPass,
    mats, ambientLife,
    applyCameraAndPost,
    renderFrame,
  };
}
