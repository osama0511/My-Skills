/**
 * v63AvenueDemoScene.js — Flagship V6.3 360° Enclosed Avenue + Cinema Camera Showcase (13.0s, 390f @ 30fps, 1080x1920)
 *
 * Showcases ALL V6.0–V6.3 pillars working as ONE cohesive cinema world:
 *  - True 360° Handcrafted Tactile Miniature Avenue (North Clocktower Arch, South Boulevard Gate, 17 Townhouses,
 *    dual veined-marble sidewalks, damp moonlit porphyry road, 14 Victorian streetlamps, fairy-light garlands, Arabic signs)
 *  - Handcrafted Vintage Miniature Cars (lofted hood, brass grille, spoked zero-treadmill wheels, glowing headlamps, V6.2 drivers)
 *  - V6.2 Cinema Plush Cast (wool-fuzz Fresnel rim, night-safe warm skin SSS, glass-doll eyes, flowing cape & scarf)
 *  - V6.3 Cinema Camera Director: 6 continuous 360° compass beats (North Follow -> East Profile -> South Face ->
 *    Balcony Up + Rack-Focus -> North-facing Snap-Zoom on Southbound Car -> Front Bumper-Cam racing South!)
 *  - Safe Miniature BokehPass (opaque-only depth map, zero ERR-44/50 dark squares!) + Velocity Whip-Blur (post-OutputPass!)
 */

import * as THREE from 'three';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { createTactileMaterialPack } from './tactileDioramaKit.js';
import { setupTactileLightingV6 } from './lightingAndSkyV6.js';
import {
  createSunlitAtmosphereV6,
  createAmbientLifeController,
  createMarkerTrack,
} from './ambientLifeV6.js';
import { buildAvenueWorld360 } from './avenueWorld360.js';
import { buildAvenueCastAndTraffic } from './vehiclesAndCast.js';
import {
  evaluateAvenueCameraV63,
  evaluateAvenueCameraOneTakeV63,
  evaluateAvenueCameraOneTakeFastV63,
  CinemaFilmicWhipShader,
} from './cameraDirectorV63.js';
import { runCameraCheckV63 } from './cameraCheckV63.js';
import { auditScene } from './audit-overlap.js';
import { resolveExportProfile } from './exportProfiles.js';
import { WORLD } from './worldContract.js';

const TOTAL_DURATION = WORLD.TOTAL_DURATION;

// Deterministic 0% BGM Tactile Foley Event Markers synchronized to animation & 360° camera beats!
export const AUDIO_MARKERS = createMarkerTrack([
  // Hero brisk marble footsteps across Beats 1–3 (0.00 -> 6.40s, cadence every ~0.34s matching 2.42 u/s!)
  ...[0.15, 0.49, 0.83, 1.17, 1.51, 1.85, 2.19, 2.53, 2.87, 3.21, 3.55, 3.89, 4.23, 4.57, 4.91, 5.25, 5.59, 5.93, 6.27].map((t, i) => ({
    t,
    name: 'footstep_marble',
    gain: t < 2.4 ? 0.80 : (t < 4.4 ? 0.72 : 0.85),
    pan: t < 2.4 ? 0.14 : (t < 4.4 ? 0.0 : -0.08 + (i % 2) * 0.16),
  })),
  // Camera Beat Whip-Whooshes & Optical Accents
  { t: 2.36, name: 'whoosh_whip',     gain: 0.78, pan:  0.18 }, // Beat 1 -> Beat 2 East turn
  { t: 4.36, name: 'whoosh_whip',     gain: 0.75, pan: -0.15 }, // Beat 2 -> Beat 3 South face swing
  { t: 6.36, name: 'whoosh_rise',     gain: 0.80, pan:  0.12 }, // Beat 3 -> Beat 4 Balcony sweep up
  { t: 6.85, name: 'balcony_chime',   gain: 0.72, pan:  0.10 }, // Cozy warm lantern/chime accent on Hero Balcony
  { t: 8.36, name: 'whoosh_whip',     gain: 0.82, pan: -0.22 }, // Beat 4 -> Beat 5 Pan to Traffic
  { t: 8.95, name: 'snap_zoom_punch', gain: 0.88, pan:  0.00 }, // Beat 5 42mm -> 76mm Snap-Zoom onto Crimson Car!
  { t: 10.55, name: 'whoosh_drop',    gain: 0.92, pan:  0.00 }, // Beat 5 -> Beat 6 Drop onto Front Bumper-Cam!
  // Oncoming Vintage Cars whipping past on the LEFT during Bumper-Cam!
  { t: 11.42, name: 'car_pass_whoosh', gain: 0.98, pan: -0.45 }, // SageSedan zips past at t=11.45s!
  { t: 12.32, name: 'car_pass_whoosh', gain: 1.00, pan: -0.45 }, // CreamTealCoupe zips past at t=12.35s!
]);

