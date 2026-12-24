import * as THREE from 'three';

/**
 * Production 9:16 Vertical 3-Node Camera Choreography Engine (Zero UI / Zero Orbit Dependencies).
 * Implements empirical speed-ramp curves from /camera-choreography with deterministic `evaluateAt(t)`
 * so vertical 1080x1920 @ 30fps video exports are 100% frame-accurate.
 */

export const EASINGS = {
  expo_out: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  expo_back_overshoot: (t) => {
    const c1 = 1.85;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  whip_speed_ramp: (t) => {
    if (t < 0.22) {
      const k = t / 0.22;
      return 0.14 * k * k;
    }
    const k = (t - 0.22) / 0.78;
    return 0.14 + 0.86 * (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k));
  },
  cut_the_curve: (t) => 1 - Math.pow(1 - t, 4.2),
  smooth_ease_in_out: (t) => t * t * (3 - 2 * t),
};

// Default 9:16 Vertical Kinetic Presets calibrated for minifigure scale (puppet eyeline y ≈ 2.5u)
export const VERTICAL_CAMERA_PRESETS = {
  snap_punch_in: {
    duration: 1.05,
    curve: 'expo_back_overshoot',
    fromPos: [-16.0, 18.0, 42.0],
    toPos: [-2.8, 4.6, 14.5],
    fromTarget: [-1.0, 5.2, -2.0],
    toTarget: [-1.6, 2.5, 2.5],
    fromFov: 42,
    toFov: 30,
    rollDeg: -2.6,
  },
  whip_orbit_snap: {
    duration: 1.25,
    curve: 'whip_speed_ramp',
    orbitCenter: [-1.0, 3.8, 0.5],
    fromAzimuthDeg: -38,
    toAzimuthDeg: 34,
    radius: 34.0,
    fromY: 14.5,
    toY: 12.0,
    fromFov: 40,
    toFov: 36,
    rollDeg: -4.8,
  },
  cut_the_curve_arrive: {
    duration: 1.15,
    curve: 'cut_the_curve',
    fromPos: [28.0, 10.5, 26.0],
    toPos: [1.5, 4.4, 15.0],
    fromTarget: [8.0, 2.5, 6.0],
    toTarget: [-1.5, 2.5, 2.5],
    fromFov: 40,
    toFov: 33,
    rollDeg: 3.0,
  },
  crane_drop_punch: {
    duration: 1.25,
    curve: 'expo_back_overshoot',
    fromPos: [-14.0, 32.0, 38.0],
    toPos: [-7.2, 6.8, 19.0],
    fromTarget: [-1.0, 4.0, -3.0],
    toTarget: [-1.5, 2.6, 2.0],
    fromFov: 44,
    toFov: 34,
    rollDeg: -2.0,
  },
  recoil_pull_reveal: {
    duration: 1.35,
    curve: 'whip_speed_ramp',
    fromPos: [-2.2, 4.2, 13.0],
    toPos: [-13.5, 22.0, 56.0],
    fromTarget: [-1.6, 2.5, 2.5],
    toTarget: [-1.2, 6.2, -3.5],
    fromFov: 30,
    toFov: 45,
    rollDeg: 2.5,
  },
  micro_creep_beat: {
    duration: 1.1,
    curve: 'smooth_ease_in_out',
    fromPos: [-6.5, 6.2, 18.5],
    toPos: [-4.8, 5.4, 15.8],
    fromTarget: [-1.5, 2.6, 2.2],
    toTarget: [-1.5, 2.6, 2.2],
    fromFov: 36,
    toFov: 33,
    rollDeg: 0.0,
  },
};

