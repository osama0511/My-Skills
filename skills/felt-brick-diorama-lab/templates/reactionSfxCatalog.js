/**
 * reactionSfxCatalog.js — V6.4 Complete 43-Expression ElevenLabs Sound Effects Catalog
 *
 * Maps EVERY SINGLE expression in `felt-brick-diorama-lab` (ALL 19 original v5.1 expressions +
 * ALL 24 new V6.4 8-family × 3-tier Low/Mid/High expressions) to a studio-crafted ElevenLabs
 * Sound Generation prompt (`/v1/sound-generation`) tuned for our Tactile Stop-Motion Plush World:
 *   - 0% BGM, dry miniature foley, wooden/felt/ceramic/glass accents, crisp 0.5s–1.8s durations!
 */

export const REACTION_SFX_CATALOG = {
  // =========================================================================
  // PART A — ALL 19 ORIGINAL SKILL EXPRESSIONS (v5.1 -> v6.4 SFX Equipped!)
  // =========================================================================
  Neutral: {
    group: 'Core',
    durationSeconds: 0.55,
    promptInfluence: 0.45,
    prompt: 'Soft subtle wool felt fabric rustle with tiny calm wooden blink tick, miniature stop-motion foley, dry studio, no music',
  },
  WarmTalk: {
    group: 'Core',
    durationSeconds: 0.70,
    promptInfluence: 0.50,
    prompt: 'Gentle cozy marimba double tap with warm soft felt pop, friendly miniature character talking cue, dry foley, no music',
  },
  Happy: {
    group: 'Core',
    durationSeconds: 0.75,
    promptInfluence: 0.55,
    prompt: 'Bright cheerful miniature wooden kalimba double pluck with soft warm chime pop, cozy stop-motion smile reaction, dry studio, no music',
  },
  Laugh: {
    group: 'Core',
    durationSeconds: 1.15,
    promptInfluence: 0.55,
    prompt: 'Playful bouncing miniature xylophone chuckle cascade with bright wooden marimba hops, joyful cartoon puppet laugh cue, dry foley, no music',
  },
  AweSparkle: {
    group: 'Core',
    durationSeconds: 1.30,
    promptInfluence: 0.60,
    prompt: 'Magical crystalline glass bell twinkle shimmer with soft fairy dust sparkle chime, miniature wonder reaction, dry studio, no music',
  },
  Surprised: {
    group: 'Core',
    durationSeconds: 0.65,
    promptInfluence: 0.60,
    prompt: 'Snappy comic cork pop with bright rising wooden slide whistle flick, miniature cartoon surprise reaction, dry foley, no music',
  },
  Gasp: {
    group: 'Core',
    durationSeconds: 0.75,
    promptInfluence: 0.60,
    prompt: 'Sharp quick shocked breath intake gasp with tight hollow wooden knock thump, startled miniature puppet reaction, dry studio, no music',
  },
  Thinking: {
    group: 'Core',
    durationSeconds: 0.90,
    promptInfluence: 0.55,
    prompt: 'Curious soft clockwork pocket watch tick-tock with gentle wooden chin tap, thoughtful miniature puppet cue, dry foley, no music',
  },
  Smug: {
    group: 'Core',
    durationSeconds: 0.80,
    promptInfluence: 0.55,
    prompt: 'Sly suave brass muted finger snap with cheeky rising pizzicato pluck, confident cartoon smirk reaction, dry studio, no music',
  },
  Angry: {
    group: 'Core',
    durationSeconds: 0.90,
    promptInfluence: 0.60,
    prompt: 'Grumpy sharp wooden stomp thud with short angry kettle steam puff hiss, miniature annoyed character reaction, dry foley, no music',
  },
  Determined: {
    group: 'Core',
    durationSeconds: 0.85,
    promptInfluence: 0.60,
    prompt: 'Crisp resolute leather fist clench thud with bold low wooden taiko accent hit, heroic miniature determination cue, dry studio, no music',
  },
  Worried: {
    group: 'Core',
    durationSeconds: 0.95,
    promptInfluence: 0.55,
    prompt: 'Nervous shaky miniature wooden rattle with soft descending hollow breath sigh, worried cartoon puppet cue, dry foley, no music',
  },
  CryWelling: {
    group: 'Core',
    durationSeconds: 1.00,
    promptInfluence: 0.55,
    prompt: 'Delicate shimmering water droplet plink with soft fragile glass hum and tiny sniffle, sad welling tears foley, dry studio, no music',
  },
  CryStreaming: {
    group: 'Core',
    durationSeconds: 1.35,
    promptInfluence: 0.55,
    prompt: 'Rapid tiny crystal water droplets falling onto soft felt with quivering sad sigh, weeping miniature puppet foley, dry studio, no music',
  },
  CrySqueeze: {
    group: 'Core',
    durationSeconds: 1.25,
    promptInfluence: 0.60,
    prompt: 'Comic emotional water splash burst with soft squeaky plush sob tremor, dramatic miniature crying reaction, dry foley, no music',
  },
  NervousSweat: {
    group: 'Core',
    durationSeconds: 0.85,
    promptInfluence: 0.60,
    prompt: 'Single clear liquid sweat drop sliding and plinking with awkward quiet gulping pop, nervous anime miniature foley, dry studio, no music',
  },
  ShyWhisper: {
    group: 'Core',
    durationSeconds: 0.80,
    promptInfluence: 0.55,
    prompt: 'Tiny delicate soft velvet rustle with shy gentle high kalimba note, bashful whisper cue, dry foley, no music',
  },
  Relieved: {
    group: 'Core',
    durationSeconds: 1.20,
    promptInfluence: 0.55,
    prompt: 'Warm soft exhaling breeze sigh with gentle settling wooden cushion puff, relaxed relief reaction, dry studio, no music',
  },
  Pout: {
    group: 'Core',
    durationSeconds: 0.70,
    promptInfluence: 0.55,
    prompt: 'Cute grumpy puffed cheek air poof with tiny petulant muted rubber boing, sulky cartoon pout foley, dry studio, no music',
  },

  // =========================================================================
  // PART B — 24 NEW V6.4 ESCALATION REACTIONS (8 Families × Low / Mid / High)
  // =========================================================================
  // 1. ENERGY
  EnergyLow: {
    group: 'Energy',
    durationSeconds: 0.60,
    promptInfluence: 0.55,
    prompt: 'Quiet subtle alert double eye-blink wood tick with soft curiosity pop, calm low energy miniature reaction, dry foley, no music',
  },
  EnergyMid: {
    group: 'Energy',
    durationSeconds: 0.75,
    promptInfluence: 0.55,
    prompt: 'Upbeat springy wooden pop-up bounce with bright eager marimba chime, energetic cartoon miniature reaction, dry foley, no music',
  },
  EnergyHigh: {
    group: 'Energy',
    durationSeconds: 1.05,
    promptInfluence: 0.60,
    prompt: 'Explosive joyful firecracker sparkle pop with rapid rising xylophone fanfare burst and crisp whoosh, super excited miniature energy cue, dry foley, no music',
  },

  // 2. ANGER
  AngerLow: {
    group: 'Anger',
    durationSeconds: 0.65,
    promptInfluence: 0.55,
    prompt: 'Dry low annoyed wooden creak with short irritated nasal huff, mild annoyance miniature foley, dry studio, no music',
  },
  AngerMid: {
    group: 'Anger',
    durationSeconds: 0.90,
    promptInfluence: 0.60,
    prompt: 'Simmering brass kettle steam hiss building up with sharp angry wooden knock, rising temper miniature foley, dry studio, no music',
  },
  AngerHigh: {
    group: 'Anger',
    durationSeconds: 1.15,
    promptInfluence: 0.65,
    prompt: 'Sharp comic boiling tea kettle whistle steam blast with angry popping vein snap and heavy wooden stomp, furious miniature reaction, dry foley, no music',
  },

  // 3. CONFIDENCE
  ConfidenceLow: {
    group: 'Confidence',
    durationSeconds: 1.15,
    promptInfluence: 0.60,
    prompt: 'Deflating soft plush balloon sigh with slow heavy downward wooden slide, exhausted defeated miniature reaction, dry foley, no music',
  },
  ConfidenceMid: {
    group: 'Confidence',
    durationSeconds: 0.80,
    promptInfluence: 0.55,
    prompt: 'Smooth cool finger snap with subtle polished brass glint chime, relaxed confident smirk reaction, dry foley, no music',
  },
  ConfidenceHigh: {
    group: 'Confidence',
    durationSeconds: 0.95,
    promptInfluence: 0.60,
    prompt: 'Cheeky playful cat-like sparkle ding with crisp confident double finger snap and bright chime shine, ultra smug cute reaction, dry foley, no music',
  },

  // 4. INSTABILITY
  InstabilityLow: {
    group: 'Instability',
    durationSeconds: 0.85,
    promptInfluence: 0.60,
    prompt: 'Eerie sudden dead silence punctuated by single high hollow glass ping and tiny eyeball twitch tick, unsettling blank stare cue, dry foley, no music',
  },
  InstabilityMid: {
    group: 'Instability',
    durationSeconds: 1.00,
    promptInfluence: 0.60,
    prompt: 'Creaky off-kilter miniature wind-up toy spring click with tense pizzicato violin twitch, nervous unhinged giggle cue, dry foley, no music',
  },
  InstabilityHigh: {
    group: 'Instability',
    durationSeconds: 1.25,
    promptInfluence: 0.65,
    prompt: 'Chaotic snapping wind-up clockwork spring boing with frantic high violin screech pluck and rattling wooden chatter, comic manic unhinged reaction, dry foley, no music',
  },

  // 5. EVIL / MISCHIEVOUS
  EvilLow: {
    group: 'Evil',
    durationSeconds: 0.85,
    promptInfluence: 0.60,
    prompt: 'Quiet sly wooden floorboard creak with subtle low sneaky bass pizzicato pluck, subtle plotting glare cue, dry foley, no music',
  },
  EvilMid: {
    group: 'Evil',
    durationSeconds: 0.95,
    promptInfluence: 0.60,
    prompt: 'Mischievous rubbing hands fabric friction with sneaky tiptoe marimba accent and sharp glint chime, devious prankster smirk cue, dry foley, no music',
  },
  EvilHigh: {
    group: 'Evil',
    durationSeconds: 1.25,
    promptInfluence: 0.65,
    prompt: 'Dramatic miniature thunder crack rumble with sinister brass glint sting and wicked cackling wooden rattle, cartoon villain scheme cue, dry foley, no music',
  },

  // 6. SHY / FLUSTERED
  ShyLow: {
    group: 'Shy',
    durationSeconds: 0.75,
    promptInfluence: 0.55,
    prompt: 'Soft warm rosy blush shimmer puff with tiny bashful high wooden marimba tap, mild shyness miniature foley, dry studio, no music',
  },
  ShyMid: {
    group: 'Shy',
    durationSeconds: 0.90,
    promptInfluence: 0.55,
    prompt: 'Sweet fluttering soft kalimba ripple with gentle warm shy giggle pop, tender embarrassed blush cue, dry foley, no music',
  },
  ShyHigh: {
    group: 'Shy',
    durationSeconds: 1.15,
    promptInfluence: 0.60,
    prompt: 'Fast flustered bubbling blush warble with cute panicked rubber squeak pop and tiny steaming puff, super flustered anime blush foley, dry studio, no music',
  },

  // 7. HMPH / UNIMPRESSED
  HmphLow: {
    group: 'Hmph',
    durationSeconds: 0.60,
    promptInfluence: 0.55,
    prompt: 'Dry flat deadpan single wooden block tap, totally unimpressed blank reaction, dry studio foley, no music',
  },
  HmphMid: {
    group: 'Hmph',
    durationSeconds: 0.75,
    promptInfluence: 0.60,
    prompt: 'Short skeptical dry woodblock double clack with tiny unamused nose puff, unimpressed pinched frown cue, dry foley, no music',
  },
  HmphHigh: {
    group: 'Hmph',
    durationSeconds: 0.85,
    promptInfluence: 0.60,
    prompt: 'Sharp dismissive grumpy huff of air with crisp dry bamboo clapper snap, zero patience squint reaction, dry foley, no music',
  },

  // 8. FUWA! / WONDER & FLUFF
  FuwaLow: {
    group: 'Fuwa',
    durationSeconds: 0.95,
    promptInfluence: 0.55,
    prompt: 'Ultra cozy soft wool pillow puff with gentle sleepy floating music-box single chime, fluffy calm sigh foley, dry studio, no music',
  },
  FuwaMid: {
    group: 'Fuwa',
    durationSeconds: 0.80,
    promptInfluence: 0.55,
    prompt: 'Cute innocent curious bubble pop with bright airy bell ding, adorable surprised wonder cue, dry foley, no music',
  },
  FuwaHigh: {
    group: 'Fuwa',
    durationSeconds: 1.40,
    promptInfluence: 0.65,
    prompt: 'Radiant sparkling crystal fairy chimes with dreamy floating plush harp sparkle shimmer and soft magical whoosh, overwhelming cute starry wonder reaction, dry foley, no music',
  },
};

export function getReactionSfxSpec(exprName) {
  return REACTION_SFX_CATALOG[exprName] || REACTION_SFX_CATALOG.Neutral;
}
