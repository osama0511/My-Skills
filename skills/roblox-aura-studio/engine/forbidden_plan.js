// forbidden_plan.js — Complete Pure-Math Choreography & 19-Beat 360° Viral Cinema Camera Director
// for "The Forbidden Beast Beneath the Arena" (82.80s, synced word-for-word to voices/forbidden_beast_master.wav!)
// Pure math (zero WebGL/DOM dependency) so it runs identically in BOTH WebGL2 rendering AND Zero-GPU Preflight Audit!
import { CURVES, makeCamState, createViralCameraDirector } from "./cinema_camera.js";
import { evaluatePathWalk, evaluateFlightPath } from "./cinema_acting.js";

const { sin, cos, PI, min, max, abs } = Math;
const cl = (x, a = 0, b = 1) => max(a, min(b, x));
const mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const u = cl((x - a) / max(1e-5, b - a)); return u * u * (3 - 2 * u); };

export const DURATION = 82.80;
export const VAULT_Y = -105;

// Exact key story timestamps matched to voices/forbidden_beast_master.wav!
export const T = {
  HOOK_END: 4.58,
  TRIAL_END: 10.84,
  RIVAL_END: 13.44,
  HUMIL_END: 16.60,
  MOCKER1_END: 19.06,
  MOCKER2_END: 21.34,
  CRACK_START: 22.80,
  SPLIT_END: 25.80,
  EXTINGUISH_END: 30.10,
  KING_END: 37.44,
  VAULT_END: 45.64,
  DARK_ARM_END: 50.80,
  SKY_LAUNCH_END: 53.94,
  BOLT_RIDE_END: 58.68,
  ROAR_RUSH_END: 61.48,
  ABSORB_END: 64.04,
  COUNTER_HIT: 65.10,
  COUNTER_END: 68.02,
  GRAZE_END: 69.75,
  KNEEL_END: 72.22,
  FACE_END: 76.55,
  SCARED_END: 79.10,
};

// Zero-Treadmill Hero Boy walking waypoints across the film!
const HERO_HOOK_PATH = [
  { t: 0.00, x: 0.0, y: 0, z: 164.0, yaw: 0.0 },
  { t: 4.58, x: 0.0, y: 0, z: 186.0, yaw: 0.0 },
];
const HERO_ARENA_PATH = [
  { t: 13.44, x: -4.0, y: 0, z: 16.0, yaw: 0.12 },
  { t: 16.60, x: 0.0, y: 0, z: 32.0, yaw: 0.05 },
  { t: 21.34, x: 0.0, y: 0, z: 32.0, yaw: 0.0, stop: true },
  { t: 22.70, x: -6.0, y: 0, z: 26.0, yaw: -2.4 },
  { t: 25.80, x: -16.0, y: 0, z: 22.0, yaw: 1.45, stop: true },
];

// Colossal Lightning Dragon flight path during Rival summon (B3) and Sky Launch (B11-B14)!
const DRAGON_SUMMON_FLIGHT = [
  { t: 10.50, pos: [40, 48, -82] },
  { t: 11.60, pos: [29, 28, -56] },
  { t: 12.60, pos: [24, 21.5, -48] },
  { t: 13.60, pos: [24, 20.5, -46] },
];

