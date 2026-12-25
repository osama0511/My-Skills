import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const PRESETS = {
  // Calibrated per threejs-scene-director lighting-and-separation.md:
  // Zero AmbientLight, HemisphereLight capped within mood (<=0.50 Natural / <=0.25 Dramatic),
  // Kelvin split |K_key - K_fill| >= 3500K, opposite-side Rim at theta = -keySide*150 deg,
  // and physical decay = 2 on practicals + ground bounce!
  daylight: {
    zenith: 0x5a9cd4,
    midSky: 0x99cdf0,
    horizon: 0xf4ead6,
    lowerHaze: 0xd4e2ec,
    deepBelow: 0x527594,
    sunColor: 0xffebd2,      // 4800K Crisp Daylight Exterior Key (never #FFFFFF)
    sunDir: [34, 34, 24],    // theta ~ +45 deg, phi ~ 40 deg (canonical 3/4 Rembrandt key!)
    sunIntensity: 2.85,
    hemiSky: 0x9bc3fa,       // 8500K Clear Sky fill
    hemiGround: 0x6b5b45,    // Warm cobblestone/sandstone ground bounce
    hemiIntensity: 0.44,     // Strictly <= 0.50 Natural mood cap
    fillColor: 0x8fb8f5,     // 8500K opposite cool fill (-keySide * 55 deg, phi 16 deg)
    fillPos: [-32, 14, 22],
    fillIntensity: 0.42,
    rimColor: 0xfff4df,      // Crisp opposite-side Silhouette Rim (-keySide * 150 deg, phi 35 deg)
    rimPos: [-22, 22, -26],
    rimIntensity: 1.35,
    practicalScale: 0.90,
    lanternEmissive: 1.55,
    interiorEmissive: 1.35,
    exposure: 0.82,
    fogColor: 0xe2ebf2,
    fogNear: 28,             // Zero haze on FG/MG puppets (d <= 20), 35-55% aerial lift on BG!
    fogFar: 94,
    tabletopBg: 0x151c26,
    bloomStrength: 0.08,
    envWarm: [2.5, 2.28, 1.92],
    envCool: [1.15, 1.48, 1.85],
  },
  golden: {
    zenith: 0x264b84,
    midSky: 0x7685b2,
    horizon: 0xffb062,
    lowerHaze: 0xdf9866,
    deepBelow: 0x32253a,
    sunColor: 0xffc478,      // 3100K Golden Hour Dramatic Key
    sunDir: [38, 18, 18],    // Dramatic cross/raking azimuth + low golden elevation
    sunIntensity: 3.45,
    hemiSky: 0x8da4d9,
    hemiGround: 0x5a3e2b,
    hemiIntensity: 0.24,     // Strictly <= 0.25 Dramatic mood cap (K:F ~ 7:1!)
    fillColor: 0x6b86c4,     // 9000K cool twilight opposite fill
    fillPos: [-32, 12, 20],
    fillIntensity: 0.24,
    rimColor: 0xffd99e,      // Warm golden backlight rim separating 2.5D silhouette
    rimPos: [-24, 18, -28],
    rimIntensity: 1.95,
    practicalScale: 2.35,
    lanternEmissive: 2.85,
    interiorEmissive: 2.50,
    exposure: 0.84,
    fogColor: 0xdda27c,
    fogNear: 28,
    fogFar: 88,
    tabletopBg: 0x18131b,
    bloomStrength: 0.16,
    envWarm: [3.1, 2.0, 1.25],
    envCool: [0.95, 1.2, 2.0],
  },
};

/**
 * Physical intensity scaling for Three.js PointLight / SpotLight with decay = 2
 * (threejs-scene-director lighting-and-separation.md §1.3).
 */
export function physicalLightIntensity(targetIrradiance, distanceToSubject, decay = 2) {
  if (decay === 0) return targetIrradiance;
  return targetIrradiance * Math.pow(Math.max(distanceToSubject, 0.25), decay);
}

/**
 * Quantitative Figure-Ground Separation Audit (threejs-scene-director §4.4).
 */
