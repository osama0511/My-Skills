/**
 * worldContract.js — Exact Shared 360° Spatial Contract for `v63-360-avenue` (ERR-53 Real-World Scale!)
 *
 * Calibrated to true 1:1 Pixar/Laika architectural proportions (`1u ≈ 0.95m`):
 *   - Hero Youth Puppet (`scale = 0.58`): height ≈ 1.62u (eyeY = sidewalk + 1.08u)
 *   - Elder Balcony Puppet (`scale = 0.64`): height ≈ 1.84u (eyeY = balcony + 1.24u)
 *   - Handcrafted Vintage Cars (`carScale = 1.26`): length = 4.86u, width = 2.28u, roof = 2.09u (1.29× taller than Hero!)
 *   - Seated Car Drivers (`0.45 * 1.26 = 0.57` world-scale — matches walking pedestrians 1:1!)
 *   - Dual Grand Marble Sidewalks: 4.60u wide (`2.84× Hero height`, `7.2× shoulder width`!)
 *   - Ground Floor Height: 4.66u -> 2nd-Floor Balcony strictly at y = 4.90u (`3.02× Hero height`!)
 *   - Shop Doorways: 3.10u tall (`1.91× Hero height`!) • 3-Story Townhouses: ~15.3u tall (`9.4× Hero height`!)
 *
 * Compass Convention (Standard Three.js Right-Handed Y-Up):
 *   NORTH = -Z  (yaw = Math.PI)
 *   SOUTH = +Z  (yaw = 0)
 *   EAST  = +X  (yaw = +Math.PI / 2)
 *   WEST  = -X  (yaw = -Math.PI / 2)
 */

export const WORLD = {
  // Total 360-degree Avenue Span (closed at BOTH North z=-64 and South z=+62!)
  Z_MIN: -66,
  Z_MAX:  64,

  // Real-World Miniature Scale Constants (ERR-53 Compliant!)
  PUPPET_HERO_SCALE: 0.58,    // Youth height ≈ 1.62u
  PUPPET_ELDER_SCALE: 0.64,   // Elder height ≈ 1.84u
  CAR_SCALE: 1.26,            // Car L=4.86u, W=2.28u, Roof=2.09u (taller than Hero!)

  // Roadway & Dual Grand Marble Sidewalks
  ROAD_Y: 0.0,
  ROAD_HALF_W: 5.60,          // x in [-5.60, +5.60] -> 11.20u wide 2-lane avenue
  SIDEWALK_Y: 0.24,           // Raised veined travertine marble sidewalks on BOTH East & West
  SIDEWALK_INNER_X: 5.60,
  SIDEWALK_OUTER_X: 10.20,    // 4.60u wide sidewalks! Building facades sit cleanly at x = ±10.20
  LAMP_X: 6.12,               // Curbside charcoal-bronze streetlamps

  // Traffic Lanes (Zero-Collision Dedicated Lanes — 3.32u side clearance between 2.28u cars!)
  LANE_SOUTH_X: -2.80,        // West lane: cars drive SOUTH (+Z, yaw = 0) — hosts Crimson Hero Car!
  LANE_NORTH_X:  2.80,        // East lane: oncoming cars drive NORTH (-Z, yaw = Math.PI)

  // Hero Pedestrian Path (Right / East Sidewalk, walking NORTH along -Z!)
  // Timed so Hero walks right past Hero Balcony (z = -2.0) at t = 6.2..7.6s!
  HERO_WALK_X: 7.95,
  HERO_WALK_Y: 0.24,
  HERO_Z_START: 11.8,
  HERO_Z_END:  -11.4,

  // Opposite Sidewalk Strollers (West Sidewalk)
  WEST_WALK_X: -7.95,

  // Exact 2nd-Floor Sculpted Balcony Anchors (floor strictly at y = 4.90 = 3.02× HeroH, front railing at x = ±8.80, top y = 5.72)
  BALCONIES: {
    heroEast:  { x:  9.42, y: 4.90, z:  -2.0, facingYaw: -Math.PI * 0.52, side: 'E', buildingZ:  -2.0 },
    westMid:   { x: -9.42, y: 4.90, z:   5.0, facingYaw:  Math.PI * 0.48, side: 'W', buildingZ:   5.0 },
    eastSouth: { x:  9.42, y: 4.90, z:  12.0, facingYaw: -Math.PI * 0.50, side: 'E', buildingZ:  12.0 },
    westNorth: { x: -9.42, y: 4.90, z: -13.0, facingYaw:  Math.PI * 0.50, side: 'W', buildingZ: -13.0 },
  },

  // Showcase Timing Contract (Fast Viral Default: 8.5s @ 1.42s mean beat — 13.0s cinematic opt-in!)
  FPS: 60,
  TOTAL_DURATION: 8.5,
  BEATS: {
    followNorth: { start: 0.00, end: 1.45 },
    eastProfile: { start: 1.45, end: 2.80 },
    southFace:   { start: 2.80, end: 4.15 },
    balconyLife: { start: 4.15, end: 5.50 },
    carZoom:     { start: 5.50, end: 6.85 },
    bumperCam:   { start: 6.85, end: 8.50 },
  },
};
