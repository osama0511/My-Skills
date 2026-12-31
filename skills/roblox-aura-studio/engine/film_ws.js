// film_ws.js — PR-01 Upgraded WebGL2 Browser Harness (Isolated Prototype)
// Features:
//   - Persistent binary WebSocket frame transport with double-buffered Uint8Array (0 per-frame GC allocs)
//   - Single batched chunk execution (window.renderBatch) eliminating 48x CDP p.evaluate round-trips
//   - Zero-cost empty caption skip (eliminates 8.3 MB/frame CPU->GPU texImage2D upload when overlay == null)
//   - Smart frustum culling (--cull) with dynamic-buffer (Drape cloth) auto-detection guard
//   - GPU-instanced low-poly sculpted crowd (--instanced-folk) replacing 6.21M-tri X.folk in 1 draw call
//   - Underground Vault auto-cull in above-ground Arena shots (--hide-vault)
//   - Sun-only shadow mode (--skip-sky-shd) + single-sample crisp mode (--n1) + shadow reuse (--shadow-reuse)
//   - webglcontextlost guard + per-frame WebGL draw-call / triangle / timing telemetry
import { Film, load, THREE, V3, M, mat, grp, instGeo, G } from "/gl.js";
import { merge } from "/chars.js";
import { T4 } from "/world.js";

const tBoot0 = performance.now();

// Load bundled open Arabic/Latin fonts BEFORE first frame so captions render identically every time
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
const W = +Q.get("w") || 720;
const H = +Q.get("h") || 1280;
const QUAL = +Q.get("q") || 1;
const TIER = Q.get("tier") || "balanced";
const WID = Q.get("wid") || "0";
const SIM_MIN = Q.has("simMin") ? Number(Q.get("simMin")) : null;
const SIM_MAX = Q.has("simMax") ? Number(Q.get("simMax")) : null;

const OPT = {
  ws: Q.get("ws") !== "0",
  cull: Q.get("cull") === "1",
  skipEmptyCap: Q.get("skipEmptyCap") !== "0",
  hideVault: Q.get("hideVault") === "1",
  instancedFolk: Q.get("instancedFolk") === "1",
  skipSkyShd: Q.get("skipSkyShd") === "1",
  n1: Q.get("n1") === "1",
  shadowReuse: Q.get("shadowReuse") === "1",
};

const TIER_CFG = {
  turbo: { sunRes: 1024, skyRes: 384, nScale: 0.14, minN: 2, shadowReuse: true },
  fast: { sunRes: 1024, skyRes: 512, nScale: 0.32, minN: 4, shadowReuse: false },
  balanced: { sunRes: 2048, skyRes: 768, nScale: 0.55, minN: 4, shadowReuse: false },
  cinema: { sunRes: 4096, skyRes: 1536, nScale: 1.0, minN: 4, shadowReuse: false },
}[TIER] ?? { sunRes: 2048, skyRes: 768, nScale: 0.55, minN: 4, shadowReuse: false };

if (OPT.shadowReuse || OPT.n1) TIER_CFG.shadowReuse = true;
if (OPT.n1) TIER_CFG.minN = 1;

const tMesh0 = performance.now();
await load(await (await fetch("/bake/list.json")).json());
const meshLoadMs = performance.now() - tMesh0;

