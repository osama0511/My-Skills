// audit_3d_raycast.mjs — Zero-GPU 3D OBB/Cylinder Preflight Occlusion Gate & Cross-World Vertical Leak Detector
// Catches camera-inside-solid, actor-inside-solid, 3D ray-OBB sightline occlusion, and cross-world vertical leaks
// (`vault.yMax > -10` while `arena` is visible) in < 250 ms BEFORE burning a single GPU frame!
// Exits `1` on ANY violation with exact timestamp, collider name, penetration depth, and suggested fix.

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { performance } from "perf_hooks";
import { DURATION, T, VAULT_Y, evaluateWorldState, createForbiddenDirector } from "./forbidden_plan.js";
import { createWorldColliderRegistry, isForbiddenInVault } from "./world_colliders.mjs";

const { sin, max, min, abs, hypot } = Math;
const toArr = (v) => (Array.isArray(v) ? v : [v.x, v.y, v.z]);

// ============================================================================
// 1. SUGGESTED FIX GENERATOR (ACTIONABLE FILE:LINE REMEDIATION)
// ============================================================================

export function buildSuggestedFix(type, collider, extra = {}) {
  const id = collider?.id || "unknown";
  const cat = collider?.category || "";
  if (type === "cross_world_leak") {
    if (cat === "vault_wall") {
      return `Cap Vault monolith wall height in aura/vault_world.js:40 to h <= 90 (yTop = VAULT_Y + 0.95*h <= -19.5 < -10; currently h=${collider.meta?.h}, yMax=${extra.yMaxExact}).`;
    }
    if (cat === "vault_pillar") {
      return `Cap Vault inner pillar height in aura/vault_world.js:46 to ih <= 90 (yTop = VAULT_Y + ih <= -15.0 < -10; currently ih=${collider.meta?.ih}, yMax=${extra.yMaxExact}).`;
    }
    return `Lower ${id} ceiling below y = -10 (currently yMax=${extra.yMaxExact}) or hide vault world when arena is visible.`;
  }
  if (type === "camera_inside_solid") {
    if (cat === "vault_wall") {
      return `Cap ${id} height h <= 90 in aura/vault_world.js:40 so subterranean monolith cannot reach Arena elevation (cam y=${extra.camPos?.[1]?.toFixed(1)}), or keep camera radius < 70u.`;
    }
    if (cat === "vault_pillar") {
      return `Exclude ${id} from South (+Z) viewing arc in aura/vault_world.js:44 using !(sin(a) > 0.25), or offset camera by >= ${(extra.penetration + 2).toFixed(1)}u.`;
    }
    return `Offset camera path in ${extra.beatId || "beat"} away from ${id} by >= ${(extra.penetration + 1.5).toFixed(1)}u.`;
  }
  if (type === "actor_inside_solid") {
    if (cat === "vault_wall") {
      return `Cap ${id} height h <= 90 in aura/vault_world.js:40 so subterranean monolith cannot swallow ${extra.actorId} at Arena floor y=0 (penetration=${extra.penetration?.toFixed(2)}u).`;
    }
    return `Reposition actor ${extra.actorId} away from ${id} by >= ${(extra.penetration + 1.5).toFixed(1)}u.`;
  }
  if (type === "sightline_occlusion") {
    if (cat === "vault_wall") {
      return `Cap ${id} height h <= 90 in aura/vault_world.js:40 to clear Arena sightline to ${extra.subjectId}.`;
    }
    if (cat === "vault_pillar") {
      return `Remove ${id} from South (+Z) viewing arc in aura/vault_world.js:44 (!(sin(a) > 0.25)) to clear sightline to ${extra.subjectId}.`;
    }
    return `Adjust camera angle or move ${id} out of line-of-sight between camera and ${extra.subjectId} (blocked at u=${extra.u?.toFixed(2)}).`;
  }
  return `Inspect collider ${id} and separate colliding geometry.`;
}

// ============================================================================
// 2. FORBIDDEN BEAST SCENE ACTOR & FOCAL SUBJECT EXTRACTOR
// ============================================================================

