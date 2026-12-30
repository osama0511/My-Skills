#!/usr/bin/env node
/**
 * generateV65ObjectSfx.mjs — V6.5 ElevenLabs Object, Vehicle, Accident & Ocean Sound Effects Generator
 * Saves crisp `.mp3` SFX into `felt-brick-diorama-lab/assets/sfx/objects/` + `manifest.json`!
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '..', 'assets', 'sfx', 'objects');
fs.mkdirSync(OUT_DIR, { recursive: true });

export const V65_OBJECT_SFX_CATALOG = [
  // --- VEHICLE & TWO-CAR COLLISION SFX ---
  {
    id: 'car_engine_drive',
    durationSeconds: 4.5,
    promptInfluence: 0.55,
    prompt: 'Classic vintage compact car engine running smoothly and accelerating down an asphalt city street with realistic tire hum, dry cinematic foley, no music',
  },
  {
    id: 'car_horn_double',
    durationSeconds: 0.9,
    promptInfluence: 0.60,
    prompt: 'Urgent double honk of a compact European car horn warning before an intersection, crisp outdoor city street foley, no music',
  },
  {
    id: 'tire_screech_brake',
    durationSeconds: 1.35,
    promptInfluence: 0.65,
    prompt: 'Sharp loud rubber car tires screeching and skidding hard on dry asphalt pavement emergency braking, cinematic action foley, no music',
  },
  {
    id: 'car_crash_impact',
    durationSeconds: 2.2,
    promptInfluence: 0.65,
    prompt: 'Heavy cinematic two car collision crash with loud crunching sheet metal, shattering headlight glass, and metallic hood pop impact, punchy foley, no music',
  },
  {
    id: 'car_steam_hiss_debris',
    durationSeconds: 2.4,
    promptInfluence: 0.55,
    prompt: 'Hot car radiator hissing white steam after a crash while a detached metal hubcap wobbles and spins down to a stop on asphalt, crisp foley, no music',
  },

  // --- HARBOR CRANE CABLE-SNAP, FALLING POV, BLACKOUT & ROLLING DEBRIS SFX ---
  {
    id: 'crane_cable_strain',
    durationSeconds: 2.2,
    promptInfluence: 0.62,
    prompt: 'Heavy industrial crane steel wire cable stretching under extreme weight, taut metallic creaking, groaning iron hook, and individual steel strands pinging and snapping, tense cinematic foley, no music',
  },
  {
    id: 'crane_cable_snap_whip',
    durationSeconds: 1.15,
    promptInfluence: 0.65,
    prompt: 'Sudden violent steel wire cable snapping apart with sharp metallic whip crack and heavy crane pulley springing back with iron clank, crisp foley, no music',
  },
  {
    id: 'falling_cargo_whoosh',
    durationSeconds: 1.85,
    promptInfluence: 0.60,
    prompt: 'Heavy wooden crate whistling and plummeting rapidly downward through the air with accelerating rushing wind doppler whoosh, cinematic anime action foley, no music',
  },
  {
    id: 'massive_cargo_blackout_crash',
    durationSeconds: 2.1,
    promptInfluence: 0.68,
    prompt: 'Massive heavy cargo crates smashing violently onto a wooden harbor pier with shattering timber planks, deep booming impact thud, and comic heavy bonk smash, punchy cinematic foley, no music',
  },
  {
    id: 'rolling_barrels_debris',
    durationSeconds: 3.4,
    promptInfluence: 0.58,
    prompt: 'Hollow wooden barrels and round crates rolling and bumping across wooden pier dock planks with clattering tin cans and settling wood splinters, crisp tactile foley, no music',
  },
  {
    id: 'comic_dizzy_stars',
    durationSeconds: 2.2,
    promptInfluence: 0.55,
    prompt: 'Playful cartoon dizzy ringing chimes and tiny chirping miniature spinning bells hovering softly after a funny bonk, light tactile stop-motion foley, no music',
  },

  // --- GORGEOUS SEA, SAILBOAT & COASTAL WINDMILL SFX ---
  {
    id: 'ocean_waves_shore',
    durationSeconds: 9.0,
    promptInfluence: 0.58,
    prompt: 'Peaceful crisp ocean waves rolling rhythmically onto a sunny coastal harbor pier and sandy cove with sparkling foaming water lap and gentle sea breeze, clean stereo nature foley, no music',
  },
  {
    id: 'sailboat_wood_creak',
    durationSeconds: 3.2,
    promptInfluence: 0.55,
    prompt: 'Small wooden sailboat bobbing gently on ocean waves with warm creaking timber hull, taut canvas sail fluttering in coastal wind, and water lapping against hull, clean foley, no music',
  },
  {
    id: 'coastal_seagulls',
    durationSeconds: 2.6,
    promptInfluence: 0.58,
    prompt: 'Two bright coastal seagulls calling cheerfully over a sunny harbor ocean breeze, clean outdoor maritime ambiance, no music',
  },
  {
    id: 'harbor_buoy_bell',
    durationSeconds: 2.0,
    promptInfluence: 0.60,
    prompt: 'Floating maritime harbor buoy metallic bell clanging softly twice as it rocks on rolling ocean waves, crisp coastal foley, no music',
  },
  {
    id: 'windmill_blades_whoosh',
    durationSeconds: 3.2,
    promptInfluence: 0.55,
    prompt: 'Wooden coastal windmill sails rotating smoothly in fresh sea wind with gentle rhythmic wooden gear hum and soft airy blade whooshes, clean foley, no music',
  },
];

function loadApiKey() {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim();
  if (process.env.XI_API_KEY) return process.env.XI_API_KEY.trim();
  for (const p of [
    path.resolve(process.cwd(), '.env'),
    'd:\\ai-vid\\My-NEW-Style\\.env',
  ]) {
    if (fs.existsSync(p)) {
      const txt = fs.readFileSync(p, 'utf8');
      const m = txt.match(/^\s*(?:ELEVENLABS_API_KEY|XI_API_KEY)\s*=\s*["']?([^"'\r\n]+)["']?/m);
      if (m && m[1]) return m[1].trim();
    }
  }
  return null;
}

async function generateOne(apiKey, spec, outPath) {
  const res = await fetch('https://api.elevenlabs.io/v1/sound-generation', {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      text: spec.prompt,
      duration_seconds: spec.durationSeconds,
      prompt_influence: spec.promptInfluence ?? 0.58,
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`ElevenLabs HTTP ${res.status} for ${spec.id}: ${errText.slice(0, 300)}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(outPath, buf);
  return buf.length;
}

async function main() {
  const apiKey = loadApiKey();
  if (!apiKey) throw new Error('Missing ELEVENLABS_API_KEY in .env or environment');
  const force = process.argv.includes('--force');

  console.log(`[V6.5 ElevenLabs Object SFX] Target: ${V65_OBJECT_SFX_CATALOG.length} sounds -> ${OUT_DIR}`);
  const manifest = {};
  let generated = 0, cached = 0;

  for (let i = 0; i < V65_OBJECT_SFX_CATALOG.length; i++) {
    const spec = V65_OBJECT_SFX_CATALOG[i];
    const outPath = path.join(OUT_DIR, `${spec.id}.mp3`);
    if (fs.existsSync(outPath) && !force) {
      const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
      console.log(`  [${i + 1}/${V65_OBJECT_SFX_CATALOG.length}] Cached ${spec.id} (${kb} KB)`);
      cached++;
    } else {
      process.stdout.write(`  [${i + 1}/${V65_OBJECT_SFX_CATALOG.length}] Generating ${spec.id} (${spec.durationSeconds}s)... `);
      const bytes = await generateOne(apiKey, spec, outPath);
      console.log(`OK (${(bytes / 1024).toFixed(1)} KB)`);
      generated++;
    }
    manifest[spec.id] = {
      file: `${spec.id}.mp3`,
      absPath: outPath,
      durationSeconds: spec.durationSeconds,
      prompt: spec.prompt,
    };
  }

  const manifestPath = path.join(OUT_DIR, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`\nDONE: generated=${generated}, cached=${cached}, manifest -> ${manifestPath}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
