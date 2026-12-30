// Windows-native CLI renderer for the Aura Monte-Carlo WebGL2 engine (supports PowerShell flags AND env vars!).
//
// Stills (PowerShell-friendly):
//   node render.mjs still out/s 0.6 2.4 7.1 --film ./starter.js --scale 0.5 --quality 0.8 [--workers 1] [--gpu]
//
// Video (PowerShell-friendly):
//   node render.mjs video out/film.mp4 --film ./starter.js --len 11.6 --scale 1 --quality 1 --workers 1 [--from 0 --to 11.6] [--resume]
//
// Also honors legacy env vars: S, Q, M, LEN, J, RESUME, GPU.
import http from "http";
import fs from "fs";
import path from "path";
import os from "os";
import { spawn, execFileSync } from "child_process";
import pp from "puppeteer-core";
import { ffmpeg, browser, gpuArgs, WORKSPACE_ROOT } from "./tools.mjs";

// ---- Parse CLI flags cleanly (works identically in PowerShell 5.1, CMD, and Bash) ----
const rawArgs = process.argv.slice(2);
const flags = {};
const pos = [];
for (let i = 0; i < rawArgs.length; i++) {
  const a = rawArgs[i];
  if (a.startsWith("--")) {
    const key = a.slice(2);
    if (["resume", "gpu", "ng"].includes(key)) {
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
  console.error("Usage:\n  node render.mjs still <outDir> <t1> [t2 ...] --film ./starter.js --scale 0.5 --quality 0.8\n  node render.mjs video <out.mp4> --film ./starter.js --len 12 --scale 1 --quality 1 --workers 1");
  process.exit(2);
}

const root = path.resolve(process.cwd());
const rootLower = os.platform() === "win32" ? root.toLowerCase() : root;
const wsLower = os.platform() === "win32" ? WORKSPACE_ROOT.toLowerCase() : WORKSPACE_ROOT;

const MT = {
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".html": "text/html",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff2": "font/woff2",
  ".bin": "application/octet-stream",
};

const FPS = Number(flags.fps ?? process.env.FPS ?? 24);
const SC = Number(flags.scale ?? process.env.S ?? 1);
const QUAL = Number(flags.quality ?? process.env.Q ?? 1);
const TIER = String(flags.tier ?? process.env.TIER ?? "balanced");
const rawFilm = String(flags.film ?? process.env.M ?? "").replace(/\\/g, "/");
const FILM_MOD = rawFilm
  ? rawFilm.startsWith("./") || rawFilm.startsWith("/") || rawFilm.startsWith("../")
    ? rawFilm
    : "./" + rawFilm
  : "";
const LEN = Number(flags.len ?? process.env.LEN ?? 12);
const RESUME = Boolean(flags.resume || process.env.RESUME);
const SHOW_GPU = Boolean(flags.gpu || process.env.GPU);
const NO_GRADE = Boolean(flags.ng || process.env.NG);

const W = Math.round((1080 * SC) / 2) * 2;
const H = Math.round((1920 * SC) / 2) * 2;
const sinks = {};

const srv = http
  .createServer(async (q, s) => {
    const u = decodeURIComponent(q.url.split("?")[0]);
    if (q.method === "POST") {
      const b = [];
      for await (const c of q) b.push(c);
      await sinks[u](Buffer.concat(b));
      s.writeHead(200);
      return s.end("ok");
    }
    s.writeHead(404);
    s.end();
  })
  .listen(0, "127.0.0.1");
await new Promise((k) => srv.on("listening", k));
const base = `http://127.0.0.1:${srv.address().port}`;

const FF = ffmpeg();
const SHELL = browser();
if (!FF || !SHELL) {
  console.error((FF ? "" : "ffmpeg ") + (SHELL ? "" : "browser ") + "missing: run  node setup.mjs");
  process.exit(1);
}

const resolveAsset = (urlPath) => {
  const rel = urlPath.startsWith("/mesh/") ? urlPath.replace("/mesh/", "/bake/") + ".bin" : urlPath;
  const trimmed = rel.replace(/^\/+/, "");
  const cand1 = path.resolve(root, trimmed);
  const c1Check = os.platform() === "win32" ? cand1.toLowerCase() : cand1;
  if (c1Check.startsWith(rootLower) && fs.existsSync(cand1) && !fs.statSync(cand1).isDirectory()) {
    return cand1;
  }
  // Fallback: allow /fonts/*, /public/*, or /assets/* from workspace root
  if (trimmed.startsWith("public/") || trimmed.startsWith("fonts/")) {
    const cand2 = path.resolve(WORKSPACE_ROOT, trimmed.startsWith("fonts/") ? path.join("public", trimmed) : trimmed);
    const c2Check = os.platform() === "win32" ? cand2.toLowerCase() : cand2;
    if (c2Check.startsWith(wsLower) && fs.existsSync(cand2) && !fs.statSync(cand2).isDirectory()) {
      return cand2;
    }
  }
  return null;
};

const files = async (p) => {
  const c = await p.createCDPSession();
  c.on("Fetch.requestPaused", async (e) => {
    const u = decodeURIComponent(new URL(e.request.url).pathname);
    if (u === "/favicon.ico") {
      return c.send("Fetch.fulfillRequest", { requestId: e.requestId, responseCode: 204 });
    }
    const f = resolveAsset(u);
    if (!f) console.log("404", u);
    await c.send(
      "Fetch.fulfillRequest",
      f
        ? {
            requestId: e.requestId,
            responseCode: 200,
            responseHeaders: [{ name: "content-type", value: MT[path.extname(f).toLowerCase()] ?? "application/octet-stream" }],
            body: fs.readFileSync(f).toString("base64"),
          }
        : { requestId: e.requestId, responseCode: 404 }
    );
  });
  await c.send("Fetch.enable", {
    patterns: [
      "*/film.html*",
      "*.js*",
      "*.mjs*",
      "*.json*",
      "*.png*",
      "*.jpg*",
      "*.jpeg*",
      "*.webp*",
      "*.ttf*",
      "*.otf*",
      "*.woff2*",
      "*/mesh/*",
      "*/img/*",
      "*/fonts/*",
      "*/assets/*",
      "*/favicon.ico",
    ].map((urlPattern) => ({ urlPattern })),
  });
};

const open = async () => {
  const b = await pp.launch({
    executablePath: SHELL,
    headless: "shell",
    pipe: true,
    args: gpuArgs(),
    protocolTimeout: 600000,
  });
  const p = await b.newPage();
  let up = false;
  p.on("pageerror", (e) => {
    console.log("ERR", String(e.stack ?? e).slice(0, 900));
    if (!up) setTimeout(() => process.exit(1), 500);
  });
  let nerr = 0;
  p.on("console", (m) => (m.type() === "error" || m.text().startsWith("!")) && nerr++ < 8 && console.log("LOG", m.text().slice(0, 1800)));
  await files(p);
  const qs = new URLSearchParams({ w: String(W), h: String(H), q: String(QUAL), tier: TIER, m: FILM_MOD, ...(NO_GRADE ? { ng: "1" } : {}) });
  await p.goto(`${base}/film.html?${qs.toString()}`);
  await p.waitForFunction("window.ready", { timeout: 180000 });
  up = true;
  if (SHOW_GPU) {
    console.log(
      "GPU:",
      await p.evaluate(() => {
        const g = document.createElement("canvas").getContext("webgl2");
        const e = g?.getExtension("WEBGL_debug_renderer_info");
        return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "unknown";
      })
    );
  }
  return [b, p];
};

const enc = (o, ex = []) =>
  spawn(FF, ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${W}x${H}`, "-r", String(FPS), "-i", "-", "-vf", "vflip,scale=out_color_matrix=bt709:out_range=tv", ...ex, o], {
    stdio: ["pipe", "inherit", "inherit"],
  });

if (mode === "still") {
  const T = r.map(Number).filter((x) => !Number.isNaN(x));
  if (!T.length) {
    console.error("Provide one or more timestamps in seconds, e.g.: node render.mjs still out/test 1.2 6.9");
    process.exit(2);
  }
  const defaultWorkers = os.platform() === "win32" ? 1 : 3;
  const n = Math.min(Number(flags.workers ?? process.env.J ?? defaultWorkers), T.length);
  fs.mkdirSync(out, { recursive: true });
  const q = [...T];
  await Promise.all(
    Array.from({ length: n }, async () => {
      const [b, p] = await open();
      while (q.length) {
        const t = q.shift();
        const k = Date.now();
        const u = `/s${t}`;
        sinks[u] = async (d) => {
          const dst = path.join(out, `${t.toFixed(2).padStart(5, "0")}.jpg`);
          const f = enc(dst, ["-frames:v", "1", "-q:v", "2", "-pix_fmt", "yuvj420p"]);
          f.stdin.end(d);
          await new Promise((z) => f.on("close", z));
        };
        await p.evaluate(
          async (t, u) => {
            try {
              await window.shot(t, u);
            } catch (e) {
              console.error("SHOT " + t + " " + String(e.stack).slice(0, 600));
            }
          },
          t,
          u
        );
        console.log(`${t.toFixed(2)}s  ${Date.now() - k}ms`);
      }
      await b.close();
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
  const C = 48;
  const jobs = [];
  for (let a = A; a < Z; a += C) jobs.push([a, Math.min(Z, a + C)]);
  const L = jobs.map((j) => `${j[0]}.mp4`);
  let done = 0;

  await Promise.all(
    Array.from({ length: n }, async () => {
      const [b, p] = await open();
      while (jobs.length) {
        const [a, z] = jobs.shift();
        if (RESUME && fs.existsSync(path.join(tmp, `${a}.ok`))) {
          done += z - a;
          continue;
        }
        const partMp4 = path.join(tmp, `${a}.mp4`);
        const f = enc(partMp4, [
          "-c:v",
          "libx264",
          "-crf",
          "14",
          "-preset",
          "fast",
          "-pix_fmt",
          "yuv420p",
          "-colorspace",
          "bt709",
          "-color_primaries",
          "bt709",
          "-color_trc",
          "bt709",
        ]);
        const u = `/v${a}`;
        sinks[u] = async (d) => {
          if (!f.stdin.write(d)) await new Promise((s) => f.stdin.once("drain", s));
        };
        for (let i = a; i < z; i++) {
          await p.evaluate((t, u) => window.shot(t, u), i / FPS, u);
          done++;
        }
        f.stdin.end();
        await new Promise((s) => f.on("close", s));
        fs.writeFileSync(path.join(tmp, `${a}.ok`), "");
        console.log(`${done}/${Z - A}  ${((Date.now() - k0) / 1000).toFixed(0)}s`);
      }
      await b.close();
    })
  );

  const listFile = path.join(tmp, "l.txt");
  fs.writeFileSync(listFile, L.map((x) => `file '${x}'`).join("\n"));
  execFileSync(FF, ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", listFile, "-c", "copy", out]);
  console.log(out, Z - A, "frames", ((Date.now() - k0) / 1000).toFixed(0) + "s");
}

srv.close();
process.exit(0);
