import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const PRESETS = {
  daylight: {
    zenith: 0x1a6cc4,
    midSky: 0x4baef2,
    horizon: 0xd0ecff,
    lowerHaze: 0x8bc9e8,
    deepBelow: 0x2e648a,
    sunColor: 0xfff2d2,
    sunDir: [30, 34, 24],
    sunIntensity: 2.35,
    hemiSky: 0x7ac2ff,
    hemiGround: 0xb89668,
    hemiIntensity: 0.48,
    rimColor: 0x6ac0ff,
    rimPos: [-32, 18, 10],
    rimIntensity: 0.36,
    practicalScale: 0.55,
    lanternEmissive: 1.0,
    interiorEmissive: 0.78,
    exposure: 0.78,
    fogColor: 0xb6def9,
    fogNear: 40,
    fogFar: 92,
    tabletopBg: 0x151c26,
    bloomStrength: 0.06,
    envWarm: [2.4, 2.25, 1.95],
    envCool: [1.1, 1.45, 1.9],
  },
  golden: {
    zenith: 0x1e3f78,
    midSky: 0x6479aa,
    horizon: 0xffaa5e,
    lowerHaze: 0xd68c5c,
    deepBelow: 0x2e2236,
    sunColor: 0xffb85c,
    sunDir: [36, 17, 22],
    sunIntensity: 2.85,
    hemiSky: 0x8ea0d6,
    hemiGround: 0xb56d38,
    hemiIntensity: 0.45,
    rimColor: 0x6a90e8,
    rimPos: [-32, 16, -12],
    rimIntensity: 0.42,
    practicalScale: 2.15,
    lanternEmissive: 2.8,
    interiorEmissive: 2.45,
    exposure: 0.82,
    fogColor: 0xefa56e,
    fogNear: 38,
    fogFar: 90,
    tabletopBg: 0x18131b,
    bloomStrength: 0.16,
    envWarm: [3.1, 2.0, 1.25],
    envCool: [0.95, 1.2, 2.0],
  },
};

/**
 * Procedural sky dome shader supporting smooth switching between daylight & golden hour.
 */
export function createSkyDome() {
  const skyGeo = new THREE.SphereGeometry(240, 48, 32);
  const p = PRESETS.daylight;
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(...p.sunDir).normalize() },
      uZenithColor: { value: new THREE.Color(p.zenith) },
      uMidSkyColor: { value: new THREE.Color(p.midSky) },
      uHorizonColor: { value: new THREE.Color(p.horizon) },
      uLowerHazeColor: { value: new THREE.Color(p.lowerHaze) },
      uDeepBelowColor: { value: new THREE.Color(p.deepBelow) },
      uSunColor: { value: new THREE.Color(p.sunColor) },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uZenithColor;
      uniform vec3 uMidSkyColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uLowerHazeColor;
      uniform vec3 uDeepBelowColor;
      uniform vec3 uSunColor;
      varying vec3 vWorldDir;

      void main() {
        vec3 dir = normalize(vWorldDir);
        float y = dir.y;
        vec3 col;
        if (y >= 0.0) {
          float t1 = smoothstep(0.0, 0.28, y);
          float t2 = smoothstep(0.22, 0.85, y);
          col = mix(uHorizonColor, uMidSkyColor, t1);
          col = mix(col, uZenithColor, t2);
        } else {
          col = mix(uHorizonColor, uLowerHazeColor, smoothstep(0.0, -0.18, y));
          col = mix(col, uDeepBelowColor, smoothstep(-0.12, -0.60, y));
        }

        float sunDot = max(dot(dir, uSunDir), 0.0);
        float sunHalo = pow(sunDot, 11.0) * 0.34;
        float sunCore = smoothstep(0.996, 0.999, sunDot) * 1.15;
        col += uSunColor * (sunHalo + sunCore);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(skyGeo, skyMat);
  mesh.name = 'SkyDome';
  return mesh;
}

/**
 * Bake overhead + angled studio softbox reflections via PMREMGenerator.
 * Essential for authentic glossy white glints on beveled brick edges & blank studs!
 */
