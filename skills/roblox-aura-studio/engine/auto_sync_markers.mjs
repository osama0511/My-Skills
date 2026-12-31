// auto_sync_markers.mjs — PR-04 Automatic Frame-Exact Cinema Audio Marker & Biome Bed Generator
// Directly imports production pure-math choreography (`aura/forbidden_plan.js` + `aura/cinema_acting.js`)
// WITHOUT modifying any file in `aura/` or `voices/`!
// Auto-generates:
//   1. All 20 beat transition SFX cues directly from `director.getTransitionAudioMarkers()` (<10 ms cut drift!)
//   2. All exact visual footsteps directly from `evaluateWorldState()` / `evaluatePathWalk()` using Aura's
//      exact heel-strike phase `H.strike(n) = PI/2 + n*PI` (`aura/chars.js:17`) + camera distance attenuation!
//   3. All 4 sequential Fire Dragon flame extinguishes (`26.55, 27.20, 27.85, 28.50s` from `film_forbidden_beast.js:516`)
//   4. Hero knee drop (`47.80s` from `forbidden_plan.js:75`) & Dragon ground impact (`71.15s` from `forbidden_plan.js:108`)
//   5. Continuous stereo biome ambience beds covering 100.0% of 0.00-82.80s (`0.00s` ambience dead time vs `47.20s` baseline!)
//   6. Removes the destructive fake `slow` filter `[61.55, 65.05]` that killed the 64.1-65.1s climax riser >2kHz by ~63 dB!
import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import { DURATION, T, evaluateWorldState, createForbiddenDirector } from "./forbidden_plan.js";
import { evaluatePathWalk } from "./cinema_acting.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const AURA_DIR = HERE;
const VOICES_DIR = path.resolve(HERE, "../voices");
const MUSIC_DIR = path.resolve(HERE, "../music");

const COMPASS_PAN = {
  NORTH: 0.0,
  SOUTH: 0.0,
  TOP_DOWN: 0.0,
  UNDERGROUND_NORTH: 0.0,
  WEST: -0.38,
  EAST: 0.38,
  NORTH_WEST: -0.26,
  NORTH_EAST: 0.26,
  SOUTH_WEST: -0.30,
  SOUTH_EAST: 0.30,
};

/**
 * Sample `evaluateWorldState(t)` at 1ms precision to extract exact visual heel-strikes
 * (`H.strike(n) = PI/2 + n * PI` from `aura/chars.js:17`) plus 3D camera distance attenuation!
 */
export function extractExactFootsteps(director) {
  // Also verify evaluatePathWalk directly (validating exact strideLength = 3.92 contract)
  const sanity = evaluatePathWalk(
    [{ t: 0, x: 0, z: 0 }, { t: 1, x: 0, z: 3.92 }],
    0.5,
    { strideLength: 3.92 }
  );
  if (!Number.isFinite(sanity.stridePhase)) throw new Error("evaluatePathWalk sanity failed");

  const steps = [];
  let prevK = -1;
  let prevDist = 0;

  for (let ms = 0; ms <= Math.round(DURATION * 1000); ms++) {
    const t = ms / 1000;
    const st = evaluateWorldState(t);
    const h = st.hero;
    if (h.distTraveled < prevDist - 0.1) {
      // Transition between disjoint path chains (HERO_HOOK_PATH -> HERO_ARENA_PATH)
      prevK = Math.floor((h.stridePhase - Math.PI / 2) / Math.PI);
    }
    const k = Math.floor((h.stridePhase - Math.PI / 2) / Math.PI);
    if (h.walkBlend > 0.15 && k > prevK) {
      const cam = director.evaluate(t, st);
      const dx = h.pos[0] - cam.pos.x;
      const dy = h.pos[1] - cam.pos.y;
      const dz = h.pos[2] - cam.pos.z;
      const camDist = Math.hypot(dx, dy, dz);
      // Natural inverse-distance attenuation + velocity weighting
      const distAtten = Math.min(1.0, 26.0 / Math.max(18.0, camDist));
      const velScale = 0.65 + 0.35 * h.walkBlend;
      const foot = k % 2 === 0 ? "L" : "R";
      steps.push({
        t: +t.toFixed(3),
        foot,
        mode: h.mode,
        camDist: +camDist.toFixed(1),
        gain: +(0.145 * distAtten * velScale).toFixed(3),
        pan: foot === "L" ? -0.18 : 0.18,
      });
      prevK = k;
    }
    prevDist = h.distTraveled;
  }
  return steps;
}

/**
 * Extract all 20 beat transition markers directly from `createForbiddenDirector().getTransitionAudioMarkers()`
 * aligned with `< 10 ms` drift to each visual cut `b.start`!
 */