// ---- FastFilm: Subclass of untouched aura/gl.js Film with zero-alloc buffers & GPU speedups ----
class FastFilm extends Film {
  constructor(w, h, cfg, opt) {
    super(w, h, cfg);
    this.opt = opt;
    this.skipSkyShd = !!opt.skipSkyShd;
    this.skipEmptyCap = !!opt.skipEmptyCap;
    this.contextLost = false;
    this._preRenderHook = null;

    // Double-buffered reusable pixel readback buffers (zero per-frame GC churn!)
    this._pixelBufs = [new Uint8Array(w * h * 4), new Uint8Array(w * h * 4)];

    // 1x1 transparent dummy texture so caption-less frames never upload W*H*4 bytes via texImage2D
    const z = new Uint8Array(4);
    this._emptyCap = new THREE.DataTexture(z, 1, 1, THREE.RGBAFormat);
    this._emptyCap.colorSpace = THREE.NoColorSpace;
    this._emptyCap.generateMipmaps = false;
    this._emptyCap.minFilter = THREE.NearestFilter;
    this._emptyCap.magFilter = THREE.NearestFilter;
    this._emptyCap.needsUpdate = true;

    // Clear sky shadow targets once so depth textures are always valid when skipSkyShd=true
    if (this.skipSkyShd) {
      this.r.setClearColor(0xffffff, 1);
      for (let k = 0; k < 2; k++) {
        this.r.setRenderTarget(this.sky[k]);
        this.r.clear(true, true, false);
      }
      this.r.setRenderTarget(null);
    }

    // webglcontextlost resilience guard
    this.r.domElement.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.contextLost = true;
      window.__contextLost = true;
      console.error("!WEBGL_CONTEXT_LOST");
    });

    this.lastStats = {
      calls: 0,
      triangles: 0,
      mainCalls: 0,
      mainTris: 0,
      sunCalls: 0,
      sunTris: 0,
      skyCalls: 0,
      skyTris: 0,
      samples: 0,
    };
  }

  frame(t, shot) {
    if (this.contextLost || this.r.getContext().isContextLost()) throw new Error("WEBGL_CONTEXT_LOST");
    const r = this.r;
    const N = shot.N ?? 32;
    const sc = shot.scene;
    const sh = (shot.shutter ?? 0.5) / 24;
    const isSingle = N === 1;

    r.info.autoReset = false;
    r.info.reset();
    let mainCalls = 0, mainTris = 0;
    let sunCalls = 0, sunTris = 0;
    let skyCalls = 0, skyTris = 0;

    r.setRenderTarget(this.acc);
    r.setClearColor(0, 0);
    r.clear();

    const hal = (i, b) => {
      let f = 1, x = 0;
      while (i > 0) {
        f /= b;
        x += f * (i % b);
        i = Math.floor(i / b);
      }
      return x;
    };

    const origT0 = shot._origT0 ?? shot.t0;
    const origT1 = shot._origT1 ?? shot.t1;
    for (let i = 0; i < N; i++) {
      const ts = isSingle
        ? Math.min(origT1 - 1e-4, Math.max(origT0, t))
        : Math.min(origT1 - 1e-4, Math.max(origT0, t + ((i + 0.5) / N - 0.5) * sh));
      const tp0 = performance.now();
      const st = shot.pose(ts, t);
      const poseMs = performance.now() - tp0;
      if (poseMs > 2000) console.log(`!POSE_SIM t=${t.toFixed(2)} poseMs=${poseMs.toFixed(0)}`);
      if (this._preRenderHook) this._preRenderHook(st, ts, t, i);
      G.uTime.value = st.wt ?? ts;
      sc.updateMatrixWorld(true);

      const j = (i * 7 + 3) % N;
      const h1 = isSingle ? 0.5 : hal(j + 1, 2);
      const h2 = isSingle ? 0.5 : hal(j + 1, 3);
      const h3 = isSingle ? 0.0 : hal(i + 1, 5);
      const h4 = isSingle ? 0.0 : hal(i + 1, 7);

      const sd = (st.sun ?? shot.sun).clone().normalize();
      const a = h1 * 6.283;
      const q = Math.sqrt(h2) * (shot.sunSize ?? 0.02);
      const t1 = V3(0, 1, 0).cross(sd).normalize();
      const t2 = sd.clone().cross(t1);
      const sj =
        this.shadowReuse || isSingle
          ? sd.clone()
          : sd.clone().addScaledVector(t1, Math.cos(a) * q).addScaledVector(t2, Math.sin(a) * q).normalize();

      if ((!this.shadowReuse && !isSingle) || i === 0) {
        G.uSunDir.value.copy(sj);
        const foc = st.focus ?? shot.focus;
        const R = st.R ?? shot.R ?? 12;
        G.uPass.value = 1;

        // 1. Directional Sun Shadow Map
        let o = this.lightCam(sj, foc, R, h3 * 6.28);
        G.uSunS.value = null;
        G.uSkyS0.value = null;
        G.uSkyS1.value = null;
        r.setClearColor(0xffffff, 1);
        r.setRenderTarget(this.sun);
        r.clear();
        const sc0 = r.info.render.calls, st0 = r.info.render.triangles;
        r.render(sc, o);
        sunCalls += r.info.render.calls - sc0;
        sunTris += r.info.render.triangles - st0;
        G.uSunM.value.multiplyMatrices(o.projectionMatrix, o.matrixWorldInverse);

        // 2. Dual Hemisphere Sky Fill (render shadow maps OR fast sun-only skip!)
        for (let k = 0; k < 2; k++) {
          const n = i * 2 + k;
          const M2 = N * 2;
          const y =
            this.shadowReuse || isSingle || this.skipSkyShd
              ? k === 0 ? 0.38 : 0.74
              : (((n * (M2 > 40 ? 37 : 13) + 5) % M2) + 0.5) / M2;
          const yy = 0.06 + 0.94 * y;
          const ph =
            this.shadowReuse || isSingle || this.skipSkyShd
              ? k === 0 ? 0.9 : 4.04
              : n * 2.39996 + 0.7;
          const s = Math.sqrt(1 - yy * yy);
          const d = V3(Math.cos(ph) * s, yy, Math.sin(ph) * s);
          G.uSkyD.value[k].copy(d);
          const L = G.uHor.value.clone().lerp(G.uZen.value, Math.min(1, yy / 0.8));

          if (this.skipSkyShd) {
            // Fast-exit matrix: z=-10 -> c.z < 0 -> shd() immediately returns 1.0 (0 texture fetch + 0 geometry pass!)
            G.uSkyM.value[k].makeTranslation(0, 0, -10);
            // Slight 0.86 AO compensation preserves deep contrast without sky shadow darkening
            G.uSkyC.value[k].copy(L).multiplyScalar((shot.skyK ?? 1.0) * 0.86);
          } else {
            o = this.lightCam(d, foc, shot.skyR ?? R, ph);
            r.setRenderTarget(this.sky[k]);
            r.clear();
            const kc0 = r.info.render.calls, kt0 = r.info.render.triangles;
            r.render(sc, o);
            skyCalls += r.info.render.calls - kc0;
            skyTris += r.info.render.triangles - kt0;
            G.uSkyM.value[k].multiplyMatrices(o.projectionMatrix, o.matrixWorldInverse);
            G.uSkyC.value[k].copy(L).multiplyScalar(shot.skyK ?? 1.0);
          }
        }
      }

      // 3. Main Camera Pass
      G.uPass.value = 0;
      G.uSunS.value = this.sun.depthTexture;
      G.uSkyS0.value = this.sky[0].depthTexture;
      G.uSkyS1.value = this.sky[1].depthTexture;

      const c = this.cam;
      const C = st.cam;
      c.fov = C.fov ?? 35;
      c.aspect = this.W / this.H;
      c.near = C.near ?? 0.2;
      c.far = C.far ?? 4000;
      c.position.copy(C.p);
      c.up.set(Math.sin(C.roll ?? 0), Math.cos(C.roll ?? 0), 0);
      c.lookAt(C.t);

      const f = C.t.clone().sub(C.p);
      const fd = C.fd ?? f.length();
      f.normalize();
      G.uLens.value.set(isSingle ? 0 : C.ap ?? 0, fd);

      const rt = f.clone().cross(c.up).normalize();
      const up = rt.clone().cross(f);
      let lx = 0, ly = 0;
      if (!isSingle && (C.ap ?? 0) > 0) {
        const la = h4 * 6.283;
        const lr = Math.sqrt((((i * 11 + 2) % N) + 0.5) / N) * (C.ap ?? 0);
        lx = Math.cos(la) * lr;
        ly = Math.sin(la) * lr;
        c.position.addScaledVector(rt, lx).addScaledVector(up, ly);
      }

      c.updateProjectionMatrix();
      if (!isSingle) {
        const e = c.projectionMatrix.elements;
        const nh = Math.tan((c.fov * Math.PI) / 360);
        e[8] += -lx / (fd * nh * c.aspect) + ((h1 - 0.5) * 2) / this.W;
        e[9] += -ly / (fd * nh) + ((h2 - 0.5) * 2) / this.H;
      }
      c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
      c.updateMatrixWorld();

      r.setRenderTarget(this.main);
      r.setClearColor(shot.bg ?? 0, 1);
      r.clear();
      const mc0 = r.info.render.calls, mt0 = r.info.render.triangles;
      r.render(sc, c);
      mainCalls += r.info.render.calls - mc0;
      mainTris += r.info.render.triangles - mt0;

      this.pAdd.uniforms.a.value = this.main.texture;
      this.pAdd.uniforms.k.value.x = 1 / N;
      r.autoClear = false;
      this.quad(this.pAdd, this.acc);
      r.autoClear = true;
      this.last = st;
    }

    // 4. Bloom pyramid + ACES Film Grade + Conditional Caption Upload
    let src = this.acc.texture;
    const L = shot.look ?? {};
    this.b.forEach(([x, y], i) => {
      this.pDn.uniforms.a.value = src;
      this.pDn.uniforms.px.value.set(1 / src.image.width, 1 / src.image.height);
      this.pDn.uniforms.k.value.x = i ? 0 : L.th ?? 1.1;
      this.quad(this.pDn, x);
      src = x.texture;
      for (let q = 0; q < 2; q++) {
        this.pBl.uniforms.a.value = x.texture;
        this.pBl.uniforms.px.value.set(1 / x.width, 0);
        this.quad(this.pBl, y);
        this.pBl.uniforms.a.value = y.texture;
        this.pBl.uniforms.px.value.set(0, 1 / x.height);
        this.quad(this.pBl, x);
      }
    });

    const FU = this.pFin.uniforms;
    FU.a.value = this.acc.texture;
    [..."bcde"].forEach((n, i) => (FU[n].value = this.b[i][0].texture));
    FU.k.value.set(L.bloom ?? 0.5, (L.exp ?? 1) * (this.last.exp ?? 1), this.last.flash ?? 0, (t * 24) % 97);
    FU.q.value.set(L.vig ?? 0.55, L.sat ?? 0.92, L.con ?? 0.35, 0);
    FU.w.value.set(...(L.tint ?? [0.0, 0.008, 0.022]), 0);
    const gd = this.grade?.(t, shot);
    FU.g1.value.set(...(gd ? gd.slice(0, 3) : [1, 1, 1]), 0);
    FU.g2.value.set(...(gd ? gd.slice(3) : [0, 0, 0]), 0);

    if (this.overlay) {
      this.overlay(this.cc.getContext("2d"), t);
      this.ct.needsUpdate = true;
      FU.cap.value = this.ct;
    } else if (this.skipEmptyCap) {
      FU.cap.value = this._emptyCap;
    } else {
      this.ct.needsUpdate = true;
      FU.cap.value = this.ct;
    }
    this.quad(this.pFin, null);

    this.lastStats = {
      calls: r.info.render.calls,
      triangles: r.info.render.triangles,
      mainCalls,
      mainTris,
      sunCalls,
      sunTris,
      skyCalls,
      skyTris,
      samples: N,
      geometries: r.info.memory.geometries,
      textures: r.info.memory.textures,
    };
  }

  readPixelsSlot(slot = 0) {
    const g = this.r.getContext();
    const b = this._pixelBufs[slot & 1];
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.readPixels(0, 0, this.W, this.H, g.RGBA, g.UNSIGNED_BYTE, b);
    return b;
  }
}