export function buildStudioSoftboxEnv(renderer, presetKey = 'daylight') {
  const p = PRESETS[presetKey];
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const bgGeo = new THREE.SphereGeometry(50, 28, 20);
  const bgMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uTop: { value: new THREE.Color(p.midSky) },
      uMid: { value: new THREE.Color(p.horizon) },
      uBot: { value: new THREE.Color(p.hemiGround) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uBot;
      varying vec3 vPos;
      void main() {
        float y = vPos.y;
        vec3 col = y > 0.0 ? mix(uMid, uTop, pow(y, 0.65)) : mix(uMid, uBot, pow(-y, 0.60));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(bgGeo, bgMat));

  // Crisp luminous softbox panels so every stud rim catches clean specular reflections
  const warmPanelMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...p.envWarm) });
  const coolPanelMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...p.envCool) });
  const overheadMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.75, 1.88, 2.0) });

  const keyPanel = new THREE.Mesh(new THREE.PlaneGeometry(18, 16), warmPanelMat);
  keyPanel.position.set(...p.sunDir).normalize().multiplyScalar(28);
  keyPanel.lookAt(0, 0, 0);
  envScene.add(keyPanel);

  const overheadPanel = new THREE.Mesh(new THREE.PlaneGeometry(28, 18), overheadMat);
  overheadPanel.position.set(0, 32, 4);
  overheadPanel.lookAt(0, 0, 0);
  envScene.add(overheadPanel);

  const fillPanel = new THREE.Mesh(new THREE.PlaneGeometry(20, 14), coolPanelMat);
  fillPanel.position.set(-26, 15, 18);
  fillPanel.lookAt(0, 0, 0);
  envScene.add(fillPanel);

  const rt = pmrem.fromScene(envScene, 0.02);
  pmrem.dispose();
  bgGeo.dispose();
  bgMat.dispose();
  warmPanelMat.dispose();
  coolPanelMat.dispose();
  overheadMat.dispose();
  return rt.texture;
}

/**
 * Sets up lighting rig, sky dome, softbox reflections, shadow frustum, and EffectComposer.
 */
