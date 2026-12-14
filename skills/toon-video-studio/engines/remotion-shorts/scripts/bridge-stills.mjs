// usage: node scripts/bridge-stills.mjs <outPrefix> <frame,frame,...> [scale] [compId]
// BRIDGE_ENTRY=src/sandboxes/<name>/index.tsx renders a sandbox copy instead of the main project entry.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Respect REMOTION_TMP if set (helpful when redirecting temp bundles to a larger drive), else use OS temp dir.
const remotionTmp = process.env.REMOTION_TMP || path.join(os.tmpdir(), "remotion-tmp");
fs.mkdirSync(remotionTmp, { recursive: true });
process.env.REMOTION_TMP = remotionTmp;
process.env.TEMP = remotionTmp;
process.env.TMP = remotionTmp;

const { bundle } = await import("@remotion/bundler");
const { renderStill, selectComposition } = await import("@remotion/renderer");

const [prefix = "out/bridge/s_", frames = "60", scale = "0.5", compId = "BridgeShort"] = process.argv.slice(2);
fs.mkdirSync(path.dirname(path.resolve(prefix + "0.jpg")), { recursive: true });

const chromeCandidates = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean);
const browserExecutable = chromeCandidates.find((p) => fs.existsSync(p));
const chromiumOptions = { gl: "angle" };

const serveUrl = await bundle({
  entryPoint: path.resolve(process.env.BRIDGE_ENTRY || "src/index.ts"),
  publicDir: path.resolve("public"),
});
const composition = await selectComposition({
  serveUrl,
  id: compId,
  ...(browserExecutable ? { browserExecutable } : {}),
  chromiumOptions,
});
const onBrowserLog = (l) => {
  if (l.type === "error" || l.type === "warning") console.log(`[${l.type}]`, l.text.slice(0, 300));
};

for (const f of frames.split(",").map(Number)) {
  const t0 = Date.now();
  const outPath = `${prefix}${f}.jpg`;
  await renderStill({
    composition,
    serveUrl,
    frame: f,
    output: outPath,
    imageFormat: "jpeg",
    jpegQuality: 88,
    scale: Number(scale),
    ...(browserExecutable ? { browserExecutable } : {}),
    chromiumOptions,
    timeoutInMilliseconds: 180000,
    onBrowserLog,
  });
  console.log("still", f, outPath, ((Date.now() - t0) / 1000).toFixed(1) + "s");
}