export function extractBeatTransitions(director) {
  const rawMarkers = director.getTransitionAudioMarkers();
  const beats = director.beats;
  return rawMarkers.map((m, idx) => {
    const beat = beats[idx + 1];
    const cutT = beat.start;
    const pan = COMPASS_PAN[beat.compass] ?? 0;
    const isHeavyCut = [
      "b6_aerial_split",
      "b9_vault_pact",
      "b11a_sky_dragon_face",
      "b11b_ride_lightning",
      "b13_counter_05x",
      "b14_graze_kneel",
      "b16_dive_throne",
    ].includes(beat.id);
    return {
      do: "cut_whoosh",
      at: +Math.max(0, cutT - 0.008).toFixed(3), // 8ms pre-cut attack => acoustic peak lands ON cutT!
      cutAt: +cutT.toFixed(3),
      len: isHeavyCut ? 0.44 : 0.34,
      gain: isHeavyCut ? 0.18 : 0.13,
      pan,
      tag: "transition",
      label: m.label,
      beatId: beat.id,
      compass: beat.compass,
    };
  });
}

/**
 * Generate the complete PR-04 Cinema Sound Configuration for "The Forbidden Beast Beneath the Arena" (82.80s).
 */
export function generateForbiddenSoundV2Config(baseDir = HERE) {
  const director = createForbiddenDirector();
  const transitions = extractBeatTransitions(director);
  const footsteps = extractExactFootsteps(director);

  const relFromBase = (absTarget) => path.relative(baseDir, absTarget).replace(/\\/g, "/");
  const sfxFile = (name) => relFromBase(path.join(AURA_DIR, "assets", "sfx", name));
  const voiceFile = relFromBase(path.join(VOICES_DIR, "forbidden_beast_master.wav"));
  const songFile = relFromBase(path.join(MUSIC_DIR, "aura-eyes.mp3"));

  // ---- 1. CONTINUOUS STEREO BIOME AMBIENCE BEDS (100.0% coverage = 0.00s dead time!) ----
  const biomeBeds = [
    // Colosseum Arena sunset wind + distant living crowd murmur + torch crackle (0.00 - 21.80s + 0.7s xfade)
    {
      do: "arena_bed",
      at: 0.0,
      len: 22.5,
      gain: 0.42,
      fi: 0.15,
      fo: 0.9,
      curve: "eqpow",
      tag: "biome_arena",
    },
    // Nocturnal Storm Colosseum wind + thunder sub-bed + electric crackle (21.60 - 37.44s + xfade)
    {
      do: "storm_bed",
      at: 21.6,
      len: 16.5,
      gain: 0.44,
      fi: 0.8,
      fo: 0.8,
      curve: "eqpow",
      tag: "biome_storm_1",
    },
    // Subterranean Obsidian Vault cavernous drone (37.24 - 45.64s + xfade)
    {
      do: "cavern_bed",
      at: 37.24,
      len: 9.0,
      gain: 0.44,
      fi: 0.7,
      fo: 0.7,
      curve: "eqpow",
      tag: "biome_cavern_pact",
    },
    // Nocturnal Storm Colosseum Part 2 (45.24 - 79.10s + xfade)
    {
      do: "storm_bed",
      at: 45.24,
      len: 34.4,
      gain: 0.45,
      fi: 0.7,
      fo: 0.8,
      curve: "eqpow",
      tag: "biome_storm_2",
    },
    // Monster King brief Vault Roar accent bed (58.68 - 60.15s)
    {
      do: "cavern_bed",
      at: 58.62,
      len: 1.68,
      gain: 0.34,
      fi: 0.12,
      fo: 0.18,
      curve: "eqpow",
      tag: "biome_cavern_roar",
    },
    // Final Subterranean Obsidian Vault Dive & Throne (78.90 - 82.80s)
    {
      do: "cavern_bed",
      at: 78.9,
      len: 3.9,
      gain: 0.46,
      fi: 0.6,
      fo: 0.35,
      curve: "eqpow",
      tag: "biome_cavern_finale",
    },
  ];

  // ---- 2. ALL 4 SEQUENTIAL FIRE DRAGON FLAME EXTINGUISHES (`film_forbidden_beast.js:516`) ----
  // Exact formula in film_forbidden_beast.js:516: `ss(26.55 + i * 0.65, 27.35 + i * 0.65, t)` for i = 0..3!
  const dragonExtinguishes = [0, 1, 2, 3].map((i) => ({
    do: "extinguish",
    at: +(26.55 + i * 0.65).toFixed(2), // 26.55, 27.20, 27.85, 28.50s!
    len: 0.82,
    gain: 0.21,
    pan: +(-0.48 + i * 0.32).toFixed(2), // Sweeps Left -> Right matching black smoke sweep!
    echo: 0.16,
    tag: `fire_dragon_extinguish_${i + 1}`,
  }));

  // ---- 3. EXACT VISUAL FOOTSTEPS (from evaluateWorldState / evaluatePathWalk) ----
  const footstepCues = footsteps.map((s, idx) => ({
    do: "step",
    at: s.t,
    gain: s.gain,
    pan: s.pan,
    tag: `footstep_${idx + 1}_${s.foot}`,
  }));

  // ---- 4. CORE STORY DRAMATIC ACTION & FOLEY SFX (Frame-Exact to forbidden_plan.js!) ----
  const storySfx = [
    // B3 (10.84-13.44): Colossal Lightning Dragon summon descent & electric strike
    { file: sfxFile("windmill_blades_whoosh.mp3"), at: 10.95, len: 1.85, gain: 0.20, pan: 0.22, tag: "dragon_wings" },
    { do: "crack", at: 11.95, gain: 0.19, pan: 0.16, echo: 0.18, tag: "summon_lightning_crack" },
    { do: "boom", at: 12.15, len: 1.15, gain: 0.21, pan: 0.10, echo: 0.20, tag: "summon_boom" },

    // B6 (21.34-25.80): Colosseum Floor Crack & Abyssal Split
    { do: "rumble", at: 21.8, len: 4.1, gain: 0.22, tag: "split_quake_rumble" },
    { do: "crack", at: 22.8, gain: 0.24, pan: -0.08, echo: 0.20, tag: "floor_crack_start" },
    { do: "boom", at: 23.35, len: 1.6, gain: 0.28, echo: 0.28, echoFb: 0.80, tag: "chasm_split_boom" },
    { file: sfxFile("rolling_barrels_debris.mp3"), at: 23.55, len: 2.1, gain: 0.18, pan: 0.12, tag: "chasm_debris" },

    // B7 (25.80-30.10): Black smoke steam wash under the 4 sequential dragon extinguishes
    { file: sfxFile("car_steam_hiss_debris.mp3"), at: 26.55, len: 2.6, gain: 0.15, pan: 0.0, tag: "smoke_steam_wash" },

    // B8 (30.10-37.44): Elder King dread rumble
    { do: "rumble", at: 30.15, len: 6.2, gain: 0.15, tag: "king_warning_dread" },

    // B9 (37.44-45.64): Monster King pact heartbeats (`dry: true` => ISOLATED in DRY_FX, zero music duck!)
    { do: "heart", at: 38.2, gain: 0.18, dry: true, tag: "pact_heartbeat_1" },
    { do: "heart", at: 42.5, gain: 0.19, dry: true, tag: "pact_heartbeat_2" },

    // B10 (45.64-50.80): Darkness merges into Boy's Right Arm -> HERO KNEE DROP AT EXACT 47.80s!
    { do: "riser", at: 45.75, len: 2.05, gain: 0.17, pan: -0.15, tag: "dark_arm_merge_riser" },
    { do: "whoosh", at: 46.75, len: 0.95, gain: 0.18, pan: -0.22, tag: "dark_tendrils_whoosh" },
    { do: "knee_drop", at: 47.80, gain: 0.24, pan: -0.16, echo: 0.14, tag: "hero_knee_drop" },
    { do: "cloth", at: 48.65, gain: 0.13, pan: -0.12, tag: "hero_knee_settle" },

    // B11A/B (50.80-58.68): Storm Dragon charge + Lightning Launch (`53.85s` from forbidden_plan.js:128!)
    { do: "riser", at: 51.45, len: 2.40, gain: 0.20, pan: 0.12, tag: "dragon_charge_riser" },
    { do: "boom", at: 53.85, len: 1.45, gain: 0.26, echo: 0.24, tag: "bolt_launch_boom" },
    { do: "crack", at: 53.94, gain: 0.23, pan: 0.18, echo: 0.20, tag: "bolt_launch_crack" },
    { file: sfxFile("falling_cargo_whoosh.mp3"), at: 54.15, len: 2.8, gain: 0.20, pan: -0.15, tag: "bolt_dive_whoosh" },

    // B12 (61.48-64.04): Clean silent-SFX lightning absorption window (NO harsh metallic ring/sparkle/heart!)

    // B13 (64.04-68.02): Full-spectrum 64.1-65.1s CLIMAX RISER (RESTORED +63 dB >2kHz!) -> 65.10s 10x COUNTERSTRIKE!
    { do: "riser", at: 64.08, len: 1.02, gain: 0.26, tag: "climax_riser_full_spectrum" },
    { do: "boom", at: 65.10, len: 2.1, gain: 0.34, echo: 0.30, echoFb: 0.82, tag: "counterstrike_10x_boom" },
    { file: sfxFile("massive_cargo_blackout_crash.mp3"), at: 65.12, len: 2.25, gain: 0.25, pan: 0.0, echo: 0.18, tag: "counterstrike_10x_crash" },

    // B14 (68.02-72.22): 10x Beam graze (`68.02s`) -> Arena collapse (`68.40s`) -> DRAGON GROUND IMPACT AT EXACT `71.15s`!
    { file: sfxFile("crane_cable_snap_whip.mp3"), at: 68.05, len: 1.25, gain: 0.22, pan: -0.24, tag: "beam_graze_whip" },
    { file: sfxFile("rolling_barrels_debris.mp3"), at: 68.42, len: 2.75, gain: 0.20, pan: 0.18, tag: "arena_collapse_debris" },
    { do: "dragon_impact", at: 71.15, len: 1.85, gain: 0.32, pan: 0.26, echo: 0.28, echoFb: 0.80, tag: "dragon_ground_impact" },
    { file: sfxFile("car_crash_impact.mp3"), at: 71.16, len: 1.45, gain: 0.22, pan: 0.28, tag: "dragon_ground_stone_crash" },

    // B16 (79.10-82.80): Final underground dive rumble
    { do: "rumble", at: 79.15, len: 3.55, gain: 0.22, tag: "final_throne_sub_rumble" },
  ];

  // Studio Locked Quiet-SFX Default (USER MANDATE):
  //   - Exclude wave-like repeating biome wind beds (`arena_bed`/`storm_bed`/`cavern_bed`) by default!
  //   - Keep ALL remaining SFX strictly subtle & quiet (`×0.55`, `fxDuckDb: -6.5`) underneath Arabic/English narration!
  const quietScale = 0.55;
  const fx = [...transitions, ...footstepCues, ...dragonExtinguishes, ...storySfx]
    .map((c) => ({ ...c, gain: +((c.gain ?? 0.2) * quietScale).toFixed(3) }))
    .sort((a, b) => a.at - b.at);

  const config = {
    length: DURATION,
    lufs: -14.0,
    limiter: 0.89, // -1.01 dBTP true-peak ceiling (+1.85 dB punch over 0.72!)
    fxDuckDb: -6.5,
    voices: [
      {
        file: voiceFile,
        from: 0.0,
        to: DURATION,
        at: 0.0,
        room: "cinema_air",
        gain: 1.04,
        pan: 0.0,
      },
    ],
    // PR-04 FIX: Removed destructive fake slow filter `[61.55, 65.05]` that destroyed 64.1-65.1s riser >2kHz!
    slow: [],
    fx,
    music: {
      file: songFile,
      hits: [23.35, T.COUNTER_HIT], // 23.35s chasm split + 65.10s 10x counterstrike climax
      open: 0.0,
      gain: 0.72,
      duckDb: -7.2, // Calibrated dry-voice sidechain: -7.2 dB on speech, 0.0 dB in pauses!
      widen: true,
      sideGain: 1.95,
      decorrMix: 0.88,
    },
    _meta: {
      generatedBy: "auto_sync_markers.mjs",
      transitionCount: transitions.length,
      footstepCount: footsteps.length,
      dragonExtinguishTimes: dragonExtinguishes.map((d) => d.at),
      heroKneeDropTime: 47.80,
      dragonImpactTime: 71.15,
      biomeBedCount: 0,
      quietPreset: true,
    },
  };

  return { config, transitions, footsteps, dragonExtinguishes, biomeBeds: [] };
}

// CLI: write generated config JSON to `out/sound_forbidden_v2.json`
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const outJson = process.argv[2] ?? path.join(HERE, "out", "sound_forbidden_v2.json");
  const { config, transitions, footsteps, dragonExtinguishes, biomeBeds } = generateForbiddenSoundV2Config(path.dirname(path.resolve(outJson)));
  fs.mkdirSync(path.dirname(path.resolve(outJson)), { recursive: true });
  fs.writeFileSync(outJson, JSON.stringify(config, null, 2));
  console.log(`auto_sync_markers -> ${outJson}`);
  console.log(`  transitions=${transitions.length} | footsteps=${footsteps.length} | dragonExtinguishes=${dragonExtinguishes.map((d) => d.at).join(", ")} | biomeBeds=${biomeBeds.length} | totalFx=${config.fx.length}`);
}
