#!/usr/bin/env node
/**
 * preflightGate.mjs — V7.0 Avenue Cinema Standard: Hard Executable Compliance Gate (BLOCKS Render on Violation!)
 *
 * Prevents agents from skipping skill rules, hacking slow beats, using sphere-blob trees,
 * leaking night IBL into interiors, or ignoring failed cameraCheckV63 / audit-overlap gates.
 *
 * Usage:
 *   node scripts/preflightGate.mjs --project . [--audit-json qa/math_audit.json] [--allow-slow-cinematic]
 */

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const projectArg = args.find((a, i) => a === '--project' && args[i + 1]) ? args[args.indexOf('--project') + 1] : '.';
const auditJsonArg = args.find((a, i) => a === '--audit-json' && args[i + 1]) ? args[args.indexOf('--audit-json') + 1] : null;
const allowSlow = args.includes('--allow-slow-cinematic');
const PROJECT_ROOT = path.resolve(projectArg);

const errors = [];
const warnings = [];
const passes = [];

function walkJsFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (['node_modules', 'out', 'dist', '.git', 'qa', 'lib'].includes(ent.name)) continue;
      walkJsFiles(full, out);
    } else if (/\.(js|mjs|ts|tsx)$/.test(ent.name)) {
      out.push(full);
    }
  }
  return out;
}

function readSafe(p) {
  return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
}

console.log(`\n===================================================================`);
console.log(`[V7.0 PREFLIGHT COMPLIANCE GATE] Project: ${PROJECT_ROOT}`);
console.log(`===================================================================\n`);

// -------------------------------------------------------------------------
// 1. CHECKPOINT & SCALE CONTRACT CHECK (`ERR-53`, `ERR-55`)
// -------------------------------------------------------------------------
const cpPath = path.join(PROJECT_ROOT, 'PRODUCTION_CHECKPOINT.md');
const cpText = readSafe(cpPath);
if (!cpText) {
  errors.push('[ERR-CP01] Missing PRODUCTION_CHECKPOINT.md! Copy from templates/PRODUCTION_CHECKPOINT.template.md and fill Section 1.5 Pre-Code Sign-Off.');
} else if (cpText.split('\n').length < 25 || !/ERR-53|Sign-Off|Pre-Code|Scale/i.test(cpText)) {
  errors.push('[ERR-CP02] PRODUCTION_CHECKPOINT.md is incomplete or replaced with a short summary! Must retain Section 1.5 Pre-Code Sign-Off & ERR-53 scale verification.');
} else {
  passes.push('PRODUCTION_CHECKPOINT.md present with Pre-Code Sign-Off structure');
}

// -------------------------------------------------------------------------
// 2. STATIC SOURCE AUDIT ACROSS `src/` & `scripts/`
// -------------------------------------------------------------------------
const srcFiles = walkJsFiles(path.join(PROJECT_ROOT, 'src'));
const scriptFiles = walkJsFiles(path.join(PROJECT_ROOT, 'scripts'));
const allSrcText = srcFiles.map((f) => ({ file: path.relative(PROJECT_ROOT, f), text: readSafe(f) }));
const allScriptText = scriptFiles.map((f) => ({ file: path.relative(PROJECT_ROOT, f), text: readSafe(f) }));

const combinedSrc = allSrcText.map((x) => x.text).join('\n');

// 2a. Mandatory V7.1 Cinema Engine Lock (`ERR-55` — satisfied either by `createStudioShell` or explicit 4-pass setup)
if (combinedSrc.includes('createStudioShell')) {
  passes.push('Engine Lock verified: createStudioShell (setupTactileLightingV6 + tactileDioramaKit + BokehPass + CinemaFilmicWhipShader)');
} else {
  const requiredSymbols = [
    { sym: 'setupTactileLightingV6', err: '[ERR-55] Missing setupTactileLightingV6 — bare Three.js lights are forbidden!' },
    { sym: 'createTactileMaterialPack', err: '[ERR-55] Missing createTactileMaterialPack — flat uncalibrated MeshStandardMaterial scenes are forbidden!' },
    { sym: 'BokehPass', err: '[ERR-55] Missing opaque-depth BokehPass miniature DoF!' },
    { sym: 'CinemaFilmicWhipShader', err: '[ERR-55] Missing CinemaFilmicWhipShader post-OutputPass filmic grade & whip blur!' },
  ];
  for (const req of requiredSymbols) {
    if (!combinedSrc.includes(req.sym)) errors.push(req.err);
    else passes.push(`Engine Lock verified: ${req.sym}`);
  }
}

