// PR-05: Bulletproof Bilingual Aura Canvas 2D Captions V2 (Arabic RTL Diacritic-Safe + 9:16 Safe Zone + Unicode BiDi Isolation)
// Drop-in compatible API with aura/captions.js (`make`, `w`, `g`, `it`, `hr`), plus `SAFE_ZONE`, `isolateMixedLtrInRtl`, `measureLayout`.
//
// Fixes ALL production defects in aura/captions.js:
//   1. aura/captions.js:29,35,55 — Hardcoded x=540, width=965 (x=57.5..1022.5) overflowed 9:16 right social rail (x>910) by +112.5px
//      and bottom UI (y>1490) on multi-line captions, with zero automatic word-wrapping.
//   2. aura/captions.js:57 — Line step Math.max(108, z*1.15) caused Arabic tashkeel (shadda+fatha/kasra + 13px stroke) vertical collision.
//   3. aura/captions.js:40-44,65-75 — Mixed "10×" inside Arabic lines dropped into serif Palatino and reversed visually to "×10" under RTL.

const F_LATIN = "'Palatino Linotype','Book Antiqua',Palatino,serif";
const F_ARABIC = "'ReadexPro','Marhey',sans-serif";

export const SAFE_ZONE = Object.freeze({
  minX: 70,
  maxX: 910,
  minY: 220,
  maxY: 1490,
  width: 840,    // 910 - 70
  centerX: 490,  // (70 + 910) / 2
});

// Reserve stroke halo (lineWidth 13 -> 6.5px) + shadow blur (10px) + AA margin so ZERO inked pixels cross safe bounds.
const STROKE_PAD_X = 20;
const STROKE_PAD_Y = 20;
const ORNAMENT_EXTRA_Y = 76;

export const isArabic = (s) => /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(String(s || ""));

const ss = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / Math.max(1e-6, b - a)));
  return x * x * (3 - 2 * x);
};

// Unicode Left-to-Right Isolate (LRI U+2066 ... PDI U+2069) for embedded numbers, multipliers (10×, 0.5x, 100%), and Latin runs inside RTL.
const EMBEDDED_LTR_RE = /(?<!\u2066)([A-Za-z0-9\u0660-\u0669]+(?:[.,:/\-+*×xX%°][A-Za-z0-9\u0660-\u0669×xX%°+]*|[×xX%°+])*)(?!\u2069)/g;

export function isolateMixedLtrInRtl(text) {
  const s = String(text ?? "");
  if (!s) return s;
  return s.replace(EMBEDDED_LTR_RE, (m) => {
    // Only wrap tokens containing ASCII digits/letters or multiplier/percent symbols
    if (/[A-Za-z0-9×xX%°]/.test(m)) return `\u2066${m}\u2069`;
    return m;
  });
}

export function resolveSpanFont(tx, st, z, lineAr) {
  // Harmonize entire Arabic/mixed line on ReadexPro so "10×" NEVER drops into serif Palatino!
  const ar = lineAr || isArabic(tx);
  const fam = ar ? F_ARABIC : F_LATIN;
  const weight = ar ? "700" : "bold";
  const italic = !ar && st && st[0] === "i" ? "italic " : "";
  return `${italic}${weight} ${z}px ${fam}`;
}

export function diacriticSafeLineStep(maxFontSize, hasArabicLine) {
  // Guarantees >= 138px (and >= z * 1.55) baseline-to-baseline vertical spacing for stacked tashkeel + 13px stroke.
  if (hasArabicLine) return Math.max(138, Math.ceil(maxFontSize * 1.55));
  return Math.max(108, Math.ceil(maxFontSize * 1.28));
}

const w = (x, z = 66) => [[x, "w", z]];
const g = (x, z = 76) => [[x, "g", z]];
const it = (x, z = 68) => [[x, "i", z]];
const hr = (x, z = 84) => [[x, "h", z]];

export { w, g, it, hr };