// 180-Degree Line-of-Action Locked 9:16 Urban Street Canyon Presets
// Verified 7/7 PASS (0 errors, 0% overlap) by /threejs-scene-director audit-overlap.js
// Calibrated for Katz I-Pattern chibi duo: Explorer [-1.65, 0, 9.2] & Storyteller [+1.35, 0, 7.6] (scale 0.37)
export const URBAN_CANYON_CAMERA_PRESETS = {
  hero: {
    duration: 1.0,
    curve: 'smooth_ease_in_out',
    fromPos: [0.1, 3.8, 24.8],
    toPos: [0.1, 3.8, 24.8],
    fromTarget: [-0.15, 4.4, -10.0],
    toTarget: [-0.15, 4.4, -10.0],
    fromFov: 64,
    toFov: 64,
    rollDeg: 0.0,
  },
  snap_punch_in: {
    duration: 1.05,
    curve: 'expo_back_overshoot',
    fromPos: [0.1, 3.8, 24.8],
    toPos: [1.4, 2.1, 22.4],
    fromTarget: [-0.15, 4.4, -10.0],
    toTarget: [-0.25, 0.45, 8.4],
    fromFov: 64,
    toFov: 47,
    rollDeg: -8.5,
  },
  whip_orbit_snap: {
    duration: 1.25,
    curve: 'whip_speed_ramp',
    fromPos: [-2.2, 2.4, 22.6],
    toPos: [2.4, 2.2, 22.2],
    fromTarget: [-0.22, 0.48, 8.4],
    toTarget: [-0.20, 0.48, 8.4],
    fromFov: 48,
    toFov: 47,
    rollDeg: -9.0,
  },
  cut_the_curve_arrive: {
    duration: 1.15,
    curve: 'cut_the_curve',
    fromPos: [4.0, 3.8, 18.2],
    toPos: [-1.2, 2.1, 22.4],
    fromTarget: [2.4, 1.8, 5.5],
    toTarget: [-0.30, 0.48, 8.4],
    fromFov: 54,
    toFov: 47,
    rollDeg: 8.5,
  },
  crane_drop_punch: {
    duration: 1.25,
    curve: 'expo_back_overshoot',
    fromPos: [0.4, 16.5, 25.0],
    toPos: [0.4, 3.2, 22.4],
    fromTarget: [-0.15, 7.2, -12.0],
    toTarget: [-0.25, 0.55, 8.4],
    fromFov: 60,
    toFov: 47,
    rollDeg: -8.0,
  },
  recoil_pull_reveal: {
    duration: 1.35,
    curve: 'whip_speed_ramp',
    fromPos: [1.4, 2.1, 22.4],
    toPos: [0.1, 3.8, 24.8],
    fromTarget: [-0.25, 0.45, 8.4],
    toTarget: [-0.15, 4.4, -10.0],
    fromFov: 47,
    toFov: 64,
    rollDeg: 8.5,
  },
  micro_creep_beat: {
    duration: 1.1,
    curve: 'smooth_ease_in_out',
    fromPos: [0.5, 2.35, 23.4],
    toPos: [0.6, 2.15, 22.0],
    fromTarget: [-0.25, 0.48, 8.4],
    toTarget: [-0.25, 0.42, 8.4],
    fromFov: 48,
    toFov: 46,
    rollDeg: 0.0,
  },
};

/**
 * Deterministic 3-Node Vertical 9:16 Camera Rig (`Camera_Root -> Camera_Aim -> Camera`).
 * Evaluates a timeline of beats + optional deterministic impact shake events purely as a function of time `t`.
 */
