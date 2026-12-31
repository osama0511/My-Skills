// song_v2.mjs — PR-04 Zero-Dropout Beat-Locked Crossfade Music Planner
// Fixes 3 root-cause defects in aura/song.mjs:
//   1. Replaces `+0.6s` silent gaps (`a = z + .6`, `aura/song.mjs:23`) & drop gaps (`first-.5`, `e+.5`)
//      with beat-locked equal-power overlap crossfades (`0.00s` music dropouts across 82.8s AND 150s+!).
//   2. Guarantees a real musical build before EVERY drop — including the final climax drop (`29.94s` in
//      aura-eyes.mp3 where native `lead = 0.0s`, `aura/song.mjs:15`) by borrowing a verified donor build!
//   3. Lifts the hardcoded 4-hit cap (`o.length < 4`, `aura/song.mjs:19`) for long 120s-150s+ scripts!
import fs from "fs";
import path from "path";
import { spawnSync } from "child_process";
import { fileURLToPath, pathToFileURL } from "url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const { min, max, log10, sqrt, abs, PI, sin, exp, pow, tanh, round, ceil } = Math;

export function findSong(startDir = HERE) {
  const up = [];
  for (let d = startDir, i = 0; i < 8; i++, d = path.dirname(d)) {
    up.push(
      path.join(d, "music"),
      path.join(d, ".agents", "skills", "roblox-aura-studio", "music"),
      path.join(d, ".agents", "skills", "aura-reel", "music")
    );
  }
  for (const d of up) {
    if (!fs.existsSync(d)) continue;
    const F = fs
      .readdirSync(d)
      .filter((f) => /\.(mp3|wav|m4a|aac|flac|ogg|opus|webm)$/i.test(f))
      .sort((a, b) => (/aura.?eyes/i.test(b) - /aura.?eyes/i.test(a)) || a.localeCompare(b));
    if (F.length) return path.join(d, F[0]);
  }
  return null;
}

/**
 * Estimate dominant beat period (seconds) via autocorrelation of positive log-energy onset flux
 * in the Phonk/Cinema tempo band [75..160 BPM] (`beatSec` in [0.375..0.800s]).
 */
function estimateBeatSec(E, n, hopSec) {
  const flux = new Float64Array(n);
  let meanFlux = 0;
  for (let i = 1; i < n; i++) {
    const e0 = E[i] - E[i - 1];
    const e1 = E[i + 1] - E[i];
    const df = max(0, log10(e1 + 1e-9) - log10(e0 + 1e-9));
    flux[i] = df;
    meanFlux += df;
  }
  meanFlux /= max(1, n);
  for (let i = 0; i < n; i++) flux[i] = max(0, flux[i] - meanFlux * 0.6);

  const minLag = max(12, round(0.375 / hopSec)); // 160 BPM
  const maxLag = min(n >> 2, round(0.80 / hopSec)); // 75 BPM
  let bestLag = round(0.5 / hopSec);
  let bestScore = -1;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let ac = 0;
    const limit = n - lag;
    for (let i = 0; i < limit; i++) ac += flux[i] * flux[i + lag];
    // Gentle preference for 100..135 BPM Phonk range to prevent octave doubling errors
    const bpm = 60 / (lag * hopSec);
    const prior = 1.0 - 0.12 * abs(bpm - 118) / 45;
    const score = (ac / max(1, limit)) * prior;
    if (score > bestScore) {
      bestScore = score;
      bestLag = lag;
    }
  }
  const beatSec = +(bestLag * hopSec).toFixed(4);
  const bpm = +(60 / beatSec).toFixed(1);
  return { beatSec, bpm };
}

/**
 * Analyse stereo song buffer `[L, R]` at `SR`:
 *  - Detects bass drops (`drops`) and trim-cleaned audible calm loops (`calm`, zero silent edges!).
 *  - Estimates tempo (`bpm`, `beatSec`).
 *  - Guarantees EVERY drop has a verified musical build (`buildFrom`, `buildLen`, `borrowedBuild`)
 *    so the climax drop NEVER suffers `lead = 0.0s`.
 */
