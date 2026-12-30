#!/usr/bin/env node
/**
 * generateElevenLabsSfx.mjs — V6.4 Automated ElevenLabs Sound Effects Library Generator
 *
 * Calls ElevenLabs Sound Generation API (`POST https://api.elevenlabs.io/v1/sound-generation`)
 * to generate crisp, studio-grade `.mp3` reaction sound effects for ALL 43 plush expressions
 * (19 original skill expressions + 24 new V6.4 8×3 Low/Mid/High escalation reactions!).
 *
 * Usage:
 *   $env:ELEVENLABS_API_KEY="sk_..."
 *   node generateElevenLabsSfx.mjs                          # Generates ALL 43 SFX (skips existing cached .mp3!)
 *   node generateElevenLabsSfx.mjs --only=AngerHigh,FuwaHigh # Generate specific expressions only
 *   node generateElevenLabsSfx.mjs --out=./sfx/reactions    # Custom output folder
 *   node generateElevenLabsSfx.mjs --force                  # Overwrite cached files
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REACTION_SFX_CATALOG } from './reactionSfxCatalog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_OUT = path.resolve(__dirname, '..', 'assets', 'sfx', 'reactions');

function loadApiKey() {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim();
  if (process.env.XI_API_KEY) return process.env.XI_API_KEY.trim();
  // Check local .env files in CWD and skill root
  for (const p of [
    path.resolve(process.cwd(), '.env'),
    path.resolve(__dirname, '..', '.env'),
  ]) {
    if (fs.existsSync(p)) {
      const txt = fs.readFileSync(p, 'utf8');
      const m = txt.match(/^\s*(?:ELEVENLABS_API_KEY|XI_API_KEY)\s*=\s*["']?([^"'\r\n]+)["']?/m);
      if (m && m[1]) return m[1].trim();
    }
  }
  return null;
}

async function generateOne(apiKey, id, spec, outPath) {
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
      prompt_influence: spec.promptInfluence ?? 0.55,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`ElevenLabs HTTP ${res.status} for ${id}: ${errText.slice(0, 300)}`);
  }

  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(outPath, buf);
  return buf.length;
}

async function main() {
  const args = process.argv.slice(2);
  const outArg = args.find((a) => a.startsWith('--out='))?.split('=')[1];
  const onlyArg = args.find((a) => a.startsWith('--only='))?.split('=')[1];
  const force = args.includes('--force');
  const dryRun = args.includes('--dry-run');

  const outDir = outArg ? path.resolve(outArg) : DEFAULT_OUT;
  fs.mkdirSync(outDir, { recursive: true });

  const allIds = Object.keys(REACTION_SFX_CATALOG);
  const targetIds = onlyArg
    ? onlyArg.split(',').map((s) => s.trim()).filter((id) => REACTION_SFX_CATALOG[id])
    : allIds;

  console.log(`[ElevenLabs SFX] Target expressions: ${targetIds.length}/${allIds.length} -> ${outDir}`);
  if (dryRun) {
    for (const id of targetIds) {
      const s = REACTION_SFX_CATALOG[id];
      console.log(`  - ${id.padEnd(16)} (${s.durationSeconds.toFixed(2)}s): ${s.prompt}`);
    }
    return;
  }

  const apiKey = loadApiKey();
  if (!apiKey) {
    console.error('ERROR: ELEVENLABS_API_KEY not found in environment or .env file.');
    console.error('Set $env:ELEVENLABS_API_KEY="your_key" or create .env with ELEVENLABS_API_KEY=your_key and rerun.');
    process.exit(2);
  }

  const manifest = {};
  let generated = 0;
  let skipped = 0;

  for (let i = 0; i < targetIds.length; i++) {
    const id = targetIds[i];
    const spec = REACTION_SFX_CATALOG[id];
    const outPath = path.join(outDir, `${id}.mp3`);

    if (!force && fs.existsSync(outPath) && fs.statSync(outPath).size > 1024) {
      skipped++;
      manifest[id] = { file: `${id}.mp3`, durationSeconds: spec.durationSeconds, group: spec.group, cached: true };
      continue;
    }

    process.stdout.write(`  [${i + 1}/${targetIds.length}] Generating ${id} (${spec.durationSeconds}s)... `);
    const bytes = await generateOne(apiKey, id, spec, outPath);
    generated++;
    manifest[id] = { file: `${id}.mp3`, bytes, durationSeconds: spec.durationSeconds, group: spec.group, prompt: spec.prompt };
    console.log(`OK (${(bytes / 1024).toFixed(1)} KB)`);

    // Polite rate-limit spacing (350ms)
    if (i < targetIds.length - 1) await new Promise((r) => setTimeout(r, 350));
  }

  const manifestPath = path.join(outDir, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify({ total: targetIds.length, generated, skipped, entries: manifest }, null, 2));
  console.log(`\nDONE: generated=${generated}, cached=${skipped}, manifest -> ${manifestPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
