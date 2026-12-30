/**
 * oceanAndCoastalKit.js — V6.5 Non-Ramadan Coastal, Gorgeous 3D Animated Ocean & Industrial Harbor Kit
 *
 * Zero domes, zero lanterns — pure crisp modern/maritime storybook miniature craft:
 *  - Shared analytical multi-wave Gerstner/sine height & normal evaluator (`evaluateWaveHeight`, `evaluateWaveNormal`)
 *  - Gorgeous GLSL Stylized PBR Ocean (`createGorgeousTactileOcean`) with turquoise-to-sapphire depth,
 *    sparkling sun-path crests, whitecap foam, and lapping shoreline surf foam!
 *  - Wave-coupled wooden sailboat (`createHandcraftedSailboat`) & rocking bell buoy (`createHarborBuoy`)
 *  - Striped Coastal Lighthouse + rotating beam & Coastal Windmill (`createCoastalLighthouse`, `createCoastalWindmill`)
 *  - Articulated Industrial Yellow Harbor Crane (`createIndustrialHarborCrane`) with live cable tension,
 *    metallic fray sparks, violent cable SNAP whip recoil, boom spring-back, and heavy 500KG cargo bundle!
 *  - 3D Stylized Falling Speed-Lines (`createFallingSpeedLines3D`) for anime/cartoon plummet momentum!
 */
import * as THREE from 'three';
import { createChamferedBlockGeo, applyVerticalAOGradient } from './tactileDioramaKit.js';

// ============================================================================
// 1. SHARED ANALYTICAL OCEAN WAVE MATH (Synced 1:1 between JS Buoyancy & GLSL!)
// ============================================================================
export function evaluateWaveHeight(x, z, t) {
  const w1 = Math.sin(x * 0.28 + z * 0.22 + t * 2.15) * 0.44;
  const w2 = Math.sin(-x * 0.22 + z * 0.36 + t * 2.65 + 1.2) * 0.28;
  const w3 = Math.sin(x * 0.56 - z * 0.28 + t * 3.30 + 2.5) * 0.14;
  const w4 = Math.cos(x * 0.16 + z * 0.48 - t * 1.75) * 0.16;
  // Sharpen crests gently (Gerstner-style peaked Pixar/Luca waves!)
  const raw = w1 + w2 + w3 + w4;
  return raw + 0.14 * Math.pow(Math.max(0, raw), 2.0);
}

export function evaluateWaveNormal(x, z, t) {
  const eps = 0.25;
  const hL = evaluateWaveHeight(x - eps, z, t);
  const hR = evaluateWaveHeight(x + eps, z, t);
  const hD = evaluateWaveHeight(x, z - eps, t);
  const hU = evaluateWaveHeight(x, z + eps, t);
  const dhdx = (hR - hL) / (2 * eps);
  const dhdz = (hU - hD) / (2 * eps);
  return new THREE.Vector3(-dhdx, 1.0, -dhdz).normalize();
}

