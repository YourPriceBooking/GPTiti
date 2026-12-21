"use client";

import { useLayoutEffect, useRef } from "react";

// The parent is an inline-size container. Reserve enough room at the minimum
// size, then let the text scale up to its usual size as the container grows.
export function useFittedTokenAmount(amount: string | null, minSize = 12) {
  const amountRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const text = amountRef.current;
    const slot = text?.parentElement;
    if (amount === null || !text || !slot) return;

    let observer: ResizeObserver | undefined;
    const measure = () => {
      text.style.fontSize = `${minSize}px`;
      const width = text.offsetWidth;
      text.style.removeProperty("font-size");
      if (!width) {
        // A hidden sidebar has no measurable width until it opens.
        observer ??= new ResizeObserver(measure);
        observer.observe(text);
        return;
      }
      observer?.disconnect();
      const minWidth = width + 1; // offsetWidth rounds to whole pixels.
      slot.style.setProperty("--amount-min-width", `${minWidth}px`);
      slot.style.setProperty("--amount-fit", `${(100 * minSize) / minWidth}cqi`);
    };

    measure();
    document.fonts.addEventListener("loadingdone", measure);
    return () => {
      observer?.disconnect();
      document.fonts.removeEventListener("loadingdone", measure);
    };
  }, [amount, minSize]);

  return amountRef;
}
