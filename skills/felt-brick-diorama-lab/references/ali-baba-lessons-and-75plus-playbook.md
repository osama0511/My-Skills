# Ali Baba v4.0 Production Playbook & Road to 75+/80 SHIP (`v5.0`)

> **Official v4.0 Skill Benchmark:** *Ali Baba & The Forty Thieves* (`v7` delivered, `1080×1920`, `30fps`, `61.92s`, `29` isolated all-intra shots across **4 lighting-contrasted 3D environments**, `0%` still frames, `0` grid overlaps, **`flaw_scan: 0 real render faults — PASS`**, Blind 8-Row Quality Rater **`63/80`**).
> *Note: The earlier single-street Prototype #1 (Backpack Hara Short) is officially deprecated and retired as a skill reference. All v4.0 standards below are distilled from our highest-performing production (`Ali Baba v1 -> v8`).*

---

## 1. Verified v4.0 Benchmark Progression (`Ali Baba v1 -> v7`)

| Build | Total | R1 Hook | R2 Story | R3 Sets | R4 People | R5 Motion | R6 Captions | R7 Audio | R8 Cut | `flaw_scan` | Key Engineering Breakthrough |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **v1** | `51/80` | 8 | 7 | 4 | 5 | 5 | 6 | **10** | 6 | 3 faults | Native `edge-tts` `+28%` + 0% BGM Foley hit `10/10` immediately; exposed `Box3`/origin/UV/crowd bugs. |
| **v2** | `58/80` | 8 | 7 | 5 | 7 | 6 | 8 | **10** | 7 | 2 faults | Replaced block crowds with cohesive 2.5D wool-felt puppets; fixed `ExtrudeGeometry` rug UVs & grounded waist-pivot. |
| **v3** | `61/80` | 8 | 7 | 5 | 7 | 7 | **9** | **10** | 8 | 2 faults | Orphan-free `1–3` word captions at `top: 70%`; fixed `BokehShader.js` `10x` aperture bug & `PointLight` door hotspot. |
| **v4** | `62/80` | 8 | 7 | 6 | 7 | 7 | **9** | **10** | 8 | 1 fault | Per-set matte organic plaster/rock mottling + matte dark slate cave doorway threshold; removed opaque dust blobs. |
| **v5** | `62/80` | **9** | 7 | 6 | 7 | 6 | **9** | **10** | 8 | **0 PASS** | Arced satin coins (`roughness: 0.38`) cleanly into side sacks (`>= 1.5u` from chest) -> **first `flaw_scan: 0 PASS`**. |
| **v6** | `62/80` | 8 | **8** | 6 | 7 | 7 | **9** | 9 | 8 | **0 PASS** | Upgraded hero storytelling beats & smooth flagstone walking lanes; neutral charcoal-umber contact AO (`0.94`). |
| **v7 (v4.0 Benchmark)** | **`63/80`** | **8** | **8** | **6** | **7** | **7** | **9** | **10** | **8** | **0 PASS** | Peak verified v4.0 release: **4 distinct lighting moods**, `29` shots, `10/10` audio, `9/10` captions, `0` render faults. |

---

## 2. Proven `10/10` Audio & `9/10` Captions Formula (Keep 100% Locked)

### A. `10/10` Audio & Voice Architecture (`R7`)
1. **Native Neural Speed (Zero `atempo` Artifacts):** Use `edge-tts` (`en-US-ChristopherNeural` for English storytelling) with native `RATE="+28%"` (`~205–215 WPM`, verified `93.6%` Whisper word clarity) wrapped in a 4-retry exponential backoff loop. Never time-stretch with FFmpeg `atempo`.
2. **0% BGM Pure Tactile Foley:** Use **zero background music**. Build atmosphere exclusively from **4 living natural ambient beds** (e.g., canyon desert wind, echoing cave drips + torch crackle, distant Baghdad courtyard birds/breeze, dusk night crickets) **sidechain-ducked `-45%` under speech**.
3. **Frame-Accurate Foley + Mastering:** Pair beat-synced tactile SFX (horse hooves, stone door grind, gold coin clinks, wool whooshes, pottery clacks, oil hiss) mastered to **`-14.5 LUFS`**, true peak around **`-4.3 dBFS`**, **`0` silent gaps `> 0.4s`**, and **`0.00s` instant voice onset**.

### B. `9/10` Orphan-Free Captions (`R6`)
Codified directly into `templates/renderShots.mjs` (`buildOrphanFreeCaptions`) and `templates/editorial/BilingualCaptions.tsx`:
- **Position:** Centered at **`top: "70%"`** (clears hero torsos/faces AND stays above TikTok/Shorts bottom UI).
- **Typography:** `Inter-Black`, pure white `#FFFFFF` with thick dark outline (`10px` stroke + drop shadow) — instant contrast against daylight canyon, dark cave, and golden walls.
- **Chunking Rules:** `1–3` words (`<= 17–18` chars per cue), `-0.03s` onset lead, beat #1 pinned to `0.00s`, **atomic proper-name protection** (e.g., `Ali Baba`, `out of` never split across cues), and **dangling preposition/article orphan guard** (`a`, `an`, `the`, `to`, `at`, `of`, `in`, `on`, `with`, `his`, `from`, `into` never stranded as the final word of a caption chunk).