export function setupLightingAndPost(renderer, scene, camera, brickMaterials, lightAnchors, width, height) {
  const skyDome = createSkyDome();
  scene.add(skyDome);

  // Subtle shadow-catching studio tabletop surface for Plinth staging mode
  const tabletopMat = new THREE.MeshStandardMaterial({
    color: PRESETS.daylight.tabletopBg,
    roughness: 0.90,
    metalness: 0.05,
  });
  const tabletopPlane = new THREE.Mesh(new THREE.CircleGeometry(140, 48), tabletopMat);
  tabletopPlane.rotation.x = -Math.PI / 2;
  tabletopPlane.position.y = -1.22;
  tabletopPlane.receiveShadow = true;
  tabletopPlane.name = 'StudioTabletop';
  scene.add(tabletopPlane);

  // 1. Directional key sun light with crisp 2048x2048 PCFSoftShadowMap tightly fitted to 36x36 diorama
  const sunLight = new THREE.DirectionalLight(PRESETS.daylight.sunColor, PRESETS.daylight.sunIntensity);
  sunLight.position.set(...PRESETS.daylight.sunDir);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 6;
  sunLight.shadow.camera.far = 110;
  const d = 26;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.032;
  scene.add(sunLight);

  // 2. Sky-to-ground hemisphere bounce
  const hemiLight = new THREE.HemisphereLight(
    PRESETS.daylight.hemiSky,
    PRESETS.daylight.hemiGround,
    PRESETS.daylight.hemiIntensity
  );
  scene.add(hemiLight);

  // 3. Cool opposite shadow-lift rim light (keeps left tree/bicycle shadows rich and readable)
  const rimLight = new THREE.DirectionalLight(PRESETS.daylight.rimColor, PRESETS.daylight.rimIntensity);
  rimLight.position.set(...PRESETS.daylight.rimPos);
  scene.add(rimLight);

  // 4. Warm practical point lights (accepts any scene's named anchor map or array!)
  const practicals = [];
  const addPractical = (pos, color = 0xffb248, baseIntensity = 8.0, distance = 18) => {
    if (!pos) return null;
    const pl = new THREE.PointLight(color, baseIntensity * PRESETS.daylight.practicalScale, distance, 1.7);
    pl.position.set(pos[0], pos[1], pos[2]);
    pl.userData.baseIntensity = baseIntensity;
    scene.add(pl);
    practicals.push(pl);
    return pl;
  };

  if (Array.isArray(lightAnchors)) {
    for (const spec of lightAnchors) {
      addPractical(spec.pos || spec, spec.color || 0xffb248, spec.intensity || 8.0, spec.distance || 18);
    }
  } else if (lightAnchors && typeof lightAnchors === 'object') {
    for (const pos of Object.values(lightAnchors)) {
      addPractical(pos, 0xffb248, 8.0, 18);
    }
  }

  // Warm upward courtyard bounce simulating cream tile bounce light onto matte felt puppets
  const puppetBounce = new THREE.PointLight(0xffe6b8, 2.2, 16, 1.5);
  puppetBounce.position.set(-0.5, 1.5, 6.5);
  scene.add(puppetBounce);

  // Environment cache (bake both once or lazily on switch)
  const envCache = {};
  const applyEnv = (presetKey) => {
    if (!envCache[presetKey]) {
      envCache[presetKey] = buildStudioSoftboxEnv(renderer, presetKey);
    }
    scene.environment = envCache[presetKey];
  };
  applyEnv('daylight');

  // EffectComposer: RenderPass -> BokehPass -> UnrealBloomPass -> OutputPass
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bokehPass = new BokehPass(scene, camera, {
    focus: 24.0,
    aperture: 0.00018,
    maxblur: 0.0055,
  });
  composer.addPass(bokehPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    PRESETS.daylight.bloomStrength,
    0.32,
    1.45
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  let currentLighting = 'daylight';
  let currentStaging = 'plinth';

  const applyFog = () => {
    const p = PRESETS[currentLighting];
    if (currentStaging === 'horizon') {
      scene.fog = new THREE.Fog(p.fogColor, p.fogNear, p.fogFar);
      tabletopPlane.visible = false;
    } else {
      scene.fog = null;
      tabletopPlane.visible = true;
    }
  };

  const setLightingPreset = (presetKey) => {
    const p = PRESETS[presetKey] || PRESETS.daylight;
    currentLighting = presetKey;

    skyDome.material.uniforms.uSunDir.value.set(...p.sunDir).normalize();
    skyDome.material.uniforms.uZenithColor.value.setHex(p.zenith);
    skyDome.material.uniforms.uMidSkyColor.value.setHex(p.midSky);
    skyDome.material.uniforms.uHorizonColor.value.setHex(p.horizon);
    skyDome.material.uniforms.uLowerHazeColor.value.setHex(p.lowerHaze);
    skyDome.material.uniforms.uDeepBelowColor.value.setHex(p.deepBelow);
    skyDome.material.uniforms.uSunColor.value.setHex(p.sunColor);

    sunLight.color.setHex(p.sunColor);
    sunLight.intensity = p.sunIntensity;
    sunLight.position.set(...p.sunDir);

    hemiLight.color.setHex(p.hemiSky);
    hemiLight.groundColor.setHex(p.hemiGround);
    hemiLight.intensity = p.hemiIntensity;

    rimLight.color.setHex(p.rimColor);
    rimLight.position.set(...p.rimPos);
    rimLight.intensity = p.rimIntensity;

    for (const pl of practicals) {
      pl.intensity = pl.userData.baseIntensity * p.practicalScale;
    }
    brickMaterials.lanternGlow.emissiveIntensity = p.lanternEmissive;
    brickMaterials.interiorGlow.emissiveIntensity = p.interiorEmissive;
    tabletopMat.color.setHex(p.tabletopBg);

    renderer.toneMappingExposure = p.exposure;
    bloomPass.strength = p.bloomStrength;
    applyEnv(presetKey);
    applyFog();
  };

  const setStagingLighting = (stagingKey) => {
    currentStaging = stagingKey;
    applyFog();
  };

  const setBokeh = (enabled, sliderValue = 42) => {
    bokehPass.enabled = enabled;
    // Map slider 0..100 -> subtle crisp aperture .. creamy miniature tilt-shift
    const t = Math.max(0, Math.min(1, sliderValue / 100));
    bokehPass.uniforms.aperture.value = t * t * 0.00072;
    bokehPass.uniforms.maxblur.value = 0.002 + t * 0.009;
    return enabled ? (4.0 - t * 2.9).toFixed(1) : '∞';
  };

  const updateFocusDistance = (dist) => {
    bokehPass.uniforms.focus.value = Math.max(1.5, dist);
  };

  const resize = (w, h) => {
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
    if (bokehPass.renderTargetDepth) {
      bokehPass.renderTargetDepth.setSize(w, h);
    }
  };

  const updateFlicker = (t) => {
    const p = PRESETS[currentLighting];
    const flick = 1.0 + Math.sin(t * 7.3) * 0.04 + Math.cos(t * 13.1) * 0.025;
    if (practicals[0]) {
      practicals[0].intensity = practicals[0].userData.baseIntensity * p.practicalScale * flick;
    }
  };

  return {
    composer,
    bokehPass,
    skyDome,
    sunLight,
    tabletopPlane,
    setLightingPreset,
    setStagingLighting,
    setBokeh,
    updateFocusDistance,
    resize,
    updateFlicker,
  };
}
