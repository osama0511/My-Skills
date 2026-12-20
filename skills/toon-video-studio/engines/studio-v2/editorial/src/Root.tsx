import React from "react";
import { Composition, staticFile } from "remotion";
import { StudioV2Short } from "./StudioV2Short";
import type { LangCode, StudioV2Props, TimelineSpec, WordCue } from "./types";

const DEFAULT_TIMELINE: TimelineSpec = {
  fps: 30,
  width: 1080,
  height: 1920,
  duration_s: 12,
  lang: "ar",
  shots: [],
  inserts: [],
  captions_path: "words.json",
};

async function loadTimelineAndWords(props: StudioV2Props) {
  let timeline = props.timeline;
  let words = props.words;
  try {
    const res = await fetch(staticFile("timeline.json"));
    if (res.ok) {
      timeline = (await res.json()) as TimelineSpec;
    }
  } catch {
    // Use fallback timeline in studio preview when public/timeline.json is absent
  }

  const activeLang: LangCode = props.langOverride ?? timeline.lang ?? "ar";
  const wordsFile = activeLang === "en" && timeline.captions_path === "words.json" ? "words_en.json" : (timeline.captions_path || "words.json");

  for (const cand of [wordsFile, timeline.captions_path || "words.json"]) {
    try {
      const wres = await fetch(staticFile(cand));
      if (wres.ok) {
        const raw = await wres.json();
        words = Array.isArray(raw) ? (raw as WordCue[]) : ((raw.words ?? []) as WordCue[]);
        break;
      }
    } catch {
      continue;
    }
  }

  const fps = timeline.fps || 30;
  const durationInFrames = Math.max(30, Math.round((timeline.duration_s || 12) * fps));
  return {
    durationInFrames,
    fps,
    width: timeline.width || 1080,
    height: timeline.height || 1920,
    props: {
      ...props,
      timeline,
      words,
    },
  };
}

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="StudioV2Short"
        component={StudioV2Short}
        durationInFrames={360}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          timeline: DEFAULT_TIMELINE,
          words: [],
          captions: true,
        }}
        calculateMetadata={async ({ props }) => loadTimelineAndWords(props)}
      />
      <Composition
        id="StudioV2ShortEN"
        component={StudioV2Short}
        durationInFrames={360}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          timeline: DEFAULT_TIMELINE,
          words: [],
          captions: true,
          langOverride: "en",
        }}
        calculateMetadata={async ({ props }) => loadTimelineAndWords(props)}
      />
      <Composition
        id="StudioV2NoCaptions"
        component={StudioV2Short}
        durationInFrames={360}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          timeline: DEFAULT_TIMELINE,
          words: [],
          captions: false,
        }}
        calculateMetadata={async ({ props }) => loadTimelineAndWords(props)}
      />
    </>
  );
};
