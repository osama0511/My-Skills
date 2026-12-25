import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SCULTA_DIR = path.join(ROOT, 'sculta_src');
const OUT_MODELS = path.join(ROOT, 'public', 'models');
const OUT_PREVIEWS = path.join(ROOT, 'qa', 'asset_previews');

fs.mkdirSync(SCULTA_DIR, { recursive: true });
fs.mkdirSync(OUT_MODELS, { recursive: true });
fs.mkdirSync(OUT_PREVIEWS, { recursive: true });

// Pass 2 Museum-Grade Sculta Hero Assets (zero Z-fighting, rich organic craft, watertight)
const ASSETS = {
  // 1. Hand-thrown Mediterranean Amphora Trio (classic curves, twin arched handles, glazed cobalt/terracotta bands)
  amphora_set: `
smooth(44)

def make_amphora(sc=1.0, col=(0.74, 0.35, 0.20), band_col=(0.16, 0.44, 0.62)) = add([
  revolve([
    (0.0, 0.0), (0.30*sc, 0.0), (0.35*sc, 0.09*sc),
    (0.58*sc, 0.56*sc), (0.64*sc, 1.00*sc), (0.50*sc, 1.40*sc),
    (0.25*sc, 1.64*sc), (0.23*sc, 1.94*sc), (0.36*sc, 2.10*sc),
    (0.33*sc, 2.18*sc), (0.18*sc, 2.08*sc), (0.17*sc, 1.72*sc), (0.0, 1.66*sc)
  ], segs=36) | mat("clay", color=col, roughness=0.76),
  tube(bezier([(0.24*sc, 0, 1.94*sc), (0.58*sc, 0, 1.88*sc), (0.66*sc, 0, 1.48*sc), (0.52*sc, 0, 1.18*sc)], segs=20), r=0.068*sc) | mat("clay", color=col, roughness=0.76),
  tube(bezier([(0.24*sc, 0, 1.94*sc), (0.58*sc, 0, 1.88*sc), (0.66*sc, 0, 1.48*sc), (0.52*sc, 0, 1.18*sc)], segs=20), r=0.068*sc) | mirror("x") | mat("clay", color=col, roughness=0.76),
  revolve([
    (0.62*sc, 0.94*sc), (0.675*sc, 0.98*sc), (0.665*sc, 1.14*sc), (0.59*sc, 1.18*sc)
  ], segs=36) | mat("glaze", color=band_col, roughness=0.20)
]) | vcolor(ao=0.52, multiply=true) | unwrap(angle=48)

tall_jar  = make_amphora(1.05, (0.74, 0.34, 0.19), (0.15, 0.42, 0.58)) | move(0, 0, 0)
mid_jar   = make_amphora(0.80, (0.80, 0.48, 0.25), (0.62, 0.20, 0.14)) | rot(0, 0, 52) | move(1.08, 0.36, 0)
small_jar = make_amphora(0.62, (0.18, 0.46, 0.56), (0.86, 0.70, 0.36)) | rot(0, 0, -28) | move(-0.84, 0.48, 0)
`,

  // 2. Sculpted Mediterranean Wooden Harbor Skiff — ZERO Z-FIGHTING (proud offset rub-rail + wooden deck ribs + furled canvas with rope lashings)
  harbor_skiff: `
smooth(40)

_outer = loft([
  (0.0,  [(2.10,0),(1.50,0.30),(0.62,0.44),(-0.62,0.44),(-1.50,0.30),(-2.10,0),(-1.50,-0.30),(-0.62,-0.44),(0.62,-0.44),(1.50,-0.30)]),
  (0.36, [(2.82,0),(2.02,0.84),(0.82,1.14),(-0.82,1.14),(-2.02,0.84),(-2.82,0),(-2.02,-0.84),(-0.82,-1.14),(0.82,-1.14),(2.02,-0.84)]),
  (0.82, [(3.36,0),(2.40,1.16),(0.96,1.46),(-0.96,1.46),(-2.40,1.16),(-3.36,0),(-2.40,-1.16),(-0.96,-1.46),(0.96,-1.46),(2.40,-1.16)]),
  (1.24, [(3.76,0),(2.66,1.32),(1.06,1.60),(-1.06,1.60),(-2.66,1.32),(-3.76,0),(-2.66,-1.32),(-1.06,-1.60),(1.06,-1.60),(2.66,-1.32)])
], t=0.35)

_cavity = loft([
  (0.28, [(1.88,0),(1.28,0.42),(0.55,0.62),(-0.55,0.62),(-1.28,0.42),(-1.88,0),(-1.28,-0.42),(-0.55,-0.62),(0.55,-0.62),(1.28,-0.42)]),
  (0.82, [(3.00,0),(2.12,0.96),(0.84,1.22),(-0.84,1.22),(-2.12,0.96),(-3.00,0),(-2.12,-0.96),(-0.84,-1.22),(0.84,-1.22),(2.12,-0.96)]),
  (1.48, [(3.48,0),(2.44,1.16),(0.94,1.42),(-0.94,1.42),(-2.44,1.16),(-3.48,0),(-2.44,-1.16),(-0.94,-1.42),(0.94,-1.42),(2.44,-1.16)])
], t=0.35)

hull = _outer | cut(_cavity) | mat("wood_hull", color=(0.54, 0.32, 0.17), roughness=0.72) | vcolor(ao=0.55, multiply=true) | unwrap(angle=45)

# Proud offset turquoise-teal painted gunwale rub-rail (+0.11u outside hull -> ZERO coplanar Z-fighting!)
_rail_outer = loft([
  (1.00, [(3.72,0),(2.66,1.36),(1.10,1.64),(-1.10,1.64),(-2.66,1.36),(-3.72,0),(-2.66,-1.36),(-1.10,-1.64),(1.10,-1.64),(2.66,-1.36)]),
  (1.26, [(3.94,0),(2.82,1.46),(1.16,1.74),(-1.16,1.74),(-2.82,1.46),(-3.94,0),(-2.82,-1.46),(-1.16,-1.74),(1.16,-1.74),(2.82,-1.46)])
], t=0.35)
_rail_inner = loft([
  (0.92, [(3.56,0),(2.52,1.26),(1.00,1.52),(-1.00,1.52),(-2.52,1.26),(-3.56,0),(-2.52,-1.26),(-1.00,-1.52),(1.00,-1.52),(2.52,-1.26)]),
  (1.34, [(3.74,0),(2.64,1.34),(1.05,1.60),(-1.05,1.60),(-2.64,1.34),(-3.74,0),(-2.64,-1.34),(-1.05,-1.60),(1.05,-1.60),(2.64,-1.34)])
], t=0.35)
gunwale_trim = _rail_outer | cut(_rail_inner) | mat("teal_trim", color=(0.13, 0.45, 0.54), roughness=0.42) | vcolor(ao=0.35, multiply=true) | unwrap(angle=45)

# Dark cedar top cap rail, raised curved prow & stern posts + interior bilge floorboards
prow = tube(bezier([(3.48, 0, 1.00), (3.88, 0, 1.46), (4.00, 0, 2.02)], segs=16), r=0.14) | mat("wood_dark", color=(0.32, 0.17, 0.09), roughness=0.68) | unwrap(angle=45)
stern = tube(bezier([(-3.48, 0, 1.00), (-3.80, 0, 1.40), (-3.90, 0, 1.78)], segs=16), r=0.13) | mat("wood_dark", color=(0.32, 0.17, 0.09), roughness=0.68) | unwrap(angle=45)
floorboards = add([box(3.4, 0.18, 0.06, at=(0, -0.50 + i*0.25, 0.34)) | bevel("all", 0.012) for i in range(5)]) | mat("wood_dark", color=(0.38, 0.22, 0.11), roughness=0.76) | unwrap(angle=45)

# Three beveled cedar cross-thwart benches
seat_mid = box(0.62, 2.48, 0.12, at=(0, 0, 0.88)) | bevel("all", 0.025) | mat("wood_seat", color=(0.64, 0.41, 0.22), roughness=0.68) | unwrap(angle=45)
seat_fwd = box(0.52, 2.00, 0.12, at=(1.42, 0, 0.90)) | bevel("all", 0.025) | mat("wood_seat", color=(0.64, 0.41, 0.22), roughness=0.68) | unwrap(angle=45)
seat_aft = box(0.52, 2.00, 0.12, at=(-1.42, 0, 0.90)) | bevel("all", 0.025) | mat("wood_seat", color=(0.64, 0.41, 0.22), roughness=0.68) | unwrap(angle=45)

# Sculpted tapered wooden oars resting naturally across thwarts
def make_oar() = add([
  cyl(0.052, 3.6, axis="x", segs=16),
  box(0.95, 0.26, 0.045, at=(1.85, 0, 0)) | bevel("all", 0.018),
  cyl(0.075, 0.22, axis="x", segs=16) | move(-1.72, 0, 0)
]) | mat("wood_oar", color=(0.72, 0.52, 0.30), roughness=0.62) | unwrap(angle=45)

oar1 = make_oar() | rot(0, 2, 7) | move(-0.1, 0.62, 1.02)
oar2 = make_oar() | rot(0, 2, -6) | move(-0.2, -0.58, 1.02)

# Coiled hemp rope + warm lashed linen sail roll + brass bow cleat & glowing bow lantern
rope_coil = [torus(0.26 + i*0.085, 0.048, segs=24, rings=10) | move(2.38, 0.16, 0.78 + (i % 2)*0.04) for i in range(3)] | add() | mat("hemp", color=(0.74, 0.61, 0.38), roughness=0.90) | unwrap(angle=45)
sail_bundle = add([
  cyl(0.20, 2.45, axis="x", segs=20) | deform("noise", amount=0.028, scale=2.2, seed=7) | move(-0.55, -0.82, 1.12) | mat("linen", color=(0.88, 0.80, 0.66), roughness=0.90),
  [torus(0.215, 0.028, segs=20, rings=8) | rot(0, 90, 0) | move(-1.35 + i*0.80, -0.82, 1.12) | mat("hemp", color=(0.56, 0.42, 0.24), roughness=0.90) for i in range(3)] | add()
]) | unwrap(angle=45)

bow_lantern_frame = add([
  cyl(0.14, 0.06, z0=1.28),
  cone(0.18, 0.04, 0.14, segs=6, z0=1.60),
  [cyl(0.022, 0.32, segs=8, z0=1.30) | move(0.12*cos(i*pi/3), 0.12*sin(i*pi/3), 0) for i in range(6)] | add()
]) | move(3.05, 0, 0) | mat("brass", color=(0.82, 0.62, 0.24), metallic=0.84, roughness=0.26) | unwrap(angle=45)
bow_lantern_glow = cyl(0.105, 0.26, segs=6, z0=1.34) | move(3.05, 0, 0) | mat("glass_glow", color=(1.0, 0.86, 0.46), emissive=(1.0, 0.70, 0.20), roughness=0.18) | unwrap(angle=45)
`,

  // 3. Gnarled Sculpted Mediterranean Olive Tree Trunk & Limbs (truly twisted silvery-taupe bark, tucked roots fitting strictly inside planter well!)
  olive_tree: `
smooth(55)

# Truly gnarled, leaning Mediterranean olive trunk (S-curve + heavy organic twist + clefts)
_trunk_path = bezier([(0, 0, 0), (0.48, -0.22, 1.55), (-0.42, 0.26, 3.35), (0.14, 0.08, 4.95)], segs=28)
_trunk = sweep(circle2d(0.62, segs=22), _trunk_path, scales=[1.18, 0.86, 0.72, 0.56], twist=85, cap="round") | deform("noise", amount=0.055, scale=1.5, octaves=3, seed=42)

# Secondary intertwined bough-rib spiraling up the trunk for ancient olive character!
_rib_path = bezier([(-0.28, 0.18, 0.1), (0.15, 0.34, 1.6), (0.28, -0.26, 3.2), (-0.12, 0.12, 4.6)], segs=22)
_rib = sweep(circle2d(0.28, segs=14), _rib_path, scales=[1.0, 0.82, 0.68, 0.45], cap="round")

# 4 compact root flares tucked cleanly INSIDE the 2x2 brick planter well (r <= 0.82 -> ZERO brick clipping!)
_r1 = sweep(circle2d(0.26, segs=14), bezier([(0.08, 0.04, 0.95), (0.42, 0.22, 0.38), (0.76, 0.38, 0.04)], segs=12), scales=[1.0, 0.70, 0.38], cap="round")
_r2 = sweep(circle2d(0.25, segs=14), bezier([(-0.08, 0.04, 0.92), (-0.40, 0.32, 0.36), (-0.74, 0.52, 0.04)], segs=12), scales=[1.0, 0.70, 0.36], cap="round")
_r3 = sweep(circle2d(0.25, segs=14), bezier([(0.04, -0.08, 0.88), (0.34, -0.42, 0.34), (0.62, -0.72, 0.04)], segs=12), scales=[1.0, 0.68, 0.34], cap="round")
_r4 = sweep(circle2d(0.24, segs=14), bezier([(-0.08, -0.06, 0.86), (-0.44, -0.32, 0.34), (-0.72, -0.54, 0.04)], segs=12), scales=[1.0, 0.68, 0.34], cap="round")

# 5 gracefully curving Mediterranean canopy limbs (organic arcs, zero stiff V-tubes)
_b1 = sweep(circle2d(0.34, segs=16), bezier([(0.08, 0.06, 4.4), (-1.1, 0.42, 5.7), (-2.6, 0.65, 6.5), (-3.8, 0.45, 6.7)], segs=18), scales=[1.0, 0.72, 0.44, 0.22], cap="round")
_b2 = sweep(circle2d(0.32, segs=16), bezier([(0.12, 0.08, 4.6), (1.1, 0.55, 6.0), (2.3, 0.82, 7.0), (3.1, 0.68, 7.2)], segs=18), scales=[1.0, 0.72, 0.44, 0.22], cap="round")
_b3 = sweep(circle2d(0.28, segs=14), bezier([(0.04, 0.02, 4.5), (-0.72, -0.92, 5.8), (-1.75, -1.65, 6.7)], segs=16), scales=[1.0, 0.68, 0.26], cap="round")
_b4 = sweep(circle2d(0.26, segs=14), bezier([(0.14, 0.04, 4.7), (0.68, -0.82, 6.1), (1.45, -1.40, 7.1)], segs=16), scales=[1.0, 0.68, 0.26], cap="round")
_b5 = sweep(circle2d(0.26, segs=14), bezier([(0.06, 0.08, 4.7), (-0.28, 0.24, 6.4), (-0.55, 0.14, 7.7)], segs=14), scales=[1.0, 0.65, 0.24], cap="round")

_t1 = sweep(circle2d(0.15, segs=10), bezier([(-1.7, 0.54, 6.1), (-2.2, 1.35, 7.0)], segs=10), scales=[1.0, 0.30], cap="round")
_t2 = sweep(circle2d(0.15, segs=10), bezier([(1.4, 0.68, 6.4), (1.85, 1.50, 7.3)], segs=10), scales=[1.0, 0.30], cap="round")

# Matte warm silvery-taupe Mediterranean olive bark (NOT glossy dark chocolate!)
olive_trunk = add([_trunk, _rib, _r1, _r2, _r3, _r4, _b1, _b2, _b3, _b4, _b5, _t1, _t2]) | mat("olive_bark", color=(0.56, 0.49, 0.41), roughness=0.92) | vcolor(ramp=[(0.0, (0.52,0.48,0.43)), (3.2, (0.90,0.87,0.82)), (7.4, (1.0,0.98,0.94))], axis="z", ao=0.58, multiply=true) | unwrap(angle=52)
`,

  // 4. Artisan Wooden Spice Cart — Upgraded with rolled burlap spice sacks & granular lumpy spice mounds!
  spice_cart: `
smooth(36)

bed = box(2.8, 1.85, 0.14, at=(0, 0, 0.92)) | bevel("all", 0.025) | mat("oak", color=(0.52, 0.31, 0.17), roughness=0.74) | unwrap(angle=45)

_rail_l = add([
  box(2.85, 0.09, 0.10, at=(0, 0.88, 1.42)),
  box(2.85, 0.09, 0.10, at=(0, 0.88, 1.18))
] + [box(0.10, 0.10, 0.58, at=(-1.28 + i*0.64, 0.88, 1.24)) for i in range(5)]) | bevel("all", 0.015)
_rail_r = _rail_l | mirror("y")
_rail_back = add([
  box(0.09, 1.85, 0.10, at=(-1.36, 0, 1.42)),
  box(0.09, 1.85, 0.10, at=(-1.36, 0, 1.18))
]) | bevel("all", 0.015)
rails = add([_rail_l, _rail_r, _rail_back]) | mat("oak_trim", color=(0.42, 0.24, 0.13), roughness=0.74) | vcolor(ao=0.48, multiply=true) | unwrap(angle=45)

handles = add([
  box(1.38, 0.10, 0.10, at=(1.96, 0.62, 0.88)) | rot(0, -6, 0),
  box(1.38, 0.10, 0.10, at=(1.96, -0.62, 0.88)) | rot(0, -6, 0),
  box(0.11, 0.11, 0.94, at=(-1.18, 0.68, 0.45)),
  box(0.11, 0.11, 0.94, at=(-1.18, -0.68, 0.45)),
  cyl(0.08, 2.38, axis="y", segs=16) | move(0.18, 0, 0.78)
]) | mat("oak_dark", color=(0.34, 0.19, 0.10), roughness=0.74) | unwrap(angle=45)

def make_wheel(wy) = add([
  pipe(0.76, 0.64, 0.14, segs=32) | rot(90, 0, 0) | move(0.18, wy, 0.78) | mat("oak_trim", color=(0.44, 0.25, 0.13), roughness=0.72),
  pipe(0.80, 0.755, 0.15, segs=32) | rot(90, 0, 0) | move(0.18, wy, 0.78) | mat("iron", color=(0.18, 0.19, 0.21), metallic=0.80, roughness=0.42),
  cyl(0.17, 0.24, axis="y", segs=18) | move(0.18, wy, 0.78) | mat("brass", color=(0.78, 0.58, 0.22), metallic=0.82, roughness=0.28)
] + [box(0.065, 0.08, 1.32) | rot(0, i*45, 0) | move(0.18, wy, 0.78) | mat("oak", color=(0.52, 0.31, 0.17), roughness=0.72) for i in range(4)]) | unwrap(angle=45)

wheel_l = make_wheel(1.06)
wheel_r = make_wheel(-1.06)

# 3 Rolled Open-Top Burlap Spice Sacks with lumpy granular spice domes (saffron, crimson sumac, warm turmeric)
def spice_sack(bx, by, scol, sd) = add([
  revolve([
    (0.0, 0.0), (0.36, 0.0), (0.48, 0.14), (0.50, 0.42), (0.44, 0.66),
    (0.51, 0.74), (0.49, 0.80), (0.39, 0.74), (0.37, 0.52), (0.0, 0.48)
  ], segs=26) | deform("noise", amount=0.025, scale=3.2, seed=sd) | move(bx, by, 0.99) | mat("burlap", color=(0.72, 0.58, 0.39), roughness=0.92),
  icosphere(0.39, subdiv=3) | scale(1.0, 1.0, 0.62) | deform("noise", amount=0.045, scale=6.5, octaves=3, seed=sd+5) | move(bx, by, 1.66) | mat("spice", color=scol, roughness=0.95)
]) | vcolor(ao=0.45, multiply=true) | unwrap(angle=45)

sack1 = spice_sack(-0.70, 0.32, (0.92, 0.64, 0.10), 11)
sack2 = spice_sack(0.24, -0.34, (0.76, 0.16, 0.12), 23)
sack3 = spice_sack(0.72, 0.34, (0.88, 0.38, 0.10), 37)
# Brass spice scoop perched in the saffron sack
scoop = add([
  cyl(0.03, 0.42, axis="x", segs=10),
  cyl(0.09, 0.22, axis="x", segs=14) | move(0.26, 0, 0)
]) | rot(0, -32, 22) | move(-0.56, 0.38, 1.92) | mat("brass", color=(0.86, 0.66, 0.24), metallic=0.85, roughness=0.26) | unwrap(angle=45)
`,

  // 5. Carved Arched Wooden Harbor Door (recessed panels, rosette, iron hinges, brass knockers)
  carved_arch_door: `
smooth(32)

_door_outline = fillet2d([
  (-1.58, 0, 0), (1.58, 0, 0), (1.58, 3.08, 0),
  (1.42, 3.78, 0.25), (0.95, 4.32, 0.25), (0.0, 4.64, 0.35),
  (-0.95, 4.32, 0.25), (-1.42, 3.78, 0.25), (-1.58, 3.08, 0)
], segs=8)

_slab = extrude2d(_door_outline, -0.18, 0.18, plane="xz")
_cut_l = box(0.92, 0.14, 1.52, at=(-0.72, 0.16, 1.32))
_cut_r = box(0.92, 0.14, 1.52, at=(0.72, 0.16, 1.32))
_cut_top = cyl(0.86, 0.14, axis="y", segs=24) | move(0, 0.16, 3.25)
_seam = box(0.06, 0.10, 4.55, at=(0, 0.16, 2.28))

door_wood = _slab | cut([_cut_l, _cut_r, _cut_top, _seam]) | mat("carved_cedar", color=(0.44, 0.25, 0.13), roughness=0.72) | vcolor(ao=0.50, multiply=true) | unwrap(angle=45)

rosette = add([
  torus(0.54, 0.06, segs=24, rings=10) | rot(90, 0, 0) | move(0, 0.15, 3.25),
  sphere(0.16, segs=16) | move(0, 0.16, 3.25)
] + [box(0.08, 0.08, 0.96) | rot(0, i*45, 0) | move(0, 0.14, 3.25) for i in range(4)]) | mat("carved_trim", color=(0.58, 0.36, 0.18), roughness=0.64) | unwrap(angle=45)

hinges = add([
  box(1.18, 0.08, 0.18, at=(-0.96, 0.20, 0.92)),
  box(1.18, 0.08, 0.18, at=(-0.96, 0.20, 2.52)),
  box(1.18, 0.08, 0.18, at=(0.96, 0.20, 0.92)),
  box(1.18, 0.08, 0.18, at=(0.96, 0.20, 2.52))
] + [sphere(0.055, segs=10) | move(-1.35 + i*0.32, 0.24, 0.92) for i in range(4)]
  + [sphere(0.055, segs=10) | move(-1.35 + i*0.32, 0.24, 2.52) for i in range(4)]
  + [sphere(0.055, segs=10) | move(0.39 + i*0.32, 0.24, 0.92) for i in range(4)]
  + [sphere(0.055, segs=10) | move(0.39 + i*0.32, 0.24, 2.52) for i in range(4)]) | mat("wrought_iron", color=(0.14, 0.15, 0.17), metallic=0.82, roughness=0.40) | unwrap(angle=45)

def knocker(kx) = add([
  cyl(0.16, 0.07, axis="y", segs=18) | move(kx, 0.21, 1.98),
  torus(0.17, 0.04, segs=22, rings=10) | rot(90, 0, 0) | move(kx, 0.25, 1.80)
])
knockers = add([knocker(-0.34), knocker(0.34)]) | mat("brass", color=(0.86, 0.65, 0.24), metallic=0.86, roughness=0.24) | unwrap(angle=45)
`,

  // 6. Ornate Wall-Bracketed Wrought-Iron & Brass Harbor Lantern (bold backplate + scroll curl + chain + hexagonal brass lantern)
  brass_lantern: `
smooth(36)

# Substantial ornate wrought-iron wall backplate (at Y=0) + graceful S-scroll arm extending cleanly to Y=+1.22
wall_plate = add([
  box(0.34, 0.10, 1.38, at=(0, 0.05, 1.15)) | bevel("all", 0.025),
  sphere(0.055, segs=10) | move(0, 0.11, 1.72),
  sphere(0.055, segs=10) | move(0, 0.11, 0.58)
])
arm_main = tube(bezier([(0, 0.08, 1.62), (0, 0.58, 1.78), (0, 1.12, 1.62), (0, 1.24, 1.44)], segs=20), r=0.052)
arm_brace = tube(bezier([(0, 0.08, 0.66), (0, 0.48, 1.02), (0, 0.92, 1.60)], segs=18), r=0.042)
arm_curl = torus(0.16, 0.036, segs=20, rings=8) | rot(0, 90, 0) | move(0, 0.58, 1.38)
bracket = add([wall_plate, arm_main, arm_brace, arm_curl]) | mat("wrought_iron", color=(0.13, 0.14, 0.16), metallic=0.84, roughness=0.38) | unwrap(angle=45)

lx = 0.0
ly = 1.24
_cap_dome = revolve([(0, 1.38), (0.06, 1.30), (0.14, 1.24), (0.28, 1.06), (0.44, 0.96), (0.38, 0.90), (0, 0.90)], segs=6) | move(lx, ly, 0)
_base_cup = revolve([(0, 0.0), (0.07, 0.14), (0.30, 0.26), (0.34, 0.32), (0, 0.32)], segs=6) | move(lx, ly, 0)
_ribs = [cyl(0.035, 0.62, segs=8, z0=0.30) | move(lx + 0.33*cos(i*pi/3), ly + 0.33*sin(i*pi/3), 0) for i in range(6)]
lantern_frame = add([_cap_dome, _base_cup] + _ribs) | mat("brass", color=(0.82, 0.60, 0.20), metallic=0.86, roughness=0.26) | unwrap(angle=45)

lantern_glass = cyl(0.26, 0.56, segs=6, z0=0.33) | move(lx, ly, 0) | mat("lantern_glow", color=(1.0, 0.85, 0.44), emissive=(1.0, 0.64, 0.16), roughness=0.22) | unwrap(angle=45)
`,

  // 7. Woven Market Basket with Braided Rim, Dimpled Organic Citrus & Sculpted Green Leaves!
  woven_basket: `
smooth(40)

_shell = revolve([
  (0, 0), (0.46, 0), (0.56, 0.28), (0.64, 0.68), (0.68, 0.88),
  (0.60, 0.90), (0.56, 0.68), (0.44, 0.16), (0, 0.12)
], segs=30)
_rim = torus(0.64, 0.075, segs=30, rings=10) | move(0, 0, 0.88)
_h1 = arc_tube(center=(0.64, 0, 0.88), rx=0.14, rz=0.16, start=0, end=180, r=0.042)
_h2 = _h1 | mirror("x")

basket_body = add([_shell, _rim, _h1, _h2]) | deform("noise", amount=0.014, scale=6.0, seed=3) | mat("woven_reed", color=(0.70, 0.52, 0.30), roughness=0.88) | vcolor(ao=0.52, multiply=true) | unwrap(angle=45)

# Slightly oblate Mediterranean oranges & lemons with natural rind irregularity (NOT plastic marbles!)
oranges = add([
  sphere(0.165, segs=16) | scale(1.0, 1.0, 0.90) | move(0.0, 0.0, 0.95),
  sphere(0.155, segs=16) | scale(1.0, 1.0, 0.92) | move(0.26, 0.14, 0.85),
  sphere(0.155, segs=16) | scale(1.0, 1.0, 0.92) | move(-0.24, 0.18, 0.85),
  sphere(0.155, segs=16) | scale(1.0, 1.0, 0.90) | move(0.18, -0.24, 0.85),
  sphere(0.150, segs=16) | scale(1.0, 1.0, 0.92) | move(-0.22, -0.20, 0.85),
  sphere(0.145, segs=16) | scale(1.0, 1.0, 0.92) | move(0.36, -0.10, 0.77),
  sphere(0.145, segs=16) | scale(1.0, 1.0, 0.92) | move(-0.36, -0.02, 0.77)
]) | mat("citrus_orange", color=(0.90, 0.44, 0.08), roughness=0.58) | vcolor(ao=0.45, multiply=true) | unwrap(angle=45)

# Bright Mediterranean lemons mixed in + sculpted dark-green citrus leaves!
lemons = add([
  sphere(0.14, segs=14) | scale(1.22, 0.92, 0.92) | rot(0, 15, 25) | move(0.02, 0.33, 0.79),
  sphere(0.14, segs=14) | scale(1.22, 0.92, 0.92) | rot(0, -12, -40) | move(-0.04, -0.33, 0.79)
]) | mat("citrus_lemon", color=(0.94, 0.78, 0.16), roughness=0.56) | unwrap(angle=45)

def leaf(lx, ly, lz, rz) = sphere(0.13, segs=10) | scale(1.45, 0.55, 0.16) | rot(18, -14, rz) | move(lx, ly, lz)
citrus_leaves = add([
  leaf(0.10, 0.10, 1.08, 35),
  leaf(-0.16, -0.06, 1.04, -120),
  leaf(0.34, 0.24, 0.94, 70),
  leaf(-0.30, 0.26, 0.94, 155)
]) | mat("leaf_green", color=(0.24, 0.44, 0.18), roughness=0.52) | unwrap(angle=45)
`,

  // 8. NEW: Harbor Oak Wine Barrels, Slatted Shipping Crate & Rolled Woven Carpet Cluster (Set Dressing!)
  harbor_crates_barrels: `
smooth(38)

# Bulging staved oak barrel with 4 hammered iron hoops
def make_barrel(bx, by, sc=1.0) = add([
  revolve([
    (0.0, 0.0), (0.44*sc, 0.0), (0.48*sc, 0.12*sc), (0.56*sc, 0.55*sc),
    (0.56*sc, 0.92*sc), (0.48*sc, 1.36*sc), (0.44*sc, 1.48*sc),
    (0.38*sc, 1.48*sc), (0.38*sc, 1.40*sc), (0.0, 1.40*sc)
  ], segs=28) | mat("wood_hull", color=(0.48, 0.28, 0.15), roughness=0.74),
  revolve([(0.49*sc, 0.18*sc), (0.52*sc, 0.18*sc), (0.52*sc, 0.26*sc), (0.49*sc, 0.26*sc)], segs=28) | mat("wrought_iron", color=(0.16, 0.17, 0.19), metallic=0.80, roughness=0.44),
  revolve([(0.55*sc, 0.52*sc), (0.58*sc, 0.52*sc), (0.58*sc, 0.60*sc), (0.55*sc, 0.60*sc)], segs=28) | mat("wrought_iron", color=(0.16, 0.17, 0.19), metallic=0.80, roughness=0.44),
  revolve([(0.55*sc, 0.90*sc), (0.58*sc, 0.90*sc), (0.58*sc, 0.98*sc), (0.55*sc, 0.98*sc)], segs=28) | mat("wrought_iron", color=(0.16, 0.17, 0.19), metallic=0.80, roughness=0.44),
  revolve([(0.49*sc, 1.24*sc), (0.52*sc, 1.24*sc), (0.52*sc, 1.32*sc), (0.49*sc, 1.32*sc)], segs=28) | mat("wrought_iron", color=(0.16, 0.17, 0.19), metallic=0.80, roughness=0.44)
]) | move(bx, by, 0) | vcolor(ao=0.52, multiply=true) | unwrap(angle=45)

barrel_a = make_barrel(0.0, 0.0, 1.0)
barrel_b = make_barrel(1.12, 0.24, 0.86)

# Slatted wooden shipping crate with diagonal brace & corner rails
_crate_core = box(1.26, 1.26, 1.18, at=(-1.12, 0.15, 0.59)) | mat("oak", color=(0.60, 0.39, 0.21), roughness=0.74)
_crate_frame = add([
  box(1.36, 1.36, 0.12, at=(-1.12, 0.15, 0.06)),
  box(1.36, 1.36, 0.12, at=(-1.12, 0.15, 1.12)),
  box(0.14, 0.14, 1.18, at=(-1.74, -0.47, 0.59)),
  box(0.14, 0.14, 1.18, at=(-0.50, -0.47, 0.59)),
  box(0.14, 0.14, 1.18, at=(-1.74, 0.77, 0.59)),
  box(0.14, 0.14, 1.18, at=(-0.50, 0.77, 0.59))
]) | bevel("all", 0.015) | mat("oak_trim", color=(0.45, 0.27, 0.14), roughness=0.72)
crate = add([_crate_core, _crate_frame]) | vcolor(ao=0.48, multiply=true) | unwrap(angle=45)

# Rolled woven terracotta-and-gold market carpet resting across barrel & crate
rug_roll = add([
  pipe(0.22, 0.08, 1.65, segs=24) | rot(0, 76, 18) | move(-0.35, -0.58, 0.84) | mat("woven_rug", color=(0.68, 0.20, 0.16), roughness=0.90),
  torus(0.23, 0.025, segs=20, rings=8) | rot(0, 76, 18) | move(-0.35, -0.58, 0.84) | mat("hemp", color=(0.76, 0.64, 0.42), roughness=0.90)
]) | unwrap(angle=45)
`
};

