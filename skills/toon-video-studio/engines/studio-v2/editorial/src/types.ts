export type LangCode = "ar" | "en";

export type TransitionKind =
  | "cut"
  | "cut_the_curve"
  | "zoom_through"
  | "inverse_zoom"
  | "micro_dissolve"
  | "fg_wipe";

export interface TransitionSpec {
  kind: TransitionKind;
  axis?: "x" | "y" | "z";
  dir?: "left" | "right" | "up" | "down" | "push" | "pull";
  dur_f?: number;
}

export interface ShotSpec {
  id: string;
  clip_path: string;
  start_s: number;
  end_s: number;
  tail_pad_f?: number;
  mood?: string;
  transition_in?: TransitionSpec;
  camera_vector?: { axis: string; dir: string };
}

export type InsertKind = "xray" | "corkboard" | "hud" | "speedlines";

export interface InsertSpec {
  id: string;
  kind: InsertKind;
  start_s: number;
  dur_s: number;
  props?: Record<string, unknown>;
}

export interface WordCue {
  word: string;
  start: number;
  end: number;
  lang?: LangCode;
}

export interface TimelineSpec {
  fps: number;
  width: number;
  height: number;
  duration_s: number;
  lang: LangCode;
  shots: ShotSpec[];
  inserts?: InsertSpec[];
  captions_path?: string;
  audio_mix_path?: string;
}

export type StudioV2Props = {
  timeline: TimelineSpec;
  words: WordCue[];
  captions: boolean;
  langOverride?: LangCode;
};