/** Evaluate pure world state for actors, beasts, split, collapse, clouds, and VFX at time `t`. */
export function evaluateWorldState(t) {
  // ---- HERO BOY POSITION & STATE ----
  let hero;
  if (t < T.HOOK_END) {
    hero = evaluatePathWalk(HERO_HOOK_PATH, t, { strideLength: 3.92 });
    hero.mode = "hook_walk";
  } else if (t < T.HUMIL_END) {
    hero = evaluatePathWalk(HERO_ARENA_PATH, t, { strideLength: 3.92 });
    hero.mode = t < T.RIVAL_END ? "arena_watch" : "humil_walk";
  } else if (t < T.SPLIT_END) {
    hero = evaluatePathWalk(HERO_ARENA_PATH, t, { strideLength: 3.92 });
    hero.mode = "crack_react";
  } else if (t < T.DARK_ARM_END) {
    const sit = ss(47.8, 49.4, t);
    hero = { pos: [-30, 0, 20], yaw: 1.25 - sit * 0.4, speed: 0, walkBlend: 0, distTraveled: 0, stridePhase: 0, mode: "dark_arm", sit };
  } else if (t < T.ABSORB_END) {
    // Rising from sitting on the ground up into resolute catch stance (firmly on left stone slab!)
    const rise = ss(59.6, 61.3, t);
    hero = { pos: [-30, 0, 20], yaw: PI - 0.18, speed: 0, walkBlend: 0, distTraveled: 0, stridePhase: 0, mode: "absorb", rise };
  } else if (t < T.COUNTER_END) {
    // 0.5x Ultra-Wide Foreground Hero standing FIRMLY on solid left stone slab (`x = -28, z = 48`) facing North (-Z)!
    hero = { pos: [-28, 0, 48], yaw: PI - 0.12, speed: 0, walkBlend: 0, distTraveled: 0, stridePhase: 0, mode: "counter_05x" };
  } else {
    // Triumphant final Hero stance amid drifting dark embers!
    hero = { pos: [-28, 0, 46], yaw: PI * 0.92, speed: 0, walkBlend: 0, distTraveled: 0, stridePhase: 0, mode: "victory" };
  }

  // ---- ARENA FLOOR SPLIT & COLLAPSE ----
  const crack = t >= 21.80 && t < 37.5 ? ss(21.80, 23.10, t) : t >= 37.5 ? 1.0 : 0.0;
  const split = t >= 23.05 ? ss(23.05, 25.00, t) : 0.0;
  const pitEyes = t >= 23.75 && t < 26.20 ? ss(23.75, 24.45, t) * (1 - ss(25.7, 26.2, t)) : 0.0;
  const collapse = t >= 68.40 ? ss(68.40, 71.20, t) : 0.0;

  // ---- COLOSSAL LIGHTNING DRAGON & RIVAL POSITION ----
  let rivalPos = [24, 0, -28];
  let rivalYaw = 0.0;
  let lDragon = { pos: [24, 14, -44], yaw: 0.1, pitch: 0.08, roll: 0, scale: 3.6, anim: "fly" };

  if (t >= 10.84 && t < 13.44) {
    const fl = evaluateFlightPath(DRAGON_SUMMON_FLIGHT, t);
    lDragon = { pos: fl.pos, yaw: fl.yaw, pitch: fl.pitch, roll: fl.roll, scale: 3.65, anim: "fly" };
    rivalPos = [24, 0, -28];
    rivalYaw = 0.2;
  } else if (t >= T.DARK_ARM_END && t < T.KNEEL_END) {
    // High & FAR in the stormy sky (`y = 126..136`, `z = -95..-110`)!
    const hoverY = 132 + 2.8 * sin(t * 2.1);
    const grazePush = t >= 68.10 && t < 69.75 ? ss(68.10, 68.90, t) : 0;
    const dropK = t >= T.GRAZE_END ? ss(T.GRAZE_END, 71.15, t) : 0;
    if (t < T.GRAZE_END) {
      rivalPos = [24 + grazePush * 12, hoverY + 26, -84 - grazePush * 14];
      rivalYaw = -0.15;
      lDragon = {
        pos: [0 + grazePush * 22, hoverY + grazePush * 8, -104 - grazePush * 12],
        yaw: 0.05 + grazePush * 0.45,
        pitch: 0.20 - grazePush * 0.36,
        roll: grazePush * 0.65 * sin((t - 68.1) * 14),
        scale: 3.95,
        anim: t < 53.94 ? "roar" : "fly",
      };
    } else {
      // Crashed / Kneeling in absolute terror on the solid right Arena stone slab!
      const lx = mix(38, 38, dropK);
      const ly = mix(38, 0.0, dropK);
      const lz = mix(-52, -16, dropK);
      rivalPos = [50, 0, -34];
      lDragon = {
        pos: [lx, ly, lz],
        yaw: -0.65,
        pitch: mix(0.16, 0.34, dropK), // head & torso bowed low to the ground in terror!
        roll: 0.05 * sin(t * 20) * dropK, // trembling!
        scale: 3.35,
        anim: "kneel",
      };
    }
  } else if (t >= T.KNEEL_END) {
    rivalPos = [50, 0, -36];
    lDragon = { pos: [38, 0, -16], yaw: -0.65, pitch: 0.34, roll: 0.03 * sin(t * 18), scale: 3.35, anim: "kneel" };
  }

  // ---- LIGHTNING ATTACK & 10x COUNTER-BEAM ----
  // At scale 3.95x, Dragon's open roaring jaws sit ~30 units above root & ~24 units forward!
  const dragonMouth = [lDragon.pos[0], lDragon.pos[1] + 29.0, lDragon.pos[2] + 24.0];
  const heroHandWorld = t < T.COUNTER_HIT ? [-29.2, 11.4, 19.2] : [-27.2, 11.8, 45.2];

  const boltLaunch = t >= 53.85 && t < T.ABSORB_END;
  const boltProg = boltLaunch ? ss(53.85, 56.20, t) : 0;
  const boltFade = t >= 61.50 ? 1 - ss(61.55, 63.65, t) : 1.0;

  // 10x Counter-Beam firing from Boy's Hand -> Grazing past Colossal Dragon in the FAR sky!
  const counterActive = t >= T.COUNTER_HIT && t < T.GRAZE_END;
  const counterProg = counterActive ? ss(T.COUNTER_HIT, T.COUNTER_HIT + 0.55, t) : 0;
  const counterTarget = [lDragon.pos[0] - 18.0, lDragon.pos[1] + 24.0, lDragon.pos[2] - 28.0]; // Grazes right past Dragon's side!

  // 3D Cloud Sea parting hole radius (`hR`) as the lightning bolt tears down through the storm clouds!
  const cloudsVisible = t >= T.DARK_ARM_END && t < T.ABSORB_END;
  const cloudHoleR = mix(10.0, 76.0, ss(53.95, 56.80, t));

  return {
    t,
    hero,
    crack,
    split,
    pitEyes,
    collapse,
    rivalPos,
    rivalYaw,
    lDragon,
    dragonMouth,
    heroHandWorld,
    boltLaunch,
    boltProg,
    boltFade,
    counterActive,
    counterProg,
    counterTarget,
    cloudsVisible,
    cloudHoleR,
  };
}

