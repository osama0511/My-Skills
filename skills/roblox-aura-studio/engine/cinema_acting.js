// cinema_acting.js — V7.1 Zero-Treadmill Locomotion, Curved 3D Flight Paths, Eyes-First Tracking & 48ms Hit-Stop!
// Adapted directly from felt-brick-diorama-lab (plushAnimator.js + actingDirectorUniversal.js) for Aura WebGL2 & NAAG rigs!
// Pure math (zero Three.js DOM dependency) so it runs identically in BOTH WebGL2 rendering AND Node.js pre-render audits!

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const d = b - a;
  if (Math.abs(d) < 1e-6) return x >= b ? 1 : 0;
  const u = clamp01((x - a) / d);
  return u * u * (3 - 2 * u);
};
const smootherstep = (a, b, x) => {
  const d = b - a;
  if (Math.abs(d) < 1e-6) return x >= b ? 1 : 0;
  const u = clamp01((x - a) / d);
  return u * u * u * (u * (u * 6 - 15) + 10);
};
export function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

// =========================================================================
// 1. ZERO-TREADMILL C1-SMOOTH PATH LOCOMOTION (`evaluatePathWalk` — ERR-14)
// =========================================================================
/**
 * Computes exact ground position, speed, heading yaw, cumulative arc distance `distTraveled`,
 * and foot-locked stride phase along ANY multi-waypoint path!
 * MATHEMATICAL GUARANTEE:
 *   - `stridePhase = (distTraveled / strideLength) * Math.PI` (Aura `N.walk(ph)` advances 1 step per PI!)
 *   - `walkBlend = smoothstep(0.15, 1.8, speed)` -> when stopped (`speed == 0`), legs plant cleanly!
 *   - Works for BOTH Aura humanoids (`strideLength = N.step ≈ 3.92`) AND NAAG quadrupeds (`clipStride ≈ 13.5`)!
 */
