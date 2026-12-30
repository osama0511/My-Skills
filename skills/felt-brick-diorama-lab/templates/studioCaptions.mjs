#!/usr/bin/env node
/**
 * studioCaptions.mjs — Headless-Chrome RTL Arabic/English Active-Word PNG Caption Burner
 *
 * Uses Playwright headless Chromium (HarfBuzz connected RTL shaping — ZERO broken Arabic glyphs!)
 * to render crisp transparent RGBA PNG caption overlays with warm gold active-word highlights (`#FFD84D`),
 * then burns all overlays onto `--video` in a SINGLE fast FFmpeg pass via filtergraph script
 * (`overlay=0:Y:enable='between(t,s,e)'`) + auto-probed hardware/libx264 encoder, preserving audio (`-c:a copy`).
 *
 * CLI:
 *   node scripts/studioCaptions.mjs --timeline <voiceTimeline.json> --video <in.mp4> --out <out.mp4> \
 *     [--max-words 4] [--y-ratio 0.78] [--font-size 64] [--encoder auto|qsv|d3d12va|libx264] \
 *     [--style viral-pill|clean-stroke] [--lang auto|ar|en]
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

// Arabic prepositions & construct head nouns that should never dangle alone at the end of a caption chunk
const DANGLING_AR = new Set([
  'في', 'من', 'على', 'إلى', 'عن', 'أن', 'إن', 'لا', 'لم', 'لن', 'كل', 'عند',
  'فوق', 'تحت', 'خلف', 'نحو', 'مع', 'حتى', 'بين', 'سوى', 'قبل', 'بعد', 'لكن', 'أو', 'و',
  'ففي', 'منذ', 'أمام', 'داخل', 'خارج', 'دون', 'بلا', 'مثل',
]);

function parseArgs(argv) {
  const opts = {
    timeline: null,
    video: null,
    out: null,
    maxWords: 4,
    yRatio: 0.78,
    fontSize: 64,
    encoder: 'auto',
    style: 'viral-pill',
    lang: 'auto',
    leadSec: 0.02,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => (i + 1 < argv.length ? argv[++i] : '');
    if (a === '--timeline' || a === '-t') opts.timeline = next();
    else if (a.startsWith('--timeline=')) opts.timeline = a.slice(11);
    else if (a === '--video' || a === '-v') opts.video = next();
    else if (a.startsWith('--video=')) opts.video = a.slice(8);
    else if (a === '--out' || a === '-o') opts.out = next();
    else if (a.startsWith('--out=')) opts.out = a.slice(6);
    else if (a === '--max-words') opts.maxWords = Math.max(1, Math.min(8, Number(next()) || 4));
    else if (a.startsWith('--max-words=')) opts.maxWords = Math.max(1, Math.min(8, Number(a.slice(12)) || 4));
    else if (a === '--y-ratio') opts.yRatio = Math.max(0.15, Math.min(0.92, Number(next()) || 0.78));
    else if (a.startsWith('--y-ratio=')) opts.yRatio = Math.max(0.15, Math.min(0.92, Number(a.slice(10)) || 0.78));
    else if (a === '--font-size') opts.fontSize = Math.max(24, Math.min(140, Number(next()) || 64));
    else if (a.startsWith('--font-size=')) opts.fontSize = Math.max(24, Math.min(140, Number(a.slice(12)) || 64));
    else if (a === '--encoder') opts.encoder = next();
    else if (a.startsWith('--encoder=')) opts.encoder = a.slice(10);
    else if (a === '--style') opts.style = next();
    else if (a.startsWith('--style=')) opts.style = a.slice(8);
    else if (a === '--lang') opts.lang = next();
    else if (a.startsWith('--lang=')) opts.lang = a.slice(7);
    else if (a === '--help' || a === '-h') opts.help = true;
  }
  return opts;
}

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

function findLocalArabicFont() {
  const candidates = [
    path.resolve(process.cwd(), 'public', 'fonts', 'ReadexPro.ttf'),
    path.resolve(process.cwd(), 'editorial', 'public', 'fonts', 'ReadexPro.ttf'),
    path.resolve(process.cwd(), 'assets', 'fonts', 'ReadexPro.ttf'),
    path.resolve(process.cwd(), 'assets', 'fonts', 'Cairo-Bold.ttf'),
    'd:\\ai-vid\\My-NEW-Style\\sami-viral-short\\editorial\\public\\fonts\\ReadexPro.ttf',
    'C:\\Windows\\Fonts\\ReadexPro-Bold.ttf',
    'C:\\Windows\\Fonts\\Cairo-Bold.ttf',
  ];
  for (const fp of candidates) {
    if (fs.existsSync(fp)) return fp;
  }
  return null;
}

function probeVideoInfo(videoPath) {
  const r = spawnSync(
    'ffprobe',
    ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate', '-show_entries', 'format=duration', '-of', 'json', videoPath],
    { encoding: 'utf8' }
  );
  if (r.status !== 0) throw new Error(`ffprobe failed on ${videoPath}: ${r.stderr}`);
  const info = JSON.parse(r.stdout);
  const vs = (info.streams || [])[0];
  if (!vs) throw new Error(`No video stream found in ${videoPath}`);
  const [n, d] = String(vs.r_frame_rate || '30/1').split('/').map(Number);
  const fps = d ? n / d : 30;
  return {
    width: Number(vs.width) || 1080,
    height: Number(vs.height) || 1920,
    fps,
    duration: parseFloat(info.format?.duration || '0') || 0,
  };
}

function getFilterComplexFileFlag() {
  const r = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  const m = (r.stdout || '').match(/ffmpeg version\s+(?:n)?(\d+)/i);
  const major = m ? parseInt(m[1], 10) : 7;
  return major >= 7 ? '-/filter_complex' : '-filter_complex_script';
}

function probeEncoder(preferred = 'auto') {
  const norm = String(preferred || 'auto').toLowerCase().trim();
  const alias = { qsv: 'h264_qsv', d3d12va: 'h264_d3d12va', x264: 'libx264' };
  const candidates =
    norm === 'auto'
      ? ['h264_qsv', 'h264_d3d12va', 'libx264']
      : [alias[norm] || norm, 'libx264'];

  const seen = new Set();
  for (const enc of candidates) {
    if (seen.has(enc)) continue;
    seen.add(enc);
    if (enc === 'libx264') return 'libx264';
    const testArgs =
      enc === 'h264_qsv'
        ? ['-hide_banner', '-y', '-f', 'lavfi', '-i', 'color=c=black:s=640x360:d=0.1', '-c:v', 'h264_qsv', '-preset', 'medium', '-global_quality', '22', '-look_ahead', '0', '-pix_fmt', 'nv12', '-f', 'null', '-']
        : enc === 'h264_d3d12va'
          ? ['-hide_banner', '-y', '-init_hw_device', 'd3d12va=d3d', '-f', 'lavfi', '-i', 'color=c=black:s=640x360:d=0.1', '-vf', 'format=nv12,hwupload', '-c:v', 'h264_d3d12va', '-b:v', '12M', '-f', 'null', '-']
          : ['-hide_banner', '-y', '-f', 'lavfi', '-i', 'color=c=black:s=640x360:d=0.1', '-c:v', enc, '-f', 'null', '-'];
    const r = spawnSync('ffmpeg', testArgs, { encoding: 'utf8', timeout: 8000 });
    if (r.status === 0) return enc;
  }
  return 'libx264';
}

function buildEncoderOutputArgs(encoder, width) {
  const is2K = width >= 1400;
  if (encoder === 'h264_qsv') {
    return [
      '-c:v', 'h264_qsv',
      '-preset', 'medium',
      '-profile:v', 'high',
      '-global_quality', is2K ? '20' : '22',
      '-look_ahead', '0',
      '-pix_fmt', 'nv12',
    ];
  }
  if (encoder === 'h264_d3d12va') {
    return ['-c:v', 'h264_d3d12va', '-b:v', is2K ? '16M' : '12M', '-maxrate', '18M', '-bufsize', '36M'];
  }
  return [
    '-c:v', 'libx264',
    '-profile:v', 'high',
    '-crf', is2K ? '18' : '19',
    '-maxrate', is2K ? '18M' : '14M',
    '-bufsize', is2K ? '36M' : '28M',
    '-preset', 'medium',
    '-pix_fmt', 'yuv420p',
  ];
}

/**
 * Groups words from `voiceTimeline.json` into crisp 2-4 word orphan-free chunks
 * respecting sentence punctuation, pauses, and Arabic construct boundaries.
 */
