// cinema_demo_plan.js — Shared Pure-Math Choreography & 6-Beat 360° Cinema Plan (V7.2 Grand Village + Colossal Dragon!)
// Pure math (zero Three.js/DOM imports) so `audit_cinema.mjs` verifies ALL 240 frames in <50ms BEFORE GPU rendering!
import { CURVES, makeCamState, createViralCameraDirector, createObstacleRegistry } from "./cinema_camera.js";
import { evaluatePathWalk, evaluateFlightPath, applyHitStop, lerpAngle } from "./cinema_acting.js";

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const u = clamp01((x - a) / Math.max(1e-6, b - a));
  return u * u * (3 - 2 * u);
};

export const DURATION = 10.0;
export const HIT_T = 6.20;
export const LAND_T = 7.45;

// =========================================================================
// 1. GRAND VILLAGE OBSTACLE REGISTRY (Matches aura/cinema_world.js 1:1!)
// =========================================================================
export function buildVillageObstacles() {
  const reg = createObstacleRegistry();
  // Towering townhouses (`x = ±28..36`)
  const houses = [
    [-29, 16, 9.5], [30, 12, 10.0], [-28, -14, 10.5], [29, -18, 9.5],
    [-31, -68, 11.0], [31, -72, 10.5], [-29, -104, 10.0], [30, -108, 11.0],
  ];
  houses.forEach(([x, z, r], i) => reg.register({ id: `townhouse_${i}`, x, z, radius: r, yMin: -2, yMax: 44 }));
  // Grand stone archway pillars (`z = -46, x = ±18.5`)
  reg.register({ id: "arch_pillar_L", x: -18.5, z: -46, radius: 4.0, yMin: -2, yMax: 34 });
  reg.register({ id: "arch_pillar_R", x:  18.5, z: -46, radius: 4.0, yMin: -2, yMax: 34 });
  // Street lanterns (`x = ±14.2`)
  for (const lz of [18, -6, -30, -60, -86, -112]) {
    reg.register({ id: `lantern_L_${lz}`, x: -14.2, z: lz, radius: 1.0, yMin: -1, yMax: 13 });
    reg.register({ id: `lantern_R_${lz}`, x:  14.2, z: lz, radius: 1.0, yMin: -1, yMax: 13 });
  }
  return reg;
}

// =========================================================================
// 2. ZERO-TREADMILL HERO, WOLF & COLOSSAL BOSS DRAGON TRAJECTORIES (10.00s!)
// =========================================================================
export const HERO_GROUND_WAYPOINTS = [
  { t: 0.00, x: -2.0, z: 20.0, yaw: Math.PI },
  { t: 1.75, x: -1.8, z: -13.0 },
  { t: 3.45, x: -1.4, z: -43.0 },
  { t: 4.55, x: -0.6, z: -61.5, stop: true, yaw: Math.PI },
  { t: 5.05, x: -0.6, z: -61.5, stop: true, yaw: Math.PI },
  { t: LAND_T, x: -0.4, z: -80.0, stop: true, yaw: 0.36 },
  { t: 10.0, x: -0.4, z: -80.0, stop: true, yaw: 0.24 },
];

export const WOLF_WAYPOINTS = [
  { t: 0.00, x: 4.6, z: 23.0, yaw: Math.PI },
  { t: 1.75, x: 4.4, z: -11.5 },
  { t: 3.45, x: 5.2, z: -44.0 },
  { t: 4.85, x: -5.8, z: -66.0, stop: true, yaw: Math.PI - 0.32 },
  { t: 5.50, x: -5.8, z: -66.0, stop: true, yaw: Math.PI - 0.42 },
  { t: 7.55, x: -8.8, z: -82.5 },
  { t: 8.85, x: -5.0, z: -81.2, stop: true, yaw: 0.26 },
  { t: 10.0, x: -5.0, z: -81.2, stop: true, yaw: 0.18 },
];