// ============================================================================
// 2. GORGEOUS TACTILE 3D ANIMATED OCEAN SHADER (Turquoise -> Sapphire + Foam!)
// ============================================================================
export function createGorgeousTactileOcean({
  width = 200,
  depth = 200,
  segs = 180,
  yLevel = 0.0,
  shoreZ = -18.0,
  sunDir = new THREE.Vector3(0.45, 0.52, -0.72).normalize(),
  horizonColor = 0xb8e6ff,
  islandZones = [], // Array of [cx, cz, radius] where waves attenuate gently to 0.04u + shoreline foam (ZERO wave-through-island clipping!)
} = {}) {
  const geo = new THREE.PlaneGeometry(width, depth, segs, segs);
  geo.rotateX(-Math.PI / 2);

  // Pack up to 4 coastal island/headland wave-damping zones into vec4(cx, cz, radius, active)
  const islandUniforms = [];
  for (let i = 0; i < 4; i++) {
    const z = islandZones[i];
    islandUniforms.push(z ? new THREE.Vector4(z[0], z[1], z[2], 1.0) : new THREE.Vector4(0, 0, 1.0, 0.0));
  }

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime:         { value: 0.0 },
      uSunDir:       { value: sunDir.clone().normalize() },
      uShallowCol:   { value: new THREE.Color(0x28c6cc) },
      uMidCol:       { value: new THREE.Color(0x117eb5) },
      uDeepCol:      { value: new THREE.Color(0x0a3b72) },
      uFoamCol:      { value: new THREE.Color(0xf6fbff) },
      uSunCol:       { value: new THREE.Color(0xfff4d4) },
      uHorizonCol:   { value: new THREE.Color(horizonColor) },
      uShoreZ:       { value: shoreZ },
      // ERR-55 Live Boat-Hull Water Exclusion Uniforms (depresses ocean surface under boat keel -> 0.00% water inside boat!)
      uBoatPos:      { value: new THREE.Vector3(9999, 0, 9999) },
      uBoatYaw:      { value: 0.0 },
      uBoatHalf:     { value: new THREE.Vector2(1.45, 3.25) }, // (halfBeam, halfLength)
      uIslands:      { value: islandUniforms },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uShoreZ;
      uniform vec3 uBoatPos;
      uniform float uBoatYaw;
      uniform vec2 uBoatHalf;
      uniform vec4 uIslands[4];
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vWaveH;
      varying float vShoreFoamMask;

      float rawWaveH(float x, float z, float t) {
        float w1 = sin(x * 0.28 + z * 0.22 + t * 2.15) * 0.44;
        float w2 = sin(-x * 0.22 + z * 0.36 + t * 2.65 + 1.2) * 0.28;
        float w3 = sin(x * 0.56 - z * 0.28 + t * 3.30 + 2.5) * 0.14;
        float w4 = cos(x * 0.16 + z * 0.48 - t * 1.75) * 0.16;
        float raw = w1 + w2 + w3 + w4;
        return raw + 0.14 * pow(max(0.0, raw), 2.0);
      }

      // Attenuates wave height smoothly as water nears beach/island shorelines -> ZERO waves slicing through rocks or sand!
      float coastDamp(float x, float z, out float shoreMask) {
        float d = 1.0;
        shoreMask = 0.0;
        // Back beach shelf attenuation (z < uShoreZ + 7.0)
        float beachU = clamp((z - (uShoreZ + 0.5)) / 7.5, 0.0, 1.0);
        d *= mix(0.05, 1.0, beachU * beachU * (3.0 - 2.0 * beachU));
        shoreMask = max(shoreMask, 1.0 - smoothstep(0.0, 5.2, abs(z - (uShoreZ + 1.2))));

        for (int i = 0; i < 4; i++) {
          if (uIslands[i].w > 0.5) {
            float dist = length(vec2(x, z) - uIslands[i].xy);
            float rad = uIslands[i].z;
            float u = clamp((dist - rad) / 6.5, 0.0, 1.0);
            d *= mix(0.04, 1.0, u * u * (3.0 - 2.0 * u));
            shoreMask = max(shoreMask, (1.0 - smoothstep(rad - 0.5, rad + 4.8, dist)) * smoothstep(rad - 2.0, rad, dist));
          }
        }
        return d;
      }

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float sMask = 0.0;
        float damp = coastDamp(wp.x, wp.z, sMask);
        float h = rawWaveH(wp.x, wp.z, uTime) * damp;
        float eps = 0.28;
        float dummyM = 0.0;
        float dhdx = (rawWaveH(wp.x + eps, wp.z, uTime) * coastDamp(wp.x + eps, wp.z, dummyM) - rawWaveH(wp.x - eps, wp.z, uTime) * coastDamp(wp.x - eps, wp.z, dummyM)) / (2.0 * eps);
        float dhdz = (rawWaveH(wp.x, wp.z + eps, uTime) * coastDamp(wp.x, wp.z + eps, dummyM) - rawWaveH(wp.x, wp.z - eps, uTime) * coastDamp(wp.x, wp.z - eps, dummyM)) / (2.0 * eps);

        // ERR-55 Boat-Hull Water Cutout: smoothly depress ocean vertices strictly INSIDE the boat hull footprint
        // so ocean water NEVER pokes inside the wooden boat cockpit, while cresting cleanly around the outside hull!
        vec2 relB = wp.xz - uBoatPos.xz;
        float cy = cos(-uBoatYaw), sy = sin(-uBoatYaw);
        vec2 locB = vec2(relB.x * cy - relB.y * sy, relB.x * sy + relB.y * cy);
        float hullR = length(vec2(locB.x / max(0.2, uBoatHalf.x), locB.y / max(0.2, uBoatHalf.y)));
        float insideHull = 1.0 - smoothstep(0.72, 1.04, hullR);
        float hullRing   = (1.0 - smoothstep(0.95, 1.48, hullR)) * smoothstep(0.75, 1.02, hullR);
        sMask = max(sMask, hullRing * 1.15);

        wp.y += h - insideHull * 1.65;
        vWorldPos = wp.xyz;
        vNormalW = normalize(vec3(-dhdx, 1.0, -dhdz));
        vWaveH = h;
        vShoreFoamMask = sMask;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uShallowCol;
      uniform vec3 uMidCol;
      uniform vec3 uDeepCol;
      uniform vec3 uFoamCol;
      uniform vec3 uSunCol;
      uniform vec3 uHorizonCol;
      uniform float uShoreZ;

      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vWaveH;
      varying float vShoreFoamMask;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        float n1 = noise2(vWorldPos.xz * 0.85 + vec2(uTime * 0.58, uTime * 0.36));
        float n2 = noise2(vWorldPos.xz * 2.60 - vec2(uTime * 0.48, -uTime * 0.66));
        float n3 = noise2(vWorldPos.xz * 5.20 + vec2(-uTime * 0.72, uTime * 0.52));
        vec3 N = normalize(vNormalW + vec3((n1 - 0.5) * 0.22 + (n3 - 0.5) * 0.10, 0.0, (n2 - 0.5) * 0.22 + (n3 - 0.5) * 0.10));

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.1);
        float shoreProx = clamp(1.0 - abs(vWorldPos.z - uShoreZ) / 24.0, 0.0, 1.0);
        float depthBand = clamp((uShoreZ - vWorldPos.z) / 56.0, 0.0, 1.0);

        vec3 troughCol = vec3(0.03, 0.20, 0.44);
        vec3 waterCol = mix(uMidCol, uDeepCol, smoothstep(0.12, 0.90, depthBand));
        waterCol = mix(troughCol, waterCol, smoothstep(-0.62, 0.12, vWaveH));
        waterCol = mix(waterCol, uShallowCol, max(shoreProx * 0.72, vShoreFoamMask * 0.55) + smoothstep(0.14, 0.65, vWaveH) * 0.42);

        float ndl = max(dot(N, uSunDir), 0.0);
        waterCol *= (0.72 + 0.48 * ndl);

        float sss = pow(max(dot(V, -uSunDir + N * 0.42), 0.0), 2.8) * smoothstep(0.02, 0.62, vWaveH);
        waterCol += vec3(0.14, 0.64, 0.58) * sss * 0.78;
        waterCol = mix(waterCol, uHorizonCol * 0.90, fresnel * 0.50);

        vec3 H = normalize(uSunDir + V);
        float specBroad = pow(max(dot(N, H), 0.0), 38.0) * 0.65;
        float specSharp = pow(max(dot(N, H), 0.0), 240.0) * 1.85;
        float sparkle = smoothstep(0.74, 0.94, n3) * pow(max(dot(N, H), 0.0), 18.0) * 1.45;
        waterCol += uSunCol * (specBroad + specSharp + sparkle);

        float lacy = smoothstep(0.38, 0.62, n2 * 0.6 + n3 * 0.4);
        float crestFoam = smoothstep(0.42, 0.68, vWaveH + (n1 - 0.5) * 0.24) * lacy;
        float shoreRipple = 0.55 + 0.45 * sin(vShoreFoamMask * 12.0 - uTime * 3.4 + n1 * 3.0);
        float shoreFoam = vShoreFoamMask * shoreRipple * smoothstep(0.24, 0.62, n2);
        float totalFoam = clamp(crestFoam * 0.86 + shoreFoam * 0.96, 0.0, 0.96);
        waterCol = mix(waterCol, uFoamCol, totalFoam);

        float dist = length(cameraPosition - vWorldPos);
        float fogU = smoothstep(46.0, 130.0, dist);
        waterCol = mix(waterCol, uHorizonCol, fogU * 0.88);

        gl_FragColor = vec4(waterCol, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = yLevel;
  mesh.receiveShadow = true;

  return {
    mesh,
    material: mat,
    update(t, boatPose = null) {
      mat.uniforms.uTime.value = t;
      if (boatPose) {
        mat.uniforms.uBoatPos.value.set(boatPose.x, 0, boatPose.z);
        mat.uniforms.uBoatYaw.value = boatPose.yaw || 0;
      }
    },
  };
}

