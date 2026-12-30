// Bilingual Aura Captions (Arabic RTL with ReadexPro/Marhey + English Cinematic Palatino Serif).
// Usage: make([[t0, t1, [w('text')], y?, ornament?], ...])
// Styles: w = white-blue, g = gold capitals/emphasis, i = soft italic, h = hero giant blue-white
const F_LATIN = "'Palatino Linotype','Book Antiqua',Palatino,serif";
const F_ARABIC = "'ReadexPro','Marhey',sans-serif";
const isArabic = (s) => /[\u0600-\u06FF]/.test(s);
const ss = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

const w = (x, z = 66) => [[x, "w", z]];
const g = (x, z = 76) => [[x, "g", z]];
const it = (x, z = 68) => [[x, "i", z]];
const hr = (x, z = 84) => [[x, "h", z]];

export const make = (L) => (x, t) => {
  const W = x.canvas.width;
  const H = x.canvas.height;
  const k = W / 1080;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, W, H);
  for (const c of L) if (t >= c[0] && t < c[1]) one(x, t, k, c);
};
export { w, g, it, hr };

function one(x, t, k, c) {
  const [t0, t1, lines, y0 = 1395, orn] = c;
  x.setTransform(k, 0, 0, k, 0, 0);
  x.textBaseline = "alphabetic";
  const p = ss(t0 - 0.03, t0 + 0.045, t);
  const q = 1 - ss(t1 - 0.045, t1, t);
  const s = 0.9 + 0.1 * p + 0.035 * Math.sin(Math.min(1, (t - t0) / 0.2) * Math.PI);
  x.globalAlpha = Math.min(1, p * 1.4) * q;
  x.translate(540, y0 + 26);
  x.scale(s, s);

  let Y = 0;
  lines.forEach((ln, i) => {
    const lineAr = ln.some(([tx]) => isArabic(tx));
    const fs = ln.map(([tx, st, z]) => {
      const ar = isArabic(tx);
      const fam = ar ? F_ARABIC : F_LATIN;
      const weight = ar ? "700" : "bold";
      const italic = !ar && st[0] === "i" ? "italic " : "";
      return `${italic}${weight} ${z}px ${fam}`;
    });
    if ("direction" in x) x.direction = lineAr ? "rtl" : "ltr";

    let totalW = 0;
    const ws = ln.map(([tx], j) => {
      x.font = fs[j];
      const v = x.measureText(tx).width;
      totalW += v;
      return v;
    });
    const fit = Math.min(1, 965 / Math.max(1, totalW));
    x.save();
    if (i) Y += Math.max(108, ln[0][2] * 1.15, i && ln.length > 1 ? 118 : 0);
    x.translate(0, Y);
    x.scale(fit, fit);

    // Draw right-to-left for Arabic multi-span lines so connected shaping & order stay natural!
    if (lineAr && ln.length === 1) {
      const [tx, st, z] = ln[0];
      x.font = fs[0];
      x.textAlign = "center";
      drawSpan(x, tx, st, z, 0, k);
      x.textAlign = "left";
    } else {
      x.textAlign = "left";
      let X = -totalW / 2;
      const ordered = lineAr ? [...ln.entries()].reverse() : [...ln.entries()];
      for (const [j, [tx, st, z]] of ordered) {
        x.font = fs[j];
        drawSpan(x, tx, st, z, X, k);
        X += ws[j];
      }
    }
    x.restore();
  });

  if (orn) {
    const oy = Y + 64;
    const e = ss(t0 + 0.05, t0 + 0.4, t) * 205;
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
    x.arc(0, oy, 13, 0, 7);
    x.stroke();
    x.fillStyle = "#f3dda0";
    x.beginPath();
    x.arc(0, oy, 5, 0, 7);
    x.fill();
  }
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
  x.shadowColor = "rgba(8,14,34,.85)";
  x.shadowBlur = 24 * k;
  x.shadowOffsetY = 5 * k;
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
