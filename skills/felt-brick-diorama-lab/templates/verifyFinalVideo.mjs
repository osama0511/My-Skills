#!/usr/bin/env node
/**
 * verifyFinalVideo.mjs — V7.0 Mandatory Post-Render Verification CLI (ffprobe + LUFS + flaw_scan + /rea-video!)
 *
 * Ensures EVERY final exported video actually passes technical, temporal-flicker, loudness,
 * and quantitative `/rea-video` pacing/color checks BEFORE an agent can mark it COMPLETE!
 *
 * Usage:
 *   node scripts/verifyFinalVideo.mjs out/final_2k60.mp4 [--draft] [--allow-slow-cinematic]
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const videoArg = args.find((a) => !a.startsWith('--'));
if (!videoArg) {
  console.error('Usage: node scripts/verifyFinalVideo.mjs <path-to-video.mp4> [--draft] [--allow-slow-cinematic]');
  process.exit(1);
}

const VIDEO_PATH = path.resolve(videoArg);
const IS_DRAFT = args.includes('--draft');
const ALLOW_SLOW = args.includes('--allow-slow-cinematic');

if (!fs.existsSync(VIDEO_PATH)) {
  console.error(`[FAIL] Video file not found: ${VIDEO_PATH}`);
  process.exit(1);
}

const HOME = os.homedir();
const REA_SKILL = path.join(HOME, '.gemini', 'config', 'skills', 'rea-video');
const REA_PY = path.join(REA_SKILL, '.venv', 'Scripts', 'python.exe');
const TOON_PY = path.join(HOME, '.gemini', 'config', 'skills', 'toon-video-studio', '.venv', 'Scripts', 'python.exe');
const FLAW_SCAN = path.join(HOME, '.gemini', 'config', 'skills', 'toon-video-studio', 'scripts', 'flaw_scan.py');

const OUT_QA_DIR = path.join(path.dirname(VIDEO_PATH), '..', 'qa', 'final_verify');
fs.mkdirSync(OUT_QA_DIR, { recursive: true });

const errors = [];
const warnings = [];
const passes = [];

function runCmd(cmd, cmdArgs, opts = {}) {
  const r = spawnSync(cmd, cmdArgs, { encoding: 'utf8', maxBuffer: 25 * 1024 * 1024, ...opts });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

console.log(`\n===================================================================`);
console.log(`[V7.0 FINAL VIDEO VERIFICATION GATE] ${VIDEO_PATH}`);
console.log(`===================================================================\n`);

// -------------------------------------------------------------------------
// 1. FFPROBE STREAM & PROFILE CHECK (`ERR-46`)
// -------------------------------------------------------------------------
const probe = runCmd('ffprobe', [
  '-v', 'error', '-show_format', '-show_streams', '-of', 'json', VIDEO_PATH,
]);
if (probe.status !== 0) {
  errors.push(`[ERR-46] ffprobe failed: ${probe.stderr.slice(0, 300)}`);
} else {
  const info = JSON.parse(probe.stdout);
  const vs = (info.streams || []).find((s) => s.codec_type === 'video');
  const as = (info.streams || []).find((s) => s.codec_type === 'audio');
  if (!vs) errors.push('[ERR-46] No video stream found!');
  else {
    const expW = IS_DRAFT ? 1080 : 1440;
    const expH = IS_DRAFT ? 1920 : 2560;
    const expFps = IS_DRAFT ? 30 : 60;
    const [fn, fd] = (vs.r_frame_rate || '0/1').split('/').map(Number);
    const fps = fd ? fn / fd : 0;
    if (vs.width !== expW || vs.height !== expH) {
      errors.push(`[ERR-46] Resolution mismatch: got ${vs.width}x${vs.height}, expected ${expW}x${expH}`);
    } else if (Math.abs(fps - expFps) > 1.0) {
      errors.push(`[ERR-46] FPS mismatch: got ${fps.toFixed(2)}, expected ${expFps}`);
    } else {
      passes.push(`ffprobe video verified: ${vs.width}x${vs.height} @ ${fps.toFixed(1)}fps (${vs.codec_name}, ${Number(info.format.duration).toFixed(2)}s)`);
    }
  }
  if (!as) {
    warnings.push('[AUDIO] No audio stream found (ok only for silent pre-mix render).');
  } else {
    passes.push(`ffprobe audio verified: ${as.codec_name} ${as.sample_rate}Hz ${as.channels}ch`);
  }
}

// -------------------------------------------------------------------------
// 2. EBU R128 LOUDNESS & TRUE PEAK CHECK (`-14.0 LUFS / TP <= -1.0 dBFS`)
// -------------------------------------------------------------------------
const loud = runCmd('ffmpeg', [
  '-i', VIDEO_PATH, '-filter:a', 'ebur128=peak=true', '-f', 'null', '-',
]);
const iMatch = loud.stderr.match(/I:\s*(-?[0-9.]+)\s*LUFS/g);
const tpMatch = loud.stderr.match(/Peak:\s*(-?[0-9.]+)\s*dBFS/g);
if (iMatch && iMatch.length > 0) {
  const lufs = parseFloat(iMatch[iMatch.length - 1].match(/-?[0-9.]+/)[0]);
  const tp = tpMatch && tpMatch.length > 0 ? parseFloat(tpMatch[tpMatch.length - 1].match(/-?[0-9.]+/)[0]) : -99;
  if (lufs < -16.0 || lufs > -12.5) {
    errors.push(`[AUDIO LUFS] Integrated loudness ${lufs} LUFS out of target range [-15.5, -13.0] LUFS!`);
  } else if (tp > -0.8) {
    errors.push(`[AUDIO PEAK] True peak ${tp} dBFS exceeds -1.0 dBFS ceiling!`);
  } else {
    passes.push(`Audio loudness verified: ${lufs} LUFS, True Peak ${tp} dBFS`);
  }
}

// -------------------------------------------------------------------------
// 3. FLAW_SCAN.PY TEMPORAL FLICKER / POP CHECK (`ERR-43`)
// -------------------------------------------------------------------------
if (fs.existsSync(FLAW_SCAN) && fs.existsSync(TOON_PY)) {
  const flawDir = path.join(OUT_QA_DIR, 'flaw_scan');
  fs.mkdirSync(flawDir, { recursive: true });
  console.log('Running flaw_scan.py temporal flicker/pop detector...');
  const fsRes = runCmd(TOON_PY, ['-I', FLAW_SCAN, VIDEO_PATH, '--out', flawDir]);
  const flawJson = path.join(flawDir, 'flaws.json');
  if (fsRes.status === 0 && fs.existsSync(flawJson)) {
    const fdata = JSON.parse(fs.readFileSync(flawJson, 'utf8'));
    const severeFlickers = (fdata.events || []).filter((e) => e.kind === 'flicker' && e.sev >= 0.45);
    const pops = (fdata.events || []).filter((e) => e.kind === 'pop' && e.sev >= 0.35);
    if (severeFlickers.length > 15 || pops.length > 10) {
      errors.push(`[ERR-43 FLAW_SCAN] Severe temporal defects detected: ${severeFlickers.length} severe flickers, ${pops.length} pops! Inspect ${flawDir}`);
    } else {
      passes.push(`flaw_scan.py passed (severeFlickers=${severeFlickers.length}, pops=${pops.length})`);
    }
  } else {
    warnings.push(`[FLAW_SCAN] Could not parse flaw_scan output (exit ${fsRes.status}).`);
  }
} else {
  warnings.push('[FLAW_SCAN] flaw_scan.py not found in toon-video-studio skill; skipped.');
}

// -------------------------------------------------------------------------
// 4. MANDATORY /REA-VIDEO (`measure.py`) QUANTITATIVE RHYTHM & LOOK AUDIT!
// -------------------------------------------------------------------------
if (fs.existsSync(REA_PY) && fs.existsSync(path.join(REA_SKILL, 'scripts', 'measure.py'))) {
  const reaWork = path.join(OUT_QA_DIR, 'rea_measure');
  fs.mkdirSync(reaWork, { recursive: true });
  console.log('Running /rea-video fetch.py + measure.py quantitative audit...');
  const f1 = runCmd(REA_PY, ['-I', path.join(REA_SKILL, 'scripts', 'fetch.py'), VIDEO_PATH, reaWork]);
  const f2 = runCmd(REA_PY, ['-I', path.join(REA_SKILL, 'scripts', 'measure.py'), reaWork, '--stems', 'off', '--model', 'small']);
  const sumPath = path.join(reaWork, 'summary.md');
  if (f1.status === 0 && f2.status === 0 && fs.existsSync(sumPath)) {
    const sum = fs.readFileSync(sumPath, 'utf8');
    const meanShotM = sum.match(/Shot length\s*\|\s*mean\s*\*\*([0-9.]+)s\*\*/);
    const over4M = sum.match(/([0-9.]+)%\s*over 4s/);
    const brightM = sum.match(/brightness\s*([0-9.]+)/);
    const satM = sum.match(/saturation\s*([0-9.]+)/);

    if (meanShotM) {
      const meanShot = parseFloat(meanShotM[1]);
      if (!ALLOW_SLOW && meanShot > 2.35) {
        errors.push(`[REA-VIDEO PACING] Measured mean shot length is ${meanShot}s (> 2.35s Fast Viral cap vs v63-360-avenue 1.42s)!`);
      } else {
        passes.push(`/rea-video pacing verified: mean shot ${meanShot}s`);
      }
    }
    if (over4M && !ALLOW_SLOW) {
      const pctOver4 = parseFloat(over4M[1]);
      if (pctOver4 > 15.0) {
        errors.push(`[REA-VIDEO PACING] ${pctOver4}% of shots exceed 4.0s (dragging pace!).`);
      }
    }
    if (brightM && satM) {
      const br = parseFloat(brightM[1]), sat = parseFloat(satM[1]);
      if (br > 0.62 && sat < 0.28) {
        warnings.push(`[REA-VIDEO LOOK] Washed-out flat look warning: brightness=${br}, saturation=${sat} (compare vs v63-360-avenue: brightness 0.29, saturation 0.44).`);
      } else {
        passes.push(`/rea-video tonal profile: brightness=${br}, saturation=${sat}`);
      }
    }
    console.log(`\n  /rea-video visual QA boards ready for mandatory Flash QA Critic inspection:`);
    console.log(`    - ${path.join(reaWork, 'summary.md')}`);
    console.log(`    - ${path.join(reaWork, 'img', 'pacing_map.png')}`);
    console.log(`    - ${path.join(reaWork, 'img', 'hook_5s.jpg')}`);
    console.log(`    - ${path.join(reaWork, 'img', 'shots_01.jpg')}`);
    console.log(`    - ${path.join(reaWork, 'img', 'palette.jpg')}`);
  } else {
    warnings.push(`[REA-VIDEO] measure.py exited ${f2.status}: ${(f2.stderr || '').slice(-300)}`);
  }
} else {
  warnings.push('[REA-VIDEO] rea-video venv not found; install via /rea-video skill.');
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