export function createProductionCameraRig(camera, timeline = [], { presetMap = VERTICAL_CAMERA_PRESETS, shakeEvents = [] } = {}) {
  const cameraRoot = new THREE.Group();
  cameraRoot.name = 'Camera_Root';
  const cameraAim = new THREE.Group();
  cameraAim.name = 'Camera_Aim';
  cameraRoot.add(cameraAim);
  cameraAim.add(camera);

  const tmpPos = new THREE.Vector3();
  const tmpTarget = new THREE.Vector3();
  const fromPosV = new THREE.Vector3();
  const toPosV = new THREE.Vector3();
  const fromTgtV = new THREE.Vector3();
  const toTgtV = new THREE.Vector3();

  // Compute cumulative start/end timestamps for deterministic random-access frame seeking
  const compiled = [];
  let cursor = 0;
  for (const beat of timeline) {
    const base = typeof beat.preset === 'string' ? (presetMap[beat.preset] || VERTICAL_CAMERA_PRESETS[beat.preset] || {}) : {};
    const spec = { ...base, ...beat };
    const start = beat.start !== undefined ? beat.start : cursor;
    const duration = spec.duration || 1.2;
    compiled.push({ ...spec, start, end: start + duration });
    cursor = start + duration;
  }

  /**
   * Evaluate camera position, look target, FOV, and local Z-axis Dutch roll at exact timestamp `t`.
   * Returns `{ focusDistance, target }` for dynamic BokehPass focusing.
   */
  const evaluateAt = (t) => {
    if (compiled.length === 0) {
      return { focusDistance: camera.position.length(), target: tmpTarget };
    }
    let active = compiled[compiled.length - 1];
    for (const seg of compiled) {
      if (t >= seg.start && t <= seg.end) {
        active = seg;
        break;
      }
    }

    const rawT = Math.max(0, Math.min(1, (t - active.start) / Math.max(0.001, active.duration)));
    const easeFn = EASINGS[active.curve] || EASINGS.expo_out;
    const e = easeFn(rawT);

    // Subtle living micro-drift so cameras never hit a dead static stop
    const driftX = Math.sin(t * 2.1) * 0.12;
    const driftY = Math.cos(t * 1.6) * 0.08;

    if (active.orbitCenter) {
      const a0 = (active.fromAzimuthDeg * Math.PI) / 180;
      const a1 = (active.toAzimuthDeg * Math.PI) / 180;
      const az = a0 + (a1 - a0) * e;
      const r = active.radius;
      const [cx, cy, cz] = active.orbitCenter;
      const y = active.fromY + (active.toY - active.fromY) * e;
      tmpPos.set(cx + Math.sin(az) * r + driftX, y + driftY, cz + Math.cos(az) * r);
      tmpTarget.set(cx, cy, cz);
    } else {
      fromPosV.set(...active.fromPos);
      toPosV.set(...active.toPos);
      fromTgtV.set(...active.fromTarget);
      toTgtV.set(...active.toTarget);
      tmpPos.lerpVectors(fromPosV, toPosV, e);
      tmpPos.x += driftX;
      tmpPos.y += driftY;
      tmpTarget.lerpVectors(fromTgtV, toTgtV, e);
    }

    camera.up.set(0, 1, 0);
    camera.position.copy(tmpPos);
    camera.lookAt(tmpTarget);

    // Local camera Z-axis dynamic Dutch bank roll peaking mid-beat (returns strictly to 0° at ends!)
    const rollEnvelope = Math.sin(rawT * Math.PI);
    camera.rotateZ(((active.rollDeg || 0) * Math.PI * rollEnvelope) / 180);

    // Deterministic impact camera shake events (for crashes & explosions in 30fps video exports!)
    cameraRoot.position.set(0, 0, 0);
    cameraRoot.rotation.set(0, 0, 0);
    for (const sh of shakeEvents) {
      const dtSh = t - sh.start;
      const dur = Math.max(0.05, sh.duration || 0.45);
      if (dtSh >= 0 && dtSh < dur) {
        const decay = 1 - dtSh / dur;
        const amp = (sh.intensity || 0.35) * decay * decay;
        cameraRoot.position.x += Math.sin(t * 63.0) * amp;
        cameraRoot.position.y += Math.cos(t * 79.0) * amp * 0.85;
        cameraRoot.position.z += Math.sin(t * 51.0) * amp * 0.35;
        cameraRoot.rotation.z += Math.sin(t * 57.0) * amp * 0.085;
      }
    }

    camera.fov = active.fromFov + (active.toFov - active.fromFov) * e;
    camera.updateProjectionMatrix();

    return {
      focusDistance: tmpPos.distanceTo(tmpTarget),
      target: tmpTarget,
    };
  };

  return {
    cameraRoot,
    totalDuration: cursor,
    evaluateAt,
  };
}