---

## 3. The 10 Solved Three.js Production Traps (Mandatory Engineering Guardrails)

Never repeat these 10 bugs — every single one cost full re-render cycles during Ali Baba `v1–v8` and is now permanently fixed in v4.0:

1. **`createBeveledBoxGeometry` Bottom-at-`y=0` Origin Trap:** `brickEngine.js` builds beveled boxes with bottom resting at `y = 0` (NOT centered at `y = 0`). Adding `+h/2` lifts doors, treasure chests, props, and seated actors into mid-air! Always position directly at floor height `y = floorY`.
2. **`ExtrudeGeometry` World-Space UV Trap:** `createBeveledBoxGeometry` uses `ExtrudeGeometry` whose UVs are in raw world units, causing `0..1` woven rug or carved door CanvasTextures to clamp into a flat solid slab. Always place textured surfaces (rugs, carved panels, painted signs) as thin **`PlaneGeometry`** top/front overlays (`+0.015u` offset).
3. **Three.js `Box3.setFromObject` Hidden-Child Trap:** `Box3.setFromObject` traverses children even when `visible = false`! A hidden hand prop or wide sack triggers phantom `EDGE_CLIPPED` or `CHARACTER_OVERLAP` errors in `audit-overlap.js`. **Fix (baked into `templates/feltPuppet25D.js`):** Always collapse hidden props with `scale.setScalar(0.0001)` alongside `visible = false` and restore `scale.setScalar(1)` when shown.
4. **`BrickBuilder` Wall Front-Face Depth (`z = -11.0`, NOT `-11.5`) & Lintel Partitioning:** A 1-stud brick placed at integer grid `gz = -12, d = 1` occupies `z ∈ [-12.0, -11.0]`, so its front face is `z = -11.0`! Placing a carved door or wall sign at `z = -11.46` buries it completely inside the masonry. Also partition center lintels strictly to unoccupied spans when using `skipIfOccupied: true`.
5. **`PointLight` Inverse-Square (`1/d²`) Diffuse Hotspot Trap:** Placing a warm fill `PointLight` `< 1.0u` from a flat wall or door paints a bright glowing circular orange orb right onto the wood/plaster even at `roughness: 0.96`. **Rule:** Keep non-flame wall fill lights **`>= 3.5u`** from flat surfaces, or use angled `DirectionalLight` / `SpotLight` bounce.
6. **`BokehShader.js` 10x Aperture Bug (Fixed in `templates/lightingAndSky.js`):** Three.js `BokehShader.js` computes `dofblur = clamp((focus + viewZ) * aperture, -maxblur, maxblur)` in raw world units — NOT millimeter lens ratios! Old values like `0.00008` produced `0.0003` blur (effectively zero DoF). True miniature `f/2.0` separation requires **`aperture = t * t * 0.0082`** and **`maxblur = 0.004 + t * 0.0175`** (default slider `68` -> `aperture ≈ 0.0038`, `maxblur ≈ 0.0159`).
7. **Per-Set Cloned `opaquePlastic` Materials & Anti-Glare Thresholds:**
   - Give desert cliffs, cave stone, and mudbrick walls cloned **matte organic hand-troweled mineral/plaster mottling** (`roughness: 0.72–0.88`, low clearcoat) — NEVER apply bright rectangular subway-tile grid `.map` textures to natural desert cliffs!
   - Keep interlocking floors and **`24`-seg smooth circular studs** glossy so the studio toy-brick DNA remains unmistakable.
   - Cover backlit cave doorway thresholds with **matte rough-hewn dark slate (`roughness: 0.94`)** to kill white specular floor glare, and clear smooth flagstone walking lanes right under hero boots.
8. **`flaw_scan`-Safe VFX & Particle Discipline:**
   - **NEVER** emit solid opaque dust dodecahedra across puppet faces (guaranteed `flaw_scan` REAL RENDER FAULT). Keep dust subtle, translucent (`opacity <= 0.35`), and hugging floor level (`y <= 0.6`).
   - **NEVER** arc metallic low-roughness coins through puppet torsos (`UnrealBloomPass` 1-frame white flare + chest clipping). Use satin gold (`roughness: 0.38`) arced cleanly into side sacks **`>= 1.5u`** away from actor bodies.