export function auditFigureGroundSeparation(L_subj, L_bg) {
  const deltaL = Math.abs(L_subj - L_bg);
  const cr = (Math.max(L_subj, L_bg) + 0.05) / (Math.min(L_subj, L_bg) + 0.05);
  const zoneSubj = 10 * Math.pow(Math.max(L_subj, 0), 1 / 2.2);
  const zoneBg = 10 * Math.pow(Math.max(L_bg, 0), 1 / 2.2);
  const deltaZone = Math.abs(zoneSubj - zoneBg);
  return {
    passed: deltaL >= 0.12 && cr >= 2.2 && deltaZone >= 2.0,
    strong: deltaL >= 0.20 && cr >= 3.0 && deltaZone >= 2.8,
    polarity: L_subj >= L_bg ? 'light-over-dark' : 'dark-over-light',
    deltaL: +deltaL.toFixed(3),
    contrastRatio: +cr.toFixed(2),
    deltaZone: +deltaZone.toFixed(2),
  };
}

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
  sunLight.shadow.camera.far = 130;
  const d = 38;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.036;
  scene.add(sunLight);

  // 2. Sky-to-ground hemisphere bounce
  const hemiLight = new THREE.HemisphereLight(
    PRESETS.daylight.hemiSky,
    PRESETS.daylight.hemiGround,
    PRESETS.daylight.hemiIntensity
  );
  scene.add(hemiLight);

  // 3. Opposite-side Cool Sky Fill (castShadow = false, Kelvin split >= 3500K!)
  const fillLight = new THREE.DirectionalLight(PRESETS.daylight.fillColor, PRESETS.daylight.fillIntensity);
  fillLight.position.set(...PRESETS.daylight.fillPos);
  fillLight.castShadow = false;
  scene.add(fillLight);

  // 4. Dedicated Opposite-Side Silhouette Rim Light (theta = -keySide*150 deg, phi = 35 deg, castShadow = false!)
  //    Paired with cylindrical normal map on 2.5D puppets -> crisp figure-ground edge separation!
  const rimLight = new THREE.DirectionalLight(PRESETS.daylight.rimColor, PRESETS.daylight.rimIntensity);
  rimLight.position.set(...PRESETS.daylight.rimPos);
  rimLight.castShadow = false;
  scene.add(rimLight);

  // 5. Warm practical point lights using physical inverse-square decay = 2
  const practicals = [];
  const addPractical = (pos, color, targetE, distance) => {
    const baseI = physicalLightIntensity(targetE, 3.2, 2);
    const pl = new THREE.PointLight(color, baseI * PRESETS.daylight.practicalScale, distance, 2);
    pl.position.set(pos[0], pos[1], pos[2]);
    pl.userData.baseIntensity = baseI;
    pl.castShadow = false;
    scene.add(pl);
    practicals.push(pl);
    return pl;
  };

  const anchorList = Object.values(lightAnchors || {}).filter((a) => Array.isArray(a) && a.length >= 3);
  const practicalSpecs = [
    { color: 0xffb84d, targetE: 1.15, distance: 20 },
    { color: 0xffa042, targetE: 0.95, distance: 18 },
    { color: 0xffa648, targetE: 0.85, distance: 18 },
    { color: 0xffb64c, targetE: 0.80, distance: 16 },
  ];
  for (let i = 0; i < practicalSpecs.length; i++) {
    const pos = anchorList[i] || [0, 5, 0];
    const spec = practicalSpecs[i];
    addPractical(pos, spec.color, spec.targetE, spec.distance);
  }

  // Localized Warm Ground Bounce (PointLight with physical decay = 2, y > 0.15 lifting underside of felt puppets!)
  const puppetBounce = new THREE.PointLight(
    0xffe0b2,
    physicalLightIntensity(0.42, 3.2, 2),
    12,
    2
  );
  puppetBounce.position.set(-0.35, 1.2, 10.6);
  puppetBounce.castShadow = false;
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

    fillLight.color.setHex(p.fillColor);
    fillLight.position.set(...p.fillPos);
    fillLight.intensity = p.fillIntensity;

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

  const setBokeh = (enabled, sliderValue = 68) => {
    bokehPass.enabled = enabled;
    // Exact BokehShader.js calibration: dofblur = clamp((focus + viewZ) * aperture, -maxblur, maxblur)
    // At slider=68: aperture=0.0038, maxblur=0.016 -> tack-sharp hero puppets, silky 3-7px miniature f/2.0 background bokeh!
    const t = Math.max(0, Math.min(1, sliderValue / 100));
    bokehPass.uniforms.aperture.value = t * t * 0.0082;
    bokehPass.uniforms.maxblur.value = 0.004 + t * 0.0175;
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

  const setPracticalAnchors = (anchors, bouncePos = null) => {
    const vals = Object.values(anchors || {});
    for (let i = 0; i < practicals.length; i++) {
      if (vals[i]) {
        practicals[i].position.set(vals[i][0], vals[i][1], vals[i][2]);
      }
    }
    if (bouncePos) {
      puppetBounce.position.set(bouncePos[0], bouncePos[1], bouncePos[2]);
    }
  };

  return {
    composer,
    bokehPass,
    bloomPass,
    skyDome,
    sunLight,
    hemiLight,
    fillLight,
    rimLight,
    tabletopPlane,
    setLightingPreset,
    setStagingLighting,
    setPracticalAnchors,
    setBokeh,
    updateFocusDistance,
    resize,
    updateFlicker,
  };
}