// 2b. Zero Sphere-Blob Trees (`ERR-56`)
const usesTrees = /tree|cypress|olive|bush|foliage|shrub|planter/i.test(combinedSrc);
if (usesTrees) {
  let sphereTreeFound = false;
  for (const { file, text } of allSrcText) {
    // Check functions whose names represent trees/foliage/bushes (case-sensitive camelCase so "Street" never matches "Tree"!)
    const fnRegex = /function\s+\w*(?:Tree|Cypress|Olive|Shrub|Bush|Foliage|Canopy|FlowerBox|Planter)\w*\s*\([^)]*\)\s*\{[\s\S]{0,3500}?\n\}/g;
    let m;
    while ((m = fnRegex.exec(text)) !== null) {
      if (/\b(?:SphereGeometry|IcosahedronGeometry|DodecahedronGeometry)\b/.test(m[0])) {
        errors.push(`[ERR-56] Sphere/blob foliage detected in ${file} (${m[0].split('\n')[0].trim()}). Use templates/sculptedTrees3D.js instead!`);
        sphereTreeFound = true;
      }
    }
  }
  if (!sphereTreeFound) passes.push('ERR-56 Zero sphere-blob trees verified');
}

// 2c. Zero Raw Treadmill Leg Swing Hacks (`ERR-52`) & Zero Direct bodyRoot.scale Overwrite (`ERR-61`)
for (const { file, text } of allSrcText) {
  const treadmillMatches = text.match(/\b(?:lLegX|rLegX)\s*=\s*-?Math\.sin\s*\(/g);
  if (treadmillMatches && treadmillMatches.length > 0) {
    errors.push(`[ERR-52] Raw treadmill leg hack (${treadmillMatches.length}x) in ${file}! Use evaluatePathWalk() from plushAnimator.js so stride matches ground displacement 1:1.`);
  }
  if (/\.bodyRoot\.scale\.set\s*\(/.test(text)) {
    errors.push(`[ERR-61] Direct bodyRoot.scale.set() in ${file} wipes out puppet baseScale (0.58 -> 1.0 giant bug)! Use applySubtleBreathScale() from actingDirectorUniversal.js.`);
  }
}

// 2d. Single-Actor Audit Cheat Detection (`ERR-57`)
for (const { file, text } of allSrcText) {
  if (/auditActors[\s\S]{0,40}\.slice\s*\(\s*0\s*,\s*1\s*\)/.test(text)) {
    errors.push(`[ERR-57] Single-actor audit cheat (.slice(0, 1)) detected in ${file}! Pass ALL visible characters + obstacles to auditScene() across multiple beats.`);
  }
}

// 2e. Multi-Zone Lighting Leak Detection (`ERR-58`)
for (const { file, text } of allSrcText) {
  const hasVisibleToggle = /\.root\.visible\s*=\s*!?in(?:Storm|Bed|Interior|Workshop|Exterior)|\.root\.visible\s*=\s*phase\s*===/.test(text);
  const hacksSunColor = /lighting\.sunLight\.color\.setHex/.test(text);
  if (hasVisibleToggle && hacksSunColor) {
    errors.push(`[ERR-58] Multi-zone lighting hack detected in ${file} (toggling exterior/interior roots inside ONE setupTactileLightingV6 mood leaks night IBL/fog into interiors!). Split each lighting mood into its own dedicated shot/act scene init!`);
  }
}

// 2f. Fast Viral Rhythm Beat Duration Check (`ERR-59`)
if (!allowSlow) {
  const beatDurs = [];
  for (const { file, text } of allSrcText) {
    const beatRegex = /start\s*:\s*([0-9.]+)\s*,\s*end\s*:\s*([0-9.]+)/g;
    let m;
    while ((m = beatRegex.exec(text)) !== null) {
      const s = parseFloat(m[1]), e = parseFloat(m[2]);
      if (Number.isFinite(s) && Number.isFinite(e) && e > s) {
        const d = +(e - s).toFixed(2);
        beatDurs.push({ file, s, e, d });
        if (d > 2.65) {
          errors.push(`[ERR-59] Sluggish beat (${d}s: ${s}..${e}s) in ${file}! Fast Viral Rhythm enforces 0.6–2.4s visual beats (target mean 1.2–1.8s). Split into snappier axis shifts!`);
        }
      }
    }
  }
  if (beatDurs.length > 0) {
    const mean = beatDurs.reduce((a, b) => a + b.d, 0) / beatDurs.length;
    if (mean > 2.20) {
      errors.push(`[ERR-59] Mean visual beat length is ${mean.toFixed(2)}s (> 2.20s cap)! Target 1.2–1.8s like v63-360-avenue (1.42s).`);
    } else {
      passes.push(`ERR-59 Fast Viral Beat Rhythm verified (n=${beatDurs.length}, mean=${mean.toFixed(2)}s)`);
    }
  }
}

// 2g. Render Script Must Throw on Audit Failures (`ERR-60`)
for (const { file, text } of allScriptText) {
  if (text.includes('runCameraAudit') && /if\s*\(\s*!camAudit\.passed\s*\)\s*console\.warn/.test(text)) {
    errors.push(`[ERR-60] Non-blocking camera audit in ${file} (uses console.warn instead of throwing on !camAudit.passed)! Gate MUST abort render on failure.`);
  }
}

// -------------------------------------------------------------------------
// 3. RUNTIME MATH AUDIT JSON ENFORCEMENT (if `--audit-json` provided)
// -------------------------------------------------------------------------
if (auditJsonArg) {
  const ajPath = path.resolve(PROJECT_ROOT, auditJsonArg);
  if (!fs.existsSync(ajPath)) {
    errors.push(`[ERR-60] Audit JSON not found: ${ajPath}. Run --audit-only first!`);
  } else {
    const raw = JSON.parse(fs.readFileSync(ajPath, 'utf8'));
    const items = Array.isArray(raw) ? raw : [raw];
    for (const item of items) {
      const label = item.actId || item.shotId || 'scene';
      const cam = item.camAudit || item;
      const fr = item.frameAudit;
      if (cam && cam.passed === false) {
        errors.push(`[AUDIT FAIL] ${label}: cameraCheckV63 passed=false (STILL=${cam.stillPct}%, nearClips=${cam.nearClipCount}, carClips=${cam.carClipCount}, dirtyCuts=${(cam.cuts || []).filter((c) => !c.cleanCut).length})`);
      }
      if (cam && Array.isArray(cam.perBeat) && !allowSlow) {
        for (const b of cam.perBeat) {
          if (b.medianPx < 8.0) {
            warnings.push(`[PACE LOW] ${label}/${b.id}: medianPx=${b.medianPx} (< 8.0 canonical px/f — feels slow compared to v63-360-avenue!).`);
          }
        }
      }
      if (fr && fr.allPassed === false) {
        errors.push(`[AUDIT FAIL] ${label}: audit-overlap allPassed=false (totalErrors=${fr.totalErrors})`);
      }
      if (item.sightlineAudit && item.sightlineAudit.passed === false) {
        errors.push(`[AUDIT FAIL] ${label}: Sightline & Obstacle Audit failed (${item.sightlineAudit.totalViolations} trunk/pillar/wall blocks)!`);
      }
    }
    if (errors.filter((e) => e.startsWith('[AUDIT FAIL]')).length === 0) {
      passes.push(`Runtime Math Audit JSON passed 100% (${items.length} unit(s))`);
    }
  }
}

// -------------------------------------------------------------------------
// SUMMARY & HARD EXIT CODE
// -------------------------------------------------------------------------
for (const p of passes) console.log(`  [PASS] ${p}`);
for (const w of warnings) console.warn(`  [WARN] ${w}`);
for (const e of errors) console.error(`  [FAIL] ${e}`);

console.log(`\nResult: ${passes.length} passed, ${warnings.length} warnings, ${errors.length} BLOCKING errors.`);
if (errors.length > 0) {
  console.error(`\n[BLOCKED] Fix ALL ${errors.length} blocking error(s) above before running 2K 60fps render!\n`);
  process.exit(1);
}
console.log(`\n[PREFLIGHT GATE PASSED] Cleared to proceed to Draft/Master Render!\n`);
