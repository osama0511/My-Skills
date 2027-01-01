#!/usr/bin/env node
/**
 * fetchMocapClip.mjs — On-Demand Real Humanoid Mocap Searcher & Downloader CLI (Zero Dependencies!)
 *
 * Lets any AI agent discover & download NEW real human motion-capture animations whenever a story
 * needs an action beyond the 46 bundled CC0 Quaternius UAL1 clips:
 *   1. Search BOTH the 46 local CC0 UAL clips AND 2,500+ real optical mocap clips in `una-dinosauria/cmu-mocap`
 *      (supports English AND Arabic action keywords!)
 *   2. Download any matching CMU-Mocap `.bvh` directly into `public/anim/` in 1 second!
 *   3. Download any external `.glb`/`.gltf`/`.bvh` URL (e.g., Quaternius UAL2, community CC0 packs)
 *   4. Inspect/list all animation clip names & durations inside any `.gltf`/`.glb`/`.bvh` file!
 *
 * Usage:
 *   node scripts/fetchMocapClip.mjs --search "climb ladder"
 *   node scripts/fetchMocapClip.mjs --search "حمل صندوق"
 *   node scripts/fetchMocapClip.mjs --cmu 13_29 --out public/anim
 *   node scripts/fetchMocapClip.mjs --url <https://.../clip.glb> --out public/anim/custom.glb
 *   node scripts/fetchMocapClip.mjs --list public/anim/AnimationLibrary_Godot_Standard.gltf
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CMU_INDEX_URL = 'https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/master/cmu-mocap-index-text.txt';
const CMU_DATA_BASE = 'https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/master/data';

// Bundled 46 CC0 Quaternius UAL1 clips with semantic tags for instant offline matching
const BUNDLED_UAL_CLIPS = [
  { name: 'Walk_Loop', tags: 'walk stroll patrol pace casual move forward' },
  { name: 'Walk_Formal_Loop', tags: 'walk formal proud noble march confident' },
  { name: 'Jog_Fwd_Loop', tags: 'jog run hurry chase brisk forward' },
  { name: 'Sprint_Loop', tags: 'sprint fast run escape flee dash panic' },
  { name: 'Crouch_Fwd_Loop', tags: 'crouch sneak stealth tiptoe creep hide walk' },
  { name: 'Crouch_Idle_Loop', tags: 'crouch hide duck wait stealth idle' },
  { name: 'Idle_Loop', tags: 'idle stand wait breathe rest calm' },
  { name: 'Idle_Talking_Loop', tags: 'talk speak converse explain gesture chat argue discuss' },
  { name: 'Idle_Torch_Loop', tags: 'torch lantern hold light carry idle stand' },
  { name: 'Interact', tags: 'interact touch press open button door wave reach' },
  { name: 'PickUp_Table', tags: 'pickup grab take lift table object prop' },
  { name: 'Push_Loop', tags: 'push shove heavy box crate boulder struggle' },
  { name: 'Fixing_Kneeling', tags: 'kneel fix repair inspect examine work ground tool' },
  { name: 'Sitting_Enter', tags: 'sit down chair bench start' },
  { name: 'Sitting_Idle_Loop', tags: 'sit sitting chair bench rest wait idle' },
  { name: 'Sitting_Talking_Loop', tags: 'sit sitting talk speak converse gesture chair' },
  { name: 'Sitting_Exit', tags: 'stand up rise chair bench exit' },
  { name: 'Driving_Loop', tags: 'drive car steer wheel vehicle sit' },
  { name: 'Jump_Start', tags: 'jump leap hop takeoff launch' },
  { name: 'Jump_Loop', tags: 'jump air airborne fall fly float' },
  { name: 'Jump_Land', tags: 'jump land crouch impact recover' },
  { name: 'Roll', tags: 'roll dodge tumble dive acrobat' },
  { name: 'Dance_Loop', tags: 'dance celebrate happy party joy groove victory' },
  { name: 'Hit_Chest', tags: 'hit hurt stagger recoil impact chest knocked' },
  { name: 'Hit_Head', tags: 'hit head slap dazed stunned hurt' },
  { name: 'Death01', tags: 'death collapse faint fall down die' },
  { name: 'Punch_Enter', tags: 'punch fight guard stance box ready' },
  { name: 'Punch_Jab', tags: 'punch jab hit strike fight' },
  { name: 'Punch_Cross', tags: 'punch cross strong hit strike fight' },
  { name: 'Sword_Attack', tags: 'sword slash swing attack weapon fight' },
  { name: 'Sword_Idle', tags: 'sword hold guard stance ready' },
  { name: 'Spell_Simple_Enter', tags: 'magic spell cast raise hands power' },
  { name: 'Spell_Simple_Idle_Loop', tags: 'magic spell channel glow power' },
  { name: 'Spell_Simple_Shoot', tags: 'magic spell cast shoot throw unleash' },
  { name: 'Spell_Simple_Exit', tags: 'magic spell finish lower hands' },
  { name: 'Swim_Fwd_Loop', tags: 'swim water ocean sea stroke forward' },
  { name: 'Swim_Idle_Loop', tags: 'swim tread water float ocean' },
];

// Built-in Arabic -> English action keyword expander so Arabic story prompts search 2,500+ CMU clips cleanly!
const AR_SYNONYMS = {
  'مشي': 'walk', 'يمشي': 'walk', 'سير': 'walk',
  'ركض': 'run jog', 'يركض': 'run jog', 'جري': 'run sprint', 'يجري': 'run sprint', 'هرولة': 'jog',
  'قفز': 'jump leap', 'يقفز': 'jump leap',
  'جلوس': 'sit sitting', 'يجلس': 'sit sitting', 'وقوف': 'stand idle',
  'كلام': 'talk speak gesture', 'يتكلم': 'talk speak gesture', 'حديث': 'talk speak', 'حوار': 'talk',
  'غضب': 'angry punch fight stomp', 'شجار': 'fight punch', 'ضرب': 'punch hit',
  'بكاء': 'cry sad slump', 'حزن': 'sad depressed slump', 'خوف': 'scared crouch flee',
  'رقص': 'dance celebrate', 'فرح': 'jump dance celebrate',
  'تسلق': 'climb ladder', 'سلم': 'ladder climb stairs', 'درج': 'stairs climb',
  'حمل': 'carry box lift', 'صندوق': 'box carry lift push', 'دفع': 'push', 'سحب': 'pull',
  'سقوط': 'fall collapse trip', 'تعب': 'tired limp Exhausted', 'عرج': 'limp',
  'تسلل': 'sneak tiptoe crouch', 'سباحة': 'swim', 'قيادة': 'drive', 'سيارة': 'drive car',
  'ركوع': 'kneel crouch fix', 'فتح': 'open door interact', 'باب': 'door open',
  'تلويح': 'wave greet', 'تحية': 'wave bow greet', 'اشارة': 'point wave', 'إشارة': 'point wave',
  'كرة': 'kick soccer basketball', 'رمي': 'throw toss', 'التقاط': 'pickup grab',
  'تنظيف': 'sweep mop wash', 'كنس': 'sweep', 'ملاكمة': 'box boxing punch',
};

function expandQueryTokens(query) {
  const raw = String(query || '').toLowerCase().trim();
  const baseTokens = raw.split(/[\s,،؛.+/_-]+/).filter(Boolean);
  const expanded = new Set(baseTokens);
  for (const tok of baseTokens) {
    if (AR_SYNONYMS[tok]) {
      for (const s of AR_SYNONYMS[tok].split(/\s+/)) expanded.add(s);
    }
    for (const [ar, en] of Object.entries(AR_SYNONYMS)) {
      if (tok.includes(ar) || ar.includes(tok) && tok.length >= 3) {
        for (const s of en.split(/\s+/)) expanded.add(s);
      }
    }
  }
  return [...expanded].filter((t) => /^[a-z0-9_]+$/.test(t));
}

function getCachePath() {
  const candidates = [
    path.resolve(__dirname, '..', 'assets', 'animations', '.cmu_index_cache.txt'),
    path.resolve(process.cwd(), 'qa', '.cmu_index_cache.txt'),
  ];
  for (const c of candidates) {
    const dir = path.dirname(c);
    if (fs.existsSync(dir)) return c;
  }
  return path.resolve(process.cwd(), '.cmu_index_cache.txt');
}

async function loadCmuIndex() {
  const cachePath = getCachePath();
  if (fs.existsSync(cachePath) && fs.statSync(cachePath).size > 10000) {
    return fs.readFileSync(cachePath, 'utf8');
  }
  console.log(`[fetchMocapClip] Fetching CMU-Mocap 2,500+ clip index from GitHub...`);
  const res = await fetch(CMU_INDEX_URL);
  if (!res.ok) throw new Error(`Failed to fetch CMU index: HTTP ${res.status}`);
  const txt = await res.text();
  try {
    fs.mkdirSync(path.dirname(cachePath), { recursive: true });
    fs.writeFileSync(cachePath, txt, 'utf8');
  } catch { /* non-fatal cache write */ }
  return txt;
}

