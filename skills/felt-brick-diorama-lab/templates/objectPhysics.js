/**
 * objectPhysics.js — Felt-on-Bricks Studio v5.2 Deterministic Non-Character Object & Destruction Physics
 *
 * Pure, stateless, frame-scrub-safe physics evaluators for:
 *  - Zero-Treadmill Vehicle Wheel Law (deltaTheta = deltaS / R)
 *  - Impact Hit-Stop time dilation (48ms Pixar/Spider-Verse impact punch)
 *  - Analytical Multi-Bounce Rigid Debris / Fruit / Planks / Shards with strict Floor Clamp
 *  - Gyroscopic Detached Wheel Tumble & Flat-Landing Rest
 *  - Rolling Cylinder / Barrel Physics (tip-over + rolling distance coupled to angle)
 *  - Damped Spring Impulses (door knocks, pot boil-rattle, cart suspension)
 *  - Organic Storm Wind Sway & Gusts (hanging signs, lanterns, bunting, loose paper)
 *  - Time-Lapse Clock & Dawn Lighting Progression
 *  - Damped Camera Micro-Shake on Mechanical Impacts
 *
 * 100% deterministic at any arbitrary timestamp `t` (safe for Remotion, headless Playwright,
 * and out-of-order scrubbing!).
 */

import * as THREE from 'three';

