#!/usr/bin/env node
/**
 * studioAudio.mjs — 3-Stem Broadcast Audio Mixer + Real Sidechain Ducking + 2-Pass -14.0 LUFS Master
 *
 * Features:
 *   - Uses FFmpeg filtergraph file (`-/filter_complex` on FFmpeg 7+/8+/9+, `-filter_complex_script` on <7,
 *     UTF-8 NO BOM) so 200+ SFX events NEVER hit Windows' 32KB command-line limit!
 *   - Deduplicates repeated SFX inputs via `asplit` to stay fast & well under OS file handle limits.
 *   - 3-Stem Architecture with real `sidechaincompress` ducking:
 *       1. VO Stem       : highpass 80Hz, clarity EQ (+2dB @ 3.2kHz), smooth vocal compressor, leveled near -14.5 LUFS
 *       2. SFX Stem      : per-cue gainDb/trim/fade/pan/adelay, ducked -3.5 dB under active VO
 *       3. Ambience Stem : looped/trimmed to exact duration, ducked --duck-db (default -8 dB, 25ms/260ms) under active VO
 *   - True 2-Pass Linear `loudnorm` (`I=-14.0:TP=-1.5:LRA=9`) + `alimiter=limit=0.80`
 *   - Verifies final Integrated Loudness (LUFS) & True Peak (dBFS) via `ebur128`
 *   - Optional lossless video + AAC 192k MP4 mux (`--video <in.mp4> --mux-out <final.mp4>`)
 *
 * CLI:
 *   node scripts/studioAudio.mjs --out <mix.wav_or_m4a> [--vo <voice.wav>] [--ambience <amb.mp3>] \
 *     [--sfx <sfx_manifest.json>] [--video <in.mp4> --mux-out <final.mp4>] \
 *     [--target-lufs -14.0] [--target-tp -1.5] [--duck-db -8]
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const opts = {
    out: null,
    vo: null,
    ambience: null,
    sfx: null,
    video: null,
    muxOut: null,
    targetLufs: -14.0,
    targetTp: -1.5,
    duckDb: -8.0,
    sfxDuckDb: -3.5,
    ambGainDb: -16.0,
    duration: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => (i + 1 < argv.length ? argv[++i] : '');
    if (a === '--out' || a === '-o') opts.out = next();
    else if (a.startsWith('--out=')) opts.out = a.slice(6);
    else if (a === '--vo') opts.vo = next();
    else if (a.startsWith('--vo=')) opts.vo = a.slice(5);
    else if (a === '--ambience' || a === '--amb') opts.ambience = next();
    else if (a.startsWith('--ambience=')) opts.ambience = a.slice(11);
    else if (a === '--sfx') opts.sfx = next();
    else if (a.startsWith('--sfx=')) opts.sfx = a.slice(6);
    else if (a === '--video') opts.video = next();
    else if (a.startsWith('--video=')) opts.video = a.slice(8);
    else if (a === '--mux-out') opts.muxOut = next();
    else if (a.startsWith('--mux-out=')) opts.muxOut = a.slice(10);
    else if (a === '--target-lufs') opts.targetLufs = Number(next());
    else if (a.startsWith('--target-lufs=')) opts.targetLufs = Number(a.slice(14));
    else if (a === '--target-tp') opts.targetTp = Number(next());
    else if (a.startsWith('--target-tp=')) opts.targetTp = Number(a.slice(12));
    else if (a === '--duck-db') opts.duckDb = Number(next());
    else if (a.startsWith('--duck-db=')) opts.duckDb = Number(a.slice(10));
    else if (a === '--sfx-duck-db') opts.sfxDuckDb = Number(next());
    else if (a.startsWith('--sfx-duck-db=')) opts.sfxDuckDb = Number(a.slice(14));
    else if (a === '--amb-gain-db') opts.ambGainDb = Number(next());
    else if (a.startsWith('--amb-gain-db=')) opts.ambGainDb = Number(a.slice(14));
    else if (a === '--duration') opts.duration = Number(next());
    else if (a.startsWith('--duration=')) opts.duration = Number(a.slice(11));
    else if (a === '--help' || a === '-h') opts.help = true;
  }
  return opts;
}

function runFfmpeg(args, label = 'ffmpeg') {
  const r = spawnSync('ffmpeg', args, {
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024,
  });
  if (r.status !== 0) {
    throw new Error(`${label} failed (exit ${r.status}):\n${(r.stderr || r.stdout || '').slice(-1500)}`);
  }
  return { stdout: r.stdout || '', stderr: r.stderr || '' };
}

function probeDuration(filePath) {
  const r = spawnSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', filePath],
    { encoding: 'utf8' }
  );
  if (r.status !== 0) return 0;
  const d = parseFloat((r.stdout || '').trim());
  return Number.isFinite(d) && d > 0 ? d : 0;
}

function getFilterComplexFileFlag() {
  const r = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  const m = (r.stdout || '').match(/ffmpeg version\s+(?:n)?(\d+)/i);
  const major = m ? parseInt(m[1], 10) : 7;
  return major >= 7 ? '-/filter_complex' : '-filter_complex_script';
}

function resolveSfxFile(rawPath, manifestDir) {
  if (!rawPath) return null;
  const str = String(rawPath).trim();
  const home = os.homedir();
  const skillSfxRoot = path.join(home, '.gemini', 'config', 'skills', 'felt-brick-diorama-lab', 'assets', 'sfx');
  const localSkillSfx = path.resolve(__dirname, '..', 'assets', 'sfx');
  const searchDirs = [
    manifestDir,
    process.cwd(),
    path.join(process.cwd(), 'assets', 'sfx'),
    path.join(process.cwd(), 'assets', 'sfx_custom'),
    localSkillSfx,
    path.join(localSkillSfx, 'objects'),
    path.join(localSkillSfx, 'reactions'),
    skillSfxRoot,
    path.join(skillSfxRoot, 'objects'),
    path.join(skillSfxRoot, 'reactions'),
  ].filter(Boolean);

  if (path.isAbsolute(str) && fs.existsSync(str)) return str;

  const exts = path.extname(str) ? [''] : ['.mp3', '.wav', '.ogg', '.m4a'];
  for (const dir of searchDirs) {
    for (const ext of exts) {
      const cand = path.join(dir, str + ext);
      if (fs.existsSync(cand)) return cand;
    }
  }
  return null;
}

function loadSfxManifest(manifestPath) {
  if (!manifestPath) return [];
  const abs = path.resolve(manifestPath);
  if (!fs.existsSync(abs)) {
    throw new Error(`SFX manifest not found: ${abs}`);
  }
  const raw = JSON.parse(fs.readFileSync(abs, 'utf8').replace(/^\uFEFF/, ''));
  const list = Array.isArray(raw) ? raw : (raw.cues || raw.sfx || raw.events || []);
  const manifestDir = path.dirname(abs);
  const resolved = [];
  let missingCount = 0;

  for (const item of list) {
    const rawRef = item.path || item.file || item.id || item.name;
    const fp = resolveSfxFile(rawRef, manifestDir);
    if (!fp) {
      missingCount++;
      console.warn(`[studioAudio WARN] Skipping unresolved SFX asset: ${rawRef}`);
      continue;
    }
    const time = Math.max(0, Number(item.time ?? item.t ?? 0) || 0);
    const gainDb =
      item.gainDb !== undefined
        ? Number(item.gainDb)
        : item.gain !== undefined
          ? 20 * Math.log10(Math.max(0.001, Number(item.gain)))
          : 0;
    resolved.push({
      path: fp,
      time,
      gainDb: Number.isFinite(gainDb) ? gainDb : 0,
      stem: item.stem === 'ambience' ? 'ambience' : 'sfx',
      duration: item.duration !== undefined ? Number(item.duration) : null,
      fadeIn: item.fadeIn !== undefined ? Number(item.fadeIn) : 0,
      fadeOut: item.fadeOut !== undefined ? Number(item.fadeOut) : 0,
      pan: Math.max(-1, Math.min(1, Number(item.pan ?? 0) || 0)),
    });
  }
  if (missingCount > 0) {
    console.warn(`[studioAudio] Resolved ${resolved.length} SFX cue(s); ${missingCount} missing.`);
  }
  return resolved;
}

/**
 * Computes sidechaincompress ratio that produces approximately `duckAbsDb` dB of gain reduction
 * when VO speech RMS sits ~16 dB above threshold (0.02 linear ~= -34 dBFS).
 */