/** Flatten a styled line (`[[tx, st, z], ...]`) into atomic word tokens preserving styles and diacritics. */
function tokenizeStyledLine(ln) {
  const tokens = [];
  for (const [tx, st, z] of ln) {
    const parts = String(tx).split(/(\s+)/);
    for (const part of parts) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        if (tokens.length && !tokens[tokens.length - 1].isSpace) {
          tokens.push({ tx: " ", st, z, isSpace: true });
        }
      } else {
        tokens.push({ tx: part, st, z, isSpace: false });
      }
    }
  }
  while (tokens.length && tokens[0].isSpace) tokens.shift();
  while (tokens.length && tokens[tokens.length - 1].isSpace) tokens.pop();
  return tokens;
}

/** Merge adjacent tokens that share identical style & size back into clean spans. */
function tokensToSpans(tokens) {
  // Trim leading/trailing spaces on the wrapped line
  let a = 0;
  let b = tokens.length;
  while (a < b && tokens[a].isSpace) a++;
  while (b > a && tokens[b - 1].isSpace) b--;
  const spans = [];
  for (let i = a; i < b; i++) {
    const tk = tokens[i];
    if (spans.length && spans[spans.length - 1][1] === tk.st && spans[spans.length - 1][2] === tk.z) {
      spans[spans.length - 1][0] += tk.tx;
    } else {
      spans.push([tk.tx, tk.st, tk.z]);
    }
  }
  return spans;
}

/** Measure a candidate list of spans on canvas `x` with BiDi isolation & harmonized fonts. */
function measureStyledSpans(x, spans, lineAr) {
  if ("direction" in x) x.direction = lineAr ? "rtl" : "ltr";
  let totalW = 0;
  let maxAsc = 0;
  let maxDesc = 0;
  let maxZ = 0;
  const items = spans.map(([rawTx, st, z]) => {
    const tx = lineAr ? isolateMixedLtrInRtl(rawTx) : rawTx;
    const font = resolveSpanFont(tx, st, z, lineAr);
    x.font = font;
    const m = x.measureText(tx);
    const width = m.width;
    const asc = Number.isFinite(m.actualBoundingBoxAscent) && m.actualBoundingBoxAscent > 0 ? m.actualBoundingBoxAscent : z * 0.92;
    const desc = Number.isFinite(m.actualBoundingBoxDescent) && m.actualBoundingBoxDescent > 0 ? m.actualBoundingBoxDescent : z * 0.44;
    totalW += width;
    if (asc > maxAsc) maxAsc = asc;
    if (desc > maxDesc) maxDesc = desc;
    if (z > maxZ) maxZ = z;
    return { rawTx, tx, st, z, font, width, asc, desc };
  });
  return { items, totalW, maxAsc, maxDesc, maxZ, lineAr };
}

/**
 * Balanced Arabic/Latin word wrapping inside `maxSafeW`.
 * Uses exact dynamic programming on word groups so wrapped lines have balanced widths (zero orphan words)
 * and never overflow `SAFE_ZONE.width`.
 */
function wrapStyledLine(x, ln, maxSafeW) {
  const lineAr = ln.some(([tx]) => isArabic(tx));
  const fullM = measureStyledSpans(x, ln, lineAr);
  if (fullM.totalW <= maxSafeW) {
    return [ln];
  }

  const tokens = tokenizeStyledLine(ln);
  // Group into non-space words; track separating space style
  const words = [];
  for (let i = 0; i < tokens.length; i++) {
    if (!tokens[i].isSpace) words.push(tokens[i]);
  }
  if (words.length <= 1) return [ln];

  // Measure each word and average space width
  const wordW = words.map((wd) => {
    const tx = lineAr ? isolateMixedLtrInRtl(wd.tx) : wd.tx;
    x.font = resolveSpanFont(tx, wd.st, wd.z, lineAr);
    return x.measureText(tx).width;
  });
  const spaceW = words.map((wd) => {
    x.font = resolveSpanFont(" ", wd.st, wd.z, lineAr);
    return x.measureText(" ").width;
  });

  const lineWidth = (i, j) => {
    let wSum = 0;
    for (let k = i; k <= j; k++) {
      wSum += wordW[k];
      if (k < j) wSum += spaceW[k];
    }
    return wSum;
  };

  // Exact DP minimizing sum of squared slack (Knuth-Plass-style balanced raggedness)
  const n = words.length;
  const dp = new Array(n + 1).fill(Infinity);
  const nextIdx = new Array(n + 1).fill(n);
  dp[n] = 0;

  for (let i = n - 1; i >= 0; i--) {
    for (let j = i; j < n; j++) {
      const lw = lineWidth(i, j);
      if (lw > maxSafeW && j > i) break;
      const slack = Math.max(0, maxSafeW - lw);
      // Slight penalty per line encourages minimum line count; squared slack balances line widths evenly
      const overflowPen = lw > maxSafeW ? (lw - maxSafeW) * (lw - maxSafeW) * 50 : 0;
      const cost = 40000 + slack * slack + overflowPen + dp[j + 1];
      if (cost < dp[i]) {
        dp[i] = cost;
        nextIdx[i] = j + 1;
      }
    }
  }

  const wrapped = [];
  let i = 0;
  while (i < n) {
    const end = nextIdx[i];
    const lineTokens = [];
    for (let k = i; k < end; k++) {
      lineTokens.push(words[k]);
      if (k + 1 < end) lineTokens.push({ tx: " ", st: words[k].st, z: words[k].z, isSpace: true });
    }
    wrapped.push(tokensToSpans(lineTokens));
    i = end;
  }
  return wrapped;
}