const F = new FastFilm(W, H, TIER_CFG, OPT);

const rawMod = (Q.get("m") || "./starter.js").replace(/\\/g, "/");
const modSpec = rawMod.startsWith("/") ? rawMod : "/" + rawMod.replace(/^\.\//, "");
const tBuild0 = performance.now();
const { build } = await import(modSpec);
const D = await build(F);
const buildMs = performance.now() - tBuild0;

// Windowed cloth pre-sim: clamp nphys Sim.run() to [SIM_MIN - 1.5s, SIM_MAX + 0.15s] so short clips & recycles never burn 44s simulating unused footage!
for (const s of D.shots) {
  s._origT0 = s.t0;
  s._origT1 = s.t1;
  if (SIM_MIN !== null && SIM_MAX !== null && Number.isFinite(SIM_MIN) && Number.isFinite(SIM_MAX)) {
    const win0 = Math.max(s._origT0, SIM_MIN - 1.5);
    const win1 = Math.min(s._origT1, SIM_MAX + 0.15);
    if (win1 > win0 && win1 - win0 < s._origT1 - s._origT0 - 2.0) {
      s.t0 = s.slowMap ? s.slowMap.f(win0) : win0;
      s.st1 = s.slowMap ? s.slowMap.f(win1) : win1;
    }
  }
}

const GD = Q.get("ng") ? {} : (await import("/grade.js").catch(() => ({}))).default ?? {};
F.grade = (t, s) => {
  const L = GD[(s._origT0 ?? s.t0).toFixed(2)];
  if (!L) return null;
  let i = 0;
  while (i < L.length - 1 && L[i + 1][0] <= t) i++;
  const a = L[i];
  const b = L[Math.min(i + 1, L.length - 1)];
  const u = b === a ? 0 : Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
  return a.slice(1).map((v, k) => v + (b[k + 1] - v) * u);
};

// =========================================================================
// RUNTIME SCENE SPEED PATCHES (Zero edits to aura/* production files!)
// =========================================================================
const scene = D.shots[0]?.scene;

const countSubtreeTris = (obj) => {
  let tris = 0;
  obj.traverse((o) => {
    if (o.isMesh && o.geometry) {
      const g = o.geometry;
      const c = g.index ? g.index.count / 3 : (g.attributes.position?.count ?? 0) / 3;
      const inst = g.isInstancedBufferGeometry ? g.instanceCount ?? 1 : 1;
      tris += c * inst;
    }
  });
  return Math.round(tris);
};

// 1. Detect X.folk (10 high-res SDF folk characters totaling ~6.21M triangles)
let folkGroup = null;
let instFolkMesh = null;
let instFolkGeo = null;
let replacedFolkTris = 0;
let instFolkTris = 0;

if (OPT.instancedFolk && scene) {
  for (const ch of scene.children) {
    if (ch.isGroup && ch.children.length === 10 && ch.children.every((c) => c.isGroup && c.children.length >= 2)) {
      const tris = countSubtreeTris(ch);
      if (tris > 1_000_000) {
        folkGroup = ch;
        replacedFolkTris = tris;
        break;
      }
    }
  }
  if (folkGroup) {
    // Build a single sculpted superellipsoid GPU-instanced crowd matching Aura's visual language (~920 tris/person = ~9.2k tris total, 1 draw call!)
    const ball = (e = 2 / 3.6, segW = 12, segH = 8) => {
      const g = new THREE.SphereGeometry(1, segW, segH);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        p.setXYZ(
          i,
          Math.sign(x) * Math.pow(Math.abs(x), e),
          Math.sign(y) * Math.pow(Math.abs(y), e),
          Math.sign(z) * Math.pow(Math.abs(z), e)
        );
      }
      g.computeVertexNormals();
      return g;
    };
    const L = [];
    const b = (p, s, c) => L.push([ball(), T4(p, [0, 0, 0], s), c]);
    // Head + Hair + Torso + Arms + Hands + Legs + Boots (matching exact 12.5u height of X.folk!)
    b([0, 12.1, 0], [1.55, 1.55, 1.45], [1, 1, 1, 2]);        // head (skin)
    b([0, 13.1, -0.22], [1.74, 0.94, 1.64], [1, 1, 1, 3]);    // sculpted hair cap
    b([0, 8.1, 0], [2.08, 2.85, 1.24], [1, 1, 1, 1]);         // tunic/armor torso
    for (const s of [-1, 1]) {
      b([s * 2.55, 8.0, 0.25], [0.74, 2.38, 0.74], [1, 1, 1, 1]); // arms
      b([s * 2.65, 5.5, 0.50], [0.58, 0.58, 0.58], [1, 1, 1, 2]); // hands
      b([s * 1.0, 3.2, 0], [0.94, 2.78, 0.94], [1, 1, 1, 4]);     // legs
      b([s * 1.04, 0.72, 0.42], [0.98, 0.74, 1.46], [0.06, 0.04, 0.03, 5]); // boots
    }
    const baseG = merge(L);
    const nInst = folkGroup.children.length;
    instFolkGeo = instGeo(baseG, nInst);
    instFolkTris = countSubtreeTris({ traverse: (fn) => fn({ isMesh: true, geometry: instFolkGeo }) });

    // Match exact FK palette from town.js + animated breathing/cheer/panic sway in vertex shader
    const fm = mat(21, {
      vc: 1,
      inst: 1,
      vdef: `void deform(inout vec3 p, inout vec3 n) {
        float k = smoothstep(4.5, 12.5, p.y);
        float panic = i3.z;
        float sway = sin(uTime * (1.8 + 4.5 * panic) + i3.w * 2.1);
        p.x += sway * (0.14 + 0.26 * panic) * k;
        p.y += abs(sin(uTime * (2.4 + 4.0 * panic) + i3.w * 1.7)) * (0.10 + 0.32 * panic) * k;
      }`,
      code: `{
        float f = vC.a;
        float idx = vI.w;
        vec3 sh = idx < 1.5 ? vec3(.16,.26,.36)
                : idx < 2.5 ? vec3(.56,.32,.07)
                : idx < 3.5 ? vec3(.34,.10,.12)
                : idx < 4.5 ? vec3(.20,.33,.16)
                : idx < 5.5 ? vec3(.62,.55,.42)
                : idx < 6.5 ? vec3(.13,.12,.22)
                : idx < 7.5 ? vec3(.62,.20,.07)
                : vec3(.25,.17,.11);
        vec3 sk = mix(vec3(.64,.40,.27), vec3(.34,.19,.12), fract(idx * .37));
        vec3 ha = idx < 2.5 || idx > 5.5 ? vec3(.04,.025,.02) : vec3(.48,.34,.22);
        s.a = f < 1.5 ? sh
            : f < 2.5 ? sk
            : f < 3.5 ? ha
            : f < 4.5 ? vec3(.11,.09,.12)
            : vC.rgb;
        s.a *= .82 + .36 * vn(o * 2.0);
        s.r = .86; s.w = .36;
      }`,
    });
    instFolkMesh = M(instFolkGeo, fm, null, scene);
    instFolkMesh.visible = false;
  }
}