export function extractForbiddenFrameEntities(t, st, camState) {
  const inVault = isForbiddenInVault(t);
  const isRoarFlash = t >= T.BOLT_RIDE_END && t < 60.15;
  const actors = [];
  const sightlineTargets = [];

  // 1. Hero Boy
  if (!inVault) {
    const hp = st.hero.pos;
    actors.push({ id: "hero", center: [hp[0], hp[1] + 6.5, hp[2]], radius: 2.0 });
  }

  // 2. Rival + Colossal Lightning Dragon
  if ((t >= T.TRIAL_END && t < T.MOCKER2_END) || (t >= T.DARK_ARM_END && t < T.FACE_END)) {
    const rp = st.rivalPos;
    actors.push({ id: "rival", center: [rp[0], rp[1] + 6.5, rp[2]], radius: 2.0 });
    const dp = st.lDragon.pos;
    actors.push({ id: "lightning_dragon", center: [dp[0], dp[1] + 14.0, dp[2]], radius: 4.5 });
  }

  // 3. Trial Beasts (B2 - B5)
  if (t >= T.HOOK_END && t < T.SPLIT_END) {
    actors.push(
      { id: "trial_wolf", center: [-54, 4.0, -20], radius: 2.5 },
      { id: "trial_lion", center: [54, 4.0, -14], radius: 2.5 },
      { id: "trial_bear", center: [-58, 4.5, 36], radius: 2.8 },
      { id: "trial_eagle", center: [58, 12.0 + 2.2 * sin(t * 2.5), 32], radius: 2.2 },
      { id: "trial_fire_dragon", center: [-6, 6.0, -56], radius: 3.2 }
    );
  }

  // 4. Two Mockers (B4 - B6)
  if (t >= T.RIVAL_END && t < T.SPLIT_END) {
    actors.push(
      { id: "mocker1", center: [-22, 6.5, 26], radius: 2.0 },
      { id: "mocker2", center: [22, 6.5, 28], radius: 2.0 }
    );
  }

  // 5. Beat 7: 4 Open-Mouthed Fire Dragons standing side by side (`aura/film_forbidden_beast.js:385-415`)
  if (t >= T.SPLIT_END && t < T.EXTINGUISH_END) {
    const xs = [28, 44, 60, 76];
    for (let i = 0; i < xs.length; i++) {
      actors.push({ id: `fire_dragon_${i + 1}`, center: [xs[i], 6.0, -34], radius: 3.2 });
    }
  }

  // 6. Beat 8: Elder King seated on Grand Royal Throne (`aura/film_forbidden_beast.js:440-445`)
  if (t >= T.EXTINGUISH_END && t < T.KING_END) {
    actors.push({ id: "elderKing", center: [0, 31.0, -114.2], radius: 2.4, supportTag: "elderKing" });
  }

  // 7. Monster King in Underground Vault (`aura/film_forbidden_beast.js:465-470`)
  if (inVault) {
    actors.push({ id: "monsterKing", center: [0, VAULT_Y + 36.0, -19.5], radius: 4.5, supportTag: "monsterKing" });
  }

  // 8. Beat 15B: All terrified beasts cowering on solid Arena slabs (`aura/film_forbidden_beast.js:526-532`)
  if (t >= T.FACE_END && t < T.SCARED_END + 0.5) {
    actors.push(
      { id: "scared_wolf", center: [-56, 3.5, -8], radius: 2.2 },
      { id: "scared_bear", center: [-34, 3.8, -24], radius: 2.5 },
      { id: "scared_lion", center: [34, 3.8, -20], radius: 2.4 },
      { id: "scared_fire_dragon", center: [58, 5.0, -12], radius: 3.2 }
    );
  }

  // ---- Per-Beat Critical Focal Sightline Subjects ----
  const beatId = camState.beatId;
  const h = st.hero.pos;
  const dp = st.lDragon.pos;
  switch (beatId) {
    case "b1_hook":
    case "b4_humiliation":
    case "b10_dark_arm_sit":
    case "b11b_ride_lightning":
    case "b12_absorb_hand":
    case "b13_counter_05x":
    case "b15a_hero_face":
      sightlineTargets.push({ id: "hero", pos: [h[0], h[1] + 10.5, h[2]] });
      break;
    case "b3_rival_dragon":
      sightlineTargets.push({ id: "rival", pos: [st.rivalPos[0], 10.0, st.rivalPos[2]] });
      sightlineTargets.push({ id: "lightning_dragon", pos: [dp[0], dp[1] + 14.0, dp[2]] });
      break;
    case "b5a_mocker1":
      sightlineTargets.push({ id: "mocker1", pos: [-22, 10.2, 26] });
      break;
    case "b5b_mocker2":
      sightlineTargets.push({ id: "mocker2", pos: [22, 10.3, 28] });
      break;
    case "b7_dragons_extinguish":
      for (const [idx, x] of [28, 44, 60, 76].entries()) {
        sightlineTargets.push({ id: `fire_dragon_${idx + 1}`, pos: [x, 8.8, -28] });
      }
      break;
    case "b8_elder_king":
      sightlineTargets.push({ id: "elderKing", pos: [0, 35.5, -114], supportTag: "elderKing" });
      break;
    case "b9_vault_pact":
      sightlineTargets.push({ id: "monsterKing", pos: [0, VAULT_Y + 42.0, -19.5], supportTag: "monsterKing" });
      break;
    case "b11a_sky_dragon_face":
      sightlineTargets.push({ id: "lightning_dragon_head", pos: [dp[0], dp[1] + 31.0, dp[2] + 18.0] });
      break;
    case "b11c_roar_and_face":
      if (isRoarFlash) {
        sightlineTargets.push({ id: "monsterKing", pos: [0, VAULT_Y + 46.0, -19.5], supportTag: "monsterKing" });
      } else {
        sightlineTargets.push({ id: "hero", pos: [h[0], 11.2, h[2]] });
      }
      break;
    case "b14_graze_kneel":
      sightlineTargets.push({ id: "lightning_dragon", pos: [dp[0], dp[1] + 10.0, dp[2]] });
      break;
    case "b15b_beasts_scared":
      sightlineTargets.push({ id: "scared_bear", pos: [-34, 4.5, -24] });
      sightlineTargets.push({ id: "scared_lion", pos: [34, 4.5, -20] });
      sightlineTargets.push({ id: "scared_fire_dragon", pos: [58, 6.0, -12] });
      break;
    case "b16_dive_throne":
      if (t >= T.SCARED_END + 0.9) {
        sightlineTargets.push({ id: "monsterKing", pos: [0, VAULT_Y + 40.0, -19.5], supportTag: "monsterKing" });
      } else {
        sightlineTargets.push({ id: "chasm_target", pos: toArr(camState.target) });
      }
      break;
    default:
      sightlineTargets.push({ id: "camera_target", pos: toArr(camState.target) });
      break;
  }

  return { actors, sightlineTargets };
}