export const AUDIO_MARKERS_FAST = createMarkerTrack([
  // Fast brisk Hero footsteps (0.00 -> 4.0s, every ~0.28s matching 2.35 u/s pace!)
  ...[0.12, 0.40, 0.68, 0.96, 1.24, 1.52, 1.80, 2.08, 2.36, 2.64, 2.92, 3.20, 3.48, 3.76].map((t, i) => ({
    t,
    name: 'footstep_marble',
    gain: 0.78,
    pan: t < 1.2 ? 0.14 : (t < 2.6 ? 0.0 : -0.08 + (i % 2) * 0.16),
  })),
  // Snappy High-Energy Whip-Sweep Whooshes synced to every 0.55-0.65s Expo-In-Out Camera Impulse!
  { t: 1.32, name: 'whoosh_whip',     gain: 0.85, pan:  0.22 }, // Rapid North -> East Whip-Orbit
  { t: 2.62, name: 'whoosh_whip',     gain: 0.85, pan: -0.22 }, // Rapid East -> South Whip-Orbit
  { t: 4.02, name: 'whoosh_rise',     gain: 0.88, pan:  0.15 }, // Snappy Crane Boom UP -> Balcony
  { t: 4.55, name: 'balcony_chime',   gain: 0.76, pan:  0.10 }, // Balcony sparkle chime
  { t: 5.38, name: 'whoosh_whip',     gain: 0.88, pan: -0.25 }, // Rapid Whip-Pan Left -> Roadway
  { t: 5.95, name: 'snap_zoom_punch', gain: 0.94, pan:  0.00 }, // Explosive 38 -> 78mm Snap-Zoom Punch!
  { t: 6.62, name: 'whoosh_drop',     gain: 0.96, pan:  0.00 }, // Lightning 180° Whip-Swoop Latch -> Front Bumper!
  { t: 7.33, name: 'car_pass_whoosh', gain: 1.00, pan: -0.45 }, // SageSedan Doppler rush!
  { t: 8.03, name: 'car_pass_whoosh', gain: 1.00, pan: -0.45 }, // CreamTealCoupe Doppler rush!
]);

