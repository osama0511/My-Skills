// render_ws.mjs — PR-01 Upgraded Aura WebGL2 Renderer (Isolated Prototype)
// Key Upgrades vs aura/render.mjs:
//   1. Direct Node HTTP static asset streaming (replaces 235 MB CDP base64 Fetch.fulfillRequest)
//   2. Persistent binary WebSocket frame pipe (aura/node_modules/ws) with zero-copy Buffer -> ffmpeg.stdin
//   3. Single batched p.evaluate() per 48-frame chunk (eliminates 48x CDP IPC round-trips)
//   4. Reused double-buffered Uint8Array pixel readback (zero 8.3 MB/frame GC churn)
//   5. Optional runtime GPU speed patches: --cull, --hide-vault, --instanced-folk, --skip-sky-shd, --n1, --shadow-reuse
//   6. Chunked Chromium recycle (--recycle-chunks 10) + webglcontextlost automatic chunk recovery for 120s+ stability
//
// Usage:
//   node render_ws.mjs still <outDir> <t1> [t2 ...] --film ./film_forbidden_beast.js --scale 0.6667 --tier balanced --cull --instanced-folk --hide-vault
//   node render_ws.mjs video <out.mp4> --film ./film_forbidden_beast.js --fps 30 --from 11.4 --to 13.4 --scale 0.6667 --tier turbo --cull --instanced-folk --hide-vault --skip-sky-shd --n1
import http from "http";
import fs from "fs";
import path from "path";
import os from "os";
import { fileURLToPath } from "url";
import { spawn, execFileSync } from "child_process";
import pp from "puppeteer-core";
import { WebSocketServer } from "ws";
import { ffmpeg, browser, gpuArgs, WORKSPACE_ROOT } from "./tools.mjs";

const PR_DIR = path.dirname(fileURLToPath(import.meta.url));
const AURA_ROOT = PR_DIR;
const FILM_WS_JS = path.join(PR_DIR, "film_ws.js");
const FILM_WS_HTML = `<!doctype html><meta charset=utf8><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><body style="margin:0;background:#000"><script type="module" src="/_ws/film_ws.js"></script>`;

// ---- Parse CLI flags cleanly (PowerShell 5.1, CMD & Bash compatible) ----
const BOOL_FLAGS = new Set([
  "resume",
  "gpu",
  "ng",
  "cull",
  "hide-vault",
  "instanced-folk",
  "skip-sky-shd",
  "n1",
  "shadow-reuse",
  "turbo-all",
  "no-skip-empty-cap",
  "no-ws",
  "no-shader-cache",
  "no-window-sim",
  "verbose",
]);

const rawArgs = process.argv.slice(2);
const flags = {};
const pos = [];
for (let i = 0; i < rawArgs.length; i++) {
  const a = rawArgs[i];
  if (a.startsWith("--")) {
    const key = a.slice(2);
    if (BOOL_FLAGS.has(key)) {
      flags[key] = true;
    } else if (i + 1 < rawArgs.length && !rawArgs[i + 1].startsWith("--")) {
      flags[key] = rawArgs[++i];
    } else {
      flags[key] = true;
    }
  } else if (a === "-s" || a === "-q" || a === "-m" || a === "-j") {
    const map = { "-s": "scale", "-q": "quality", "-m": "film", "-j": "workers" };
    flags[map[a]] = rawArgs[++i];
  } else {
    pos.push(a);
  }
}

const [mode, out, ...r] = pos;
if (!mode || !out || !["still", "video"].includes(mode)) {
  console.error(
    "Usage:\n" +
      "  node render_ws.mjs still <outDir> <t1> [t2 ...] --film ./film_forbidden_beast.js --scale 0.6667 --tier balanced [--cull] [--instanced-folk] [--hide-vault] [--skip-sky-shd] [--n1]\n" +
      "  node render_ws.mjs video <out.mp4> --film ./film_forbidden_beast.js --len 12 --fps 30 --scale 0.6667 --tier turbo [--turbo-all] [--recycle-chunks 10]"
  );
  process.exit(2);
}

const root = path.resolve(flags.root ?? AURA_ROOT);
const rootLower = os.platform() === "win32" ? root.toLowerCase() : root;
const wsLower = os.platform() === "win32" ? WORKSPACE_ROOT.toLowerCase() : WORKSPACE_ROOT;

