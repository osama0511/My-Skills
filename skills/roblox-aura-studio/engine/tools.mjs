// Windows-native tool & GPU discovery for the Aura Monte-Carlo WebGL2 engine.
// Automatically enforces D:\remotion-tmp disk guard and reuses existing chrome-headless-shell.exe!
import fs from "fs";
import path from "path";
import os from "os";
import { execFileSync } from "child_process";
import { createRequire } from "module";
import { fileURLToPath } from "url";

export const DIR = path.dirname(fileURLToPath(import.meta.url));
export const WORKSPACE_ROOT = path.resolve(DIR, "..");
const rq = createRequire(import.meta.url);

// Disk Guard on Windows: keep heavy Chromium/ffmpeg temp files off C: when D: exists
if (os.platform() === "win32" && fs.existsSync("D:\\")) {
  const tmpDir = "D:\\remotion-tmp";
  fs.mkdirSync(tmpDir, { recursive: true });
  if (!process.env.TEMP?.startsWith("D:")) process.env.TEMP = tmpDir;
  if (!process.env.TMP?.startsWith("D:")) process.env.TMP = tmpDir;
}

const works = (x) => {
  try {
    execFileSync(x, ["-version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
};

export const ffmpeg = () => {
  if (process.env.FFMPEG && works(process.env.FFMPEG)) return process.env.FFMPEG;
  if (works("ffmpeg")) return "ffmpeg";
  try {
    const f = rq("ffmpeg-static");
    if (f && works(f)) return f;
  } catch {}
  return null;
};

const walk = (d, n = 6) => {
  if (n < 0 || !d || !fs.existsSync(d)) return null;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) {
      const r = walk(p, n - 1);
      if (r) return r;
    } else if (/^chrome-headless-shell(\.exe)?$/.test(e.name)) {
      return p;
    }
  }
  return null;
};

export const browser = () => {
  if (process.env.SHELL_EXE && fs.existsSync(process.env.SHELL_EXE)) return process.env.SHELL_EXE;
  const searchDirs = [
    path.join(DIR, "chrome"),
    path.join(WORKSPACE_ROOT, "node_modules", ".remotion", "chrome-headless-shell"),
    path.join(os.homedir(), ".cache", "hyperframes", "chrome"),
    path.join(os.homedir(), ".cache", "puppeteer"),
  ];
  for (const d of searchDirs) {
    const hit = walk(d, 6);
    if (hit) return hit;
  }
  return null;
};

export const gpuArgs = () => [
  os.platform() === "win32" ? "--use-angle=d3d11" : os.platform() === "darwin" ? "--use-angle=metal" : "--use-angle=vulkan",
  "--enable-gpu",
  "--ignore-gpu-blocklist",
  "--no-sandbox",
  "--force_high_performance_gpu",
];