// 2. Detect Underground Vault group (positioned at y = -105)
let vaultGroup = null;
if (OPT.hideVault && scene) {
  for (const ch of scene.children) {
    if (ch.isGroup && Math.abs(ch.position.y - -105) < 1.0) {
      vaultGroup = ch;
      break;
    }
  }
}

// 3. Smart Frustum Culling (--cull) with automatic dynamic-buffer (Drape cloth) guard
const culledWatch = [];
let culledEnabledCount = 0;
if (OPT.cull && scene) {
  scene.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const g = obj.geometry;
    const m = obj.material;
    if (g.isInstancedBufferGeometry) return;
    if (m?.defines?.STRAND !== undefined || m?.defines?.INST !== undefined) return;
    if (m?.defines?.MAT === 19 || m?.defines?.MAT === 14 || m?.defines?.MAT === 16) return;
    if (m?.depthTest === false) return;
    if (typeof m?.vertexShader === "string" && m.vertexShader.includes("#if 1\n deform")) return;
    const posAttr = g.attributes?.position;
    if (!posAttr || posAttr.count < 3) return;
    if (!g.boundingSphere) g.computeBoundingSphere();
    if (!g.boundingSphere || !Number.isFinite(g.boundingSphere.radius) || g.boundingSphere.radius <= 1e-4) return;
    obj.frustumCulled = true;
    culledWatch.push({ obj, attr: posAttr, ver: posAttr.version });
    culledEnabledCount++;
  });
}

