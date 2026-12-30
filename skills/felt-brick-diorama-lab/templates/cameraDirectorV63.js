/**
 * cameraDirectorV63.js — V6.3 Cinema 360° Camera Choreography Engine (Dual-Mode: 6-Cut Viral + Continuous One-Take ONER!)
 *
 * Calibrated to ERR-53 Real-World Proportions (`Hero = 1.62u`, `Balcony = 4.90u`, `Car = 4.86×2.28×2.09u`):
 *  - Mode 1 (`evaluateAvenueCameraV63`): Snappy 6-Cut Viral Shorts Choreography (Vector Law + Snap-Zoom + Rack-Focus + Bumper-Cam)
 *  - Mode 2 (`evaluateAvenueCameraOneTakeV63`): True Unbroken Continuous One-Take (`ONER` — ZERO hard cuts!) flying
 *    smoothly 360° around the Hero (North -> East -> South), booming UP to the Balcony, panning & zooming onto the
 *    Southbound Crimson Car, and swooping seamlessly onto the Front Bumper-Cam racing South!
 */

import * as THREE from 'three';

export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const d = b - a;
  if (Math.abs(d) < 1e-6) return x >= b ? 1 : 0;
  const u = clamp01((x - a) / d);
  return u * u * (3 - 2 * u);
};
export const smootherstep = (a, b, x) => {
  const d = b - a;
  if (Math.abs(d) < 1e-6) return x >= b ? 1 : 0;
  const u = clamp01((x - a) / d);
  return u * u * u * (u * (u * 6 - 15) + 10);
};

export const V63_CURVES = {
  linear: (t) => clamp01(t),
  expo_out: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -9.5 * clamp01(t))),
  expo_in_out: (t) => {
    const u = clamp01(t);
    if (u <= 0 || u >= 1) return u;
    return u < 0.5 ? Math.pow(2, 14 * u - 7) / 2 : (2 - Math.pow(2, -14 * u + 7)) / 2;
  },
  back_out_punch: (t) => {
    const u = clamp01(t);
    const c1 = 1.55;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
  },
  cut_the_curve: (t) => 1 - Math.pow(1 - clamp01(t), 3.6),
  whip_ramp: (t) => {
    const u = clamp01(t);
    if (u < 0.18) {
      const k = u / 0.18;
      return 0.12 * k * k;
    }
    const k = (u - 0.18) / 0.82;
    return 0.12 + 0.88 * (k >= 1 ? 1 : 1 - Math.pow(2, -9.2 * k));
  },
};

/**
 * Post-ToneMap Filmic Color Grade + Velocity-Driven Directional Whip-Blur Shader (ERR-49 safe!)
 */