export function seededRand(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function clamp01(x) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

export function lerp(a, b, u) {
  return a + (b - a) * u;
}

export function smoothstep(edge0, edge1, x) {
  const u = clamp01((x - edge0) / Math.max(edge1 - edge0, 1e-6));
  return u * u * (3 - 2 * u);
}

/**
 * Applies a crisp comic/cinematic Hit-Stop freeze at `impactTime` for `stopDuration` seconds
 * (default 48ms = ~1.5 frames at 30fps) so crashes & shatters feel heavy and tactile.
 */
export function applyHitStop(t, impactTime, stopDuration = 0.048) {
  if (t <= impactTime) return t;
  if (t < impactTime + stopDuration) return impactTime;
  return t - stopDuration;
}

/**
 * Zero-Treadmill Wheel Rotation Law:
 * Exact no-slip rolling angle (radians) for a wheel of radius `wheelRadius`
 * traveling distance `distanceTraveled` along its forward heading.
 */
export function computeWheelAngle(distanceTraveled, wheelRadius) {
  return distanceTraveled / Math.max(wheelRadius, 0.01);
}

/**
 * Deterministic multi-bounce projectile solver for splintered planks, falling shards,
 * spilling oranges, wooden crates, and splash droplets.
 *
 * Guarantees `pos.y >= floorY + halfHeight` at every single frame (ZERO floor penetration!).
 * Supports up to 4 exact analytical bounces with restitution `e`, horizontal ground friction,
 * angular spin damping on each bounce, and optional flat-rest settling (`restRotX`, `restRotZ`).
 */
export function evaluateBouncingBody(t, t0, {
  startPos = [0, 1, 0],
  vel = [2, 3, 0],
  rot0 = [0, 0, 0],
  angVel = [4, 2, -3],
  floorY = 0,
  halfHeight = 0.08,
  gravity = 16.5,
  restitution = 0.42,
  groundFriction = 0.62,
  airDrag = 0.14,
  restRotX = null,
  restRotZ = null,
} = {}) {
  const dt = t - t0;
  const minY = floorY + halfHeight;

  if (dt <= 0) {
    return {
      pos: new THREE.Vector3(startPos[0], Math.max(startPos[1], minY), startPos[2]),
      rot: new THREE.Euler(rot0[0], rot0[1], rot0[2]),
      grounded: false,
      bounces: 0,
      speed: Math.hypot(vel[0], vel[1], vel[2]),
    };
  }

  let rem = dt;
  let x = startPos[0];
  let y = Math.max(startPos[1], minY);
  let z = startPos[2];
  let vx = vel[0];
  let vy = vel[1];
  let vz = vel[2];
  let rx = rot0[0];
  let ry = rot0[1];
  let rz = rot0[2];
  let wx = angVel[0];
  let wy = angVel[1];
  let wz = angVel[2];
  let bounces = 0;
  let grounded = false;

  const MAX_BOUNCES = 5;
  for (let b = 0; b <= MAX_BOUNCES && rem > 1e-5; b++) {
    const h = Math.max(0, y - minY);
    // Solve h + vy * tb - 0.5 * g * tb^2 = 0 for positive root tb
    const disc = vy * vy + 2 * gravity * h;
    const tb = (vy + Math.sqrt(Math.max(0, disc))) / gravity;

    if (rem < tb || tb < 1e-4) {
      // Still airborne within this arc
      const dragFactor = Math.exp(-airDrag * rem);
      const avgDrag = airDrag > 1e-4 ? (1 - dragFactor) / airDrag : rem;
      x += vx * avgDrag;
      z += vz * avgDrag;
      y = Math.max(minY, y + vy * rem - 0.5 * gravity * rem * rem);
      rx += wx * rem;
      ry += wy * rem;
      rz += wz * rem;
      rem = 0;
      break;
    }

    // Advance exactly to impact with floorY + halfHeight
    const dragFactor = Math.exp(-airDrag * tb);
    const avgDrag = airDrag > 1e-4 ? (1 - dragFactor) / airDrag : tb;
    x += vx * avgDrag;
    z += vz * avgDrag;
    y = minY;
    rx += wx * tb;
    ry += wy * tb;
    rz += wz * tb;

    const vyImpact = vy - gravity * tb;
    vx *= dragFactor * groundFriction;
    vz *= dragFactor * groundFriction;
    vy = Math.abs(vyImpact) * restitution;
    wx *= 0.48;
    wy *= 0.55;
    wz *= 0.48;
    bounces++;
    rem -= tb;

    if (vy < 0.72 || b === MAX_BOUNCES) {
      // Transition into sliding / settling rest on floor
      grounded = true;
      const slideDecay = 4.2;
      const slideDistFactor = (1 - Math.exp(-slideDecay * rem)) / slideDecay;
      x += vx * slideDistFactor;
      z += vz * slideDistFactor;
      y = minY;

      const settleU = smoothstep(0, 0.28, rem);
      ry += wy * slideDistFactor * 0.6;
      if (restRotX !== null) {
        rx = lerp(rx, restRotX, settleU);
      } else {
        rx += wx * slideDistFactor * 0.4;
      }
      if (restRotZ !== null) {
        rz = lerp(rz, restRotZ, settleU);
      } else {
        rz += wz * slideDistFactor * 0.4;
      }
      rem = 0;
      break;
    }
  }

  return {
    pos: new THREE.Vector3(x, Math.max(minY, y), z),
    rot: new THREE.Euler(rx, ry, rz),
    grounded,
    bounces,
    speed: Math.hypot(vx, vy, vz),
  };
}

/**
 * Detached Cart Wheel Gyroscopic Tumble Physics:
 * 1. Detaches from broken axle with outward pop & forward speed
 * 2. Rolls forward while wobbling precessionally (wobble amplitude grows as speed drops)
 * 3. Topples onto its flat side with a soft bounce and comes to rest flush on `floorY + wheelThickness * 0.5`!
 */
export function evaluateDetachedWheel(t, tSnap, {
  startPos = [0, 0.44, 0],
  dir = [0, 0, 1],        // unit horizontal direction of cart travel
  outward = [1, 0, 0],    // unit outward lateral axis from chassis
  initialSpeed = 4.2,
  wheelRadius = 0.44,
  wheelThickness = 0.11,
  floorY = 0,
  spinAngleAtSnap = 0,
  toppleStart = 0.72,
  toppleDur = 0.55,
} = {}) {
  const dt = Math.max(0, t - tSnap);
  const dLen = Math.hypot(dir[0], dir[2]) || 1;
  const dx = dir[0] / dLen;
  const dz = dir[2] / dLen;
  const ox = outward[0];
  const oz = outward[2];

  // Forward roll with realistic friction slowdown
  const rollDecay = 0.95;
  const travel = initialSpeed * (1 - Math.exp(-rollDecay * dt)) / rollDecay;
  // Lateral outward drift + slight wobble curve
  const lateralPop = 0.52 * (1 - Math.exp(-2.8 * dt)) + Math.sin(dt * 4.2) * 0.12 * smoothstep(0.15, 0.95, dt);

  // Small initial hop when snapping off axle (0 -> 0.24s)
  const hopU = clamp01(dt / 0.24);
  const hopY = Math.sin(hopU * Math.PI) * 0.14 * (dt < 0.24 ? 1 : 0);

  // Topple progress: 0 = upright rolling, 1 = lying flat on stone
  const toppleU = smoothstep(toppleStart, toppleStart + toppleDur, dt);
  // Subtle secondary bounce after flopping flat
  const flopBounceT = Math.max(0, dt - (toppleStart + toppleDur));
  const flopBounce = Math.abs(Math.sin(flopBounceT * 18.0)) * Math.exp(-flopBounceT * 9.5) * 0.085 * (flopBounceT > 0 ? 1 : 0);

  // Exact vertical clearance as wheel tilts from upright (radius) to flat (halfThickness)!
  const tiltAngle = lerp(0, Math.PI * 0.5, toppleU) - flopBounce * 1.4;
  const wobble = Math.sin(dt * 11.5) * (0.08 + 0.24 * smoothstep(0.2, toppleStart, dt)) * (1 - toppleU);
  const effectiveTilt = Math.max(0, Math.min(Math.PI * 0.5, tiltAngle + wobble));

  // Analytical minimum height of a tilted cylinder of radius R & half-thickness H/2:
  // bottomClearance = R * cos(tilt) + (H/2) * sin(tilt)
  const clearance = wheelRadius * Math.cos(effectiveTilt) + (wheelThickness * 0.5) * Math.sin(effectiveTilt);
  const y = floorY + clearance + hopY + flopBounce * 0.45;

  const x = startPos[0] + dx * travel + ox * lateralPop;
  const z = startPos[2] + dz * travel + oz * lateralPop;

  const spin = spinAngleAtSnap + computeWheelAngle(travel, wheelRadius) * (1 - toppleU * 0.55);
  const headingYaw = Math.atan2(dx, dz) + 0.24 * smoothstep(0.1, 0.85, dt) + toppleU * 0.42;

  return {
    pos: new THREE.Vector3(x, y, z),
    headingYaw,
    tiltAngle: effectiveTilt,
    spinAngle: spin,
    toppleU,
  };
}

/**
 * Rolling Barrel / Cylinder Physics:
 * Tips from upright onto its curved side (`tipDur`) and rolls smoothly along `rollDir`
 * with exact no-slip rotation `angle = travel / barrelRadius`.
 */
export function evaluateRollingBarrel(t, tCrash, {
  startPos = [0, 0, 0],
  rollDir = [0.6, 0, 0.8],
  initialSpeed = 3.2,
  barrelRadius = 0.36,
  barrelHeight = 0.88,
  floorY = 0,
  tipDur = 0.28,
} = {}) {
  const dt = t - tCrash;
  if (dt <= 0) {
    return {
      pos: new THREE.Vector3(startPos[0], floorY + barrelHeight * 0.5, startPos[2]),
      yaw: 0,
      tipAngle: 0,
      rollAngle: 0,
    };
  }

  const dLen = Math.hypot(rollDir[0], rollDir[2]) || 1;
  const dx = rollDir[0] / dLen;
  const dz = rollDir[2] / dLen;
  const yaw = Math.atan2(dx, dz);

  const tipU = smoothstep(0, tipDur, dt);
  const tipAngle = tipU * Math.PI * 0.5;
  const rollDecay = 1.15;
  const travel = initialSpeed * (1 - Math.exp(-rollDecay * dt)) / rollDecay;
  const hop = Math.sin(clamp01(dt / 0.22) * Math.PI) * 0.16 * (dt < 0.22 ? 1 : 0);

  // Analytical ground clearance of tipping cylinder
  const clearance = (barrelHeight * 0.5) * Math.cos(tipAngle) + barrelRadius * Math.sin(tipAngle);
  const y = floorY + clearance + hop;
  const rollAngle = computeWheelAngle(travel, barrelRadius);

  return {
    pos: new THREE.Vector3(startPos[0] + dx * travel, y, startPos[2] + dz * travel),
    yaw,
    tipAngle,
    rollAngle,
  };
}

/**
 * Damped Spring Impulse sum over a list of trigger timestamps (e.g., 3 door knocks,
 * pot lid steam pops, or cobblestone jolts).
 */
export function evaluateSpringImpulse(t, hitTimes = [], {
  freq = 28.0,
  damping = 9.5,
  amp = 1.0,
} = {}) {
  let total = 0;
  for (let i = 0; i < hitTimes.length; i++) {
    const dt = t - hitTimes[i];
    if (dt >= 0 && dt < 1.2) {
      total += Math.sin(dt * freq) * Math.exp(-dt * damping) * amp;
    }
  }
  return total;
}

/**
 * Multi-harmonic organic wind sway with sudden storm gusts.
 * `windStrength` in [0..1]: 0.15 = calm sunlit breeze, 0.85 = stormy rain squall.
 */
export function evaluateWindSway(t, {
  windStrength = 0.45,
  baseFreq = 1.8,
  phase = 0,
  gustFreq = 0.45,
} = {}) {
  const gust = 0.55 + 0.45 * Math.sin(t * gustFreq + phase * 1.7) * Math.sin(t * gustFreq * 0.43 + 1.1);
  const primary = Math.sin(t * baseFreq + phase);
  const harmonic = 0.34 * Math.sin(t * baseFreq * 2.13 + phase * 0.7);
  const bias = 0.28 * windStrength; // steady wind push leaning away from gusts
  return (bias + (primary + harmonic) * (0.45 + 0.55 * gust)) * windStrength;
}

/**
 * Time-Lapse Clock Evaluator:
 * Smooth real-time ticking before `rampStart`, smoothly accelerating into cinematic
 * fast time-lapse spin between `rampStart` and `rampEnd`, then settling cleanly!
 */
export function evaluateTimeLapseClock(t, {
  startHour = 2.0,
  startMinute = 10.0,
  rampStart = 1.2,
  rampEnd = 3.8,
  totalHoursPassed = 18.5,
} = {}) {
  // Smooth bell-shaped time-lapse progress curve (0 -> 1)
  const u = smoothstep(rampStart, rampEnd, t);
  const hoursElapsed = (t * 0.02) + totalHoursPassed * u;
  const currentHours = startHour + hoursElapsed;
  const currentMinutes = startMinute + hoursElapsed * 60.0;

  const hourAngle = -(currentHours / 12.0) * Math.PI * 2.0;
  const minuteAngle = -(currentMinutes / 60.0) * Math.PI * 2.0;
  const spinVelocity = (t >= rampStart && t <= rampEnd)
    ? Math.sin(clamp01((t - rampStart) / Math.max(rampEnd - rampStart, 0.01)) * Math.PI)
    : 0;
  const pendulumFreq = lerp(3.4, 15.0, spinVelocity);
  const pendulumAngle = Math.sin(t * pendulumFreq) * lerp(0.16, 0.26, spinVelocity);

  return {
    hourAngle,
    minuteAngle,
    pendulumAngle,
    progress01: u,
    spinVelocity,
  };
}

/**
 * Damped Camera Micro-Shake for heavy object impacts (axle snap, cart crash, counter shatter).
 */
export function evaluateCameraShake(t, events = []) {
  let sx = 0, sy = 0, sz = 0;
  for (const ev of events) {
    const dt = t - ev.t;
    if (dt >= 0 && dt < 0.75) {
      const env = Math.exp(-dt * (ev.damping || 11.0)) * (ev.amp || 0.08);
      sx += Math.sin(dt * 47.0) * env;
      sy += Math.cos(dt * 59.0) * env * 0.85;
      sz += Math.sin(dt * 37.0 + 1.1) * env * 0.4;
    }
  }
  return new THREE.Vector3(sx, sy, sz);
}