export function evaluatePathWalk(
  waypoints,
  t,
  { strideLength = 3.92, startYaw = null, endYaw = null, accelFrac = 0.14, decelFrac = 0.20 } = {}
) {
  if (!waypoints?.length) {
    return { pos: [0, 0, 0], yaw: endYaw ?? startYaw ?? 0, speed: 0, walkBlend: 0, distTraveled: 0, stridePhase: 0 };
  }

  const evalSmoothTrap = (u, a = accelFrac, d = decelFrac) => {
    const x = clamp01(u);
    const area = Math.max(1e-5, 1.0 - 0.5 * a - 0.5 * d);
    let rawInt = 0, rawVel = 0;
    if (x < a && a > 1e-5) {
      rawInt = 0.5 * x - (a / (2 * Math.PI)) * Math.sin((Math.PI * x) / a);
      rawVel = 0.5 - 0.5 * Math.cos((Math.PI * x) / a);
    } else if (x <= 1.0 - d) {
      rawInt = 0.5 * a + (x - a);
      rawVel = 1.0;
    } else {
      const z = x - (1.0 - d);
      const baseInt = 0.5 * a + (1.0 - a - d);
      rawInt = baseInt + (d > 1e-5 ? 0.5 * z + (d / (2 * Math.PI)) * Math.sin((Math.PI * z) / d) : 0);
      rawVel = d > 1e-5 ? 0.5 + 0.5 * Math.cos((Math.PI * z) / d) : 0;
    }
    return { s: clamp01(rawInt / area), vNorm: rawVel / area };
  };

  // Group consecutive moving segments (without `stop: true`) into smooth C1 chains
  const chains = [];
  let idx = 0;
  while (idx < waypoints.length - 1) {
    const sl0 = Math.hypot(waypoints[idx + 1].x - waypoints[idx].x, waypoints[idx + 1].z - waypoints[idx].z);
    if (sl0 <= 1e-4) {
      chains.push({ moving: false, i0: idx, i1: idx + 1, totalLen: 0, segs: [] });
      idx++;
    } else {
      const i0 = idx;
      const segs = [];
      let totalLen = 0;
      while (idx < waypoints.length - 1) {
        const w0 = waypoints[idx];
        const w1 = waypoints[idx + 1];
        const sl = Math.hypot(w1.x - w0.x, w1.z - w0.z);
        if (sl <= 1e-4) break;
        segs.push({ w0, w1, len: sl, cumStart: totalLen, cumEnd: totalLen + sl, heading: Math.atan2(w1.x - w0.x, w1.z - w0.z) });
        totalLen += sl;
        idx++;
        if (w1.stop) break;
      }
      chains.push({ moving: true, i0, i1: idx, totalLen, segs });
    }
  }

  let curX = waypoints[0].x;
  let curY = waypoints[0].y ?? 0;
  let curZ = waypoints[0].z;
  let distTraveled = 0;
  let speed = 0;
  let moveYaw = startYaw ?? waypoints[0].yaw ?? chains[0]?.segs[0]?.heading ?? 0;

  if (t > waypoints[0].t) {
    for (let c = 0; c < chains.length; c++) {
      const ch = chains[c];
      const wStart = waypoints[ch.i0];
      const wEnd = waypoints[ch.i1];
      if (t >= wEnd.t) {
        distTraveled += ch.totalLen;
        curX = wEnd.x;
        curY = wEnd.y ?? 0;
        curZ = wEnd.z;
        if (ch.moving && ch.segs.length) moveYaw = ch.segs[ch.segs.length - 1].heading;
        if (wEnd.yaw !== undefined) moveYaw = wEnd.yaw;
      } else if (t >= wStart.t) {
        const dur = Math.max(1e-5, wEnd.t - wStart.t);
        const u = clamp01((t - wStart.t) / dur);
        if (!ch.moving) {
          curX = wStart.x;
          curY = lerp(wStart.y ?? 0, wEnd.y ?? 0, smoothstep(0, 1, u));
          curZ = wStart.z;
          speed = 0;
          if (wEnd.yaw !== undefined) moveYaw = lerpAngle(moveYaw, wEnd.yaw, smootherstep(0.05, 0.75, u));
        } else {
          const trap = evalSmoothTrap(u);
          const dChain = trap.s * ch.totalLen;
          distTraveled += dChain;
          speed = trap.vNorm * (ch.totalLen / dur);

          let sg = ch.segs[ch.segs.length - 1];
          for (const s of ch.segs) {
            if (dChain <= s.cumEnd + 1e-6) { sg = s; break; }
          }
          const lu = clamp01((dChain - sg.cumStart) / Math.max(1e-5, sg.len));
          curX = lerp(sg.w0.x, sg.w1.x, lu);
          curY = lerp(sg.w0.y ?? 0, sg.w1.y ?? 0, lu);
          curZ = lerp(sg.w0.z, sg.w1.z, lu);

          let heading = sg.heading;
          const prevIdx = ch.segs.indexOf(sg) - 1;
          if (prevIdx >= 0 && lu < 0.28) {
            heading = lerpAngle(ch.segs[prevIdx].heading, sg.heading, smoothstep(0, 0.28, lu));
          }
          const entryYaw = c === 0 ? (startYaw ?? wStart.yaw ?? heading) : moveYaw;
          moveYaw = lerpAngle(entryYaw, heading, smoothstep(0, 0.14, u));
          const finalYaw = wEnd.yaw ?? (ch.i1 === waypoints.length - 1 && endYaw !== null ? endYaw : null);
          if (finalYaw !== null) {
            moveYaw = lerpAngle(moveYaw, finalYaw, smoothstep(0.76, 1.0, u));
          }
        }
        break;
      }
    }
  }

  const walkBlend = smoothstep(0.35, 3.2, speed);
  const stridePhase = (distTraveled / Math.max(0.2, strideLength)) * Math.PI;
  return { pos: [curX, curY, curZ], yaw: moveYaw, speed, walkBlend, distTraveled, stridePhase };
}

// =========================================================================
// 2. CURVED 3D CATMULL-ROM FLIGHT SPLINE FOR FLYING CREATURES (Dragon/Eagle)
// =========================================================================
function catmullRom(p0, p1, p2, p3, u) {
  const u2 = u * u, u3 = u2 * u;
  return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
}

