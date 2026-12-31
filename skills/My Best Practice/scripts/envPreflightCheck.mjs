#!/usr/bin/env node
/**
 * envPreflightCheck.mjs — Pure Environment & Graphics Compliance Gate (My Best Practice)
 *
 * Usage:
 *   node scripts/envPreflightCheck.mjs --project <dir> [--biome <desert|forest|village|island|snow|city|canyon|interior|...>]
 *
 * Verifies ZERO-COMPROMISE graphics & biome discipline (pure environment ONLY — zero character/camera checks):
 *  1. Tactile Cinema Pipeline present (`createEnvironmentShell` or `setupTactileLightingV6` + `createTactileMaterialPack`)
 *  2. Zero `THREE.AmbientLight` wash (`ENV-16`)
 *  3. Zero Sphere-Blob trees/bushes/shrubs/flowerboxes (`ENV-06`)
 *  4. Zero multi-zone `root.visible` + `sunLight.color` lighting leaks (`ENV-08`)
 *  5. Zero `applyVerticalAOGradient` calls missing `{ vertexColors: true }` (`ENV-04`)
 *  6. Anti-Copy-Paste Biome Guard (`ENV-18`): blocks importing `coastal-village` / `coastalHarborWorld`
 *     when `--biome` is NOT a coastal/Mediterranean village or harbor!
 */

import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  const args = { project: '.', biome: '' };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--project' && argv[i + 1]) args.project = argv[++i];
    else if (argv[i] === '--biome' && argv[i + 1]) args.biome = argv[++i].toLowerCase();
  }
  return args;
}

function collectJsFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'out' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectJsFiles(full, out);
    else if (/\.(m?js|ts|tsx|jsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const args = parseArgs(process.argv);
const rootDir = path.resolve(args.project);
const files = collectJsFiles(rootDir);

if (files.length === 0) {
  console.error(`[FAIL] No JS/TS source files found under: ${rootDir}`);
  process.exit(1);
}

const errors = [];
const warnings = [];
let hasLighting = false;
let hasMaterials = false;
let hasGrounding = false;

const VILLAGE_BIOMES = new Set(['village', 'coastal', 'harbor', 'town', 'mediterranean', 'coastal-village', '']);

for (const file of files) {
  const rel = path.relative(rootDir, file).replace(/\\/g, '/');
  if (rel.endsWith('envPreflightCheck.mjs')) continue;
  const src = fs.readFileSync(file, 'utf8');
  const isCoreLib = /(^|\/)(core|lib)\/(lightingAndSkyV6|tactileDioramaKit|sculptedTrees3D|oceanAndCoastalKit|environmentShell|ambientLifeV6|universalBiomeKit)\.js$/.test(rel);

  if (/\b(createEnvironmentShell|setupTactileLightingV6)\b/.test(src)) hasLighting = true;
  if (/\b(createTactileMaterialPack|createEnvironmentShell)\b/.test(src)) hasMaterials = true;
  if (/\b(getGroundY|createBiomeWorld|createGroundedTerrainMesh)\b/.test(src)) hasGrounding = true;

  // 1. ENV-16: Zero THREE.AmbientLight
  if (!isCoreLib && /new\s+THREE\.AmbientLight\s*\(/.test(src)) {
    errors.push(`[ENV-16] ${rel}: Found THREE.AmbientLight — banned! Use mood-capped HemisphereLight via setupTactileLightingV6.`);
  }

  // 2. ENV-06: Sphere-blob tree / bush / shrub / hedge / flowerbox check
  if (!isCoreLib) {
    const fnRegex = /function\s+([a-zA-Z0-9_]*(?:Tree|Bush|Shrub|Hedge|Foliage|Cypress|Olive|Pine|Oak|Palm|FlowerBox)[a-zA-Z0-9_]*)\s*\([^)]*\)\s*\{([\s\S]*?)(?=\n(?:export\s+)?function\s|\nconst\s+[A-Z]|$)/g;
    let m;
    while ((m = fnRegex.exec(src)) !== null) {
      const [, fnName, body] = m;
      if (/new\s+THREE\.(?:SphereGeometry|IcosahedronGeometry)\s*\(\s*(?:0\.[3-9]|[1-9])/.test(body)) {
        errors.push(`[ENV-06] ${rel} (${fnName}): Found large Sphere/IcosahedronGeometry inside flora builder — use core/sculptedTrees3D.js instanced 3D foliage!`);
      }
    }
  }

  // 3. ENV-08: Multi-zone lighting leak (toggling root.visible + mutating sunLight.color in same scene)
  if (!isCoreLib && /\.visible\s*=\s*(?:true|false)/.test(src) && /sunLight\.color\.set/.test(src)) {
    errors.push(`[ENV-08] ${rel}: Detected root.visible toggling combined with sunLight.color patching — separate distinct moods/locations into dedicated createEnvironmentShell() scenes!`);
  }

  // 4. ENV-04: applyVerticalAOGradient without vertexColors: true in same file
  if (!isCoreLib && /applyVerticalAOGradient\s*\(/.test(src) && !/vertexColors\s*:\s*true/.test(src)) {
    errors.push(`[ENV-04] ${rel}: Calls applyVerticalAOGradient() without passing { vertexColors: true } to any material.`);
  }

  // 5. ENV-18: Anti-Copy-Paste Biome Guard
  if (args.biome && !VILLAGE_BIOMES.has(args.biome)) {
    if (/reference-biomes\/coastal-village|coastalHarborWorld|buildCoastalHarborWorld/.test(src)) {
      errors.push(`[ENV-18] ${rel}: Target biome is "${args.biome}", yet file imports or references Mediterranean coastal-village assets! Build native "${args.biome}" architecture from core/ + BIOME_PLAYBOOK.md.`);
    }
  }

  // 6. ENV-14: Excessive MeshPhysicalMaterial usage warning
  const physCount = (src.match(/new\s+THREE\.MeshPhysicalMaterial/g) || []).length;
  if (!isCoreLib && physCount > 4) {
    warnings.push(`[ENV-14] ${rel}: Found ${physCount} MeshPhysicalMaterial instantiations (recommended <= 4 to prevent GPU shader compilation stalls).`);
  }
}

if (!hasLighting) {
  errors.push('[ENV-LIGHTING] Project does not initialize createEnvironmentShell() or setupTactileLightingV6().');
}
if (!hasMaterials) {
  errors.push('[ENV-MATERIALS] Project does not initialize createTactileMaterialPack() or createEnvironmentShell().');
}
if (!hasGrounding) {
  warnings.push('[ENV-01] No getGroundY / createBiomeWorld detected — ensure every prop & building foundation is mathematically grounded.');
}

console.log(`=== My Best Practice — Environment Preflight Gate ===`);
console.log(`Project : ${rootDir}`);
console.log(`Biome   : ${args.biome || '(unspecified)'}`);
console.log(`Files   : ${files.length}`);
console.log(`Warnings: ${warnings.length}`);
for (const w of warnings) console.log(`  [WARN] ${w}`);
console.log(`Errors  : ${errors.length}`);
for (const e of errors) console.error(`  [FAIL] ${e}`);

if (errors.length > 0) {
  console.error('\nPREFLIGHT FAILED — resolve all [FAIL] environment errors above before finalizing.');
  process.exit(1);
}

console.log('\nPREFLIGHT PASSED (EXIT 0) — pure environment graphics compliance verified!');
process.exit(0);