const _mm = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
const _up = new THREE.Vector3(0, 1, 0);
let hookFrames = 0;

F._preRenderHook = (st, _ts, _t, sampleIdx) => {
  // Guard dynamic CPU-updated buffers (e.g. cloth Drape) on first few samples
  if (OPT.cull && hookFrames < 3 && sampleIdx === 0) {
    for (let i = culledWatch.length - 1; i >= 0; i--) {
      const w = culledWatch[i];
      if (w.attr.version !== w.ver) {
        w.obj.frustumCulled = false;
        culledWatch.splice(i, 1);
      }
    }
    hookFrames++;
  }

  // Hide Underground Vault whenever camera is cleanly above ground in the Arena
  if (OPT.hideVault && vaultGroup && vaultGroup.visible && st?.cam?.p && st?.cam?.t) {
    if (st.cam.p.y > -10 && st.cam.t.y > -18) {
      vaultGroup.visible = false;
    }
  }

  // Swap 6.21M-tri X.folk -> 1-draw-call GPU-instanced sculpted crowd synced to live actor positions
  if (OPT.instancedFolk && folkGroup && instFolkMesh && instFolkGeo) {
    const want = folkGroup.visible;
    folkGroup.visible = false;
    if (!want) {
      instFolkMesh.visible = false;
    } else {
      let any = false;
      const kids = folkGroup.children;
      for (let i = 0; i < kids.length; i++) {
        const f = kids[i];
        if (!f.visible) {
          instFolkGeo.setM(i, _zeroM, [0, 0, 0, i]);
        } else {
          any = true;
          _q.setFromAxisAngle(_up, f.rotation.y);
          const sc = f.scale.x || 1;
          _s.set(sc, sc, sc);
          _mm.compose(f.position, _q, _s);
          // Detect panic crouch from hips y offset
          const hipsY = f.children[0]?.position?.y ?? 5.45;
          const panic = hipsY < 5.0 ? 1.0 : 0.0;
          instFolkGeo.setM(i, _mm, [i / kids.length, sc, panic, i]);
        }
      }
      instFolkGeo.done();
      instFolkMesh.visible = any;
    }
  }
};

