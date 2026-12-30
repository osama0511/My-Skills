# 45-Point Cinema Quality Checklist + Closed-Loop `/rea-video` QA Gate

Go through ALL 45 points before shipping a final film, paired with automated `check.mjs` + `/rea-video` measurements in `REVISIONS.md`.

---

## A. Bodies & Characters (1–11)
1. Props in hand or mouth have real shape & physics; nothing vanishes or clips through the body when turning.
2. Hands exit pockets upward through the opening (never teleporting through fabric).
3. Feet stay visible, planted on the ground, and never slide (ground creatures cleanly with `groundOffsetStuds`).
4. Every character moves subtly all the time: breathing, blinking, weight shift, head micro-turns; hands act on spoken words.
5. Mouth animates ONLY while that character is speaking; eyebrows react to emotion/words.
6. Cloth, capes, hair, braids, and hanging cords react to movement/impacts and drape OVER the body, never inside it.
7. Fingers grip objects cleanly from the sides without poking through.
8. Hands placed behind the head are truly posed there from both front and back angles.
9. Hero silhouette is broad and instantly recognizable even far away; loud rival/antagonist has bold expressive eyes & rich clothes.
10. At least 5 distinct details per hero/character (emblem, buttons, stitches, straps, accessories, prop).
11. Materials read tactilely (knitted wool stitches, grooved two-tone hair, glossy beveled Roblox plastic/studs, crisp metal).

## B. World & Staging (12–20)
12. Foreground elements dark & warm; distant mountains/hills pale and softly hazed.
13. Buildings vary in height, roof, lit windows, and accents (never copy-paste identical clones).
14. Ground has height, depth, and clean standing pads — nothing grows through a character's face or legs.
15. Sky is never a flat single color (gradients, cloud streaks, glow, swirl, or dramatic hole).
16. Clouds seen from above have chunky 3D bumpy relief.
17. Zero visible seams and zero dead-straight artificial horizon lines.
18. Sharp structural details (cracks, spikes, splinters, studs) are real 3D geometry/bump, never flat stickers.
19. Foreground frame-edge elements (tree, pole, roof, shoulder) create depth and lead the eye to the hero.
20. Include at least one subtle background detail or visual gag that rewards rewatching!

## C. Effects & Game-Juice (21–28)
21. Atmospheric floating bits in every outdoor shot (leaves, snow, dust, embers, petals): large & blurred near lens, tiny far away.
22. Every break, landing, lift, or strike spawns dust, debris, sparks, and light — ALWAYS.
23. **Impact Lock:** Contact flash, star flare, sparks/flipbook burst, camera shake (`2–4` frames), and hit SFX land on the **EXACT SAME FRAME**.
24. Flying debris and VFX never obscure a hero face or caption text.
25. Energy beams/lines look thin, bright, uneven, and alive.
26. Shattered/hit targets keep flying as pieces into subsequent shots (continuity!).
27. Before the biggest climactic hit in an epic Aura reel: **exactly 3 distinct B&W impact ink frames** (`uSil`), each framed differently.
28. **Aura Payoff Rule:** The visual reaction is 10×–100× bigger than the tiny move that triggered it!

## D. Colour, Light & Readability (29–35)
29. Each act/shot owns a deliberate color mood matching the story beat.
30. Low sun casts soft shadow edges; faces get readable soft fill; giants/monsters get dramatic dark silhouettes + glowing rim outline.
31. Out-of-focus bokeh backgrounds still carry the true colors of the place.
32. Blacks stay rich black and hair keeps its true color under every light.
33. Gold, armor, and neon never blow out into featureless white blobs (adjust sun angle / bloom threshold!).
34. Distant flying figures/creatures (like Dragons!) read cleanly as crisp silhouettes against the sky.
35. **Style Cohesion & Zero State Leak:** Every shot starts from a full reset (`X.base`), AND every creature/prop/character shares ONE unified silhouette, bevel/sculpt smoothness, shader surface, and filmic color palette (keep `style: "aura"` on `aura/naag_rig.js` and `style: "unified"` on `RobloxRigActor` — NEVER mix raw sharp 90° cubes beside Aura sculpted heroes!).

## E. Camera, Pacing & Time (36–40)
36. Camera moves in **EVERY** shot (push-in `6–12%` on faces, fast `0.3–0.5 s` reveal pull-back + drift — zero dead still shots!).
37. First spoken word and immediate visual action start at **`0.0 s`**.
38. `3–5` Rush-Float-Snap slow-mo beats in 60–80 s reels (`1–2` in short reels, including a jump/dodge/touch).
39. During slow motion, camera keeps normal speed while cloth/creatures/particles float slowly; snap + hit + bass drop land on the exact same frame.
40. Last frame matches Frame 0 so the Short loops seamlessly!

## F. Technical & Closed-Loop QA (41–45)
41. **100% Pure Function of Time (`t` / `ts`):** Zero `Math.random()` or frame-to-frame stateful drift!
42. Every key shot inspected at full `1080×1920` (`--scale 1`) via `read_file` before final video render (small previews hide flaws!).
43. **Temporal Jump Check (`node aura/check.mjs out/<slug>/draft.mp4 <cuts>`):** `pops` = `none`; `jumps` ONLY at planned cuts & hits; zero unintended `frozen frames`.
44. Captions checked on first & last frame via `read_file`: crisp Arabic RTL / English rendering, inside safe zone (`y: 365–398` hook, `1322–1395` dialogue, width ≤ `965 px`), zero typos.
45. **Audio & `/rea-video` Closed-Loop Gate:** Every voice line, SFX hit, and song bass drop lands on the exact frame (verified after slow motion via `slow.mjs`), mastered to `-14 LUFS` (`final.mp4` + `final_no-song.mp4`), AND measured in a fresh `/rea-video` folder (`teardowns/<slug>/work/ours_rN/`) + listened to directly via `read_file`, logged in `REVISIONS.md`!

---

## Typical Aura Visual Faults & Fast Fixes
- **Green/purple shadows in dark shots** -> Mood tint too strong; dial down `tint` / `fog`.
- **Dotted/noisy patterns** -> Sample count too low; verify at `--quality 1.0 --tier balanced` (or `cinema`).
- **Light rings breaking into thin dashed lines** -> Raise `--quality` to `1.0+`.
- **Pale washed-out flying object/Dragon** -> Too far into fog; bring closer & scale slightly smaller.
- **Missing hand on character** -> Still hidden inside pocket (`N.arm[i].hand.visible = true`).
- **Vertical smear on floating particles** -> Particle speed changed mid-shot; keep velocity constant across the shot.
- **Slow laptop GPU render (`> 30 s/frame`)** -> Use `--tier fast --scale 0.35` for drafts, `--tier balanced --workers 1` for production, or switch to Engine B (`src/` Remotion) for fast 30 fps classic Roblox dialogue reels!
