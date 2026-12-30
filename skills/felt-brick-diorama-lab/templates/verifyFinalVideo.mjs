#!/usr/bin/env node
/**
 * verifyFinalVideo.mjs — V7.2 Hard Post-Render Verification CLI (ffprobe + EBU R128 Audio + real flaw_scan + /rea-video)
 *
 * Ensures EVERY final exported video actually passes technical stream/profile specs, real audio presence & loudness,
 * real temporal flicker/pop detection (flaw_scan.py), and quantitative `/rea-video` pacing/color audit BEFORE COMPLETE.
 *
 * Usage:
 *   node scripts/verifyFinalVideo.mjs <path-to-video.mp4>
 *     [--profile master|master_1080p60|draft] [--draft]
 *     [--flaw-scan <path>] [--python <path>] [--shots-meta <path>]
 *     [--max-flickers 0] [--max-pops 10]
 *     [--with-ocr] [--allow-silent] [--allow-slow-cinematic] [--skip-rea]
 *     [--out-dir <dir>]
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);

function getArgValue(flag) {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === flag && args[i + 1] && !args[i + 1].startsWith('--')) {
      return args[i + 1];
    }
    if (args[i].startsWith(`${flag}=`)) {
      return args[i].slice(flag.length + 1);
    }
  }
  return null;
}

const FLAGS_WITH_VALUE = new Set([
  '--profile', '--flaw-scan', '--python', '--shots-meta',
  '--max-flickers', '--max-pops', '--flaw-sheets', '--out-dir', '--whisper-model',
]);

let videoArg = null;
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a.startsWith('--')) {
    if (FLAGS_WITH_VALUE.has(a) && args[i + 1] && !args[i + 1].startsWith('--')) i++;
    continue;
  }
  if (!videoArg) videoArg = a;
}

if (!videoArg) {
  console.error(
    'Usage: node scripts/verifyFinalVideo.mjs <path-to-video.mp4> ' +
    '[--profile master|master_1080p60|draft] [--flaw-scan <path>] [--shots-meta <path>] ' +
    '[--max-flickers 0] [--max-pops 10] [--with-ocr] [--allow-silent] [--allow-slow-cinematic] [--skip-rea]'
  );
  process.exit(1);
}

const PROFILES = {
  master:         { id: 'master',         width: 1440, height: 2560, fps: 60 },
  master_2k60:    { id: 'master',         width: 1440, height: 2560, fps: 60 },
  master_1080p60: { id: 'master_1080p60', width: 1080, height: 1920, fps: 60 },
  draft:          { id: 'draft',          width: 1080, height: 1920, fps: 30 },
  draft_1080p30:  { id: 'draft',          width: 1080, height: 1920, fps: 30 },
};

const rawProfile = getArgValue('--profile') || (args.includes('--draft') ? 'draft' : 'master');
const PROFILE = PROFILES[rawProfile];
if (!PROFILE) {
  console.error(`[FAIL] Unknown --profile "${rawProfile}". Valid profiles: master, master_1080p60, draft`);
  process.exit(1);
}

const VIDEO_PATH = path.resolve(videoArg);
if (!fs.existsSync(VIDEO_PATH)) {
  console.error(`[FAIL] Video file not found: ${VIDEO_PATH}`);
  process.exit(1);
}

const ALLOW_SILENT = args.includes('--allow-silent');
const ALLOW_SLOW = args.includes('--allow-slow-cinematic');
const WITH_OCR = args.includes('--with-ocr');
const SKIP_REA = args.includes('--skip-rea');
const WHISPER_MODEL = getArgValue('--whisper-model') || 'small';
const MAX_FLICKERS = (() => {
  const v = getArgValue('--max-flickers');
  const n = v !== null ? Number(v) : 0;
  return Number.isFinite(n) && n >= 0 ? n : 0;
})();
const MAX_POPS = (() => {
  const v = getArgValue('--max-pops');
  const n = v !== null ? Number(v) : 10;
  return Number.isFinite(n) && n >= 0 ? n : 10;
})();
const FLAW_SHEETS_OVERRIDE = (() => {
  const v = getArgValue('--flaw-sheets');
  if (v === null) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
})();

const HOME = os.homedir();
const SKILLS_ROOT = path.join(HOME, '.gemini', 'config', 'skills');
const REA_SKILL = path.join(SKILLS_ROOT, 'rea-video');
const TOON_SKILL = path.join(SKILLS_ROOT, 'toon-video-studio');

const stat = fs.statSync(VIDEO_PATH);
const VIDEO_HASH = crypto
  .createHash('sha1')
  .update(`${VIDEO_PATH}|${stat.mtimeMs}|${stat.size}`)
  .digest('hex')
  .slice(0, 10);

const OUT_QA_DIR = path.resolve(
  getArgValue('--out-dir') || path.join(path.dirname(VIDEO_PATH), '..', 'qa', 'final_verify')
);
fs.mkdirSync(OUT_QA_DIR, { recursive: true });

const errors = [];
const warnings = [];
const passes = [];

function runCmd(cmd, cmdArgs, opts = {}) {
  const r = spawnSync(cmd, cmdArgs, {
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024,
    windowsHide: true,
    ...opts,
  });
  return {
    status: r.status,
    signal: r.signal,
    error: r.error || null,
    stdout: r.stdout || '',
    stderr: r.stderr || '',
  };
}

function resolveFlawScanPath() {
  const override = getArgValue('--flaw-scan');
  if (override) {
    const p = path.resolve(override);
    return fs.existsSync(p) ? p : null;
  }
  const candidates = [
    path.join(TOON_SKILL, 'engines', 'remotion-shorts', 'checkers', 'flaw_scan.py'),
    path.resolve(__dirname, '..', '..', 'toon-video-studio', 'engines', 'remotion-shorts', 'checkers', 'flaw_scan.py'),
    path.join(TOON_SKILL, 'scripts', 'flaw_scan.py'),
    path.join(SKILLS_ROOT, 'rea-video', 'scripts', 'flaw_scan.py'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

function resolvePython(preferOrder = ['toon', 'rea', 'system']) {
  const override = getArgValue('--python');
  if (override) return override;
  const map = {
    toon: [
      path.join(TOON_SKILL, '.venv', 'Scripts', 'python.exe'),
      path.join(TOON_SKILL, '.venv', 'bin', 'python'),
    ],
    rea: [
      path.join(REA_SKILL, '.venv', 'Scripts', 'python.exe'),
      path.join(REA_SKILL, '.venv', 'bin', 'python'),
    ],
    system: ['python', 'python3'],
  };
  for (const key of preferOrder) {
    for (const c of map[key] || []) {
      if (key === 'system') return c;
      if (fs.existsSync(c)) return c;
    }
  }
  return 'python';
}

function resolveShotsMeta() {
  const override = getArgValue('--shots-meta');
  if (override) {
    const p = path.resolve(override);
    return fs.existsSync(p) ? p : null;
  }
  // Strictly resolve relative to VIDEO_PATH's project — NEVER leak process.cwd()/qa/shots.json from an unrelated project!
  const candidates = [
    path.join(path.dirname(VIDEO_PATH), '..', 'qa', 'shots.json'),
    path.join(path.dirname(VIDEO_PATH), 'shots.json'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return path.resolve(c);
  }
  return null;
}

function prepareFlawScanMeta(metaPath, flawDir, fps) {
  if (!metaPath || !fs.existsSync(metaPath)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    const rawShots = Array.isArray(raw.shots) ? raw.shots : [];
    const safeFps = fps > 0 ? fps : 30;
    const normShots = rawShots.map((s) => {
      const a = Number.isFinite(Number(s.a))
        ? Math.round(Number(s.a))
        : Math.round(Number(s.start ?? s.cutSec ?? 0) * safeFps);
      return { ...s, a };
    });
    const outPath = path.join(flawDir, 'shots_normalized.json');
    fs.writeFileSync(outPath, JSON.stringify({ ...raw, fps: safeFps, shots: normShots }, null, 2) + '\n', 'utf8');
    return outPath;
  } catch {
    return metaPath;
  }
}

function parseEbuR128(stderrText) {
  // Prefer the Summary block at the end of ffmpeg ebur128 output over per-frame lines.
  const sumIdx = stderrText.lastIndexOf('Summary:');
  const slice = sumIdx >= 0 ? stderrText.slice(sumIdx) : stderrText;
  const iMatches = [...slice.matchAll(/\bI:\s*(-?(?:[0-9]+(?:\.[0-9]+)?|inf))\s*LUFS/gi)];
  const tpMatches = [...slice.matchAll(/\bPeak:\s*(-?(?:[0-9]+(?:\.[0-9]+)?|inf))\s*dBFS/gi)];
  const parseNum = (raw) => {
    if (raw == null) return null;
    if (/^-inf$/i.test(raw)) return -Infinity;
    if (/^inf$/i.test(raw)) return Infinity;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  };
  const lufs = iMatches.length > 0 ? parseNum(iMatches[iMatches.length - 1][1]) : null;
  const tp = tpMatches.length > 0 ? parseNum(tpMatches[tpMatches.length - 1][1]) : null;
  return { lufs, tp };
}

console.log(`\n===================================================================`);
console.log(`[V7.2 FINAL VIDEO VERIFICATION GATE] ${VIDEO_PATH}`);
console.log(`Profile: ${PROFILE.id} (${PROFILE.width}x${PROFILE.height} @ ${PROFILE.fps}fps) | Hash: ${VIDEO_HASH}`);
console.log(`===================================================================\n`);

// -------------------------------------------------------------------------
// 1. FFPROBE STREAM & PROFILE CHECK (`ERR-46`)
// -------------------------------------------------------------------------
let hasAudioStream = false;
let probedFps = PROFILE.fps;
let probedDuration = 0;
const probe = runCmd('ffprobe', [
  '-v', 'error', '-show_format', '-show_streams', '-of', 'json', VIDEO_PATH,
]);
if (probe.status !== 0 || probe.error) {
  errors.push(`[ERR-46] ffprobe failed: ${(probe.error?.message || probe.stderr).slice(0, 300)}`);
} else {
  let info;
  try {
    info = JSON.parse(probe.stdout);
  } catch (err) {
    errors.push(`[ERR-46] Could not parse ffprobe JSON: ${err.message}`);
  }
  if (info) {
    const vs = (info.streams || []).find((s) => s.codec_type === 'video');
    const as = (info.streams || []).find((s) => s.codec_type === 'audio');
    if (!vs) {
      errors.push('[ERR-46] No video stream found!');
    } else {
      const [fn, fd] = (vs.r_frame_rate || '0/1').split('/').map(Number);
      const fps = fd ? fn / fd : 0;
      probedFps = fps || PROFILE.fps;
      const dur = Number(info.format?.duration || vs.duration || 0);
      probedDuration = Number.isFinite(dur) ? dur : 0;
      if (vs.width !== PROFILE.width || vs.height !== PROFILE.height) {
        errors.push(`[ERR-46] Resolution mismatch: got ${vs.width}x${vs.height}, expected ${PROFILE.width}x${PROFILE.height} (${PROFILE.id})`);
      } else if (Math.abs(fps - PROFILE.fps) > 1.0) {
        errors.push(`[ERR-46] FPS mismatch: got ${fps.toFixed(2)}, expected ${PROFILE.fps} (${PROFILE.id})`);
      } else if (!(dur > 0.1)) {
        errors.push(`[ERR-46] Invalid/empty video duration: ${dur}s`);
      } else {
        passes.push(`ffprobe video verified: ${vs.width}x${vs.height} @ ${fps.toFixed(1)}fps (${vs.codec_name}, ${dur.toFixed(2)}s)`);
      }
    }
    if (!as) {
      if (ALLOW_SILENT) {
        warnings.push('[AUDIO] No audio stream found (--allow-silent specified).');
      } else {
        errors.push('[ERR-AUDIO] No audio stream found! Mux narration/SFX audio before finalizing (or pass --allow-silent).');
      }
    } else {
      hasAudioStream = true;
      passes.push(`ffprobe audio verified: ${as.codec_name} ${as.sample_rate}Hz ${as.channels}ch`);
    }
  }
}

// -------------------------------------------------------------------------
// 2. REAL AUDIO VERIFICATION: EBU R128 LOUDNESS & TRUE PEAK
// -------------------------------------------------------------------------
if (!ALLOW_SILENT && hasAudioStream) {
  console.log('Running FFmpeg EBU R128 loudness & true-peak check...');
  const loud = runCmd('ffmpeg', [
    '-nostdin', '-i', VIDEO_PATH, '-af', 'ebur128=peak=true', '-f', 'null', '-',
  ]);
  if (loud.status !== 0 || loud.error) {
    errors.push(`[ERR-AUDIO] ffmpeg ebur128 failed (exit ${loud.status}): ${(loud.error?.message || loud.stderr).slice(-300)}`);
  } else {
    const { lufs, tp } = parseEbuR128(loud.stderr);
    if (lufs === null) {
      errors.push('[ERR-AUDIO] Could not parse Integrated Loudness (I:) from ffmpeg ebur128 output!');
    } else if (!Number.isFinite(lufs) || lufs < -40.0) {
      errors.push(`[ERR-AUDIO SILENT] Audio track is effectively silent: I=${lufs} LUFS (< -40.0 LUFS)!`);
    } else if (lufs < -17.5 || lufs > -11.5) {
      errors.push(`[ERR-AUDIO LUFS] Integrated loudness ${lufs.toFixed(1)} LUFS out of allowed range [-17.5, -11.5] LUFS (target -14.0 LUFS)!`);
    } else if (tp !== null && Number.isFinite(tp) && tp > -0.8) {
      errors.push(`[ERR-AUDIO PEAK] True peak ${tp.toFixed(1)} dBFS exceeds -0.8 dBFS ceiling (clipping risk)!`);
    } else {
      const tpLabel = tp === null ? 'n/a' : `${Number.isFinite(tp) ? tp.toFixed(1) : tp} dBFS`;
      passes.push(`Audio loudness verified: I=${lufs.toFixed(1)} LUFS, True Peak=${tpLabel}`);
    }
  }
}

// -------------------------------------------------------------------------
// 3. FLAW_SCAN.PY TEMPORAL FLICKER / POP ENFORCEMENT (`ERR-43`)
// -------------------------------------------------------------------------
const FLAW_SCAN = resolveFlawScanPath();
const FLAW_PY = resolvePython(['toon', 'rea', 'system']);
const SHOTS_META_PATH = resolveShotsMeta();

if (!FLAW_SCAN) {
  errors.push('[ERR-43 FLAW_SCAN] flaw_scan.py could not be resolved! Pass --flaw-scan <path> or install toon-video-studio skill.');
} else {
  const flawDir = path.join(OUT_QA_DIR, `flaw_scan_${VIDEO_HASH}`);
  fs.rmSync(flawDir, { recursive: true, force: true });
  fs.mkdirSync(flawDir, { recursive: true });

  const probedFrames = Math.round(probedDuration * probedFps);
  const flawSheets = FLAW_SHEETS_OVERRIDE !== null
    ? FLAW_SHEETS_OVERRIDE
    : (probedFrames > 3600 ? 0 : (probedFrames > 1800 ? 4 : 6));

  const flawArgs = ['-I', FLAW_SCAN, VIDEO_PATH, flawDir, '--sheets', String(flawSheets)];
  const NORM_META_PATH = prepareFlawScanMeta(SHOTS_META_PATH, flawDir, probedFps);
  if (NORM_META_PATH) {
    flawArgs.push('--meta', NORM_META_PATH);
  }
  console.log(
    `Running flaw_scan.py (${FLAW_PY}) -> ${flawDir} [--sheets ${flawSheets}` +
    `${SHOTS_META_PATH ? `, --meta ${SHOTS_META_PATH}` : ''}]...`
  );
  const fsRes = runCmd(FLAW_PY, flawArgs);
  const flawJsonPath = path.join(flawDir, 'flaws.json');

  // IMPORTANT: flaw_scan.py exits 1 whenever ANY event is detected, and 0 when clean!
  // Always inspect flaws.json regardless of exit 0 or 1; fail hard if flaws.json is missing (script crashed).
  if (!fs.existsSync(flawJsonPath)) {
    const diag = (fsRes.error?.message || fsRes.stderr || fsRes.stdout || '').trim().slice(-400);
    errors.push(`[ERR-43 FLAW_SCAN CRASH] flaw_scan.py exited ${fsRes.status} without writing flaws.json! Output: ${diag}`);
  } else {
    let fdata;
    try {
      fdata = JSON.parse(fs.readFileSync(flawJsonPath, 'utf8'));
    } catch (err) {
      errors.push(`[ERR-43 FLAW_SCAN] Corrupt flaws.json at ${flawJsonPath}: ${err.message}`);
    }
    if (fdata) {
      const events = Array.isArray(fdata.events) ? fdata.events : [];
      const allFlickers = events.filter((e) => e.kind === 'flicker');
      const allPops = events.filter((e) => e.kind === 'pop');
      const severeFlickers = allFlickers.filter((e) => Number(e.sev) >= 0.45);
      const severePops = allPops.filter((e) => Number(e.sev) >= 0.35);

      // Optional cut-frame breakdown (in-shot vs on-cut within ±2 frames) if shots.json exists
      let cutFrames = null;
      if (NORM_META_PATH) {
        try {
          const mdata = JSON.parse(fs.readFileSync(NORM_META_PATH, 'utf8'));
          if (Array.isArray(mdata.shots)) {
            cutFrames = mdata.shots.map((s) => Number(s.a)).filter(Number.isFinite);
          }
        } catch {
          cutFrames = null;
        }
      }

      const isOnCut = (frameIdx) =>
        Array.isArray(cutFrames) && cutFrames.some((cf) => Math.abs(frameIdx - cf) <= 2);

      console.log(
        `  flaw_scan summary: ${fdata.frames ?? '?'} frames | total=${events.length} ` +
        `(flickers=${allFlickers.length}, severe>=0.45: ${severeFlickers.length}/${MAX_FLICKERS}; ` +
        `pops=${allPops.length}, severe>=0.35: ${severePops.length}/${MAX_POPS})`
      );
      if (cutFrames && cutFrames.length > 0) {
        const sfOnCut = severeFlickers.filter((e) => isOnCut(e.f)).length;
        const sfInShot = severeFlickers.length - sfOnCut;
        const spOnCut = severePops.filter((e) => isOnCut(e.f)).length;
        const spInShot = severePops.length - spOnCut;
        console.log(
          `  flaw_scan breakdown (shots.json ${cutFrames.length} cuts): ` +
          `severeFlickers [in-shot=${sfInShot}, on-cut=${sfOnCut}] | severePops [in-shot=${spInShot}, on-cut=${spOnCut}]`
        );
      } else {
        console.log('  flaw_scan breakdown: no qa/shots.json cut metadata (all reported events are unmasked)');
      }

      const worst = [...severeFlickers, ...severePops]
        .sort((a, b) => (b.sev || 0) - (a.sev || 0))
        .slice(0, 6);
      for (const e of worst) {
        const sec = probedFps > 0 ? (e.f / probedFps).toFixed(2) : '?';
        const loc = cutFrames ? (isOnCut(e.f) ? 'on-cut' : 'in-shot') : 'unclassified';
        console.log(`    - f${e.f} (${sec}s) ${e.kind} [${loc}] sev=${e.sev} blocks=${e.blocks} box=${JSON.stringify(e.box)}`);
      }

      if (severeFlickers.length > MAX_FLICKERS || severePops.length > MAX_POPS) {
        errors.push(
          `[ERR-43 FLAW_SCAN] Temporal defects exceeded limits: ` +
          `severeFlickers=${severeFlickers.length} (max ${MAX_FLICKERS}), ` +
          `severePops=${severePops.length} (max ${MAX_POPS})! Inspect sheets in ${flawDir}`
        );
      } else {
        passes.push(
          `flaw_scan.py passed (severeFlickers=${severeFlickers.length}/${MAX_FLICKERS}, ` +
          `severePops=${severePops.length}/${MAX_POPS}, totalEvents=${events.length})`
        );
      }
    }
  }
}

// -------------------------------------------------------------------------
// 4. MANDATORY /REA-VIDEO (`fetch.py` + `measure.py`) QUANTITATIVE AUDIT
// -------------------------------------------------------------------------
if (SKIP_REA) {
  warnings.push('[REA-VIDEO] Skipped via --skip-rea (CI unit-test mode only — do NOT use for final production sign-off!).');
} else {
  const REA_PY = resolvePython(['rea', 'toon', 'system']);
  const FETCH_PY = path.join(REA_SKILL, 'scripts', 'fetch.py');
  const MEASURE_PY = path.join(REA_SKILL, 'scripts', 'measure.py');

  if (!fs.existsSync(FETCH_PY) || !fs.existsSync(MEASURE_PY)) {
    errors.push(`[REA-VIDEO] rea-video scripts not found under ${REA_SKILL}! Install /rea-video skill.`);
  } else {
    // Fresh unique hash directory wiped clean before every run -> 0% stale cache poisoning!
    const reaWork = path.join(OUT_QA_DIR, `rea_${VIDEO_HASH}`);
    fs.rmSync(reaWork, { recursive: true, force: true });
    fs.mkdirSync(reaWork, { recursive: true });

    console.log(`Running /rea-video fetch.py + measure.py (--force --ocr ${WITH_OCR ? 'auto' : 'off'}) -> ${reaWork}...`);
    const f1 = runCmd(REA_PY, ['-I', FETCH_PY, VIDEO_PATH, reaWork]);
    if (f1.status !== 0 || f1.error) {
      errors.push(`[REA-VIDEO FETCH FAIL] fetch.py exited ${f1.status}: ${(f1.error?.message || f1.stderr || f1.stdout).slice(-400)}`);
    } else {
      const mArgs = [
        '-I', MEASURE_PY, reaWork,
        '--force',
        '--stems', 'off',
        '--ocr', WITH_OCR ? 'auto' : 'off',
        '--model', WHISPER_MODEL,
      ];
      const f2 = runCmd(REA_PY, mArgs);
      const measuresJsonPath = fs.existsSync(path.join(reaWork, 'measures.json'))
        ? path.join(reaWork, 'measures.json')
        : (fs.existsSync(path.join(reaWork, 'measure.json')) ? path.join(reaWork, 'measure.json') : null);
      const sumPath = path.join(reaWork, 'summary.md');

      if (f2.status !== 0 || f2.error || !measuresJsonPath) {
        const diag = (f2.error?.message || f2.stderr || f2.stdout || '').trim().slice(-500);
        errors.push(
          `[REA-VIDEO MEASURE FAIL] measure.py exited ${f2.status}` +
          `${f2.signal ? ` (signal ${f2.signal})` : ''} ` +
          `${!measuresJsonPath ? 'and did NOT produce measures.json' : ''}! Output: ${diag}`
        );
      } else {
        let mdata = null;
        try {
          mdata = JSON.parse(fs.readFileSync(measuresJsonPath, 'utf8'));
        } catch (err) {
          errors.push(`[REA-VIDEO] Failed to parse ${path.basename(measuresJsonPath)}: ${err.message}`);
        }

        if (mdata) {
          const meanShot = Number(mdata.shots?.mean);
          const pctOver4 = Number(mdata.shots?.over_4s_pct);
          const br = Number(mdata.colour?.luma_mean);
          const sat = Number(mdata.colour?.saturation);

          if (Number.isFinite(meanShot)) {
            if (!ALLOW_SLOW && meanShot > 2.35) {
              errors.push(`[REA-VIDEO PACING] Measured mean shot length is ${meanShot.toFixed(2)}s (> 2.35s Fast Viral cap vs v63-360-avenue 1.42s)!`);
            } else {
              passes.push(`/rea-video pacing verified: mean shot ${meanShot.toFixed(2)}s (shots=${mdata.shots?.count ?? '?'})`);
            }
          }
          if (Number.isFinite(pctOver4) && !ALLOW_SLOW && pctOver4 > 15.0) {
            errors.push(`[REA-VIDEO PACING] ${pctOver4.toFixed(1)}% of shots exceed 4.0s (dragging pace!).`);
          }
          if (Number.isFinite(br) && Number.isFinite(sat)) {
            if (br > 0.62 && sat < 0.28) {
              warnings.push(`[REA-VIDEO LOOK] Washed-out flat look warning: brightness=${br.toFixed(3)}, saturation=${sat.toFixed(3)}.`);
            } else {
              passes.push(`/rea-video tonal profile: brightness=${br.toFixed(3)}, saturation=${sat.toFixed(3)}`);
            }
          }
          if (Array.isArray(mdata.errors) && mdata.errors.length > 0) {
            warnings.push(`[REA-VIDEO] measure.py reported ${mdata.errors.length} sub-step warning(s): ${mdata.errors.slice(0, 3).join('; ')}`);
          }

          console.log(`\n  /rea-video visual QA boards ready for mandatory Flash QA Critic inspection:`);
          if (fs.existsSync(sumPath)) console.log(`    - ${sumPath}`);
          console.log(`    - ${measuresJsonPath}`);
          console.log(`    - ${path.join(reaWork, 'img', 'pacing_map.png')}`);
          console.log(`    - ${path.join(reaWork, 'img', 'hook_5s.jpg')}`);
          console.log(`    - ${path.join(reaWork, 'img', 'shots_01.jpg')}`);
          console.log(`    - ${path.join(reaWork, 'img', 'palette.jpg')}`);
        }
      }
    }
  }
}

// -------------------------------------------------------------------------
// SUMMARY & EXIT CODE
// -------------------------------------------------------------------------
console.log('');
for (const p of passes) console.log(`  [PASS] ${p}`);
for (const w of warnings) console.warn(`  [WARN] ${w}`);
for (const e of errors) console.error(`  [FAIL] ${e}`);

console.log(`\nResult: ${passes.length} passed, ${warnings.length} warnings, ${errors.length} BLOCKING errors.`);
if (errors.length > 0) {
  console.error(`\n[FINAL VERIFICATION FAILED] Do NOT mark video COMPLETE until all ${errors.length} issue(s) are fixed!\n`);
  process.exit(1);
}
console.log(`\n[FINAL VERIFICATION PASSED] Next: send pacing_map.png + shots_01.jpg + hook_5s.jpg to Flash Visual QA Critic!\n`);