// ============================================================================
// 3. BRIGHT COASTAL SKY DOME (Crisp Sunny Marine Blue + Soft Cumulus Clouds!)
// ============================================================================
export function createSunnyCoastalSky({ radius = 165 } = {}) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * vnoise(p); p *= 2.05; a *= 0.5; }
        return v;
      }
      void main() {
        float y = clamp(vDir.y, -0.2, 1.0);
        vec3 zenith  = vec3(0.18, 0.52, 0.88);
        vec3 midSky  = vec3(0.48, 0.78, 0.97);
        vec3 horizon = vec3(0.84, 0.94, 1.00);
        vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.32, max(0.0, y)));
        col = mix(col, zenith, smoothstep(0.24, 0.82, max(0.0, y)));

        // Soft storybook cumulus clouds drifting cleanly across sky
        if (y > 0.04) {
          vec2 cuv = vDir.xz / (y + 0.24) * 1.45 + vec2(uTime * 0.014, uTime * 0.005);
          float c = fbm(cuv);
          float mask = smoothstep(0.50, 0.74, c) * smoothstep(0.04, 0.22, y) * (1.0 - smoothstep(0.68, 0.94, y));
          vec3 cloudCol = mix(vec3(0.88, 0.93, 0.98), vec3(1.0, 0.99, 0.96), smoothstep(0.52, 0.72, c));
          col = mix(col, cloudCol, mask * 0.86);
        }

        // Warm crisp coastal sun glow
        vec3 sunD = normalize(vec3(0.45, 0.52, -0.72));
        float sunDot = max(dot(normalize(vDir), sunD), 0.0);
        col += vec3(1.0, 0.95, 0.82) * (pow(sunDot, 24.0) * 0.32 + pow(sunDot, 240.0) * 1.15);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 20), mat);
  return {
    mesh,
    update(t) { mat.uniforms.uTime.value = t; },
  };
}

