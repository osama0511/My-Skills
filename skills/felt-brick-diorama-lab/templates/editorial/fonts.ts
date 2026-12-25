import { useEffect, useState } from "react";
import { continueRender, delayRender, staticFile } from "remotion";

export const AR_FONT_FAMILY = "StudioReadexPro";
export const EN_FONT_FAMILY = "StudioInterBlack";

let loadedPromise: Promise<void> | null = null;

async function ensureFontsLoaded(): Promise<void> {
  if (typeof window === "undefined" || !("FontFace" in window)) {
    return;
  }
  const faces = [
    new FontFace(AR_FONT_FAMILY, `url(${staticFile("fonts/ReadexPro.ttf")}) format("truetype")`, {
      weight: "700",
      style: "normal",
    }),
    new FontFace(EN_FONT_FAMILY, `url(${staticFile("fonts/Inter-Black.ttf")}) format("truetype")`, {
      weight: "900",
      style: "normal",
    }),
  ];
  await Promise.all(
    faces.map(async (f) => {
      try {
        const loaded = await f.load();
        document.fonts.add(loaded);
      } catch {
        // Graceful fallback if an optional font was not copied into public/fonts
      }
    }),
  );
  await document.fonts.ready;
}

export function useStudioFonts(): boolean {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender("Loading Studio v2 AR/EN fonts"));

  useEffect(() => {
    if (!loadedPromise) {
      loadedPromise = ensureFontsLoaded();
    }
    loadedPromise
      .then(() => {
        setReady(true);
        continueRender(handle);
      })
      .catch(() => {
        setReady(true);
        continueRender(handle);
      });
  }, [handle]);

  return ready;
}