// ============================================================================
// 3. GENERIC ZERO-GPU 3D PREFLIGHT AUDITOR
// ============================================================================

export function run3DAudit({
  registry,
  evaluateFrame,
  duration = DURATION,
  fps = 30,
  camRadius = 1.2,
  maxAllowedVaultY = -10.0,
  sightlineInflate = 0.0,
  maxRawSamples = 30,
} = {}) {
  const tStart = performance.now();
  const totalFrames = Math.round(duration * fps);

  const counts = {
    crossWorldLeaks: 0,
    cameraInsideSolid: 0,
    actorInsideSolid: 0,
    sightlineOcclusion: 0,
  };

  // Deduplicated incident map: key -> aggregated incident summary
  const incidentMap = new Map();
  const rawSamples = [];

  const recordViolation = (v) => {
    counts[v.bucket]++;
    if (rawSamples.length < maxRawSamples) rawSamples.push(v);

    const key = `${v.type}|${v.colliderId}|${v.subjectId || ""}|${v.beatId || ""}`;
    const prev = incidentMap.get(key);
    if (!prev) {
      incidentMap.set(key, {
        type: v.type,
        colliderId: v.colliderId,
        colliderWorld: v.colliderWorld,
        colliderCategory: v.colliderCategory,
        subjectId: v.subjectId || null,
        beatId: v.beatId || null,
        startSec: v.t,
        endSec: v.t,
        startFrame: v.frame,
        endFrame: v.frame,
        frameCount: 1,
        maxPenetration: v.penetration,
        yTopNominal: v.yTopNominal ?? null,
        yMaxExact: v.yMaxExact ?? null,
        suggestedFix: v.suggestedFix,
      });
    } else {
      prev.endSec = v.t;
      prev.endFrame = v.frame;
      prev.frameCount++;
      if (v.penetration > prev.maxPenetration) prev.maxPenetration = v.penetration;
    }
  };

  // Check cross-world leaks once per unique collider across all frames where both worlds are visible
  const leakSeen = new Map();

  for (let f = 0; f < totalFrames; f++) {
    const t = +(f / fps).toFixed(4);
    const frame = evaluateFrame(t, f);
    const camPos = toArr(frame.camState.pos);
    const beatId = frame.camState.beatId || "unknown";
    const worldState = frame.worldState || null;

    // 1. Cross-World Vertical Leak Check (`vault.yMax > maxAllowedVaultY` while `arena` is visible!)
    const leaks = registry.findCrossWorldLeaks(t, worldState, { maxAllowedVaultY });
    for (let i = 0; i < leaks.length; i++) {
      const lk = leaks[i];
      const cid = lk.collider.id;
      const rec = leakSeen.get(cid);
      if (!rec) {
        leakSeen.set(cid, {
          type: "cross_world_leak",
          colliderId: cid,
          colliderWorld: lk.collider.world,
          colliderCategory: lk.collider.category,
          subjectId: "arena_world_floor_y0",
          beatId,
          startSec: t,
          endSec: t,
          startFrame: f,
          endFrame: f,
          frameCount: 1,
          maxPenetration: lk.breachAboveLimit,
          yTopNominal: lk.yTopNominal,
          yMaxExact: lk.yMaxExact,
          protrusionAboveArenaFloor: lk.protrusionAboveArenaFloor,
          suggestedFix: buildSuggestedFix("cross_world_leak", lk.collider, lk),
        });
        counts.crossWorldLeaks++;
      } else {
        rec.endSec = t;
        rec.endFrame = f;
        rec.frameCount++;
      }
    }

    // 2. 3D Camera-Inside-Solid / Near-Clip Check
    const camHits = registry.querySphere(camPos, camRadius, t, worldState);
    for (let i = 0; i < camHits.length; i++) {
      const h = camHits[i];
      recordViolation({
        bucket: "cameraInsideSolid",
        type: "camera_inside_solid",
        frame: f,
        t,
        beatId,
        colliderId: h.collider.id,
        colliderWorld: h.collider.world,
        colliderCategory: h.collider.category,
        subjectId: "camera",
        insideCenter: h.insideCenter,
        penetration: +h.penetration.toFixed(3),
        centerDepth: +h.centerDepth.toFixed(3),
        suggestedFix: buildSuggestedFix("camera_inside_solid", h.collider, {
          beatId,
          camPos,
          penetration: h.penetration,
        }),
      });
    }

    // 3. 3D Actor-Inside-Solid Check
    const actors = frame.actors || [];
    for (let a = 0; a < actors.length; a++) {
      const act = actors[a];
      const actHits = registry.querySphere(act.center, act.radius, t, worldState, {
        ignoreSupportFor: act.supportTag || null,
      });
      for (let i = 0; i < actHits.length; i++) {
        const h = actHits[i];
        recordViolation({
          bucket: "actorInsideSolid",
          type: "actor_inside_solid",
          frame: f,
          t,
          beatId,
          colliderId: h.collider.id,
          colliderWorld: h.collider.world,
          colliderCategory: h.collider.category,
          subjectId: act.id,
          insideCenter: h.insideCenter,
          penetration: +h.penetration.toFixed(3),
          centerDepth: +h.centerDepth.toFixed(3),
          suggestedFix: buildSuggestedFix("actor_inside_solid", h.collider, {
            beatId,
            actorId: act.id,
            penetration: h.penetration,
          }),
        });
      }
    }

    // 4. 3D Ray-OBB / Ray-Cylinder Sightline Occlusion Check
    const targets = frame.sightlineTargets || [];
    for (let s = 0; s < targets.length; s++) {
      const tgt = targets[s];
      const segHits = registry.querySegment(camPos, tgt.pos, t, worldState, {
        uMin: 0.015,
        uMax: 0.96,
        inflate: sightlineInflate,
        ignoreSupportFor: tgt.supportTag || null,
      });
      for (let i = 0; i < segHits.length; i++) {
        const h = segHits[i];
        recordViolation({
          bucket: "sightlineOcclusion",
          type: "sightline_occlusion",
          frame: f,
          t,
          beatId,
          colliderId: h.collider.id,
          colliderWorld: h.collider.world,
          colliderCategory: h.collider.category,
          subjectId: tgt.id,
          u: +h.u.toFixed(3),
          penetration: +h.thickness.toFixed(3),
          suggestedFix: buildSuggestedFix("sightline_occlusion", h.collider, {
            beatId,
            subjectId: tgt.id,
            u: h.u,
          }),
        });
      }
    }
  }

  const leakIncidents = [...leakSeen.values()];
  const geometryIncidents = [...incidentMap.values()];
  const allIncidents = [...leakIncidents, ...geometryIncidents];
  const totalViolations =
    counts.crossWorldLeaks +
    counts.cameraInsideSolid +
    counts.actorInsideSolid +
    counts.sightlineOcclusion;

  const elapsedMs = +(performance.now() - tStart).toFixed(2);

  return {
    passed: totalViolations === 0,
    elapsedMs,
    duration,
    fps,
    framesEvaluated: totalFrames,
    colliderStats: registry.getStats(),
    counts: {
      ...counts,
      uniqueIncidents: allIncidents.length,
      totalViolations,
    },
    crossWorldLeakIncidents: leakIncidents,
    geometryIncidents,
    rawSampleViolations: rawSamples,
  };
}