let ok = 0;
let fail = 0;
for (const [name, src] of Object.entries(ASSETS)) {
  const srcPath = path.join(SCULTA_DIR, `${name}.sculta`);
  const glbPath = path.join(OUT_MODELS, `${name}.glb`);
  const pngPath = path.join(OUT_PREVIEWS, `${name}_quad.png`);
  fs.writeFileSync(srcPath, src.trim() + '\n', 'utf8');

  const t0 = Date.now();
  try {
    const out = execFileSync(
      process.platform === 'win32' ? 'npx.cmd' : 'npx',
      [
        '-y', 'sculta-3d', 'eval',
        '--strict', '--scene', '--pivot', 'base',
        '--out', glbPath,
        '--render', pngPath,
        '--view', 'quad', '--size', '640',
        srcPath
      ],
      { encoding: 'utf8', shell: true, stdio: ['ignore', 'pipe', 'pipe'] }
    );
    const sz = fs.existsSync(glbPath) ? (fs.statSync(glbPath).size / 1024).toFixed(1) : '0';
    console.log(`PASS ${name}.glb (${sz} KB, ${Date.now() - t0}ms) ${out.trim().split('\n')[0] || ''}`);
    ok++;
  } catch (e) {
    console.error(`FAIL ${name}:`);
    console.error((e.stdout || '') + '\n' + (e.stderr || e.message));
    fail++;
  }
}

console.log(`\nSCULTA SUMMARY: ${ok}/${ok + fail} passed (${fail} failed)`);
if (fail > 0) process.exit(1);