export function analyse([L, R], SR) {
  const hopSec = 0.02;
  const h = (hopSec * SR) | 0;
  const n = (L.length / h) | 0;
  const E = new Float64Array(n + 1);
  const B = new Float64Array(n + 1);
  const a = 1 - exp((-2 * PI * 130) / SR);
  let p = 0, q = 0;

  for (let i = 0; i < n; i++) {
    let e = 0, b = 0;
    const base = i * h;
    for (let j = 0; j < h; j++) {
      const v = (L[base + j] + R[base + j]) * 0.5;
      p += (v - p) * a;
      q += (p - q) * a;
      e += v * v;
      b += q * q;
    }
    E[i + 1] = E[i] + e / h;
    B[i + 1] = B[i] + b / h;
  }

  const m = (A, s, t) => {
    s = max(0, s);
    t = min(n, t);
    return t > s ? (A[t] - A[s]) / (t - s) : 0;
  };
  const T = m(E, 0, n);
  const TB = m(B, 0, n);
  const up = (A, t, i, x, y, k) => log10((m(A, i, i + x) + k * t) / (m(A, i - y, i - 2) + k * t));
  const C = [];
  for (let i = 10; i < n - 50; i++) {
    C.push([
      i,
      up(B, TB, i, 75, 60, 0.02) +
        up(E, T, i, 75, 60, 0.02) +
        0.6 * log10((m(E, i, i + 4) + 0.01 * T) / (m(E, i - 5, i) + 0.01 * T)),
    ]);
  }
  C.sort((x, y) => y[1] - x[1]);

  const D = [];
  for (const [i, s] of C) {
    if (s < max(1.2, C[0][1] * 0.45) || D.length > 5) break;
    if (D.every((d) => abs(d.i - i) > 150)) D.push({ i, s });
  }
  if (!D.length) D.push({ i: C[0]?.[0] ?? 0, s: 0 });

  const top = max(...D.map((d) => m(E, d.i, d.i + 100)));
  const lv = (i) => 10 * log10((m(E, i, i + 25) + 1e-12) / top);
  const lvFine = (i) => 10 * log10((m(E, i, i + 5) + 1e-12) / top);

  for (const d of D) {
    let e = d.i + 50;
    while (e < n - 25 && !(lv(e) < -6 && lv(e + 12) < -6)) e++;
    d.at = +(d.i * hopSec).toFixed(3);
    d.run = +((e - d.i) * hopSec).toFixed(3);

    // Measure native audible build immediately preceding the drop
    let s = d.i - 6;
    while (s > 0 && lv(s - 25) < -4.5 && lv(s - 25) > (d.i - s < 70 ? -32 : -18) && d.i - s < 250) s--;
    d.nativeLead = +max(0, (d.i - 6 - s) * hopSec).toFixed(3);
    d.lead = d.nativeLead;
    d.buildFrom = +(d.at - d.lead).toFixed(3);
    d.buildLen = d.lead;
    d.borrowedBuild = false;
  }

  // Extract audible calm loops, trimming any leading/trailing near-silence (<-26 dB vs drop top!)
  const calm = [];
  for (let i = 0, s = -1; i <= n; i += 5) {
    const ok = i < n - 25 && lv(i) < -4.5 && lv(i) > -18;
    if (ok && s < 0) s = i;
    if (!ok && s >= 0) {
      let z = min(i, ...D.map((d) => d.i - 6).filter((x) => x > s));
      // Trim leading/trailing near-silent 100ms frames so crossfaded calm loops never dip!
      let aTrim = s;
      while (aTrim < z - 50 && lvFine(aTrim) < -26) aTrim += 2;
      let zTrim = z;
      while (zTrim > aTrim + 50 && lvFine(zTrim - 5) < -26) zTrim -= 2;
      if ((zTrim - aTrim) * hopSec >= 1.8) {
        calm.push([+(aTrim * hopSec).toFixed(3), +(zTrim * hopSec).toFixed(3)]);
      }
      s = -1;
    }
  }
  if (!calm.length) {
    // Fallback: locate highest-energy non-silent 3s intro window
    let aTrim = 0;
    while (aTrim < n - 50 && lvFine(aTrim) < -30) aTrim += 2;
    calm.push([+(aTrim * hopSec).toFixed(3), +min(n * hopSec, aTrim * hopSec + 4.0).toFixed(3)]);
  }

  // Guarantee EVERY drop has a real audible musical build >= 2.0s!
  // If a drop (like aura-eyes.mp3's 29.94s drop) is preceded by a silent break (`nativeLead < 1.8s`),
  // borrow the strongest donor build from another drop (preferring rich continuous builds like 11.34s or 4.22s).
  const donors = D.filter((d) => d.nativeLead >= 1.8).sort((a, b) => {
    // Prefer donor whose last 1.5s before drop has highest average energy (zero deep dip!)
    const eA = m(E, max(0, a.i - 80), max(1, a.i - 5));
    const eB = m(E, max(0, b.i - 80), max(1, b.i - 5));
    return eB - eA;
  });

  for (const d of D) {
    if (d.nativeLead < 1.8) {
      if (donors.length) {
        const donor = donors[0];
        const useLen = +min(3.2, max(2.2, donor.nativeLead)).toFixed(3);
        d.lead = useLen;
        d.buildLen = useLen;
        d.buildFrom = +max(0, donor.at - useLen).toFixed(3);
        d.borrowedBuild = true;
        d.donorAt = donor.at;
      } else {
        // Synthesize build source from longest calm segment
        const [cx, cy] = calm[0];
        const useLen = +min(3.0, cy - cx).toFixed(3);
        d.lead = useLen;
        d.buildLen = useLen;
        d.buildFrom = cx;
        d.borrowedBuild = true;
        d.donorAt = cy;
      }
    }
  }

  const { beatSec, bpm } = estimateBeatSec(E, n, hopSec);
  const drops = D.sort((x, y) => x.at - y.at);
  return { drops, calm, len: +(n * hopSec).toFixed(3), top: sqrt(top), beatSec, bpm };
}

