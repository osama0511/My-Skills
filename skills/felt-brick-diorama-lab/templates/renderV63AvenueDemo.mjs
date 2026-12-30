/**
 * renderV63AvenueDemo.mjs — Dual-Profile V6.3/V6.4 Renderer (`draft_1080p30` OR `master_2k60`!)
 * Supports `--mode=cut|onetake|onetake_fast`, `--profile=draft_1080p30|master_1080p60|master_2k60`,
 * staggered parallel GPU Chrome workers (`ERR-45` safe), automatic Foley audio mastering & muxing!
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { resolveExportProfile } from '../src/lib/exportProfiles.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(PROJECT_ROOT, 'out');
fs.mkdirSync(OUT_DIR, { recursive: true });

const argMode = process.argv.find((a) => a.startsWith('--mode='))?.split('=')[1] || 'cut';
const MODE = argMode === 'onetake_fast' ? 'onetake_fast' : (argMode === 'onetake' ? 'onetake' : 'cut');
const argProfile = process.argv.find((a) => a.startsWith('--profile='))?.split('=')[1] || 'draft_1080p30';
const PROFILE = resolveExportProfile(argProfile);
const argWorkers = Number(process.argv.find((a) => a.startsWith('--workers='))?.split('=')[1] || PROFILE.defaultWorkers);
const WORKERS = Math.max(1, Math.min(4, Number.isFinite(argWorkers) ? argWorkers : 1));
const AUDIT_ONLY = process.argv.includes('--audit-only');
const SKIP_AUDIO = process.argv.includes('--skip-audio');

const PYTHON_VENV = 'C:\\Users\\sffm2\\.gemini\\config\\skills\\toon-video-studio\\.venv\\Scripts\\python.exe';

function findBrowser() {
  for (const p of [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ]) if (fs.existsSync(p)) return p;
  throw new Error('Chrome/Edge not found');
}

function runProc(cmd, args) {
  return new Promise((res, rej) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    p.stdout.on('data', (d) => { out += d.toString(); });
    p.stderr.on('data', (d) => { err += d.toString(); });
    p.on('close', (c) => (c === 0 ? res({ out, err }) : rej(new Error(`${cmd} failed (${c}):\n${err.slice(-1000)}`))));
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const { width, height, fps, crf, preset, h264Level, jpegQuality, id: profileId, label: profileLabel } = PROFILE;
  console.log(`[1/5] Launching Vite + ${WORKERS} GPU Chrome worker(s) (--gl=angle) for V6.3 [${MODE.toUpperCase()} | ${profileLabel}]...`);
  const vite = await createServer({ root: PROJECT_ROOT, server: { host: '127.0.0.1', port: 0, strictPort: false }, logLevel: 'error' });
  await vite.listen();
  const port = vite.config.server.port || vite.httpServer.address().port;
  const url = `http://127.0.0.1:${port}/v63-demo.html?mode=${MODE}&profile=${profileId}`;

  const browsers = [];
  const pages = [];
  const errors = [];

  try {
    // ERR-45 safe staggered browser launch (900ms spacing prevents Intel Arc D3D11 shader compiler stalls!)
    for (let w = 0; w < WORKERS; w++) {
      if (w > 0) await sleep(900);
      const browser = await chromium.launch({
        executablePath: findBrowser(),
        headless: true,
        args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox', `--window-size=${width},${height}`],
      });
      browsers.push(browser);
      const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      page.on('console', (m) => { if (m.type() === 'error') errors.push(`[w${w}] ${m.text()}`); });
      page.on('pageerror', (e) => errors.push(`[w${w}] ${String(e)}`));
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => Boolean(window.__V63_DEMO__ || window.__V63_DEMO_ERROR__), { timeout: 60000 });
      const initErr = await page.evaluate(() => window.__V63_DEMO_ERROR__ || null);
      if (initErr) throw new Error(`Worker ${w} scene init failed: ${initErr}`);
      pages.push(page);
    }

    const page0 = pages[0];
    const { FPS, TOTAL_DURATION, AUDIO_MARKERS, camAudit, frameAudit } = await page0.evaluate(() => ({
      FPS: window.__V63_DEMO__.FPS,
      TOTAL_DURATION: window.__V63_DEMO__.TOTAL_DURATION,
      AUDIO_MARKERS: window.__V63_DEMO__.AUDIO_MARKERS,
      camAudit: window.__V63_DEMO__.runCameraAudit(),
      frameAudit: window.__V63_DEMO__.runSubjectFramingAudit(),
    }));

    fs.writeFileSync(path.join(OUT_DIR, 'audio_markers.json'), JSON.stringify({ fps: FPS, duration: TOTAL_DURATION, markers: AUDIO_MARKERS }, null, 2));
    const qaDir = path.join(PROJECT_ROOT, 'qa');
    fs.mkdirSync(qaDir, { recursive: true });
    fs.writeFileSync(path.join(qaDir, 'math_audit.json'), JSON.stringify({ shotId: MODE, camAudit, frameAudit }, null, 2));
    console.log(`[2/5] Camera Audit [${camAudit.mode} @ ${width}x${height} ${FPS}fps]: passed=${camAudit.passed} | STILL=${camAudit.stillPct}% | MAX_ROLL=${camAudit.maxRollDeg} deg | NEAR_CLIPS=${camAudit.nearClipCount} | CAR_CLIPS=${camAudit.carClipCount} | CUTS=${camAudit.cuts.length} | MAX_SPD=${camAudit.maxSpeedUps}u/s`);
    console.log(`      360 Compass Coverage: ${camAudit.compassDirections.join(' -> ')}`);
    console.log(`      Beat Paces (1080p30-eq px/f): ${camAudit.perBeat.map((b) => `${b.id}=${b.medianPx} (${b.medianPxPerSec}px/s)`).join(' | ')}`);
    console.log(`      Subject Framing Audit: allPassed=${frameAudit.allPassed}, totalErrors=${frameAudit.totalErrors}`);
    for (const r of frameAudit.results) {
      console.log(`      t=${r.t.toFixed(2)}s [${r.target}] -> passed=${r.passed} (err=${r.errors}, warn=${r.warnings}) ${r.violations.join(' | ')}`);
    }
    // ERR-60 HARD COMPLIANCE GATE: NEVER render when cameraCheckV63 or audit-overlap fails!
    if (!camAudit.passed) {
      throw new Error(`[ERR-60 BLOCKED] cameraCheckV63 FAILED: ${JSON.stringify({ stillPct: camAudit.stillPct, nearClips: camAudit.nearClipViolations, carClips: camAudit.carClipViolations, cuts: camAudit.cuts })}`);
    }
    if (!frameAudit.allPassed) {
      throw new Error(`[ERR-60 BLOCKED] audit-overlap FAILED (totalErrors=${frameAudit.totalErrors}): ${JSON.stringify(frameAudit.results)}`);
    }

    async function grabJpegFrame(page, t) {
      const b64 = await page.evaluate(({ sec, q }) => {
        window.__V63_DEMO__.renderAt(sec);
        return document.querySelector('canvas').toDataURL('image/jpeg', q).slice(23);
      }, { sec: t, q: jpegQuality });
      return Buffer.from(b64, 'base64');
    }

    const basePrefix = MODE === 'onetake_fast' ? 'v63_onetake_fast' : (MODE === 'onetake' ? 'v63_onetake' : 'v63_scalefix_cut');
    const suffix = profileId === 'draft_1080p30' ? '' : `_${profileId.replace('master_', '')}`;
    const prefix = `${basePrefix}${suffix}`;

    const beatTimes = MODE === 'onetake_fast'
      ? [0.70, 2.10, 3.45, 4.85, 6.20, 7.65]
      : (MODE === 'onetake'
          ? [1.00, 3.85, 6.05, 7.95, 9.95, 11.85]
          : [1.20, 3.40, 5.40, 7.40, 9.70, 11.85]);
    const stillFiles = [];
    for (let i = 0; i < beatTimes.length; i++) {
      const sp = path.join(OUT_DIR, `${prefix}_beat_${i + 1}.jpg`);
      fs.writeFileSync(sp, await grabJpegFrame(page0, beatTimes[i]));
      stillFiles.push(sp);
    }
    const sheetPath = path.join(OUT_DIR, `${prefix}_proof_sheet.png`);
    await runProc('ffmpeg', [
      '-y', ...stillFiles.flatMap((sp) => ['-i', sp]),
      '-filter_complex',
      '[0:v]scale=480:854[s0];[1:v]scale=480:854[s1];[2:v]scale=480:854[s2];[3:v]scale=480:854[s3];[4:v]scale=480:854[s4];[5:v]scale=480:854[s5];[s0][s1][s2]hstack=inputs=3[r0];[s3][s4][s5]hstack=inputs=3[r1];[r0][r1]vstack=inputs=2',
      '-frames:v', '1', sheetPath,
    ]);
    console.log(`[3/5] 2K Proof Sheet -> ${sheetPath}`);
    if (AUDIT_ONLY) {
      if (errors.length) throw new Error(`Console/Page errors: ${JSON.stringify(errors)}`);
      console.log(`AUDIT_ONLY_DONE [${MODE} | ${profileId}]`);
      return;
    }

    const totalFrames = Math.round(TOTAL_DURATION * FPS);
    const silentMp4 = path.join(OUT_DIR, `${prefix}_silent.mp4`);
    console.log(`[4/5] Rendering ${totalFrames} frames (${TOTAL_DURATION.toFixed(1)}s @ ${FPS}fps, ${width}x${height}, ${WORKERS} workers) -> ${silentMp4}`);

    const ff = spawn('ffmpeg', [
      '-y', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(FPS), '-i', '-',
      '-c:v', 'libx264', '-profile:v', 'high', '-level:v', h264Level,
      '-crf', String(crf), '-preset', preset,
      '-pix_fmt', 'yuv420p',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-movflags', '+faststart',
      silentMp4,
    ], { stdio: ['pipe', 'ignore', 'pipe'] });
    let ffErr = '';
    ff.stderr.on('data', (d) => { ffErr += d.toString(); });
    const ffDone = new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error(ffErr.slice(-1000))))));

    const t0 = Date.now();
    for (let f = 0; f < totalFrames; f += WORKERS) {
      const batch = [];
      for (let w = 0; w < WORKERS && f + w < totalFrames; w++) {
        batch.push(grabJpegFrame(pages[w], (f + w) / FPS));
      }
      const bufs = await Promise.all(batch);
      for (const buf of bufs) {
        if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      }
      const doneCount = Math.min(totalFrames, f + WORKERS);
      if (doneCount % 120 < WORKERS || doneCount === totalFrames) {
        const el = ((Date.now() - t0) / 1000).toFixed(1);
        console.log(`      frame ${doneCount}/${totalFrames} (${el}s, ${(doneCount / Math.max(0.1, (Date.now() - t0) / 1000)).toFixed(1)} fps)`);
      }
    }
    ff.stdin.end();
    await ffDone;
    if (errors.length) throw new Error(`Console/Page errors: ${JSON.stringify(errors)}`);

    if (!SKIP_AUDIO) {
      const finalMp4 = path.join(OUT_DIR, `v63_360_avenue_${MODE}_${TOTAL_DURATION.toFixed(1)}s${suffix}_final.mp4`);
      const pyExe = fs.existsSync(PYTHON_VENV) ? PYTHON_VENV : 'python';
      console.log(`[5/5] Mastering 0% BGM Foley (-14.0 LUFS) & muxing -> ${finalMp4}`);
      const pyRes = await runProc(pyExe, [path.join(__dirname, 'makeAvenueFoley.py')]);
      if (pyRes.out.trim()) console.log(`      ${pyRes.out.trim()}`);
      await runProc('ffmpeg', [
        '-y', '-i', silentMp4, '-i', path.join(OUT_DIR, 'v63_avenue_foley_master.wav'),
        '-map', '0:v:0', '-map', '1:a:0',
        '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
        '-shortest', '-movflags', '+faststart',
        finalMp4,
      ]);
      console.log(`FULL_2K60_RENDER_SUCCESS -> ${finalMp4}`);
    } else {
      console.log(`FULL_RENDER_SUCCESS -> ${silentMp4}`);
    }
  } finally {
    await Promise.all(browsers.map((b) => b.close().catch(() => {})));
    await vite.close();
  }
  process.exit(0);
}

main().catch((err) => { console.error(err); process.exit(1); });
