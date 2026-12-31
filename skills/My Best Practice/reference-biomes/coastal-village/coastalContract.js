/**
 * coastalContract.js — Reference Spatial Layout & Elevation Constants for Mediterranean Coastal Harbor Biome
 *
 * ⚠️ OPTIONAL REFERENCE ONLY: Reuse when building a Mediterranean coastal village / harbor town.
 * DO NOT import into unrelated biomes (Desert, Snow Mountain, Canyon, Sci-Fi, etc.)!
 */

export const WORLD = {
  // Architectural Proportions (1u ≈ 0.95m real-world miniature scale)
  DOOR_HEIGHT: 3.25,
  BALCONY_Y: 5.35,
  SIDEWALK_W: 4.60,
  BUILDING_H: 14.2,

  // Elevation Planes (strict zero-clip ocean clearance: PIER_Y - OCEAN_Y = 2.20u)
  ROAD_Y: 0.00,
  SIDEWALK_Y: 0.24,
  PIER_Y: 0.55,
  OCEAN_Y: -1.65,

  // Town Avenue & Sidewalk X Bounds
  ROAD_HALF_W: 5.0,
  SIDEWALK_OUTER_X: 9.6,
  FACADE_FACE_X: 9.6,
  EAST_WALK_X: 6.8,
  WEST_WALK_X: -6.8,

  // Key Coastal Town Landmarks
  FAMILY_HOME:      { x:  11.6, z:   6.5, doorX:  9.52, doorZ:   6.5 },
  BAKERY:           { x: -11.6, z:   4.5, doorX: -9.52, doorZ:   4.5 },
  BARBER:           { x: -11.6, z:  -5.5, doorX: -9.52, doorZ:  -5.5 },
  HAY_CART:         { x:  -7.8, z:  14.8 },
  FOUNTAIN:         { x:  -1.4, z:  11.2, radius: 1.65 },
  SOUTH_GATE_Z:     28.5,

  // Boathouse 3-Step Wooden Stairway Dimensions
  BOATHOUSE_STEPS:  {
    step0MinX: 4.46, step0TopY: 0.55 + 0.22,
    step1MinX: 5.02, step1TopY: 0.55 + 0.44,
    step2MinX: 5.58, step2TopY: 0.55 + 0.66,
    landingX:  5.82, landingY:  0.55 + 0.66,
  },

  // Harbor Pier (East side: x in [-3.0, +14.5]) & Open West Harbor Basin (x < -3.0)
  PIER_START_Z:     -14.5,
  PIER_END_Z:       -28.5,
  PIER_WEST_EDGE_X: -3.0,
  WORKSHOP_EXT:     { x:  10.4, z: -21.2, doorX:  6.10, doorZ: -21.2 },
  CRANE_POS:        { x:  -0.8, z: -26.8 },
  FISHING_BOAT:     { x:  -8.2, z: -22.2, yaw: 0.34 },
  LIGHTHOUSE_ISLE:  { x: -23.0, z: -46.0, radius: 11.5 },
  EAST_HEADLAND:    { x:  26.0, z: -45.0, radius: 12.5 },

  // Streetlamp XZ Coordinates (cleanly inset onto stone sidewalk pedestals)
  LAMP_POSITIONS: [
    { x: -5.92, z:  19.0 }, { x:  5.92, z:  19.0 },
    { x: -5.92, z:   9.2 }, { x:  5.92, z:   9.2 },
    { x: -5.92, z:  -0.6 }, { x:  5.92, z:  -0.6 },
    { x: -5.92, z: -10.4 }, { x:  5.92, z: -10.4 },
    { x: -2.55, z: -18.8 }, { x:  5.35, z: -16.8 },
    { x: -2.40, z: -26.6 },
  ],
};

export function getBoathouseStepY(x) {
  const s = WORLD.BOATHOUSE_STEPS;
  if (x < s.step0MinX - 0.12) return WORLD.PIER_Y;
  if (x < s.step1MinX - 0.08) return s.step0TopY;
  if (x < s.step2MinX - 0.08) return s.step1TopY;
  return s.step2TopY;
}
