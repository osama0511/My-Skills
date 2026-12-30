#!/usr/bin/env node
/**
 * prepareVoice.mjs — Speech-First Arabic/English Narration Prep & Word-Timestamp Timeline Builder
 *
 * Concatenates multi-clip narration (with clean configurable silence gaps) into a 48kHz stereo PCM WAV,
 * runs local `faster-whisper` (`word_timestamps=True`, `vad_filter=True`), and computes:
 *   - `segments`        : sentence/phrase segments with exact UTF-8 Arabic/English text & timing
 *   - `words`           : flat word-level timestamps `{ word, start, end, probability, segmentId }`
 *   - `speechIntervals` : merged active speech windows `[start, end]` (merging gaps < 0.12s)
 *   - `pauses`          : safe silence windows `[start, end, dur]` where `dur >= 0.14s`
 *   - `suggestedCuts`   : natural viral-paced cut times (~1.3–2.2s apart) strictly inside `pauses`
 *
 * CLI:
 *   node scripts/prepareVoice.mjs --input <wav_or_mp3_or_dir> --out <voiceTimeline.json> \
 *     [--merged-audio <narration_full.wav>] [--language ar|en|auto] [--model small|medium] [--gap 0.28]
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const AUDIO_EXTS = new Set(['.wav', '.mp3', '.m4a', '.flac', '.ogg', '.aac', '.opus', '.wma']);

function parseArgs(argv) {
  const opts = {
    input: null,
    out: null,
    mergedAudio: null,
    language: 'auto',
    model: 'small',
    gap: 0.28,
    minGapMerge: 0.12,
    minPause: 0.14,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => (i + 1 < argv.length ? argv[++i] : '');
    if (a === '--input' || a === '-i') opts.input = next();
    else if (a.startsWith('--input=')) opts.input = a.slice(8);
    else if (a === '--out' || a === '-o') opts.out = next();
    else if (a.startsWith('--out=')) opts.out = a.slice(6);
    else if (a === '--merged-audio') opts.mergedAudio = next();
    else if (a.startsWith('--merged-audio=')) opts.mergedAudio = a.slice(15);
    else if (a === '--language' || a === '--lang') opts.language = next();
    else if (a.startsWith('--language=')) opts.language = a.slice(11);
    else if (a.startsWith('--lang=')) opts.language = a.slice(7);
    else if (a === '--model') opts.model = next();
    else if (a.startsWith('--model=')) opts.model = a.slice(8);
    else if (a === '--gap') opts.gap = Number(next());
    else if (a.startsWith('--gap=')) opts.gap = Number(a.slice(6));
    else if (a === '--help' || a === '-h') opts.help = true;
  }
  return opts;
}

function round3(n) {
  return Math.round(Number(n) * 1000) / 1000;
}

function naturalSort(a, b) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

export function resolveInputFiles(inputSpec) {
  if (!inputSpec) throw new Error('Missing --input <wav_or_mp3_or_dir>');
  const parts = String(inputSpec)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const files = [];
  for (const part of parts) {
    const resolved = path.resolve(part);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Input path not found: ${resolved}`);
    }
    const st = fs.statSync(resolved);
    if (st.isDirectory()) {
      const entries = fs
        .readdirSync(resolved)
        .filter((f) => AUDIO_EXTS.has(path.extname(f).toLowerCase()))
        .sort(naturalSort);
      if (entries.length === 0) {
        throw new Error(`No audio files (${[...AUDIO_EXTS].join(', ')}) found in directory: ${resolved}`);
      }
      for (const f of entries) files.push(path.join(resolved, f));
    } else {
      files.push(resolved);
    }
  }
  if (files.length === 0) throw new Error('No input audio files resolved.');
  return files;
}

export function probeDuration(filePath) {
  const r = spawnSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', filePath],
    { encoding: 'utf8' }
  );
  if (r.status !== 0) {
    throw new Error(`ffprobe failed on ${filePath}: ${(r.stderr || '').trim()}`);
  }
  const dur = parseFloat((r.stdout || '').trim());
  if (!Number.isFinite(dur) || dur <= 0) {
    throw new Error(`Invalid duration probed for ${filePath}: "${(r.stdout || '').trim()}"`);
  }
  return dur;
}

export function findWhisperPython() {
  const home = os.homedir();
  const candidates = [
    path.join(home, '.gemini', 'config', 'skills', 'rea-video', '.venv', 'Scripts', 'python.exe'),
    'C:\\Users\\sffm2\\.gemini\\config\\skills\\rea-video\\.venv\\Scripts\\python.exe',
    path.join(home, '.gemini', 'config', 'skills', 'rea-video', '.venv', 'bin', 'python'),
    path.join(home, '.gemini', 'config', 'skills', 'toon-video-studio', '.venv', 'Scripts', 'python.exe'),
    process.env.WHISPER_PYTHON,
    process.env.PYTHON,
    'python',
    'python3',
  ].filter(Boolean);

  const tried = [];
  const seen = new Set();
  for (const exe of candidates) {
    const key = exe.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if ((exe.includes('\\') || exe.includes('/')) && !fs.existsSync(exe)) continue;
    const check = spawnSync(exe, ['-c', 'import faster_whisper; print(faster_whisper.__version__)'], {
      encoding: 'utf8',
      timeout: 15000,
      env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' },
    });
    if (check.status === 0) {
      return { python: exe, version: (check.stdout || '').trim() };
    }
    tried.push(`${exe} (exit ${check.status})`);
  }
  throw new Error(
    `Could not find a Python interpreter with faster-whisper installed. Tried: ${tried.join(', ') || 'none'}`
  );
}

function getFilterComplexFileFlag() {
  const r = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  const m = (r.stdout || '').match(/ffmpeg version\s+(?:n)?(\d+)/i);
  const major = m ? parseInt(m[1], 10) : 7;
  return major >= 7 ? '-/filter_complex' : '-filter_complex_script';
}

function normalizeAndConcatClips(files, mergedAudioPath, gapSec) {
  fs.mkdirSync(path.dirname(mergedAudioPath), { recursive: true });
  const safeGap = Math.max(0, Number.isFinite(gapSec) ? gapSec : 0.28);

  if (files.length === 1) {
    const dur = probeDuration(files[0]);
    const r = spawnSync(
      'ffmpeg',
      [
        '-y',
        '-loglevel',
        'error',
        '-i',
        files[0],
        '-ar',
        '48000',
        '-ac',
        '2',
        '-c:a',
        'pcm_s16le',
        mergedAudioPath,
      ],
      { encoding: 'utf8' }
    );
    if (r.status !== 0) {
      throw new Error(`FFmpeg audio normalize failed: ${r.stderr}`);
    }
    const finalDur = probeDuration(mergedAudioPath);
    return {
      audioPath: mergedAudioPath,
      totalDuration: round3(finalDur),
      clips: [
        {
          index: 0,
          file: path.basename(files[0]),
          path: files[0],
          start: 0,
          end: round3(dur),
          duration: round3(dur),
        },
      ],
    };
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'prepare_voice_concat_'));
  try {
    const clips = [];
    let cursor = 0;
    const ffArgs = ['-y', '-loglevel', 'error'];
    const filterLines = [];
    const concatTags = [];

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const dur = probeDuration(f);
      ffArgs.push('-i', f);
      filterLines.push(`[${i}:a]aformat=sample_rates=48000:channel_layouts=stereo,asetpts=PTS-STARTPTS[c${i}]`);
      concatTags.push(`[c${i}]`);
      clips.push({
        index: i,
        file: path.basename(f),
        path: f,
        start: round3(cursor),
        end: round3(cursor + dur),
        duration: round3(dur),
      });
      cursor += dur;

      if (i < files.length - 1 && safeGap > 0.001) {
        filterLines.push(`aevalsrc=0:channel_layout=stereo:sample_rate=48000:duration=${safeGap.toFixed(4)}[g${i}]`);
        concatTags.push(`[g${i}]`);
        cursor += safeGap;
      }
    }

    filterLines.push(`${concatTags.join('')}concat=n=${concatTags.length}:v=0:a=1[aout]`);
    const scriptPath = path.join(tmpDir, 'concat_filter.txt');
    fs.writeFileSync(scriptPath, filterLines.join(';\n') + '\n', 'utf8');

    const flag = getFilterComplexFileFlag();
    const r = spawnSync(
      'ffmpeg',
      [
        ...ffArgs,
        flag,
        scriptPath,
        '-map',
        '[aout]',
        '-ar',
        '48000',
        '-ac',
        '2',
        '-c:a',
        'pcm_s16le',
        mergedAudioPath,
      ],
      { encoding: 'utf8', maxBuffer: 25 * 1024 * 1024 }
    );
    if (r.status !== 0) {
      throw new Error(`FFmpeg clip concatenation failed: ${r.stderr}`);
    }
    const finalDur = probeDuration(mergedAudioPath);
    return {
      audioPath: mergedAudioPath,
      totalDuration: round3(finalDur),
      clips,
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export function computeSpeechIntervals(words, segments = [], mergeGap = 0.12) {
  const source =
    Array.isArray(words) && words.length > 0
      ? words.map((w) => [Number(w.start), Number(w.end)])
      : (segments || []).map((s) => [Number(s.start), Number(s.end)]);

  const valid = source
    .filter(([s, e]) => Number.isFinite(s) && Number.isFinite(e) && e > s)
    .sort((a, b) => a[0] - b[0]);

  if (valid.length === 0) return [];
  const merged = [[round3(valid[0][0]), round3(valid[0][1])]];
  for (let i = 1; i < valid.length; i++) {
    const [s, e] = valid[i];
    const prev = merged[merged.length - 1];
    if (s - prev[1] < mergeGap) {
      prev[1] = round3(Math.max(prev[1], e));
    } else {
      merged.push([round3(s), round3(e)]);
    }
  }
  return merged;
}

export function computePauses(speechIntervals, totalDuration, minPause = 0.14) {
  const pauses = [];
  const durTotal = Number(totalDuration) || 0;
  if (!speechIntervals || speechIntervals.length === 0) {
    if (durTotal >= minPause) {
      pauses.push([0, round3(durTotal), round3(durTotal)]);
    }
    return pauses;
  }

  // Leading pause
  const firstStart = speechIntervals[0][0];
  if (firstStart >= minPause) {
    pauses.push([0, round3(firstStart), round3(firstStart)]);
  }

  // Internal pauses between speech intervals
  for (let i = 0; i < speechIntervals.length - 1; i++) {
    const ps = speechIntervals[i][1];
    const pe = speechIntervals[i + 1][0];
    const d = pe - ps;
    if (d >= minPause) {
      pauses.push([round3(ps), round3(pe), round3(d)]);
    }
  }

  // Trailing pause
  const lastEnd = speechIntervals[speechIntervals.length - 1][1];
  if (durTotal - lastEnd >= minPause) {
    pauses.push([round3(lastEnd), round3(durTotal), round3(durTotal - lastEnd)]);
  }
  return pauses;
}

const CUT_PROCLITIC_RE = /^(في|من|على|إلى|عن|مع|كل|أن|إن|لا|لم|لن|قد|هل|بل|أو|ثم|و|ب|ل|ك|the|a|an|to|of|in|on|at|for|with|and|or|but|is|are|was|were)$/i;

export function computeSuggestedCuts(pauses, words, totalDuration, {
  minInterval = 1.3,
  targetInterval = 1.65,
  maxInterval = 2.2,
  edgeMargin = 0.85,
} = {}) {
  const dur = Number(totalDuration) || 0;
  if (dur <= minInterval + edgeMargin) return [];

  // Build tiered cut candidates strictly OUTSIDE every word:
  //   Tier 1 (kind='pause'): true acoustic silence >= 0.14s (highest priority)
  //   Tier 2 (kind='segment'|'punct'): Whisper sentence/segment breaks or Arabic/EN punctuation between consecutive words
  //   Tier 3 (kind='word'): clean inter-word gaps (skipping dangling proclitics/prepositions) for dense fast Arabic narration
  const candidates = [];
  const seenKey = new Set();
  const pushCand = (c) => {
    if (c.t < edgeMargin || c.t > dur - edgeMargin) return;
    // Verify strictly not inside any word (allow <= 0.005s boundary tolerance)
    for (const w of words || []) {
      if (w.start + 0.005 < c.t && c.t < w.end - 0.005) return;
    }
    const key = Math.round(c.t * 50); // 20ms dedupe bucket
    if (seenKey.has(key)) return;
    seenKey.add(key);
    candidates.push(c);
  };

  for (const [ps, pe, pd] of pauses || []) {
    if (ps <= 0.001 || pe >= dur - 0.001) continue;
    const mid = round3(ps + pd * 0.5);
    let prevWordPunct = false;
    for (const w of words || []) {
      if (w.end <= ps + 0.06 && w.end >= ps - 0.25 && /[.!؟،؛:?]$/.test(String(w.word || '').trim())) {
        prevWordPunct = true;
      }
    }
    pushCand({ t: mid, ps, pe, dur: pd, punct: prevWordPunct, tier: 3, kind: 'pause' });
  }

  if (Array.isArray(words) && words.length > 1) {
    for (let i = 0; i < words.length - 1; i++) {
      const w0 = words[i];
      const w1 = words[i + 1];
      const gap = w1.start - w0.end;
      if (gap < -0.02) continue;
      const mid = round3((w0.end + w1.start) * 0.5);
      const w0Text = String(w0.word || '').trim();
      const hasPunct = /[.!؟،؛:?]$/.test(w0Text);
      const isSegBreak = w0.segmentId !== undefined && w1.segmentId !== undefined && w0.segmentId !== w1.segmentId;
      const bare = w0Text.replace(/[.!؟،؛:?,"'«»()]/g, '');
      const isProclitic = CUT_PROCLITIC_RE.test(bare);
      if (isSegBreak || hasPunct) {
        pushCand({ t: mid, ps: w0.end, pe: w1.start, dur: Math.max(0, gap), punct: true, tier: 2, kind: isSegBreak ? 'segment' : 'punct' });
      } else if (!isProclitic) {
        pushCand({ t: mid, ps: w0.end, pe: w1.start, dur: Math.max(0, gap), punct: false, tier: 1, kind: 'word' });
      }
    }
  }

  if (candidates.length === 0) return [];
  candidates.sort((a, b) => a.t - b.t);

  const cuts = [];
  let lastCut = 0;

  while (lastCut + minInterval < dur - edgeMargin) {
    const winLo = lastCut + minInterval;
    const winHi = Math.min(dur - edgeMargin, lastCut + maxInterval);
    const ideal = lastCut + targetInterval;

    // Primary window: strictly inside [minInterval, maxInterval]
    let pool = candidates.filter((c) => c.t >= winLo && c.t <= winHi);
    if (pool.length === 0) {
      const nextAfter = candidates.find((c) => c.t > winHi && c.t <= dur - edgeMargin);
      if (!nextAfter) break;
      cuts.push(nextAfter.t);
      lastCut = nextAfter.t;
      continue;
    }

    // Score candidates: tier priority (pause > segment/punct > clean word) + closeness to targetInterval
    let best = pool[0];
    let bestScore = -Infinity;
    for (const c of pool) {
      const distPenalty = Math.abs(c.t - ideal) * 1.35;
      const tierBonus = c.tier === 3 ? 1.1 : (c.tier === 2 ? 0.65 : 0.0);
      const pauseBonus = Math.min(0.45, c.dur * 0.6);
      const punctBonus = c.punct ? 0.25 : 0;
      const score = tierBonus + pauseBonus + punctBonus - distPenalty;
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    cuts.push(best.t);
    lastCut = best.t;
  }

  return cuts;
}

function runFasterWhisper(pythonExe, audioPath, { language = 'auto', model = 'small' } = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'prepare_voice_fw_'));
  const pyScript = path.join(tmpDir, 'transcribe.py');
  const outJson = path.join(tmpDir, 'whisper_raw.json');

  const pyCode = `
import json, sys
from faster_whisper import WhisperModel

audio_path = sys.argv[1]
out_json = sys.argv[2]
lang_arg = sys.argv[3]
model_name = sys.argv[4]

lang = None if (not lang_arg or lang_arg.lower() == "auto") else lang_arg

model = WhisperModel(model_name, device="cpu", compute_type="int8")
segments_iter, info = model.transcribe(
    audio_path,
    language=lang,
    word_timestamps=True,
    vad_filter=True,
    vad_parameters={"min_silence_duration_ms": 140},
)

segments = []
words = []
for idx, seg in enumerate(segments_iter):
    seg_words = []
    for w in (seg.words or []):
        w_text = (w.word or "").strip()
        if not w_text:
            continue
        ws = round(float(w.start), 3)
        we = round(max(ws + 0.04, float(w.end)), 3)
        wp = round(float(getattr(w, "probability", 1.0) or 1.0), 4)
        w_obj = {"word": w_text, "start": ws, "end": we, "probability": wp, "segmentId": idx}
        seg_words.append(w_obj)
        words.append(w_obj)
    segments.append({
        "id": idx,
        "start": round(float(seg.start), 3),
        "end": round(float(seg.end), 3),
        "text": (seg.text or "").strip(),
        "words": seg_words,
    })

payload = {
    "language": getattr(info, "language", lang or "unknown"),
    "languageProbability": round(float(getattr(info, "language_probability", 1.0) or 1.0), 4),
    "duration": round(float(getattr(info, "duration", 0.0) or 0.0), 3),
    "segments": segments,
    "words": words,
}
with open(out_json, "w", encoding="utf-8", newline="\\n") as fh:
    json.dump(payload, fh, ensure_ascii=False, indent=2)
`.trimStart();

  try {
    fs.writeFileSync(pyScript, pyCode, 'utf8');
    const r = spawnSync(pythonExe, ['-X', 'utf8', pyScript, audioPath, outJson, language, model], {
      encoding: 'utf8',
      maxBuffer: 50 * 1024 * 1024,
      env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' },
    });
    if (r.status !== 0) {
      throw new Error(`faster-whisper exited ${r.status}:\n${(r.stderr || r.stdout || '').slice(-1500)}`);
    }
    if (!fs.existsSync(outJson)) {
      throw new Error('faster-whisper completed without writing output JSON.');
    }
    return JSON.parse(fs.readFileSync(outJson, 'utf8'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export function prepareVoice(opts) {
  const inputFiles = resolveInputFiles(opts.input);
  const outPath = path.resolve(opts.out || 'voiceTimeline.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  let audioForWhisper = inputFiles[0];
  let totalDuration = 0;
  let clips = [];

  if (inputFiles.length > 1 || opts.mergedAudio) {
    const mergedTarget = path.resolve(
      opts.mergedAudio || path.join(path.dirname(outPath), 'narration_full.wav')
    );
    console.log(
      `[prepareVoice] Preparing ${inputFiles.length} clip(s) (gap=${opts.gap}s) -> ${mergedTarget}`
    );
    const merged = normalizeAndConcatClips(inputFiles, mergedTarget, opts.gap);
    audioForWhisper = merged.audioPath;
    totalDuration = merged.totalDuration;
    clips = merged.clips;
  } else {
    totalDuration = round3(probeDuration(audioForWhisper));
    clips = [
      {
        index: 0,
        file: path.basename(audioForWhisper),
        path: audioForWhisper,
        start: 0,
        end: totalDuration,
        duration: totalDuration,
      },
    ];
  }

  const { python, version } = findWhisperPython();
  console.log(
    `[prepareVoice] Running faster-whisper v${version} (model=${opts.model}, lang=${opts.language}) via ${python}`
  );
  const raw = runFasterWhisper(python, audioForWhisper, {
    language: opts.language,
    model: opts.model,
  });

  if (!totalDuration && raw.duration) totalDuration = round3(raw.duration);

  const words = (raw.words || []).sort((a, b) => a.start - b.start);
  const segments = raw.segments || [];
  const speechIntervals = computeSpeechIntervals(words, segments, opts.minGapMerge ?? 0.12);
  const pauses = computePauses(speechIntervals, totalDuration, opts.minPause ?? 0.14);
  const suggestedCuts = computeSuggestedCuts(pauses, words, totalDuration);

  const timeline = {
    version: 1,
    language: raw.language || (opts.language === 'auto' ? 'unknown' : opts.language),
    audioPath: audioForWhisper,
    totalDuration: round3(totalDuration),
    clips,
    segments,
    words,
    speechIntervals,
    pauses,
    suggestedCuts,
  };

  // Write BOM-free UTF-8 JSON
  fs.writeFileSync(outPath, JSON.stringify(timeline, null, 2) + '\n', 'utf8');
  console.log(
    `[prepareVoice] Wrote ${outPath} | lang=${timeline.language} | dur=${timeline.totalDuration}s | ` +
      `segments=${segments.length} | words=${words.length} | intervals=${speechIntervals.length} | ` +
      `pauses=${pauses.length} | suggestedCuts=${suggestedCuts.length}`
  );
  return timeline;
}

function isMainModule() {
  if (!process.argv[1]) return false;
  return path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1]);
}

if (isMainModule()) {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || !opts.input || !opts.out) {
    console.log(
      'Usage: node scripts/prepareVoice.mjs --input <wav_or_mp3_or_dir> --out <voiceTimeline.json> ' +
        '[--merged-audio <narration_full.wav>] [--language ar|en|auto] [--model small|medium] [--gap 0.28]'
    );
    process.exit(opts.help ? 0 : 1);
  }
  try {
    prepareVoice(opts);
  } catch (err) {
    console.error(`[prepareVoice ERROR] ${err.message}`);
    process.exit(1);
  }
}