9. **Cohesive 2.5D Wool-Felt Crowd Puppets:** Never populate backgrounds with crude rectangular plastic block figurines next to wool-felt heroes. Build crowds from lightweight **2.5D layered wool-felt silhouettes** using the exported `makeFeltMat(hex)` mottled wool texture, kraft-cardboard rim, articulated sword/torch arms, varied scales/palettes, and live idle sway.
10. **Grounded Rigging, Framing & Mandatory Pre-Stitch Proof Sheet Gate:**
    - Use the v4.0 **Grounded Waist-Pivot (`feetBounce -> waistPivot(0, 1.56, 0) -> bodyBounce(0, -1.56, 0)`)** so expressive `leanZ` torso tilts NEVER lift boots off carpets/floors.
    - Keep `armL: +` / `armR: -` for UP-OUT raises; keep eyebrows `<= 0.46` safely below turban/hat brims (`0.67`); use `64`-seg `squircleShape` + `bevelSegments: 5` to kill close-up cardstock bevel faceting.
    - Position overhead doorway rings high/wide (`y >= 4.6`, `x = ±1.6`) to prevent accidental "Mickey-Mouse ear" tangents behind hero heads.
    - **Mandatory Pre-Stitch Proof Sheet Gate:** ALWAYS generate and visually inspect `all_shots_proof_sheet.png` (all N shots in one contact sheet via `renderShots.mjs`) **BEFORE** launching the 8–12 minute Remotion 4 composite! Catching a foreground pillar blocking a face or dust crossing an actor on the proof sheet cuts iteration time by 80%.

---

## 4. Ongoing R&D Roadmap: Breaking Through `63/80` -> `75+/80 SHIP` (`v5.0`)

`v4.0` locked Audio (`10/10`), Captions (`9/10`), Zero Render Faults (`0 PASS`), Hook (`8/10`), Story (`8/10`), and Cut (`8/10`). To push into **`75+/80 SHIP`** territory (every row `>= 8/10`), our active `v5.0` R&D must shatter three specific ceilings observed on Ali Baba `v7`:

### Pillar 1 — `R3 Sets` (`6/10 -> 9/10`, **+3 pts — #1 Blocker**)
Pure procedural Three.js boxes/cylinders/cones hit a hard visual ceiling around `6/10` against ruthless studio raters.
- **Hybrid Sculpted Hero `.glb` Assets on Interlocking Brick Floors:** Use **Sculta / Blender** to generate hero organic assets with baked PBR normal + AO maps (gnarled desert trees, hand-carved canyon cliff faces, woven rugs/baskets, curved terracotta jars, ornate wooden doors) and mount them cleanly onto studded interlocking toy-brick plinths/floors.
- **True Contact AO & Soft Architectural Shadows:** Add soft directional shadow catchers + baked ambient occlusion decals at wall-floor seams, jar bases, and under woven rugs so props look physically heavy, never pasted on.
- **Volumetric Depth Haze & Painted Skyboxes:** Replace flat single-gradient pale-blue sky domes with rich painted cloud/horizon skyboxes + layered volumetric sunlight shafts / warm cave dust beams (thin additive shafts strictly *behind* hero Z-planes so `flaw_scan` stays `0 PASS`).
- **360° Enclosed Interior Set Dressing:** Dress every rear wall and alcove corner with wall shelves, hanging brass lamps, carpets, arches, and rim light kickers — **zero black shadowed void corners**.

### Pillar 2 — `R4 People` & `R5 Motion` (`7/10 -> 9/10`, **+4 pts**)
Front-only 2.5D cutouts cannot turn away from camera to interact with doors/threats, and repetitive push-in dolly moves cap `R5` at `7/10`.
- **Dual-Sided / 3/4-Profile & Back-View 2.5D Felt Cutout Rig (`feltPuppet25D.js v5`):** Sculpt true rear-facing layered felt layers (back of turban/scarf/hair, back cloak stitching, rear boot heels) so puppets can smoothly rotate `0° -> 180°` for authentic **Over-The-Shoulder (OTS)** reverse shots, door-pounding beats, and running away/toward action without ever showing a flat blank cardstock back!
- **Real Physical Verb Contact Animation:** Upgrade arm gestures from generic waves to contact-driven physical verbs — hands gripping real props (woodcutter's axe chopping a brick log with flying splinters, dripping chalk cross on a door, pouring steaming oil into jars, prying open a chest lid) with reciprocal prop recoil and squash-and-stretch weight transfer.
- **Expanded 3D Camera Choreography Vocabulary:** Enforce a strict **`<= 40%` push-in cap** across the shot list! Mandate genuine **90° lateral arc orbits**, **vertical crane-ups/crane-downs**, **low-angle hero reveals**, **foreground parallax wipes** (passing cleanly past a doorframe/lantern edge without blocking faces), and **true OTS shot/reverse-shot pairs**.

### Pillar 3 — `R2 Story` (`8/10 -> 9–10/10`, **+1–2 pts**)
- Favor **surprising true-history / counterintuitive "wait, really?!" stories** or twist-driven folklore with high curiosity gaps in the first `2.0s`.
- Enforce **1:1 Noun-to-Hero-Prop binding** (every concrete object mentioned in narration appears visibly as a bespoke macro or foreground hero prop within `±0.3s`).
- **End Cold on the Payoff Punch:** Cut cleanly on the final climax punchline/reveal — ban redundant trailing moral summaries that deflate tension in the final 3 seconds.
