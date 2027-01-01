// Unified Aura-Sculpt Style Bridge for ALL 21 NAAG Studio (virality-skills) Rigged Animals & Creatures!
// Automatically transforms raw blocky Roblox `.rbxm` creatures (Dragon, Wolf, Beast, Horse, Lion, Bear,
// Dog, Cat, Shark, Spider, Eagle, Fox, Deer, Snake, Fish, etc.) into Aura's EXACT sculpted cinema aesthetic:
//   1. Organic SDF-style Superellipsoid pillows, tapered limb/neck/tail capsules with joint overlap,
//      sculpted curved horns/claws/fangs, leaf ears, arched wing membranes, and glossy dome eyeballs.
//   2. Custom Aura GLSL3 PBR shaders (`MAT==21` fur, scales, backlit wing membranes, bone/ivory, feathers,
//      chitin, glowing Aura iris+pupil eyes) + GPU instanced 3D fur/mane strands (`MAT==7`) on furry species!
//   3. Automatic Aura Cinematic Palette Harmonizer (rich storybook-cinema pigments matching Nox/King/Giant).
// Pass `{ style: "raw" }` if you ever want original un-sculpted Roblox boxes.
import { THREE, V3, mat, grp, strands, rnd, reseed } from "./gl.js";

const cf7ToMat = (cf, sc = 1) =>
  new THREE.Matrix4().compose(
    V3(cf[0] * sc, cf[1] * sc, cf[2] * sc),
    new THREE.Quaternion(cf[3], cf[4], cf[5], cf[6]).normalize(),
    V3(1, 1, 1)
  );

/** Load a converted NAAG Studio JSON asset from /assets/... inside Aura's headless server. */
export async function loadJson(urlPath) {
  const res = await fetch(urlPath);
  if (!res.ok) throw new Error(`loadJson failed (${res.status}): ${urlPath}`);
  return res.json();
}

/** Smoothly sample a NAAG KeyframeSequence JSON clip at story time `t` (works seamlessly with Aura slow-mo `ts`!). */
export function sampleClip(clip, t, opts = {}) {
  const out = new Map();
  const kfs = clip.keyframes;
  if (!kfs?.length) return out;
  const speed = opts.speed ?? 1;
  const loop = opts.loop ?? clip.loop;
  const dur = Math.max(clip.seconds || kfs[kfs.length - 1].time, 1e-4);
  let lt = t * speed;
  lt = loop ? ((lt % dur) + dur) % dur : Math.max(0, Math.min(dur, lt));

  const bones = new Set();
  for (const kf of kfs) for (const b of Object.keys(kf.poses)) bones.add(b);

  for (const bone of bones) {
    let a = null;
    let b = null;
    for (const kf of kfs) {
      if (!kf.poses[bone]) continue;
      if (kf.time <= lt + 1e-6) a = kf;
      if (kf.time >= lt - 1e-6 && b === null) b = kf;
    }
    if (!a && !b) continue;
    if (!a) a = b;
    if (!b) {
      if (loop) {
        const first = kfs.find((k) => k.poses[bone]);
        if (first && first !== a) {
          const span = Math.max(1e-5, dur - a.time + first.time);
          out.set(bone, blend(a.poses[bone], first.poses[bone], Math.max(0, Math.min(1, (lt - a.time) / span))));
          continue;
        }
      }
      b = a;
    }
    if (a === b || Math.abs(b.time - a.time) < 1e-6) {
      const e = a.poses[bone].cf;
      out.set(bone, { pos: V3(e[0], e[1], e[2]), quat: new THREE.Quaternion(e[3], e[4], e[5], e[6]).normalize() });
    } else {
      const u = Math.max(0, Math.min(1, (lt - a.time) / (b.time - a.time)));
      out.set(bone, blend(a.poses[bone], b.poses[bone], u));
    }
  }
  return out;
}

function blend(pa, pb, u) {
  const a = pa.cf;
  const b = pb.cf;
  return {
    pos: V3(a[0], a[1], a[2]).lerp(V3(b[0], b[1], b[2]), u),
    quat: new THREE.Quaternion(a[3], a[4], a[5], a[6]).normalize().slerp(new THREE.Quaternion(b[3], b[4], b[5], b[6]).normalize(), u),
  };
}

// ============================================================ 1. SPECIES & PALETTE HARMONIZER
const SPECIES_SURFACE = {
  dragon: "scales",
  snake: "scales",
  shark: "scales",
  fish: "scales",
  eagle: "feathers",
  songbird: "feathers",
  chicken: "feathers",
  duck: "feathers",
  spider: "chitin",
  wolf: "fur",
  bear: "fur",
  lion: "fur",
  fox: "fur",
  dog: "fur",
  cat: "fur",
  horse: "fur",
  deer: "fur",
  rabbit: "fur",
  cow: "fur",
  pig: "fur",
  creature: "fur",
  beast: "fur",
};

const FURRY_RUFF_SPECIES = new Set(["wolf", "lion", "bear", "fox", "dog", "cat", "rabbit", "creature", "beast"]);

