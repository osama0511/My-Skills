import { Film, load } from "./gl.js";

// Load bundled open Arabic/Latin fonts BEFORE first frame so captions render identically every time!
const loadAuraFonts = async () => {
  const specs = [
    ["ReadexPro", "/fonts/ReadexPro.ttf", "400 700"],
    ["Marhey", "/fonts/Marhey.ttf", "400 700"],
  ];
  await Promise.all(
    specs.map(async ([name, url, weight]) => {
      try {
        const ff = new FontFace(name, `url(${url}) format('truetype')`, { weight });
        await ff.load();
        document.fonts.add(ff);
      } catch {}
    })
  );
};

await loadAuraFonts();
const Q = new URLSearchParams(location.search);
const W = +Q.get("w");
const H = +Q.get("h");
const TIER = Q.get("tier") || "balanced";
const TIER_CFG = {
  fast: { sunRes: 1024, skyRes: 512, nScale: 0.32 },
  balanced: { sunRes: 2048, skyRes: 768, nScale: 0.55 },
  cinema: { sunRes: 4096, skyRes: 1536, nScale: 1.0 },
}[TIER] ?? { sunRes: 2048, skyRes: 768, nScale: 0.55 };

await load(await (await fetch("/bake/list.json")).json());
const F = new Film(W, H, TIER_CFG);
const rawMod = (Q.get("m") || "./starter.js").replace(/\\/g, "/");
const modSpec =
  rawMod.startsWith("./") || rawMod.startsWith("/") || rawMod.startsWith("../")
    ? rawMod
    : "./" + rawMod;
const { build } = await import(modSpec);
const D = await build(F);
const GD = Q.get("ng") ? {} : (await import("./grade.js").catch(() => ({}))).default ?? {};
F.grade = (t, s) => {
  const L = GD[s.t0.toFixed(2)];
  if (!L) return null;
  let i = 0;
  while (i < L.length - 1 && L[i + 1][0] <= t) i++;
  const a = L[i];
  const b = L[Math.min(i + 1, L.length - 1)];
  const u = b === a ? 0 : Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
  return a.slice(1).map((v, k) => v + (b[k + 1] - v) * u);
};
window.shot = async (t, url) => {
  const s = D.shots.find((s) => t + 0.002 >= s.t0 && t + 0.002 < s.t1) ?? D.shots.at(-1);
  F.overlay = D.overlay;
  D.enter(s, t);
  const N = s.N;
  s.N = Math.max(4, Math.round((N ?? 32) * +Q.get("q") * TIER_CFG.nScale));
  F.frame(t, s);
  s.N = N;
  await fetch(url, { method: "POST", body: F.pixels() });
};
window.ready = true;