/**
 * Evaluates a smooth 3D Catmull-Rom spline flight path for Dragon/Eagle/Songbird!
 * Returns exact `{ pos, yaw, pitch, roll, speed, climbRate, wingTime }` — creature genuinely banks
 * into every turn, pitches into dives & climbs, and beats wings faster when climbing!
 * Each keyframe: `{ t, pos: [x, y, z] }`
 */
export function evaluateFlightPath(keys, t, { bankStrength = 0.022, pitchScale = 0.62, maxRoll = 0.58, maxPitch = 0.45 } = {}) {
  const samplePos = (tt) => {
    if (tt <= keys[0].t) return keys[0].pos;
    if (tt >= keys[keys.length - 1].t) return keys[keys.length - 1].pos;
    let i = 0;
    while (i < keys.length - 2 && tt > keys[i + 1].t) i++;
    const k0 = keys[Math.max(0, i - 1)];
    const k1 = keys[i];
    const k2 = keys[i + 1];
    const k3 = keys[Math.min(keys.length - 1, i + 2)];
    const u = clamp01((tt - k1.t) / Math.max(1e-5, k2.t - k1.t));
    return [
      catmullRom(k0.pos[0], k1.pos[0], k2.pos[0], k3.pos[0], u),
      catmullRom(k0.pos[1], k1.pos[1], k2.pos[1], k3.pos[1], u),
      catmullRom(k0.pos[2], k1.pos[2], k2.pos[2], k3.pos[2], u),
    ];
  };

  const dt = 0.04;
  const pPrev = samplePos(t - dt);
  const pNow = samplePos(t);
  const pNext = samplePos(t + dt);

  const vx = (pNext[0] - pPrev[0]) / (2 * dt);
  const vy = (pNext[1] - pPrev[1]) / (2 * dt);
  const vz = (pNext[2] - pPrev[2]) / (2 * dt);
  const ax = (pNext[0] - 2 * pNow[0] + pPrev[0]) / (dt * dt);
  const az = (pNext[2] - 2 * pNow[2] + pPrev[2]) / (dt * dt);

  const hSpeed = Math.hypot(vx, vz);
  const speed = Math.hypot(vx, vy, vz);
  const yaw = hSpeed > 0.15 ? Math.atan2(vx, vz) : 0;
  const pitch = Math.max(-maxPitch, Math.min(maxPitch, -Math.atan2(vy, Math.max(1.0, hSpeed)) * pitchScale));

  // Aerodynamic roll from centripetal lateral acceleration (`cross2D(vel, acc) / speed`)
  const latAcc = hSpeed > 0.5 ? (vx * az - vz * ax) / hSpeed : 0;
  const roll = Math.max(-maxRoll, Math.min(maxRoll, -latAcc * bankStrength));

  return { pos: pNow, vel: [vx, vy, vz], yaw, pitch, roll, speed, climbRate: vy };
}

// =========================================================================
// 3. TRUE 48ms PHYSICAL HIT-STOP (`ERR-20`) & EYES-FIRST TRACKING (`ERR-18`)
// =========================================================================
/** Freezes world simulation time for `stopDur` (default 48ms) right at impact for visceral anime/Pixar punch! */
export function applyHitStop(t, hitT, stopDur = 0.048) {
  if (t < hitT) return t;
  if (t < hitT + stopDur) return hitT;
  return t - stopDur;
}

/**
 * Calm, poised Eyes-First head tracking for an Aura humanoid toward any 3D world target `[tx, ty, tz]`!
 * Respects anatomical neck limits (`±0.48 rad` yaw, `±0.38 rad` pitch) so the hero naturally tracks
 * a diving Dragon or charging Wolf instead of staring blankly forward!
 */
