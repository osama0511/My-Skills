import React, { useMemo } from "react";
import { gsap } from "gsap";
import type { TransitionSpec } from "./types";

interface SeamState {
  x: number;
  y: number;
  scale: number;
  opacity: number;
  blur: number;
}

/**
 * Deterministic HyperFrames Motion Doctrine seam evaluator.
 * Evaluates a paused GSAP timeline synchronously against a plain JS state object via tl.seek(t, false),
 * guaranteeing zero React useEffect paint races during headless Remotion frame capture.
 *
 * Implements:
 * - cut_the_curve: 12% partial travel (~130px on 1080w), mirrored power4.in (exit) / power4.out (entry)
 * - zoom_through: forward Z sign (exit 1 -> 1.2, entry 0.75 -> 1) with expo.out landing + 14px peak blur
 * - inverse_zoom: backward Z sign (exit 1 -> 0.8, entry 1.25 -> 1) for payoff arrival beats
 * - micro_dissolve: 2-3 frame studio crossfade (uses 4-frame tail pad from render_shots.py)
 */
export function evaluateSeamStyle(
  localFrame: number,
  shotFrames: number,
  fps: number,
  transitionIn?: TransitionSpec,
  transitionOut?: TransitionSpec,
): React.CSSProperties {
  const state: SeamState = { x: 0, y: 0, scale: 1, opacity: 1, blur: 0 };

  // 1. Entry half (first dur_f frames of shot)
  if (transitionIn && transitionIn.kind !== "cut") {
    const durF = Math.max(2, transitionIn.dur_f ?? (transitionIn.kind === "micro_dissolve" ? 3 : 9));
    if (localFrame < durF) {
      const durS = durF / fps;
      const t = Math.max(0, Math.min(durS, localFrame / fps));
      const tl = gsap.timeline({ paused: true });

      if (transitionIn.kind === "cut_the_curve") {
        const travel = 132;
        const dir = transitionIn.dir ?? "left";
        const fromX = dir === "left" ? travel : dir === "right" ? -travel : 0;
        const fromY = dir === "up" ? travel : dir === "down" ? -travel : 0;
        state.x = fromX;
        state.y = fromY;
        state.opacity = 0.35;
        state.blur = 8;
        tl.to(state, { x: 0, y: 0, opacity: 1, blur: 0, duration: durS, ease: "power4.out" }, 0);
      } else if (transitionIn.kind === "zoom_through") {
        state.scale = 0.76;
        state.opacity = 0.18;
        state.blur = 14;
        tl.to(state, { scale: 1, opacity: 1, blur: 0, duration: durS, ease: "expo.out" }, 0);
      } else if (transitionIn.kind === "inverse_zoom") {
        state.scale = 1.24;
        state.opacity = 0.18;
        state.blur = 14;
        tl.to(state, { scale: 1, opacity: 1, blur: 0, duration: durS, ease: "expo.out" }, 0);
      } else if (transitionIn.kind === "micro_dissolve") {
        state.opacity = 0;
        tl.to(state, { opacity: 1, duration: durS, ease: "none" }, 0);
      } else if (transitionIn.kind === "fg_wipe") {
        state.x = 64;
        state.opacity = 0.25;
        tl.to(state, { x: 0, opacity: 1, duration: durS, ease: "power3.out" }, 0);
      }
      tl.seek(t, false);
      tl.kill();
    }
  }

  // 2. Exit half (last exitF frames before the next cut — velocity-matched acceleration!)
  if (transitionOut && transitionOut.kind !== "cut" && transitionOut.kind !== "micro_dissolve") {
    const exitF = Math.max(2, Math.min(8, transitionOut.dur_f ?? 7));
    const rem = shotFrames - localFrame;
    if (rem <= exitF && rem >= 0) {
      const durS = exitF / fps;
      const t = Math.max(0, Math.min(durS, (exitF - rem) / fps));
      const tl = gsap.timeline({ paused: true });

      if (transitionOut.kind === "cut_the_curve") {
        const travel = 132;
        const dir = transitionOut.dir ?? "left";
        const toX = dir === "left" ? -travel : dir === "right" ? travel : 0;
        const toY = dir === "up" ? -travel : dir === "down" ? travel : 0;
        tl.to(state, { x: toX, y: toY, blur: 8, duration: durS, ease: "power4.in" }, 0);
        tl.to(state, { opacity: 0.25, duration: durS * 0.85, ease: "none" }, 0);
      } else if (transitionOut.kind === "zoom_through") {
        tl.to(state, { scale: 1.2, blur: 14, duration: durS, ease: "power3.in" }, 0);
        tl.to(state, { opacity: 0.2, duration: durS, ease: "none" }, 0);
      } else if (transitionOut.kind === "inverse_zoom") {
        tl.to(state, { scale: 0.8, blur: 14, duration: durS, ease: "power3.in" }, 0);
        tl.to(state, { opacity: 0.2, duration: durS, ease: "none" }, 0);
      }
      tl.seek(t, false);
      tl.kill();
    }
  }

  // Prevent empty dark border strips from peeking on full-bleed horizontal/vertical cut_the_curve whips
  const bleedScale = Math.abs(state.x) > 0.5 || Math.abs(state.y) > 0.5 ? 1 + (Math.abs(state.x) + Math.abs(state.y)) / 460 : 1;
  const finalScale = state.scale * bleedScale;

  return {
    width: "100%",
    height: "100%",
    position: "absolute",
    inset: 0,
    transform: `translate3d(${state.x.toFixed(2)}px, ${state.y.toFixed(2)}px, 0) scale(${finalScale.toFixed(4)})`,
    opacity: Number(state.opacity.toFixed(4)),
    filter: state.blur > 0.2 ? `blur(${state.blur.toFixed(1)}px)` : undefined,
    willChange: "transform, opacity",
  };
}

export const MotionSeam: React.FC<{
  localFrame: number;
  shotFrames: number;
  fps: number;
  transitionIn?: TransitionSpec;
  transitionOut?: TransitionSpec;
  children: React.ReactNode;
}> = ({ localFrame, shotFrames, fps, transitionIn, transitionOut, children }) => {
  const style = useMemo(
    () => evaluateSeamStyle(localFrame, shotFrames, fps, transitionIn, transitionOut),
    [localFrame, shotFrames, fps, transitionIn, transitionOut],
  );
  return <div style={style}>{children}</div>;
};