const MT = {
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff2": "font/woff2",
  ".bin": "application/octet-stream",
  ".gltf": "model/gltf+json",
  ".glb": "model/gltf-binary",
  ".bvh": "text/plain; charset=utf-8",
};

const FPS = Number(flags.fps ?? process.env.FPS ?? 24);
const SC = Number(flags.scale ?? process.env.S ?? 1);
const QUAL = Number(flags.quality ?? process.env.Q ?? 1);
const TIER = String(flags.tier ?? process.env.TIER ?? "balanced");
const rawFilm = String(flags.film ?? process.env.M ?? "./starter.js").replace(/\\/g, "/");
const FILM_MOD = rawFilm.startsWith("./") || rawFilm.startsWith("/") || rawFilm.startsWith("../") ? rawFilm : "./" + rawFilm;
const LEN = Number(flags.len ?? process.env.LEN ?? 12);
const RESUME = Boolean(flags.resume || process.env.RESUME);
const SHOW_GPU = Boolean(flags.gpu || process.env.GPU);
const NO_GRADE = Boolean(flags.ng || process.env.NG);
const CHUNK_SIZE = Math.max(1, Number(flags["chunk-size"] ?? 48));
const RECYCLE_CHUNKS = Math.max(1, Number(flags["recycle-chunks"] ?? 10));
const CHUNK_ENC = String(flags.enc ?? "libx264").toLowerCase(); // libx264 | qsv
const STATS_JSON = flags["stats-json"] ? path.resolve(flags["stats-json"]) : null;
const STRESS_LOSE_CHUNK = flags["stress-lose-context-chunk"] !== undefined ? Number(flags["stress-lose-context-chunk"]) : -1;

const turboAll = Boolean(flags["turbo-all"]);
const OPT = {
  ws: !flags["no-ws"],
  cull: Boolean(flags.cull || turboAll),
  skipEmptyCap: !flags["no-skip-empty-cap"],
  hideVault: Boolean(flags["hide-vault"] || turboAll),
  instancedFolk: Boolean(flags["instanced-folk"] || turboAll),
  skipSkyShd: Boolean(flags["skip-sky-shd"] || turboAll),
  n1: Boolean(flags.n1 || turboAll),
  shadowReuse: Boolean(flags["shadow-reuse"] || turboAll),
};

const W = Math.round((1080 * SC) / 2) * 2;
const H = Math.round((1920 * SC) / 2) * 2;

const FF = ffmpeg();
const SHELL = browser();
if (!FF || !SHELL) {
  console.error((FF ? "" : "ffmpeg ") + (SHELL ? "" : "browser ") + "missing");
  process.exit(1);
}

// ---- Direct Node HTTP Static Asset Server (ZERO CDP Fetch.fulfillRequest base64!) ----
const resolveAsset = (urlPath) => {
  const rel = urlPath.startsWith("/mesh/") ? urlPath.replace("/mesh/", "/bake/") + ".bin" : urlPath;
  const trimmed = rel.replace(/^\/+/, "");
  const cand1 = path.resolve(root, trimmed);
  const c1Check = os.platform() === "win32" ? cand1.toLowerCase() : cand1;
  if (c1Check.startsWith(rootLower) && fs.existsSync(cand1) && !fs.statSync(cand1).isDirectory()) {
    return cand1;
  }
  if (trimmed.startsWith("public/") || trimmed.startsWith("fonts/")) {
    const cand2 = path.resolve(WORKSPACE_ROOT, trimmed.startsWith("fonts/") ? path.join("public", trimmed) : trimmed);
    const c2Check = os.platform() === "win32" ? cand2.toLowerCase() : cand2;
    if (c2Check.startsWith(wsLower) && fs.existsSync(cand2) && !fs.statSync(cand2).isDirectory()) {
      return cand2;
    }
  }
  return null;
};

let httpBytesServed = 0;
let httpRequests = 0;