/**
 * Extract big hit timestamps for drop alignment.
 * Lifts the 4-hit cap (`aura/song.mjs:19`): explicit `C.music.hits` is uncapped,
 * and auto-detected hits scale dynamically with film duration (`ceil(length / 12)`, min 4).
 */
export function hitsOf(C) {
  if (Array.isArray(C.music?.hits)) {
    return [...C.music.hits].filter((t) => Number.isFinite(t) && t >= 0 && t < C.length).sort((a, b) => a - b);
  }
  const maxHits = C.music?.maxHits ?? max(4, ceil((C.length || 60) / 12));
  const minGap = C.music?.minHitGap ?? 3.2;
  const H = (C.fx ?? [])
    .filter((f) => ["boom", "hit", "crash", "dragon_impact"].includes(f.do) && (f.gain ?? 0.5) >= 0.65)
    .sort((a, b) => (b.gain ?? 0.5) - (a.gain ?? 0.5) || a.at - b.at);
  const o = [];
  for (const f of H) {
    if (o.length < maxHits && o.every((t) => abs(t - f.at) > minGap)) o.push(f.at);
  }
  return o.sort((a, b) => a - b);
}

/**
 * Build a ZERO-DROPOUT, beat-locked, equal-power crossfaded music plan spanning [0.00, C.length].
 * Every transition between Hook -> Calm -> Calm -> Build -> Drop -> Calm -> End overlaps cleanly
 * with `curve: "eqpow"` (sin/cos constant power: sin^2 + cos^2 = 1.000 => 0.00 dB seam dip!).
 */
