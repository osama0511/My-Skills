// audit_cinema.mjs — Zero-GPU Pre-Render Mathematical Compliance Gate for Aura Cinema Films (< 50ms!)
// Enforces V7.1 felt-brick-diorama-lab Cinema Standards BEFORE spending a single second on GPU rendering:
//   1. STILL <= 6.0% (no static screensaver frames)
//   2. Every beat median PACE >= 10 px/f
//   3. 100% Clean Cuts (|Δθ| >= 22° or focal ratio >= 1.30x)
//   4. 360° Compass Coverage (>= 4 distinct directions)
//   5. Zero Obstacles / Cottages / Flagpoles blocking sightline or clipping lens
//   6. Zero-Treadmill Proof: Real World Travel Distance of Hero, Wolf & Dragon!
import { runCameraAudit } from "./cinema_camera.js";
import { DURATION, buildVillageObstacles, evaluateWorldState, createCinemaDemoDirector } from "./cinema_demo_plan.js";

const obstacles = buildVillageObstacles();
const director = createCinemaDemoDirector();

const report = runCameraAudit(
  (t) => {
    const st = evaluateWorldState(t);
    const camState = director.evaluate(t, st);
    return {
      camState,
      actors: {
        hero: st.hero.pos,
        wolf: st.wolf.pos,
        dragon: st.dragon.pos,
      },
    };
  },
  {
    duration: DURATION,
    fps: 24,
    height: 1920,
    obstacleRegistry: obstacles,
    minCompass: 5,
    minMedianPx: 10.0,
  }
);

console.log(JSON.stringify(report, null, 2));
console.log("\nTransition Audio Markers:", JSON.stringify(director.getTransitionAudioMarkers(), null, 2));
if (!report.passed) {
  console.error("\n[PREFLIGHT AUDIT FAILED] Fix camera/sightline/pacing violations before rendering!");
  process.exit(1);
}
console.log("\n[PREFLIGHT AUDIT PASSED] 100% Cinema V7.1 Compliant!");
