// vfx_director.js — Declarative Scene VFX Pool, Impact Sync & Quiet-SFX Marker Exporter (V8.5)
// Lets any agent schedule multiple 3D VFX templates cleanly in 5 lines, automatically syncing:
//   - Deterministic pure-function-of-time updates (`director.update(ts, cam)`)
//   - Aggregated camera shake / flash / hitStop impulse (`director.getCameraImpulse(ts)`)
//   - Quiet-SFX (`ERR-19` compliant, gain 0.07..0.15) marker list (`director.exportSfxCues()`)
import { grp } from "./gl.js";
import { createVfxTemplate, VFX_CATALOG } from "./vfx_templates.js";

const { max, exp } = Math;

export function createVfxDirector(X = null, name = "vfx_director") {
  const root = grp();
  const entries = [];
  if (X && typeof X.own === "function") X.own(name, root);

  function _register(templateId, cfg) {
    const fx = createVfxTemplate(templateId, cfg.initOpts ?? {});
    root.add(fx.root);
    const metaInfo = VFX_CATALOG.find((c) => c.id === templateId) || {};
    const item = { templateId, fx, metaInfo, ...cfg };
    entries.push(item);
    return item;
  }

  // Schedule a one-shot impact / slash / explosion / heal / telegraph / reward burst
  function addOneShot(templateId, triggerT, pos, opts = {}) {
    return _register(templateId, { mode: "oneshot", triggerT, pos, opts });
  }

  // Schedule a projectile flying from `fromPt` -> `toPt` at `speedUnits`, auto-detonating on arrival!
  function addProjectile(templateId, startT, fromPt, toPt, speedUnits = 24, opts = {}) {
    const dx = (toPt[0] ?? toPt.x) - (fromPt[0] ?? fromPt.x);
    const dy = (toPt[1] ?? toPt.y) - (fromPt[1] ?? fromPt.y);
    const dz = (toPt[2] ?? toPt.z) - (fromPt[2] ?? fromPt.z);
    const dist = Math.hypot(dx, dy, dz);
    const arriveT = startT + dist / max(2.0, speedUnits);
    return _register(templateId, { mode: "projectile", startT, arriveT, fromPt, toPt, speedUnits, opts });
  }

  // Schedule a dynamic point-to-point chain/beam (`fromPt` & `toPt` may be arrays, Vector3, or `(ts)=>pt` functions!)
  function addChain(templateId, triggerT, fromPt, toPt, opts = {}) {
    return _register(templateId, { mode: "chain", triggerT, fromPt, toPt, opts });
  }

  // Schedule a looping boss/hero aura active between `[startT, endT]`
  function addLoop(templateId, startT, endT, pos, opts = {}) {
    return _register(templateId, { mode: "loop", startT, endT, pos, opts });
  }

  function _evalPt(p, ts) {
    return typeof p === "function" ? p(ts) : p;
  }

  function update(ts, cam = null) {
    root.visible = true;
    for (let i = 0; i < entries.length; i++) {
      const it = entries[i];
      const o = cam ? { ...it.opts, cam } : it.opts;
      if (it.mode === "oneshot") {
        it.fx.update(ts, it.triggerT, _evalPt(it.pos, ts), o);
      } else if (it.mode === "projectile") {
        it.fx.shoot(ts, it.startT, _evalPt(it.fromPt, ts), _evalPt(it.toPt, ts), it.speedUnits, o);
      } else if (it.mode === "chain") {
        it.fx.reach(ts, it.triggerT, _evalPt(it.fromPt, ts), _evalPt(it.toPt, ts), o);
      } else if (it.mode === "loop") {
        if (ts >= it.startT && ts <= it.endT) {
          it.fx.loop(ts, _evalPt(it.pos, ts), o);
        } else {
          it.fx.hide();
        }
      }
    }
  }

  function hideAll() {
    for (let i = 0; i < entries.length; i++) entries[i].fx.hide();
    root.visible = false;
  }

  /**
   * Computes camera impact feedback `{ shake, flash, hitStop }` at story time `ts`
   * from every scheduled VFX's authored impact timestamps!
   */
  function getCameraImpulse(ts) {
    let shake = 0;
    let flash = 0;
    let hitStop = false;
    for (let i = 0; i < entries.length; i++) {
      const it = entries[i];
      const sp = it.opts?.speed ?? 1.0;
      const evs = it.mode === "projectile"
        ? it.fx.getEvents(it.arriveT, sp)
        : it.mode === "oneshot" || it.mode === "chain"
          ? it.fx.getEvents(it.triggerT, sp, it.opts?.warning)
          : [];
      for (let j = 0; j < evs.length; j++) {
        const dt = ts - evs[j].time;
        if (dt >= 0 && dt < 0.45) {
          shake = max(shake, evs[j].strength * 0.72 * exp(-dt * 9.5));
          if (dt < 0.08 && evs[j].strength >= 0.8) {
            flash = max(flash, evs[j].strength * 0.32 * exp(-dt * 28));
          }
          if (dt < 0.048 && evs[j].strength >= 0.9) hitStop = true; // 48ms V7.2 Hit-Stop!
        }
      }
    }
    return { shake, flash, hitStop };
  }

  /**
   * Exports ERR-19 Quiet-SFX cues (strictly subtle gains `0.07..0.15`, ZERO wave-wind!)
   * ready to merge into `sound_v2.mjs` manifests.
   */
  function exportSfxCues() {
    const cues = [];
    for (let i = 0; i < entries.length; i++) {
      const it = entries[i];
      const sp = it.opts?.speed ?? 1.0;
      const hint = it.metaInfo?.sfxHint ?? { kind: "impact", gain: 0.11 };
      const evs = it.mode === "projectile"
        ? it.fx.getEvents(it.arriveT, sp)
        : it.mode === "oneshot" || it.mode === "chain"
          ? it.fx.getEvents(it.triggerT, sp, it.opts?.warning)
          : [];
      for (const e of evs) {
        cues.push({
          t: Number(e.time.toFixed(3)),
          template: it.templateId,
          event: e.name,
          kind: hint.kind,
          gain: Number((hint.gain * (0.7 + 0.3 * e.strength)).toFixed(3)),
        });
      }
    }
    return cues.sort((a, b) => a.t - b.t);
  }

  return {
    root,
    entries,
    addOneShot,
    addProjectile,
    addChain,
    addLoop,
    update,
    hideAll,
    getCameraImpulse,
    exportSfxCues,
  };
}