function duckDbToRatio(duckDb) {
  const d = Math.max(0.5, Math.min(15.0, Math.abs(Number(duckDb) || 8.0)));
  const ratio = 1.0 / Math.max(0.06, 1.0 - d / 16.0);
  return Math.max(1.25, Math.min(18.0, ratio)).toFixed(2);
}

function measureLoudnessEbur128(audioPath) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', audioPath, '-filter:a', 'ebur128=peak=true', '-f', 'null', '-'], {
    encoding: 'utf8',
    maxBuffer: 25 * 1024 * 1024,
  });
  const stderr = r.stderr || '';
  const iMatches = stderr.match(/I:\s*(-?[0-9.]+)\s*LUFS/g);
  const tpMatches = stderr.match(/Peak:\s*(-?[0-9.]+)\s*dBFS/g);
  const iLufs = iMatches && iMatches.length ? parseFloat(iMatches[iMatches.length - 1].match(/-?[0-9.]+/)[0]) : null;
  const truePeak =
    tpMatches && tpMatches.length ? parseFloat(tpMatches[tpMatches.length - 1].match(/-?[0-9.]+/)[0]) : null;
  return { iLufs, truePeak };
}

function encodeOutputArgs(outPath) {
  const ext = path.extname(outPath).toLowerCase();
  if (ext === '.m4a' || ext === '.aac') {
    return ['-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-movflags', '+faststart'];
  }
  if (ext === '.mp3') {
    return ['-c:a', 'libmp3lame', '-b:a', '256k', '-ar', '48000', '-ac', '2'];
  }
  return ['-c:a', 'pcm_s16le', '-ar', '48000', '-ac', '2'];
}