// =========================================================================
// PERSISTENT BINARY WEBSOCKET TRANSPORT (With Sliding-Window Backpressure)
// =========================================================================
let ws = null;
let wsOpenPromise = null;
let inFlight = 0;
const MAX_IN_FLIGHT = 2;
const slotWaiters = [];
const drainWaiters = [];
let wsErr = null;

const connectWS = () => {
  if (!OPT.ws) return Promise.resolve();
  if (ws && ws.readyState === WebSocket.OPEN) return Promise.resolve();
  if (wsOpenPromise) return wsOpenPromise;
  wsOpenPromise = new Promise((resolve, reject) => {
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    const sock = new WebSocket(`${proto}//${location.host}/ws?wid=${encodeURIComponent(WID)}`);
    sock.binaryType = "arraybuffer";
    sock.onopen = () => {
      ws = sock;
      resolve();
    };
    sock.onerror = (e) => {
      wsErr = new Error("WS error");
      reject(wsErr);
    };
    sock.onclose = () => {
      ws = null;
      wsOpenPromise = null;
      while (slotWaiters.length) slotWaiters.shift()(new Error("WS closed"));
      while (drainWaiters.length) drainWaiters.shift()(new Error("WS closed"));
    };
    sock.onmessage = () => {
      inFlight = Math.max(0, inFlight - 1);
      if (inFlight < MAX_IN_FLIGHT && slotWaiters.length) {
        slotWaiters.shift()(null);
      }
      if (inFlight === 0) {
        while (drainWaiters.length) drainWaiters.shift()(null);
      }
    };
  });
  return wsOpenPromise;
};

