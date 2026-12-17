"use client";

import { useEffect, useRef, useState } from "react";
import css from "./Comparison.module.css";

export function CostExamples({ models }: {
  models: { name: string; cost: number; accent: string }[];
}) {
  const [count, setCount] = useState(10);
  const difference = Math.abs(models[0].cost - models[1].cost) * count;
  return (
    <div className={css.calculator}>
      <div className={css.control}>
        <span>Example requests</span>
        <div className={css.toggle} role="group" aria-label="Number of example requests">
          {[1, 10, 100].map(n => (
            <button key={n} type="button" aria-pressed={n === count} onClick={() => setCount(n)}>{n}</button>
          ))}
        </div>
      </div>
      <div aria-live="polite" aria-atomic="true">
        {models.map(({ name, cost, accent }) => (
          <div className={css.amount} key={name}>
            <span><i style={{ backgroundColor: accent }} />{name}</span>
            <strong>≈ {(cost * count).toLocaleString("en-US")} TITI</strong>
          </div>
        ))}
        <p className={css.gap}>{difference
          ? `Estimated difference of ${difference.toLocaleString("en-US")} TITI`
          : "Same total for the example token counts"}</p>
      </div>
    </div>
  );
}

export function CopyPrompt({ prompt }: { prompt: string }) {
  const [label, setLabel] = useState("Copy prompt");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setLabel("Copied");
    } catch {
      setLabel("Select the prompt to copy it");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setLabel("Copy prompt"), 2600);
  }

  return (
    <button type="button" className={css.copy} onClick={copy} aria-live="polite">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="8" y="8" width="13" height="13" rx="3" />
        <path d="M15 5V4a1 1 0 0 0-1-1H6a3 3 0 0 0-3 3v8a1 1 0 0 0 1 1h1" />
      </svg>
      {label}
    </button>
  );
}