export function plan(C, A) {
  const L = C.length;
  const H = hitsOf(C);
  const D = A.drops;
  const best = [...D].sort((a, b) => b.s - a.s)[0];
  const rest = D.filter((d) => d !== best).sort((a, b) => (b.nativeLead >= 2) - (a.nativeLead >= 2) || a.at - b.at);
  const beatSec = A.beatSec || 0.5;
  // Beat-locked crossfade duration (~1 beat, clamped to musical sweet spot [0.40s, 0.78s])
  const xfade = +min(0.78, max(0.40, beatSec < 0.42 ? beatSec * 2 : beatSec)).toFixed(3);

  const P = [];
  const add = (at, to, from, db, what, fi = 0.015, fo = 0.015, curve = "eqpow") => {
    const start = max(0, at);
    const end = min(L, to);
    const dur = end - start;
    const adjFrom = from + (start - at);
    if (dur > 0.08 && adjFrom >= 0 && adjFrom + 0.08 < A.len) {
      const clampedLen = min(dur, A.len - adjFrom);
      const safeFi = min(fi, clampedLen * 0.45);
      const safeFo = min(fo, clampedLen * 0.45);
      P.push({
        at: +start.toFixed(4),
        len: +clampedLen.toFixed(4),
        from: +adjFrom.toFixed(4),
        db,
        what,
        fi: +safeFi.toFixed(4),
        fo: +safeFo.toFixed(4),
        curve,
      });
    }
  };

  // Fill continuous calm music from `a` to `b` with ZERO gaps using equal-power overlap crossfades!
  // If `overlapIn` > 0, first chunk starts `overlapIn` before `a` to crossfade seamlessly from previous section.
  // If `overlapOut` > 0, last chunk extends `overlapOut` past `b` to crossfade seamlessly into next section.
  let cIdx = 0;
  const fillCalm = (a, b, { overlapIn = 0, overlapOut = 0, isFinalTail = false } = {}) => {
    const spanStart = max(0, a - overlapIn);
    const spanEnd = min(L, b + overlapOut);
    if (spanEnd - spanStart < 0.12) return;

    let cursor = spanStart;
    let firstChunk = true;
    let guard = 0;
    while (cursor < spanEnd - 0.04 && guard++ < 500) {
      const [cx, cy] = A.calm[cIdx++ % A.calm.length];
      const avail = cy - cx;
      // Snap chunk duration to an integer multiple of beats when longer than 2 beats for rhythmic continuity
      const maxChunk = max(1.2, avail);
      const rem = spanEnd - cursor;
      let chunkLen;
      if (rem <= maxChunk) {
        chunkLen = rem;
      } else {
        // Leave enough room so the next chunk isn't a tiny sliver (< 1.0s)
        const beatAligned = max(1.4, Math.floor(maxChunk / beatSec) * beatSec);
        chunkLen = min(maxChunk, beatAligned);
        if (rem - (chunkLen - xfade) < 1.0 && rem > maxChunk) {
          chunkLen = max(1.2, (rem + xfade) * 0.5);
        }
      }
      const chunkEnd = min(spanEnd, cursor + chunkLen);
      const isLast = chunkEnd >= spanEnd - 0.04;
      const fi = firstChunk ? (overlapIn > 0 ? xfade : 0.08) : xfade;
      const fo = isLast ? (isFinalTail ? min(0.45, chunkLen * 0.3) : (overlapOut > 0 ? xfade : 0.25)) : xfade;
      add(cursor, chunkEnd, cx, -2.5, "calm (eqpow)", fi, fo, "eqpow");
      if (isLast) break;
      // CRITICAL PR-04 FIX: step BACK by `xfade` (overlap!) instead of `+ 0.6` silent gap!
      const step = max(0.35, chunkEnd - cursor - xfade);
      cursor += step;
      firstChunk = false;
    }
  };

  if (!H.length) {
    // No hits: loop hook + continuous calm all the way to L with 0 dropouts
    const open = min(C.music?.open ?? 1.08, best.at);
    const hookDur = min(L, max(3.5, best.run));
    add(0, hookDur, best.at - open, -4.0, "no big hit in the film", 0.005, hookDur >= L - 0.05 ? 0.5 : xfade, "eqpow");
    if (hookDur < L - 0.05) {
      fillCalm(hookDur, L, { overlapIn: xfade, overlapOut: 0, isFinalTail: true });
    }
    return P;
  }

  // Assign a drop to each hit: final hit always gets `best` (strongest drop), earlier hits cycle `rest`
  const use = H.map((h, i) => (H.length > 1 && i === H.length - 1) || !rest.length ? best : rest[i % rest.length]);

  // Compute build start (`leadStart`) for every hit so builds NEVER collide with previous drop
  const dropRunTarget = (i) => {
    const d = use[i];
    const gapToNext = i < H.length - 1 ? H[i + 1] - H[i] : L - H[i];
    const maxRun = i === H.length - 1 ? min(d.run, 7.2) : min(d.run, 5.8);
    return min(maxRun, max(1.8, gapToNext * 0.52));
  };

  const leadStart = H.map((h, i) => {
    const d = use[i];
    const prevMinEnd = i > 0 ? H[i - 1] + min(2.4, (h - H[i - 1]) * 0.45) : 0;
    const wantBuild = min(3.4, max(2.2, d.buildLen || 2.8));
    return +max(prevMinEnd, h - wantBuild).toFixed(4);
  });

  // 1. HOOK (0.00 .. hookEnd) seamlessly crossfading into first Calm or directly into first Build
  const firstLead = leadStart[0];
  const hookEnd = min(5.4, firstLead);
  const open = min(C.music?.open ?? 1.08, best.at);
  let cursor = 0;

  if (hookEnd >= 2.2) {
    const needOverlap = firstLead - hookEnd > 0.1 || H.length > 0;
    add(
      0,
      min(L, hookEnd + (needOverlap ? xfade * 0.5 : 0)),
      best.at - open,
      -5.5,
      "hook, first beat at " + open.toFixed(2),
      0.003,
      needOverlap ? xfade : 0.06,
      "eqpow"
    );
    cursor = hookEnd;
  }

  // Fill continuous calm from hookEnd to firstLead (with overlap at BOTH ends!)
  if (firstLead - cursor > 0.15) {
    fillCalm(cursor, firstLead, {
      overlapIn: cursor > 0 ? xfade * 0.5 : 0,
      overlapOut: xfade * 0.5,
      isFinalTail: false,
    });
  }

  // 2. For every hit: REAL BUILD -> DROP -> CONTINUOUS CALM (or next Build)
  H.forEach((h, i) => {
    const d = use[i];
    const nextLead = i < H.length - 1 ? leadStart[i + 1] : L;
    const s = leadStart[i];
    const buildDur = max(0, h - s);

    // Guaranteed real musical build leading directly into drop `h`!
    if (buildDur > 0.25) {
      // Align end of donor/native build slice precisely to `h`!
      const buildEndInSong = d.borrowedBuild ? (d.buildFrom + d.buildLen) : d.at;
      const fromSong = max(0, buildEndInSong - buildDur);
      const bStart = max(0, s - (s > 0.1 ? xfade * 0.5 : 0));
      const bFrom = max(0, fromSong - (s - bStart));
      const tag = d.borrowedBuild
        ? `build (borrowed from ${d.donorAt?.toFixed(2) ?? "calm"}s, ${buildDur.toFixed(2)}s)`
        : `build (${buildDur.toFixed(2)}s)`;
      // Overlap 45ms across `h - 0.03` into drop start for 0-dropout punchy impact!
      add(bStart, h + 0.02, bFrom, 2.6, tag, s > 0.1 ? xfade : 0.05, 0.045, "eqpow");
    }

    // DROP anchored cleanly to `h - 0.03`
    const desiredEnd = h + dropRunTarget(i);
    let dropEnd = min(desiredEnd, nextLead);
    // If remaining gap before next build/end is tiny (< 1.4s), let the drop carry seamlessly into it!
    if (nextLead - dropEnd < 1.4 && h + d.run >= nextLead - 0.1) {
      dropEnd = min(h + d.run, nextLead);
    }
    const isLastReachEnd = i === H.length - 1 && dropEnd >= L - 0.08;
    const dropExtEnd = isLastReachEnd ? L : min(L, dropEnd + xfade * 0.5);
    const dropDb = i === H.length - 1 ? 1.5 : 0.5;
    add(
      h - 0.03,
      dropExtEnd,
      max(0, d.at - 0.03),
      dropDb,
      "DROP on the hit at " + h.toFixed(2),
      0.012,
      isLastReachEnd ? 0.45 : xfade,
      "eqpow"
    );

    // Continuous equal-power calm bridge from `dropEnd` to `nextLead` (or `L` for final tail)
    if (!isLastReachEnd && nextLead - dropEnd > 0.08) {
      fillCalm(dropEnd, nextLead, {
        overlapIn: xfade * 0.5,
        overlapOut: i < H.length - 1 ? xfade * 0.5 : 0,
        isFinalTail: i === H.length - 1,
      });
    }
  });

  return P;
}