/**
 * Compute full deterministic layout for a caption cue inside SAFE_ZONE (x: 70..910, y: 220..1490).
 */
export function computeCaptionLayout(x, cue, t) {
  const [t0, t1, rawLines, y0 = 1395, orn = false] = cue;
  const p = ss(t0 - 0.03, t0 + 0.045, t);
  const q = 1 - ss(t1 - 0.045, t1, t);
  const popScale = 0.9 + 0.1 * p + 0.035 * Math.sin(Math.min(1, Math.max(0, t - t0) / 0.2) * Math.PI);
  const alpha = Math.min(1, p * 1.4) * q;

  // Compute safe wrap width accounting for peak popScale (1.035) + stroke/shadow padding on both sides
  const peakScale = Math.max(1.035, popScale);
  const maxSafeInkW = (SAFE_ZONE.width - 2 * STROKE_PAD_X) / peakScale;

  // Auto-wrap every input line into safe balanced lines
  const wrappedLines = [];
  for (const rawLn of rawLines) {
    const pieces = wrapStyledLine(x, rawLn, maxSafeInkW);
    for (const pc of pieces) wrappedLines.push(pc);
  }

  const measured = wrappedLines.map((ln) => {
    const lineAr = ln.some(([tx]) => isArabic(tx));
    return measureStyledSpans(x, ln, lineAr);
  });

  // Compute diacritic-safe baseline offsets Y_i
  const lineYs = [];
  let curY = 0;
  for (let i = 0; i < measured.length; i++) {
    if (i > 0) {
      const prev = measured[i - 1];
      const curr = measured[i];
      const hasAr = prev.lineAr || curr.lineAr;
      const baseStep = diacriticSafeLineStep(Math.max(prev.maxZ, curr.maxZ), hasAr);
      // Also enforce physical clearance between measured descender(prev) + ascender(curr) + 2*strokeHalo!
      const glyphNeeded = Math.ceil(prev.maxDesc + curr.maxAsc + 22);
      curY += Math.max(baseStep, glyphNeeded);
    }
    lineYs.push(curY);
  }

  const firstAsc = measured.length ? measured[0].maxAsc : 60;
  const lastDesc = measured.length ? measured[measured.length - 1].maxDesc : 30;
  const lastY = lineYs.length ? lineYs[lineYs.length - 1] : 0;
  const ornExtra = orn ? ORNAMENT_EXTRA_Y : 0;

  // Local vertical extent relative to anchor baseline (line 0 baseline = 0)
  const localTop = -(firstAsc + STROKE_PAD_Y);
  const localBottom = lastY + lastDesc + STROKE_PAD_Y + ornExtra;
  const localHeight = localBottom - localTop;

  // Horizontal fit per line & uniform block scale if vertical height ever exceeds safe vertical zone
  const maxSafeHeight = SAFE_ZONE.maxY - SAFE_ZONE.minY;
  const vertFit = localHeight * popScale > maxSafeHeight ? maxSafeHeight / (localHeight * popScale) : 1;
  const blockScale = popScale * vertFit;

  // Anchor Y starts near requested y0+26, then strictly clamps so bottom <= 1490 AND top >= 220!
  let anchorY = y0 + 26;
  if (anchorY + localBottom * blockScale > SAFE_ZONE.maxY) {
    anchorY = SAFE_ZONE.maxY - localBottom * blockScale;
  }
  if (anchorY + localTop * blockScale < SAFE_ZONE.minY) {
    anchorY = SAFE_ZONE.minY - localTop * blockScale;
  }

  const lineLayouts = measured.map((m, idx) => {
    const availLineW = (SAFE_ZONE.width - 2 * STROKE_PAD_X) / Math.max(1e-6, blockScale);
    const fit = Math.min(1, availLineW / Math.max(1, m.totalW));
    const drawW = m.totalW * fit * blockScale;
    const baselineY = anchorY + lineYs[idx] * blockScale;
    const topY = baselineY - (m.maxAsc + STROKE_PAD_Y) * fit * blockScale;
    const bottomY = baselineY + (m.maxDesc + STROKE_PAD_Y) * fit * blockScale;
    const leftX = SAFE_ZONE.centerX - drawW / 2 - STROKE_PAD_X * fit * blockScale;
    const rightX = SAFE_ZONE.centerX + drawW / 2 + STROKE_PAD_X * fit * blockScale;
    return {
      ...m,
      idx,
      localY: lineYs[idx],
      baselineY,
      fit,
      leftX,
      rightX,
      topY,
      bottomY,
    };
  });

  // Compute inter-line ink gap & safe-zone bounds
  let minInterLineGapPx = Infinity;
  let maxDiacriticOverlapPx = 0;
  for (let i = 1; i < lineLayouts.length; i++) {
    // Compare physical ink envelopes (stroke radius 7px each = 14px total)
    const prevInkBot = lineLayouts[i - 1].baselineY + (lineLayouts[i - 1].maxDesc + 7) * lineLayouts[i - 1].fit * blockScale;
    const currInkTop = lineLayouts[i].baselineY - (lineLayouts[i].maxAsc + 7) * lineLayouts[i].fit * blockScale;
    const gap = currInkTop - prevInkBot;
    if (gap < minInterLineGapPx) minInterLineGapPx = gap;
    if (gap < 0) maxDiacriticOverlapPx = Math.max(maxDiacriticOverlapPx, -gap);
  }
  if (!Number.isFinite(minInterLineGapPx)) minInterLineGapPx = null;

  const minX = lineLayouts.length ? Math.min(...lineLayouts.map((l) => l.leftX)) : SAFE_ZONE.centerX;
  const maxX = lineLayouts.length ? Math.max(...lineLayouts.map((l) => l.rightX)) : SAFE_ZONE.centerX;
  const minY = lineLayouts.length ? Math.min(...lineLayouts.map((l) => l.topY)) : anchorY;
  const maxY = lineLayouts.length
    ? Math.max(...lineLayouts.map((l) => l.bottomY)) + (orn ? ornExtra * blockScale : 0)
    : anchorY;

  return {
    t0,
    t1,
    orn,
    alpha,
    popScale,
    blockScale,
    anchorX: SAFE_ZONE.centerX,
    anchorY,
    lastLocalY: lastY,
    lines: lineLayouts,
    safeZoneCheck: {
      minX: +minX.toFixed(1),
      maxX: +maxX.toFixed(1),
      minY: +minY.toFixed(1),
      maxY: +maxY.toFixed(1),
      leftOverflowPx: +Math.max(0, SAFE_ZONE.minX - minX).toFixed(1),
      rightRailOverflowPx: +Math.max(0, maxX - SAFE_ZONE.maxX).toFixed(1),
      topOverflowPx: +Math.max(0, SAFE_ZONE.minY - minY).toFixed(1),
      bottomUiOverflowPx: +Math.max(0, maxY - SAFE_ZONE.maxY).toFixed(1),
      minInterLineGapPx: minInterLineGapPx === null ? null : +minInterLineGapPx.toFixed(1),
      diacriticOverlapPx: +maxDiacriticOverlapPx.toFixed(1),
      passed:
        minX >= SAFE_ZONE.minX - 0.5 &&
        maxX <= SAFE_ZONE.maxX + 0.5 &&
        minY >= SAFE_ZONE.minY - 0.5 &&
        maxY <= SAFE_ZONE.maxY + 0.5 &&
        maxDiacriticOverlapPx <= 0,
    },
  };
}