// ============================================================================
// 4. FORBIDDEN BEAST PRESET RUNNER & DIRECTOR VFX/CUT MANIFEST GENERATOR
// ============================================================================

export function auditForbiddenBeast({
  vaultVersion = "v2",
  vaultWallMaxH = Infinity,
  vaultPillarMaxH = Infinity,
  fps = 30,
  camRadius = 1.2,
  maxAllowedVaultY = -10.0,
} = {}) {
  const director = createForbiddenDirector();
  const registry = createWorldColliderRegistry({
    vaultVersion,
    vaultWallMaxH,
    vaultPillarMaxH,
  });

  const report = run3DAudit({
    registry,
    duration: DURATION,
    fps,
    camRadius,
    maxAllowedVaultY,
    evaluateFrame: (t) => {
      const st = evaluateWorldState(t);
      const camState = director.evaluate(t, st);
      const { actors, sightlineTargets } = extractForbiddenFrameEntities(t, st, camState);
      return { camState, worldState: st, actors, sightlineTargets };
    },
  });

  return {
    config: { vaultVersion, vaultWallMaxH, vaultPillarMaxH, fps, camRadius, maxAllowedVaultY },
    ...report,
  };
}

/**
 * Auto-generates the Director VFX/Cut JSON manifest for `check_v2.mjs` directly from `forbidden_plan.js`!
 */