const waitSlot = () => {
  if (inFlight < MAX_IN_FLIGHT) return Promise.resolve();
  return new Promise((res, rej) => slotWaiters.push((e) => (e ? rej(e) : res())));
};

const waitDrain = () => {
  if (inFlight === 0) return Promise.resolve();
  return new Promise((res, rej) => drainWaiters.push((e) => (e ? rej(e) : res())));
};

if (OPT.ws) await connectWS();

// Render ONE frame using FastFilm + return pixels into double-buffered slot
const renderOne = (t, slot) => {
  if (window.__contextLost || F.contextLost || F.r.getContext().isContextLost()) throw new Error("WEBGL_CONTEXT_LOST");
  const s = D.shots.find((x) => t + 0.002 >= (x._origT0 ?? x.t0) && t + 0.002 < (x._origT1 ?? x.t1)) ?? D.shots.at(-1);
  F.overlay = D.overlay;
  D.enter(s, t);
  const origN = s.N;
  s.N = OPT.n1 ? 1 : Math.max(TIER_CFG.minN ?? 4, Math.round((origN ?? 32) * QUAL * TIER_CFG.nScale));
  const t0 = performance.now();
  F.frame(t, s);
  const t1 = performance.now();
  s.N = origN;
  const buf = F.readPixelsSlot(slot);
  const t2 = performance.now();
  return {
    buf,
    frameMs: t1 - t0,
    readMs: t2 - t1,
    stats: { ...F.lastStats },
  };
};