// Colossal Dragon (scale 2.85!): Soars high over village -> dives low over archway firing Blue Lightning (2.15-3.40s)
// -> wheels back to dive head-on firing Blue Lightning at leaping Hero (5.35-6.20s)
// -> VIOLENTLY BLASTED BACKWARD & SKYWARD IN STAGGERED TUMBLE (6.20-8.40s) -> retreats high over Castle!
export const DRAGON_FLIGHT_KEYS = [
  { t: 0.00, pos: [16, 46, -54] },
  { t: 1.75, pos: [-6, 36, -42] },
  { t: 3.35, pos: [-14, 30, -64] },     // Clears 32u archway & fires Blue Lightning down onto the avenue!
  { t: 4.65, pos: [10, 38, -118] },
  { t: 5.55, pos: [3, 30, -104] },
  { t: 6.20, pos: [0.5, 23.5, -91.0] }, // EXACT CLASH POINT: Giant Dragon's chest/jaws meet Hero's Golden Aura Blast!
  { t: 6.75, pos: [4.5, 36.5, -109.0] },// VIOLENTLY KNOCKED BACK & SKYWARD by Golden Shockwave!
  { t: 7.60, pos: [11.0, 46.5, -124.0] },// Staggering / tumbling mid-air recovery!
  { t: 8.60, pos: [18.0, 50.0, -134.0] },
  { t: 10.0, pos: [28.0, 55.0, -150.0] },
];

export function storyTime(t) {
  let ts = t;
  if (t > 5.30 && t < 6.08) {
    const u = (t - 5.30) / 0.78;
    const warp = u - 0.36 * Math.sin(u * Math.PI);
    ts = 5.30 + warp * 0.78;
  }
  return applyHitStop(ts, HIT_T, 0.048);
}