export function chunkTimelineWords(timeline, { maxWords = 4, pauseBreakSec = 0.28, maxChars = 28 } = {}) {
  const rawWords = Array.isArray(timeline) ? timeline : (timeline?.words || []);
  const words = rawWords
    .map((w) => ({
      word: String(w.word ?? w.w ?? '').trim(),
      start: Number(w.start ?? w.a ?? 0),
      end: Number(w.end ?? w.b ?? 0),
    }))
    .filter((w) => w.word.length > 0 && Number.isFinite(w.start) && Number.isFinite(w.end))
    .map((w) => ({ ...w, end: Math.max(w.start + 0.04, w.end) }))
    .sort((a, b) => a.start - b.start);

  const chunks = [];
  let buf = [];

  const flush = () => {
    if (buf.length === 0) return;
    chunks.push({
      start: buf[0].start,
      end: buf[buf.length - 1].end,
      text: buf.map((x) => x.word).join(' '),
      words: buf.map((x) => ({ ...x })),
    });
    buf = [];
  };

  for (let i = 0; i < words.length; i++) {
    const tok = words[i];
    const prev = buf.length > 0 ? buf[buf.length - 1] : null;
    const prevClean = prev ? prev.word.replace(/[.!؟،؛:«»"'?]/g, '') : '';
    const gap = prev ? tok.start - prev.end : 0;
    const endsSentence = prev ? /[.!؟،؛:?]$/.test(prev.word) : false;
    const nextText = buf.length ? `${buf.map((x) => x.word).join(' ')} ${tok.word}` : tok.word;

    const shouldBreak =
      buf.length > 0 &&
      (buf.length >= maxWords || nextText.length > maxChars || gap > pauseBreakSec || endsSentence);

    if (shouldBreak) {
      // Avoid leaving a dangling Arabic preposition at the end of a chunk
      if (buf.length >= 2 && !endsSentence && gap <= pauseBreakSec && DANGLING_AR.has(prevClean)) {
        const carry = buf.pop();
        flush();
        buf = [carry, tok];
      } else {
        flush();
        buf = [tok];
      }
    } else {
      buf.push(tok);
    }
  }
  flush();

  // Expand each chunk into non-overlapping active-word highlight states
  const states = [];
  for (let cIdx = 0; cIdx < chunks.length; cIdx++) {
    const ch = chunks[cIdx];
    const nextChunk = chunks[cIdx + 1];
    for (let wIdx = 0; wIdx < ch.words.length; wIdx++) {
      const w = ch.words[wIdx];
      const nextW = ch.words[wIdx + 1];
      let st = w.start;
      let en = nextW ? Math.max(w.end, nextW.start) : ch.end;
      // Bridge micro-gaps <= 0.14s to next chunk for flicker-free reading
      if (!nextW && nextChunk && nextChunk.start - en > 0 && nextChunk.start - en <= 0.14) {
        en = nextChunk.start;
      }
      if (en <= st + 0.02) en = st + 0.06;
      states.push({
        chunkIndex: cIdx,
        activeIndex: wIdx,
        words: ch.words.map((x) => x.word),
        start: +st.toFixed(3),
        end: +en.toFixed(3),
      });
    }
  }

  return { chunks, states };
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildCaptionHtml({ width, bandHeight, fontSize, style, isRtl, localFontB64 }) {
  const fontFaceCss = localFontB64
    ? `@font-face { font-family: "StudioArabicLocal"; src: url("data:font/ttf;base64,${localFontB64}") format("truetype"); font-weight: 400 900; font-style: normal; }`
    : '';
  const fontFamily = isRtl
    ? `${localFontB64 ? '"StudioArabicLocal", ' : ''}"Readex Pro", "Cairo", "Segoe UI", "Tahoma", sans-serif`
    : `"Inter", "Segoe UI", Arial, sans-serif`;

  const isPill = style !== 'clean-stroke';
  const boxCss = isPill
    ? `
      background: rgba(11, 13, 22, 0.76);
      border: ${Math.max(2, Math.round(fontSize * 0.035))}px solid rgba(255, 255, 255, 0.16);
      border-radius: ${Math.round(fontSize * 0.44)}px;
      padding: ${Math.round(fontSize * 0.24)}px ${Math.round(fontSize * 0.54)}px;
      box-shadow: 0 ${Math.round(fontSize * 0.18)}px ${Math.round(fontSize * 0.48)}px rgba(0, 0, 0, 0.52);
    `
    : `
      background: transparent;
      padding: ${Math.round(fontSize * 0.12)}px ${Math.round(fontSize * 0.28)}px;
    `;

  const strokePx = isPill ? Math.max(3, Math.round(fontSize * 0.07)) : Math.max(6, Math.round(fontSize * 0.15));

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  ${fontFaceCss}
  html, body {
    margin: 0; padding: 0;
    width: ${width}px; height: ${bandHeight}px;
    background: transparent; overflow: hidden;
  }
  #stage {
    width: 100%; height: 100%;
    display: flex; justify-content: center; align-items: center;
    padding: 0 ${Math.round(width * 0.06)}px;
    box-sizing: border-box;
  }
  #box {
    display: inline-flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: ${Math.round(fontSize * 0.16)}px ${Math.round(fontSize * 0.24)}px;
    max-width: 92%;
    direction: ${isRtl ? 'rtl' : 'ltr'};
    ${boxCss}
  }
  .w {
    font-family: ${fontFamily};
    font-weight: 800;
    font-size: ${fontSize}px;
    line-height: 1.24;
    color: #FFFFFF;
    -webkit-text-stroke: ${strokePx}px #100E18;
    paint-order: stroke fill;
    text-shadow: 0 ${Math.round(fontSize * 0.08)}px ${Math.round(fontSize * 0.24)}px rgba(6, 6, 14, 0.78);
    display: inline-block;
    transform-origin: center center;
  }
  .w.active {
    color: #FFD84D;
    transform: scale(1.06);
  }
</style>
</head>
<body>
  <div id="stage"><div id="box" dir="${isRtl ? 'rtl' : 'ltr'}"></div></div>
</body>
</html>`;
}

export async function burnStudioCaptions(opts) {
  if (!opts.timeline) throw new Error('Missing --timeline <voiceTimeline.json>');
  if (!opts.video) throw new Error('Missing --video <in.mp4>');
  if (!opts.out) throw new Error('Missing --out <out.mp4>');

  const timelinePath = path.resolve(opts.timeline);
  const videoPath = path.resolve(opts.video);
  const outPath = path.resolve(opts.out);
  if (!fs.existsSync(timelinePath)) throw new Error(`Timeline not found: ${timelinePath}`);
  if (!fs.existsSync(videoPath)) throw new Error(`Video not found: ${videoPath}`);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const timeline = JSON.parse(fs.readFileSync(timelinePath, 'utf8').replace(/^\uFEFF/, ''));
  const { chunks, states } = chunkTimelineWords(timeline, { maxWords: opts.maxWords });
  if (states.length === 0) {
    console.warn('[studioCaptions WARN] No words found in timeline — copying video unchanged.');
    fs.copyFileSync(videoPath, outPath);
    return { outPath, chunks: 0, states: 0, encoder: 'copy' };
  }

  const vInfo = probeVideoInfo(videoPath);
  const scaleFactor = vInfo.width / 1080;
  const scaledFontSize = Math.round(opts.fontSize * scaleFactor);
  const bandHeight = Math.min(vInfo.height, Math.round(scaledFontSize * 5.2));
  const bandY = Math.max(
    0,
    Math.min(vInfo.height - bandHeight, Math.round(vInfo.height * opts.yRatio - bandHeight * 0.5))
  );

  // Detect Arabic RTL automatically unless overridden
  const sampleText = chunks.slice(0, 6).map((c) => c.text).join(' ');
  const isRtl =
    opts.lang === 'ar'
      ? true
      : opts.lang === 'en'
        ? false
        : timeline.language === 'ar' || /[\u0600-\u06FF]/.test(sampleText);

  const localFont = isRtl ? findLocalArabicFont() : null;
  const localFontB64 = localFont ? fs.readFileSync(localFont).toString('base64') : null;
  const encoder = probeEncoder(opts.encoder);
  const fcFlag = getFilterComplexFileFlag();

  console.log(
    `[studioCaptions] ${chunks.length} chunks (${states.length} active-word states) | ` +
      `${vInfo.width}x${vInfo.height} @ ${vInfo.fps.toFixed(1)}fps | RTL=${isRtl} | ` +
      `style=${opts.style} | font=${scaledFontSize}px | y=${bandY}px | encoder=${encoder}`
  );

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio_captions_'));
  let browser = null;

  try {
    // 1. Render ALL transparent RGBA caption PNGs on ONE persistent headless Chromium page!
    browser = await chromium.launch({
      headless: true,
      executablePath: findBrowser(),
      args: ['--no-sandbox', '--disable-gpu-sandbox', '--disable-dev-shm-usage'],
    });
    const ctx = await browser.newContext({ viewport: { width: vInfo.width, height: bandHeight }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.setContent(
      buildCaptionHtml({
        width: vInfo.width,
        bandHeight,
        fontSize: scaledFontSize,
        style: opts.style,
        isRtl,
        localFontB64,
      })
    );
    await page.evaluate(() => document.fonts.ready);

    const pngPaths = [];
    const pngBuffers = [];
    const useDirectOverlayChain = states.length <= 220;

    let blankPng = null;
    if (!useDirectOverlayChain) {
      blankPng = await page.screenshot({ type: 'png', omitBackground: true });
    }

    for (let i = 0; i < states.length; i++) {
      const st = states[i];
      const html = st.words
        .map((w, idx) => `<span class="w${idx === st.activeIndex ? ' active' : ''}">${escapeHtml(w)}</span>`)
        .join(' ');
      await page.evaluate((inner) => {
        document.getElementById('box').innerHTML = inner;
      }, html);
      const buf = await page.screenshot({ type: 'png', omitBackground: true });
      if (useDirectOverlayChain) {
        const p = path.join(tmpDir, `cap_${String(i).padStart(4, '0')}.png`);
        fs.writeFileSync(p, buf);
        pngPaths.push(p);
      } else {
        pngBuffers.push(buf);
      }
    }

    await browser.close();
    browser = null;

    // 2. Burn all overlays onto `--video` in ONE single FFmpeg pass!
    const preInput = encoder === 'h264_d3d12va' ? ['-init_hw_device', 'd3d12va=d3d'] : [];
    const encOutArgs = buildEncoderOutputArgs(encoder, vInfo.width);

    if (useDirectOverlayChain) {
      const ffArgs = ['-y', '-loglevel', 'error', ...preInput, '-i', videoPath];
      for (const p of pngPaths) ffArgs.push('-i', p);

      const filterLines = [];
      let prevTag = '[0:v]';
      for (let i = 0; i < states.length; i++) {
        const st = states[i];
        const s = Math.max(0, st.start - opts.leadSec).toFixed(3);
        const e = Math.max(Number(s) + 0.04, st.end - opts.leadSec).toFixed(3);
        const outTag = i === states.length - 1 ? '[vcap]' : `[v${i + 1}]`;
        filterLines.push(`${prevTag}[${i + 1}:v]overlay=0:${bandY}:format=auto:enable='between(t,${s},${e})'${outTag}`);
        prevTag = outTag;
      }

      let finalTag = '[vcap]';
      if (encoder === 'h264_d3d12va') {
        filterLines.push('[vcap]format=nv12,hwupload[vhw]');
        finalTag = '[vhw]';
      }

      const scriptPath = path.join(tmpDir, 'captions_filtergraph.txt');
      fs.writeFileSync(scriptPath, filterLines.join(';\n') + '\n', 'utf8');

      const r = spawnSync(
        'ffmpeg',
        [
          ...ffArgs,
          fcFlag,
          scriptPath,
          '-map', finalTag,
          '-map', '0:a?',
          ...encOutArgs,
          '-c:a', 'copy',
          '-movflags', '+faststart',
          outPath,
        ],
        { encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 }
      );
      if (r.status !== 0) {
        throw new Error(`FFmpeg caption burn failed (exit ${r.status}):\n${(r.stderr || '').slice(-1400)}`);
      }
    } else {
      // High-word-count fast pipe path (>220 active-word states): single overlay pass via PNG stdin stream
      const totalFrames = Math.max(1, Math.round(vInfo.duration * vInfo.fps));
      const filterStr =
        encoder === 'h264_d3d12va'
          ? `[0:v][1:v]overlay=0:${bandY}:format=auto:shortest=1,format=nv12,hwupload[vout]`
          : `[0:v][1:v]overlay=0:${bandY}:format=auto:shortest=1[vout]`;

      const scriptPath = path.join(tmpDir, 'captions_pipe_filter.txt');
      fs.writeFileSync(scriptPath, filterStr + '\n', 'utf8');

      await new Promise((resolve, reject) => {
        const ff = spawn(
          'ffmpeg',
          [
            '-y', '-loglevel', 'error',
            ...preInput,
            '-i', videoPath,
            '-f', 'image2pipe', '-vcodec', 'png', '-r', String(vInfo.fps), '-i', 'pipe:0',
            fcFlag, scriptPath,
            '-map', '[vout]',
            '-map', '0:a?',
            ...encOutArgs,
            '-c:a', 'copy',
            '-shortest',
            '-movflags', '+faststart',
            outPath,
          ],
          { stdio: ['pipe', 'ignore', 'pipe'] }
        );

        let err = '';
        ff.stderr.on('data', (d) => { err += d.toString(); });
        ff.stdin.on('error', () => {});
        ff.on('close', (code) => {
          if (code === 0) resolve();
          else reject(new Error(`FFmpeg pipe caption burn failed (${code}): ${err.slice(-1200)}`));
        });

        let f = 0;
        let cursor = 0;
        function pump() {
          if (ff.stdin.destroyed || ff.stdin.writableEnded) return;
          let ok = true;
          while (ok && f < totalFrames) {
            const t = f / vInfo.fps + opts.leadSec;
            while (cursor < states.length && states[cursor].end <= t) cursor++;
            let buf = blankPng;
            if (cursor < states.length && t >= states[cursor].start && t < states[cursor].end) {
              buf = pngBuffers[cursor] || blankPng;
            }
            f++;
            ok = ff.stdin.write(buf);
          }
          if (f < totalFrames) ff.stdin.once('drain', pump);
          else ff.stdin.end();
        }
        pump();
      });
    }

    const summary = {
      outPath,
      chunks: chunks.length,
      states: states.length,
      encoder,
      rtl: isRtl,
      style: opts.style,
      resolution: `${vInfo.width}x${vInfo.height}`,
    };
    console.log(`[studioCaptions DONE] ${JSON.stringify(summary)}`);
    return summary;
  } finally {
    if (browser) await browser.close().catch(() => {});
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function isMainModule() {
  if (!process.argv[1]) return false;
  return path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1]);
}

if (isMainModule()) {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || !opts.timeline || !opts.video || !opts.out) {
    console.log(
      'Usage: node scripts/studioCaptions.mjs --timeline <voiceTimeline.json> --video <in.mp4> --out <out.mp4> ' +
        '[--max-words 4] [--y-ratio 0.78] [--font-size 64] [--encoder auto|qsv|d3d12va|libx264] [--style viral-pill|clean-stroke]'
    );
    process.exit(opts.help ? 0 : 1);
  }
  burnStudioCaptions(opts)
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(`[studioCaptions ERROR] ${err.message}`);
      process.exit(1);
    });
}