// Batched chunk renderer: 1 single p.evaluate() executes an entire 48-frame chunk!
window.renderBatch = async (times, mode = "ws") => {
  if (mode === "ws") await connectWS();
  const perFrame = [];
  const tChunk0 = performance.now();

  for (let i = 0; i < times.length; i++) {
    const t = times[i];
    if (mode === "ws") await waitSlot();
    const res = renderOne(t, i & 1);
    const tSend0 = performance.now();
    if (mode === "ws") {
      if (!ws || ws.readyState !== WebSocket.OPEN) throw new Error("WS not open");
      inFlight++;
      ws.send(res.buf);
    }
    const tSend1 = performance.now();
    perFrame.push({
      t,
      frameMs: +res.frameMs.toFixed(2),
      readMs: +res.readMs.toFixed(2),
      sendMs: +(tSend1 - tSend0).toFixed(2),
      calls: res.stats.calls,
      triangles: res.stats.triangles,
      mainCalls: res.stats.mainCalls,
      mainTris: res.stats.mainTris,
      samples: res.stats.samples,
    });
  }

  if (mode === "ws") await waitDrain();
  const totalMs = performance.now() - tChunk0;
  const heapMB = performance.memory ? +(performance.memory.usedJSHeapSize / 1e6).toFixed(1) : null;
  return { totalMs: +totalMs.toFixed(2), heapMB, perFrame };
};

// Expose WebGL context loss simulator for adverse stress testing!
window.__simulateContextLost = () => {
  const ext = F.r.getContext().getExtension("WEBGL_lose_context");
  if (ext) {
    ext.loseContext();
    return true;
  }
  return false;
};

window.__bootInfo = {
  bootMs: +(performance.now() - tBoot0).toFixed(1),
  meshLoadMs: +meshLoadMs.toFixed(1),
  buildMs: +buildMs.toFixed(1),
  opt: OPT,
  tier: TIER,
  tierCfg: TIER_CFG,
  width: W,
  height: H,
  culledEnabledCount,
  replacedFolkTris,
  instFolkTris,
  vaultDetected: !!vaultGroup,
  gpu: (() => {
    const g = F.r.getContext();
    const e = g?.getExtension("WEBGL_debug_renderer_info");
    return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "unknown";
  })(),
};

window.ready = true;