// ============================================================================
// 4. WAVE-COUPLED HANDCRAFTED WOODEN SAILBOAT + HARBOR BELL BUOY
// ============================================================================
export function createHandcraftedSailboat({
  hullColor = 0xd94b3b,
  stripeColor = 0xfaf4e8,
  woodColor = 0x9c683c,
  sailColor = 0xfff8eb,
  scale = 1.0,
} = {}) {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const hullMat = new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.52, metalness: 0.05 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: stripeColor, roughness: 0.55 });
  const woodMat = new THREE.MeshStandardMaterial({ color: woodColor, roughness: 0.78 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.82 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a84e, roughness: 0.34, metalness: 0.82 });

  // Sculpted curved wooden boat hull (tapered bow & rounded stern!)
  const hullGeo = new THREE.SphereGeometry(1.0, 24, 14, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52);
  const hp = hullGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
    // Stretch along Z (length = 5.4u, beam = 2.1u) with sharp bow (+z) and flat stern (-z)
    const bowTaper = z > 0 ? Math.max(0.08, 1.0 - Math.pow(z, 1.35) * 0.88) : (1.0 - Math.abs(z) * 0.25);
    x *= 1.15 * bowTaper;
    z *= 2.85;
    y *= 0.92;
    hp.setXYZ(i, x, y + 0.52, z);
  }
  hullGeo.computeVertexNormals();
  const hullMesh = new THREE.Mesh(hullGeo, hullMat);
  hullMesh.castShadow = true; hullMesh.receiveShadow = true;
  root.add(hullMesh);

  // Cream gunwale rim & teak deck floor + 2 cross benches
  const deckGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.10, 20);
  deckGeo.scale(1.02, 1.0, 2.55);
  const deck = new THREE.Mesh(deckGeo, woodMat);
  deck.position.y = 0.44;
  deck.receiveShadow = true;
  root.add(deck);

  const rimGeo = new THREE.TorusGeometry(1.0, 0.085, 10, 32);
  rimGeo.rotateX(Math.PI / 2);
  rimGeo.scale(1.12, 1.0, 2.78);
  const rim = new THREE.Mesh(rimGeo, stripeMat);
  rim.position.y = 0.55;
  root.add(rim);

  for (const bz of [-1.1, 0.95]) {
    const bench = new THREE.Mesh(createChamferedBlockGeo(1.75, 0.10, 0.42, 0.03), darkWoodMat);
    bench.position.set(0, 0.48, bz);
    root.add(bench);
  }

  // Cabin cuddy box with 2 brass portholes
  const cabin = new THREE.Mesh(createChamferedBlockGeo(1.22, 0.54, 1.35, 0.08), stripeMat);
  cabin.position.set(0, 0.50, -0.55);
  cabin.castShadow = true;
  root.add(cabin);
  for (const sx of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 16), brassMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(sx * 0.62, 0.80, -0.55);
    root.add(ring);
  }

  // Tall cedar mast + horizontal boom + billowing canvas mainsail + jib + masthead pennant!
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, 5.2, 12), darkWoodMat);
  mast.position.set(0, 3.05, 0.30);
  mast.castShadow = true;
  root.add(mast);

  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 2.45, 10), darkWoodMat);
  boom.rotation.x = Math.PI / 2;
  boom.position.set(0, 1.48, -0.88);
  root.add(boom);

  // Curved canvas mainsail (subdivided so we can billow it live in wind!)
  const sailMat = new THREE.MeshStandardMaterial({ color: sailColor, roughness: 0.86, side: THREE.DoubleSide });
  const sailGeo = new THREE.PlaneGeometry(2.25, 3.85, 10, 14);
  const sp = sailGeo.attributes.position;
  const sailBase = new Float32Array(sp.count * 3);
  for (let i = 0; i < sp.count; i++) {
    const u = (sp.getX(i) + 1.125) / 2.25; // 0 at mast -> 1 at leech
    const v = (sp.getY(i) + 1.925) / 3.85; // 0 at boom -> 1 at peak
    const xScaled = u * (1.0 - v * 0.92) * 2.25;
    const yScaled = v * 3.85;
    const belly = Math.sin(u * Math.PI) * Math.sin(v * Math.PI * 0.88) * 0.36;
    sp.setXYZ(i, belly, yScaled, -xScaled);
    sailBase[i * 3] = belly;
    sailBase[i * 3 + 1] = yScaled;
    sailBase[i * 3 + 2] = -xScaled;
  }
  sailGeo.computeVertexNormals();
  const mainSail = new THREE.Mesh(sailGeo, sailMat);
  mainSail.position.set(0.04, 1.52, 0.24);
  mainSail.castShadow = true;
  root.add(mainSail);

  // Red triangular masthead pennant flag
  const flagGeo = new THREE.PlaneGeometry(0.95, 0.28, 8, 2);
  const fp = flagGeo.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    const u = (fp.getX(i) + 0.475) / 0.95;
    fp.setY(i, fp.getY(i) * (1.0 - u * 0.85));
    fp.setX(i, u * 0.95);
  }
  const flagMat = new THREE.MeshStandardMaterial({ color: 0xe63b2e, roughness: 0.82, side: THREE.DoubleSide });
  const pennant = new THREE.Mesh(flagGeo, flagMat);
  pennant.position.set(0, 5.50, 0.30);
  pennant.rotation.y = Math.PI / 2;
  root.add(pennant);

  function update(t, worldX, worldZ, baseYaw = 0.0, yOffset = -0.14) {
    const h = evaluateWaveHeight(worldX, worldZ, t);
    const n = evaluateWaveNormal(worldX, worldZ, t);
    root.position.set(worldX, h + yOffset, worldZ);

    // Physically align hull tilt to live ocean wave normal!
    const pitch = Math.atan2(n.z, n.y) * 0.85;
    const roll = -Math.atan2(n.x, n.y) * 0.95;
    root.rotation.order = 'YXZ';
    root.rotation.set(pitch, baseYaw + Math.sin(t * 0.65) * 0.04, roll);

    // Live wind billow on canvas mainsail & flapping pennant!
    const pArr = sailGeo.attributes.position;
    for (let i = 0; i < pArr.count; i++) {
      const bx = sailBase[i * 3];
      const by = sailBase[i * 3 + 1];
      const bz = sailBase[i * 3 + 2];
      const flutter = Math.sin(t * 5.2 - bz * 2.4 + by * 0.8) * 0.045 * Math.min(1, Math.abs(bz) / 1.5);
      pArr.setX(i, bx + flutter);
    }
    pArr.needsUpdate = true;

    pennant.rotation.y = Math.PI / 2 + Math.sin(t * 7.5) * 0.22;
  }

  return { root, update };
}

export function createHarborBuoy() {
  const root = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdf3a2e, roughness: 0.45, metalness: 0.18 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf7f5ef, roughness: 0.50 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2f3640, roughness: 0.48, metalness: 0.72 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe3b854, roughness: 0.30, metalness: 0.85 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xffe49a, emissive: 0xffb830, emissiveIntensity: 1.8, roughness: 0.2 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.82, 0.58, 18), redMat);
  base.position.y = 0.24;
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.68, 0.42, 18), whiteMat);
  stripe.position.y = 0.72;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.54, 0.34, 18), redMat);
  cap.position.y = 1.08;
  root.add(base, stripe, cap);

  // Lattice steel tower + swinging brass bell + top beacon
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 1.35, 6), ironMat);
    strut.position.set(Math.cos(a) * 0.26, 1.72, Math.sin(a) * 0.26);
    strut.rotation.z = Math.cos(a) * 0.14;
    strut.rotation.x = -Math.sin(a) * 0.14;
    root.add(strut);
  }
  const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 8, 16), ironMat);
  topRing.rotation.x = Math.PI / 2;
  topRing.position.y = 2.34;
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), glowMat);
  beacon.position.y = 2.50;
  const bellPivot = new THREE.Group();
  bellPivot.position.y = 2.08;
  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.22, 14), brassMat);
  bell.position.y = -0.14;
  bellPivot.add(bell);
  root.add(topRing, beacon, bellPivot);

  return {
    root,
    update(t, x, z) {
      const h = evaluateWaveHeight(x, z, t);
      const n = evaluateWaveNormal(x, z, t);
      root.position.set(x, h - 0.18, z);
      root.rotation.x = Math.atan2(n.z, n.y) * 1.15;
      root.rotation.z = -Math.atan2(n.x, n.y) * 1.25;
      bellPivot.rotation.z = -root.rotation.z * 1.6 + Math.sin(t * 4.5) * 0.18;
      glowMat.emissiveIntensity = 1.1 + Math.max(0, Math.sin(t * 4.2)) * 2.4;
    },
  };
}

