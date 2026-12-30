#!/usr/bin/env node
/**
 * preflightGate.mjs — V7.2 Hard Executable Compliance Gate (BLOCKS Render on Violation!)
 *
 * Enforces:
 *  1. PRODUCTION_CHECKPOINT.md filled & signed off (rejects <PROJECT_TITLE>, PENDING, TBD, <...> placeholders outside HTML comments)
 *  2. Mandatory fresh runtime math audit JSON (`--audit-json` or auto-discovered `qa/math_audit.json`, unless `--allow-no-audit`):
 *     - Rejects missing OR stale audit JSON older than any `src/` JS/TS file
 *     - Validates `audit.passed === true`, `audit.errors.length === 0`, and beat durations `[0.6, 3.2]`s from `audit.beats`
 *  3. Static anti-regression checks on `src/`, `scripts/`, `package.json`, `index.html`:
 *     - UTF-8 BOM check (`0xEF 0xBB 0xBF`) on `package.json` and `src/**\/*.js`
 *     - `index.html` favicon check (`<link rel="icon"`)
 *     - Deprecated `rHandPose` / `lHandPose` (must be `handPoseR` / `handPoseL`)
 *     - Direct `bodyRoot.scale.set` overwrite (`ERR-64`)
 *     - Single-actor `[actor]` cheat when >= 2 `createPlushFeltPuppet(3D)` calls exist (`ERR-57`)
 *     - Empty `obstacles: []` / missing obstacle/solidMeshes warning when camera moves (`>= 3` beats)
 *     - Scoped camera-director beat parsing (ignores acting phases, resolves `TOTAL_DURATION`, catches missing `end:`)
 *     - Engine lock (`ERR-55`), zero sphere trees (`ERR-56`), zero treadmill legs (`ERR-52`), multi-zone leak (`ERR-58`)
 *
 * Usage:
 *   node scripts/preflightGate.mjs --project . [--audit-json qa/math_audit.json] [--allow-no-audit] [--allow-slow-cinematic]
 */

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);

function getArgValue(flag) {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === flag && args[i + 1] && !args[i + 1].startsWith('--')) return args[i + 1];
    if (args[i].startsWith(`${flag}=`)) return args[i].slice(flag.length + 1);
  }
  return null;
}

const projectArg = getArgValue('--project') || '.';
const auditJsonArg = getArgValue('--audit-json');
const allowNoAudit = args.includes('--allow-no-audit');
const allowSlow = args.includes('--allow-slow-cinematic');
const PROJECT_ROOT = path.resolve(projectArg);

const errors = [];
const warnings = [];
const passes = [];

function walkJsFiles(dir, { includeLib = false } = {}, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      const skip = includeLib
        ? ['node_modules', 'out', 'dist', '.git', 'qa']
        : ['node_modules', 'out', 'dist', '.git', 'qa', 'lib'];
      if (skip.includes(ent.name)) continue;
      walkJsFiles(full, { includeLib }, out);
    } else if (/\.(js|mjs|ts|tsx)$/.test(ent.name)) {
      out.push(full);
    }
  }
  return out;
}

function readSafe(p) {
  return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
}

function hasUtf8Bom(filePath) {
  if (!fs.existsSync(filePath)) return false;
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(3);
    const n = fs.readSync(fd, buf, 0, 3, 0);
    return n === 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
  } finally {
    fs.closeSync(fd);
  }
}

function stripJsComments(code) {
  // Replace comments with spaces while keeping string literals intact
  return code.replace(
    /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\/\/[^\n]*|\/\*[\s\S]*?\*\//g,
    (m, str) => (str ? str : ' ')
  );
}

/**
 * Extract balanced `[...]` / `{...}` / `(...)` substring starting at `openIdx`.
 */
function extractBalanced(text, openIdx, openChar, closeChar) {
  let depth = 0;
  let inStr = null;
  for (let i = openIdx; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (ch === '\\') { i++; continue; }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      inStr = ch;
      continue;
    }
    if (ch === openChar) depth++;
    else if (ch === closeChar) {
      depth--;
      if (depth === 0) return { content: text.slice(openIdx, i + 1), endIdx: i };
    }
  }
  return null;
}

/**
 * Count top-level comma-separated elements inside a `[...]` array literal string.
 */
function countArrayLiteralItems(bracketed) {
  const inner = bracketed.slice(1, -1).trim();
  if (!inner) return 0;
  let depth = 0;
  let inStr = null;
  let count = 1;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (inStr) {
      if (ch === '\\') { i++; continue; }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; continue; }
    if (ch === '[' || ch === '{' || ch === '(') depth++;
    else if (ch === ']' || ch === '}' || ch === ')') depth--;
    else if (ch === ',' && depth === 0) {
      // Ignore trailing comma
      if (inner.slice(i + 1).trim().length > 0) count++;
    }
  }
  return count;
}