export function evaluateWorldState(t) {
  const ts = storyTime(t);

  // 1. Hero ground sprint -> aerial superhero leap -> grounded victory
  const groundWalk = evaluatePathWalk(HERO_GROUND_WAYPOINTS, Math.min(ts, 5.05), { strideLength: 3.92, startYaw: Math.PI });
  let heroPos = [...groundWalk.pos];
  let heroYaw = groundWalk.yaw;
  let heroAir = 0;
  let heroLeapU = 0;
  let heroSpeed = groundWalk.speed;
  let heroWalkBlend = groundWalk.walkBlend;

  if (ts > 5.05 && ts < LAND_T) {
    heroLeapU = clamp01((ts - 5.05) / (LAND_T - 5.05));
    const peakU = (HIT_T - 5.05) / (LAND_T - 5.05);
    const arcY =
      heroLeapU < peakU
        ? 17.5 * Math.sin((heroLeapU / peakU) * (Math.PI * 0.5))
        : 17.5 * Math.cos(((heroLeapU - peakU) / (1 - peakU)) * (Math.PI * 0.5));
    heroPos = [lerp(-0.6, -0.4, heroLeapU), Math.max(0, arcY), lerp(-61.5, -80.0, smooth(0, 1, heroLeapU))];
    heroYaw = Math.PI - 0.14 * smooth(0.35, 0.85, heroLeapU);
    heroAir = 1;
    heroSpeed = 0;
    heroWalkBlend = 0;
  } else if (ts >= LAND_T) {
    heroPos = [-0.4, 0, -80.0];
    heroYaw = lerpAngle(Math.PI - 0.14, 0.30, smooth(LAND_T + 0.32, LAND_T + 1.10, ts));
    heroAir = 0;
    heroSpeed = 0;
    heroWalkBlend = 0;
  }

  // 2. Wolf zero-treadmill locomotion
  const wolfWalk = evaluatePathWalk(WOLF_WAYPOINTS, ts, { strideLength: 5.0, startYaw: Math.PI });
  if (ts >= 4.85 && ts <= 5.50) {
    wolfWalk.yaw = lerpAngle(wolfWalk.yaw, Math.PI - 0.35, smooth(4.85, 5.15, ts));
  }

  // 3. Colossal Dragon curved 3D flight spline + VISCERAL HIT-RECOIL TUMBLE AFTER `HIT_T = 6.20s`!
  const dragon = evaluateFlightPath(DRAGON_FLIGHT_KEYS, ts, { bankStrength: 0.016, pitchScale: 0.55 });
  const uHit = ts - HIT_T;
  let dragonStagger = 0;
  if (uHit > 0) {
    const hitEnv = smooth(0, 0.10, uHit) * (1 - smooth(1.25, 2.35, uHit));
    dragonStagger = hitEnv;
    // Violent shockwave knockback: nose pitched sharply skyward, wild side-to-side barrel recoil & high-freq shudder!
    const shudder = Math.exp(-uHit * 3.2) * Math.sin(uHit * 54.0);
    dragon.pitch -= hitEnv * 0.72 + shudder * 0.14;
    dragon.roll += hitEnv * (1.05 * Math.sin(uHit * 3.8 + 0.4)) + shudder * 0.22;
    dragon.yaw += hitEnv * 0.42 * Math.sin(uHit * 2.6) + shudder * 0.12;
    dragon.pos = [
      dragon.pos[0] + shudder * 1.45,
      dragon.pos[1] + shudder * 0.95,
      dragon.pos[2],
    ];
  }
  dragon.stagger = dragonStagger;

  // Approximate world mouth/jaw position of Colossal Dragon (`scale 2.85`, head extends ~21u ahead along forward dir!)
  const cp = Math.cos(dragon.pitch);
  const fwdX = Math.sin(dragon.yaw) * cp;
  const fwdY = -Math.sin(dragon.pitch);
  const fwdZ = Math.cos(dragon.yaw) * cp;
  dragon.mouthPos = [
    dragon.pos[0] + fwdX * 19.5,
    dragon.pos[1] + 9.2 + fwdY * 14.0,
    dragon.pos[2] + fwdZ * 19.5,
  ];

  // Exact Dragon Blue Lightning strike windows (Beat 2 village strafe + Beat 4 point-blank clash!)
  let lightning = { active: false, start: dragon.mouthPos, end: [0, 0, 0], progress: 0, intensity: 0, mode: "none" };
  if (ts >= 2.10 && ts <= 3.38) {
    // Beat 2: Colossal Dragon unleashes Blue Lightning strafing the cobblestone street right behind/beside sprinting Hero!
    const lu = clamp01((ts - 2.10) / 1.28);
    const prog = smooth(0.0, 0.14, lu);
    const fade = 1 - smooth(0.84, 1.0, lu);
    const targetPt = [lerp(4.2, -3.8, lu), 0.6, lerp(-22.0, -45.0, lu)];
    lightning = { active: true, start: dragon.mouthPos, end: targetPt, progress: prog, intensity: fade, mode: "strafe" };
  } else if (ts >= 5.32 && ts < HIT_T + 0.06) {
    // Beat 4: Point-blank Blue Lightning fired straight into the leaping Hero's Golden Aura fist!
    const lu = clamp01((ts - 5.32) / (HIT_T - 5.32));
    const prog = smooth(0.0, 0.22, lu);
    const clashTarget = [heroPos[0] + 0.2, heroPos[1] + 10.2, heroPos[2] - 2.5];
    lightning = { active: true, start: dragon.mouthPos, end: clashTarget, progress: prog, intensity: 1.0, mode: "clash" };
  }

  const clashPos = [0.0, 18.8, -82.5];

  return {
    t,
    ts,
    hero: { pos: heroPos, yaw: heroYaw, speed: heroSpeed, walkBlend: heroWalkBlend, stridePhase: groundWalk.stridePhase, air: heroAir, leapU: heroLeapU },
    wolf: wolfWalk,
    dragon,
    lightning,
    clashPos,
  };
}