export function mixStudioAudio(opts) {
  if (!opts.out) throw new Error('Missing --out <mix.wav_or_m4a>');
  const outPath = path.resolve(opts.out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const voPath = opts.vo ? path.resolve(opts.vo) : null;
  const ambPath = opts.ambience ? path.resolve(opts.ambience) : null;
  const videoPath = opts.video ? path.resolve(opts.video) : null;

  if (voPath && !fs.existsSync(voPath)) throw new Error(`VO audio not found: ${voPath}`);
  if (ambPath && !fs.existsSync(ambPath)) throw new Error(`Ambience audio not found: ${ambPath}`);
  if (videoPath && !fs.existsSync(videoPath)) throw new Error(`Video not found: ${videoPath}`);

  const sfxEvents = opts.sfx ? loadSfxManifest(opts.sfx) : [];
  if (!voPath && !ambPath && sfxEvents.length === 0) {
    throw new Error('Provide at least one audio source: --vo, --ambience, or --sfx');
  }

  // Determine exact total duration
  let totalDur = Number(opts.duration) || 0;
  if (!totalDur && voPath) totalDur = probeDuration(voPath);
  if (!totalDur && videoPath) totalDur = probeDuration(videoPath);
  if (!totalDur && sfxEvents.length > 0) {
    for (const ev of sfxEvents) {
      const evDur = ev.duration || probeDuration(ev.path) || 1.0;
      totalDur = Math.max(totalDur, ev.time + evDur);
    }
  }
  if (!totalDur && ambPath) totalDur = probeDuration(ambPath);
  if (!totalDur || totalDur <= 0) totalDur = 5.0;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio_audio_'));
  const fcFlag = getFilterComplexFileFlag();

  try {
    // 1. Pre-level VO near -14.5 LUFS (clarity + broadcast presence) if provided
    let voPreGainDb = 0;
    if (voPath) {
      const voStats = measureLoudnessEbur128(voPath);
      if (voStats.iLufs !== null && Number.isFinite(voStats.iLufs) && voStats.iLufs > -60) {
        voPreGainDb = Math.max(-12, Math.min(18, -14.5 - voStats.iLufs));
      }
    }

    // 2. Build 3-Stem Filtergraph (UTF-8 NO BOM file -> safe for 200+ SFX!)
    const ffArgs = ['-y', '-loglevel', 'error'];
    const filters = [];
    let inputIdx = 0;

    // Input 0 (optional): VO
    let voInputIdx = -1;
    if (voPath) {
      voInputIdx = inputIdx++;
      ffArgs.push('-i', voPath);
    }

    // Input (optional): looped Ambience bed
    let ambBedInputIdx = -1;
    if (ambPath) {
      ambBedInputIdx = inputIdx++;
      ffArgs.push('-stream_loop', '-1', '-i', ambPath);
    }

    // Deduplicate all SFX/ambience manifest files via Map<filePath, events[]>
    const byFile = new Map();
    for (const ev of sfxEvents) {
      if (!byFile.has(ev.path)) byFile.set(ev.path, []);
      byFile.get(ev.path).push(ev);
    }

    const sfxTags = [];
    const ambTags = [];
    let cueCounter = 0;

    for (const [fp, uses] of byFile.entries()) {
      const fIdx = inputIdx++;
      ffArgs.push('-i', fp);
      const baseTag = `u${fIdx}`;

      if (uses.length === 1) {
        filters.push(`[${fIdx}:a]aformat=sample_rates=48000:channel_layouts=stereo[${baseTag}_0]`);
      } else {
        const splitLabels = uses.map((_, k) => `[${baseTag}_${k}]`).join('');
        filters.push(`[${fIdx}:a]aformat=sample_rates=48000:channel_layouts=stereo,asplit=${uses.length}${splitLabels}`);
      }

      uses.forEach((ev, k) => {
        const chain = [];
        if (ev.duration && ev.duration > 0.02) {
          chain.push(`atrim=0:${ev.duration.toFixed(4)}`, 'asetpts=PTS-STARTPTS');
        }
        if (ev.fadeIn && ev.fadeIn > 0.005) {
          chain.push(`afade=t=in:st=0:d=${ev.fadeIn.toFixed(3)}`);
        }
        if (ev.fadeOut && ev.fadeOut > 0.005 && ev.duration && ev.duration > ev.fadeOut) {
          const stOut = Math.max(0, ev.duration - ev.fadeOut);
          chain.push(`afade=t=out:st=${stOut.toFixed(3)}:d=${ev.fadeOut.toFixed(3)}`);
        }
        if (Math.abs(ev.gainDb) > 0.01) {
          chain.push(`volume=${ev.gainDb.toFixed(2)}dB`);
        }
        if (Math.abs(ev.pan) > 0.01) {
          const gL = (1 - Math.max(0, ev.pan) * 0.55).toFixed(3);
          const gR = (1 - Math.max(0, -ev.pan) * 0.55).toFixed(3);
          chain.push(`pan=stereo|c0=${gL}*c0|c1=${gR}*c1`);
        }
        const delayMs = Math.max(0, Math.round(ev.time * 1000));
        if (delayMs > 0) {
          chain.push(`adelay=${delayMs}|${delayMs}`);
        }
        const tag = `cue_${cueCounter++}`;
        const body = chain.length ? chain.join(',') : 'anull';
        filters.push(`[${baseTag}_${k}]${body}[${tag}]`);
        if (ev.stem === 'ambience') ambTags.push(`[${tag}]`);
        else sfxTags.push(`[${tag}]`);
      });
    }

    // Add global looped ambience file to ambience stem
    if (ambBedInputIdx >= 0) {
      const fadeOutSt = Math.max(0, totalDur - 0.35);
      filters.push(
        `[${ambBedInputIdx}:a]aformat=sample_rates=48000:channel_layouts=stereo,` +
          `atrim=0:${totalDur.toFixed(4)},asetpts=PTS-STARTPTS,` +
          `afade=t=in:st=0:d=0.25,afade=t=out:st=${fadeOutSt.toFixed(3)}:d=0.35,` +
          `volume=${Number(opts.ambGainDb).toFixed(2)}dB[amb_bed]`
      );
      ambTags.push('[amb_bed]');
    }

    const hasVo = voInputIdx >= 0;
    const hasSfx = sfxTags.length > 0;
    const hasAmb = ambTags.length > 0;
    const finalMixInputs = [];

    // Stem 1: VO (+ sidechain splits for SFX & Ambience stems)
    if (hasVo) {
      const voChain = [
        'aformat=sample_rates=48000:channel_layouts=stereo',
        'highpass=f=80',
        'equalizer=f=3200:width_type=q:width=1.2:g=2.0',
        'acompressor=threshold=-18dB:ratio=2.4:attack=8:release=110:makeup=1.25',
        `volume=${voPreGainDb.toFixed(2)}dB`,
        `apad=whole_dur=${totalDur.toFixed(4)}`,
        `atrim=0:${totalDur.toFixed(4)}`,
      ].join(',');

      const splits = ['[vo_mix]'];
      if (hasSfx) splits.push('[vo_sc_sfx]');
      if (hasAmb) splits.push('[vo_sc_amb]');
      if (splits.length === 1) {
        filters.push(`[${voInputIdx}:a]${voChain}[vo_mix]`);
      } else {
        filters.push(`[${voInputIdx}:a]${voChain},asplit=${splits.length}${splits.join('')}`);
      }
      finalMixInputs.push('[vo_mix]');
    }

    // Stem 2: SFX (sidechain-ducked -3.5 dB under VO!)
    if (hasSfx) {
      if (sfxTags.length === 1) {
        filters.push(`${sfxTags[0]}apad=whole_dur=${totalDur.toFixed(4)},atrim=0:${totalDur.toFixed(4)}[sfx_raw]`);
      } else {
        filters.push(
          `${sfxTags.join('')}amix=inputs=${sfxTags.length}:duration=longest:dropout_transition=0:normalize=0,` +
            `apad=whole_dur=${totalDur.toFixed(4)},atrim=0:${totalDur.toFixed(4)}[sfx_raw]`
        );
      }
      if (hasVo) {
        const sfxRatio = duckDbToRatio(opts.sfxDuckDb);
        filters.push(
          `[sfx_raw][vo_sc_sfx]sidechaincompress=threshold=0.02:ratio=${sfxRatio}:attack=18:release=180:knee=2.8:detection=rms[sfx_stem]`
        );
      } else {
        filters.push('[sfx_raw]anull[sfx_stem]');
      }
      finalMixInputs.push('[sfx_stem]');
    }

    // Stem 3: Ambience (sidechain-ducked -8 dB under VO with 25ms attack / 260ms release!)
    if (hasAmb) {
      if (ambTags.length === 1) {
        filters.push(`${ambTags[0]}apad=whole_dur=${totalDur.toFixed(4)},atrim=0:${totalDur.toFixed(4)}[amb_raw]`);
      } else {
        filters.push(
          `${ambTags.join('')}amix=inputs=${ambTags.length}:duration=longest:dropout_transition=0:normalize=0,` +
            `apad=whole_dur=${totalDur.toFixed(4)},atrim=0:${totalDur.toFixed(4)}[amb_raw]`
        );
      }
      if (hasVo) {
        const ambRatio = duckDbToRatio(opts.duckDb);
        filters.push(
          `[amb_raw][vo_sc_amb]sidechaincompress=threshold=0.02:ratio=${ambRatio}:attack=25:release=260:knee=2.8:detection=rms[amb_stem]`
        );
      } else {
        filters.push('[amb_raw]anull[amb_stem]');
      }
      finalMixInputs.push('[amb_stem]');
    }

    // Sum active stems
    if (finalMixInputs.length === 1) {
      filters.push(`${finalMixInputs[0]}anull[raw_sum]`);
    } else {
      filters.push(
        `${finalMixInputs.join('')}amix=inputs=${finalMixInputs.length}:duration=first:dropout_transition=0:normalize=0[raw_sum]`
      );
    }

    const filterScriptPath = path.join(tmpDir, 'mix_filtergraph.txt');
    fs.writeFileSync(filterScriptPath, filters.join(';\n') + '\n', 'utf8');

    const rawMixWav = path.join(tmpDir, 'raw_mix.wav');
    console.log(
      `[studioAudio] Mixing stems (VO=${hasVo}, SFX=${sfxTags.length}, Amb=${ambTags.length}, dur=${totalDur.toFixed(2)}s)...`
    );
    runFfmpeg(
      [
        ...ffArgs,
        fcFlag,
        filterScriptPath,
        '-map',
        '[raw_sum]',
        '-t',
        totalDur.toFixed(4),
        '-ar',
        '48000',
        '-ac',
        '2',
        '-c:a',
        'pcm_s24le',
        rawMixWav,
      ],
      '3-stem mix'
    );

    // 3. True 2-Pass Linear Loudnorm (`I=-14.0:TP=-1.5:LRA=9`) + `alimiter=limit=0.80`
    const tI = Number(opts.targetLufs).toFixed(1);
    const tTp = Number(opts.targetTp).toFixed(1);
    const p1 = runFfmpeg(
      ['-hide_banner', '-y', '-i', rawMixWav, '-af', `loudnorm=I=${tI}:TP=${tTp}:LRA=9:print_format=json`, '-f', 'null', '-'],
      'loudnorm pass 1'
    );
    const jStart = p1.stderr.lastIndexOf('{');
    const jEnd = p1.stderr.lastIndexOf('}') + 1;
    if (jStart < 0 || jEnd <= jStart) {
      throw new Error('Failed to parse loudnorm pass-1 JSON stats from FFmpeg.');
    }
    const stats = JSON.parse(p1.stderr.slice(jStart, jEnd));
    const canLinear = Number.isFinite(parseFloat(stats.input_i)) && parseFloat(stats.input_i) > -70;
    const afPass2 = canLinear
      ? `loudnorm=I=${tI}:TP=${tTp}:LRA=9:linear=true:measured_I=${stats.input_i}:measured_TP=${stats.input_tp}:measured_LRA=${stats.input_lra}:measured_thresh=${stats.input_thresh}:offset=${stats.target_offset},alimiter=limit=0.80:attack=2:release=40:level=disabled,aresample=48000`
      : `loudnorm=I=${tI}:TP=${tTp}:LRA=9,alimiter=limit=0.80:attack=2:release=40:level=disabled,aresample=48000`;

    runFfmpeg(['-hide_banner', '-y', '-i', rawMixWav, '-af', afPass2, ...encodeOutputArgs(outPath), outPath], 'loudnorm pass 2');

    // 4. Verify final LUFS & True Peak via ebur128
    const verified = measureLoudnessEbur128(outPath);
    console.log(
      `[studioAudio] Mastered -> ${outPath} | input_I=${stats.input_i} LUFS -> verified I=${verified.iLufs} LUFS, TP=${verified.truePeak} dBFS`
    );

    // 5. Optional MP4 Mux (`-c:v copy -c:a aac -b:a 192k -movflags +faststart`)
    let muxOutPath = null;
    if (videoPath && opts.muxOut) {
      muxOutPath = path.resolve(opts.muxOut);
      fs.mkdirSync(path.dirname(muxOutPath), { recursive: true });
      runFfmpeg(
        [
          '-y',
          '-loglevel',
          'error',
          '-i',
          videoPath,
          '-i',
          outPath,
          '-map',
          '0:v:0',
          '-map',
          '1:a:0',
          '-c:v',
          'copy',
          '-c:a',
          'aac',
          '-b:a',
          '192k',
          '-ar',
          '48000',
          '-shortest',
          '-movflags',
          '+faststart',
          muxOutPath,
        ],
        'mp4 mux'
      );
      console.log(`[studioAudio] Muxed MP4 -> ${muxOutPath}`);
    }

    const summary = {
      outPath,
      muxOutPath,
      durationSec: +totalDur.toFixed(3),
      stems: { vo: hasVo, sfxCount: sfxTags.length, ambienceCount: ambTags.length },
      loudnormInputI: parseFloat(stats.input_i),
      verifiedLufs: verified.iLufs,
      verifiedTruePeak: verified.truePeak,
    };
    return summary;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function isMainModule() {
  if (!process.argv[1]) return false;
  return path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1]);
}

if (isMainModule()) {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || !opts.out) {
    console.log(
      'Usage: node scripts/studioAudio.mjs --out <mix.wav_or_m4a> [--vo <voice.wav>] [--ambience <amb.mp3>] ' +
        '[--sfx <sfx_manifest.json>] [--video <in.mp4> --mux-out <final.mp4>] [--target-lufs -14.0] [--target-tp -1.5] [--duck-db -8]'
    );
    process.exit(opts.help ? 0 : 1);
  }
  try {
    const res = mixStudioAudio(opts);
    console.log(JSON.stringify(res));
  } catch (err) {
    console.error(`[studioAudio ERROR] ${err.message}`);
    process.exit(1);
  }
}
