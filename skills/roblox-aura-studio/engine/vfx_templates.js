// vfx_templates.js — Curated Pure-3D VFX Library for Roblox Aura Studio (V8.6)
// Contains ONLY user-approved, kinetic-speed (ERR-29), diegetic-aura (ERR-28) templates!
// Supports:
//   - Unified factory: `createVfxTemplate("crescent_slash" | "chain_lightning" | "meteor_crater" | "disintegration_ash", opts)`
//   - Forged 3D Hero Sword: `createHeroBlade()`
//   - White-hot preserving recolor on every template: `{ tint: "#00e5ff", tintAmount: 0.9 }`
//   - Automatic ERR-21 floor/dais clearance: `{ floorY: 0.14 }`
//   - Deterministic pure-function-of-time `t` (100% compatible with Hit-Stop `ts` & `render_ws.mjs`!)
import { createHeroBlade } from "./vfx_core.js";
import { createCrescentSlash } from "./vfx_combat.js";
import { createChainLightning, createMeteorCrater, createDisintegrationAsh } from "./vfx_world_magic.js";

export {
  createHeroBlade,
  createCrescentSlash,
  createChainLightning,
  createMeteorCrater,
  createDisintegrationAsh,
};

export const VFX_CONSTRUCTORS = {
  crescent_slash: createCrescentSlash,
  chain_lightning: createChainLightning,
  meteor_crater: createMeteorCrater,
  disintegration_ash: createDisintegrationAsh,
};

export const VFX_CATALOG = [
  {
    id: "crescent_slash",
    name: "Hero Crescent Slash",
    family: "combat",
    mode: "oneshot",
    duration: 0.44,
    hitAt: 0.08,
    defaultPalette: "sapphire-cyan-white",
    sfxHint: { kind: "whoosh", gain: 0.12 },
    useCases: ["horizontal sword cleave", "diagonal X-combo slash", "anime blade wave (pair with createHeroBlade)"],
  },
  {
    id: "chain_lightning",
    name: "Chain Lightning",
    family: "magic",
    mode: "chain",
    duration: 1.35,
    hitAt: 0.05,
    defaultPalette: "electric-cyan-molten",
    sfxHint: { kind: "thunder_snap", gain: 0.12 },
    useCases: ["0.05s snap lightning jump between characters", "tethered electric whip", "multi-target storm arc"],
  },
  {
    id: "meteor_crater",
    name: "Giant Meteor Impact Crater",
    family: "impact",
    mode: "oneshot",
    duration: 2.45,
    hitAt: 0.36,
    defaultPalette: "magma-gold-basalt",
    sfxHint: { kind: "earth_boom", gain: 0.15 },
    useCases: ["high-altitude meteor sky-descent valley impact (pair with X.comet + X.vor + createGoldenShockwave)"],
  },
  {
    id: "disintegration_ash",
    name: "Dragon Ball Disintegration Ash & Palm Clash",
    family: "impact",
    mode: "oneshot",
    duration: 2.10,
    hitAt: 0.0,
    defaultPalette: "pitch-black-electric-cyan",
    sfxHint: { kind: "vaporize", gain: 0.14 },
    useCases: ["Kamehameha beam brace/collapse/white-screen 3D vaporization (pair with gl.js G.uSil.value = 2.0..3.0)"],
  },
];

export function createVfxTemplate(id, opts = {}) {
  const ctor = VFX_CONSTRUCTORS[id];
  if (!ctor) {
    throw new Error(`Unknown VFX template "${id}". Available: ${Object.keys(VFX_CONSTRUCTORS).join(", ")}`);
  }
  return ctor(opts);
}

export function listVfxTemplates(family = null) {
  return family ? VFX_CATALOG.filter((e) => e.family === family) : VFX_CATALOG.slice();
}