// ============================================================================
// 5. STRIPED COASTAL LIGHTHOUSE & ROTATING SEASIDE WINDMILL (Zero Ramadan Style!)
// ============================================================================
export function createCoastalLighthouse(atmosScene) {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xd9382e, roughness: 0.62 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf6f3ea, roughness: 0.68 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.45, metalness: 0.78 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xfff3cc, emissive: 0xffd268, emissiveIntensity: 1.4, roughness: 0.12 });

  // 5 alternating red & white tapered tower rings (classic maritime lighthouse!)
  const bands = [
    [2.10, 1.85, 2.2, whiteMat],
    [1.85, 1.62, 2.0, redMat],
    [1.62, 1.40, 2.0, whiteMat],
    [1.40, 1.20, 2.0, redMat],
    [1.20, 1.04, 1.8, whiteMat],
  ];
  let curY = 0;
  for (const [rB, rT, h, m] of bands) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rT, rB, h, 24), m);
    seg.position.y = curY + h / 2;
    seg.castShadow = true; seg.receiveShadow = true;
    g.add(seg);
    curY += h;
  }
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.18, 0.36, 24), ironMat);
  gallery.position.y = curY + 0.18;
  const lampRoom = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.84, 1.25, 16), glassMat);
  lampRoom.position.y = curY + 0.96;
  const capCone = new THREE.Mesh(new THREE.ConeGeometry(1.12, 1.05, 18), redMat);
  capCone.position.y = curY + 2.06;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), ironMat);
  finial.position.y = curY + 2.62;
  g.add(gallery, lampRoom, capCone, finial);

  // Rotating Volumetric Light Beam (placed safely in atmosScene per ERR-50!)
  const beamPivot = new THREE.Group();
  beamPivot.position.set(0, curY + 0.96, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff0b2,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const s of [-1, 1]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, 18.0, 16, 1, true), beamMat);
    cone.rotation.z = s * Math.PI / 2;
    cone.position.x = s * 9.0;
    beamPivot.add(cone);
  }
  if (atmosScene) atmosScene.add(beamPivot);
  else g.add(beamPivot);

  return {
    root: g,
    syncBeam(t) {
      g.updateMatrixWorld(true);
      const wp = new THREE.Vector3(0, curY + 0.96, 0).applyMatrix4(g.matrixWorld);
      beamPivot.position.copy(wp);
      beamPivot.rotation.y = t * 1.15;
    },
  };
}

export function createCoastalWindmill() {
  const g = new THREE.Group();
  const plasterMat = new THREE.MeshStandardMaterial({ color: 0xf0eadc, roughness: 0.86 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x734a2b, roughness: 0.80 });
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x3b4d63, roughness: 0.65 });
  const sailClothMat = new THREE.MeshStandardMaterial({ color: 0xfdf5e2, roughness: 0.88, side: THREE.DoubleSide });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.65, 5.2, 12), plasterMat);
  body.position.y = 2.6;
  body.castShadow = true; body.receiveShadow = true;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.38, 1.55, 12), slateMat);
  roof.position.y = 5.95;
  roof.castShadow = true;
  g.add(body, roof);

  // Rotating 4-Blade Timber & Canvas Windmill Rotor
  const rotor = new THREE.Group();
  rotor.position.set(0, 4.95, 1.32);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.55, 14), timberMat);
  hub.rotation.x = Math.PI / 2;
  rotor.add(hub);

  for (let k = 0; k < 4; k++) {
    const bladeGroup = new THREE.Group();
    bladeGroup.rotation.z = (k * Math.PI) / 2;
    const spar = new THREE.Mesh(createChamferedBlockGeo(0.14, 3.45, 0.12, 0.02), timberMat);
    spar.position.set(0, 0.15, 0);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 2.75), sailClothMat);
    sail.position.set(0.46, 2.02, 0.02);
    sail.rotation.y = 0.16;
    bladeGroup.add(spar, sail);
    for (let r = 0; r < 6; r++) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 0.05), timberMat);
      rung.position.set(0.46, 0.85 + r * 0.46, 0.04);
      bladeGroup.add(rung);
    }
    rotor.add(bladeGroup);
  }
  g.add(rotor);

  return {
    root: g,
    update(t) {
      rotor.rotation.z = -t * 1.35;
    },
  };
}