// Rich painterly Aura cinema overrides for iconic NAAG creature raw hexes (matches Nox/King/Giant filmic gamut!)
const AURA_PALETTE_MAP = {
  dragon: {
    "#b5322b": "#6d1b1a", // deep regal volcanic crimson (matches King's crimson!)
    "#7c1f22": "#451114", // weathered obsidian-burgundy accents
    "#4a1214": "#250b0e", // nostrils / deep dark accents
    "#f0b45a": "#c28b3c", // antique hammered ochre-gold ridges & belly
    "#e2683c": "#9c3e20", // rich burnt-amber backlit leather wing membranes
    "#f0e2c8": "#d7c9ae", // aged weathered ivory horns
    "#fff6e4": "#e0d4be", // aged ivory fangs
    "#e9dfc6": "#cbbda3", // weathered bone claws
    "#ffd23a": "#ffae24", // warm glowing Aura amber eyes
  },
  wolf: {
    "#7d8590": "#4d5460", // rich alpine charcoal-slate wolf pelt
    "#565d68": "#2f343d", // deep timber-wolf mane & socks
    "#3b4049": "#22262e", // dark tail tips
    "#cfd4da": "#c9c0b0", // warm parchment-cream belly & muzzle
    "#e9dfc6": "#c6b89f", // weathered claws
    "#1b1616": "#181414", // nose
    "#ffc34a": "#ffad28", // warm glowing Aura amber wolf eyes
  },
};

function harmonizeAuraColor(hex, speciesKey, role) {
  const low = hex.toLowerCase();
  const mapped = AURA_PALETTE_MAP[speciesKey]?.[low];
  const c = new THREE.Color(mapped ?? hex);
  if (!mapped) {
    // General filmic Aura color harmonizer for ALL 21 creatures: gently ground toy saturation & warm shadows
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    if (role !== "eye") {
      hsl.s = Math.min(hsl.s, hsl.s * 0.76 + 0.04);
      hsl.l = Math.max(0.06, Math.min(0.76, hsl.l * 0.84 + 0.02));
      // Warm overly cold whites toward Aura parchment/ivory
      if (hsl.s < 0.12 && hsl.l > 0.58) {
        hsl.h = 0.095;
        hsl.s = 0.18;
      }
      c.setHSL(hsl.h, hsl.s, hsl.l);
    }
  }
  return c;
}

// ============================================================ 2. SEMANTIC PART CLASSIFIER
function classifyPart(pt, parentName, parentBoneSize, speciesKey) {
  const n = pt.name.toLowerCase();
  const p = (parentName || "").toLowerCase();
  const [sx, sy, sz] = pt.size;
  const maxS = Math.max(sx, sy, sz);
  const minS = Math.min(sx, sy, sz);
  const isDetail = n.startsWith("detail");

  if (pt.material === "Neon" || n.includes("eye")) return "eye";
  if (isDetail) {
    // CRITICAL ORDERING: check `isDetail` BEFORE `n.includes("tail")` because `"detail".includes("tail") === true`!
    if (p.includes("wing")) {
      // Thin broad plate = leathery wing membrane; slender rib = wing finger bone
      return minS < maxS * 0.14 && sx * sz > 1.2 ? "membrane" : "wingbone";
    }
    if (p.includes("paw") || p.includes("hoof") || p.includes("foot")) return "claw";
    if (p.includes("head")) {
      const col = new THREE.Color(pt.color);
      const hsl = { h: 0, s: 0, l: 0 };
      col.getHSL(hsl);
      // Small pale/white parts on head = horns / fangs / tusks
      if (hsl.l > 0.72 && maxS < 1.6) return sz > sy * 1.8 ? "horn" : "fang";
      // Tiny dark front part = nose/nostril
      if (hsl.l < 0.22 && maxS < 0.6) return "nose";
      // Wide/tall cheek ruff on wolf/lion/fox
      if (sx > sz * 1.8 && FURRY_RUFF_SPECIES.has(speciesKey)) return "ruff";
      // Forward muzzle/snout block
      return "snout";
    }
    if (p.includes("spine") || p.includes("chest") || p.includes("hips") || p.includes("neck") || p.includes("tail")) {
      // Wide flat under-plate = belly scales/fur; tall narrow fin = dorsal ridge/crest!
      if (sx > sy * 1.6 && sy < 0.5) return "belly";
      if (p.includes("tail") && sx > sy * 2.5) return "tailfin";
      return "crest";
    }
    return "body";
  }
  if (n.includes("ear")) return "ear";
  if (n.includes("jaw")) return "jaw";
  if (n.includes("head")) return "head";
  if (n.includes("paw") || n.includes("hoof")) return "paw";
  if (n.includes("wing")) return "wingbone";
  if (n.includes("tail")) return "tail";
  if (n.includes("neck")) return "neck";
  if (n.includes("upper") || n.includes("lower") || n.includes("foot") || n.includes("leg") || n.includes("arm")) return "limb";
  if (n.includes("chest") || n.includes("spine") || n.includes("hips") || n.includes("torso") || n.includes("body")) return "body";
  return "body";
}