const srv = http.createServer((req, res) => {
  const u = decodeURIComponent((req.url || "/").split("?")[0]);
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405);
    return res.end();
  }
  if (u === "/favicon.ico") {
    res.writeHead(204);
    return res.end();
  }
  if (u === "/_ws/film_ws.html") {
    httpRequests++;
    httpBytesServed += Buffer.byteLength(FILM_WS_HTML);
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    return res.end(FILM_WS_HTML);
  }
  if (u === "/_ws/film_ws.js") {
    httpRequests++;
    const st = fs.statSync(FILM_WS_JS);
    httpBytesServed += st.size;
    res.writeHead(200, { "content-type": "text/javascript; charset=utf-8", "content-length": st.size, "cache-control": "no-store" });
    return fs.createReadStream(FILM_WS_JS).pipe(res);
  }
  const f = resolveAsset(u);
  if (!f) {
    console.log("404", u);
    res.writeHead(404);
    return res.end();
  }
  httpRequests++;
  const st = fs.statSync(f);
  httpBytesServed += st.size;
  res.writeHead(200, {
    "content-type": MT[path.extname(f).toLowerCase()] ?? "application/octet-stream",
    "content-length": st.size,
    "cache-control": "public, max-age=3600",
  });
  fs.createReadStream(f).pipe(res);
});

// ---- Persistent Binary WebSocket Server ----
const workerSinks = new Map();
const workerSockets = new Map();
const ACK = Buffer.from([1]);
let wsBytesReceived = 0;
let wsFramesReceived = 0;

const wss = new WebSocketServer({ server: srv, path: "/ws", maxPayload: 64 * 1024 * 1024 });
wss.on("connection", (ws, req) => {
  const qs = new URL(req.url, "http://127.0.0.1").searchParams;
  const wid = qs.get("wid") || "0";
  workerSockets.set(wid, ws);
  let chain = Promise.resolve();

  ws.on("message", (data, isBinary) => {
    if (flags.verbose) console.log(`WS_MSG wid=${wid} isBinary=${isBinary} bytes=${data?.length}`);
    if (!isBinary) return;
    const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
    wsBytesReceived += buf.length;
    wsFramesReceived++;
    chain = chain
      .then(async () => {
        const sink = workerSinks.get(wid);
        if (sink) await sink(buf);
        if (ws.readyState === 1) ws.send(ACK);
      })
      .catch((err) => {
        console.error("WS_SINK_ERR", wid, err?.message ?? err);
        try {
          ws.close(1011, "sink error");
        } catch {}
      });
  });

  ws.on("close", () => {
    if (workerSockets.get(wid) === ws) workerSockets.delete(wid);
  });
});

await new Promise((k) => srv.listen(0, "127.0.0.1", k));
const port = srv.address().port;
const base = `http://127.0.0.1:${port}`;

// ---- Process RAM Sampler (Node RSS + Chromium Child Tree WorkingSet on Windows) ----
const sampleRamMB = (chromePid) => {
  const nodeMB = +(process.memoryUsage().rss / 1e6).toFixed(1);
  let chromeMB = null;
  if (os.platform() === "win32" && chromePid) {
    try {
      const cmd = `$p=${chromePid}; $all=@(Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -eq $p -or $_.ParentProcessId -eq $p }); ($all | Measure-Object WorkingSetSize -Sum).Sum`;
      const outStr = execFileSync("powershell", ["-NoProfile", "-Command", cmd], { encoding: "utf8", timeout: 5000 }).trim();
      const bytes = Number(outStr);
      if (Number.isFinite(bytes) && bytes > 0) chromeMB = +(bytes / 1e6).toFixed(1);
    } catch {}
  }
  return { nodeMB, chromeMB, totalMB: chromeMB !== null ? +(nodeMB + chromeMB).toFixed(1) : nodeMB };
};