export function generateForbiddenManifest() {
  const director = createForbiddenDirector();
  const beatCuts = director.beats.slice(1).map((b, idx) => ({
    t: b.start,
    from: director.beats[idx].id,
    to: b.id,
  }));

  return {
    schemaVersion: "10wh-pr03-manifest-v1",
    film: "forbidden_beast",
    duration: DURATION,
    expectedFps: 30,
    beatCuts,
    subBeatCuts: [
      { t: 60.15, beatId: "b11c_roar_and_face", label: "vault_roar_to_hero_awakening_face" },
      { t: 69.75, beatId: "b14_graze_kneel", label: "sky_graze_to_arena_dragon_kneel" },
    ],
    inkFrames: [
      {
        start: 65.06,
        end: 65.16,
        beatId: "b13_counter_05x",
        label: "rule27_bw_impact_ink_frames",
        exemptBlackout: true,
        exemptJumps: true,
        exemptPops: true,
      },
    ],
    plannedFades: [],
    vfxWindows: [
      {
        start: 22.60,
        end: 25.80,
        beatId: "b6_aerial_split",
        type: "quake_and_pit_eyes",
        exemptJumps: true,
        exemptPops: true,
        exemptBlackout: false,
      },
      {
        start: 53.80,
        end: 58.68,
        beatId: "b11b_ride_lightning",
        type: "lightning_bolt_launch_and_jitter",
        exemptJumps: true,
        exemptPops: true,
        exemptBlackout: false,
      },
      {
        start: 79.55,
        end: 80.15,
        beatId: "b16_dive_throne",
        type: "underground_chasm_dive_transit",
        exemptJumps: true,
        exemptPops: false,
        exemptBlackout: true,
      },
    ],
  };
}

