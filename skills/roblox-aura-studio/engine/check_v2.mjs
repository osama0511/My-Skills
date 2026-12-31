// check_v2.mjs — Upgraded True-FPS Video QA Checker, Director Manifest Matcher & Sudden-Blackout Detector
// Fixes ALL 4 structural flaws in legacy `aura/check.mjs`:
//   (a) Probes true FPS via `ffprobe` (ZERO hardcoded 24fps decimation / ZERO dropped frames!)
//   (b) Accepts an auto-generated Director VFX/Cut JSON manifest (beat cuts, sub-beat cuts 60.15s/69.75s,
//       Rule #27 B&W ink frames 65.06-65.16s, quake/lightning/dive VFX windows)
//   (c) Adds Sudden-Blackout Detector (`pctNearBlack > 65%` outside planned fade/ink/dive windows)
//   (d) Exits `1` on ANY unexempted defect (never silently exits `0`!)

import fs from "fs";
import path from "path";
import { spawnSync, execFileSync } from "child_process";
import { fileURLToPath } from "url";
import { performance } from "perf_hooks";
import { ffmpeg as resolveAuraFfmpeg } from "./tools.mjs";

const { abs, max, min, round } = Math;

// ============================================================================
// 1. FFPROBE / FFMPEG DISCOVERY & TRUE FPS PROBING
// ============================================================================