function parseCmuIndex(txt) {
  const entries = [];
  let currentSubjDesc = '';
  for (const rawLine of txt.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const subjMatch = line.match(/^Subject\s+#(\d+)\s*\((.+)\)/i);
    if (subjMatch) {
      currentSubjDesc = subjMatch[2].trim();
      continue;
    }
    const clipMatch = line.match(/^(\d{2,3}_\d{2})\s+(.+)$/);
    if (clipMatch) {
      entries.push({
        id: clipMatch[1],
        desc: clipMatch[2].trim(),
        subjectDesc: currentSubjDesc,
      });
    }
  }
  return entries;
}

async function cmdSearch(query, limit = 10) {
  const tokens = expandQueryTokens(query);
  if (tokens.length === 0) {
    console.error('Provide a search query (English or Arabic), e.g. --search "climb ladder" or --search "حمل صندوق"');
    process.exit(1);
  }
  console.log(`\n=== MOCAP SEARCH: "${query}" (tokens: ${tokens.join(', ')}) ===\n`);

  // 1. Check Tier-1 Bundled CC0 UAL1 clips FIRST (instant, offline, clean loops!)
  const ualHits = BUNDLED_UAL_CLIPS
    .map((c) => {
      const hay = `${c.name.toLowerCase()} ${c.tags}`;
      let score = 0;
      for (const tok of tokens) {
        if (c.name.toLowerCase().includes(tok)) score += 3;
        else if (hay.includes(tok)) score += 1.5;
      }
      return { ...c, score };
    })
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  console.log('[TIER 1 — BUNDLED LOCAL CC0 UAL1 (46 clips, ZERO download needed!)]:');
  if (ualHits.length === 0) {
    console.log('  (No direct match in bundled 46 UAL clips — check Tier 2 CMU-Mocap below!)');
  } else {
    for (const h of ualHits) {
      console.log(`  - ${h.name.padEnd(26)} (score=${h.score.toFixed(1)})  -> sampleClip('${h.name}', t)`);
    }
  }

  // 2. Search Tier-2 CMU-Mocap (2,500+ real human optical mocap clips on GitHub!)
  const indexTxt = await loadCmuIndex();
  const cmuEntries = parseCmuIndex(indexTxt);
  const cmuHits = cmuEntries
    .map((e) => {
      const descLo = e.desc.toLowerCase();
      const subjLo = e.subjectDesc.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (new RegExp(`\\b${tok}`, 'i').test(descLo)) score += 3;
        else if (descLo.includes(tok)) score += 1.5;
        else if (subjLo.includes(tok)) score += 0.6;
      }
      return { ...e, score };
    })
    .filter((e) => e.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  console.log(`\n[TIER 2 — CMU-MOCAP GITHUB (2,500+ real human .bvh clips | Top ${cmuHits.length})]:`);
  if (cmuHits.length === 0) {
    console.log('  (No match found — try broader verbs like "walk", "climb", "carry", "sit", "fall", or use Tier 3 Mixamo/UAL2/MDM)');
  } else {
    for (const h of cmuHits) {
      console.log(`  - ${h.id.padEnd(8)} | ${h.desc}  [Subj: ${h.subjectDesc}]`);
    }
    console.log(`\nTo download any clip right now:\n  node scripts/fetchMocapClip.mjs --cmu ${cmuHits[0].id} --out public/anim\n`);
  }
}

async function cmdDownloadCmu(rawId, outDir) {
  const m = String(rawId || '').trim().match(/^(\d{1,3})_(\d{1,2})$/);
  if (!m) {
    throw new Error(`Invalid CMU clip id "${rawId}". Expected format like 07_01 or 13_29.`);
  }
  const subjNum = parseInt(m[1], 10);
  const trialNum = parseInt(m[2], 10);
  const subjFolder = String(subjNum).padStart(3, '0');
  const filePrefix = subjNum >= 100 ? String(subjNum) : String(subjNum).padStart(2, '0');
  const clipFile = `${filePrefix}_${String(trialNum).padStart(2, '0')}.bvh`;
  const url = `${CMU_DATA_BASE}/${subjFolder}/${clipFile}`;

  console.log(`[fetchMocapClip] Downloading ${url} ...`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${url}`);
  const bvhText = await res.text();
  if (!bvhText.includes('HIERARCHY') || !bvhText.includes('MOTION')) {
    throw new Error(`Downloaded file from ${url} is not a valid BVH file.`);
  }

  const framesMatch = bvhText.match(/Frames:\s*(\d+)/i);
  const ftMatch = bvhText.match(/Frame Time:\s*([0-9.]+)/i);
  const frames = framesMatch ? parseInt(framesMatch[1], 10) : 0;
  const frameTime = ftMatch ? parseFloat(ftMatch[1]) : 1 / 120;
  const dur = +(frames * frameTime).toFixed(2);
  const fps = frameTime > 0 ? Math.round(1 / frameTime) : 120;

  const targetDir = path.resolve(outDir || 'public/anim');
  fs.mkdirSync(targetDir, { recursive: true });
  const dstPath = path.join(targetDir, `cmu_${clipFile}`);
  fs.writeFileSync(dstPath, bvhText, 'utf8');

  const clipConst = `CMU_${filePrefix}_${String(trialNum).padStart(2, '0')}`;
  console.log(`[fetchMocapClip OK] Saved -> ${dstPath}`);
  console.log(`  - Size     : ${(Buffer.byteLength(bvhText, 'utf8') / 1024).toFixed(1)} KB`);
  console.log(`  - Motion   : ${frames} frames @ ${fps} fps (${dur}s)`);
  console.log(`  - Load in scene:\n      const ret = await loadMocapLibrary('/anim/cmu_${clipFile}', { clipName: '${clipConst}' });`);
  console.log(`      const rig = ret.sampleClip('${clipConst}', localT + clipOffset, { speed: 1.0, loop: true });\n`);
}

async function cmdDownloadUrl(url, outFile) {
  if (!url || !outFile) throw new Error('Usage: --url <https://...> --out <public/anim/file.glb|bvh>');
  console.log(`[fetchMocapClip] Downloading ${url} ...`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const dst = path.resolve(outFile);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.writeFileSync(dst, buf);
  console.log(`[fetchMocapClip OK] Saved ${(buf.length / 1024).toFixed(1)} KB -> ${dst}`);
}

function cmdList(filePath) {
  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) throw new Error(`File not found: ${abs}`);
  if (/\.bvh$/i.test(abs)) {
    const txt = fs.readFileSync(abs, 'utf8');
    const frames = txt.match(/Frames:\s*(\d+)/i)?.[1] || '?';
    const ft = parseFloat(txt.match(/Frame Time:\s*([0-9.]+)/i)?.[1] || '0');
    const dur = ft > 0 && frames !== '?' ? (parseInt(frames, 10) * ft).toFixed(2) : '?';
    console.log(`[BVH] ${path.basename(abs)} | frames=${frames} | fps=${ft > 0 ? Math.round(1 / ft) : '?'} | dur=${dur}s`);
    return;
  }
  const buf = fs.readFileSync(abs);
  let json;
  if (buf.subarray(0, 4).toString('ascii') === 'glTF') {
    const chunkLen = buf.readUInt32LE(12);
    json = JSON.parse(buf.subarray(20, 20 + chunkLen).toString('utf8'));
  } else {
    json = JSON.parse(buf.toString('utf8'));
  }
  const anims = json.animations || [];
  console.log(`[glTF/GLB] ${path.basename(abs)} | ${anims.length} animation clip(s):`);
  anims.forEach((a, i) => {
    console.log(`  ${String(i + 1).padStart(2, ' ')}. ${a.name} (${(a.channels || []).length} channels)`);
  });
}

// CLI dispatch
const args = process.argv.slice(2);
const getFlag = (f) => {
  const idx = args.indexOf(f);
  if (idx >= 0 && idx + 1 < args.length) return args[idx + 1];
  const pref = args.find((a) => a.startsWith(`${f}=`));
  return pref ? pref.slice(f.length + 1) : null;
};

try {
  const searchQ = getFlag('--search') || getFlag('-s');
  const cmuId = getFlag('--cmu');
  const urlArg = getFlag('--url');
  const listArg = getFlag('--list');
  const outArg = getFlag('--out') || 'public/anim';
  const limitArg = parseInt(getFlag('--limit') || '10', 10) || 10;

  if (searchQ) {
    await cmdSearch(searchQ, limitArg);
  } else if (cmuId) {
    await cmdDownloadCmu(cmuId, outArg);
  } else if (urlArg) {
    await cmdDownloadUrl(urlArg, outArg);
  } else if (listArg) {
    cmdList(listArg);
  } else {
    console.log(`fetchMocapClip.mjs — On-Demand Humanoid Mocap Searcher & Downloader
  --search "<EN or AR action>"   Search 46 bundled CC0 UAL1 clips + 2,500+ CMU-Mocap GitHub clips
  --cmu <id> --out public/anim   Download real CMU optical mocap .bvh (e.g. --cmu 13_29)
  --url <url> --out <file>       Download any external .glb/.gltf/.bvh clip
  --list <file.gltf|glb|bvh>     List all animation clips inside a local mocap file`);
  }
} catch (err) {
  console.error(`[fetchMocapClip ERROR] ${err.message}`);
  process.exit(1);
}