async function initScene() {
  const params = new URLSearchParams(window.location.search);
  const rawMode = params.get('mode') || 'cut';
  const cameraMode = rawMode === 'onetake_fast' ? 'onetake_fast' : (rawMode === 'onetake' ? 'onetake' : 'cut');
  const profile = resolveExportProfile(params.get('profile') || 'draft_1080p30');
  const W = profile.width;
  const H = profile.height;
  const FPS = profile.fps;
  const isFast = cameraMode === 'onetake_fast';
  const sceneDuration = isFast ? 8.5 : TOTAL_DURATION;
  const evaluateCamFn = isFast
    ? evaluateAvenueCameraOneTakeFastV63
    : (cameraMode === 'onetake' ? evaluateAvenueCameraOneTakeV63 : evaluateAvenueCameraV63);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(W, H);
  renderer.setPixelRatio(1);
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, W / H, 0.22, 240);
  camera.filmGauge = 35;

  // 1. V6 Approved Moonlit Sapphire-Blue Cinema Lighting + Isolated atmosScene + GTAOPass (halfRes on 2K60!)
  const lighting = setupTactileLightingV6({
    renderer,
    scene,
    camera,
    width: W,
    height: H,
    mood: 'moonlit_sapphire_courtyard',
    goboStyle: 'window',
    goboTarget: [4.5, 0.3, 4.0],
    enableGTAO: true,
    gtaoHalfRes: profile.gtaoHalfRes,
  });

  // Expand directional shadow frustum cleanly over the active 360° avenue zone
  lighting.sunLight.shadow.camera.left = -28;
  lighting.sunLight.shadow.camera.right = 28;
  lighting.sunLight.shadow.camera.top = 34;
  lighting.sunLight.shadow.camera.bottom = -34;
  lighting.sunLight.shadow.camera.updateProjectionMatrix();

  // 2. Upgrade Composer with Safe Miniature BokehPass (opaque-only Z depth!) + Velocity Whip-Blur Filmic Pass!
  // Exact Pipeline Order:
  //   RenderPass(scene) -> GTAOPass(scene) -> RenderPass(atmosScene, clear=false)
  //   -> BokehPass(scene: opaque depth only, ZERO ERR-44/50 dark squares!)
  //   -> UnrealBloomPass -> OutputPass -> CinemaFilmicWhipShaderPass (post-ToneMap, ZERO ERR-49!)
  const bokehPass = new BokehPass(scene, camera, {
    focus: 8.5,
    aperture: 0.00022,
    maxblur: 0.0058,
  });
  bokehPass.setSize(W, H);
  const whipGradePass = new ShaderPass(CinemaFilmicWhipShader);
  whipGradePass.uniforms.uWarmth.value = -0.02;
  whipGradePass.uniforms.uShadowCool.value = 0.10;
  whipGradePass.uniforms.uVignette.value = 0.25;
  whipGradePass.uniforms.uGrain.value = 0.012;

  const passes = lighting.composer.passes;
  // Insert BokehPass right after atmosPass (index 3) and replace old gradePass at tail
  const atmosIdx = passes.indexOf(lighting.atmosPass);
  if (atmosIdx >= 0) passes.splice(atmosIdx + 1, 0, bokehPass);
  const oldGradeIdx = passes.indexOf(lighting.gradePass);
  if (oldGradeIdx >= 0) passes.splice(oldGradeIdx, 1, whipGradePass);

  // 3. Build 360° Enclosed Tactile Miniature Avenue + Isolated Moonlit Dust/Shafts
  const mats = createTactileMaterialPack(632026);
  const ambientLife = createAmbientLifeController();
  buildAvenueWorld360(scene, mats, lighting.atmosScene, ambientLife);

  const moonAtmos = createSunlitAtmosphereV6({
    shaftSpecs: [
      { pos: [ 2.2, 8.2, -16.0], rot: [0.06,  0.10, -0.34], width: 4.4, height: 18.0, opacity: 0.060 },
      { pos: [-2.4, 8.0,  14.0], rot: [0.05, -0.10, -0.32], width: 4.2, height: 17.0, opacity: 0.055 },
    ],
    moteCount: 46,
    moteBounds: { x: [-7.4, 7.4], y: [1.8, 9.4], z: [-32, 32] },
    moteColor: 0xc6e4ff,
    shaftColor: 0x8cc2ff,
    nearExcludeDist: 2.5,
  });
  lighting.atmosScene.add(moonAtmos.group);

  // 4. Build Handcrafted Vintage Cars, Drivers, Hero Walker & Balcony Residents
  const cast = buildAvenueCastAndTraffic(scene, mats, lighting.atmosScene, { fastMode: isFast });

  // Collect exact streetlamp XZ coordinates for ERR-43 near-clip camera audit
  const lampPositions = [];
  for (const lz of [-42, -28, -14, 0, 14, 28, 42]) {
    lampPositions.push({ x: -WORLD.LAMP_X, z: lz }, { x: WORLD.LAMP_X, z: lz });
  }

  function evaluateAt(t) {
    lighting.updateAtmosphere(t);
    ambientLife.update(t);
    const castState = cast.update(t);
    const camState = evaluateCamFn(camera, t, castState);

    // Update live Miniature Rack-Focus DoF + Velocity Whip-Blur uniforms!
    bokehPass.uniforms['focus'].value = Math.max(1.5, camState.focusDist);
    bokehPass.uniforms['aperture'].value = camState.dofAperture;
    whipGradePass.uniforms.uTime.value = t;
    whipGradePass.uniforms.uWhipBlurVec.value.copy(camState.whipBlurVec);

    moonAtmos.update(t, camera);
    return { castState, camState };
  }

  function renderAt(t) {
    evaluateAt(t);
    lighting.composer.render();
  }

  function runCameraAudit() {
    return runCameraCheckV63(
      (sec) => {
        const { castState, camState } = evaluateAt(sec);
        return { camState, carPositions: castState.carPositions };
      },
      {
        duration: sceneDuration,
        fps: FPS,
        height: H,
        lampPositions,
        wallLimitX: WORLD.SIDEWALK_OUTER_X - 0.45,
        oneTakeMode: cameraMode !== 'cut',
      }
    );
  }

  function runSubjectFramingAudit() {
    // Audit key hero/balcony framing checkpoints across North, East, South & Balcony!
    const checks = isFast
      ? [
          { t: 0.70, match: 'hero', shotType: 'wide' },
          { t: 2.10, match: 'hero', shotType: 'wide' },
          { t: 3.45, match: 'hero', shotType: 'medium' },
          { t: 4.85, match: 'balcony', shotType: 'medium' },
        ]
      : (cameraMode === 'onetake'
          ? [
              { t: 1.00, match: 'hero', shotType: 'wide' },
              { t: 3.85, match: 'hero', shotType: 'wide' },
              { t: 6.05, match: 'hero', shotType: 'medium' },
              { t: 7.95, match: 'balcony', shotType: 'medium' },
            ]
          : [
              { t: 1.20, match: 'hero', shotType: 'wide' },
              { t: 3.40, match: 'hero', shotType: 'wide' },
              { t: 5.40, match: 'hero', shotType: 'medium' },
              { t: 7.40, match: 'balcony', shotType: 'medium' },
            ]);
    const results = [];
    for (const c of checks) {
      const { castState } = evaluateAt(c.t);
      scene.updateMatrixWorld(true);
      const actor = castState.auditCharacters.find((a) => a.id.toLowerCase().includes(c.match)) || castState.auditCharacters[0];
      const report = auditScene(camera, [actor], [], { aspectPreset: '9:16', shotType: c.shotType });
      results.push({
        t: c.t,
        target: actor.id,
        passed: report.passed,
        errors: report.summary.errorCount,
        warnings: report.summary.warningCount,
        violations: report.violations.map((v) => `${v.severity}:${v.code}(${v.message})`),
      });
    }
    return { allPassed: results.every((r) => r.passed), totalErrors: results.reduce((a, r) => a + r.errors, 0), results };
  }

  renderAt(0.0);

  window.__V63_DEMO__ = {
    W,
    H,
    FPS,
    TOTAL_DURATION: sceneDuration,
    cameraMode,
    AUDIO_MARKERS: (isFast ? AUDIO_MARKERS_FAST : AUDIO_MARKERS).toJSON(),
    renderAt,
    runCameraAudit,
    runSubjectFramingAudit,
  };
}

initScene().catch((err) => {
  console.error(err);
  window.__V63_DEMO_ERROR__ = String(err && err.stack ? err.stack : err);
});