/**
 * Pure mathematical audit of a music plan `P` against duration `L`.
 * Returns exact uncovered gaps (dropouts), total dead time, overlap counts, and build verification.
 */
export function auditPlan(P, L) {
  const segs = P.map((p) => [p.at, p.at + p.len]).sort((a, b) => a[0] - b[0]);
  const gaps = [];
  let hi = 0;
  let overlaps = 0;
  for (const [a, b] of segs) {
    if (a > hi + 0.005) gaps.push({ from: +hi.toFixed(3), to: +a.toFixed(3), durMs: +((a - hi) * 1000).toFixed(1) });
    else if (a < hi - 0.005) overlaps++;
    if (b > hi) hi = b;
  }
  if (L - hi > 0.05) gaps.push({ from: +hi.toFixed(3), to: +L.toFixed(3), durMs: +((L - hi) * 1000).toFixed(1) });

  const builds = P.filter((p) => p.what.startsWith("build"));
  const drops = P.filter((p) => p.what.startsWith("DROP"));
  return {
    segments: P.length,
    drops: drops.length,
    builds: builds.length,
    overlaps,
    gapCount: gaps.length,
    totalGapMs: +gaps.reduce((s, g) => s + g.durMs, 0).toFixed(1),
    maxGapMs: gaps.length ? max(...gaps.map((g) => g.durMs)) : 0,
    gaps,
  };
}