/**
 * Extract top-level `{ ... }` objects from an array literal string `[ {...}, {...} ]`.
 */
function extractTopLevelObjects(arrayStr) {
  const objs = [];
  const inner = arrayStr.slice(1, -1);
  let i = 0;
  let inStr = null;
  while (i < inner.length) {
    const ch = inner[i];
    if (inStr) {
      if (ch === '\\') { i += 2; continue; }
      if (ch === inStr) inStr = null;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; i++; continue; }
    if (ch === '{') {
      const bal = extractBalanced(inner, i, '{', '}');
      if (bal) {
        objs.push(bal.content);
        i = bal.endIdx + 1;
        continue;
      }
    }
    i++;
  }
  return objs;
}

/**
 * Check if a string contains `<...>` placeholder tokens (ignoring valid HTML tags & URLs).
 */
function findPlaceholderAngles(text) {
  const matches = [];
  const rx = /<([^<>\n]{2,80})>/g;
  const htmlTag = /^\/?(?:br|hr|sub|sup|kbd|code|em|strong|b|i|u|span|a|img|details|summary|p|div|table|tr|td|th)(?:\s|$)/i;
  let m;
  while ((m = rx.exec(text)) !== null) {
    const inside = m[1].trim();
    if (/^https?:\/\//i.test(inside)) continue;
    if (htmlTag.test(inside)) continue;
    if (/^[A-Za-z0-9_=\s.,:/|?\-+\u0600-\u06FF]+$/.test(inside)) {
      matches.push(m[0]);
    }
  }
  return matches;
}

console.log(`\n===================================================================`);
console.log(`[V7.2 PREFLIGHT COMPLIANCE GATE] Project: ${PROJECT_ROOT}`);
console.log(`===================================================================\n`);

// -------------------------------------------------------------------------
// 1. CHECKPOINT & SIGN-OFF GATE VALIDATION (`ERR-53`, `ERR-55`, `ERR-CP03`)
// -------------------------------------------------------------------------
const cpPath = path.join(PROJECT_ROOT, 'PRODUCTION_CHECKPOINT.md');
const cpRaw = readSafe(cpPath);
if (!cpRaw) {
  errors.push('[ERR-CP01] Missing PRODUCTION_CHECKPOINT.md! Copy from templates/PRODUCTION_CHECKPOINT.template.md and fill Section 1.5 Pre-Code Sign-Off.');
} else {
  // Strip HTML comments before checking so <!-- notes --> never cause false positives
  const cpClean = cpRaw.replace(/<!--[\s\S]*?-->/g, '');
  const cpLines = cpClean.split(/\r?\n/);

  if (cpLines.length < 25 || !/ERR-53|Sign-Off|Pre-Code|Scale/i.test(cpClean)) {
    errors.push('[ERR-CP02] PRODUCTION_CHECKPOINT.md is incomplete or replaced with a short summary! Must retain Section 1.5 Pre-Code Sign-Off & ERR-53 scale verification.');
  } else {
    const cpIssues = [];

    if (/<PROJECT_TITLE>/i.test(cpClean)) {
      cpIssues.push('unfilled <PROJECT_TITLE> placeholder');
    }

    // Inspect header metadata (before first ## heading) for unfilled <...> tokens
    const firstH2Idx = cpLines.findIndex((l) => /^##\s+/.test(l));
    const headerLines = firstH2Idx > 0 ? cpLines.slice(0, firstH2Idx) : cpLines.slice(0, 15);
    for (const hl of headerLines) {
      const phs = findPlaceholderAngles(hl);
      if (phs.length > 0) {
        cpIssues.push(`header placeholder ${phs[0]}`);
      }
      if (/\bTBD\b/.test(hl)) {
        cpIssues.push('TBD token in checkpoint header');
      }
    }

    // Inspect active table rows across sections
    let currentSection = '';
    let inTableHeader = false;
    let stageRowsTotal = 0;
    let stageRowsPending = 0;

    for (let li = 0; li < cpLines.length; li++) {
      const line = cpLines[li].trim();
      if (/^#{2,3}\s+/.test(line)) {
        currentSection = line;
        inTableHeader = false;
        continue;
      }
      if (!line.startsWith('|')) {
        inTableHeader = false;
        if (/\bTBD\b/.test(line)) {
          cpIssues.push(`TBD token at line ${li + 1}`);
        }
        continue;
      }

      // Skip separator row | :--- | :---: |
      if (/^\|\s*:?-{2,}:?\s*\|/.test(line)) {
        inTableHeader = false;
        continue;
      }
      // First row of a markdown table is its column header if next line is separator
      const nextLine = (cpLines[li + 1] || '').trim();
      if (/^\|\s*:?-{2,}:?\s*\|/.test(nextLine)) {
        inTableHeader = true;
        continue;
      }
      if (inTableHeader) continue;

      const cells = line
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => c.trim());
      if (cells.length < 2) continue;

      const isSignOffSection = /1\.5|Sign-Off|Pre-Code|Gate|بوابة التوقيع/i.test(currentSection);
      const isRetryLogSection = /Retry|Error Log|سجل الإعادات/i.test(currentSection);
      if (isRetryLogSection) continue;

      const isStageSection = /Stage|مسار المراحل|Workflow/i.test(currentSection) && !isSignOffSection;
      const firstCell = cells[0] || '';
      const activeValueCells = cells.slice(1);
      const joinedActive = activeValueCells.join(' | ');

      if (isSignOffSection) {
        if (/\bPENDING\b/i.test(joinedActive)) {
          cpIssues.push(`Section 1.5 gate row still PENDING (line ${li + 1})`);
        }
        if (/\bTBD\b/i.test(joinedActive)) {
          cpIssues.push(`Section 1.5 gate row still TBD (line ${li + 1})`);
        }
        const phs = findPlaceholderAngles(joinedActive);
        if (phs.length > 0) {
          cpIssues.push(`Section 1.5 gate row has placeholder ${phs[0]} (line ${li + 1})`);
        }
      } else if (isStageSection) {
        stageRowsTotal++;
        const isPostRenderStage = /Stage\s*6|Final|Master|Post-Render|الرندر النهائي/i.test(firstCell);
        if (/\bPENDING\b/i.test(cells[1] || '')) {
          stageRowsPending++;
          if (!isPostRenderStage) {
            cpIssues.push(`active stage row "${firstCell.slice(0, 32)}" still PENDING (line ${li + 1})`);
          }
        }
        if (/\bTBD\b/i.test(joinedActive)) {
          cpIssues.push(`stage row has TBD (line ${li + 1})`);
        }
      } else {
        // Any other active gate table row
        if (/\b(?:PENDING|TBD)\b/i.test(joinedActive)) {
          cpIssues.push(`active table row has PENDING/TBD (line ${li + 1})`);
        }
        const phs = findPlaceholderAngles(joinedActive);
        if (phs.length > 0) {
          cpIssues.push(`active table row has placeholder ${phs[0]} (line ${li + 1})`);
        }
      }
    }

    if (stageRowsTotal > 0 && stageRowsPending === stageRowsTotal) {
      cpIssues.push('all workflow stage rows are still PENDING');
    }

    if (cpIssues.length > 0) {
      const unique = [...new Set(cpIssues)];
      errors.push(
        `[ERR-CP03] PRODUCTION_CHECKPOINT.md has ${unique.length} unfilled template/gate violation(s): ` +
        `${unique.slice(0, 5).join('; ')}${unique.length > 5 ? ` (+${unique.length - 5} more)` : ''}. ` +
        `Fill real project values and sign off all Section 1.5 gates!`
      );
    } else {
      passes.push('PRODUCTION_CHECKPOINT.md verified (filled metadata & signed-off active gates)');
    }
  }
}

// -------------------------------------------------------------------------
// 2. FILE HYGIENE CHECKS: UTF-8 BOM & FAVICON (`ERR-64`)
// -------------------------------------------------------------------------
const srcFilesUser = walkJsFiles(path.join(PROJECT_ROOT, 'src'), { includeLib: false });
const srcFilesAll = walkJsFiles(path.join(PROJECT_ROOT, 'src'), { includeLib: true });
const scriptFiles = walkJsFiles(path.join(PROJECT_ROOT, 'scripts'), { includeLib: true });

// 2a. UTF-8 BOM check on package.json and ALL src/**/*.js
const bomTargets = [path.join(PROJECT_ROOT, 'package.json'), ...srcFilesAll];
const bomFiles = [];
for (const fp of bomTargets) {
  if (hasUtf8Bom(fp)) {
    bomFiles.push(path.relative(PROJECT_ROOT, fp));
  }
}
if (bomFiles.length > 0) {
  errors.push(`[ERR-64 BOM] UTF-8 BOM (0xEF 0xBB 0xBF) detected in: ${bomFiles.join(', ')}! Rewrite as BOM-free UTF-8.`);
} else {
  passes.push(`ERR-64 BOM-free UTF-8 verified across package.json + ${srcFilesAll.length} src file(s)`);
}

// 2b. index.html favicon check
const htmlCandidates = [
  path.join(PROJECT_ROOT, 'index.html'),
  ...(fs.existsSync(PROJECT_ROOT)
    ? fs.readdirSync(PROJECT_ROOT)
        .filter((f) => f.endsWith('.html') && f !== 'index.html')
        .map((f) => path.join(PROJECT_ROOT, f))
    : []),
];
const entryHtml = htmlCandidates.find((p) => fs.existsSync(p));
if (entryHtml) {
  const htmlText = readSafe(entryHtml);
  const relHtml = path.relative(PROJECT_ROOT, entryHtml);
  if (!/<link\b[^>]*\brel\s*=\s*["'](?:shortcut\s+)?icon["']/i.test(htmlText)) {
    errors.push(`[ERR-64 FAVICON] ${relHtml} is missing <link rel="icon" href="data:," /> (causes 404 console noise during headless render)!`);
  } else {
    passes.push(`ERR-64 ${relHtml} inline favicon verified`);
  }
} else {
  warnings.push('[ERR-64 FAVICON] No root index.html found to check for <link rel="icon">.');
}

// -------------------------------------------------------------------------
// 3. STATIC SOURCE AUDIT ACROSS `src/` & `scripts/`
// -------------------------------------------------------------------------
const allSrcText = srcFilesUser.map((f) => {
  const raw = readSafe(f);
  return {
    abs: f,
    file: path.relative(PROJECT_ROOT, f),
    text: raw,
    code: stripJsComments(raw),
  };
});
const allScriptText = scriptFiles.map((f) => {
  const raw = readSafe(f);
  return {
    abs: f,
    file: path.relative(PROJECT_ROOT, f),
    text: raw,
    code: stripJsComments(raw),
  };
});

const combinedSrc = allSrcText.map((x) => x.code).join('\n');

// 3a. Mandatory V7.1 Cinema Engine Lock (`ERR-55`)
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

// 3b. Zero Sphere-Blob Trees (`ERR-56`)
const usesTrees = /tree|cypress|olive|bush|foliage|shrub|planter/i.test(combinedSrc);
if (usesTrees) {
  let sphereTreeFound = false;
  for (const { file, text } of allSrcText) {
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

// 3c. Zero Raw Treadmill Legs (`ERR-52`), Direct bodyRoot.scale Overwrite (`ERR-64`), & Deprecated Hand Pose Props (`ERR-63`)
let deprecatedHandPoseFound = false;
let bodyRootScaleOverwriteFound = false;
for (const { file, code } of allSrcText) {
  const base = path.basename(file);

  const treadmillMatches = code.match(/\b(?:lLegX|rLegX)\s*=\s*-?Math\.sin\s*\(/g);
  if (treadmillMatches && treadmillMatches.length > 0) {
    errors.push(`[ERR-52] Raw treadmill leg hack (${treadmillMatches.length}x) in ${file}! Use evaluatePathWalk() from plushAnimator.js so stride matches ground displacement 1:1.`);
  }

  // Skip core helper files that intentionally manage baseScale internally
  if (base !== 'actingDirectorUniversal.js' && base !== 'plushFeltPuppet3D.js') {
    if (/\.bodyRoot\.scale\.(?:set|setScalar|copy)\s*\(/.test(code)) {
      errors.push(`[ERR-64] Direct bodyRoot.scale.set() overwrite in ${file} wipes out puppet baseScale (0.58 -> 1.0 giant bug)! Use applySubtleBreathScale() from actingDirectorUniversal.js.`);
      bodyRootScaleOverwriteFound = true;
    }
  }

  const badHandMatches = code.match(/\b(?:rHandPose|lHandPose)\b/g);
  if (badHandMatches && badHandMatches.length > 0) {
    errors.push(`[ERR-63] Deprecated hand pose property (${[...new Set(badHandMatches)].join(', ')}) used ${badHandMatches.length}x in ${file}! Must use handPoseR / handPoseL.`);
    deprecatedHandPoseFound = true;
  }
}
if (!bodyRootScaleOverwriteFound && allSrcText.length > 0) {
  passes.push('ERR-64 Zero direct bodyRoot.scale overwrite verified');
}
if (!deprecatedHandPoseFound && allSrcText.length > 0) {
  passes.push('ERR-63 Hand pose property naming (handPoseR / handPoseL) verified');
}

// 3d. Single-Actor Audit Cheat Detection (`ERR-57`) — catches .slice(0,1) AND [singleActor] when >= 2 puppets exist!
let singleActorCheatFound = false;
for (const { file, code } of allSrcText) {
  if (/auditActors[\s\S]{0,40}\.slice\s*\(\s*0\s*,\s*1\s*\)/.test(code)) {
    errors.push(`[ERR-57] Single-actor audit cheat (.slice(0, 1)) detected in ${file}! Pass ALL visible characters + obstacles to auditScene() / runSceneAudit().`);
    singleActorCheatFound = true;
  }

  const puppetCalls = (code.match(/\bcreatePlushFeltPuppet(?:3D)?\s*\(/g) || []).length;
  if (puppetCalls >= 2) {
    // Pattern 1: direct inline single-element array passed to auditScene(cam, [one], ...)
    const auditCallRx = /\bauditScene\s*\(/g;
    let m;
    while ((m = auditCallRx.exec(code)) !== null) {
      const paren = extractBalanced(code, m.index + m[0].length - 1, '(', ')');
      if (!paren) continue;
      // Split top-level args of auditScene(camera, actors, props, opts)
      const inner = paren.content.slice(1, -1);
      const callArgs = [];
      let depth = 0, inStr = null, start = 0;
      for (let i = 0; i < inner.length; i++) {
        const ch = inner[i];
        if (inStr) { if (ch === '\\') { i++; continue; } if (ch === inStr) inStr = null; continue; }
        if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; continue; }
        if (ch === '[' || ch === '{' || ch === '(') depth++;
        else if (ch === ']' || ch === '}' || ch === ')') depth--;
        else if (ch === ',' && depth === 0) {
          callArgs.push(inner.slice(start, i).trim());
          start = i + 1;
        }
      }
      callArgs.push(inner.slice(start).trim());
      const actorsArg = callArgs[1] || '';
      if (actorsArg.startsWith('[') && actorsArg.endsWith(']') && countArrayLiteralItems(actorsArg) === 1) {
        errors.push(`[ERR-57] Single-actor audit cheat in ${file}: creates ${puppetCalls} puppets but calls auditScene() with a 1-actor array! Pass ALL puppets together.`);
        singleActorCheatFound = true;
      } else if (/^[A-Za-z_$][\w$]*$/.test(actorsArg)) {
        // Check local declaration of that variable: e.g. const actors = cond ? [a] : [b] OR const actors = [a]
        const declRx = new RegExp(`\\b(?:const|let|var)\\s+${actorsArg}\\s*=\\s*([^;]+);`);
        const dm = code.match(declRx);
        if (dm) {
          const rhs = dm[1];
          // Find all top-level [...] array literals in the assignment RHS
          const arrCounts = [];
          for (let i = 0; i < rhs.length; i++) {
            if (rhs[i] === '[') {
              const bal = extractBalanced(rhs, i, '[', ']');
              if (bal) {
                arrCounts.push(countArrayLiteralItems(bal.content));
                i = bal.endIdx;
              }
            }
          }
          if (arrCounts.length > 0 && arrCounts.every((c) => c === 1)) {
            errors.push(`[ERR-57] Single-actor audit cheat in ${file}: creates ${puppetCalls} puppets but assigns only 1 actor at a time to \`${actorsArg}\` for auditScene()! Audit ALL visible puppets simultaneously.`);
            singleActorCheatFound = true;
          }
        }
      }
    }

    // Pattern 2: runSceneAudit({ ..., actors: [one] })
    const runAuditRx = /\brunSceneAudit\s*\(\s*\{/g;
    while ((m = runAuditRx.exec(code)) !== null) {
      const obj = extractBalanced(code, m.index + m[0].length - 1, '{', '}');
      if (!obj) continue;
      const am = obj.content.match(/\bactors\s*:\s*\[/);
      if (am) {
        const bal = extractBalanced(obj.content, am.index + am[0].length - 1, '[', ']');
        if (bal && countArrayLiteralItems(bal.content) === 1) {
          errors.push(`[ERR-57] Single-actor audit cheat in ${file}: creates ${puppetCalls} puppets but passes 1-actor array to runSceneAudit()!`);
          singleActorCheatFound = true;
        }
      }
    }
  }
}
if (!singleActorCheatFound && allSrcText.length > 0) {
  passes.push('ERR-57 Multi-actor audit completeness check passed');
}

// 3e. Multi-Zone Lighting Leak Detection (`ERR-58`)
for (const { file, code } of allSrcText) {
  const hasVisibleToggle = /\.root\.visible\s*=\s*!?in(?:Storm|Bed|Interior|Workshop|Exterior)|\.root\.visible\s*=\s*phase\s*===/.test(code);
  const hacksSunColor = /lighting\.sunLight\.color\.setHex/.test(code);
  if (hasVisibleToggle && hacksSunColor) {
    errors.push(`[ERR-58] Multi-zone lighting hack detected in ${file} (toggling exterior/interior roots inside ONE setupTactileLightingV6 mood leaks night IBL/fog into interiors!). Split each lighting mood into its own dedicated shot/act scene init!`);
  }
}

// 3f. Scoped Camera-Beat Static Check (`ERR-59` — ONLY camera director beats, NEVER acting phases!)
const staticCameraBeats = [];
const unresolvedCameraBeats = [];
for (const { file, code } of allSrcText) {
  // Collect simple numeric constants declared in this file (e.g. const TOTAL_DURATION = 8.0;)
  const constNums = {};
  const constRx = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*([0-9]+(?:\.[0-9]+)?)\s*;/g;
  let cm;
  while ((cm = constRx.exec(code)) !== null) {
    constNums[cm[1]] = parseFloat(cm[2]);
  }

  const resolveNumExpr = (raw) => {
    const s = (raw || '').trim();
    if (/^[0-9]+(?:\.[0-9]+)?$/.test(s)) return parseFloat(s);
    if (Object.prototype.hasOwnProperty.call(constNums, s)) return constNums[s];
    return null;
  };

  // Scan ONLY createViralCameraDirector([...]) blocks — acting phases in actingDirector are NEVER matched!
  const dirRx = /\bcreateViralCameraDirector\s*\(\s*\[/g;
  let dm;
  while ((dm = dirRx.exec(code)) !== null) {
    const arrOpenIdx = dm.index + dm[0].length - 1;
    const arrBal = extractBalanced(code, arrOpenIdx, '[', ']');
    if (!arrBal) continue;
    const beatObjs = extractTopLevelObjects(arrBal.content);
    for (let bi = 0; bi < beatObjs.length; bi++) {
      const bo = beatObjs[bi];
      const idM = bo.match(/\bid\s*:\s*['"`]([^'"`]+)['"`]/);
      const id = idM ? idM[1] : `beat_${bi + 1}`;
      const startM = bo.match(/\bstart\s*:\s*([A-Za-z0-9_.$]+)/);
      const endM = bo.match(/\bend\s*:\s*([A-Za-z0-9_.$]+)/);

      if (!startM) continue;
      if (!endM) {
        errors.push(`[ERR-59] Camera beat "${id}" in ${file} is missing an explicit 'end:' timestamp!`);
        continue;
      }

      const sVal = resolveNumExpr(startM[1]);
      const eVal = resolveNumExpr(endM[1]);
      if (sVal === null || eVal === null) {
        unresolvedCameraBeats.push({ file, id, startRaw: startM[1], endRaw: endM[1] });
      } else if (eVal <= sVal) {
        errors.push(`[ERR-59] Camera beat "${id}" in ${file} has invalid range start=${sVal} >= end=${eVal}!`);
      } else {
        staticCameraBeats.push({ file, id, start: sVal, end: eVal, dur: +(eVal - sVal).toFixed(3) });
      }
    }
  }
}

// 3g. Empty Obstacles / Missing solidMeshes Warning when Camera Moves (`>= 3` beats)
const hasEmptyObstaclesLiteral = allSrcText.some(({ code }) =>
  /\bobstacles\s*:\s*\[\s*\]/.test(code) ||
  /\bauditScene\s*\([^,]+,\s*[^,]+,\s*\[\s*\]/.test(code)
);
const hasObstacleRegistration = /\bregisterObstacle\s*\(|\bsolidMeshes\b|\bsceneObjectsForAudit\b/.test(combinedSrc);

// 3h. Render Script Must Throw on Audit Failures (`ERR-60`)
for (const { file, code } of allScriptText) {
  if (code.includes('runCameraAudit') && /if\s*\(\s*!camAudit\.passed\s*\)\s*console\.warn/.test(code)) {
    errors.push(`[ERR-60] Non-blocking camera audit in ${file} (uses console.warn instead of throwing on !camAudit.passed)! Gate MUST abort render on failure.`);
  }
}

// -------------------------------------------------------------------------
// 4. MANDATORY RUNTIME MATH AUDIT JSON ENFORCEMENT (auto-discovers qa/math_audit.json!)
// -------------------------------------------------------------------------
const resolvedAuditPath = auditJsonArg
  ? path.resolve(PROJECT_ROOT, auditJsonArg)
  : path.join(PROJECT_ROOT, 'qa', 'math_audit.json');

let runtimeBeatsValidated = false;
let runtimeBeatCount = 0;

if (!fs.existsSync(resolvedAuditPath)) {
  if (allowNoAudit) {
    warnings.push(`[ERR-60] Runtime math audit JSON not found at ${resolvedAuditPath} (bypassed via --allow-no-audit for scaffold check).`);
  } else {
    errors.push(`[ERR-60] Missing runtime math audit JSON (${path.relative(PROJECT_ROOT, resolvedAuditPath)})! Run your scene's --audit-only pass first (or pass --allow-no-audit for scaffold-only check).`);
  }
} else {
  // Freshness check: audit JSON must be newer than every JS/TS file under src/
  const auditMtime = fs.statSync(resolvedAuditPath).mtimeMs;
  let newestSrcFile = null;
  let newestSrcMtime = 0;
  for (const sf of srcFilesAll) {
    const mt = fs.statSync(sf).mtimeMs;
    if (mt > newestSrcMtime) {
      newestSrcMtime = mt;
      newestSrcFile = sf;
    }
  }
  if (newestSrcFile && auditMtime < newestSrcMtime) {
    const ageSec = ((newestSrcMtime - auditMtime) / 1000).toFixed(1);
    errors.push(
      `[ERR-60 STALE_AUDIT] ${path.relative(PROJECT_ROOT, resolvedAuditPath)} is OLDER than ` +
      `${path.relative(PROJECT_ROOT, newestSrcFile)} by ${ageSec}s! Re-run --audit-only after editing src/.`
    );
  } else {
    passes.push(`Audit JSON freshness verified (${path.relative(PROJECT_ROOT, resolvedAuditPath)} is newer than all src/ files)`);
  }

  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(resolvedAuditPath, 'utf8'));
  } catch (err) {
    errors.push(`[ERR-60] Could not parse audit JSON ${resolvedAuditPath}: ${err.message}`);
  }

  if (raw) {
    const items = Array.isArray(raw) ? raw : [raw];
    let auditUnitErrors = 0;

    for (const item of items) {
      const label = item.actId || item.shotId || 'scene';

      // Direct auditSceneRuntime.js schema OR nested item.runtimeAudit
      const rt = item.runtimeAudit || (
        Object.prototype.hasOwnProperty.call(item, 'passed') &&
        (Array.isArray(item.errors) || Array.isArray(item.beats) || Array.isArray(item.samples))
          ? item
          : null
      );

      if (rt) {
        if (rt.passed !== true) {
          errors.push(`[AUDIT FAIL] ${label}: audit.passed is ${JSON.stringify(rt.passed)} (must be true)!`);
          auditUnitErrors++;
        }
        if (!Array.isArray(rt.errors)) {
          errors.push(`[AUDIT FAIL] ${label}: audit.errors must be an array!`);
          auditUnitErrors++;
        } else if (rt.errors.length > 0) {
          const preview = rt.errors
            .slice(0, 4)
            .map((e) => (typeof e === 'string' ? e : `${e.code || 'ERR'}@${e.beatId || e.t}: ${e.message || JSON.stringify(e)}`))
            .join(' | ');
          errors.push(`[AUDIT FAIL] ${label}: audit.errors has ${rt.errors.length} error(s): ${preview}`);
          auditUnitErrors++;
        }

        if (Array.isArray(rt.beats) && rt.beats.length > 0) {
          runtimeBeatsValidated = true;
          runtimeBeatCount += rt.beats.length;
          for (const b of rt.beats) {
            const bid = b.id || 'unnamed_beat';
            const dur = typeof b.duration === 'number'
              ? b.duration
              : (typeof b.end === 'number' && typeof b.start === 'number' ? b.end - b.start : NaN);
            if (!Number.isFinite(dur)) {
              errors.push(`[ERR-59] ${label}/${bid}: missing numeric beat duration in audit.beats!`);
              auditUnitErrors++;
            } else if (!allowSlow && (dur < 0.6 || dur > 3.2)) {
              errors.push(`[ERR-59] ${label}/${bid}: beat duration ${dur.toFixed(2)}s outside allowed [0.6, 3.2]s range!`);
              auditUnitErrors++;
            }
          }
        }
      }

      // CameraCheckV63 schema (either item.camAudit or top-level camAudit)
      const cam = item.camAudit || (!rt && Object.prototype.hasOwnProperty.call(item, 'stillPct') ? item : null);
      if (cam) {
        if (cam.passed !== true) {
          errors.push(
            `[AUDIT FAIL] ${label}: cameraCheckV63 passed=${cam.passed} ` +
            `(STILL=${cam.stillPct}%, nearClips=${cam.nearClipCount}, groundClips=${cam.groundClipCount ?? 0}, ` +
            `fovViolations=${cam.fovViolationCount ?? 0}, carClips=${cam.carClipCount}, ` +
            `dirtyCuts=${(cam.cuts || []).filter((c) => !c.cleanCut).length})`
          );
          auditUnitErrors++;
        }
        if (Array.isArray(cam.perBeat)) {
          runtimeBeatCount = Math.max(runtimeBeatCount, cam.perBeat.length);
          if (!allowSlow) {
            for (const b of cam.perBeat) {
              if (b.medianPx < 8.0) {
                warnings.push(`[PACE LOW] ${label}/${b.id}: medianPx=${b.medianPx} (< 8.0 canonical px/f).`);
              }
            }
          }
        }
      }

      // audit-overlap frameAudit schema
      const fr = item.frameAudit;
      if (fr && fr.allPassed !== true) {
        errors.push(`[AUDIT FAIL] ${label}: audit-overlap allPassed=${fr.allPassed} (totalErrors=${fr.totalErrors})`);
        auditUnitErrors++;
      }

      // sightlineAudit schema
      if (item.sightlineAudit && item.sightlineAudit.passed !== true) {
        errors.push(`[AUDIT FAIL] ${label}: sightlineAudit failed (${item.sightlineAudit.totalViolations} trunk/pillar/wall blocks)!`);
        auditUnitErrors++;
      }

      if (!rt && !cam && !fr && !item.sightlineAudit) {
        errors.push(`[AUDIT FAIL] ${label}: unrecognized audit JSON schema (expected passed/errors/beats or camAudit/frameAudit)!`);
        auditUnitErrors++;
      }
    }

    if (auditUnitErrors === 0) {
      passes.push(`Runtime Math Audit JSON passed 100% (${items.length} unit(s)${runtimeBeatsValidated ? `, ${runtimeBeatCount} beat(s) validated` : ''})`);
    }
  }
}

// Reconcile static camera-beat checks with runtime beat validation
if (!allowSlow) {
  if (!runtimeBeatsValidated && staticCameraBeats.length > 0) {
    let beatViolations = 0;
    for (const b of staticCameraBeats) {
      if (b.dur < 0.6 || b.dur > 3.2) {
        errors.push(`[ERR-59] Camera beat "${b.id}" (${b.dur.toFixed(2)}s: ${b.start}..${b.end}s) in ${b.file} outside [0.6, 3.2]s range!`);
        beatViolations++;
      }
    }
    const mean = staticCameraBeats.reduce((acc, b) => acc + b.dur, 0) / staticCameraBeats.length;
    if (beatViolations === 0) {
      passes.push(`ERR-59 Static camera beat durations verified (n=${staticCameraBeats.length}, mean=${mean.toFixed(2)}s)`);
    }
  }
  for (const ub of unresolvedCameraBeats) {
    if (!runtimeBeatsValidated) {
      errors.push(
        `[ERR-59] Camera beat "${ub.id}" in ${ub.file} uses unresolved start/end (${ub.startRaw}..${ub.endRaw}) ` +
        `and no runtime audit.beats was present to verify its duration!`
      );
    } else {
      warnings.push(`[ERR-59] Camera beat "${ub.id}" in ${ub.file} uses expression ${ub.startRaw}..${ub.endRaw} (verified at runtime via audit.beats).`);
    }
  }
}

// Emit empty-obstacles / missing solidMeshes warning if camera moves across >= 3 beats
const totalBeatsKnown = Math.max(staticCameraBeats.length + unresolvedCameraBeats.length, runtimeBeatCount);
if (totalBeatsKnown >= 3 && (hasEmptyObstaclesLiteral || !hasObstacleRegistration)) {
  warnings.push(
    `[ERR-63 OBSTACLES] Scene has ${totalBeatsKnown} camera beats ` +
    `but ${hasEmptyObstaclesLiteral ? 'passes empty obstacles/props []' : 'has no registerObstacle / solidMeshes registration'}! ` +
    `Register solid meshes or use auditSceneRuntime.js auto-discovery so sightline/collision checks are real.`
  );
} else if (hasEmptyObstaclesLiteral) {
  warnings.push('[ERR-63 OBSTACLES] Empty `obstacles: []` or empty props `[]` array detected in scene audit call.');
}

// -------------------------------------------------------------------------
// SUMMARY & HARD EXIT CODE
// -------------------------------------------------------------------------
for (const p of passes) console.log(`  [PASS] ${p}`);
for (const w of warnings) console.warn(`  [WARN] ${w}`);
for (const e of errors) console.error(`  [FAIL] ${e}`);

console.log(`\nResult: ${passes.length} passed, ${warnings.length} warnings, ${errors.length} BLOCKING errors.`);
if (errors.length > 0) {
  console.error(`\n[BLOCKED] Fix ALL ${errors.length} blocking error(s) above before running Draft/2K60 render!\n`);
  process.exit(1);
}
console.log(`\n[PREFLIGHT GATE PASSED] Cleared to proceed to Draft/Master Render!\n`);
