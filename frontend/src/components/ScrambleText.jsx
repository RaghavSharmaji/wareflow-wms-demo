import { useEffect, useState } from "react";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/_-";

export function ScrambleText({ text, triggerKey = "", className = "" }) {
  const [display, setDisplay] = useState(text);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setDisplay(text);
      return undefined;
    }

    let frame = 0;
    const totalFrames = 18;
    let rafId = 0;

    const tick = () => {
      frame += 1;
      const progress = frame / totalFrames;
      const revealedCount = Math.floor(progress * text.length);

      const next = text
        .split("")
        .map((char, idx) => {
          if (char === " " || char === "\n") return char;
          if (idx < revealedCount) return char;
          return GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        })
        .join("");

      setDisplay(next);

      if (frame < totalFrames) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setDisplay(text);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [text, triggerKey]);

  return <span className={className}>{display}</span>;
}

export default ScrambleText;