export const CinemaFilmicWhipShader = {
  uniforms: {
    tDiffuse:     { value: null },
    uWarmth:      { value: -0.02 },
    uShadowCool:  { value:  0.10 },
    uVignette:    { value:  0.25 },
    uGrain:       { value:  0.012 },
    uTime:        { value:  0.0 },
    uWhipBlurVec: { value: new THREE.Vector2(0, 0) },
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
    uniform float uWarmth;
    uniform float uShadowCool;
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
      col += vec3(uWarmth, uWarmth * 0.45, -uWarmth * 0.7) * smoothstep(0.32, 0.90, lum);
      col += vec3(-uShadowCool * 0.35, uShadowCool * 0.15, uShadowCool) * (1.0 - smoothstep(0.06, 0.55, lum));
      vec3 sCurve = col * col * (3.0 - 2.0 * col);
      col = mix(col, sCurve, 0.14);
      vec2 d = vUv - 0.5;
      col *= 1.0 - dot(d, d) * uVignette * 2.1;
      col += (hash12(vUv * 920.0 + fract(uTime * 17.3)) - 0.5) * uGrain;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), baseTex.a);
    }
  `,
};

function applyCameraOutputs(camera, pos, target, focalMm, rollDeg, focusDist, dofAperture, whipBlurVec, beatId, compassDir) {
  camera.filmGauge = 35;
  camera.setFocalLength(Math.max(24, Math.min(95, focalMm)));
  camera.up.set(0, 1, 0);
  camera.position.copy(pos);
  camera.lookAt(target);
  if (Math.abs(rollDeg) > 0.005) {
    camera.rotateZ(THREE.MathUtils.degToRad(rollDeg));
  }
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);

  return {
    pos: pos.clone(),
    target: target.clone(),
    focalMm,
    fov: camera.fov,
    rollDeg,
    focusDist,
    dofAperture,
    whipBlurVec,
    beatId,
    compassDir,
  };
}

/**
 * ============================================================================
 * MODE 1: SCALE-FIXED 6-CUT VIRAL SHORTS CHOREOGRAPHY (`evaluateAvenueCameraV63`)
 * ============================================================================
 * Preserves the exact beloved 6-beat viral cut rhythm calibrated to ERR-53 real-world proportions!
 */
export function evaluateAvenueCameraV63(camera, t, castState) {
  const hero = castState.heroPos;
  const heroEye = castState.heroEye;
  const balEye = castState.balconyHeroEye;
  const carPos = castState.heroCarPos;

  const pos = new THREE.Vector3();
  const target = new THREE.Vector3();
  let focalMm = 40;
  let rollDeg = 0;
  let focusDist = 8.0;
  let dofAperture = 0.00016;
  const whipBlurVec = new THREE.Vector2(0, 0);
  let beatId = 'beat1_follow_north';
  let compassDir = 'NORTH';

  if (t < 2.40) {
    // BEAT 1 (0.00–2.40s): Follow Behind Hero walking North (real scale shows wide 4.6u sidewalk, giant 3-story buildings & larger cars!)
    beatId = 'beat1_follow_north';
    compassDir = 'NORTH';
    const u = clamp01(t / 2.40);
    const e = V63_CURVES.cut_the_curve(u) * 0.65 + u * 0.35;
    const exitSwing = smoothstep(0.76, 1.0, u);
    pos.set(
      lerp(7.65, 7.35, e) - exitSwing * 1.45,
      lerp(2.65, 1.88, e),
      hero.z + lerp(6.4, 4.9, e) - exitSwing * 0.6
    );
    target.set(
      lerp(7.15, 7.55, e) + exitSwing * 0.5,
      lerp(1.48, 1.36, e),
      hero.z - lerp(7.8, 5.8, e)
    );
    focalMm = lerp(34, 38, e);
    rollDeg = -2.2 * Math.sin(u * Math.PI) - exitSwing * 2.2;
    focusDist = pos.distanceTo(heroEye);
    dofAperture = 0.00014;
    if (exitSwing > 0.15) whipBlurVec.set(exitSwing * 0.008, 0);
  } else if (t < 4.40) {
    // BEAT 2 (2.40–4.40s): East Profile from safe center-road median (x = -0.35 -> +0.25) showing Hero's true scale vs towering East townhouses & balcony!
    beatId = 'beat2_east_profile';
    compassDir = 'EAST';
    const u = clamp01((t - 2.40) / 2.00);
    const e = V63_CURVES.cut_the_curve(u) * 0.55 + u * 0.45;
    pos.set(
      lerp(-0.45, 0.25, e),
      lerp(2.05, 1.85, e),
      hero.z + lerp(0.95, -0.75, e)
    );
    target.set(
      hero.x + 0.25,
      lerp(1.58, 1.52, e),
      hero.z - 0.30
    );
    focalMm = lerp(42, 46, e);
    rollDeg = 2.2 * Math.sin(u * Math.PI);
    focusDist = pos.distanceTo(heroEye);
    dofAperture = 0.00018;
    const edgeVel = (1.0 - smoothstep(0.0, 0.18, u)) + smoothstep(0.84, 1.0, u);
    whipBlurVec.set(edgeVel * 0.007, 0);
  } else if (t < 6.40) {
    // BEAT 3 (4.40–6.40s): South Face looking straight into Hero's joyful V6.2 face with towering buildings, larger cars & South Gate behind him!
    beatId = 'beat3_south_face';
    compassDir = 'SOUTH';
    const u = clamp01((t - 4.40) / 2.00);
    const e = V63_CURVES.cut_the_curve(u) * 0.50 + u * 0.50;
    const liftPrep = smoothstep(0.82, 1.0, u);
    pos.set(
      lerp(7.55, 7.38, e),
      lerp(1.65, 1.54, e) + liftPrep * 0.40,
      hero.z - lerp(5.4, 4.6, e)
    );
    target.set(
      hero.x - 0.08,
      lerp(1.30, 1.32, e) + liftPrep * 0.65,
      hero.z + 0.10
    );
    focalMm = lerp(40, 46, e);
    rollDeg = -1.8 * Math.sin(u * Math.PI);
    focusDist = pos.distanceTo(heroEye);
    dofAperture = 0.00022;
    whipBlurVec.set(0, -liftPrep * 0.0085);
  } else if (t < 8.40) {
    // BEAT 4 (6.40–8.40s): Balcony Up (`balconyY = 4.90`, `"مقهى القمر"` shining cleanly above waving wise elder!)
    beatId = 'beat4_balcony_up';
    compassDir = 'EAST_UP_BALCONY';
    const u = clamp01((t - 6.40) / 2.00);
    const e = V63_CURVES.whip_ramp(u) * 0.65 + u * 0.35;
    const panPrep = smoothstep(0.80, 1.0, u);
    pos.set(
      lerp(1.85, 1.05, e) - panPrep * 0.55,
      lerp(5.20, 6.15, e),
      lerp(-6.4, -5.4, e)
    );
    target.set(
      lerp(balEye.x, balEye.x - 1.15, panPrep),
      lerp(balEye.y + 0.18, balEye.y + 0.28, e),
      lerp(balEye.z - 0.12, balEye.z - 1.4, panPrep)
    );
    focalMm = lerp(44, 52, e);
    rollDeg = 2.0 * Math.sin(u * Math.PI);
    focusDist = lerp(pos.distanceTo(balEye) + 2.8, pos.distanceTo(balEye), smoothstep(0.0, 0.28, u));
    dofAperture = 0.00020;
    const whipAmt = (1.0 - smoothstep(0.0, 0.16, u)) * 0.0075;
    whipBlurVec.set(-panPrep * 0.009, -whipAmt);
  } else if (t < 10.60) {
    // BEAT 5 (8.40–10.60s): Snap-In Punch Zoom on full-scale Crimson Vintage Car (`L=4.86u, H=2.09u`) driving SOUTH!
    beatId = 'beat5_car_snap_zoom';
    compassDir = 'NORTH_ON_SOUTHBOUND_CAR';
    const u = clamp01((t - 8.40) / 2.20);
    const panIn = V63_CURVES.cut_the_curve(clamp01(u / 0.35));
    const zoomU = clamp01((u - 0.24) / 0.48);
    const zoomE = V63_CURVES.back_out_punch(zoomU);
    const diveIn = smoothstep(0.76, 1.0, u);

    pos.set(
      lerp(1.15, -0.35, panIn) - diveIn * 1.15,
      lerp(3.20, 1.78, panIn) - diveIn * 0.50,
      lerp(carPos.z + 20.5, carPos.z + 11.0, u) - diveIn * 2.2
    );
    target.set(
      lerp(-1.25, carPos.x, panIn),
      lerp(1.65, 1.28, panIn),
      carPos.z + 0.45
    );
    focalMm = lerp(40, 74, zoomE) - diveIn * 12;
    const zoomKick = Math.sin(zoomU * Math.PI);
    rollDeg = -3.4 * zoomKick + diveIn * 2.2;
    focusDist = pos.distanceTo(carPos);
    dofAperture = lerp(0.00016, 0.00028, clamp01(zoomE));
    whipBlurVec.set(-(1.0 - smoothstep(0.0, 0.16, u)) * 0.0085 - diveIn * 0.006, diveIn * 0.010);
  } else {
    // BEAT 6 (10.60–13.00s): Mounted directly on full-scale Crimson Car Front Bumper (`y ≈ 1.01u`) racing SOUTH!
    beatId = 'beat6_bumper_cam';
    compassDir = 'SOUTH_BUMPER_CAM';
    const u = clamp01((t - 10.60) / 2.40);
    const settle = smoothstep(0.0, 0.18, u);

    pos.copy(castState.bumperCamPos);
    target.copy(castState.bumperCamLook);
    pos.y += Math.sin(t * 28.0) * 0.008 + Math.cos(t * 43.0) * 0.005;
    focalMm = lerp(35, 30, smoothstep(0.10, 0.95, u));
    rollDeg = (1.0 - settle) * 3.6 + Math.sin(u * Math.PI * 2) * 1.3;
    focusDist = 22.0;
    dofAperture = 0.000045;
    const pass1 = Math.exp(-Math.pow((t - 11.45) / 0.18, 2));
    const pass2 = Math.exp(-Math.pow((t - 12.35) / 0.18, 2));
    const rush = 0.0012 + (pass1 + pass2) * 0.0055;
    whipBlurVec.set(rush * 0.65, rush);
  }

  return applyCameraOutputs(camera, pos, target, focalMm, rollDeg, focusDist, dofAperture, whipBlurVec, beatId, compassDir);
}

/**
 * ============================================================================
 * MODE 2: TRUE CONTINUOUS UNBROKEN ONE-TAKE (`ONER` — ZERO HARD CUTS!!)
 * ============================================================================
 * ONE SINGLE UNBROKEN CONTINUOUS CAMERA MOVE from t = 0.00s to t = 13.00s:
 *   0.00–2.10s: Follow behind Hero walking NORTH on East sidewalk (looking NORTH)
 *   2.10–4.30s: Unbroken 90° smooth orbit out to center roadway -> Hero right-profile (looking EAST)
 *   4.30–6.40s: Unbroken 90° smooth orbit ahead of Hero -> facing Hero's joyful face (looking SOUTH)
 *   6.40–8.55s: Unbroken crane boom UP from Hero's wave straight to Hero Balcony Resident ("مقهى القمر")
 *   8.55–10.55s: Unbroken pan left to roadway + smooth descend & Telephoto Zoom (42 -> 72mm) onto Crimson Car driving SOUTH!
 *   10.55–11.35s: Unbroken 180° sweeping latch around Crimson Car's front-left corner onto Bumper-Cam!
 *   11.35–13.00s: Bolted directly to Front Bumper racing SOUTH past oncoming vintage cars toward South Arch Gate!
 *
 * Strictly stays inside car-free corridors (x <= +1.0 over median during sweeps, zero lamp clips, zero wall clips!).
 */
export function evaluateAvenueCameraOneTakeV63(camera, t, castState) {
  const hero = castState.heroPos;
  const heroEye = castState.heroEye;
  const balEye = castState.balconyHeroEye;
  const carPos = castState.heroCarPos;

  // --- STAGE A (t = 0.00 .. 6.40s): Continuous Polar Orbit around moving Hero (`NORTH -> EAST -> SOUTH`) ---
  // azim = 0° (behind Hero +Z looking NORTH) -> -90° (center road looking EAST) -> -178° (ahead of Hero looking SOUTH!)
  const wToEast  = smootherstep(1.90, 3.45, t); // 0 -> 1 over 1.55s silky orbit North -> East
  const wToSouth = smootherstep(4.25, 5.75, t); // 0 -> 1 over 1.50s silky orbit East -> South

  const azimDeg = lerp(-8, -90, wToEast) + lerp(0, -86, wToSouth); // -8° -> -90° -> -176°!
  const azimRad = THREE.MathUtils.degToRad(azimDeg);
  // Distance breathes smoothly outward to x ≈ 0.25 (car-free center divider!) during East Profile, then glides back to 4.8u on sidewalk!
  const orbitDist = lerp(5.4, 7.65, wToEast) + lerp(0, -2.85, wToSouth);
  // Subtle graceful drone arc (+0.85u lift) while crossing East lane during East->South sweep -> 100% car-roof clearance!
  const laneClearLift = Math.sin(wToSouth * Math.PI) * 0.85;
  const orbitY    = lerp(2.15, 1.85, wToEast) + lerp(0, -0.35, wToSouth) + laneClearLift;

  const posOrbit = new THREE.Vector3(
    hero.x + Math.sin(azimRad) * orbitDist,
    orbitY,
    hero.z + Math.cos(azimRad) * orbitDist
  );
  // Slight forward lead bias during North follow, centering smoothly onto Hero for East profile & South face!
  const tgtOrbit = new THREE.Vector3(
    hero.x - (1.0 - wToEast) * 0.55,
    lerp(1.42, 1.48, wToEast) - wToSouth * 0.14,
    hero.z - (1.0 - wToEast) * 3.8
  );
  const focalOrbit = lerp(35, 43, wToEast) + lerp(0, 2, wToSouth);

  // --- STAGE B (t = 6.40 .. 8.55s): Continuous Crane Boom UP from Hero -> Balcony Resident (`"مقهى القمر"`) ---
  const wBalcony = smootherstep(6.35, 7.65, t);
  const balDrift = smoothstep(7.40, 8.65, t);
  const posBalcony = new THREE.Vector3(
    lerp(1.45, 0.85, balDrift),
    lerp(5.85, 6.25, balDrift),
    lerp(-6.20, -5.50, balDrift)
  );
  const tgtBalcony = new THREE.Vector3(
    balEye.x,
    balEye.y + 0.22,
    balEye.z - 0.10
  );
  const focalBalcony = lerp(46, 52, balDrift);

  // --- STAGE C (t = 8.55 .. 10.60s): Continuous Pan Left to Roadway + Descend & Telephoto Zoom onto Southbound Crimson Car ---
  const wCarPan  = smootherstep(8.45, 9.55, t);
  const zoomRamp = smootherstep(9.10, 10.25, t);
  const posCarTrack = new THREE.Vector3(
    lerp(-0.15, -0.45, zoomRamp),
    lerp(2.45, 1.65, zoomRamp),
    carPos.z + lerp(16.5, 10.2, zoomRamp)
  );
  const tgtCarTrack = new THREE.Vector3(
    carPos.x,
    lerp(1.45, 1.25, zoomRamp),
    carPos.z + 0.45
  );
  const focalCarTrack = lerp(42, 72, zoomRamp);

  // --- STAGE D (t = 10.50 .. 13.00s): Continuous 180° Swoop-Latch around Car Front-Left Corner -> Bumper-Cam Racing SOUTH! ---
  const wMount = smootherstep(10.35, 11.25, t);
  const swoopBell = Math.sin(wMount * Math.PI); // Peaks at wMount=0.5 so camera arcs cleanly OUTSIDE front-left fender (+X)!

  // Build progressive continuous blend A -> B -> C -> D (ZERO jumps, C2 smooth everywhere!)
  const pos = posOrbit.clone().lerp(posBalcony, wBalcony);
  const target = tgtOrbit.clone().lerp(tgtBalcony, wBalcony);
  let focalMm = lerp(focalOrbit, focalBalcony, wBalcony);

  // Smooth C2 blend Stage B -> Stage C (Balcony -> Roadway Car Zoom)
  // Add a tiny lateral-up arc during Balcony->Car sweep so we stay cleanly above passing cars!
  const balToCarBell = Math.sin(wCarPan * Math.PI);
  pos.lerp(posCarTrack, wCarPan);
  pos.y += balToCarBell * 0.55;
  target.lerp(tgtCarTrack, wCarPan);
  focalMm = lerp(focalMm, focalCarTrack, wCarPan);

  // Smooth C2 blend Stage C -> Stage D (Car Zoom -> Front Bumper-Cam)
  if (wMount > 0.0001) {
    // Arc smoothly around car's front-left side (+X offset +3.6u ahead at mid-swoop) so we NEVER clip through hood/fender!
    const bumperPos = castState.bumperCamPos.clone();
    const roadVib = (Math.sin(t * 28.0) * 0.008 + Math.cos(t * 43.0) * 0.005) * wMount;
    bumperPos.y += roadVib;

    pos.lerp(bumperPos, wMount);
    pos.x += swoopBell * 1.65;
    pos.y += swoopBell * 0.42;
    pos.z += swoopBell * 2.10;

    // Sweep look target cleanly along a wide circular horizon arc (NORTH -> EAST -> SOUTH) so lookAt NEVER passes through camera!
    const lookAngle = lerp(Math.PI, 0, wMount); // PI = North (-Z) -> PI/2 = East (+X) -> 0 = South (+Z)!
    const arcTgt = new THREE.Vector3(
      pos.x + Math.sin(lookAngle) * 14.0,
      lerp(1.25, castState.bumperCamLook.y, wMount),
      pos.z + Math.cos(lookAngle) * 14.0
    );
    // Blend cleanly from exact car target -> horizontal whip arc -> exact bumperCamLook!
    const arcBlend = Math.sin(wMount * Math.PI);
    const directTgt = target.clone().lerp(castState.bumperCamLook, wMount);
    target.copy(directTgt).lerp(arcTgt, arcBlend * 0.85);

    const bRun = smoothstep(11.20, 13.00, t);
    const bumperFocal = lerp(35, 30, bRun);
    focalMm = lerp(focalMm, bumperFocal, wMount);
  }

  // Dynamic Cinema Dutch Roll reacting organically to EVERY sweep peak (always settles cleanly to ~0° on calm views!)
  const orbitRoll1 = Math.sin(wToEast * Math.PI) * 3.2;
  const orbitRoll2 = Math.sin(wToSouth * Math.PI) * -2.8;
  const craneRoll  = Math.sin(wBalcony * Math.PI) * 2.4;
  const carPanRoll = Math.sin(wCarPan * Math.PI) * -3.5;
  const mountRoll  = swoopBell * 5.2 + (wMount > 0.9 ? Math.sin((t - 11.25) * 2.4) * 1.1 : 0);
  const rollDeg = orbitRoll1 + orbitRoll2 + craneRoll + carPanRoll + mountRoll;

  // Live Rack-Focus DoF smoothly following the active hero subject -> crisp hyperfocal road on Bumper-Cam!
  let focusDist = pos.distanceTo(heroEye);
  let dofAperture = 0.00016;
  if (wBalcony > 0.01 && wCarPan < 0.99) {
    focusDist = lerp(focusDist, pos.distanceTo(balEye), wBalcony);
    dofAperture = lerp(dofAperture, 0.00020, wBalcony);
  }
  if (wCarPan > 0.01) {
    focusDist = lerp(focusDist, pos.distanceTo(carPos), wCarPan);
    dofAperture = lerp(dofAperture, 0.00024, wCarPan);
  }
  if (wMount > 0.01) {
    focusDist = lerp(focusDist, 22.0, wMount);
    dofAperture = lerp(dofAperture, 0.000045, wMount);
  }

  // Velocity-Driven Restrained Whip-Blur ONLY during fast panoramic sweeps & oncoming car pass-bys!
  const whipX =
    Math.sin(wToEast * Math.PI) * 0.0065 +
    Math.sin(wToSouth * Math.PI) * 0.0065 -
    Math.sin(wCarPan * Math.PI) * 0.0085 +
    swoopBell * 0.014;
  const whipY = -Math.sin(wBalcony * Math.PI) * 0.006 + swoopBell * 0.004;
  const pass1 = wMount > 0.85 ? Math.exp(-Math.pow((t - 11.45) / 0.18, 2)) * 0.0055 : 0;
  const pass2 = wMount > 0.85 ? Math.exp(-Math.pow((t - 12.35) / 0.18, 2)) * 0.0055 : 0;
  const whipBlurVec = new THREE.Vector2(whipX + (pass1 + pass2) * 0.6, whipY + pass1 + pass2);

  // Track compass coverage label across the unbroken shot
  let compassDir = 'NORTH';
  if (t >= 11.15) compassDir = 'SOUTH_BUMPER_CAM';
  else if (t >= 9.00) compassDir = 'NORTH_ON_SOUTHBOUND_CAR';
  else if (t >= 7.00) compassDir = 'EAST_UP_BALCONY';
  else if (t >= 5.10) compassDir = 'SOUTH';
  else if (t >= 2.75) compassDir = 'EAST';

  return applyCameraOutputs(camera, pos, target, focalMm, rollDeg, focusDist, dofAperture, whipBlurVec, 'onetake_continuous', compassDir);
}

/**
 * ============================================================================
 * MODE 3: HIGH-ENERGY VIRAL FAST ONE-TAKE (`ONER_FAST` — 8.50s, ZERO CUTS!!)
 * ============================================================================
 * Snappy `/camera-choreography` Expo-In-Out Whip Speed-Ramps (`0.50–0.65s` rapid sweeps,
 * `±6–8.5°` dynamic Dutch bank roll, explosive 38mm -> 78mm Snap-Zoom, lightning 180°
 * Bumper-Cam swoop-latch, ZERO sluggish drifting — 100% viral Shorts adrenaline!):
 */
export function evaluateAvenueCameraOneTakeFastV63(camera, t, castState) {
  const hero = castState.heroPos;
  const heroEye = castState.heroEye;
  const balEye = castState.balconyHeroEye;
  const carPos = castState.heroCarPos;

  const expoSweep = (t0, t1, x) => V63_CURVES.expo_in_out(clamp01((x - t0) / Math.max(1e-4, t1 - t0)));

  const wToEast  = expoSweep(1.15, 1.78, t); // 0.63s RAPID 90° Whip-Orbit North -> East!
  const wToSouth = expoSweep(2.45, 3.08, t); // 0.63s RAPID 90° Whip-Orbit East -> South!
  const wBalcony = expoSweep(3.85, 4.52, t); // 0.67s SNAPPY Whip-Crane UP -> Balcony!
  const wCarPan  = expoSweep(5.22, 5.82, t); // 0.60s RAPID Whip-Pan Left & Drop -> Roadway!
  const zoomU    = clamp01((t - 5.78) / 0.68);
  const zoomPunch = V63_CURVES.back_out_punch(zoomU); // Explosive 38mm -> 78mm Snap-Zoom w/ Back-Out overshoot!
  const wMount   = expoSweep(6.48, 7.02, t); // 0.54s LIGHTNING 180° Whip-Swoop Latch -> Front Bumper!

  // --- STAGE A: High-Energy Polar Whip-Orbit around Hero (NORTH -> EAST -> SOUTH) ---
  const initPush = V63_CURVES.cut_the_curve(clamp01(t / 1.15));
  const azimDeg = lerp(-6, -12, initPush) + lerp(0, -78, wToEast) + lerp(0, -86, wToSouth);
  const azimRad = THREE.MathUtils.degToRad(azimDeg);
  const orbitDist = lerp(6.0, 4.7, initPush) + lerp(0, 2.9, wToEast) + lerp(0, -2.9, wToSouth);
  const laneClearLift = Math.sin(wToSouth * Math.PI) * 1.25;
  const orbitY = lerp(2.45, 1.75, initPush) + lerp(0, 0.12, wToEast) + lerp(0, -0.30, wToSouth) + laneClearLift;

  const posOrbit = new THREE.Vector3(
    hero.x + Math.sin(azimRad) * orbitDist,
    orbitY,
    hero.z + Math.cos(azimRad) * orbitDist
  );
  const tgtOrbit = new THREE.Vector3(
    hero.x + (1.0 - wToEast) * 0.15,
    lerp(1.42, 1.48, wToEast) - wToSouth * 0.14,
    hero.z - (1.0 - wToEast) * 3.2
  );
  const focalOrbit = lerp(32, 39, initPush) + lerp(0, 5, wToEast) + lerp(0, 2, wToSouth);

  // --- STAGE B: Snappy Balcony Hero Showcase ("مقهى القمر") ---
  const balPush = smoothstep(4.40, 5.28, t);
  const posBalcony = new THREE.Vector3(
    lerp(1.60, 0.90, balPush),
    lerp(5.85, 6.25, balPush),
    lerp(-6.35, -5.45, balPush)
  );
  const tgtBalcony = new THREE.Vector3(balEye.x, balEye.y + 0.22, balEye.z - 0.10);
  const focalBalcony = lerp(44, 54, balPush);

  // --- STAGE C: Explosive Telephoto Snap-Zoom on Southbound Crimson Car ---
  const posCarTrack = new THREE.Vector3(
    lerp(-0.10, -0.45, zoomU),
    lerp(2.25, 1.62, zoomU),
    carPos.z + lerp(16.8, 10.6, zoomU)
  );
  const tgtCarTrack = new THREE.Vector3(carPos.x, lerp(1.45, 1.24, zoomU), carPos.z + 0.45);
  const focalCarTrack = lerp(38, 78, zoomPunch);

  const pos = posOrbit.clone().lerp(posBalcony, wBalcony);
  const target = tgtOrbit.clone().lerp(tgtBalcony, wBalcony);
  let focalMm = lerp(focalOrbit, focalBalcony, wBalcony);

  const balToCarBell = Math.sin(wCarPan * Math.PI);
  pos.lerp(posCarTrack, wCarPan);
  pos.y += balToCarBell * 0.65;
  target.lerp(tgtCarTrack, wCarPan);
  focalMm = lerp(focalMm, focalCarTrack, wCarPan);

  const swoopBell = Math.sin(wMount * Math.PI);
  if (wMount > 0.0001) {
    const bumperPos = castState.bumperCamPos.clone();
    const roadVib = (Math.sin(t * 34.0) * 0.009 + Math.cos(t * 51.0) * 0.005) * wMount;
    bumperPos.y += roadVib;

    pos.lerp(bumperPos, wMount);
    pos.x += swoopBell * 1.75;
    pos.y += swoopBell * 0.48;
    pos.z += swoopBell * 2.25;

    const lookAngle = lerp(Math.PI, 0, wMount);
    const arcTgt = new THREE.Vector3(
      pos.x + Math.sin(lookAngle) * 14.0,
      lerp(1.25, castState.bumperCamLook.y, wMount),
      pos.z + Math.cos(lookAngle) * 14.0
    );
    const directTgt = target.clone().lerp(castState.bumperCamLook, wMount);
    target.copy(directTgt).lerp(arcTgt, swoopBell * 0.88);

    const bRun = smoothstep(6.95, 8.50, t);
    focalMm = lerp(focalMm, lerp(34, 29, bRun), wMount);
  }

  const rollDeg =
    Math.sin(wToEast * Math.PI) * 6.5 +
    Math.sin(wToSouth * Math.PI) * -6.2 +
    Math.sin(wBalcony * Math.PI) * 5.2 +
    Math.sin(wCarPan * Math.PI) * -5.8 +
    Math.sin(zoomU * Math.PI) * -4.2 +
    swoopBell * 8.2 +
    (wMount > 0.9 ? Math.sin((t - 7.0) * 3.8) * 1.4 : 0);

  let focusDist = pos.distanceTo(heroEye);
  let dofAperture = 0.00016;
  if (wBalcony > 0.01 && wCarPan < 0.99) {
    focusDist = lerp(focusDist, pos.distanceTo(balEye), wBalcony);
    dofAperture = lerp(dofAperture, 0.00020, wBalcony);
  }
  if (wCarPan > 0.01) {
    focusDist = lerp(focusDist, pos.distanceTo(carPos), wCarPan);
    dofAperture = lerp(dofAperture, 0.00026, wCarPan);
  }
  if (wMount > 0.01) {
    focusDist = lerp(focusDist, 22.0, wMount);
    dofAperture = lerp(dofAperture, 0.000045, wMount);
  }

  const whipX =
    Math.sin(wToEast * Math.PI) * 0.014 +
    Math.sin(wToSouth * Math.PI) * 0.014 -
    Math.sin(wCarPan * Math.PI) * 0.016 +
    swoopBell * 0.022;
  const whipY = -Math.sin(wBalcony * Math.PI) * 0.012 + swoopBell * 0.006;
  const pass1 = wMount > 0.85 ? Math.exp(-Math.pow((t - 7.35) / 0.16, 2)) * 0.0075 : 0;
  const pass2 = wMount > 0.85 ? Math.exp(-Math.pow((t - 8.05) / 0.16, 2)) * 0.0075 : 0;
  const whipBlurVec = new THREE.Vector2(whipX + (pass1 + pass2) * 0.6, whipY + pass1 + pass2);

  let compassDir = 'NORTH';
  if (t >= 6.95) compassDir = 'SOUTH_BUMPER_CAM';
  else if (t >= 5.55) compassDir = 'NORTH_ON_SOUTHBOUND_CAR';
  else if (t >= 4.20) compassDir = 'EAST_UP_BALCONY';
  else if (t >= 2.80) compassDir = 'SOUTH';
  else if (t >= 1.50) compassDir = 'EAST';

  return applyCameraOutputs(camera, pos, target, focalMm, rollDeg, focusDist, dofAperture, whipBlurVec, 'onetake_fast', compassDir);
}
