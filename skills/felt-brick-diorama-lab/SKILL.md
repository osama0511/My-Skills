---
name: felt-brick-diorama-lab
description: Experimental R&D playbook and Blender 5.3 EEVEE Next + Intel Arc engineering skill distilled from building the hybrid "2.5D Layered Felt Chibi Characters inside a Glossy Interlocking Plastic Toy-Brick Village" diorama (v1 -> v4). Captures the approved M_Brick_ABS_Master shader, Blender 5.3 API renames (MULTIPLE_SCATTERING Nishita sky, aerosol_density, CompositorNodeGlare/ColorBalance inputs), Intel Arc GPU speed rules (Object Info -> Color single shader, no buried studs), zero-overlap architectural depth ladders, 9-point grounded hillside foundations, reflective pond water, 50mm f/1.4 diorama DoF, and an honest post-mortem of unresolved visual gaps so future iterations start ahead.
---

# Felt-on-Bricks Diorama Lab (R&D Skill — Work in Progress)

> **Honest Status Notice:**
> This skill preserves **every technical discovery, working shader, Blender 5.3 API fix, performance breakthrough, and architectural lesson** earned across 4 iterations (`v1 -> v2 -> v3 -> v4`) of building an interlocking glossy plastic toy-brick village for 2.5D felt-chibi puppets.
> **The visual result (`brick_world_v4.blend`) is NOT yet final-approved** — the user was not satisfied with the environment look yet. Treat this skill as a **battle-tested engineering foundation + honest post-mortem**, NOT a finished visual template to blindly copy.

---

## Companion Skills (Strict Role Separation!)

| Pillar | Skill / Source | Strict Rule |
| :--- | :--- | :--- |
| **Characters (Approved)** | `/felt-chibi-characters` | Story-adaptive, unnamed 2.5D layered felt & cardstock chibi puppets (`felt_chibi_factory.py`). Zero fixed cast names. |
| **Camera Rhythm (Approved)** | `/camera-choreography` | High-energy `0.6–1.8s` beats, speed-ramps, punch zooms & dynamic roll extracted from 7 viral reference clips. **Use the 7 clips for camera rhythm ONLY — NEVER for lighting numbers (`p05/p95`)!** |
| **Toy-Brick World & Lighting (Experimental)** | **`/felt-brick-diorama-lab` (this skill)** | **Always judge visually side-by-side against the target Look-Dev image**, never by flat numeric metrics alone. |

---

## Reference Manuals (Progressive Disclosure)

Load only the manual needed for your current task:

1. **Blender 5.3.1 API Gotchas & Intel Arc GPU Speed Rules**
   Read [blender53-eevee-intel-arc-gotchas.md](./references/blender53-eevee-intel-arc-gotchas.md) before writing any Blender 5.2/5.3 EEVEE Next script (covers `MULTIPLE_SCATTERING`, `aerosol_density`, `CompositorNodeGlare`/`ColorBalance` socket APIs, single-shader `Object Info -> Color`, shadow clipmap hangs, and removing buried studs).
2. **Approved ABS Plastic Shader, Blue-Sky Daylight Rig & Pond Optics**
   Read [abs-plastic-and-lighting-recipes.md](./references/abs-plastic-and-lighting-recipes.md) for the exact approved `M_Brick_ABS_Master` node graph (plain smooth blank studs, micro-scratches, `Subsurface = 0.10`), `MULTIPLE_SCATTERING` sky + warm-white `SUN`, blue `Mist Pass`, `Color Balance (Lift/Gamma/Gain)`, `M_Brick_PondWater` (`IOR 1.333`), and puppet contact AO decals.
3. **Zero-Overlap Architecture, Grounded Foundations & Organic Foliage**
   Read [geometry-grounding-and-audit.md](./references/geometry-grounding-and-audit.md) for explicit non-overlapping window/roof/bargeboard depth ladders, parent-local `audit_coplanar_overlaps()`, 9-point hillside terrace + deep foundation skirts, multi-dome broadleaf trees, and `50mm @ f/1.4` miniature bokeh math.
4. **Honest Post-Mortem (`v1 -> v4`) & Unresolved Gaps**
   Read [honest-postmortem-and-next-steps.md](./references/honest-postmortem-and-next-steps.md) **before** starting `v5` or a new toy-brick scene so you fix what actually held the look back (rather than re-iterating the same layout).

---

## Latest Reproducible Script

- [`scripts/build_brick_world_v4.py`](./scripts/build_brick_world_v4.py) — builds `brick_world_v4.blend` (`4,999` interlocking bricks, `298` shared prototypes, `~20–25s` per `1920×1080` frame on Intel Arc) with optional `--render-pan` (`72` frames `720p @ 24fps`).

```powershell
blender -b --factory-startup --python "<skill_dir>/scripts/build_brick_world_v4.py" -- `
  --workspace "<output_dir>" --samples 32
```

---

## Quick Non-Negotiable Rules (Learned the Hard Way)

1. **Never calibrate glossy 3D brick lighting from flat 2D cartoon `p05/p95` stats.** That made `v1` look washed out and lifeless.
2. **Never compile 20+ separate complex ABS shaders on Intel Arc EEVEE.** Drive all opaque colors through **1 master shader (`M_Brick_ABS_Master`) reading `Object Info -> Color`**.
3. **Never put buried invisible studs on baseplates or inner hill cores.** Eliminating buried studs + keeping shaders `<= 7` cut renders from `>120s` hangs down to **`~20–25s` per 1080p frame** even at **`~5,000` bricks**.
4. **Verify Blender 5.3 node APIs dynamically** (`MULTIPLE_SCATTERING` replaced `NISHITA`, `aerosol_density` replaced `dust_density`, `CompositorNodeGlare` & `CompositorNodeColorBalance` moved controls into typed `inputs`).
5. **Run parent-local overlap audits (`audit_coplanar_overlaps`) + 9-point hillside grounding + a short moving-camera pan test** before trusting any brick world for video animation.
6. **Never stop at "technically valid."** If the hero silhouette, winding road, hillside integration, lighting warmth, or sky-to-horizon transition does not visually delight you side-by-side with your reference, say so honestly and redesign the geometry/composition — don't just tweak parameters forever.