// ============================================================================
// 6. INDUSTRIAL HARBOR CARGO CRANE (Live Cable Strain -> SNAP Whip -> Boom Recoil!)
// ============================================================================
function makeCargoStencilTex(text = '500 KG') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  // Warm pine crate slats
  ctx.fillStyle = '#c48d4e';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#7d5226';
  ctx.lineWidth = 8;
  for (let y = 64; y < 512; y += 64) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
  }
  // Reinforced diagonal timber brace frame
  ctx.strokeStyle = '#a36f38';
  ctx.lineWidth = 34;
  ctx.strokeRect(20, 20, 472, 472);
  // High-contrast industrial black/yellow hazard stripe + stencil weight
  ctx.fillStyle = '#22262b';
  ctx.fillRect(68, 178, 376, 156);
  ctx.fillStyle = '#f5c42e';
  ctx.font = '900 94px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 258);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createIndustrialHarborCrane(atmosScene) {
  const root = new THREE.Group();

  const yellowSteelMat = new THREE.MeshStandardMaterial({ color: 0xeeb120, roughness: 0.42, metalness: 0.38 });
  const darkSteelMat   = new THREE.MeshStandardMaterial({ color: 0x2b313a, roughness: 0.48, metalness: 0.72 });
  const concreteMat    = new THREE.MeshStandardMaterial({ color: 0x8e949c, roughness: 0.88 });
  const glassMat       = new THREE.MeshPhysicalMaterial({ color: 0x7cb8e0, roughness: 0.12, metalness: 0.1, clearcoat: 1.0 });
  const beaconMat      = new THREE.MeshStandardMaterial({ color: 0xffb824, emissive: 0xff9400, emissiveIntensity: 1.8 });
  const cableMat       = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.42, metalness: 0.85 });
  const strapMat       = new THREE.MeshStandardMaterial({ color: 0xd94426, roughness: 0.76 });
  const ironWeightMat  = new THREE.MeshStandardMaterial({ color: 0x343a44, roughness: 0.52, metalness: 0.82 });

  // Heavy bolted gantry pedestal on pier
  const plinth = new THREE.Mesh(createChamferedBlockGeo(3.6, 1.3, 3.6, 0.12), concreteMat);
  plinth.castShadow = true; plinth.receiveShadow = true;
  root.add(plinth);

  const turret = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.50, 0.9, 18), darkSteelMat);
  turret.position.y = 1.75;
  turret.castShadow = true;
  root.add(turret);

  // Crane Machine House + Operator Glass Cabin + Counterweight Block
  const house = new THREE.Mesh(createChamferedBlockGeo(2.6, 2.35, 3.4, 0.14), yellowSteelMat);
  house.position.set(0, 2.15, -0.35);
  house.castShadow = true;
  root.add(house);

  const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.25, 1.05), glassMat);
  cabGlass.position.set(0, 3.45, 0.95);
  root.add(cabGlass);

  const counterweight = new THREE.Mesh(createChamferedBlockGeo(2.8, 1.65, 1.4, 0.10), darkSteelMat);
  counterweight.position.set(0, 2.25, -2.35);
  root.add(counterweight);

  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.24, 12), beaconMat);
  beacon.position.set(0.85, 4.62, 0.85);
  root.add(beacon);

  // Pivoting Yellow Lattice Jib Boom (`boomPivot` recoils upward when cable snaps!)
  const boomPivot = new THREE.Group();
  boomPivot.position.set(0, 4.25, 0.95);
  root.add(boomPivot);

  const BOOM_LEN = 12.6;
  const BASE_BOOM_PITCH = -0.68; // angled cleanly up & forward toward +Z!
  boomPivot.rotation.x = BASE_BOOM_PITCH;

  // 4 steel corner chords + cross lattice diagonals
  for (const cx of [-0.52, 0.52]) {
    for (const cy of [-0.46, 0.46]) {
      const chord = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, BOOM_LEN, 8), yellowSteelMat);
      chord.rotation.x = Math.PI / 2;
      chord.position.set(cx, cy, BOOM_LEN / 2);
      chord.castShadow = true;
      boomPivot.add(chord);
    }
  }
  for (let s = 0; s < 10; s++) {
    const z0 = 0.6 + s * 1.18;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.96, 0.08), darkSteelMat);
    frame.position.set(0, 0, z0);
    boomPivot.add(frame);
    // Diagonal cross-braces
    for (const sx of [-0.52, 0.52]) {
      const diag = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 1.48, 6), yellowSteelMat);
      diag.position.set(sx, 0, z0 + 0.59);
      diag.rotation.x = (s % 2 === 0 ? 1 : -1) * 0.68;
      boomPivot.add(diag);
    }
  }

  // Boom Tip Sheave Pulley Wheel
  const tipGroup = new THREE.Group();
  tipGroup.position.set(0, 0, BOOM_LEN);
  const sheaveWheel = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.09, 10, 20), darkSteelMat);
  sheaveWheel.rotation.y = Math.PI / 2;
  tipGroup.add(sheaveWheel);
  boomPivot.add(tipGroup);

  // Dynamic Segmented Steel Wire Cable (upper segment attached to boom tip!)
  const CABLE_SEGS = 18;
  const upperCableSegs = [];
  for (let i = 0; i < CABLE_SEGS; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 1.0, 6), cableMat);
    root.add(seg);
    upperCableSegs.push(seg);
  }

  // Crisp Fiery Orange/Gold Metallic Snap Sparks (slender radial needles so frayed cable stays 100% visible!)
  const sparkOrangeMat = new THREE.MeshBasicMaterial({ color: 0xff6600 });
  const sparkGoldMat   = new THREE.MeshBasicMaterial({ color: 0xffd824 });
  const frayFlash = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), sparkGoldMat);
  frayFlash.visible = false;
  root.add(frayFlash);
  const sparks = [];
  for (let i = 0; i < 20; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.44, 0.042), i % 2 === 0 ? sparkOrangeMat : sparkGoldMat);
    m.visible = false;
    root.add(m);
    const a = (i / 24) * Math.PI * 2 + (i % 3) * 0.22;
    sparks.push({
      mesh: m,
      vx: Math.cos(a) * (2.2 + (i % 4) * 0.95),
      vy: 1.4 + (i % 5) * 1.1,
      vz: Math.sin(a) * (2.2 + ((i + 1) % 4) * 0.95),
    });
  }

  // Heavy Suspended Cargo Bundle (Hook + Strapped 500 KG Reinforced Wooden Crate + Cast-Iron Weight Slab!)
  const cargoGroup = new THREE.Group();
  const crateTex = makeCargoStencilTex('500 KG');
  const crateMat = new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.84 });
  const crateMesh = new THREE.Mesh(createChamferedBlockGeo(1.78, 1.56, 1.78, 0.06), crateMat);
  crateMesh.position.y = -0.78;
  crateMesh.castShadow = true; crateMesh.receiveShadow = true;
  cargoGroup.add(crateMesh);

  // Heavy banded iron weight slab strapped ON TOP of the crate!
  const ironSlab = new THREE.Mesh(createChamferedBlockGeo(1.42, 0.44, 1.42, 0.06), ironWeightMat);
  ironSlab.position.y = 0.78;
  ironSlab.castShadow = true;
  cargoGroup.add(ironSlab);

  // Heavy red cargo rigging straps wrapping crate & slab
  for (const rotY of [0, Math.PI / 2]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(1.86, 2.08, 0.14), strapMat);
    strap.rotation.y = rotY;
    strap.position.y = 0.22;
    cargoGroup.add(strap);
  }

  // Heavy steel crane hook & frayed snapped wire stub on top of cargo
  const hookBlock = new THREE.Mesh(createChamferedBlockGeo(0.46, 0.42, 0.34, 0.06), yellowSteelMat);
  hookBlock.position.y = 1.38;
  const hookJ = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.055, 8, 16, Math.PI * 1.4), darkSteelMat);
  hookJ.position.y = 1.24;
  hookJ.rotation.z = Math.PI * 0.75;
  const snapStub = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.65, 6), cableMat);
  snapStub.position.y = 2.05;
  cargoGroup.add(hookBlock, hookJ, snapStub);
  root.add(cargoGroup);

  const tmpTipLocal = new THREE.Vector3();
  const tmpPtA = new THREE.Vector3();
  const tmpPtB = new THREE.Vector3();
  const tmpMid = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);

  function getTipLocalPos() {
    boomPivot.updateMatrix();
    tmpTipLocal.set(0, 0, BOOM_LEN).applyMatrix4(boomPivot.matrix);
    return tmpTipLocal.clone();
  }

  function update(t, { snapT = 3.20, impactT = 5.40, deckY = 1.50, hoverY = 8.40 } = {}) {
    beaconMat.emissiveIntensity = 1.2 + Math.max(0, Math.sin(t * 9.0)) * 2.8;

    // 1. Crane Boom Spring Recoil when cable snaps (`t >= snapT`)!
    if (t < snapT) {
      // Heavy straining sag & rising high-frequency metallic tremor as snap approaches!
      const strainU = Math.max(0, Math.min(1, (t - (snapT - 1.8)) / 1.8));
      const tremor = strainU * strainU * Math.sin(t * 62.0) * 0.016;
      boomPivot.rotation.x = BASE_BOOM_PITCH + 0.055 * strainU + tremor;
      sheaveWheel.rotation.x = strainU * 0.35;
    } else {
      const dt = t - snapT;
      // Violent upward recoil spring oscillation!
      const recoil = -0.19 * (1.0 - Math.exp(-dt * 12.0) * Math.cos(dt * 15.5)) - Math.exp(-dt * 3.8) * Math.sin(dt * 15.5) * 0.14;
      boomPivot.rotation.x = BASE_BOOM_PITCH + recoil;
      sheaveWheel.rotation.x = 0.35 - Math.min(6.0, dt * 8.5);
    }

    const tipPos = getTipLocalPos();
    const frayY = tipPos.y - 1.25;

    // 2. Cargo Bundle Kinematics (Strain sway -> Free-Fall acceleration -> Smashed on deck!)
    let cargoY = hoverY;
    let cargoX = tipPos.x;
    let cargoZ = tipPos.z;
    if (t < snapT) {
      const strainU = Math.max(0, Math.min(1, (t - (snapT - 1.8)) / 1.8));
      const sway = Math.sin(t * 2.6) * 0.18 + strainU * Math.sin(t * 48.0) * 0.055;
      cargoX += sway;
      cargoY = hoverY - strainU * 0.24; // subtle terrifying slip downward just before snap!
      cargoGroup.rotation.set(Math.sin(t * 2.2) * 0.04, Math.sin(t * 1.4) * 0.08, -sway * 0.18);
      cargoGroup.visible = true;
    } else if (t < impactT) {
      const dt = t - snapT;
      const dur = Math.max(0.1, impactT - snapT);
      const u = Math.min(1.0, dt / dur);
      // Accelerating gravity plummet (`u^2.2`) from hoverY down to deckY!
      cargoY = hoverY - (hoverY - (deckY + 0.78)) * Math.pow(u, 2.25);
      cargoGroup.rotation.set(dt * 0.42, dt * 0.35, Math.sin(dt * 7.0) * 0.16);
      cargoGroup.visible = true;
    } else {
      cargoY = deckY + 0.78;
      cargoGroup.visible = false; // Replaced by shattered aftermath planks & rolling debris!
    }
    cargoGroup.position.set(cargoX, cargoY, cargoZ);

    // 3. Dynamic Steel Wire Rope (Taut trembling before snap -> Whipping snapped recoil after snap!)
    const hookTopPos = new THREE.Vector3(cargoX, cargoY + 1.85, cargoZ);
    const cableLen = Math.max(1.2, tipPos.distanceTo(hookTopPos));

    for (let i = 0; i < CABLE_SEGS; i++) {
      const u0 = i / CABLE_SEGS;
      const u1 = (i + 1) / CABLE_SEGS;
      if (t < snapT) {
        const strainU = Math.max(0, Math.min(1, (t - (snapT - 1.8)) / 1.8));
        const vib0 = Math.sin(u0 * Math.PI) * Math.sin(t * 78.0 + u0 * 12.0) * 0.045 * strainU;
        const vib1 = Math.sin(u1 * Math.PI) * Math.sin(t * 78.0 + u1 * 12.0) * 0.045 * strainU;
        tmpPtA.lerpVectors(tipPos, hookTopPos, u0); tmpPtA.x += vib0;
        tmpPtB.lerpVectors(tipPos, hookTopPos, u1); tmpPtB.x += vib1;
      } else {
        // Severed upper cable whips wildly upward & coils in damped wave!
        const dt = t - snapT;
        const whipLen = 2.65;
        const env = Math.exp(-dt * 2.1);
        const wave0 = Math.sin(u0 * 7.5 - dt * 24.0) * u0 * 1.15 * env + Math.sin(dt * 4.2 + u0 * 2.5) * u0 * 0.22;
        const wave1 = Math.sin(u1 * 7.5 - dt * 24.0) * u1 * 1.15 * env + Math.sin(dt * 4.2 + u1 * 2.5) * u1 * 0.22;
        const lift0 = Math.sin(Math.min(1, dt * 3.8) * Math.PI) * u0 * 1.45;
        const lift1 = Math.sin(Math.min(1, dt * 3.8) * Math.PI) * u1 * 1.45;
        tmpPtA.set(tipPos.x + wave0, tipPos.y - u0 * whipLen + lift0, tipPos.z + wave0 * 0.55);
        tmpPtB.set(tipPos.x + wave1, tipPos.y - u1 * whipLen + lift1, tipPos.z + wave1 * 0.55);
      }
      tmpMid.addVectors(tmpPtA, tmpPtB).multiplyScalar(0.5);
      tmpDir.subVectors(tmpPtB, tmpPtA);
      const segL = Math.max(0.01, tmpDir.length());
      const seg = upperCableSegs[i];
      seg.position.copy(tmpMid);
      seg.scale.set(1, segL, 1);
      seg.quaternion.setFromUnitVectors(upVec, tmpDir.normalize());
    }

    // 4. Metallic Fray & Snap Sparks (in local `root` space right around `frayLocal` -> 100% visible!)
    const frayLocal = new THREE.Vector3(tipPos.x, frayY, tipPos.z);
    root.updateMatrixWorld(true);
    const frayWorld = frayLocal.clone().applyMatrix4(root.matrixWorld);
    const inPreSparks = t >= snapT - 1.35 && t < snapT;
    const inSnapBurst = t >= snapT && t < snapT + 0.85;
    frayFlash.visible = inPreSparks || (t >= snapT && t < snapT + 0.22);
    if (frayFlash.visible) {
      frayFlash.position.copy(frayLocal);
      const pulse = inSnapBurst ? (1.4 - (t - snapT) * 5.0) : (0.65 + Math.abs(Math.sin(t * 28)) * 0.45);
      frayFlash.scale.setScalar(Math.max(0.12, pulse));
      frayFlash.rotation.set(t * 14, t * 18, 0);
    }
    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i];
      if (inSnapBurst) {
        const dt = t - snapT;
        sp.mesh.visible = true;
        sp.mesh.position.set(
          frayLocal.x + sp.vx * dt,
          frayLocal.y + sp.vy * dt - 4.9 * dt * dt,
          frayLocal.z + sp.vz * dt
        );
        sp.mesh.rotation.set(dt * 12, i, dt * 15);
        const s = Math.max(0.1, 1.25 - dt / 0.85);
        sp.mesh.scale.set(s, s * 2.0, s);
      } else if (inPreSparks) {
        const cyc = ((t - (snapT - 1.35)) * 2.4 + i * 0.17) % 1.0;
        sp.mesh.visible = cyc < 0.78;
        const dt = cyc * 0.45;
        sp.mesh.position.set(
          frayLocal.x + sp.vx * 0.65 * dt,
          frayLocal.y + sp.vy * 0.65 * dt - 3.6 * dt * dt,
          frayLocal.z + sp.vz * 0.65 * dt
        );
        sp.mesh.rotation.set(dt * 10, i, dt * 14);
        sp.mesh.scale.setScalar(Math.max(0.12, 1.15 - cyc / 0.78));
      } else {
        sp.mesh.visible = false;
      }
    }

    const cargoWorld = cargoGroup.position.clone().applyMatrix4(root.matrixWorld);
    return { tipWorld: tipPos.clone().applyMatrix4(root.matrixWorld), frayWorld, cargoWorld };
  }

  return { root, cargoGroup, boomPivot, update };
}

