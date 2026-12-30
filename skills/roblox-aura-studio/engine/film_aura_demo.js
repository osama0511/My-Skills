// V7.2 Grand Village Cinema Showcase (aura/film_aura_demo.js — 10.00s @ 24fps, 100% Pure 3D Cinema, ZERO Text!)
// Built cleanly to every director specification:
//   - Grand Living Village Avenue (`cinema_world.js`): Towering 2.3x timber-stone townhouses, stone archway + flaming braziers,
//     glowing street lanterns, layered 3D trees, chimney smoke & animated villagers reacting to the Dragon!
//   - Short neat stylized grass (`scale.y = 0.40`) & delicate subtle breeze leaves (`n: 10`, ZERO clutter!)
//   - Colossal Boss Dragon (`scale: 2.85`) firing 3D Volumetric Jagged BLUE LIGHTNING (`cinema_vfx.js`) lighting up the village!
//   - Pure GOLDEN-YELLOW Aura Shockwave Hit at `6.20s` (ZERO ugly dark-smoke fire!) violently blasting & tumbling the Colossal Dragon backward!
//   - ZERO text titles/captions (`overlay: null`) & ZERO 2D pixel stickers!
import { library } from "./library.js";
import { V3, G, mix, cl, ss, eo, exp, sin } from "./setup.js";
import { loadNaagCreature, loadJson } from "./naag_rig.js";
import { toAuraCam } from "./cinema_camera.js";
import { poseAuraWalker, computeAuraLookAt } from "./cinema_acting.js";
import { buildGrandVillage } from "./cinema_world.js";
import { createBlueLightning } from "./cinema_vfx.js";
import { DURATION, HIT_T, LAND_T, evaluateWorldState, createCinemaDemoDirector } from "./cinema_demo_plan.js";