// ============================================================ 3. WELD-SMOOTHED ORGANIC SCULPTED GEOMETRIES
/** Merge duplicate cube-face seam vertices so computeVertexNormals() yields 100% seamless Cinema smooth shading! */
function weldAndSmooth(rawGeo) {
  const posAttr = rawGeo.attributes.position;
  const idxAttr = rawGeo.index;
  const map = new Map();
  const newPos = [];
  const remap = new Uint32Array(posAttr.count);
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
    let ni = map.get(key);
    if (ni === undefined) {
      ni = newPos.length / 3;
      map.set(key, ni);
      newPos.push(x, y, z);
    }
    remap[i] = ni;
  }
  const newIdx = [];
  if (idxAttr) {
    for (let i = 0; i < idxAttr.count; i += 3) {
      const a = remap[idxAttr.getX(i)];
      const b = remap[idxAttr.getX(i + 1)];
      const c = remap[idxAttr.getX(i + 2)];
      if (a !== b && b !== c && c !== a) newIdx.push(a, b, c);
    }
  } else {
    for (let i = 0; i < posAttr.count; i += 3) {
      const a = remap[i];
      const b = remap[i + 1];
      const c = remap[i + 2];
      if (a !== b && b !== c && c !== a) newIdx.push(a, b, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(newPos, 3));
  g.setIndex(newIdx);
  g.computeVertexNormals();
  rawGeo.dispose();
  return g;
}

/**
 * Aura SDF-style Superellipsoid Pillow Sculpt (mathematically matching Aura's `headS` & `torso` SDFs!):
 * Starts from a subdivided cube and morphs smoothly onto (|x|^n + |y|^n + |z|^n)^(1/n) = 1
 * with optional taper, organic swell, flat sole, or camber — ZERO pole pinches, ZERO harsh cube edges!
 */
function superSculptGeo(sx, sy, sz, opts = {}) {
  const seg = opts.seg ?? 6;
  const n = opts.power ?? 3.2; // 2.0 = ellipsoid, 3.0-3.6 = Aura sculpted pillow, 5.0 = beveled block
  const g = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) * 2; // [-1, 1]
    let y = p.getY(i) * 2;
    let z = p.getZ(i) * 2;

    const lp = Math.pow(Math.pow(Math.abs(x), n) + Math.pow(Math.abs(y), n) + Math.pow(Math.abs(z), n), 1 / n) || 1;
    x /= lp;
    y /= lp;
    z /= lp;

    // Optional organic silhouette sculpting
    if (opts.taperZ) {
      // Taper front (-Z in Roblox local space!) smoothly like a sculpted snout or jaw
      const u = (1 - z) * 0.5; // 0 at back (+Z), 1 at front (-Z)
      const k = 1 - opts.taperZ * u * u;
      x *= k;
      y *= 1 - opts.taperZ * 0.65 * u * u;
    }
    if (opts.taperY) {
      // Taper bottom (-Y) or top (+Y) like an organic muscular limb
      const u = opts.taperY > 0 ? (1 - y) * 0.5 : (1 + y) * 0.5;
      const k = 1 - Math.abs(opts.taperY) * u;
      x *= k;
      z *= k;
    }
    if (opts.bulgeY) {
      const m = 1 + opts.bulgeY * Math.max(0, 1 - y * y);
      x *= m;
      z *= m;
    }
    if (opts.bulgeZ) {
      const m = 1 + opts.bulgeZ * Math.max(0, 1 - z * z);
      x *= m;
      y *= m;
    }
    if (opts.flatBottom && y < -0.45) {
      y = -0.45 + (y + 0.45) * 0.35; // Soft grounded paw sole
    }
    if (opts.camberY) {
      y += opts.camberY * (1 - x * x * 0.7) * (1 - z * z * 0.5);
    }

    p.setXYZ(i, x * sx * 0.5, y * sy * 0.5, z * sz * 0.5);
  }
  return weldAndSmooth(g);
}

/** Sculpted organic curved horn / claw / fang / dorsal spike (replaces sharp rectangular bricks!). */
function organicSpikeGeo(sx, sy, sz, axis = "z", opts = {}) {
  const seg = opts.seg ?? 6;
  const g = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg);
  const p = g.attributes.position;
  const dir = opts.dir ?? -1; // -1 = tip toward -axis (e.g. Roblox -Z forward claw/fang), +1 = tip toward +axis
  const bend = opts.bend ?? 0.22;
  const tipMin = opts.tipMin ?? 0.08;

  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) * 2;
    let y = p.getY(i) * 2;
    let z = p.getZ(i) * 2;
    // Project cross-section smoothly onto an organic rounded oval
    const lp = Math.pow(Math.pow(Math.abs(x), 2.4) + Math.pow(Math.abs(y), 2.4) + Math.pow(Math.abs(z), 2.4), 1 / 2.4) || 1;
    x /= lp;
    y /= lp;
    z /= lp;

    if (axis === "z") {
      const u = dir < 0 ? (1 - z) * 0.5 : (1 + z) * 0.5; // 0 = root, 1 = tip
      const t = Math.max(tipMin, Math.pow(1 - u * 0.92, 0.78));
      x *= t;
      y = y * t - bend * u * u; // gentle organic downward claw/horn curve
    } else if (axis === "y") {
      const u = dir > 0 ? (1 + y) * 0.5 : (1 - y) * 0.5;
      const t = Math.max(tipMin, Math.pow(1 - u * 0.92, 0.78));
      x *= t;
      z = z * t + bend * u * u; // gentle swept-back dorsal spine/horn curve
    } else {
      const u = dir > 0 ? (1 + x) * 0.5 : (1 - x) * 0.5;
      const t = Math.max(tipMin, Math.pow(1 - u * 0.92, 0.78));
      y *= t;
      z *= t;
    }

    p.setXYZ(i, x * sx * 0.5, y * sy * 0.5, z * sz * 0.5);
  }
  return weldAndSmooth(g);
}

/** Sculpted organic ear (rounded base tapering to a soft wolf/fox/dragon ear tip). */
function organicEarGeo(sx, sy, sz) {
  const g = new THREE.BoxGeometry(1, 1, 1, 5, 6, 4);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) * 2;
    let y = p.getY(i) * 2;
    let z = p.getZ(i) * 2;
    const lp = Math.pow(Math.pow(Math.abs(x), 2.5) + Math.pow(Math.abs(y), 2.5) + Math.pow(Math.abs(z), 2.5), 1 / 2.5) || 1;
    x /= lp;
    y /= lp;
    z /= lp;
    const u = (1 + y) * 0.5; // 0 bottom -> 1 tip
    const w = Math.max(0.12, 1 - u * 0.85);
    x *= w;
    z = z * (0.8 + 0.25 * (1 - u)) + 0.14 * u * u;
    p.setXYZ(i, x * sx * 0.55, y * sy * 0.55, z * sz * 0.75);
  }
  return weldAndSmooth(g);
}