// =========================================================================
// 19-BEAT 360° VIRAL CINEMA CAMERA DIRECTOR (Clean Cuts >= 22°, STILL <= 6%!)
// =========================================================================
export function createForbiddenDirector() {
  return createViralCameraDirector([
    // B1 (0.00 - 4.58): Hero walks head-down with HUGE torch-lit Colosseum archway & towers sharp behind him!
    {
      id: "b1_hook",
      start: 0.00,
      end: T.HOOK_END,
      compass: "NORTH",
      evaluate: (u, _lt, t, st) => {
        const k = CURVES.smooth(u);
        const h = st.hero.pos;
        return makeCamState({
          pos: [mix(-6.5, 5.5, k), mix(7.2, 11.2, k), h[2] + mix(20.0, 29.0, k)],
          target: [h[0], mix(9.4, 14.5, k), h[2] - mix(12, 28, k)],
          focalMm: mix(34, 28, k),
          rollDeg: mix(-1.8, 1.5, k),
          ap: 0.022,
          focusPoint: [h[0], 10.5, h[2]],
        });
      },
    },
    // B2A (4.58 - 7.70): Inside the MASSIVE Colosseum — sweeping crane across bonded Fighters & Beasts (Wolf, Bear, Lion)!
    {
      id: "b2a_trial_wide",
      start: T.HOOK_END,
      end: 7.70,
      compass: "WEST",
      sfxDo: "whoosh",
      sfxGain: 0.22,
      evaluate: (u) => {
        const k = CURVES.smooth(u);
        return makeCamState({
          pos: [mix(-84, -22, k), mix(36, 15, k), mix(64, 18, k)],
          target: [mix(6, 32, k), mix(9, 13, k), mix(-28, -12, k)],
          focalMm: mix(28, 38, k),
          rollDeg: mix(2.2, -1.8, k),
          ap: 0.05,
        });
      },
    },
    // B2B (7.70 - 10.84): Dynamic opposite sweep across Lion, Eagle & Fire Dragon bonding circles!
    {
      id: "b2b_trial_bonds",
      start: 7.70,
      end: T.TRIAL_END,
      compass: "NORTH_EAST",
      sfxDo: "whoosh",
      sfxGain: 0.20,
      evaluate: (u) => {
        const k = CURVES.smooth(u);
        return makeCamState({
          pos: [mix(76, 36, k), mix(24, 14, k), mix(54, 12, k)],
          target: [mix(-14, 4, k), mix(11, 13, k), mix(-28, -42, k)],
          focalMm: mix(34, 40, k),
          rollDeg: mix(-2.0, 2.0, k),
          ap: 0.06,
        });
      },
    },
    // B3 (10.84 - 13.44): Rival Harnessing Twin Fractal Lightning Bolts from the Colossal Dragon Above (Full-Body + Dragon Framing!)
    {
      id: "b3_rival_dragon",
      start: T.TRIAL_END,
      end: T.RIVAL_END,
      compass: "NORTH",
      sfxDo: "whoosh",
      sfxGain: 0.14,
      evaluate: (u, _lt, _t, st) => {
        const k = CURVES.linear(u);
        const rx = st.rivalPos[0], rz = st.rivalPos[2];
        // Centered low heroic orbital push-in: Rival's full stance + summoning ring fill lower half, Colossal Dragon looms overhead!
        return makeCamState({
          pos: [rx + mix(-11.5, 9.5, k), mix(6.8, 10.2, k), rz + mix(30.0, 21.0, k)],
          target: [rx, mix(10.8, 13.0, k), rz - 3.5],
          focalMm: mix(34, 28, k),
          rollDeg: mix(-2.8, 2.2, k),
          ap: 0.035,
          focusPoint: [rx, 9.5, rz],
        });
      },
    },
    // B4 (13.44 - 16.60): Arena Humiliation — Hero Boy walking empty-handed while surrounding hall mocks him!
    {
      id: "b4_humiliation",
      start: T.RIVAL_END,
      end: T.HUMIL_END,
      compass: "SOUTH_WEST",
      sfxDo: "whoosh",
      sfxGain: 0.20,
      evaluate: (u, _lt, _t, st) => {
        const k = CURVES.smooth(u);
        const h = st.hero.pos;
        return makeCamState({
          pos: [h[0] + mix(-24, 18, k), mix(11.5, 16.5, k), h[2] + mix(24, 34, k)],
          target: [h[0] + mix(2, -4, k), mix(9.0, 10.5, k), h[2] - mix(2, 10, k)],
          focalMm: mix(38, 32, k),
          rollDeg: mix(1.5, -2.5, k),
          ap: 0.08,
          focusPoint: [h[0], 10.0, h[2]],
        });
      },
    },
    // B5A (16.60 - 19.06): Mocker #1 pointing mockingly ("حتى أضعف الوحوش لم يقبل بك!")
    {
      id: "b5a_mocker1",
      start: T.HUMIL_END,
      end: T.MOCKER1_END,
      compass: "WEST",
      evaluate: (u) => {
        const k = CURVES.smooth(u);
        return makeCamState({
          pos: [mix(-6.5, -13.0, k), mix(9.2, 11.4, k), mix(37.5, 31.5, k)],
          target: [-22, 10.2, 26],
          focalMm: mix(44, 58, k),
          rollDeg: mix(3.0, 5.2, k),
          ap: 0.14,
          focusPoint: [-22, 10.5, 26],
        });
      },
    },
    // B5B (19.06 - 21.34): Mocker #2 laughing disdainfully ("لا مكان لفاشل بين الفرسان!")
    {
      id: "b5b_mocker2",
      start: T.MOCKER1_END,
      end: T.MOCKER2_END,
      compass: "EAST",
      evaluate: (u) => {
        const k = CURVES.cut_the_curve(u);
        return makeCamState({
          pos: [mix(7, 11, k), mix(9.8, 11.5, k), mix(38, 34, k)],
          target: [22, 10.3, 28],
          focalMm: mix(48, 56, k),
          rollDeg: mix(-3.5, -5.0, k),
          ap: 0.14,
          focusPoint: [22, 10.5, 28],
        });
      },
    },
    // B6 (21.34 - 25.80): FAR HIGH AERIAL BIRD'S-EYE SHOT ABOVE THE COLOSSEUM — Floor Cracks, Splits & Monster Eyes Appear!
    {
      id: "b6_aerial_split",
      start: T.MOCKER2_END,
      end: T.SPLIT_END,
      compass: "TOP_DOWN",
      sfxDo: "whoosh",
      sfxGain: 0.28,
      evaluate: (u, _lt, t) => {
        const k = CURVES.in_out_cubic(u);
        const quake = ss(22.6, 25.6, t) * 1.65;
        const qx = sin(t * 58) * quake;
        const qz = cos(t * 49) * quake;
        // High bird's-eye far above the massive Colosseum descending straight over the widening split & glowing blue eyes!
        return makeCamState({
          pos: [mix(-18, 4, k) + qx, mix(152, 92, k), mix(64, 24, k) + qz],
          target: [qx * 0.5, mix(0, -12, ss(23.5, 25.4, t)), mix(6, 2, k) + qz * 0.5],
          focalMm: mix(26, 36, k),
          rollDeg: mix(-3.0, 4.0, k) + sin(t * 40) * quake * 0.4,
          ap: 0.03,
        });
      },
    },
    // B7 (25.80 - 30.10): Wide front tracking sweep across ALL 4 Open-Mouthed Fire Dragons standing on solid stone slab as Black Smoke Extinguishes Flames!
    {
      id: "b7_dragons_extinguish",
      start: T.SPLIT_END,
      end: T.EXTINGUISH_END,
      compass: "NORTH",
      sfxDo: "whoosh",
      sfxGain: 0.25,
      evaluate: (u) => {
        const k = CURVES.linear(u);
        // Sweeping cleanly inside the open Arena floor in front of all 4 Fire Dragons (`x = 28..76, z = -34`, zero pillar occlusion!)
        return makeCamState({
          pos: [mix(16, 66, k), mix(16.5, 14.8, k), mix(26, 22, k)],
          target: [mix(30, 68, k), 10.2, -26],
          focalMm: mix(24, 27, k),
          rollDeg: mix(-2.0, 2.0, k),
          ap: 0.03,
        });
      },
    },
    // B8 (30.10 - 37.44): Elder King on his Grand Arena Royal Throne — FULL head, crown, beard & throne framed cleanly!
    {
      id: "b8_elder_king",
      start: T.EXTINGUISH_END,
      end: T.KING_END,
      compass: "NORTH_WEST",
      sfxDo: "whoosh",
      sfxGain: 0.24,
      evaluate: (u, _lt, t) => {
        const k = CURVES.smooth(u);
        return makeCamState({
          pos: [mix(-16, 14, k), mix(33.5, 36.8, k), mix(-72, -84, k)],
          target: [0, mix(33.8, 35.8, k), -114],
          focalMm: mix(36, 46, k),
          rollDeg: mix(-2.5, 2.0, k) + sin(t * 28) * 0.25,
          ap: 0.07,
          focusPoint: [0, 35.5, -114],
        });
      },
    },
    // B9 (37.44 - 45.64): UNDERGROUND BLACK VAULT — FULL Terrifying Horned Monster King Seated Looking UP in Dark Blue Light!
    {
      id: "b9_vault_pact",
      start: T.KING_END,
      end: T.VAULT_END,
      compass: "SOUTH_WEST",
      sfxDo: "whoosh",
      sfxGain: 0.26,
      evaluate: (u) => {
        const k = CURVES.smooth(u);
        const vy = VAULT_Y;
        const ang = mix(-0.62, 0.56, k);
        const rad = mix(76, 62, k);
        return makeCamState({
          pos: [sin(ang) * rad, vy + mix(48, 38, k), -19.5 + cos(ang) * rad],
          target: [0, vy + mix(41, 43, k), -19.5],
          focalMm: mix(30, 38, k),
          rollDeg: mix(-3.0, 2.8, k),
          ap: 0.05,
          focusPoint: [0, vy + 43, -19.5],
        });
      },
    },
    // B10 (45.64 - 50.80): Darkness Merges into Boy's Right Arm -> Overwhelmed Boy Sits/Kneels on Ground!
    {
      id: "b10_dark_arm_sit",
      start: T.VAULT_END,
      end: T.DARK_ARM_END,
      compass: "EAST",
      sfxDo: "whoosh",
      sfxGain: 0.26,
      evaluate: (u, _lt, t, st) => {
        const k = CURVES.smooth(u);
        const h = st.hero.pos;
        const ang = mix(0.45, 2.15, k);
        const rad = mix(18, 25, k);
        return makeCamState({
          pos: [h[0] + sin(ang) * rad, mix(11.5, 9.2, k) + sin(t * 22) * 0.18, h[2] + cos(ang) * rad],
          target: [h[0], mix(9.0, 6.2, ss(47.8, 49.5, t)), h[2]],
          focalMm: mix(44, 36, k),
          rollDeg: mix(2.5, -4.5, k),
          ap: 0.06,
          focusPoint: [h[0], 7.5, h[2]],
        });
      },
    },
    // B11A (50.80 - 53.94): MAJESTIC DISTANT SKY SHOT -> Sweeping Straight Onto the Colossal Lightning Dragon's Fierce Horned Face!
    {
      id: "b11a_sky_dragon_face",
      start: T.DARK_ARM_END,
      end: T.SKY_LAUNCH_END,
      compass: "NORTH",
      sfxDo: "whoosh",
      sfxGain: 0.28,
      evaluate: (u, _lt, _t, st) => {
        const k = CURVES.expo_out(u);
        const dp = st.lDragon.pos;
        // Aim squarely at the Colossal Lightning Dragon's fierce horned head & jaws (`dp[1] + 31`) + Rival right beside it above the 3D storm clouds!
        return makeCamState({
          pos: [mix(-38, 6, k), dp[1] + mix(48, 34, k), dp[2] + mix(128, 64, k)],
          target: [dp[0] + mix(8, 2, k), dp[1] + 31.5, dp[2] + 18],
          focalMm: mix(26, 40, k),
          rollDeg: mix(-3.5, 2.2, k),
          ap: 0.025,
          focusPoint: [dp[0], dp[1] + 31, dp[2] + 20],
        });
      },
    },
    // B11B (53.94 - 58.68): BOLT LAUNCH -> STORM CLOUDS PART -> CAMERA RIDES CLEANLY ABOVE THE LIGHTNING BOLT DOWN TO BOY'S FACE!
    {
      id: "b11b_ride_lightning",
      start: T.SKY_LAUNCH_END,
      end: T.BOLT_RIDE_END,
      compass: "SOUTH",
      sfxDo: "whoosh",
      sfxGain: 0.30,
      evaluate: (u, _lt, t, st) => {
        const k = CURVES.in_out_cubic(u);
        const a = st.dragonMouth;
        const b = [st.hero.pos[0], 11.2, st.hero.pos[2]];
        const ride = mix(0.16, 0.78, k);
        // Clean offset right above & beside the screaming blue lightning bolt so ZERO flare obscures the lens!
        const px = mix(a[0], b[0], ride) + mix(16, 8, k) + sin(t * 40) * 0.4;
        const py = mix(a[1], b[1], ride) + mix(18, 9.5, k) + cos(t * 36) * 0.35;
        const pz = mix(a[2], b[2], ride) + mix(-8, -8, k);
        return makeCamState({
          pos: [px, max(6.5, py), pz],
          target: [b[0], b[1] - 0.5, b[2]],
          focalMm: mix(26, 40, k),
          rollDeg: mix(5.5, -5.0, k),
          ap: 0.03,
          focusPoint: b,
        });
      },
    },
    // B11C (58.68 - 61.48): Monster King Full Horned Roar (58.68-60.15) -> Lightning Rushing Straight Into Boy's Awakening Face!
    {
      id: "b11c_roar_and_face",
      start: T.BOLT_RIDE_END,
      end: T.ROAR_RUSH_END,
      compass: "NORTH_EAST",
      evaluate: (u, _lt, t, st) => {
        if (t < 60.15) {
          const ku = cl((t - T.BOLT_RIDE_END) / (60.15 - T.BOLT_RIDE_END));
          const vy = VAULT_Y;
          return makeCamState({
            pos: [mix(-14, 10, ku) + sin(t * 50) * 0.5, vy + mix(44, 48, ku), 32 - ku * 10],
            target: [0, vy + 46, -19.5],
            focalMm: mix(36, 46, ku),
            rollDeg: mix(-4.5, 4.5, ku),
            ap: 0.05,
          });
        }
        const ku = cl((t - 60.15) / (T.ROAR_RUSH_END - 60.15));
        const h = st.hero.pos;
        return makeCamState({
          pos: [h[0] + mix(8, 3.2, ku), mix(16.5, 11.4, ku), h[2] - mix(24, 12.0, ku)],
          target: [h[0], 11.2, h[2]],
          focalMm: mix(36, 52, ku),
          rollDeg: mix(4.0, -2.0, ku),
          ap: 0.07,
          focusPoint: [h[0], 11.2, h[2]],
        });
      },
    },
    // B12 (61.48 - 64.04): HERO'S HAND ABSORBS THE ENTIRE LIGHTNING BOLT (Clean framing — Face & Palm crisp, ZERO blowout!)
    {
      id: "b12_absorb_hand",
      start: T.ROAR_RUSH_END,
      end: T.ABSORB_END,
      compass: "SOUTH_EAST",
      sfxDo: "whoosh",
      sfxGain: 0.24,
      evaluate: (u, _lt, t, st) => {
        const k = CURVES.smooth(u);
        const h = st.hero.pos;
        const ang = mix(-0.85, 0.72, k);
        const rad = mix(17.5, 14.0, k);
        return makeCamState({
          pos: [h[0] + sin(ang) * rad, mix(10.5, 13.0, k), h[2] - cos(ang) * rad],
          target: [h[0] + 0.5, 11.4, h[2] - 0.5],
          focalMm: mix(42, 52, k),
          rollDeg: mix(-4.0, 3.5, k),
          ap: 0.07,
          focusPoint: [h[0] + 0.5, 11.4, h[2] - 0.5],
        });
      },
    },
    // B13 (64.04 - 68.02): THE ICONIC 0.5x ULTRA-WIDE GROUND SHOT!
    // Boy firmly on solid stone floor (`[-28, 0, 48]`), Camera ON THE GROUND (`y = 2.0`), 0.5x lens, HUGE Arena & FAR Sky Rival!
    {
      id: "b13_counter_05x",
      start: T.ABSORB_END,
      end: T.COUNTER_END,
      compass: "NORTH",
      sfxDo: "whoosh",
      sfxGain: 0.30,
      evaluate: (u, _lt, t, st) => {
        const k = CURVES.linear(u);
        const h = st.hero.pos; // [-28, 0, 48]
        const blast = t >= T.COUNTER_HIT ? Math.exp(-(t - T.COUNTER_HIT) * 2.8) : 0;
        const shkX = sin(t * 72) * 1.15 * blast;
        const shkY = cos(t * 64) * 0.85 * blast;
        const ang = mix(-1.14, 1.14, k);
        const rad = mix(13.5, 19.0, k);
        return makeCamState({
          pos: [h[0] + sin(ang) * rad + shkX, max(1.8, mix(2.0, 4.8, k) + shkY), h[2] + cos(ang) * rad],
          target: [mix(-18, 12, k) - sin(ang) * 28, mix(10, 98, k), mix(16, -98, k)],
          focalMm: 14.5, // TRUE 0.5x ULTRA-WIDE LENS (~89° vertical FOV!)
          rollDeg: mix(-5.0, 5.2, k) + sin(t * 50) * 2.4 * blast,
          ap: 0.02,
          focusPoint: [h[0], 10.5, h[2]],
          flash: blast > 0.78 ? 0.32 * blast : 0,
        });
      },
    },
    // B14 (68.02 - 72.22): 10x Beam Grazes Past Dragon (68.02-69.75) -> Arena Collapses & Dragon Kneels on Solid Ground in Terror!
    {
      id: "b14_graze_kneel",
      start: T.COUNTER_END,
      end: T.KNEEL_END,
      compass: "WEST",
      sfxDo: "whoosh",
      sfxGain: 0.28,
      evaluate: (u, _lt, t, st) => {
        if (t < T.GRAZE_END) {
          const ku = cl((t - T.COUNTER_END) / (T.GRAZE_END - T.COUNTER_END));
          const dp = st.lDragon.pos;
          return makeCamState({
            pos: [dp[0] + mix(-72, -46, ku), dp[1] + mix(18, 28, ku), dp[2] + mix(82, 58, ku)],
            target: [dp[0] - 8, dp[1] + 8, dp[2]],
            focalMm: mix(28, 34, ku),
            rollDeg: mix(6.0, -5.0, ku),
            ap: 0.04,
          });
        }
        const ku = cl((t - T.GRAZE_END) / (T.KNEEL_END - T.GRAZE_END));
        const dp = st.lDragon.pos;
        return makeCamState({
          pos: [dp[0] + mix(-62, -38, ku), mix(28, 13.5, ku), dp[2] + mix(64, 46, ku)],
          target: [dp[0], mix(16, 8.5, ku), dp[2]],
          focalMm: mix(28, 36, ku),
          rollDeg: mix(-3.0, 2.0, ku),
          ap: 0.05,
          focusPoint: dp,
        });
      },
    },
    // B15A (72.22 - 76.55): Confident Push-In on the Hero Boy's Face!
    {
      id: "b15a_hero_face",
      start: T.KNEEL_END,
      end: T.FACE_END,
      compass: "SOUTH",
      evaluate: (u, _lt, _t, st) => {
        const k = CURVES.smooth(u);
        const h = st.hero.pos;
        return makeCamState({
          pos: [h[0] + mix(-5.5, 4.2, k), mix(11.4, 12.0, k), h[2] - mix(15.5, 11.2, k)],
          target: [h[0], 11.3, h[2]],
          focalMm: mix(44, 56, k),
          rollDeg: mix(-1.8, 1.8, k),
          ap: 0.08,
          focusPoint: [h[0], 11.4, h[2]],
        });
      },
    },
    // B15B (76.55 - 79.10): "أنها هربت" — Wide panoramic sweep across ALL terrified beasts cowering on solid Arena slabs!
    {
      id: "b15b_beasts_scared",
      start: T.FACE_END,
      end: T.SCARED_END,
      compass: "SOUTH_WEST",
      sfxDo: "whoosh",
      sfxGain: 0.22,
      evaluate: (u) => {
        const k = CURVES.cut_the_curve(u);
        return makeCamState({
          pos: [mix(-66, 56, k), mix(24.0, 15.5, k), mix(56, 38, k)],
          target: [mix(-42, 42, k), 6.5, -16],
          focalMm: mix(28, 34, k),
          rollDeg: mix(2.5, -2.5, k),
          ap: 0.05,
        });
      },
    },
    // B16 (79.10 - 82.80): "لأن ملكها كان يختارني!" — CAMERA DIVES STRAIGHT DOWN UNDERGROUND TO MONSTER KING ON HIS DARK OBSIDIAN THRONE!
    {
      id: "b16_dive_throne",
      start: T.SCARED_END,
      end: DURATION,
      compass: "UNDERGROUND_NORTH",
      sfxDo: "whoosh",
      sfxGain: 0.28,
      evaluate: (u) => {
        const k = CURVES.in_out_cubic(u);
        const vy = VAULT_Y;
        const yPos = u < 0.42
          ? mix(14.0, vy + 52.0, CURVES.in_out_cubic(u / 0.42))
          : mix(vy + 52.0, vy + 36.0, CURVES.out_cubic((u - 0.42) / 0.58));
        const zPos = u < 0.42
          ? mix(18.0, 34.0, u / 0.42)
          : mix(34.0, 62.0, CURVES.out_cubic((u - 0.42) / 0.58));
        const xPos = mix(5.0, -6.0, k);
        const tgtY = mix(-22.0, vy + 39.0, CURVES.out_cubic(u));
        return makeCamState({
          pos: [xPos, yPos, zPos],
          target: [0, tgtY, -19.5],
          focalMm: mix(26, 36, k),
          rollDeg: mix(-4.5, 0.0, k),
          ap: 0.05,
          focusPoint: [0, vy + 40.0, -19.5],
        });
      },
    },
  ]);
}