export async function build(F) {
  const X = await library(F);
  const { N, E, add, flare, rg, GB, KB } = X;

  // Clean original hero face (ZERO Nox cheek plaster!)
  N.face.U.kA.value = 1;
  N.face.U.kB.value = 0;

  // Load Colossal Aura-Sculpt Boss Dragon (2.85x!) & Aura-Sculpt Timber Wolf + Animations
  const [dragon, wolf, dragonFly, wolfRun] = await Promise.all([
    loadNaagCreature("/assets/rigs/Dragon.json", { scale: 2.85 }),
    loadNaagCreature("/assets/rigs/Wolf.json", { scale: 0.96 }),
    loadJson("/assets/anims/dragon_fly.json"),
    loadJson("/assets/anims/wolf_run.json"),
  ]);

  // Build Grand Living 360° Fantasy Village + 3D Volumetric Blue Lightning Beam!
  const village = buildGrandVillage();
  const lightningVfx = createBlueLightning();

  X.own("dragon", dragon.root);
  X.own("wolf", wolf.root);
  X.own("village", village.root);
  X.own("lightning", lightningVfx.root);

  const director = createCinemaDemoDirector();

  const setupLivingVillage = (mood) => {
    X.base(mood, "f", N, dragon.root, wolf.root, village.root, lightningVfx.root, ...X.ring);
    // Replace tiny stock cottages with our towering Grand Village + keep Castle & Mountains enclosing 360°!
    X.cb.visible = false;
    X.cf.visible = false;
    X.stall.visible = false;
    X.fb.visible = false;
    X.ff.visible = false;
    X.ca.visible = true;
    X.mf.visible = true;
    X.mb.visible = true;
    // Short neat grass (`scale.y = 0.40` instead of overgrown tall wheat!)
    X.wf.visible = true;
    X.wb.visible = true;
    X.wf.scale.y = 0.40;
    X.wb.scale.y = 0.40;
    X.ring.forEach((r) => (r.visible = false));
  };

  add(0.0, DURATION, {
    cast: [N],
    N: 16,
    shutter: 0.14,
    R: 68,
    skyR: 60,
    mood: GB,
    look: { bloom: 0.56 },
    wind: [4, 0, 14],
    pose: (_s, realT) => {
      const moodBlend = ss(1.5, 3.8, realT);
      const mood = X.lerpM(GB, KB, moodBlend);
      setupLivingVillage(mood);

      const st = evaluateWorldState(realT);
      const { ts, hero, wolf: wSt, dragon: dSt, lightning, clashPos } = st;

      // ---- 1. LIVING VILLAGE: Animated reacting villagers (distance-culled) + rising chimney hearth smoke!
      village.updateVillagers(X, ts, dSt.pos, HIT_T, lightning.active, hero.pos);
      // Warm rising hearth smoke curling gently from chimneys along the village avenue
      const chIdx = realT < 3.5 ? 2 : 4;
      const ch = village.chimneys[chIdx];
      E.sm.set({
        Kind: 1,
        T: ts,
        S: -10,
        E: 20,
        C: ch,
        Box: [1.6, 0.6, 1.6],
        V: [1.8, 5.5, 0.8],
        Vr: [1.2, 1.4, 1.2],
        Life: 3.6,
        Sz: 2.2,
        Grow: 2.4,
        Drag: 0.25,
        Turb: 0.45,
        Den: 0.045,
        Col: [0.82, 0.78, 0.76],
      });

      // ---- 2. HERO ACTING: Sprint -> Crouch Coil -> Aerial Golden Leap -> Superhero Landing -> Victory!
      if (hero.air > 0.5) {
        N.root.position.set(hero.pos[0], hero.pos[1], hero.pos[2]);
        N.root.rotation.set(0, hero.yaw, 0);
        N.bowl.visible = false;
        N.spoon.visible = false;
        N.pock.visible = false;
        N.arm.forEach((a) => (a.hand.visible = true));

        const punchU = ss(5.82, HIT_T, ts);
        const dropU = ss(HIT_T + 0.26, LAND_T - 0.14, ts);
        N.stand(ts, 0.2, {
          lean: mix(0.28, -0.12, punchU) + 0.24 * dropU,
          tw: mix(-0.44, 0.38, punchU),
          feet: [
            [-1.25, 1.22 + 2.5 * (1 - dropU), 1.7 * (1 - dropU) - 0.3 * dropU],
            [1.15, 1.22 + 0.45 * (1 - dropU), -1.5 * (1 - dropU) + 0.2 * dropU],
          ],
          ft: [{ x: 0.72 * (1 - dropU) }, { x: 0.45 * (1 - dropU) }],
        });
        X.arm(
          N,
          0,
          [mix(4.2, 1.6, punchU), mix(1.4, 3.8, punchU), mix(-1.8, 4.7, punchU)],
          [0.05, 0.18, 1.0],
          [-0.35, 0.25, 0.9],
          { h: punchU > 0.35 ? "open" : "fist" }
        );
        X.arm(N, 1, [4.5, 2.2 - 1.4 * dropU, -1.6], [0.55, -0.5, -0.6], [-1, 0, 0.2], { h: "fist" });
        const la = computeAuraLookAt(hero.pos, hero.yaw, dSt.pos);
        N.headPose(la.hx, la.hy, 0);
        N.expr({ eye: 0.94, slant: 0.42, brow: -0.06, look: la.look });
        N.glow(mix(0.45, 2.0, punchU) * exp(-Math.max(0, ts - HIT_T) * 1.4));
      } else if (ts >= 4.45 && ts <= 5.05) {
        const coil = ss(4.45, 4.95, ts);
        poseAuraWalker(N, X, hero, ts, {
          crouchY: -1.45 * coil,
          lean: 0.36 * coil,
          lookTarget: dSt.pos,
          eye: 0.88,
          slant: 0.38,
          glow: 0.7 * coil,
          customArm0: true,
          customArm1: true,
        });
        X.arm(N, 0, [3.8, 0.4 * coil, -1.9 * coil], [0.2, -0.8, -0.5], [-1, 0, 0.2], { h: "fist" });
        X.arm(N, 1, [3.8, 0.3 * coil, -1.7 * coil], [0.2, -0.8, -0.5], [-1, 0, 0.2], { h: "fist" });
      } else if (ts >= LAND_T) {
        const landDt = ts - LAND_T;
        const crouch = (1 - ss(0.45, 1.25, landDt)) * ss(-0.02, 0.08, landDt);
        const rise = ss(0.55, 1.35, landDt);
        poseAuraWalker(N, X, hero, ts, {
          crouchY: -1.85 * crouch,
          lean: 0.44 * crouch - 0.04 * rise,
          twist: 0.18 * (1 - rise),
          feet: [[-1.35, 1.22, 1.05 * crouch + 0.35], [1.35, 1.22, -1.15 * crouch - 0.35]],
          lookTarget: rise > 0.45 ? [hero.pos[0] + 6, 15, hero.pos[2] + 18] : dSt.pos,
          eye: 0.78,
          slant: 0.28,
          glow: 1.15 * exp(-landDt * 1.4),
          customArm0: true,
          customArm1: true,
        });
        X.arm(
          N,
          0,
          [mix(3.2, 2.2, crouch), mix(-1.2, -2.6, crouch), mix(1.2, 2.4, crouch)],
          [0.1, -1.0, 0.2],
          [-1, 0, 0.1],
          { h: "fist" }
        );
        X.arm(
          N,
          1,
          [mix(3.3, 4.4, crouch), mix(-1.4, 0.6, crouch), mix(-0.4, -1.8, crouch)],
          [0.3, -0.8, -0.4],
          [-1, 0, 0.2],
          { h: "fist" }
        );
      } else {
        poseAuraWalker(N, X, hero, ts, {
          lookTarget: dSt.pos,
          eye: 0.78,
          slant: 0.28,
          extraLean: 0.06,
        });
      }

      // ---- 3. AURA-SCULPT TIMBER WOLF (Zero-Treadmill 1:1 displacement stride!)
      const wolfClipTime = wSt.walkBlend > 0.05 ? wSt.distTraveled / 14.0 : 0.18;
      wolf.pose({
        pos: wSt.pos,
        yaw: wSt.yaw,
        pitch: wSt.walkBlend > 0.05 ? -0.04 : 0.04,
        clip: wolfRun,
        time: wolfClipTime,
      });

      // ---- 4. COLOSSAL BOSS DRAGON (2.85x!) WITH STUNNED WING STAGGER ON IMPACT!
      // On impact (6.20..6.85s), wings stall/flare open in shock, then flap frantically (1.7x) to recover!
      const uHit = ts - HIT_T;
      let wingTime = ts * (dSt.climbRate > 1.5 ? 1.25 : 0.96);
      if (uHit > 0 && uHit < 0.70) {
        // Freeze-stagger wing beat near open flared pose right after taking the golden blast!
        wingTime = HIT_T * 0.96 + uHit * 0.15;
      } else if (uHit >= 0.70) {
        wingTime = HIT_T * 0.96 + 0.105 + (uHit - 0.70) * 1.65;
      }
      dragon.pose({
        pos: dSt.pos,
        yaw: dSt.yaw,
        pitch: dSt.pitch,
        roll: dSt.roll,
        clip: dragonFly,
        time: wingTime,
      });

      // ---- 5. EVALUATE AUDITED 6-BEAT 360° CAMERA
      const camState = director.evaluate(realT, st);
      const auraCam = toAuraCam(camState, V3, X);

      // ---- 6. DRAGON 3D VOLUMETRIC BLUE LIGHTNING BREATH + ELECTRIC CYAN LIGHTING!
      if (lightning.active) {
        lightningVfx.strike(realT, lightning.start, lightning.end, {
          progress: lightning.progress,
          intensity: lightning.intensity,
          thickness: lightning.mode === "clash" ? 0.85 : 0.72,
          jitter: lightning.mode === "clash" ? 2.4 : 3.2,
        });
        // Dramatic Electric Cyan-Blue PointLight illuminating the village, Hero & Wolf!
        const lx = mix(lightning.start[0], lightning.end[0], 0.65);
        const ly = mix(lightning.start[1], lightning.end[1], 0.65);
        const lz = mix(lightning.start[2], lightning.end[2], 0.65);
        G.uPL.value.set(lx, ly + 2, lz, 44 * lightning.intensity);
        G.uPLc.value.set(0.32, 0.95, 2.0);
        // Blinding blue mouth charge flare + blue electric sparks exploding at strike point!
        flare(2, lightning.start, 16 * lightning.intensity, 0.95 * lightning.intensity, [0.45, 1.3, 2.4]);
        E.sp3.set({
          Kind: 0,
          T: ts,
          S: lightning.mode === "strafe" ? 2.12 : 5.35,
          E: lightning.mode === "strafe" ? 3.38 : HIT_T,
          C: lightning.end,
          Box: [2.4, 1.6, 2.4],
          V: [0, 12, 0],
          Vr: [24, 18, 24],
          Life: 0.42,
          Sz: 0.13,
          Str: 0.045,
          G: [0, -18, 0],
          Drag: 1.1,
          Col: [0.8, 2.2, 4.2],
          Col2: [0.25, 0.95, 3.2],
        });
      } else {
        lightningVfx.hide();
        // Warm storybook street-lantern fill illuminating Hero & Wolf cleanly when not lit by lightning/blast!
        if (ts < HIT_T || ts > HIT_T + 1.4) {
          const fillZ = realT >= 3.45 && realT < 5.0 ? hero.pos[2] - 8.5 : hero.pos[2] + 9.0;
          G.uPL.value.set(hero.pos[0] + 3.0, hero.pos[1] + 13.5, fillZ, 9.5);
          G.uPLc.value.set(1.22, 0.92, 0.62);
        }
      }

      // ---- 7. HERO PURE GOLDEN-YELLOW AURA CHARGE & SHOCKWAVE IMPACT (ZERO FIRE / ZERO BLACK SMOKE!)
      // (A) Beat 4: Golden Aura charging on Hero's leaping fist opposing the Blue Lightning!
      if (ts >= 5.10 && ts < HIT_T + 0.08) {
        const ch = ss(5.10, HIT_T, ts);
        const palm = X.world(N.arm[0].hand, [0, -0.6, 0.4]);
        flare(0, palm, mix(2.2, 9.5, ch), 0.35 + 0.7 * ch, [2.1, 1.65, 0.45]);
        E.sp.set({
          Kind: 0,
          T: ts,
          S: 5.10,
          E: HIT_T,
          C: palm.toArray(),
          Box: [1.8, 1.8, 1.8],
          V: [0, 2.5, 4],
          Vr: [14, 14, 14],
          Life: 0.48,
          Sz: 0.11,
          Str: 0.035,
          G: [0, -4, 0],
          Drag: 1.1,
          Col: [3.8, 2.8, 0.65],
          Col2: [2.6, 1.7, 0.25],
        });
      }

      // (B) Beat 5 (`HIT_T = 6.20s`): PURE GOLDEN-YELLOW AURA SHOCKWAVE SHATTERING THE BLUE LIGHTNING & BLASTING DRAGON!
      if (uHit >= 0) {
        const P = V3(clashPos[0], clashPos[1], clashPos[2]);
        G.uPL.value.set(P.x, P.y, P.z, 52 * exp(-uHit * 2.0));
        G.uPLc.value.set(1.75, 1.25, 0.35);
        // Blinding twin pure golden star flares!
        flare(0, P, mix(32, 9, cl(uHit * 2.6)), 1.55 * exp(-uHit * 2.8), [2.2, 1.75, 0.55]);
        flare(1, P, mix(18, 42, cl(uHit * 1.8)), 0.72 * exp(-uHit * 3.4), [1.9, 1.35, 0.30]);
        // 4 concentric tilted GOLDEN-YELLOW 3D shockwave rings blasting through the canyon!
        for (let i = 0; i < 4; i++) {
          const r = (uHit - 0.055 * i) / 1.05;
          if (r > 0 && r < 1) {
            const tilt = i === 1 ? [0.45, 0.25, 0] : i === 2 ? [-0.35, 0.5, 0.2] : null;
            rg(i, P.toArray(), mix(2.2, 38, eo(r)), 1.35 * (1 - r), tilt, [2.15, 1.65, 0.42]);
          }
        }
        // 900 High-Velocity PURE GOLDEN-YELLOW Energy Streaks blasting outward!
        E.sp.set({
          Kind: 0,
          T: ts,
          S: HIT_T - 0.01,
          E: HIT_T + 0.09,
          Once: 1,
          C: P.toArray(),
          Box: [1.8, 1.8, 1.8],
          V: [0, 10, -14],
          Vr: [44, 34, 44],
          Life: 2.1,
          Sz: 0.16,
          Str: 0.055,
          G: [0, -14, 0],
          Drag: 0.65,
          Col: [4.0, 3.0, 0.75],
          Col2: [2.8, 1.8, 0.25],
        });
        // 550 Blazing Golden Shock Sparks streaming DIRECTLY off the knocked-back Colossal Dragon's tumbling body!
        if (uHit < 1.85) {
          E.sp2.set({
            Kind: 0,
            T: ts,
            S: HIT_T + 0.02,
            E: HIT_T + 1.45,
            C: dSt.pos,
            Box: [10.0, 7.0, 10.0],
            V: [0, 4, -8],
            Vr: [22, 18, 22],
            Life: 0.75,
            Sz: 0.14,
            Str: 0.04,
            G: [0, -12, 0],
            Drag: 1.0,
            Col: [3.8, 2.8, 0.70],
            Col2: [2.4, 1.4, 0.22],
          });
        }
        // Warm sunlit-gold shockwave ground dust ring (ZERO dark smoke!)
        E.du.set({
          Kind: 1,
          T: ts,
          S: HIT_T + 0.06,
          E: HIT_T + 0.18,
          Once: 1,
          C: [P.x, 1.2, P.z],
          Box: [7.0, 0.8, 7.0],
          V: [0, 3.8, 0],
          Vr: [40, 4.5, 40],
          Life: 1.9,
          Sz: 3.2,
          Grow: 2.4,
          Drag: 2.0,
          Col: [1.15, 0.88, 0.42],
          Den: 0.10,
          G: [0, -1, 0],
        });
      }

      // (C) Physical Superhero Landing Golden Dust Burst at `LAND_T = 7.45s`!
      if (ts >= LAND_T - 0.02) {
        X.land(ts, LAND_T, [-0.4, 0, -80.0], 1.35, [0.95, 0.72, 0.38]);
      }

      // (D) Delicate subtle atmospheric breeze leaves ONLY (`10` tiny distant leaves instead of 80!)
      X.leaf(ts, [hero.pos[0], hero.pos[1] + 15, hero.pos[2] - 8], [58, 30, 52], {
        n: 10,
        Sz: 0.44,
        W: 0.28,
        b: { n: 6, Sz: 0.30, W: 0.20 },
      });

      return auraCam;
    },
  });

  // 100% CLEAN PURE CINEMA — ZERO text overlays, ZERO 2D stickers!
  return { shots: X.S, enter() {}, overlay: null };
}