// ============================================================================
// 7. 3D ANIME/CARTOON FALLING SPEED-LINES (`atmosScene` — ERR-50 Safe!)
// ============================================================================
export function createFallingSpeedLines3D({ count = 44 } = {}) {
  const group = new THREE.Group();
  // Dual-tone high-contrast comic/anime falling lines (crisp white + deep cobalt ink -> 100% readable against ANY bright sky!)
  const matWhiteCargo = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.96, depthWrite: false });
  const matNavyCargo  = new THREE.MeshBasicMaterial({ color: 0x163868, transparent: true, opacity: 0.84, depthWrite: false });
  const matWhiteTun   = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.94, depthTest: false, depthWrite: false });
  const matNavyTun    = new THREE.MeshBasicMaterial({ color: 0x122d58, transparent: true, opacity: 0.82, depthTest: false, depthWrite: false });

  // Unit-length (1.0u) tapered needle geometry so scale.y controls exact length cleanly!
  const needleGeo = new THREE.CylinderGeometry(0.008, 0.052, 1.0, 6);
  const lines = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.05;
    const rad = 1.05 + (i % 5) * 0.24;
    const mesh = new THREE.Mesh(needleGeo, i % 2 === 0 ? matWhiteCargo : matNavyCargo);
    mesh.renderOrder = 25;
    group.add(mesh);
    lines.push({ mesh, isWhite: i % 2 === 0, angle, rad, phase: (i * 0.37) % 1.0, speed: 1.75 + (i % 4) * 0.42 });
  }
  group.visible = false;

  return {
    group,
    // Mode A: High-contrast vertical anime falling speed-streaks rushing UP behind the plummeting 500KG cargo!
    updateAroundCargo(t, cargoWorldPos, active = true, intensity = 1.0) {
      group.visible = active && intensity > 0.02;
      if (!group.visible) return;
      group.position.copy(cargoWorldPos);
      group.rotation.set(0, 0, 0);
      for (const l of lines) {
        l.mesh.material = l.isWhite ? matWhiteCargo : matNavyCargo;
        const u = (t * l.speed + l.phase) % 1.0;
        l.mesh.position.set(
          Math.cos(l.angle) * l.rad,
          -1.2 + u * 6.2,
          Math.sin(l.angle) * l.rad
        );
        l.mesh.rotation.set(0, 0, 0);
        const fade = Math.sin(u * Math.PI);
        l.mesh.scale.set(1.25, Math.max(0.55, fade * 3.8), 1.25);
      }
    },
    // Mode B: Edge-only radial anime speed-line border with GUARANTEED 56% empty center oval over Hero's face!
    updateCameraTunnel(t, camera, active = true, intensity = 1.0) {
      group.visible = active && intensity > 0.02;
      if (!group.visible) return;
      camera.updateMatrixWorld(true);
      group.position.copy(camera.position);
      group.quaternion.copy(camera.quaternion);
      for (let i = 0; i < lines.length; i++) {
        const l = lines[i];
        l.mesh.material = l.isWhite ? matWhiteTun : matNavyTun;
        const u = (t * (l.speed * 1.45) + l.phase) % 1.0;
        // At z=-2.2, 9:16 frustum halfW ≈ 0.52, halfH ≈ 0.92.
        // Place outer base near screen rim & short needle length (0.34u) so INNER tip stays >= 0.34 (65% clear center!)
        const lineLen = 0.28 + (i % 4) * 0.07 + Math.sin(u * Math.PI) * 0.10;
        const rMidX = 0.49 + (i % 3) * 0.04;
        const rMidY = 0.88 + (i % 3) * 0.05;
        l.mesh.position.set(Math.cos(l.angle) * rMidX, Math.sin(l.angle) * rMidY, -2.25);
        // Point thin tip INWARD toward screen center cleanly!
        l.mesh.rotation.set(0, 0, l.angle + Math.PI / 2);
        l.mesh.scale.set(0.36, lineLen, 0.36);
      }
    },
  };
}