// ---- Launch / Close Chromium Worker ----
const USE_SHADER_CACHE = !flags["no-shader-cache"];
const USE_WINDOW_SIM = !flags["no-window-sim"];
const cacheBase = os.platform() === "win32" && fs.existsSync("D:\\") ? "D:\\remotion-tmp\\aura-ws-profiles" : path.join(os.tmpdir(), "aura-ws-profiles");
const bootMetrics = [];
const openWorker = async (wid, simRange = null) => {
  const t0 = Date.now();
  const launchArgs = [...gpuArgs()];
  if (USE_SHADER_CACHE) {
    const profDir = path.join(cacheBase, `w${wid}`);
    fs.mkdirSync(profDir, { recursive: true });
    launchArgs.push(`--user-data-dir=${profDir}`);
  }
  const b = await pp.launch({
    executablePath: SHELL,
    headless: "shell",
    pipe: true,
    args: launchArgs,
    protocolTimeout: 600000,
  });
  const p = await b.newPage();
  let up = false;
  p.on("pageerror", (e) => {
    console.log("ERR", String(e.stack ?? e).slice(0, 900));
    if (!up) setTimeout(() => process.exit(1), 500);
  });
  let nerr = 0;
  p.on("console", (m) => (flags.verbose || m.type() === "error" || m.text().startsWith("!")) && nerr++ < 40 && console.log("LOG", m.type(), m.text().slice(0, 1800)));

  const qs = new URLSearchParams({
    w: String(W),
    h: String(H),
    q: String(QUAL),
    tier: TIER,
    m: FILM_MOD,
    wid: String(wid),
    ws: OPT.ws ? "1" : "0",
    cull: OPT.cull ? "1" : "0",
    skipEmptyCap: OPT.skipEmptyCap ? "1" : "0",
    hideVault: OPT.hideVault ? "1" : "0",
    instancedFolk: OPT.instancedFolk ? "1" : "0",
    skipSkyShd: OPT.skipSkyShd ? "1" : "0",
    n1: OPT.n1 ? "1" : "0",
    shadowReuse: OPT.shadowReuse ? "1" : "0",
    ...(NO_GRADE ? { ng: "1" } : {}),
    ...(USE_WINDOW_SIM && simRange ? { simMin: String(simRange[0]), simMax: String(simRange[1]) } : {}),
  });

  await p.goto(`${base}/_ws/film_ws.html?${qs.toString()}`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await p.waitForFunction("window.ready", { timeout: 180000 });
  up = true;

  const wallBootMs = Date.now() - t0;
  const info = await p.evaluate(() => window.__bootInfo);
  const chromePid = b.process()?.pid ?? null;
  bootMetrics.push({ wid, wallBootMs, chromePid, ...info });
  if (SHOW_GPU && bootMetrics.length === 1) {
    console.log("GPU:", info.gpu);
  }
  if (flags.verbose) console.log("BOOT_INFO:", JSON.stringify(info));
  return { b, p, chromePid, info };
};

const closeWorker = async (w, wid) => {
  if (!w) return;
  workerSinks.delete(String(wid));
  const sock = workerSockets.get(String(wid));
  if (sock) {
    try {
      sock.terminate();
    } catch {}
    workerSockets.delete(String(wid));
  }
  try {
    await w.b.close();
  } catch {}
};

// ---- FFmpeg Pipe Spawner ----
const enc = (o, ex = []) =>
  spawn(
    FF,
    ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${W}x${H}`, "-r", String(FPS), "-i", "-", "-vf", "vflip,scale=out_color_matrix=bt709:out_range=tv", ...ex, o],
    { stdio: ["pipe", "inherit", "inherit"] }
  );

const chunkEncArgs = () =>
  CHUNK_ENC === "qsv"
    ? ["-c:v", "h264_qsv", "-global_quality", "16", "-preset", "fast", "-pix_fmt", "nv12", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"]
    : ["-c:v", "libx264", "-crf", "14", "-preset", "fast", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"];

const tWall0 = Date.now();
const allFrameStats = [];
const ramSamples = [];
let recycleCount = 0;
let recoveryCount = 0;

if (mode === "still") {
  const T = r.map(Number).filter((x) => !Number.isNaN(x));
  if (!T.length) {
    console.error("Provide one or more timestamps in seconds.");
    process.exit(2);
  }
  const defaultWorkers = os.platform() === "win32" ? 1 : 3;
  const n = Math.min(Number(flags.workers ?? process.env.J ?? defaultWorkers), T.length);
  fs.mkdirSync(out, { recursive: true });

  // Split timestamps evenly across workers; each worker runs 1 single batched p.evaluate!
  const buckets = Array.from({ length: n }, () => []);
  T.forEach((t, idx) => buckets[idx % n].push(t));

  await Promise.all(
    buckets.map(async (times, wid) => {
      if (!times.length) return;
      const simRange = [Math.min(...times), Math.max(...times)];
      const w = await openWorker(wid, simRange);
      let idx = 0;
      let frameT0 = Date.now();
      workerSinks.set(String(wid), async (buf) => {
        const t = times[idx++];
        const dst = path.join(out, `${t.toFixed(2).padStart(5, "0")}.jpg`);
        const f = enc(dst, ["-frames:v", "1", "-q:v", "2", "-pix_fmt", "yuvj420p"]);
        f.stdin.end(buf);
        await new Promise((z) => f.on("close", z));
        console.log(`${t.toFixed(2)}s  ${Date.now() - frameT0}ms`);
        frameT0 = Date.now();
      });

      const batchRes = await w.p.evaluate((arr) => window.renderBatch(arr, "ws"), times);
      allFrameStats.push(...batchRes.perFrame);
      if (STATS_JSON) ramSamples.push({ stage: `still_w${wid}`, ...sampleRamMB(w.chromePid), jsHeapMB: batchRes.heapMB });
      await closeWorker(w, wid);
    })
  );
} else {
  const defaultWorkers = os.platform() === "win32" ? 1 : 2;
  const n = Number(flags.workers ?? r[0] ?? defaultWorkers);
  const fromS = Number(flags.from ?? r[1] ?? 0);
  const toS = Number(flags.to ?? r[2] ?? LEN);
  const A = Math.round(fromS * FPS);
  const Z = Math.round(toS * FPS);
  const k0 = Date.now();
  const tmp = out + "_parts";
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.mkdirSync(tmp, { recursive: true });
  if (!RESUME) {
    for (const f of fs.readdirSync(tmp)) if (f.endsWith(".ok")) fs.unlinkSync(path.join(tmp, f));
  }

  const jobs = [];
  for (let a = A, ci = 0; a < Z; a += CHUNK_SIZE, ci++) jobs.push({ a, z: Math.min(Z, a + CHUNK_SIZE), ci });
  const L = jobs.map((j) => `${j.a}.mp4`);
  let done = 0;
  let stressInjected = false;

  await Promise.all(
    Array.from({ length: n }, async (_, wid) => {
      let w = null;
      let chunksOnThisBrowser = 0;

      while (jobs.length) {
        const job = jobs.shift();
        const { a, z, ci } = job;
        if (RESUME && fs.existsSync(path.join(tmp, `${a}.ok`))) {
          done += z - a;
          continue;
        }

        let attempt = 0;
        let ok = false;
        while (!ok && attempt < 3) {
          attempt++;
          // Launch fresh Chromium OR recycle after RECYCLE_CHUNKS chunks for low-VRAM 120s+ resilience!
          if (!w || chunksOnThisBrowser >= RECYCLE_CHUNKS) {
            if (w) {
              recycleCount++;
              console.log(`[recycle #${recycleCount}] recycling Chromium after ${chunksOnThisBrowser} chunks (worker ${wid})`);
              await closeWorker(w, wid);
              w = null;
            }
            const winEndFrame = Math.min(Z, a + CHUNK_SIZE * RECYCLE_CHUNKS);
            w = await openWorker(wid, [a / FPS, winEndFrame / FPS]);
            chunksOnThisBrowser = 0;
          }

          const partMp4 = path.join(tmp, `${a}.mp4`);
          const f = enc(partMp4, chunkEncArgs());
          let ffErr = null;
          f.on("error", (e) => (ffErr = e));
          f.stdin.on("error", (e) => (ffErr = e));

          workerSinks.set(String(wid), async (buf) => {
            if (ffErr) throw ffErr;
            if (!f.stdin.write(buf)) await new Promise((s) => f.stdin.once("drain", s));
          });

          const times = [];
          for (let i = a; i < z; i++) times.push(i / FPS);

          try {
            // Optional real WebGL context-loss injection for adverse stress testing!
            if (STRESS_LOSE_CHUNK === ci && !stressInjected) {
              stressInjected = true;
              console.log(`[stress] triggering real WEBGL_lose_context on chunk ${ci} (attempt ${attempt})...`);
              await w.p.evaluate(() => window.__simulateContextLost());
            }

            // SINGLE batched p.evaluate() for the ENTIRE 48-frame chunk!
            const batchRes = await w.p.evaluate((arr) => window.renderBatch(arr, "ws"), times);
            f.stdin.end();
            const ffCode = await new Promise((s) => f.on("close", s));
            if (ffCode !== 0) throw new Error(`ffmpeg exited with code ${ffCode}`);

            fs.writeFileSync(path.join(tmp, `${a}.ok`), "");
            allFrameStats.push(...batchRes.perFrame);
            chunksOnThisBrowser++;
            done += z - a;
            if (STATS_JSON) {
              ramSamples.push({ chunk: ci, framesDone: done, ...sampleRamMB(w.chromePid), jsHeapMB: batchRes.heapMB });
            }
            console.log(
              `${done}/${Z - A}  ${((Date.now() - k0) / 1000).toFixed(1)}s  chunk=${(batchRes.totalMs / times.length).toFixed(1)}ms/f  calls=${batchRes.perFrame[0]?.calls ?? 0}  tris=${batchRes.perFrame[0]?.triangles ?? 0}`
            );
            ok = true;
          } catch (err) {
            recoveryCount++;
            console.error(`[recover #${recoveryCount}] chunk ${ci} attempt ${attempt} failed (${err?.message ?? err}); restarting Chromium...`);
            try {
              f.stdin.destroy();
              f.kill("SIGKILL");
            } catch {}
            await closeWorker(w, wid);
            w = null;
            chunksOnThisBrowser = 0;
            if (attempt >= 3) throw err;
          }
        }
      }

      await closeWorker(w, wid);
    })
  );

  const listFile = path.join(tmp, "l.txt");
  fs.writeFileSync(listFile, L.map((x) => `file '${x}'`).join("\n"));
  execFileSync(FF, ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", listFile, "-c", "copy", out]);
  console.log(out, Z - A, "frames", ((Date.now() - k0) / 1000).toFixed(2) + "s");
}

