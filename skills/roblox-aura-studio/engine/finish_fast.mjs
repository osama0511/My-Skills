// finish_fast.mjs — PR-01 Single-Encode Dual Exporter (Intel QSV Hardware H.264 + Stream-Copy _no-song.mp4)
// Replaces running aura/finish.mjs TWICE with CPU libx264 -preset slow!
//
// Usage:
//   Single export:
//     node finish_fast.mjs <video.mp4> <sound.wav> <out_full.mp4> [--overwrite] [--encoder auto|qsv|x264] [--quality 18]
//   Dual export (1 hardware QSV encode + 0-encode -c:v copy for _no-song.mp4!):
//     node finish_fast.mjs <video.mp4> <sound_full.wav> <out_full.mp4> --no-song <sound_nosong.wav> <out_nosong.mp4> [--overwrite]
import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";
import { ffmpeg } from "./tools.mjs";

const rawArgs = process.argv.slice(2);
const pos = [];
let noSongWav = null;
let noSongOut = null;
let overwrite = false;
let encoderMode = "auto"; // auto | qsv | x264
let quality = 18;
let statsJson = null;

for (let i = 0; i < rawArgs.length; i++) {
  const a = rawArgs[i];
  if (a === "--no-song") {
    noSongWav = rawArgs[++i];
    noSongOut = rawArgs[++i];
  } else if (a === "--overwrite" || a === "-y") {
    overwrite = true;
  } else if (a === "--encoder") {
    encoderMode = String(rawArgs[++i] || "auto").toLowerCase();
  } else if (a === "--quality" || a === "-q") {
    quality = Number(rawArgs[++i] || 18);
  } else if (a === "--stats-json") {
    statsJson = rawArgs[++i];
  } else {
    pos.push(a);
  }
}

const [vIn, aFull, oFull] = pos;
if (!vIn || !aFull || !oFull) {
  console.error(
    "Usage:\n  node finish_fast.mjs <video.mp4> <sound_full.wav> <out_full.mp4> [--no-song <sound_nosong.wav> <out_nosong.mp4>] [--overwrite] [--encoder auto|qsv|x264]"
  );
  process.exit(2);
}

const FF = ffmpeg();
if (!FF) {
  console.error("ffmpeg missing");
  process.exit(1);
}

const checkNotExists = (p) => {
  if (!overwrite && fs.existsSync(p)) {
    console.error("exists already, use --overwrite or next version:", p);
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(path.resolve(p)), { recursive: true });
};

checkNotExists(oFull);
if (noSongOut) checkNotExists(noSongOut);

const commonOutArgs = [
  "-profile:v",
  "high",
  "-colorspace",
  "bt709",
  "-color_primaries",
  "bt709",
  "-color_trc",
  "bt709",
  "-c:a",
  "aac",
  "-b:a",
  "256k",
  "-shortest",
  "-movflags",
  "+faststart",
];

const buildEncodeArgs = (enc) => {
  const base = ["-v", "error", ...(overwrite ? ["-y"] : []), "-i", vIn, "-i", aFull, "-map", "0:v:0", "-map", "1:a:0"];
  if (enc === "qsv") {
    return [
      ...base,
      "-c:v",
      "h264_qsv",
      "-global_quality",
      String(quality),
      "-preset",
      "medium",
      "-pix_fmt",
      "nv12",
      ...commonOutArgs,
      oFull,
    ];
  }
  return [
    ...base,
    "-c:v",
    "libx264",
    "-preset",
    "fast",
    "-crf",
    String(Math.min(18, quality)),
    "-pix_fmt",
    "yuv420p",
    ...commonOutArgs,
    oFull,
  ];
};

const t0 = Date.now();
let usedEncoder = null;
let fallbackReason = null;

if (encoderMode === "x264") {
  execFileSync(FF, buildEncodeArgs("x264"), { stdio: "inherit" });
  usedEncoder = "libx264_fast";
} else {
  try {
    execFileSync(FF, buildEncodeArgs("qsv"), { stdio: "pipe" });
    usedEncoder = "h264_qsv";
  } catch (err) {
    if (encoderMode === "qsv") throw err;
    fallbackReason = String(err?.stderr?.toString?.() || err?.message || "qsv failed").slice(0, 240);
    console.warn(`[finish_fast] h264_qsv unavailable (${fallbackReason}); falling back to libx264 -preset fast`);
    execFileSync(FF, buildEncodeArgs("x264"), { stdio: "inherit" });
    usedEncoder = "libx264_fast_fallback";
  }
}

const fullMs = Date.now() - t0;
const fullMB = +(fs.statSync(oFull).size / 1e6).toFixed(2);
console.log(`${oFull}  ${fullMB} MB  ${fullMs}ms  [${usedEncoder}]`);

let noSongMs = 0;
let noSongMB = 0;

if (noSongWav && noSongOut) {
  const t1 = Date.now();
  // Stream-copy the already-encoded H.264 video stream directly (ZERO second video encode!)
  execFileSync(
    FF,
    [
      "-v",
      "error",
      ...(overwrite ? ["-y"] : []),
      "-i",
      oFull,
      "-i",
      noSongWav,
      "-map",
      "0:v:0",
      "-map",
      "1:a:0",
      "-c:v",
      "copy",
      "-c:a",
      "aac",
      "-b:a",
      "256k",
      "-shortest",
      "-movflags",
      "+faststart",
      noSongOut,
    ],
    { stdio: "inherit" }
  );
  noSongMs = Date.now() - t1;
  noSongMB = +(fs.statSync(noSongOut).size / 1e6).toFixed(2);
  console.log(`${noSongOut}  ${noSongMB} MB  ${noSongMs}ms  [stream-copy -c:v copy]`);
}

const totalMs = Date.now() - t0;
if (statsJson) {
  const outStats = {
    vIn,
    aFull,
    oFull,
    noSongWav,
    noSongOut,
    usedEncoder,
    fallbackReason,
    quality,
    fullMs,
    fullMB,
    noSongMs,
    noSongMB,
    totalMs,
  };
  fs.mkdirSync(path.dirname(path.resolve(statsJson)), { recursive: true });
  fs.writeFileSync(statsJson, JSON.stringify(outStats, null, 2));
}
