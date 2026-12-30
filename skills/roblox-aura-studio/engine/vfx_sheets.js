// Pure 3D Volumetric VFX Flipbook Bridge for the Aura Monte-Carlo WebGL2 Engine:
// Renders ANY of the 5,000 NAAG Studio (`intelfy-vfx`) 1024x1024 8x8 transparent flipbook VFX
// in true 3D GLSL3 space with HDR Bloom, zero shadow casting, and full slow-motion `ts` compatibility.
// (Note: Flat 2D pixel-art stickers are intentionally excluded to preserve 100% 3D cinema immersion!)
import { THREE, mat } from "./gl.js";

async function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
}

export async function loadFlipbook3D(specUrl) {
  const spec = typeof specUrl === "string" ? await (await fetch(specUrl)).json() : specUrl;
  const imgUrl = spec.file.startsWith("/") ? spec.file : `/${spec.file}`;
  const img = await loadImage(imgUrl);
  const tex = new THREE.Texture(img);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.flipY = false; // Explicit top-down sprite row UV mapping in GLSL3
  tex.needsUpdate = true;
  return new AuraFlipbook3D(spec, tex);
}

export class AuraFlipbook3D {
  constructor(spec, tex) {
    this.spec = spec;
    this.tex = tex;
    const g = new THREE.PlaneGeometry(1, 1);
    const pos = g.attributes.position;
    const col = new Float32Array(pos.count * 4);
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) + 0.5;
      const v = 0.5 - pos.getY(i);
      col.set([u, v, 0, 1], i * 4);
    }
    g.setAttribute("col", new THREE.BufferAttribute(col, 4));

    // GLSL3 MAT==30: unlit HDR flipbook shader (premultiplied alpha -> triggers Aura 4-level Bloom!)
    this.mat = mat(30, {
      vc: 1,
      tex,
      blend: 1,
      uF: [0, 0, 1 / spec.columns, 1 / spec.rows],
      kA: 1.5,
      kB: 1.0,
      code: `{
        vec2 uv = uF.xy + vC.xy * uF.zw;
        vec4 s4 = texture(uTex, uv);
        float a = s4.a * kB;
        if (a < 0.01) discard;
        vec3 lin = pow(max(s4.rgb, vec3(0.0)), vec3(2.2)) * cA * kA;
        oC = vec4(lin * a, a);
        return;
      }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(1); // Layer 1 = never casts shadows!
    this.mesh.renderOrder = 20;
    this.mesh.visible = false;
  }

  _show(idx, pos, camOrQuat, opts = {}) {
    const s = this.spec;
    const fIdx = Math.max(0, Math.min(s.tiles - 1, idx));
    const col = fIdx % s.columns;
    const row = Math.floor(fIdx / s.columns);
    this.mat.U.uF.value.set(col / s.columns, row / s.rows, 1 / s.columns, 1 / s.rows);
    this.mat.U.kA.value = opts.glow ?? 1.8;
    this.mat.U.kB.value = opts.opacity ?? 1.0;
    if (opts.tint) {
      const c = new THREE.Color(opts.tint);
      this.mat.U.cA.value.set(c.r, c.g, c.b);
    } else {
      this.mat.U.cA.value.set(1, 1, 1);
    }

    const sz = opts.scale ?? Math.max(12, (s.sizeStuds ?? 12) * 1.4);
    const aspect = s.aspect ?? 1;
    if (Array.isArray(pos)) this.mesh.position.set(pos[0], pos[1], pos[2]);
    else this.mesh.position.copy(pos);
    this.mesh.scale.set(sz * aspect, sz, 1);

    if (opts.rot) {
      this.mesh.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
    } else if (camOrQuat) {
      if (camOrQuat.p && camOrQuat.t) this.mesh.lookAt(camOrQuat.p);
      else if (camOrQuat.pos) this.mesh.lookAt(camOrQuat.pos);
      else if (camOrQuat.isCamera) this.mesh.quaternion.copy(camOrQuat.quaternion);
    }
    this.mesh.visible = true;
  }

  burstAt(t, triggerT, pos, cam, opts = {}) {
    const speed = opts.speed ?? 1;
    const dt = (t - triggerT) * speed;
    const dur = this.spec.tiles / Math.max(1, this.spec.fps);
    if (dt < 0 || dt >= dur) {
      this.mesh.visible = false;
      return;
    }
    this._show(Math.floor(dt * this.spec.fps), pos, cam, opts);
  }

  loopAt(t, pos, cam, opts = {}) {
    const speed = opts.speed ?? 1;
    const idx = Math.floor((((t * speed * this.spec.fps) % this.spec.tiles) + this.spec.tiles) % this.spec.tiles);
    this._show(idx, pos, cam, opts);
  }
}
