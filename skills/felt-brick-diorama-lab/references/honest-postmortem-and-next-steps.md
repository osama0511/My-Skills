# Honest Post-Mortem (`v1 -> v4`) & Why the Result Still Fell Short

This file records **exact lessons learned and unresolved artistic gaps** so future work doesn't repeat the same loop. The user explicitly noted that **even `v4` has not satisfied them yet** — take these findings seriously before building `v5` or packaging a final production style.

## 1. Iteration Timeline (What Improved vs What Failed)

| Version | Core Experiment | Key Win | Core Failure / Feedback |
| :--- | :--- | :--- | :--- |
| **`v1`** | `771` bricks, cool mid-day sky, lighting matched to flat 2D cartoon `p05/p95` stats | Solved Intel Arc hang (`Object Info -> Color` single shader -> `~8s`/frame); approved blank smooth studs | Looked flat, washed out, sparse, and lifeless — wrong lighting reference! |
| **`v2`** | `4,385` bricks, Golden Hour `30°` spot key, `2700K` lit interiors, `AgX - Punchy`, `Fog Glow`, `SSS 0.10` | Approved **`M_Brick_ABS_Master`** macro look; proved 2-story hero cottage scale & rich courtyard props | Sky looked dusty beige/gray; background cottages were boxy & parallel; straight pine lineup on horizon; straight-on camera |
| **`v3`** | `4,997` bricks, Blender 5.3 `MULTIPLE_SCATTERING` sky, warm-white `SUN`, blue `Mist Pass`, `Color Balance`, angled hero-grade cottages, 3/4 view | Vivid crisp blue sky & clean warm/cool contrast; much stronger angled background cottages & dormers | Bargeboard/roof/window Z-fighting; floating hillside cottages; flat tabletop front trees; clipped horizon strip; grazing blue sky mirror skirt; harsh black shadows under left tree |
| **`v4`** | `4,999` bricks, zero-overlap `BW_Roof` (`0` overlaps), 9-point grounded terraces + deep stone skirts, rounded multi-dome trees, `IOR 1.333` pond water, `50mm @ f/1.4` bokeh, contact AO decals + `3s 720p` pan flicker check (`mean_delta=3.40`) | Proven zero roof overlap, 100% grounded foundations, zero pan flicker, crisp reflective pond & real bokeh | **Overall visual polish still below the user's bar (see gaps below!)** |

---

## 2. Honest Unresolved Visual Gaps in `v4` (Fix These in the Next Architecture!)

1. **Procedural Stacked-Hill "Drum" Aesthetic vs Natural Toy-Brick Countryside:**
   - Stacked rounded `hill_mound` discs look noticeably like **smooth green layered cake tiers / drums** rather than crisp, charming studded rolling hills built organically from real interlocking toy bricks & slopes!
   - **Better Approach for `v5`:** Use a **heightfield-driven integer stud grid** (every visible hillside step is real beveled studded `brick`/`plate` clusters following smooth Perlin/simplex rolling terrain, capped with rich multi-shade grass tiles, wildflowers & organic rocks) — zero giant smooth cylindrical discs!
2. **Oversized Boxy Retaining Walls (`skirt`) on Visible Cottages:**
   - Even after lowering `Cottage_MidLeft` (`11p`) and `Cottage_MidRight` (`13p`), their flat straight retaining walls still look slightly like **concrete bunkers** sitting on a green lawn instead of cottages nestled naturally into gentle sloped gardens.
   - **Better Approach:** Blend cottage garden terraces into the hillside with **sloped grass embankment bricks, hedges, steps, flowers, and low curving picket fences** hugging the retaining wall!
3. **Sky-to-Horizon Seam & Hidden Winding Road:**
   - A thin flat horizontal edge of the matte green skirt still peeks through far-left/far-right gaps.
   - The **winding cobblestone lane** disappears behind the right courtyard/trees from the lower `50mm` hero angle — it never becomes the clear leading-line storytelling path into the hills!
4. **Lighting Mood vs Plastic Warmth (Flatness in Wide Shot):**
   - Although the `M_Brick_ABS_Master` **macro close-up** looks fantastic, the **wide shot** still lacks the rich photographic micro-contrast, dappled leaf-shadow gobos, and crisp warm-golden rim pop that make a miniature diorama feel *alive and photographed on a real tabletop*.
   - **Better Approach:** Move away from "trying to light a whole city evenly with one flat `SUN` + big area fill" — try **Cycles GPU test renders** or **tighter directional golden-hour key + physical tree-canopy gobos + curated foreground depth framing** (like out-of-focus foreground flowers/leaves framing the bottom edges!).
5. **Remaining Minor Local Overlaps in `BW_HeroHouse` (`9`) & `BW_VillageCottages` (`90`):**
   - Zero flicker occurred in the `72`-frame `720p` pan test, and `BW_Roof` hit `0` overlaps — but window `+` mullions and dormer trims should still be split into strictly disjoint segments for true `0` across all collections.
6. **Art Direction Discipline (Stop Patching Procedural Boxes — Start With a Bespoke Art Pass!):**
   - Iterating `v1 -> v4` by patching one giant Python script progressively accumulated compromises (giant background skirt, tall cottages pushed around to hide seams). Next time, **build modular reusable brick assets cleanly as separate `.blend`/helper kits** (hero cottage, 3 cottage archetypes, real stud-heightfield rolling terrain, brick oak/pine trees, pond kit, street-life kit) and **block out composition + silhouette + camera framing at low-res FIRST** before adding 5,000 bricks!