// ============================================================================
// 5. CLI ENTRYPOINT
// ============================================================================

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const getArg = (flag, def = null) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : def;
  };
  const hasFlag = (flag) => args.includes(flag);

  const vaultVersion = getArg("--vault-version", "v2");
  const vaultMaxHArg = getArg("--vault-max-h", null);
  const vaultWallMaxH = getArg("--vault-wall-max-h", vaultMaxHArg ?? "88");
  const vaultPillarMaxH = getArg("--vault-pillar-max-h", vaultMaxHArg ?? "84");
  const emitManifest = getArg("--emit-manifest", null);
  const asJson = hasFlag("--json");

  if (emitManifest) {
    const mf = generateForbiddenManifest();
    fs.writeFileSync(emitManifest, JSON.stringify(mf, null, 2));
    if (!asJson) console.log(`Manifest emitted: ${emitManifest}`);
  }

  const report = auditForbiddenBeast({
    vaultVersion,
    vaultWallMaxH: vaultWallMaxH !== null ? Number(vaultWallMaxH) : Infinity,
    vaultPillarMaxH: vaultPillarMaxH !== null ? Number(vaultPillarMaxH) : Infinity,
  });

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`=== 3D BVH/OBB PREFLIGHT OCCLUSION GATE (vault=${vaultVersion}, wallMaxH=${report.config.vaultWallMaxH}, pillarMaxH=${report.config.vaultPillarMaxH}) ===`);
    console.log(
      `Evaluated ${report.framesEvaluated} frames (${report.duration}s @ ${report.fps}fps) against ${report.colliderStats.total} 3D colliders in ${report.elapsedMs} ms`
    );
    console.log(
      `Violations: crossWorldLeaks=${report.counts.crossWorldLeaks}, cameraInsideSolid=${report.counts.cameraInsideSolid}, actorInsideSolid=${report.counts.actorInsideSolid}, sightlineOcclusion=${report.counts.sightlineOcclusion} (uniqueIncidents=${report.counts.uniqueIncidents})`
    );
    for (const inc of report.crossWorldLeakIncidents) {
      console.log(
        `  [CROSS-WORLD LEAK] ${inc.colliderId} | t=${inc.startSec.toFixed(2)}..${inc.endSec.toFixed(2)}s | yTop=${inc.yTopNominal} (OBB yMax=${inc.yMaxExact}, +${inc.protrusionAboveArenaFloor}u above Arena floor) | FIX: ${inc.suggestedFix}`
      );
    }
    for (const inc of report.geometryIncidents) {
      console.log(
        `  [${inc.type.toUpperCase()}] ${inc.colliderId} vs ${inc.subjectId} | beat=${inc.beatId} | t=${inc.startSec.toFixed(2)}..${inc.endSec.toFixed(2)}s (${inc.frameCount}f) | maxPen=${inc.maxPenetration}u | FIX: ${inc.suggestedFix}`
      );
    }
    console.log(report.passed ? "\nRESULT: PASS (EXIT 0)" : "\nRESULT: FAIL (EXIT 1) — BLOCKED BEFORE GPU RENDER!");
  }

  process.exit(report.passed ? 0 : 1);
}