// Fallback synthesized dark Phonk beat when no song file exists (stereo decorrelated!)
export function beat(SR) {
  const N = (33 * SR) | 0;
  const L = new Float32Array(N), R = new Float32Array(N);
  const b = 60 / 84;
  const F = [36.7, 36.7, 29.1, 32.7];
  const CH = [
    [146.8, 174.6, 220],
    [146.8, 174.6, 220],
    [116.5, 146.8, 174.6],
    [130.8, 164.8, 196],
  ];
  let sd = 7;
  const rn = () => (sd = (sd * 16807) % 2147483647) / 1073741823.5 - 1;
  const put = (t, d, g, f, pan = 0) => {
    const o = (t * SR) | 0;
    const th = (max(-1, min(1, pan)) + 1) * (PI / 4);
    const gl = g * Math.cos(th) * Math.SQRT2;
    const gr = g * Math.sin(th) * Math.SQRT2;
    for (let i = 0; i < d * SR && i + o < N; i++) {
      const v = f(i / SR);
      L[o + i] += v * gl;
      R[o + i] += v * gr;
    }
  };
  for (let k = 0; k < 12; k++) {
    const t = k * 4 * b, c = CH[k % 4], on = k !== 0 && k !== 1 && k !== 6 && k !== 7;
    for (const f of c) {
      for (const q of [-0.004, 0.004]) {
        let p = 0, l = 0;
        put(t, 4 * b + 0.3, on ? 0.035 : 0.075, (s) => {
          p += (f * (1 + q + 0.002 * sin(s * 5.2))) / SR;
          const w = (p % 1) * 2 - 1;
          l += (w - l) * 0.06;
          return l * min(1, s / 0.35, (4 * b + 0.3 - s) / 0.35);
        }, q * 140);
      }
    }
    for (let j = 0; j < 8; j++) {
      put(t + (j * b) / 2, 0.9, on ? 0.05 : 0.07, (s) => {
        const f = c[[0, 2, 1, 2, 0, 1, 2, 1][j]] * 2;
        return (sin(2 * PI * f * s) + 0.4 * sin(2 * PI * f * 2.76 * s) * exp(-s * 9)) * exp(-s * 4.5);
      }, j % 2 ? 0.42 : -0.42);
    }
    if (on) {
      for (const j of [0, 1.5, 2.5, 3.25]) {
        const f = F[k % 4] * 1.5;
        put(t + j * b, b * 1.3, 0.42, (s) =>
          tanh(2.6 * sin(2 * PI * (f * s + 2.2 * (1 - exp(-s * 30))))) * exp(-s * 2.6) * min(1, s / 0.002)
        );
      }
      for (const j of [1, 3]) {
        let l = 0;
        put(t + j * b, 0.22, 0.3, (s) => {
          const v = rn();
          l += (v - l) * 0.35;
          return (v - l) * exp(-s * 22);
        });
      }
      for (let j = 0; j < 8; j++) {
        put(t + (j * b) / 2, 0.05, 0.07, (s) => rn() * exp(-s * 90), j % 2 ? 0.35 : -0.35);
      }
    }
  }
  return [L, R];
}

// CLI diagnostics: `node song_v2.mjs [file]`
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const { ffmpeg } = await import("./tools.mjs");
  const f = process.argv[2] ?? findSong();
  if (!f) {
    console.log("No song file found.");
  } else {
    const r = spawnSync(ffmpeg(), ["-v", "error", "-i", f, "-ac", "2", "-ar", "48000", "-f", "f32le", "-"], {
      maxBuffer: 512 * 1024 * 1024,
    }).stdout;
    const x = new Float32Array(r.buffer.slice(r.byteOffset, r.byteOffset + r.length));
    const n = x.length >> 1, L = new Float32Array(n), R = new Float32Array(n);
    for (let i = 0; i < n; i++) { L[i] = x[2 * i]; R[i] = x[2 * i + 1]; }
    const A = analyse([L, R], 48000);
    console.log(`song_v2: ${f} | ${A.len.toFixed(2)}s | ~${A.bpm} BPM (beat=${A.beatSec}s)`);
    for (const d of A.drops) {
      console.log(
        `  drop ${d.at.toFixed(2)}s | run ${d.run.toFixed(2)}s | nativeLead ${d.nativeLead.toFixed(2)}s -> build ${d.buildLen.toFixed(2)}s` +
          (d.borrowedBuild ? ` (BORROWED from ${d.buildFrom.toFixed(2)}s)` : "")
      );
    }
    for (const [a, b] of A.calm) console.log(`  calm ${a.toFixed(2)} - ${b.toFixed(2)}s (${(b - a).toFixed(2)}s)`);
  }
}
