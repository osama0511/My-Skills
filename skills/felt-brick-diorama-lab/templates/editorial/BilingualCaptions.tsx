import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { AR_FONT_FAMILY, EN_FONT_FAMILY } from "./fonts";
import type { LangCode, WordCue } from "./types";

/**
 * Clean bilingual Arabic/English viral captions matching audited /rea-video standards:
 * - 1-2 words per beat, natural sentence-case, pure white fill + crisp dark outline + soft shadow
 * - Zero noisy colored pill boxes
 * - Positioned cleanly at 70% frame height (validated 9/10 R6: clears faces & macro props, well above Shorts UI)
 * - -0.03 s visual lead before voice onset + subtle crisp pop-in (1.0 -> 1.07 -> 1.0)
 */
export const BilingualCaptions: React.FC<{
  words: WordCue[];
  lang: LangCode;
  enabled: boolean;
}> = ({ words, lang, enabled }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (!enabled || !words || words.length === 0) {
    return null;
  }

  // -0.03 s lead before voice onset (measured STEADY in /rea-video)
  const t = frame / fps + 0.03;
  const active = words.find((w) => t >= w.start && t < w.end);
  if (!active) {
    return null;
  }

  const cueLang: LangCode = active.lang ?? lang;
  const isArabic = cueLang === "ar" || /[\u0600-\u06FF]/.test(active.word);
  const ageF = Math.max(0, (t - active.start) * fps);
  // Crisp 3-frame elastic pop
  const popScale = ageF < 2 ? 0.92 + 0.16 * (ageF / 2) : ageF < 5 ? 1.08 - 0.08 * ((ageF - 2) / 3) : 1.0;

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: "70%",
        transform: `translateY(-50%) scale(${popScale.toFixed(4)})`,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        pointerEvents: "none",
        padding: "0 72px",
        zIndex: 50,
      }}
    >
      <div
        dir={isArabic ? "rtl" : "ltr"}
        style={{
          fontFamily: isArabic
            ? `"${AR_FONT_FAMILY}", "Segoe UI", Tahoma, sans-serif`
            : `"${EN_FONT_FAMILY}", "Inter", Arial, sans-serif`,
          fontWeight: isArabic ? 800 : 900,
          fontSize: isArabic ? 72 : 68,
          lineHeight: 1.15,
          letterSpacing: isArabic ? "0px" : "-0.5px",
          color: "#FFFFFF",
          textAlign: "center",
          WebkitTextStroke: "10px #12101A",
          paintOrder: "stroke fill",
          textShadow: "0 6px 18px rgba(8, 7, 16, 0.72)",
          maxWidth: "88%",
        }}
      >
        {active.word}
      </div>
    </div>
  );
};