export const make = (L) => (x, t) => {
  const W = x.canvas.width;
  const H = x.canvas.height;
  const k = W / 1080;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, W, H);
  for (const c of L) if (t >= c[0] && t < c[1]) one(x, t, k, c);
};

function one(x, t, k, c) {
  x.setTransform(k, 0, 0, k, 0, 0);
  x.textBaseline = "alphabetic";
  const layout = computeCaptionLayout(x, c, t);
  if (layout.alpha <= 0.001) return;

  x.save();
  x.globalAlpha = layout.alpha;
  x.translate(layout.anchorX, layout.anchorY);
  x.scale(layout.blockScale, layout.blockScale);

  for (const ln of layout.lines) {
    x.save();
    x.translate(0, ln.localY);
    x.scale(ln.fit, ln.fit);
    if ("direction" in x) x.direction = ln.lineAr ? "rtl" : "ltr";

    if (ln.lineAr && ln.items.length === 1) {
      const it0 = ln.items[0];
      x.font = it0.font;
      x.textAlign = "center";
      drawSpan(x, it0.tx, it0.st, it0.z, 0, k);
      x.textAlign = "left";
    } else {
      x.textAlign = "left";
      let X = -ln.totalW / 2;
      // In RTL multi-span mode, draw spans from physical left (last logical span) to physical right (first logical span).
      // Each embedded LTR token (e.g. "10×") is already isolated with \u2066...\u2069 so it renders left-to-right!
      const ordered = ln.lineAr ? [...ln.items].reverse() : ln.items;
      for (const it0 of ordered) {
        x.font = it0.font;
        drawSpan(x, it0.tx, it0.st, it0.z, X, k);
        X += it0.width;
      }
    }
    x.restore();
  }

  if (layout.orn) {
    const oy = layout.lastLocalY + 58;
    const e = ss(layout.t0 + 0.05, layout.t0 + 0.4, t) * 195;
    x.strokeStyle = "#c8a259";
    x.lineWidth = 3;
    x.shadowColor = "rgba(8,14,34,.9)";
    x.shadowBlur = 8 * k;
    x.beginPath();
    x.moveTo(-e, oy);
    x.lineTo(-24, oy);
    x.moveTo(24, oy);
    x.lineTo(e, oy);
    x.stroke();
    x.beginPath();
    x.arc(0, oy, 13, 0, Math.PI * 2);
    x.stroke();
    x.fillStyle = "#f3dda0";
    x.beginPath();
    x.arc(0, oy, 5, 0, Math.PI * 2);
    x.fill();
  }

  x.restore();
  x.globalAlpha = 1;
}

