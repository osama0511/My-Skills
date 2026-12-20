import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { AR_FONT_FAMILY, EN_FONT_FAMILY } from "./fonts";
import type { InsertSpec, LangCode } from "./types";

const XRayCutaway: React.FC<{ localFrame: number; durFrames: number; label: string; isAr: boolean }> = ({
  localFrame,
  durFrames,
  label,
  isAr,
}) => {
  const enter = interpolate(localFrame, [0, 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exit = interpolate(localFrame, [durFrames - 8, durFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const op = Math.min(enter, exit);
  const pulse = (localFrame % 24) / 24;

  return (
    <div
      style={{
        position: "absolute",
        right: 48,
        top: 190,
        width: 340,
        padding: "22px 24px",
        borderRadius: 24,
        background: "rgba(10, 22, 42, 0.78)",
        border: "2px solid rgba(72, 232, 255, 0.72)",
        boxShadow: "0 0 36px rgba(56, 220, 255, 0.35)",
        opacity: op,
        transform: `translate3d(${((1 - enter) * 48).toFixed(1)}px, 0, 0) scale(${(0.94 + 0.06 * enter).toFixed(3)})`,
        zIndex: 30,
      }}
    >
      <svg width="292" height="160" viewBox="0 0 292 160" style={{ display: "block" }}>
        <circle cx="146" cy="80" r={22 + pulse * 48} fill="none" stroke="#48E8FF" strokeWidth="2.5" opacity={1 - pulse} />
        <circle cx="146" cy="80" r={16 + ((pulse + 0.5) % 1) * 48} fill="none" stroke="#48E8FF" strokeWidth="2" opacity={1 - ((pulse + 0.5) % 1)} />
        <rect x="108" y="34" width="76" height="92" rx="32" fill="rgba(72, 232, 255, 0.16)" stroke="#72F2FF" strokeWidth="3" />
        <circle cx="146" cy="70" r="22" fill="rgba(255, 118, 168, 0.85)" stroke="#FFD6E7" strokeWidth="2.5" />
        <path d="M 134 70 Q 146 56 158 70 Q 146 84 134 70 Z" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />
      </svg>
      <div
        dir={isAr ? "rtl" : "ltr"}
        style={{
          marginTop: 8,
          fontFamily: isAr ? `"${AR_FONT_FAMILY}", sans-serif` : `"${EN_FONT_FAMILY}", sans-serif`,
          fontSize: 30,
          fontWeight: 800,
          color: "#B4F7FF",
          textAlign: "center",
          letterSpacing: isAr ? "0px" : "0.6px",
        }}
      >
        {label}
      </div>
    </div>
  );
};

const CorkboardDiagram: React.FC<{ localFrame: number; durFrames: number; cards: string[]; isAr: boolean }> = ({
  localFrame,
  durFrames,
  cards,
  isAr,
}) => {
  const enter = interpolate(localFrame, [0, 9], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exit = interpolate(localFrame, [durFrames - 8, durFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const op = Math.min(enter, exit);
  const lineDraw = interpolate(localFrame, [5, 22], [260, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const c0 = cards[0] ?? (isAr ? "البيئة" : "WORLD");
  const c1 = cards[1] ?? (isAr ? "الإضاءة" : "LIGHT");
  const c2 = cards[2] ?? (isAr ? "الشخصية" : "PUPPET");

  return (
    <div
      style={{
        position: "absolute",
        left: 52,
        top: 165,
        width: 410,
        height: 240,
        borderRadius: 20,
        background: "linear-gradient(135deg, #8F623B 0%, #6D4628 100%)",
        border: "6px solid #3B2515",
        boxShadow: "0 16px 36px rgba(0, 0, 0, 0.55)",
        opacity: op,
        transform: `translate3d(0, ${((1 - enter) * -36).toFixed(1)}px, 0) rotate(-1.5deg)`,
        zIndex: 30,
        overflow: "hidden",
      }}
    >
      <svg width="410" height="240" viewBox="0 0 410 240" style={{ position: "absolute", inset: 0 }}>
        <path
          d="M 102 74 L 298 86 L 204 176 Z"
          fill="none"
          stroke="#E53935"
          strokeWidth="4.5"
          strokeDasharray="260"
          strokeDashoffset={lineDraw}
        />
      </svg>
      {[
        { txt: c0, left: 26, top: 34, rot: -4 },
        { txt: c1, left: 222, top: 44, rot: 3.5 },
        { txt: c2, left: 120, top: 140, rot: -2 },
      ].map((card, i) => (
        <div
          key={i}
          dir={isAr ? "rtl" : "ltr"}
          style={{
            position: "absolute",
            left: card.left,
            top: card.top,
            width: 156,
            padding: "12px 10px",
            background: "#F9F1DF",
            border: "2px solid #D8C7A8",
            borderRadius: 8,
            boxShadow: "0 6px 14px rgba(0,0,0,0.35)",
            transform: `rotate(${card.rot}deg)`,
            fontFamily: isAr ? `"${AR_FONT_FAMILY}", sans-serif` : `"${EN_FONT_FAMILY}", sans-serif`,
            fontSize: 24,
            fontWeight: 800,
            color: "#221A18",
            textAlign: "center",
          }}
        >
          <div
            style={{
              width: 12,
              height: 12,
              borderRadius: "50%",
              background: "#D63333",
              position: "absolute",
              top: -6,
              left: "50%",
              transform: "translateX(-50%)",
              boxShadow: "0 2px 4px rgba(0,0,0,0.45)",
            }}
          />
          {card.txt}
        </div>
      ))}
    </div>
  );
};

const DepthHudOverlay: React.FC<{ localFrame: number; durFrames: number; label: string; isAr: boolean }> = ({
  localFrame,
  durFrames,
  label,
  isAr,
}) => {
  const op = Math.min(
    interpolate(localFrame, [0, 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
    interpolate(localFrame, [durFrames - 6, durFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
  );
  return (
    <div style={{ position: "absolute", left: 32, top: 220, bottom: 520, width: 220, opacity: op, zIndex: 25, pointerEvents: "none" }}>
      <svg width="220" height="420" viewBox="0 0 220 420">
        {Array.from({ length: 15 }).map((_, i) => (
          <line key={i} x1="0" y1={i * 28} x2={i % 3 === 0 ? 34 : 16} y2={i * 28} stroke="#FFFFFF" strokeWidth="2.5" opacity="0.7" />
        ))}
        <line x1="0" y1="196" x2="210" y2="196" stroke="#7AE8FF" strokeWidth="2.5" strokeDasharray="8 6" />
      </svg>
      <div
        dir={isAr ? "rtl" : "ltr"}
        style={{
          position: "absolute",
          top: 154,
          left: 44,
          fontFamily: isAr ? `"${AR_FONT_FAMILY}", sans-serif` : `"${EN_FONT_FAMILY}", sans-serif`,
          fontSize: 26,
          fontWeight: 800,
          color: "#E8FBFF",
          textShadow: "0 3px 10px rgba(0,0,0,0.7)",
        }}
      >
        {label}
      </div>
    </div>
  );
};

const ComicSpeedLines: React.FC<{ localFrame: number; durFrames: number }> = ({ localFrame, durFrames }) => {
  const op = Math.min(
    interpolate(localFrame, [0, 3], [0, 0.72], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
    interpolate(localFrame, [durFrames - 4, durFrames], [0.72, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
  );
  const rot = (localFrame % 3) * 4;
  return (
    <svg
      width="1080"
      height="1920"
      viewBox="0 0 1080 1920"
      style={{ position: "absolute", inset: 0, opacity: op, pointerEvents: "none", zIndex: 20 }}
    >
      <g transform={`translate(540 960) rotate(${rot})`}>
        {Array.from({ length: 32 }).map((_, i) => {
          const a = (i / 32) * Math.PI * 2;
          const r0 = 420 + ((i * 37) % 120);
          const r1 = 1150;
          return (
            <line
              key={i}
              x1={Math.cos(a) * r0}
              y1={Math.sin(a) * r0}
              x2={Math.cos(a) * r1}
              y2={Math.sin(a) * r1}
              stroke="#FFFFFF"
              strokeWidth={i % 3 === 0 ? 5 : 2.5}
              opacity={0.75}
            />
          );
        })}
      </g>
    </svg>
  );
};

export const InsertsLayer: React.FC<{ inserts?: InsertSpec[]; lang: LangCode }> = ({ inserts, lang }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (!inserts || inserts.length === 0) return null;

  return (
    <>
      {inserts.map((ins) => {
        const startF = Math.round(ins.start_s * fps);
        const durF = Math.max(4, Math.round(ins.dur_s * fps));
        if (frame < startF || frame >= startF + durF) return null;
        const localF = frame - startF;
        const isAr = lang === "ar";
        const props = ins.props ?? {};

        if (ins.kind === "xray") {
          const label = String(isAr ? (props.label_ar ?? props.label ?? "تحليل الإضاءة") : (props.label_en ?? props.label ?? "LIGHT SCAN"));
          return <XRayCutaway key={ins.id} localFrame={localF} durFrames={durF} label={label} isAr={isAr} />;
        }
        if (ins.kind === "corkboard") {
          const cards = (isAr ? props.cards_ar : props.cards_en) as string[] | undefined;
          return <CorkboardDiagram key={ins.id} localFrame={localF} durFrames={durF} cards={cards ?? []} isAr={isAr} />;
        }
        if (ins.kind === "hud") {
          const label = String(isAr ? (props.label_ar ?? props.label ?? "منطقة العمق") : (props.label_en ?? props.label ?? "DEPTH ZONE"));
          return <DepthHudOverlay key={ins.id} localFrame={localF} durFrames={durF} label={label} isAr={isAr} />;
        }
        if (ins.kind === "speedlines") {
          return <ComicSpeedLines key={ins.id} localFrame={localF} durFrames={durF} />;
        }
        return null;
      })}
    </>
  );
};