const totalWallMs = Date.now() - tWall0;
if (STATS_JSON) {
  const avg = (fn) => (allFrameStats.length ? +(allFrameStats.reduce((a, x) => a + fn(x), 0) / allFrameStats.length).toFixed(2) : 0);
  const peakNodeMB = ramSamples.length ? Math.max(...ramSamples.map((s) => s.nodeMB)) : +(process.memoryUsage().rss / 1e6).toFixed(1);
  const chromeVals = ramSamples.map((s) => s.chromeMB).filter((v) => v !== null);
  const peakChromeMB = chromeVals.length ? Math.max(...chromeVals) : null;
  const summary = {
    mode,
    out,
    width: W,
    height: H,
    fps: FPS,
    tier: TIER,
    opt: OPT,
    chunkSize: CHUNK_SIZE,
    recycleChunks: RECYCLE_CHUNKS,
    recycleCount,
    recoveryCount,
    totalWallMs,
    frameCount: allFrameStats.length,
    wallMsPerFrame: allFrameStats.length ? +(totalWallMs / allFrameStats.length).toFixed(2) : 0,
    avgRenderMs: avg((x) => x.frameMs),
    avgReadMs: avg((x) => x.readMs),
    avgSendMs: avg((x) => x.sendMs),
    avgCalls: avg((x) => x.calls),
    avgTris: avg((x) => x.triangles),
    avgMainCalls: avg((x) => x.mainCalls),
    avgMainTris: avg((x) => x.mainTris),
    httpRequests,
    httpMBServed: +(httpBytesServed / 1e6).toFixed(2),
    wsFramesReceived,
    wsMBReceived: +(wsBytesReceived / 1e6).toFixed(2),
    peakNodeMB,
    peakChromeMB,
    peakTotalMB: peakChromeMB !== null ? +(peakNodeMB + peakChromeMB).toFixed(1) : peakNodeMB,
    bootMetrics,
    ramSamples,
    perFrame: allFrameStats,
  };
  fs.mkdirSync(path.dirname(STATS_JSON), { recursive: true });
  fs.writeFileSync(STATS_JSON, JSON.stringify(summary, null, 2));
}

wss.close();
srv.close();
process.exit(0);