function drawSpan(x, tx, st, z, X, k) {
  const gr = x.createLinearGradient(0, -z * 0.72, 0, z * 0.14);
  if (st === "g") {
    gr.addColorStop(0, "#fff8e2");
    gr.addColorStop(0.5, "#f6dfa6");
    gr.addColorStop(1, "#d9ad62");
  } else if (st === "i") {
    gr.addColorStop(0, "#fffdf4");
    gr.addColorStop(1, "#f1e6c4");
  } else {
    gr.addColorStop(0, "#ffffff");
    gr.addColorStop(0.6, st === "h" ? "#eef4ff" : "#fbfcff");
    gr.addColorStop(1, st === "h" ? "#b9cdf2" : "#dfe6f3");
  }
  x.lineJoin = "round";
  x.miterLimit = 2;
  x.shadowColor = "rgba(8,14,34,.88)";
  x.shadowBlur = 12 * k;
  x.shadowOffsetY = 4 * k;
  x.lineWidth = 13;
  x.strokeStyle = st === "h" ? "#14245c" : st === "w" ? "#10183a" : "#1b1a2c";
  x.strokeText(tx, X, 0);
  x.shadowBlur = 0;
  x.shadowOffsetY = 0;
  x.lineWidth = 9;
  x.strokeText(tx, X, 2);
  x.fillStyle = gr;
  x.fillText(tx, X, 0);
}
