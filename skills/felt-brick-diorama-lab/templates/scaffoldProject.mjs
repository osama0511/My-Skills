#!/usr/bin/env node
/**
 * scaffoldProject.mjs — Turnkey V7.2 Universal Studio Engine Project Scaffolder
 *
 * Scaffolds a 100% runnable manifest-driven Three.js + Speech-First Arabic/English AV Sync project:
 *   - BOM-free `package.json` with turnkey npm scripts (`prepare-voice`, `render:draft`, `render:master`,
 *     `mix`, `captions`, `preflight`, `verify`)
 *   - Direct canonical `node_modules` junction (ALWAYS resolves `fs.realpathSync()` first — NEVER chains junctions!)
 *   - Clean `index.html` with inline SVG favicon + `/src/main.js`
 *   - All core V6.0–V7.2 engine libs + `speechDirector.js` + pipeline CLIs (`prepareVoice.mjs`,
 *     `studioRender.mjs`, `studioAudio.mjs`, `studioCaptions.mjs`, `preflightGate.mjs`, `verifyFinalVideo.mjs`)
 *   - Working starter `src/main.js` exposing full `window.__STUDIO__` (`seek`, `getMeta`, `runAudit`)
 *
 * Usage:
 *   node scaffoldProject.mjs <targetDir> [--name <slug>] [--preset universal|avenue] [--node-modules <dir>] [--no-junction]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const opts = {
    target: null,
    name: null,
    preset: 'universal',
    nodeModules: null,
    noJunction: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => (i + 1 < argv.length ? argv[++i] : '');
    if (a === '--name' || a === '-n') opts.name = next();
    else if (a.startsWith('--name=')) opts.name = a.slice(7);
    else if (a === '--preset' || a === '--starter') opts.preset = next();
    else if (a.startsWith('--preset=')) opts.preset = a.slice(9);
    else if (a.startsWith('--starter=')) opts.preset = a.slice(10);
    else if (a === '--node-modules') opts.nodeModules = next();
    else if (a.startsWith('--node-modules=')) opts.nodeModules = a.slice(15);
    else if (a === '--no-junction') opts.noJunction = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else if (!a.startsWith('--') && !opts.target) opts.target = a;
  }
  return opts;
}

function hasRequiredPackages(nmDir) {
  return (
    fs.existsSync(path.join(nmDir, 'three')) &&
    fs.existsSync(path.join(nmDir, 'vite')) &&
    fs.existsSync(path.join(nmDir, 'playwright-core'))
  );
}

/**
 * Finds an existing valid `node_modules` directory and resolves its canonical real path via
 * `fs.realpathSync()` so we NEVER create a junction pointing to another junction!
 */
function findCanonicalNodeModules(targetDir, explicitPath) {
  const parentDir = path.dirname(targetDir);
  const candidates = [
    explicitPath ? path.resolve(explicitPath) : null,
    process.env.STUDIO_NODE_MODULES ? path.resolve(process.env.STUDIO_NODE_MODULES) : null,
    path.join(parentDir, 'sami-thousand-words-v5', 'node_modules'),
    path.join(parentDir, 'sami-thousand-words', 'node_modules'),
    'd:\\ai-vid\\My-NEW-Style\\sami-thousand-words-v5\\node_modules',
    'd:\\ai-vid\\My-NEW-Style\\sami-thousand-words\\node_modules',
  ].filter(Boolean);

  // Also scan direct sibling directories of targetDir for a real node_modules with three+vite+playwright-core
  if (fs.existsSync(parentDir)) {
    try {
      for (const ent of fs.readdirSync(parentDir, { withFileTypes: true })) {
        if (!ent.isDirectory()) continue;
        const cand = path.join(parentDir, ent.name, 'node_modules');
        if (cand !== path.join(targetDir, 'node_modules')) candidates.push(cand);
      }
    } catch {
      // ignore unreadable parent
    }
  }

  const seen = new Set();
  for (const cand of candidates) {
    if (!fs.existsSync(cand)) continue;
    let real;
    try {
      real = fs.realpathSync(cand);
    } catch {
      continue;
    }
    const key = real.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (hasRequiredPackages(real)) return real;
  }
  return null;
}