function works(bin) {
  if (!bin) return false;
  try {
    execFileSync(bin, ["-version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

export function resolveFfprobe() {
  if (process.env.FFPROBE && works(process.env.FFPROBE)) return process.env.FFPROBE;
  const ff = resolveAuraFfmpeg();
  if (ff && ff !== "ffmpeg") {
    const sibling = path.join(path.dirname(ff), process.platform === "win32" ? "ffprobe.exe" : "ffprobe");
    if (works(sibling)) return sibling;
  }
  if (works("ffprobe")) return "ffprobe";
  return null;
}

export function parseFrameRate(str) {
  if (!str || str === "0/0") return null;
  if (str.includes("/")) {
    const [num, den] = str.split("/").map(Number);
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0) return num / den;
    return null;
  }
  const v = Number(str);
  return Number.isFinite(v) && v > 0 ? v : null;
}

export function probeVideo(videoPath) {
  const ffprobe = resolveFfprobe();
  if (!ffprobe) throw new Error("ffprobe not found on PATH or beside ffmpeg");
  const res = spawnSync(
    ffprobe,
    [
      "-v", "error",
      "-select_streams", "v:0",
      "-show_entries", "stream=r_frame_rate,avg_frame_rate,nb_frames,width,height,duration,codec_name",
      "-show_entries", "format=duration",
      "-of", "json",
      videoPath,
    ],
    { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 }
  );
  if (res.status !== 0) {
    throw new Error(`ffprobe failed on ${videoPath}: ${res.stderr}`);
  }
  const info = JSON.parse(res.stdout || "{}");
  const st = info.streams?.[0];
  if (!st) throw new Error(`No video stream found in ${videoPath}`);
  const fps = parseFrameRate(st.avg_frame_rate) || parseFrameRate(st.r_frame_rate);
  if (!fps) throw new Error(`Unable to probe FPS for ${videoPath}`);
  const duration = Number(st.duration || info.format?.duration || 0);
  const nbFrames = st.nb_frames && st.nb_frames !== "N/A" ? Number(st.nb_frames) : round(duration * fps);
  return {
    fps: +fps.toFixed(4),
    rFrameRate: st.r_frame_rate,
    avgFrameRate: st.avg_frame_rate,
    width: Number(st.width),
    height: Number(st.height),
    duration: +duration.toFixed(4),
    nbFrames,
    codec: st.codec_name || "unknown",
  };
}

// ============================================================================
// 2. MANIFEST EXEMPTION MATCHER
// ============================================================================

function normalizeManifest(manifest, legacyCutsCsv = "") {
  const m = manifest ? structuredClone(manifest) : {};
  const beatCuts = (m.beatCuts || []).map((c) => (typeof c === "number" ? { t: c, label: "beat_cut" } : c));
  if (legacyCutsCsv) {
    for (const raw of legacyCutsCsv.split(",").filter(Boolean)) {
      const t = Number(raw);
      if (Number.isFinite(t)) beatCuts.push({ t, label: "cli_cut" });
    }
  }
  const subBeatCuts = (m.subBeatCuts || []).map((c) => (typeof c === "number" ? { t: c, label: "sub_beat_cut" } : c));
  const inkFrames = m.inkFrames || [];
  const plannedFades = m.plannedFades || [];
  const vfxWindows = m.vfxWindows || [];
  const plannedHolds = m.plannedHolds || [];

  return { beatCuts, subBeatCuts, inkFrames, plannedFades, vfxWindows, plannedHolds };
}

function matchCutExemption(t, mf, cutTolSec, exitPadSec) {
  for (const c of mf.beatCuts) {
    if (abs(t - c.t) <= cutTolSec) return { reason: "beat_cut", label: c.to ? `${c.from}->${c.to}` : c.label || "beat_cut", refT: c.t };
  }
  for (const c of mf.subBeatCuts) {
    if (abs(t - c.t) <= cutTolSec) return { reason: "sub_beat_cut", label: c.label || c.beatId || "sub_beat_cut", refT: c.t };
  }
  for (const w of mf.inkFrames) {
    if (w.exemptJumps !== false && t >= w.start - cutTolSec && t <= w.end + exitPadSec) {
      return { reason: "ink_frame_window", label: w.label || "ink_frame" };
    }
  }
  for (const w of mf.vfxWindows) {
    if (w.exemptJumps && t >= w.start - cutTolSec && t <= w.end + exitPadSec) {
      return { reason: `vfx_${w.type || "window"}`, label: w.label || w.type };
    }
  }
  return null;
}

function matchPopExemption(t, mf, padSec) {
  for (const w of mf.inkFrames) {
    if (w.exemptPops !== false && t >= w.start - padSec && t <= w.end + padSec) {
      return { reason: "ink_frame_window", label: w.label || "ink_frame" };
    }
  }
  for (const w of mf.vfxWindows) {
    if (w.exemptPops && t >= w.start - padSec && t <= w.end + padSec) {
      return { reason: `vfx_${w.type || "window"}`, label: w.label || w.type };
    }
  }
  return null;
}

function matchBlackoutExemption(t, mf, padSec) {
  for (const w of mf.inkFrames) {
    if (w.exemptBlackout !== false && t >= w.start - padSec && t <= w.end + padSec) {
      return { reason: "ink_frame_window", label: w.label || "ink_frame" };
    }
  }
  for (const w of mf.plannedFades) {
    if (t >= w.start - padSec && t <= w.end + padSec) {
      return { reason: "planned_fade", label: w.label || "fade" };
    }
  }
  for (const w of mf.vfxWindows) {
    if (w.exemptBlackout && t >= w.start - padSec && t <= w.end + padSec) {
      return { reason: `vfx_${w.type || "window"}`, label: w.label || w.type };
    }
  }
  return null;
}

function matchFrozenExemption(t, mf) {
  for (const w of mf.plannedHolds) {
    if (t >= w.start && t <= w.end) return { reason: "planned_hold", label: w.label || "hold" };
  }
  return null;
}

function groupBlackoutIncidents(frames, allMeans, fps) {
  const groups = [];
  for (const item of frames) {
    const last = groups[groups.length - 1];
    if (last && item.frame <= last.endFrame + 1 && last.exemption?.reason === item.exemption?.reason) {
      last.endFrame = item.frame;
      last.endSec = item.t;
      last.frameCount++;
      last.sumPct += item.pctNearBlack;
      last.maxNearBlackPct = max(last.maxNearBlackPct, item.pctNearBlack);
      last.minMeanLuma = min(last.minMeanLuma, item.meanLuma);
    } else {
      groups.push({
        startFrame: item.frame,
        endFrame: item.frame,
        startSec: item.t,
        endSec: item.t,
        frameCount: 1,
        sumPct: item.pctNearBlack,
        maxNearBlackPct: item.pctNearBlack,
        minMeanLuma: item.meanLuma,
        exemption: item.exemption || null,
      });
    }
  }
  return groups.map((g) => {
    const prevIdx = max(0, g.startFrame - 1);
    const nextIdx = min(allMeans.length - 1, g.endFrame + 1);
    const surroundingMean = +((allMeans[prevIdx] + allMeans[nextIdx]) * 0.5).toFixed(2);
    return {
      startFrame: g.startFrame,
      endFrame: g.endFrame,
      startSec: +g.startSec.toFixed(3),
      endSec: +g.endSec.toFixed(3),
      durationMs: +((g.frameCount / fps) * 1000).toFixed(1),
      frameCount: g.frameCount,
      avgNearBlackPct: +(g.sumPct / g.frameCount).toFixed(1),
      maxNearBlackPct: +g.maxNearBlackPct.toFixed(1),
      minMeanLuma: +g.minMeanLuma.toFixed(2),
      prevMeanLuma: +allMeans[prevIdx].toFixed(2),
      nextMeanLuma: +allMeans[nextIdx].toFixed(2),
      surroundingMeanLuma: surroundingMean,
      ...(g.exemption ? { exemption: g.exemption } : {}),
    };
  });
}

// ============================================================================
// 3. MAIN TRUE-FPS VIDEO CHECKER ENGINE
// ============================================================================

export function checkVideoV2(
  videoPath,
  {
    manifest = null,
    legacyCutsCsv = "",
    nearBlackLuma = 16,      // BT.709 broadcast black level (v <= 16)
    blackoutPctThreshold = 65.0,
    scaleW = 92,
    scaleH = 164,
    frozenThreshold = 0.05,
  } = {}
) {
  const t0 = performance.now();
  if (!fs.existsSync(videoPath)) {
    throw new Error(`Video file not found: ${videoPath}`);
  }

  const probe = probeVideo(videoPath);
  const fps = probe.fps;
  const ff = resolveAuraFfmpeg();
  if (!ff) throw new Error("ffmpeg not found");

  // Preserve orientation if landscape
  const W = probe.width > probe.height ? scaleH : scaleW;
  const H = probe.width > probe.height ? scaleW : scaleH;
  const frameBytes = W * H;

  // CRITICAL: ZERO `-vf fps=24` decimation! Decode ALL native frames 1:1!
  const dec = spawnSync(
    ff,
    ["-v", "error", "-i", videoPath, "-vf", `scale=${W}:${H}`, "-f", "rawvideo", "-pix_fmt", "gray", "-"],
    { maxBuffer: 1024 * 1024 * 1024 }
  );
  if (dec.status !== 0) {
    throw new Error(`ffmpeg decode failed: ${dec.stderr?.toString()}`);
  }
  const buf = dec.stdout;
  const n = (buf.length / frameBytes) | 0;
  if (n < 3) {
    throw new Error(`Insufficient frames decoded (${n}) from ${videoPath}`);
  }

  const mf = normalizeManifest(manifest, legacyCutsCsv);
  const cutTolSec = max(0.05, 1.5 / fps);
  const exitPadSec = max(0.05, 1.5 / fps);
  const padSec = 0.5 / fps;

  const meanLumas = new Float32Array(n);
  const nearBlackPcts = new Float32Array(n);
  const rawBlackoutsExempt = [];
  const rawBlackoutsUnexempt = [];

  for (let i = 0; i < n; i++) {
    const off = i * frameBytes;
    let sum = 0;
    let nearBlackCount = 0;
    for (let k = 0; k < frameBytes; k++) {
      const v = buf[off + k];
      sum += v;
      if (v <= nearBlackLuma) nearBlackCount++;
    }
    const mean = sum / frameBytes;
    const pct = (100 * nearBlackCount) / frameBytes;
    meanLumas[i] = mean;
    nearBlackPcts[i] = pct;

    if (pct > blackoutPctThreshold) {
      const t = i / fps;
      const ex = matchBlackoutExemption(t, mf, padSec);
      const rec = { frame: i, t: +t.toFixed(3), pctNearBlack: +pct.toFixed(1), meanLuma: +mean.toFixed(2), exemption: ex };
      if (ex) rawBlackoutsExempt.push(rec);
      else rawBlackoutsUnexempt.push(rec);
    }
  }

  const diffFrame = (i, j) => {
    let s = 0;
    const o1 = i * frameBytes;
    const o2 = j * frameBytes;
    for (let k = 0; k < frameBytes; k++) s += abs(buf[o1 + k] - buf[o2 + k]);
    return s / frameBytes;
  };

  const d = new Float32Array(n - 1);
  for (let i = 0; i < n - 1; i++) d[i] = diffFrame(i, i + 1);

  const exemptedPops = [];
  const unexemptedPops = [];
  for (let i = 1; i < n - 1; i++) {
    const m = min(d[i - 1], d[i]);
    if (m > 1.2 && m > 2.2 * max(diffFrame(i - 1, i + 1), 0.4)) {
      const t = i / fps;
      const ex = matchPopExemption(t, mf, padSec);
      const rec = { frame: i, t: +t.toFixed(3), spikeDelta: +m.toFixed(2), skipDelta: +diffFrame(i - 1, i + 1).toFixed(2), ...(ex ? { exemption: ex } : {}) };
      if (ex) exemptedPops.push(rec);
      else unexemptedPops.push(rec);
    }
  }

  const exemptedJumps = [];
  const unexemptedJumps = [];
  const exemptedFrozen = [];
  const unexemptedFrozen = [];

  for (let i = 1; i < n - 2; i++) {
    const t = (i + 1) / fps;
    if (d[i] > 3 * max(d[i - 1], d[i + 1], 0.5)) {
      const ex = matchCutExemption(t, mf, cutTolSec, exitPadSec);
      const rec = { frame: i + 1, t: +t.toFixed(3), delta: +d[i].toFixed(2), ...(ex ? { exemption: ex } : {}) };
      if (ex) exemptedJumps.push(rec);
      else unexemptedJumps.push(rec);
    }
    if (d[i] < frozenThreshold) {
      const ex = matchFrozenExemption(t, mf);
      const rec = { frame: i + 1, t: +t.toFixed(3), delta: +d[i].toFixed(4), ...(ex ? { exemption: ex } : {}) };
      if (ex) exemptedFrozen.push(rec);
      else unexemptedFrozen.push(rec);
    }
  }

  const unexemptedBlackouts = groupBlackoutIncidents(rawBlackoutsUnexempt, meanLumas, fps);
  const exemptedBlackouts = groupBlackoutIncidents(rawBlackoutsExempt, meanLumas, fps);

  const passed =
    unexemptedBlackouts.length === 0 &&
    unexemptedPops.length === 0 &&
    unexemptedJumps.length === 0 &&
    unexemptedFrozen.length === 0;

  const elapsedMs = +(performance.now() - t0).toFixed(2);
  const droppedFrames = max(0, probe.nbFrames - n);

  return {
    passed,
    videoPath,
    elapsedMs,
    probe,
    framesInspected: n,
    expectedFrames: probe.nbFrames,
    droppedFrames,
    inspectionCoveragePct: +((100 * n) / max(1, probe.nbFrames)).toFixed(2),
    summary: {
      unexemptedBlackoutIncidents: unexemptedBlackouts.length,
      unexemptedBlackoutFrames: rawBlackoutsUnexempt.length,
      exemptedBlackoutIncidents: exemptedBlackouts.length,
      unexemptedPops: unexemptedPops.length,
      exemptedPops: exemptedPops.length,
      unexemptedJumps: unexemptedJumps.length,
      exemptedJumps: exemptedJumps.length,
      unexemptedFrozen: unexemptedFrozen.length,
      exemptedFrozen: exemptedFrozen.length,
    },
    unexemptedBlackouts,
    exemptedBlackouts,
    unexemptedPops,
    exemptedPops,
    unexemptedJumps,
    exemptedJumps,
    unexemptedFrozen: unexemptedFrozen.slice(0, 30),
  };
}

// ============================================================================
// 4. CLI ENTRYPOINT
// ============================================================================

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const getArg = (flag, def = null) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : def;
  };
  const hasFlag = (flag) => args.includes(flag);

  const videoPath = args.find((a) => !a.startsWith("--") && (args.indexOf(a) === 0 || !args[args.indexOf(a) - 1].startsWith("--")));
  if (!videoPath) {
    console.error("Usage: node check_v2.mjs <video.mp4> [--manifest manifest.json] [--cuts 4.58,7.70,...] [--blackout-pct 65] [--json]");
    process.exit(2);
  }

  const manifestPath = getArg("--manifest", null);
  const cutsArg = getArg("--cuts", "");
  const blackoutPct = Number(getArg("--blackout-pct", "65"));
  const asJson = hasFlag("--json");

  const manifest = manifestPath ? JSON.parse(fs.readFileSync(manifestPath, "utf8")) : null;
  const report = checkVideoV2(videoPath, {
    manifest,
    legacyCutsCsv: cutsArg,
    blackoutPctThreshold: blackoutPct,
  });

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`=== CHECK_V2 TRUE-FPS VIDEO QA (${path.basename(videoPath)}) ===`);
    console.log(
      `Probed: ${report.probe.width}x${report.probe.height} @ ${report.probe.fps} fps (${report.probe.rFrameRate}) | Inspected: ${report.framesInspected}/${report.expectedFrames} frames (${report.inspectionCoveragePct}%, dropped=${report.droppedFrames}) in ${report.elapsedMs} ms`
    );
    console.log(`Exempted (manifest): blackouts=${report.summary.exemptedBlackoutIncidents}, pops=${report.summary.exemptedPops}, jumps=${report.summary.exemptedJumps}`);
    console.log(
      `UNEXEMPTED DEFECTS: blackouts=${report.summary.unexemptedBlackoutIncidents} (${report.summary.unexemptedBlackoutFrames}f), pops=${report.summary.unexemptedPops}, jumps=${report.summary.unexemptedJumps}, frozen=${report.summary.unexemptedFrozen}`
    );
    for (const b of report.unexemptedBlackouts) {
      console.log(
        `  [SUDDEN BLACKOUT] t=${b.startSec.toFixed(2)}..${b.endSec.toFixed(2)}s (f=${b.startFrame}..${b.endFrame}, ${b.frameCount}f / ${b.durationMs}ms) | avgNearBlack=${b.avgNearBlackPct}% (max=${b.maxNearBlackPct}%) | meanLuma=${b.prevMeanLuma} -> ${b.minMeanLuma} -> ${b.nextMeanLuma}`
      );
    }
    for (const p of report.unexemptedPops) {
      console.log(`  [UNEXEMPTED POP]  t=${p.t.toFixed(2)}s (f=${p.frame}) | spike=${p.spikeDelta}, skip=${p.skipDelta}`);
    }
    for (const j of report.unexemptedJumps) {
      console.log(`  [UNEXEMPTED JUMP] t=${j.t.toFixed(2)}s (f=${j.frame}) | delta=${j.delta}`);
    }
    if (report.unexemptedFrozen.length) {
      console.log(`  [FROZEN FRAMES]   ${report.unexemptedFrozen.map((x) => x.t.toFixed(2) + "s").join(" ")}`);
    }
    console.log(report.passed ? "\nRESULT: PASS (EXIT 0)" : "\nRESULT: FAIL (EXIT 1) — UNEXEMPTED DEFECTS DETECTED!");
  }

  process.exit(report.passed ? 0 : 1);
}
