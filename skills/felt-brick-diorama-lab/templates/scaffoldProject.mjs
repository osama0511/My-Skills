#!/usr/bin/env node
/**
 * scaffoldProject.mjs — One-Command V7.1 Universal Studio Engine Initializer!
 *
 * Scaffolds the 4 Biome-Agnostic Universal Studio Pillars (`studioShell.js`, `universalBiomeKit.js`,
 * `cameraDirectorUniversal.js`, `actingDirectorUniversal.js`) + `sculptedTrees3D.js` + V6.4/V6.5 Cast/Physics
 * + Hard CLI Gates (`preflightGate.mjs`, `verifyFinalVideo.mjs`) into ANY new project directory!
 *
 * Usage:
 *   node "C:\Users\sffm2\.gemini\config\skills\felt-brick-diorama-lab\templates\scaffoldProject.mjs" "<target-dir>" [--starter=universal|avenue]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const targetArg = args.find((a) => !a.startsWith('--'));
const starterMode = args.find((a) => a.startsWith('--starter='))?.split('=')[1] || 'universal';

if (!targetArg) {
  console.error('Usage: node scaffoldProject.mjs <target-project-dir> [--starter=universal|avenue]');
  process.exit(1);
}

const TARGET = path.resolve(targetArg);
const SRC_DIR = path.join(TARGET, 'src');
const LIB_DIR = path.join(SRC_DIR, 'lib');
const SCRIPTS_DIR = path.join(TARGET, 'scripts');
const PUBLIC_ANIM_DIR = path.join(TARGET, 'public', 'anim');
const OUT_DIR = path.join(TARGET, 'out');
const QA_DIR = path.join(TARGET, 'qa');

for (const d of [TARGET, SRC_DIR, LIB_DIR, SCRIPTS_DIR, PUBLIC_ANIM_DIR, OUT_DIR, QA_DIR]) {
  fs.mkdirSync(d, { recursive: true });
}

const LIB_FILES = [
  // 4 V7.1/V7.2 Universal Studio Engine Pillars (Biome-Agnostic!)
  'studioShell.js',
  'universalBiomeKit.js',
  'cameraDirectorUniversal.js',
  'actingDirectorUniversal.js',
  'mocapRetargeter.js',
  // Core V6.0–V7.0 Engine Modules
  'tactileDioramaKit.js',
  'lightingAndSkyV6.js',
  'ambientLifeV6.js',
  'sculptedTrees3D.js',
  'plushFeltPuppet3D.js',
  'plushAnimator.js',
  'cameraDirectorV63.js',
  'cameraCheckV63.js',
  'audit-overlap.js',
  'exportProfiles.js',
  'objectPhysics.js',
  'objectPhysicsV65.js',
  'oceanAndCoastalKit.js',
  'interactivePropsV52.js',
  'reactionSfxCatalog.js',
];

for (const f of LIB_FILES) {
  const src = path.join(__dirname, f);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(LIB_DIR, f));
}

// Optional `--starter=avenue` copies the city avenue reference modules; default `universal` leaves `src/` clean for ANY story biome!
if (starterMode === 'avenue') {
  const STARTER_SRC = ['worldContract.js', 'avenueWorld360.js', 'vehiclesAndCast.js', 'v63AvenueDemoScene.js'];
  for (const f of STARTER_SRC) {
    const src = path.join(__dirname, f);
    if (!fs.existsSync(src)) continue;
    let txt = fs.readFileSync(src, 'utf8');
    for (const lf of LIB_FILES) {
      txt = txt.replaceAll(`'./${lf}'`, `'./lib/${lf}'`).replaceAll(`"./${lf}"`, `"./lib/${lf}"`);
    }
    fs.writeFileSync(path.join(SRC_DIR, f), txt, 'utf8');
  }
}

// Copy enforced compliance gates + on-demand mocap fetcher + SFX generators into `scripts/`
const SCRIPT_FILES = ['preflightGate.mjs', 'verifyFinalVideo.mjs', 'fetchMocapClip.mjs', 'generateElevenLabsSfx.mjs', 'generateV65ObjectSfx.mjs'];
if (starterMode === 'avenue') SCRIPT_FILES.push('renderV63AvenueDemo.mjs');
for (const sf of SCRIPT_FILES) {
  const src = path.join(__dirname, sf);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(SCRIPTS_DIR, sf));
}

// Copy bundled CC0 Quaternius UAL1 46-clip mocap library into `public/anim/` (zero download needed!)
const ANIM_SRC_DIR = path.resolve(__dirname, '..', 'assets', 'animations');
for (const af of ['AnimationLibrary_Godot_Standard.gltf', 'AnimationLibrary_Godot_Standard.bin']) {
  const src = path.join(ANIM_SRC_DIR, af);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(PUBLIC_ANIM_DIR, af));
}

// Copy PRODUCTION_CHECKPOINT.md (NEVER overwrite if already present!)
const cpDst = path.join(TARGET, 'PRODUCTION_CHECKPOINT.md');
if (!fs.existsSync(cpDst)) {
  fs.copyFileSync(path.join(__dirname, 'PRODUCTION_CHECKPOINT.template.md'), cpDst);
}

// BOM-free UTF-8 package.json (`ERR-64`)
const pkgDst = path.join(TARGET, 'package.json');
if (!fs.existsSync(pkgDst)) {
  fs.writeFileSync(pkgDst, JSON.stringify({ name: path.basename(TARGET).toLowerCase().replace(/[^a-z0-9-_]/g, '-'), private: true, type: 'module' }, null, 2) + '\n', 'utf8');
}

// Clean HTML entry with inline favicon (`ERR-64` zero 404 console error!)
const htmlName = starterMode === 'avenue' ? 'v63-demo.html' : 'index.html';
const entryScript = starterMode === 'avenue' ? '/src/v63AvenueDemoScene.js' : '/src/mainScene.js';
const htmlDst = path.join(TARGET, htmlName);
if (!fs.existsSync(htmlDst)) {
  fs.writeFileSync(htmlDst, `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <link rel="icon" href="data:," />
  <title>V7.1 Universal Studio Scene</title>
  <style>html,body{margin:0;padding:0;overflow:hidden;background:#071326;}</style>
</head>
<body><script type="module" src="${entryScript}"></script></body>
</html>\n`, 'utf8');
}

console.log(`\n[V7.2 UNIVERSAL STUDIO SCAFFOLD READY | starter=${starterMode}] -> ${TARGET}`);
console.log(`  - src/lib/: ${LIB_FILES.length} modules (4 Universal Pillars + mocapRetargeter.js + sculptedTrees3D)`);
console.log(`  - public/anim/: 46 bundled CC0 Quaternius UAL1 humanoid mocap clips ready!`);
console.log(`  - scripts/: fetchMocapClip.mjs (2,500+ CMU-Mocap CLI), preflightGate.mjs, verifyFinalVideo.mjs, SFX generators`);
console.log(`  - PRODUCTION_CHECKPOINT.md + BOM-free package.json + ${htmlName} initialized!\n`);
