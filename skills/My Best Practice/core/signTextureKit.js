/**
 * signTextureKit.js — Bilingual RTL Arabic & LTR English Weathered Signage & Aged Parchment Generator
 *
 * Clean, story-agnostic texture utilities respecting ENV-17:
 *  - Proper `ctx.direction = 'rtl'` for connected Arabic lettering (and `'ltr'` for English/Latin)
 *  - Warm antique parchment & painted timber bases (never blown-out pure `#ffffff` under ACESFilmic!)
 */

import * as THREE from 'three';

function hasArabicChars(str = '') {
  return /[\u0600-\u06FF]/.test(str);
}

/**
 * Creates a crisp, weathered framed wooden/metal sign CanvasTexture (auto-detects RTL Arabic vs LTR).
 */
export function makeSignTexture(text, {
  subText = '',
  width = 512,
  height = 180,
  bgHex = '#3a2416',
  borderHex = '#d8a64c',
  textHex = '#fff3d6',
  subHex = '#f2d399',
  fontSize = 64,
  subFontSize = 28,
  emissive = false,
  direction = null,
} = {}) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, width, height);

  // Subtle horizontal brushed-timber grain striations
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 6; y < height; y += 11) ctx.fillRect(0, y, width, 2);

  // Double engraved frame border + corner brass rivets
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, width - 20, height - 20);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(20, 20, width - 40, height - 40);

  ctx.fillStyle = borderHex;
  for (const [rx, ry] of [[28, 28], [width - 28, 28], [28, height - 28], [width - 28, height - 28]]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.direction = direction || (hasArabicChars(text) ? 'rtl' : 'ltr');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textHex;
  ctx.font = `700 ${fontSize}px "Segoe UI", "Tahoma", "Arial", sans-serif`;
  if (!emissive) {
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
  }
  const mainY = subText ? height * 0.40 : height * 0.52;
  ctx.fillText(text, width * 0.5, mainY);

  if (subText) {
    ctx.direction = direction || (hasArabicChars(subText) ? 'rtl' : 'ltr');
    ctx.fillStyle = subHex;
    ctx.font = `600 ${subFontSize}px "Segoe UI", "Tahoma", "Arial", sans-serif`;
    ctx.fillText(subText, width * 0.5, height * 0.74);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Alias kept for clean reference-biome compatibility.
 */
export const makeArabicSignTexture = makeSignTexture;

/**
 * Creates an aged matte parchment note/ledger/map texture with warm ink contrast (never clips white!).
 */
export function makeParchmentNoteTexture({
  title = 'HARBOR LOG',
  lines = ['Timber Plank Stock', 'Brass Fittings & Rope', 'Hull Check Complete'],
  width = 896,
  height = 640,
  weathered = false,
} = {}) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');

  const bg = ctx.createRadialGradient(width * 0.5, height * 0.5, 60, width * 0.5, height * 0.5, width * 0.58);
  bg.addColorStop(0, weathered ? '#d6c6a8' : '#e6d5b4');
  bg.addColorStop(0.75, weathered ? '#c2ae8b' : '#d8c39a');
  bg.addColorStop(1, weathered ? '#a38d6b' : '#c0a77b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(92, 72, 50, 0.25)';
  ctx.lineWidth = 4;
  ctx.strokeRect(26, 26, width - 52, height - 52);

  ctx.strokeStyle = 'rgba(70, 88, 112, 0.24)';
  ctx.lineWidth = 2;
  for (let y = 118; y <= height - 90; y += 64) {
    ctx.beginPath();
    ctx.moveTo(64, y);
    ctx.lineTo(width - 64, y);
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = hasArabicChars(title) ? 'rtl' : 'ltr';
  ctx.fillStyle = '#18100a';
  ctx.font = '800 58px "Segoe UI", "Tahoma", sans-serif';
  ctx.fillText(title, width * 0.5, 168);

  ctx.strokeStyle = '#5c2416';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(width * 0.24, 218);
  ctx.quadraticCurveTo(width * 0.5, 226, width * 0.76, 216);
  ctx.stroke();

  lines.forEach((line, idx) => {
    ctx.direction = hasArabicChars(line) ? 'rtl' : 'ltr';
    ctx.fillStyle = idx === 0 ? '#4a1b10' : '#221710';
    ctx.font = '700 42px "Segoe UI", "Tahoma", sans-serif';
    ctx.fillText(line, width * 0.5, 295 + idx * 84);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