/** Sculpted arched leathery wing membrane with softly scalloped trailing edge! */
function organicMembraneGeo(sx, sy, sz) {
  const g = new THREE.BoxGeometry(1, 1, 1, 8, 2, 8);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) * 2;
    let y = p.getY(i) * 2;
    let z = p.getZ(i) * 2;
    // Softly arch the membrane upward & scallop the trailing edge (+Z in Roblox dragon wings)
    const arch = Math.max(0, 1 - x * x) * Math.max(0, 1 - z * z) * 0.14 * Math.max(sx, sz);
    const edgeThin = 0.55 + 0.45 * Math.max(0, 1 - Math.max(Math.abs(x), Math.abs(z)) * 0.55);
    let zz = z;
    if (z > 0) {
      // Gentle bat/dragon scalloped trailing edge between wing fingers
      const sc = 1 - 0.18 * (1 - x * x);
      zz = z * sc;
    }
    p.setXYZ(i, x * sx * 0.52, y * Math.max(sy * 0.85, 0.08) * 0.5 * edgeThin + arch, zz * sz * 0.52);
  }
  return weldAndSmooth(g);
}

function createWedge(w, h, d) {
  const s = new THREE.Shape();
  s.moveTo(-d / 2, -h / 2);
  s.lineTo(d / 2, -h / 2);
  s.lineTo(d / 2, h / 2);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelThickness: Math.min(w, h, d) * 0.08, bevelSize: Math.min(w, h, d) * 0.08, bevelSegments: 2 });
  g.translate(0, 0, -w / 2);
  g.rotateY(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

/** Paint Aura's `col` vec4 attribute ([r, g, b, shadeCode]) with subtle organic root-to-tip / underside tonal depth! */
function paintSculptGeo(geo, linearColor, shadeCode = 1.0, opts = {}) {
  const g = geo;
  if (!g.attributes.normal) g.computeVertexNormals();
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const n = pos.count;
  const col = new Float32Array(n * 4);

  // Measure local bounds for subtle organic vertex shading (darker undersides / weathered horn roots!)
  let minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9;
  for (let i = 0; i < n; i++) {
    const y = pos.getY(i), z = pos.getZ(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const spanY = Math.max(1e-4, maxY - minY);
  const spanZ = Math.max(1e-4, maxZ - minZ);

  for (let i = 0; i < n; i++) {
    const ny = nor.getY(i);
    const uy = (pos.getY(i) - minY) / spanY;
    const uz = (pos.getZ(i) - minZ) / spanZ;

    // Gentle Aura baked AO + organic root-to-tip shading
    let shade = 0.88 + 0.16 * (0.5 + 0.5 * ny);
    if (opts.boneTip === "z-") shade = 0.62 + 0.44 * (1 - uz); // weathered dark base -> warm ivory tip
    else if (opts.boneTip === "y+") shade = 0.65 + 0.42 * uy;
    else if (opts.bellySoft) shade = 0.94 + 0.1 * (1 - uy);

    col[i * 4] = linearColor.r * shade;
    col[i * 4 + 1] = linearColor.g * shade;
    col[i * 4 + 2] = linearColor.b * shade;
    col[i * 4 + 3] = shadeCode;
  }
  g.setAttribute("col", new THREE.BufferAttribute(col, 4));
  return g;
}

// ============================================================ 4. UNIFIED AURA CINEMA GLSL3 CREATURE SHADERS
/**
 * Custom Aura `MAT==21` shaders using `vC.a` shadeCode:
 *   1 = Combed Aura Fur (Wolf, Bear, Lion, Fox, Beast — velvety sheen + combed streaks + soft SSS!)
 *   2 = Sculpted Aura Dragon/Reptile Scales (hex/diamond overlapping scales + raised bump + satin sheen!)
 *   3 = Backlit Leathery Wing Membrane (veined leather + warm sun-transmitting SSS!)
 *   4 = Carved Weathered Ivory/Bone/Horn/Claw (longitudinal grain + satin keratin highlight!)
 *   5 = Layered Feathers (Eagle, Songbird, Duck — soft barb grain + velvet sheen!)
 *   6 = Hammered Organic Chitin/Armor (Spider, Beast armor — matching Aura King's dark armor!)
 */
function createAuraCreatureShader() {
  return mat(21, {
    vc: 1,
    kC: 2.6,
    code: `{
      float code = vC.a;
      vec3 base = vC.rgb;
      float macro = fbm(o * 0.95 + 1.7);
      if (code < 1.5) {
        // 1. AURA COMBED FUR: directional combed fur streaks + velvety Fresnel rim + micro-bump!
        vec2 fuv = vec2(o.x * 2.2 + o.z * 0.7, o.z * 0.65 - o.y * 0.9);
        float st = vn2(vec2(fuv.x * 7.0, fuv.y * 1.8)) * 0.52 + vn2(vec2(fuv.x * 19.0, fuv.y * 3.8 + 2.3)) * 0.34 + vn2(vec2(fuv.x * 42.0, fuv.y * 6.5)) * 0.14;
        float topLight = mix(0.78, 1.12, smoothstep(-0.65, 0.75, on.y));
        s.a = base * (0.70 + 0.52 * st) * (0.86 + 0.28 * macro) * topLight;
        s.r = 0.88;
        s.w = 0.38;
        s.sh = 0.66;
        s.f0 = 0.025;
        s.sss = vec3(1.16, 0.96, 0.88);
        on = bumpO(on, GRAD(rough3, o * 1.35, 0.045), 0.085);
      } else if (code < 2.5) {
        // 2. AURA SCULPTED DRAGON SCALES: overlapping staggered diamond scales + crevice AO + satin sheen!
        vec2 sp = vec2(o.x * 2.6 + o.z * 1.8, o.y * 2.6 - o.z * 1.3);
        vec2 g1 = fract(sp) - 0.5;
        vec2 g2 = fract(sp + vec2(0.5, 0.5)) - 0.5;
        float d1 = length(g1 * vec2(1.15, 0.88));
        float d2 = length(g2 * vec2(1.15, 0.88));
        float sc = min(d1, d2);
        float tile = smoothstep(0.54, 0.18, sc);
        float ridge = smoothstep(0.42, 0.52, sc);
        float varC = 0.82 + 0.36 * macro;
        s.a = base * varC * mix(0.56, 1.14, tile) * (1.0 - 0.22 * ridge);
        s.r = mix(0.62, 0.42, tile);
        s.m = 0.08;
        s.w = 0.28;
        s.sh = 0.34;
        s.f0 = 0.055;
        s.sss = vec3(1.30, 0.72, 0.50);
        on = bumpO(on, GRAD(rough3, o * 1.8, 0.04), 0.075);
      } else if (code < 3.5) {
        // 3. BACKLIT LEATHER WING MEMBRANE: veined warm translucent dragon leather!
        if (dot(s.n, V) < 0.0) s.n = -s.n;
        float veins = smoothstep(0.44, 0.56, abs(fbm(o * 1.9 + 3.1) - 0.5) * 2.0);
        s.a = base * (0.76 + 0.42 * macro) * mix(0.84, 1.12, veins);
        s.r = 0.66;
        s.w = 0.62;
        s.sh = 0.45;
        s.f0 = 0.04;
        s.sss = vec3(1.75, 0.68, 0.24);
        on = bumpO(on, GRAD(rough3, o * 1.4, 0.05), 0.055);
      } else if (code < 4.5) {
        // 4. CARVED WEATHERED IVORY / HORN / CLAW / BONE
        float grain = vn2(vec2((o.x + o.y) * 14.0, o.z * 2.5));
        s.a = base * (0.84 + 0.30 * grain) * (0.90 + 0.20 * macro);
        s.r = 0.40;
        s.w = 0.24;
        s.sh = 0.20;
        s.f0 = 0.05;
        s.sss = vec3(1.2, 1.0, 0.85);
        on = bumpO(on, GRAD(rough3, o * 2.0, 0.03), 0.035);
      } else if (code < 5.5) {
        // 5. LAYERED FEATHERS
        float barb = vn2(vec2(o.x * 24.0, o.z * 4.0)) * 0.6 + vn2(vec2(o.y * 12.0, o.z * 8.0)) * 0.4;
        s.a = base * (0.76 + 0.46 * barb) * (0.88 + 0.24 * macro);
        s.r = 0.78;
        s.w = 0.35;
        s.sh = 0.56;
        on = bumpO(on, GRAD(rough3, o * 1.6, 0.04), 0.05);
      } else {
        // 6. HAMMERED ORGANIC CHITIN / ARMOR
        s.a = base * (0.72 + 0.45 * macro);
        s.m = 0.42;
        s.r = 0.36 + 0.22 * macro;
        s.w = 0.16;
        s.sh = 0.26;
        on = bumpO(on, GRAD(rough3, o * 2.1, 0.035), 0.055);
      }
      s.n = normalize(mat3(modelMatrix) * on);
    }`,
  });
}

/** Expressive Aura Cinema Eye Shader (glowing warm iris + crisp vertical slit/round pupil + specular catchlight!). */
function createAuraEyeShader(linearIris, slit = true, glow = 1.65) {
  return mat(21, {
    cA: [linearIris.r, linearIris.g, linearIris.b],
    kA: glow,
    kB: slit ? 1.0 : 0.0,
    code: `{
      vec3 q = normalize(o);
      // Outward eye normal on side-mounted Roblox creature eyes points along +-X or -Z; project onto tangent plane
      vec2 uv = abs(q.x) > 0.55 ? vec2(q.z * sign(q.x), q.y) : vec2(q.x, q.y);
      float r = length(uv);
      vec3 ir = mix(cA * 1.25, cA * 0.48, smoothstep(0.08, 0.62, r));
      // Vertical dragon/wolf slit pupil or crisp round animal pupil
      float pu = kB > 0.5
        ? smoothstep(0.20, 0.12, length(vec2(uv.x * 2.5, uv.y * 0.85)))
        : smoothstep(0.26, 0.18, r);
      vec3 col = mix(ir, vec3(0.015, 0.008, 0.006), pu);
      // Dark limbal outer ring
      col = mix(col, cA * 0.14, smoothstep(0.55, 0.78, r));
      // Crisp Aura white catchlight glint
      float glint = smoothstep(0.16, 0.08, length(uv - vec2(-0.18, 0.22)));
      s.a = col;
      s.r = 0.09;
      s.f0 = 0.08;
      s.e = col * (0.45 * kA) + vec3(1.8) * glint;
    }`,
  });
}

/** Add subtle GPU instanced 3D fur ruff/mane strands (`MAT==7`) onto furry creature chest/neck/tail! */
function addFurRuffStrands(mesh, sx, sy, sz, linearCol, count, strandMat, seedSalt) {
  reseed(seedSalt);
  const cArr = [linearCol.r * 0.92, linearCol.g * 0.92, linearCol.b * 0.92];
  const darkArr = [linearCol.r * 0.65, linearCol.g * 0.65, linearCol.b * 0.65];
  const len = Math.max(0.24, Math.min(sx, sy, sz) * 0.25);
  const wid = len * 0.19;
  strands(
    count,
    () => {
      const a = rnd() * Math.PI * 2;
      const u = (rnd() - 0.5) * 2;
      const rx = Math.cos(a) * sx * 0.45;
      const ry = Math.sin(a) * sy * 0.45;
      const rz = u * sz * 0.40;
      const dx = Math.cos(a) * 0.34;
      const dy = Math.sin(a) * 0.30 + 0.08;
      const dz = 0.92 + 0.20 * rnd();
      return {
        p: [rx, ry, rz],
        d: [dx, dy, dz],
        b: [0, -0.14, 0.24],
        l: len * (0.70 + 0.45 * rnd()),
        w: wid * (0.8 + 0.35 * rnd()),
        c: rnd() > 0.38 ? cArr : darkArr,
      };
    },
    strandMat,
    mesh,
    4
  );
}

// ============================================================ 5. AURA NAAG CREATURE CLASS
/**
 * Instantiate ANY of the 21 NAAG Studio rigged 3D Animals & Creatures inside Aura's WebGL2 scene,
 * automatically resculpted and shaded to match Aura Cinema characters 100%!
 *
 * Options:
 *   - `style`: `"aura"` (default — sculpted organic geometry, custom GLSL3 scales/fur/membrane/eye shaders,
 *              3D fur ruff strands & Aura cinematic palette!) or `"raw"` (original sharp Roblox boxes)
 *   - `scale`: uniform scale multiplier (default `1.0`)
 *   - `studScale`: Aura units per Roblox stud (default `1.5`)
 *   - `furStrands`: boolean (default `true` for furry species in `"aura"` style)
 *   - `recolor`: `{ "#hex": "#newHex" }` custom YOURS palette overrides
 *   - `tint`: optional hex tint multiplier
 */
export async function loadNaagCreature(rigUrl, opts = {}) {
  const spec = typeof rigUrl === "string" ? await loadJson(rigUrl) : rigUrl;
  return new AuraNaagCreature(spec, opts);
}

export class AuraNaagCreature {
  constructor(spec, opts = {}) {
    this.spec = spec;
    this.style = opts.style ?? "aura";
    this.speciesKey = (spec.name || "").toLowerCase().replace(/[^a-z]/g, "");
    this.surface = SPECIES_SURFACE[this.speciesKey] ?? "fur";
    this.studScale = opts.studScale ?? 1.5;
    this.baseScale = opts.scale ?? 1.0;
    this.rootPartId = spec.rootPart;
    this.groundY = spec.groundOffsetStuds * this.studScale;

    this.root = grp();
    this.inner = grp([0, this.groundY, 0], this.root);
    this.inner.rotation.y = Math.PI; // Roblox -Z forward -> Aura +Z forward
    this.root.scale.setScalar(this.baseScale);

    const recolor = {};
    if (opts.recolor) for (const [k, v] of Object.entries(opts.recolor)) recolor[k.toLowerCase()] = v;
    const tint = opts.tint ? new THREE.Color(opts.tint) : null;

    // Map each part to its parent bone so semantic detail classification knows what every `Detail` piece is!
    const parentByPart = new Map();
    const partById = new Map();
    for (const pt of spec.parts) partById.set(pt.id, pt);
    for (const j of spec.joints) parentByPart.set(j.part1, j.part0);

    const isAura = this.style !== "raw";
    const auraMat = isAura ? createAuraCreatureShader() : mat(23, { vc: 1, kC: 6 });
    const furStrandMat = isAura && (opts.furStrands ?? FURRY_RUFF_SPECIES.has(this.speciesKey)) ? mat(7, { strand: 1 }) : null;
    const eyeMatCache = new Map();

    const rawRoot = spec.parts.find((p) => p.id === this.rootPartId)?.cframe ?? [0, 0, 0, 0, 0, 0, 1];
    const rawRootInv = cf7ToMat(rawRoot, this.studScale).invert();

    this.partMeshes = new Map();
    this.partNames = new Map();
    this.restMatrices = new Map();
    this.worldMatrices = new Map();

    const baseShadeCode = { fur: 1, scales: 2, feathers: 5, chitin: 6 }[this.surface] ?? 1;

    for (let idx = 0; idx < spec.parts.length; idx++) {
      const pt = spec.parts[idx];
      this.partNames.set(pt.id, pt.name);
      const restM = rawRootInv.clone().multiply(cf7ToMat(pt.cframe, this.studScale));
      this.restMatrices.set(pt.id, restM);
      this.worldMatrices.set(pt.id, restM.clone());
      if (pt.transparency >= 0.99) continue;

      const sx = pt.size[0] * this.studScale;
      const sy = pt.size[1] * this.studScale;
      const sz = pt.size[2] * this.studScale;

      const parentPart = partById.get(parentByPart.get(pt.id));
      const role = classifyPart(pt, parentPart?.name, parentPart?.size, this.speciesKey);

      // Compute harmonized Aura cinematic linear color
      const overrideHex = recolor[pt.color.toLowerCase()];
      const linCol = overrideHex
        ? new THREE.Color(overrideHex)
        : isAura
          ? harmonizeAuraColor(pt.color, this.speciesKey, role)
          : new THREE.Color(pt.color);
      if (tint) linCol.multiply(tint);

      let meshGeo;
      let meshMat;

      if (!isAura) {
        // Legacy raw Roblox box mode
        if (pt.shape === "Ball") {
          meshGeo = new THREE.SphereGeometry(0.5, 14, 10);
          meshGeo.scale(sx, sy, sz);
        } else if (pt.shape === "Cylinder") {
          meshGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
          meshGeo.rotateZ(Math.PI / 2);
          meshGeo.scale(sx, sy, sz);
        } else if (pt.shape === "Wedge" || pt.shape === "CornerWedge") {
          meshGeo = createWedge(sx, sy, sz);
        } else {
          meshGeo = new THREE.BoxGeometry(sx, sy, sz);
        }
        if (pt.material === "Neon") {
          meshMat = mat(10, { cA: [linCol.r, linCol.g, linCol.b], kA: opts.neonGlow ?? 2.2 });
        } else {
          meshGeo = paintSculptGeo(meshGeo, linCol, pt.material === "Gold" || pt.material === "Metal" ? 2 : 4);
          meshMat = auraMat;
        }
      } else {
        // ---- UNIFIED AURA-SCULPT MODE ----
        let shadeCode = baseShadeCode;
        let paintOpts = {};

        if (role === "eye") {
          // Expressive rounded Aura dome eyeball with slit/round pupil + catchlight!
          const rEye = Math.max(sx, sy, sz) * 0.62;
          meshGeo = new THREE.SphereGeometry(0.5, 16, 12);
          meshGeo.scale(Math.max(sx * 1.45, rEye * 0.9), rEye * 1.05, rEye * 1.05);
          const eKey = linCol.getHexString();
          if (!eyeMatCache.has(eKey)) {
            const slit = this.surface === "scales" || this.speciesKey === "wolf" || this.speciesKey === "cat" || this.speciesKey === "fox";
            eyeMatCache.set(eKey, createAuraEyeShader(linCol, slit, opts.eyeGlow ?? 1.65));
          }
          meshMat = eyeMatCache.get(eKey);
        } else {
          if (pt.shape === "Ball") {
            meshGeo = new THREE.SphereGeometry(0.5, 16, 12);
            meshGeo.scale(sx, sy, sz);
          } else if (pt.shape === "Cylinder") {
            meshGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);
            meshGeo.rotateZ(Math.PI / 2);
            meshGeo.scale(sx, sy, sz);
          } else if (pt.shape === "Wedge" || pt.shape === "CornerWedge") {
            meshGeo = createWedge(sx, sy, sz);
          } else if (role === "claw") {
            meshGeo = organicSpikeGeo(sx * 1.15, sy * 1.2, sz * 1.25, "z", { dir: -1, bend: 0.34, tipMin: 0.06, seg: 5 });
            shadeCode = 4;
            paintOpts = { boneTip: "z-" };
          } else if (role === "horn") {
            meshGeo = organicSpikeGeo(sx * 1.2, sy * 1.2, sz * 1.15, "z", { dir: 1, bend: -0.28, tipMin: 0.07, seg: 6 });
            shadeCode = 4;
            paintOpts = { boneTip: "z-" };
          } else if (role === "fang") {
            meshGeo = organicSpikeGeo(sx * 1.15, sy * 1.25, sz * 1.15, "y", { dir: -1, bend: 0.14, tipMin: 0.06, seg: 5 });
            shadeCode = 4;
            paintOpts = { boneTip: "y+" };
          } else if (role === "crest") {
            meshGeo = organicSpikeGeo(sx * 1.1, sy * 1.12, sz * 1.08, "y", { dir: 1, bend: 0.24, tipMin: 0.1, seg: 5 });
            shadeCode = 4;
            paintOpts = { boneTip: "y+" };
          } else if (role === "ear") {
            meshGeo = organicEarGeo(sx * 1.15, sy * 1.15, sz * 1.4);
          } else if (role === "membrane") {
            meshGeo = organicMembraneGeo(sx, sy, sz);
            shadeCode = 3;
          } else if (role === "tailfin") {
            meshGeo = organicSpikeGeo(sx * 1.15, sy * 1.2, sz * 1.25, "z", { dir: 1, bend: 0.0, tipMin: 0.08, seg: 5 });
            shadeCode = 3;
          } else if (role === "head") {
            meshGeo = superSculptGeo(sx * 1.06, sy * 1.06, sz * 1.08, { power: 2.9, taperZ: 0.12, seg: 7 });
          } else if (role === "snout" || role === "jaw") {
            meshGeo = superSculptGeo(sx * 1.04, sy * 1.05, sz * 1.08, { power: 2.7, taperZ: 0.26, seg: 6 });
          } else if (role === "nose") {
            meshGeo = superSculptGeo(sx * 1.1, sy * 1.15, sz * 1.25, { power: 2.2, seg: 5 });
            shadeCode = 6;
          } else if (role === "ruff") {
            meshGeo = superSculptGeo(sx * 1.12, sy * 1.14, sz * 1.35, { power: 2.4, bulgeY: 0.15, seg: 6 });
          } else if (role === "paw") {
            meshGeo = superSculptGeo(sx * 1.06, sy * 1.08, sz * 1.08, { power: 2.7, flatBottom: true, taperZ: 0.14, seg: 6 });
          } else if (role === "limb") {
            // Smoothly overlapped muscular limb capsule so joints flow with zero boxy stair-steps!
            meshGeo = superSculptGeo(sx * 1.06, sy * 1.12, sz * 1.06, { power: 2.5, bulgeY: 0.08, taperY: 0.16, seg: 6 });
          } else if (role === "neck" || role === "tail") {
            meshGeo = superSculptGeo(sx * 1.08, sy * 1.08, sz * 1.16, { power: 2.5, bulgeZ: 0.06, seg: 6 });
          } else if (role === "wingbone") {
            meshGeo = superSculptGeo(sx * 1.08, sy * 1.15, sz * 1.15, { power: 2.4, seg: 5 });
            shadeCode = 4;
          } else if (role === "belly") {
            meshGeo = superSculptGeo(sx * 1.02, sy * 1.18, sz * 1.05, { power: 2.8, seg: 5 });
            paintOpts = { bellySoft: true };
          } else {
            // Body / Chest / Spine / Hips — sculpted Aura organic pillow with gentle joint overlap
            meshGeo = superSculptGeo(sx * 1.06, sy * 1.05, sz * 1.12, { power: 2.9, bulgeZ: 0.05, seg: 7 });
          }

          meshGeo = paintSculptGeo(meshGeo, linCol, shadeCode, paintOpts);
          meshMat = auraMat;
        }
      }

      const mesh = new THREE.Mesh(meshGeo, meshMat);
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(restM);
      this.inner.add(mesh);
      this.partMeshes.set(pt.id, mesh);

      // Attach live GPU 3D fur ruff/mane strands to Chest, Neck, Cheek Ruff & Tail of furry creatures!
      const nmLow = pt.name.toLowerCase();
      if (furStrandMat && (nmLow.includes("chest") || role === "neck" || role === "ruff" || (role === "tail" && idx % 2 === 0))) {
        const nStrands = nmLow.includes("chest") ? 60 : role === "neck" || role === "ruff" ? 42 : 20;
        addFurRuffStrands(mesh, sx, sy, sz, linCol, nStrands, furStrandMat, 1000 + idx * 73);
      }
    }

    // Topological Motor6D / Weld chain from rootPart
    const byP0 = new Map();
    for (const j of spec.joints) {
      if (!byP0.has(j.part0)) byP0.set(j.part0, []);
      byP0.get(j.part0).push(j);
    }
    this.topoJoints = [];
    const seen = new Set([this.rootPartId]);
    const q = [this.rootPartId];
    while (q.length) {
      const cur = q.shift();
      for (const j of byP0.get(cur) ?? []) {
        if (seen.has(j.part1)) continue;
        seen.add(j.part1);
        this.topoJoints.push({
          spec: j,
          c0: cf7ToMat(j.c0, this.studScale),
          c1Inv: cf7ToMat(j.c1, this.studScale).invert(),
          bone: this.partNames.get(j.part1) ?? j.name,
        });
        q.push(j.part1);
      }
    }

    this._poseM = new THREE.Matrix4();
    this._tmpM = new THREE.Matrix4();
    this._tmpP = V3();
    this._one = V3(1, 1, 1);
  }

  pose({ pos, yaw, lookAt, pitch = 0, roll = 0, scale, clip, time = 0, speed = 1, loop } = {}) {
    this.root.visible = true;
    if (pos) {
      if (Array.isArray(pos)) this.root.position.set(pos[0], pos[1], pos[2]);
      else this.root.position.copy(pos);
    }
    if (scale !== undefined) this.root.scale.setScalar(this.baseScale * scale);
    let targetYaw = yaw;
    if (lookAt) {
      const lx = Array.isArray(lookAt) ? lookAt[0] : lookAt.x;
      const lz = Array.isArray(lookAt) ? lookAt[2] : lookAt.z;
      targetYaw = Math.atan2(lx - this.root.position.x, lz - this.root.position.z);
    }
    // Pure gimbal-free Quaternion composition (`qYaw * qPitch * qRoll`) instead of raw Euler mutations!
    if (targetYaw !== undefined || pitch !== 0 || roll !== 0) {
      const qY = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), targetYaw ?? 0);
      const qX = new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), pitch);
      const qZ = new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), roll);
      this.root.quaternion.copy(qY).multiply(qX).multiply(qZ).normalize();
    }

    if (!clip) {
      for (const [id, mesh] of this.partMeshes) mesh.matrix.copy(this.restMatrices.get(id));
      return;
    }

    const sampled = sampleClip(clip, time, { speed, loop });
    const rootM = this.worldMatrices.get(this.rootPartId);
    const rs = sampled.get(this.partNames.get(this.rootPartId) ?? this.rootPartId);
    if (rs) {
      this._tmpP.copy(rs.pos).multiplyScalar(this.studScale);
      rootM.compose(this._tmpP, rs.quat, this._one);
    } else {
      rootM.identity();
    }

    for (const jn of this.topoJoints) {
      const m0 = this.worldMatrices.get(jn.spec.part0);
      const m1 = this.worldMatrices.get(jn.spec.part1);
      if (!m0 || !m1) continue;
      if (jn.spec.type === "Motor6D") {
        const s = sampled.get(jn.bone) ?? sampled.get(jn.spec.name);
        if (s) {
          this._tmpP.copy(s.pos).multiplyScalar(this.studScale);
          this._poseM.compose(this._tmpP, s.quat, this._one);
          this._tmpM.copy(m0).multiply(jn.c0).multiply(this._poseM).multiply(jn.c1Inv);
          m1.copy(this._tmpM);
        } else {
          this._tmpM.copy(m0).multiply(jn.c0).multiply(jn.c1Inv);
          m1.copy(this._tmpM);
        }
      } else {
        this._tmpM.copy(m0).multiply(jn.c0).multiply(jn.c1Inv);
        m1.copy(this._tmpM);
      }
      const mesh = this.partMeshes.get(jn.spec.part1);
      if (mesh) mesh.matrix.copy(m1);
    }
    const rm = this.partMeshes.get(this.rootPartId);
    if (rm) rm.matrix.copy(rootM);
  }

  /** Return exact live 3D world-space [x, y, z] of any named rig part (e.g. "Jaw", "Head", "LeftWing3") after pose(). */
  getPartWorldPos(partName, localOffset = [0, 0, 0]) {
    this.root.updateMatrixWorld(true);
    for (const [id, name] of this.partNames.entries()) {
      if (name === partName) {
        const mesh = this.partMeshes.get(id);
        if (mesh) {
          const v = V3(localOffset[0], localOffset[1], localOffset[2]);
          v.applyMatrix4(mesh.matrixWorld);
          return [v.x, v.y, v.z];
        }
      }
    }
    return [this.root.position.x, this.root.position.y, this.root.position.z];
  }
}
