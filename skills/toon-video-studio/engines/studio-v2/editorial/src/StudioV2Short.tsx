import React from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BilingualCaptions } from "./BilingualCaptions";
import { useStudioFonts } from "./fonts";
import { InsertsLayer } from "./Inserts";
import { MotionSeam } from "./MotionSeam";
import type { StudioV2Props } from "./types";

const ShotLayer: React.FC<{
  clipPath: string;
  shotFrames: number;
  fps: number;
  transitionIn?: StudioV2Props["timeline"]["shots"][number]["transition_in"];
  transitionOut?: StudioV2Props["timeline"]["shots"][number]["transition_in"];
}> = ({ clipPath, shotFrames, fps, transitionIn, transitionOut }) => {
  const localFrame = useCurrentFrame();
  return (
    <MotionSeam
      localFrame={localFrame}
      shotFrames={shotFrames}
      fps={fps}
      transitionIn={transitionIn}
      transitionOut={transitionOut}
    >
      <OffthreadVideo
        src={staticFile(clipPath)}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
        muted
      />
    </MotionSeam>
  );
};

export const StudioV2Short: React.FC<StudioV2Props> = ({ timeline, words, captions, langOverride }) => {
  useStudioFonts();
  const { fps } = useVideoConfig();
  const activeLang = langOverride ?? timeline.lang ?? "ar";

  return (
    // Opaque deep indigo stage ground prevents mid-seam white flashes (HyperFrames seam-craft rule)
    <AbsoluteFill style={{ backgroundColor: "#0B0D18", overflow: "hidden" }}>
      {timeline.shots.map((shot, idx) => {
        const startF = Math.round(shot.start_s * fps);
        const coreFrames = Math.max(1, Math.round((shot.end_s - shot.start_s) * fps));
        const nextShot = timeline.shots[idx + 1];
        const nextTr = nextShot?.transition_in;
        // Extend Sequence by tail_pad_f only when the next shot overlaps with a micro_dissolve
        const overlapTail = nextTr?.kind === "micro_dissolve" ? Math.min(shot.tail_pad_f ?? 0, nextTr.dur_f ?? 3) : 0;
        const seqFrames = coreFrames + overlapTail;

        return (
          <Sequence key={shot.id} from={startF} durationInFrames={seqFrames}>
            <ShotLayer
              clipPath={shot.clip_path}
              shotFrames={coreFrames}
              fps={fps}
              transitionIn={shot.transition_in}
              transitionOut={nextTr}
            />
          </Sequence>
        );
      })}

      {/* 2D Conceptual Inserts (X-Ray / Corkboard / HUD / Speed Lines) */}
      <InsertsLayer inserts={timeline.inserts} lang={activeLang} />

      {/* Clean Sentence-Case Bilingual AR/EN Captions */}
      <BilingualCaptions words={words} lang={activeLang} enabled={captions} />
    </AbsoluteFill>
  );
};