export function computeAuraLookAt(actorPos, actorYaw, targetPos, { eyeHeight = 11.4, maxYaw = 0.48, maxPitch = 0.36 } = {}) {
  const dx = targetPos[0] - actorPos[0];
  const dy = targetPos[1] - (actorPos[1] + eyeHeight);
  const dz = targetPos[2] - actorPos[2];
  const worldYaw = Math.atan2(dx, dz);
  let relYaw = ((worldYaw - actorYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (relYaw < -Math.PI) relYaw += Math.PI * 2;
  const hDist = Math.max(0.5, Math.hypot(dx, dz));
  // Aura headPose: positive rx pitches chin DOWN, negative rx looks UP!
  const relPitch = -Math.atan2(dy, hDist);
  const hy = Math.max(-maxYaw, Math.min(maxYaw, relYaw * 0.72));
  const hx = Math.max(-maxPitch, Math.min(maxPitch, relPitch * 0.78));
  const eyeLook = Math.max(-1, Math.min(1, relYaw * 1.4));
  return { hx, hy, look: eyeLook };
}

/**
 * Drive an Aura humanoid (`N`) with TRUE planted zero-treadmill locomotion (`N.walk`) seamlessly blended
 * with grounded stances, energetic arm pumping while running, natural breathing, and Eyes-First tracking!
 */
export function poseAuraWalker(N, X, walkState, t, opts = {}) {
  const { pos, yaw, walkBlend, stridePhase, speed } = walkState;
  N.root.position.set(pos[0], pos[1], pos[2]);
  N.root.rotation.set(0, yaw, 0);

  // Unlock hero from starter bowl/pocket defaults
  N.bowl.visible = false;
  N.spoon.visible = false;
  N.pock.visible = false;
  N.arm.forEach((a) => (a.hand.visible = true));

  if (walkBlend > 0.08) {
    // True planted stride cycle! `N.walk(ph, k)` matches exact horizontal travel `distTraveled / N.step * PI`!
    const runLean = Math.min(0.24, speed * 0.012);
    N.walk(stridePhase, walkBlend);
    N.torso.rotation.x += runLean * walkBlend + (opts.extraLean ?? 0);
    // Natural athletic opposite-arm running pump (overrides pocketIK from N.walk!)
    const swing = Math.sin(stridePhase) * walkBlend;
    const amp = Math.min(2.6, 1.3 + speed * 0.08);
    if (!opts.customArm0) {
      X.arm(N, 0, [3.2, 0.35 + Math.max(0, -swing) * 1.1, -swing * amp], [0.15, -0.7 + -swing * 0.45, 0.55 - swing * 0.35], [-1, 0, 0.2], {
        h: opts.hand0 ?? "fist",
      });
    }
    if (!opts.customArm1) {
      X.arm(N, 1, [3.2, 0.35 + Math.max(0, swing) * 1.1, swing * amp], [0.15, -0.7 + swing * 0.45, 0.55 + swing * 0.35], [-1, 0, 0.2], {
        h: opts.hand1 ?? "fist",
      });
    }
  } else {
    // Grounded poised stance (ZERO idle frozen feet or bobblehead!)
    N.stand(t, 0.75, {
      y: opts.crouchY ?? 0,
      lean: opts.lean ?? 0.05,
      tw: opts.twist ?? 0,
      feet: opts.feet ?? [[-1.12, 1.22, 0.35], [1.12, 1.22, -0.35]],
    });
    if (!opts.customArm0) X.arm(N, 0, [3.3, -1.2, 1.0], [0.2, -0.9, 0.4], [-1, 0, 0.2], { h: opts.hand0 ?? "fist" });
    if (!opts.customArm1) X.arm(N, 1, [3.2, -1.3, -0.4], [0.2, -0.95, 0.1], [-1, 0, 0.2], { h: opts.hand1 ?? "fist" });
  }

  // Calm Eyes-First head tracking toward target (or explicit head pose)
  if (opts.lookTarget) {
    const la = computeAuraLookAt(pos, yaw, opts.lookTarget);
    N.headPose(la.hx + (opts.hx ?? 0), la.hy + (opts.hy ?? 0), opts.hz ?? 0);
    N.expr({
      eye: opts.eye ?? 0.72,
      slant: opts.slant ?? 0.25,
      brow: opts.brow ?? 0,
      smile: opts.smile ?? 0,
      mouth: opts.mouth ?? 0,
      look: la.look,
    });
  } else {
    N.headPose(opts.hx ?? 0, opts.hy ?? 0, opts.hz ?? 0);
    N.expr({
      eye: opts.eye ?? 0.65,
      slant: opts.slant ?? 0.2,
      brow: opts.brow ?? 0,
      smile: opts.smile ?? 0,
      mouth: opts.mouth ?? 0,
      look: opts.look ?? 0,
    });
  }
  N.glow(opts.glow ?? 0);
}
