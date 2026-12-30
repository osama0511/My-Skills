// node setup.mjs — One-time Windows-friendly setup for the Aura Monte-Carlo WebGL2 engine.
// Reuses existing chrome-headless-shell.exe & ffmpeg (zero duplicate downloads!) and bakes SDF 3D shapes.
import fs from "fs";
import { execSync } from "child_process";

const run = (c) => {
  console.log(">", c);
  execSync(c, { stdio: "inherit" });
};

if (+process.versions.node.split(".")[0] < 20) {
  console.log("Node 20 or newer is needed (this is " + process.versions.node + "). Get it from nodejs.org");
  process.exit(1);
}
if (!fs.existsSync("node_modules/three") || !fs.existsSync("node_modules/puppeteer-core")) {
  run("npm install --no-audit --no-fund");
}
const { ffmpeg, browser } = await import("./tools.mjs");
if (!ffmpeg()) run("npm install --no-audit --no-fund ffmpeg-static");
if (!browser()) run("npx --yes @puppeteer/browsers install chrome-headless-shell@stable --path ./chrome");

fs.mkdirSync("out", { recursive: true });
fs.mkdirSync("bake", { recursive: true });
run("node bake.mjs");

console.log(
  "ffmpeg:",
  ffmpeg() ?? "MISSING",
  "\nbrowser:",
  browser() ?? "MISSING",
  "\nshapes:",
  fs.readdirSync("bake").filter((f) => f.endsWith(".bin")).length,
  "\nTest picture: node render.mjs still out/test 1.2 6.9 --scale 0.4 --quality 0.8 --gpu"
);