// =========================================================================
// 3. 6-BEAT FAST VIRAL 360° CINEMA CAMERA DIRECTOR (Inside the Grand Village Canyon!)
// =========================================================================
export function createCinemaDemoDirector() {
  return createViralCameraDirector([
    {
      id: "b1_north_chase",
      start: 0.00,
      end: 1.75,
      compass: "NORTH_CHASE",
      evaluate: (u, _lt, _t, st) => {
        const e = CURVES.cut_the_curve(u) * 0.6 + u * 0.4;
        const h = st.hero.pos;
        const w = st.wolf.pos;
        const exitSwing = smooth(0.75, 1.0, u);
        // Stay cleanly inside avenue corridor (`|x| < 11.5`) framing towering townhouses + stone archway + Castle!
        const pos = [
          lerp(h[0] + 5.2, h[0] + 8.6, e) + exitSwing * 2.2,
          lerp(13.0, 9.2, e),
          h[2] + lerp(21.5, 15.0, e) - exitSwing * 3.5,
        ];
        const target = [
          lerp((h[0] + w[0]) * 0.42, h[0] + 0.8, e),
          lerp(11.5, 14.5, e),
          h[2] - lerp(15.0, 20.0, e),
        ];
        return makeCamState({
          pos,
          target,
          focalMm: lerp(34, 41, e),
          rollDeg: -2.6 * Math.sin(u * Math.PI) - exitSwing * 2.2,
          ap: 0.045,
          focusPoint: [h[0], 10, h[2]],
        });
      },
    },
    {
      id: "b2_east_lightning_strafe",
      start: 1.75,
      end: 3.45,
      compass: "WEST_LOOK_FROM_EAST",
      sfxFile: "assets/sfx/falling_cargo_whoosh.mp3",
      sfxGain: 0.65,
      sfxPan: 0.25,
      evaluate: (u, _lt, _t, st) => {
        const e = CURVES.expo_out(u) * 0.42 + u * 0.58;
        const h = st.hero.pos;
        const d = st.dragon.pos;
        // Track cleanly from inside East sidewalk (`x = 11.8 -> 9.6`, 100% clear of lanterns & townhouses!)
        // Sweeping angle captures sprinting Hero + Wolf + Colossal Dragon firing Blue Lightning down into the avenue!
        const pos = [
          lerp(11.6, 9.2, e),
          lerp(6.8, 10.6, e),
          h[2] + lerp(11.5, 4.5, e),
        ];
        const target = [
          lerp(h[0] - 1.5, (h[0] + d[0]) * 0.35, smooth(0.18, 0.9, u)),
          lerp(11.0, 17.5, smooth(0.15, 0.95, u)),
          h[2] - lerp(6.0, 14.0, e),
        ];
        return makeCamState({
          pos,
          target,
          focalMm: lerp(32, 38, e),
          rollDeg: 3.5 * Math.sin(u * Math.PI),
          ap: 0.055,
          focusPoint: [h[0], 10, h[2]],
        });
      },
    },
    {
      id: "b3_south_hero_face",
      start: 3.45,
      end: 5.00,
      compass: "SOUTH_FACE_REVERSE",
      sfxDo: "whoosh",
      sfxLen: 0.45,
      sfxGain: 0.62,
      sfxPan: -0.22,
      evaluate: (u, _lt, _t, st) => {
        const e = CURVES.cut_the_curve(u) * 0.55 + u * 0.45;
        const h = st.hero.pos;
        // Reverse gimbal rushing ahead of Hero through the stone archway as he skids & coils to launch!
        const pos = [
          h[0] + lerp(-7.5, 4.2, e),
          lerp(11.6, 7.6, e),
          h[2] - lerp(21.5, 14.2, e),
        ];
        const target = [
          h[0],
          lerp(10.8, 9.8, e),
          h[2] + 1.5,
        ];
        return makeCamState({
          pos,
          target,
          focalMm: lerp(42, 55, e),
          rollDeg: -3.2 * Math.sin(u * Math.PI),
          ap: 0.10,
          focusPoint: [h[0], 10.2, h[2]],
        });
      },
    },
    {
      id: "b4_aerial_lightning_clash",
      start: 5.00,
      end: HIT_T,
      compass: "NORTHWEST_SKY_CRANE",
      sfxFile: "assets/sfx/windmill_blades_whoosh.mp3",
      sfxGain: 0.72,
      sfxPan: 0.12,
      evaluate: (u, _lt, _t, st) => {
        const h = st.hero.pos;
        const d = st.dragon.pos;
        // Explosive Back-Out Snap-Zoom framing Hero's golden leap vs Colossal Dragon's Blue Lightning Breath!
        const snap = CURVES.back_out_punch(clamp01((u - 0.15) / 0.65));
        const orbitAng = lerp(-0.55, 0.34, CURVES.whip_ramp(u));
        const rad = lerp(37.0, 29.0, CURVES.expo_out(u));
        const midX = lerp(h[0], (h[0] + d[0]) * 0.5, 0.42);
        const midY = lerp(h[1] + 9.5, (h[1] + 9.5 + d[1]) * 0.5, 0.48);
        const midZ = lerp(h[2], (h[2] + d[2]) * 0.5, 0.45);
        const pos = [
          Math.max(-11.5, Math.min(11.5, midX + Math.sin(orbitAng) * rad)),
          Math.max(5.5, midY - lerp(8.5, 2.0, u)),
          midZ + Math.cos(orbitAng) * rad,
        ];
        const surge = u > 0.92 ? (u - 0.92) / 0.08 : 0;
        return makeCamState({
          pos,
          target: [midX, midY + 1.5, midZ - 2.0],
          focalMm: lerp(32, 46, clamp01(snap)),
          rollDeg: lerp(-5.0, 4.2, u),
          ap: 0.06,
          focusPoint: [h[0], h[1] + 10, h[2]],
          flash: 0.38 * surge,
        });
      },
    },
    {
      id: "b5_golden_impact_recoil",
      start: HIT_T,
      end: 8.15,
      compass: "SOUTHEAST_IMPACT_ORBIT",
      sfxFile: "assets/sfx/massive_cargo_blackout_crash.mp3",
      sfxGain: 0.95,
      sfxPan: 0.0,
      evaluate: (u, lt, _t, st) => {
        const h = st.hero.pos;
        const d = st.dragon.pos;
        const c = st.clashPos;
        // Wide dramatic orbit inside avenue framing BOTH Hero's golden shockwave + Colossal Dragon violently tumbling skyward + Hero's landing!
        const ang = lerp(0.36, -0.32, CURVES.cut_the_curve(u));
        const rad = lerp(31.0, 36.0, CURVES.expo_out(u));
        const center = [
          lerp(c[0], h[0], smooth(0.38, 0.92, u)),
          lerp(20.0, 14.5, smooth(0.38, 0.92, u)),
          lerp(c[2], h[2], smooth(0.38, 0.92, u)),
        ];
        const shake1 = Math.exp(-lt * 6.0) * 1.55;
        const landDt = Math.max(0, st.t - LAND_T);
        const shake2 = st.t >= LAND_T ? Math.exp(-landDt * 8.5) * 0.95 : 0;
        const shX = (shake1 + shake2) * Math.sin(st.t * 48);
        const shY = (shake1 + shake2) * Math.cos(st.t * 39);
        const pos = [
          Math.max(-11.5, Math.min(11.5, center[0] + Math.sin(ang) * rad)) + shX,
          Math.max(5.5, lerp(11.0, 13.5, u) + shY),
          center[2] + Math.cos(ang) * rad,
        ];
        // Aim up enough during 6.2-7.4s so the knocked-back Colossal Dragon stays unmistakably visible tumbling!
        const tgtY = lerp(22.5, 13.5, smooth(0.45, 0.95, u));
        return makeCamState({
          pos,
          target: [lerp(c[0], (h[0] + d[0]) * 0.25, 0.4), tgtY, lerp(c[2] - 4, h[2] - 5, smooth(0.45, 0.95, u))],
          focalMm: lerp(29, 36, u),
          rollDeg: lerp(5.4, -2.6, u) + shake1 * 1.8 * Math.sin(st.t * 35),
          ap: 0.045,
          focusPoint: [h[0], h[1] + 9, h[2]],
          flash: 0.46 * Math.exp(-lt * 10.5),
        });
      },
    },
    {
      id: "b6_victory_hero_crane",
      start: 8.15,
      end: DURATION,
      compass: "NORTH_VICTORY_LOW_CRANE",
      sfxFile: "assets/sfx/crane_cable_snap_whip.mp3",
      sfxGain: 0.55,
      sfxPan: -0.18,
      evaluate: (u, _lt, _t, st) => {
        const e = CURVES.cut_the_curve(u) * 0.55 + u * 0.45;
        const h = st.hero.pos;
        // Clean low-angle victory crane looking NORTH across Hero + Wolf + glowing Grand Village + Castle + retreating Colossal Dragon!
        const ang = lerp(0.48, -0.24, e);
        const rad = lerp(22.5, 19.5, e);
        const pos = [
          Math.max(-11.5, Math.min(11.5, h[0] + Math.sin(ang) * rad)),
          lerp(5.2, 11.0, e),
          h[2] + Math.cos(ang) * rad,
        ];
        const target = [
          lerp(h[0] - 1.4, h[0] - 0.2, e),
          lerp(9.4, 13.0, e),
          h[2] - lerp(1.5, 5.0, e),
        ];
        return makeCamState({
          pos,
          target,
          focalMm: lerp(44, 36, e),
          rollDeg: lerp(-2.8, 2.2, e),
          ap: 0.08,
          focusPoint: [h[0], 10.2, h[2]],
        });
      },
    },
  ]);
}