function createCanonicalNodeModulesJunction(targetDir, explicitPath) {
  const dst = path.join(targetDir, 'node_modules');
  if (fs.existsSync(dst)) {
    try {
      const real = fs.realpathSync(dst);
      return { status: 'existing', target: real };
    } catch {
      // broken symlink/junction -> remove and recreate cleanly
      fs.rmSync(dst, { recursive: true, force: true });
    }
  }
  const canonical = findCanonicalNodeModules(targetDir, explicitPath);
  if (!canonical) return { status: 'skipped', target: null };
  const type = process.platform === 'win32' ? 'junction' : 'dir';
  fs.symlinkSync(canonical, dst, type);
  return { status: 'linked', target: canonical };
}

function makeStarterMainJs(slug) {
  return `/**
 * src/main.js — Turnkey V7.2 Universal Studio Starter Scene (${slug})
 *
 * Exposes the standard \`window.__STUDIO__\` contract consumed by \`scripts/studioRender.mjs\`:
 *   - \`seek(t)\`     : deterministic frame render at time \`t\` (seconds)
 *   - \`getMeta()\`   : \`{ duration, fps, width, height, cuts, proofTimes }\`
 *   - \`runAudit()\`  : sightline + camera clearance audit
 */

import * as THREE from 'three';
import { createStudioShell } from './lib/studioShell.js';
import {
  createBiomeWorld,
  createGroundedTerrainMesh,
  buildForestSteppingStones,
  buildForestFernsAndGrass,
  createForestFirefliesAtmos,
} from './lib/universalBiomeKit.js';
import {
  createViralCameraDirector,
  makeCamState,
  runSightlineAudit,
  lerp,
  easeOutExpo,
  easeOutBack,
} from './lib/cameraDirectorUniversal.js';
import {
  applyPoisedLookAt,
  applySubtleBreathScale,
  createPendulumLantern,
} from './lib/actingDirectorUniversal.js';
import { createPlushFeltPuppet } from './lib/plushFeltPuppet3D.js';
import { createBaseRigState, evaluatePathWalk, applyAutoLife } from './lib/plushAnimator.js';
import {
  createSpeechDirector,
  applySpeechToRig,
  snapBeatTimesToPauses,
} from './lib/speechDirector.js';

const params = new URLSearchParams(window.location.search);
const PROFILE_ID = params.get('profile') || 'draft_1080p30';
const LOW_MEM = params.get('lowMem') === '1';

// Optional speech timeline (auto-loaded if \`qa/voiceTimeline.json\` exists)
async function loadOptionalTimeline() {
  try {
    const resp = await fetch('/qa/voiceTimeline.json');
    if (resp.ok) return await resp.json();
  } catch {
    // Fallback to clean synthetic demo timeline
  }
  return {
    version: 1,
    language: 'ar',
    totalDuration: 6.0,
    words: [
      { word: 'في', start: 0.25, end: 0.50 },
      { word: 'ليلة', start: 0.54, end: 0.96 },
      { word: 'هادئة', start: 1.00, end: 1.48 },
      { word: 'بدأ', start: 1.85, end: 2.22 },
      { word: 'المغامر', start: 2.26, end: 2.86 },
      { word: 'رحلته', start: 3.22, end: 3.85 },
      { word: 'نحو', start: 3.92, end: 4.30 },
      { word: 'النور', start: 4.36, end: 5.15 },
    ],
    pauses: [
      [1.48, 1.85, 0.37],
      [2.86, 3.22, 0.36],
      [5.15, 6.00, 0.85],
    ],
  };
}

async function boot() {
  const voiceTimeline = await loadOptionalTimeline();
  const DURATION = Math.max(4.5, Number(voiceTimeline.totalDuration || 6.0));

  const shell = createStudioShell({
    profileId: PROFILE_ID,
    mood: 'moonlit_sapphire_courtyard',
    goboStyle: 'canopy',
    goboTarget: [0, 0.3, 0],
  });
  const { scene, lighting, mats, ambientLife, W, H, FPS } = shell;

  const world = createBiomeWorld({
    groundFn: (x, z) => Math.sin(x * 0.14) * Math.cos(z * 0.12) * 0.16,
    pathCenterXFn: (z) => Math.sin(z * 0.12) * 0.9,
    pathHalfWidth: 2.2,
  });

  scene.add(createGroundedTerrainMesh(world, { segsX: LOW_MEM ? 56 : 96, segsZ: LOW_MEM ? 56 : 96 }));
  scene.add(buildForestSteppingStones(world, mats, { zStart: 8, zEnd: -10 }));
  scene.add(buildForestFernsAndGrass(world, { count: LOW_MEM ? 160 : 320, zMin: -16, zMax: 12 }));
  const fireflies = createForestFirefliesAtmos(lighting.atmosScene, world, { count: LOW_MEM ? 24 : 48 });

  const hero = createPlushFeltPuppet({
    archetype: 'harbor_sailor',
    name: 'Hero',
    hasScarf: true,
    scale: 0.62,
  });
  scene.add(hero.root);

  const lantern = createPendulumLantern(mats, { scale: 0.78, lightIntensity: 3.8 });
  hero.attachProp('R', lantern.root);

  const walkWaypoints = [
    { t: 0.0, x: world.pathCenterX(3.8), z: 3.8 },
    { t: DURATION * 0.55, x: world.pathCenterX(0.4), z: 0.4 },
    { t: DURATION, x: world.pathCenterX(-1.4), z: -1.4, stop: true },
  ];

  // Fast viral 1.5s beats automatically snapped to spoken pauses!
  const rawBeats = [
    {
      id: 'b1_establish',
      start: 0.0,
      end: +(DURATION * 0.28).toFixed(3),
      compass: 'SOUTH',
      evaluate(u, _lt, _t, { heroPos }) {
        const e = easeOutExpo(u);
        return makeCamState({
          pos: [heroPos.x + lerp(3.4, 2.2, e), heroPos.y + lerp(2.2, 1.85, e), heroPos.z + lerp(5.2, 3.8, e)],
          target: [heroPos.x, heroPos.y + 1.05, heroPos.z],
          focalMm: lerp(34, 42, e),
          rollDeg: lerp(-3.0, 0.5, e),
        });
      },
    },
    {
      id: 'b2_closeup',
      start: +(DURATION * 0.28).toFixed(3),
      end: +(DURATION * 0.55).toFixed(3),
      compass: 'EAST',
      whipDir: [-1, 0],
      evaluate(u, _lt, _t, { heroPos }) {
        const e = easeOutBack(u);
        return makeCamState({
          pos: [heroPos.x - lerp(2.6, 1.7, e), heroPos.y + 1.38, heroPos.z + lerp(2.9, 2.2, e)],
          target: [heroPos.x, heroPos.y + 1.15, heroPos.z],
          focalMm: lerp(50, 62, e),
          rollDeg: lerp(4.0, -1.0, e),
        });
      },
    },
    {
      id: 'b3_low_hero',
      start: +(DURATION * 0.55).toFixed(3),
      end: +(DURATION * 0.78).toFixed(3),
      compass: 'WEST',
      whipDir: [1, 0],
      evaluate(u, _lt, _t, { heroPos }) {
        const e = easeOutExpo(u);
        return makeCamState({
          pos: [heroPos.x + lerp(2.1, 1.4, e), heroPos.y + 0.95, heroPos.z + lerp(2.4, 3.1, e)],
          target: [heroPos.x, heroPos.y + 1.18, heroPos.z],
          focalMm: lerp(44, 52, e),
          rollDeg: lerp(-3.5, 1.5, e),
        });
      },
    },
    {
      id: 'b4_pull_reveal',
      start: +(DURATION * 0.78).toFixed(3),
      end: DURATION,
      compass: 'NORTH',
      whipDir: [0, -1],
      evaluate(u, _lt, _t, { heroPos }) {
        const e = easeOutExpo(u);
        return makeCamState({
          pos: [heroPos.x + lerp(-1.2, 0.8, e), heroPos.y + lerp(1.6, 2.5, e), heroPos.z + lerp(3.0, 5.4, e)],
          target: [heroPos.x, heroPos.y + 1.12, heroPos.z],
          focalMm: lerp(46, 36, e),
          rollDeg: lerp(2.5, 0.0, e),
        });
      },
    },
  ];

  const beats = snapBeatTimesToPauses(rawBeats, voiceTimeline, { maxShift: 0.35 });
  const camDirector = createViralCameraDirector(beats);
  const speechDirector = createSpeechDirector(voiceTimeline);

  function evaluateFrame(t) {
    const walk = evaluatePathWalk(walkWaypoints, t, {
      getFloorY: (x, z) => world.getGroundY(x, z),
      armSwingR: false,
    });
    hero.root.position.copy(walk.pos);
    hero.root.rotation.y = walk.yaw;

    let rig = createBaseRigState({ rShX: -0.92, rShY: -0.14, rShZ: 0.38, rElbX: -0.38, rWristX: 1.35 });
    rig = walk.applyWalkToRig(rig);

    const speech = speechDirector.evaluate(t);
    const expr = { base: 'WarmTalk' };
    applySpeechToRig(rig, speech, { emotion: 'WarmTalk', intensity: 1.0, expr });

    const camState = camDirector.evaluate(t, { heroPos: walk.pos });
    applyPoisedLookAt(rig, walk.pos, walk.yaw, () => camState.pos, t, { blend: 0.55 });
    const lived = applyAutoLife(rig, expr, t, { seed: 7, walkBlend: walk.walkBlend });

    hero.applyRigState(lived.rig, { floorY: walk.pos.y });
    hero.composeExpression(lived.expr, t);
    applySubtleBreathScale(hero, t);
    hero.root.updateMatrixWorld(true);
    lantern.updatePendulum(t, {
      actorYaw: walk.yaw,
      swingFwd: Math.sin(walk.stridePhase) * 0.14 * walk.walkBlend,
      swingSide: Math.cos(t * 1.8) * 0.04,
    });

    shell.applyCameraAndPost(camState, t);
    fireflies.update(t, shell.camera);
    ambientLife.update(t);
    return { camState, walk, speech };
  }

  function seek(t) {
    evaluateFrame(t);
    shell.renderFrame();
  }

  function getMeta() {
    return {
      duration: DURATION,
      fps: FPS,
      width: W,
      height: H,
      cuts: beats.map((b) => ({ id: b.id, start: b.start, end: b.end })),
      proofTimes: beats.map((b) => +((b.start + b.end) * 0.5).toFixed(3)),
    };
  }

  function runAudit() {
    const sightlineAudit = runSightlineAudit(evaluateFrame, world, { duration: DURATION, fps: 15 });
    return {
      passed: sightlineAudit.passed,
      allPassed: sightlineAudit.passed,
      totalErrors: sightlineAudit.totalViolations,
      sightlineAudit,
    };
  }

  window.__STUDIO__ = { seek, getMeta, runAudit };
  window.seekTo = seek;
  seek(0);
}

boot().catch((err) => {
  window.__STUDIO_ERROR__ = String(err?.stack || err);
  console.error(err);
});
`;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || !opts.target) {
    console.error(
      'Usage: node scaffoldProject.mjs <targetDir> [--name <slug>] [--preset universal|avenue] [--node-modules <dir>] [--no-junction]'
    );
    process.exit(opts.help ? 0 : 1);
  }

  const TARGET = path.resolve(opts.target);
  const preset = opts.preset === 'avenue' ? 'avenue' : 'universal';
  const slug = (opts.name || path.basename(TARGET))
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'studio-short';

  const SRC_DIR = path.join(TARGET, 'src');
  const LIB_DIR = path.join(SRC_DIR, 'lib');
  const SCRIPTS_DIR = path.join(TARGET, 'scripts');
  const ASSETS_DIR = path.join(TARGET, 'assets');
  const VOICE_DIR = path.join(ASSETS_DIR, 'voice');
  const OUT_DIR = path.join(TARGET, 'out');
  const QA_DIR = path.join(TARGET, 'qa');

  for (const d of [TARGET, SRC_DIR, LIB_DIR, SCRIPTS_DIR, ASSETS_DIR, VOICE_DIR, OUT_DIR, QA_DIR]) {
    fs.mkdirSync(d, { recursive: true });
  }

  // Copy ALL core engine libs + speechDirector + optional sibling 10WH modules (guarded with existsSync!)
  const LIB_FILES = [
    // V7.1/V7.2 Universal Studio Engine Pillars
    'studioShell.js',
    'universalBiomeKit.js',
    'cameraDirectorUniversal.js',
    'actingDirectorUniversal.js',
    'speechDirector.js',
    'auditSceneRuntime.js',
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
    // Optional sibling 10WH modules (copied automatically when present!)
    'directorDSL.js',
    'biomePresets.js',
    'cameraPresets.js',
    'propFactory.js',
    'assetRegistry.js',
    'storyCompiler.js',
  ];

  let copiedLibs = 0;
  for (const f of LIB_FILES) {
    const src = path.join(__dirname, f);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(LIB_DIR, f));
      copiedLibs++;
    }
  }

  // Optional `--preset avenue` copies the city avenue reference modules
  if (preset === 'avenue') {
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
  } else {
    // Generate clean working starter `src/main.js` exposing `window.__STUDIO__` (never overwrite existing!)
    const mainJsPath = path.join(SRC_DIR, 'main.js');
    if (!fs.existsSync(mainJsPath)) {
      fs.writeFileSync(mainJsPath, makeStarterMainJs(slug), 'utf8');
    }
  }

  // Copy ALL turnkey pipeline CLIs + compliance gates + SFX generators into `scripts/` (guarded with existsSync!)
  const SCRIPT_FILES = [
    'prepareVoice.mjs',
    'studioRender.mjs',
    'studioAudio.mjs',
    'studioCaptions.mjs',
    'preflightGate.mjs',
    'verifyFinalVideo.mjs',
    'generateElevenLabsSfx.mjs',
    'generateV65ObjectSfx.mjs',
  ];
  if (preset === 'avenue') SCRIPT_FILES.push('renderV63AvenueDemo.mjs');

  let copiedScripts = 0;
  for (const sf of SCRIPT_FILES) {
    const src = path.join(__dirname, sf);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(SCRIPTS_DIR, sf));
      copiedScripts++;
    }
  }

  // Copy PRODUCTION_CHECKPOINT.md (NEVER overwrite if already present!)
  const cpSrc = path.join(__dirname, 'PRODUCTION_CHECKPOINT.template.md');
  const cpDst = path.join(TARGET, 'PRODUCTION_CHECKPOINT.md');
  if (fs.existsSync(cpSrc) && !fs.existsSync(cpDst)) {
    fs.copyFileSync(cpSrc, cpDst);
  }

  // Starter empty SFX manifest (never overwrite existing!)
  const sfxManifestDst = path.join(ASSETS_DIR, 'sfx_manifest.json');
  if (!fs.existsSync(sfxManifestDst)) {
    fs.writeFileSync(sfxManifestDst, JSON.stringify([], null, 2) + '\n', 'utf8');
  }

  // BOM-free UTF-8 package.json with full turnkey scripts (`ERR-64`)
  const pkgDst = path.join(TARGET, 'package.json');
  if (!fs.existsSync(pkgDst)) {
    const pkg = {
      name: slug,
      private: true,
      type: 'module',
      scripts: {
        dev: 'vite',
        'prepare-voice':
          'node scripts/prepareVoice.mjs --input assets/voice --out qa/voiceTimeline.json --merged-audio out/narration_full.wav',
        'render:draft':
          'node scripts/studioRender.mjs --entry index.html --out out/draft_1080p30.mp4 --profile draft --proof-sheet qa/proof_sheet.png --audit-out qa/math_audit.json --shots-out qa/shots.json',
        'render:master':
          'node scripts/studioRender.mjs --entry index.html --out out/master_2k60.mp4 --profile master --proof-sheet qa/proof_sheet_2k.png --audit-out qa/math_audit.json --shots-out qa/shots.json',
        mix:
          'node scripts/studioAudio.mjs --vo out/narration_full.wav --sfx assets/sfx_manifest.json --out out/master_audio.wav --video out/draft_1080p30.mp4 --mux-out out/final_muxed.mp4',
        captions:
          'node scripts/studioCaptions.mjs --timeline qa/voiceTimeline.json --video out/final_muxed.mp4 --out out/final_captioned.mp4',
        preflight: 'node scripts/preflightGate.mjs --project . --audit-json qa/math_audit.json',
        verify: 'node scripts/verifyFinalVideo.mjs out/final_captioned.mp4',
        'verify:draft': 'node scripts/verifyFinalVideo.mjs out/draft_1080p30.mp4 --draft',
      },
    };
    fs.writeFileSync(pkgDst, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
  }

  // Clean HTML entry with inline SVG favicon (`ERR-64` zero 404 console error!)
  const htmlName = preset === 'avenue' ? 'v63-demo.html' : 'index.html';
  const entryScript = preset === 'avenue' ? '/src/v63AvenueDemoScene.js' : '/src/main.js';
  const htmlDst = path.join(TARGET, htmlName);
  if (!fs.existsSync(htmlDst)) {
    const svgIcon =
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23101829'/%3E%3Ccircle cx='16' cy='16' r='8' fill='%23ffd84d'/%3E%3C/svg%3E";
    fs.writeFileSync(
      htmlDst,
      `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <link rel="icon" type="image/svg+xml" href="${svgIcon}" />
  <title>${slug} — Universal Studio Scene</title>
  <style>html,body{margin:0;padding:0;overflow:hidden;background:#071326;}</style>
</head>
<body>
  <script type="module" src="${entryScript}"></script>
</body>
</html>
`,
      'utf8'
    );
  }

  // Direct canonical `node_modules` junction (NEVER chains junction -> junction!)
  const junctionInfo = opts.noJunction
    ? { status: 'disabled', target: null }
    : createCanonicalNodeModulesJunction(TARGET, opts.nodeModules);

  console.log(`\n[V7.2 TURNKEY STUDIO SCAFFOLD READY | name=${slug} | preset=${preset}] -> ${TARGET}`);
  console.log(`  - src/lib/     : ${copiedLibs} engine modules (incl. speechDirector.js)`);
  console.log(`  - scripts/     : ${copiedScripts} CLI scripts (prepareVoice, studioRender, studioAudio, studioCaptions, gates)`);
  console.log(`  - entry        : ${htmlName} -> ${entryScript}`);
  console.log(`  - node_modules : ${junctionInfo.status}${junctionInfo.target ? ` -> ${junctionInfo.target}` : ''}`);
  console.log(`  - npm scripts  : prepare-voice, render:draft, render:master, mix, captions, preflight, verify\n`);
}

main();
