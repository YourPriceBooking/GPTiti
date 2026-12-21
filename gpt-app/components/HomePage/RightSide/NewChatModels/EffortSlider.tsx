"use client";

import { useState, type CSSProperties, type PointerEvent } from "react";
import { chatLocale, effortLabel, type ReasoningEffort } from "@/lib/chat/reasoning";
import styles from "./EffortSlider.module.css";

type Props = {
  name: string;
  levels: readonly { effort: ReasoningEffort; amount: number }[];
  initial: ReasoningEffort;
  selected?: ReasoningEffort;
  onSelect: (effort: ReasoningEffort) => void;
  onClose: () => void;
  onDraggingChange: (dragging: boolean) => void;
};

function Icon({ path, size = 15 }: { path: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={path} />
  </svg>;
}

// The pointer follows a continuous track. Only real catalog stops can be previewed or applied.
function fraction(event: PointerEvent<HTMLInputElement>) {
  const rail = event.currentTarget.parentElement!.getBoundingClientRect();
  return Math.min(1, Math.max(0, (event.clientX - rail.left) / rail.width));
}

export function EffortSlider({ name, levels, initial, selected, onSelect, onClose, onDraggingChange }: Props) {
  const [choice, setChoice] = useState<ReasoningEffort>();
  const [drag, setDrag] = useState<{ pointer: number; fraction: number } | null>(null);
  const max = levels.length - 1;
  const index = drag ? Math.round(drag.fraction * max) : Math.max(0, levels.findIndex(l => l.effort === (choice ?? initial)));
  const level = levels[index];
  if (!level) return null;

  const locale = chatLocale();
  const uk = locale === "uk";
  const label = (effort: ReasoningEffort) => effortLabel(effort, effort === "none" ? "en" : locale);
  const caption = (effort: ReasoningEffort) =>
    uk && effort === "max" ? "Макс." : uk && effort === "xhigh" ? "Дуже вис." : label(effort);
  const title = label(level.effort);
  const amount = level.amount.toLocaleString("en-US");
  const position = drag?.fraction ?? index / Math.max(1, max);

  function choose(effort: ReasoningEffort) {
    setChoice(effort);
    onSelect(effort);
  }

  function start(event: PointerEvent<HTMLInputElement>) {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ pointer: event.pointerId, fraction: fraction(event) });
    onDraggingChange(true);
  }

  function finish(event: PointerEvent<HTMLInputElement>) {
    if (drag?.pointer !== event.pointerId) return;
    // A cancelled touch reverts to the previous preview without changing the chat.
    if (event.type === "pointerup") choose(levels[Math.round(fraction(event) * max)].effort);
    setDrag(null);
    onDraggingChange(false);
  }

  return <div className={styles.slider} dir="ltr" style={{
    "--count": levels.length, "--index": index, "--fraction": position,
  } as CSSProperties}>
    <div className={styles.heading}>
      <Icon size={17} path="M14.5 2 4 13h7l-1.5 9L20 10.5h-7Z" />
      <strong>{name} <span key={level.effort}>{title}</span></strong>
      <button type="button" aria-label={uk ? "Закрити" : "Close"} onClick={onClose}>
        <Icon path="m6 6 12 12M18 6 6 18" />
      </button>
    </div>
    <div className={styles.estimate}>≈ <strong key={level.effort}>{amount}</strong> <small>TITI</small></div>
    <div className={styles.rail} data-dragging={!!drag}>
      <div className={styles.band} aria-hidden="true">
        {/* Both waves repeat after 240 units so the light can travel without a seam. */}
        <svg className={styles.ribbons} viewBox="0 0 480 20" preserveAspectRatio="none" fill="none">
          <path d="M0 10q30-12 60 0t60 0 60 0 60 0 60 0 60 0 60 0 60 0" stroke="#a3ffff" strokeWidth="3" opacity=".48" />
          <path d="M0 10q30-12 60 0t60 0 60 0 60 0 60 0 60 0 60 0 60 0" stroke="white" opacity=".9" />
          <path d="M0 12q20 9 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0" stroke="#f0dcff" />
        </svg>
      </div>
      {levels.map((l, i) => <i key={l.effort} aria-hidden="true" data-lit={i <= position * max}
        style={{ left: `${i / Math.max(1, max) * 100}%` }} />)}
      <span className={styles.thumb} aria-hidden="true">
        <svg key={level.effort} viewBox="0 0 24 24" fill="currentColor">
          <path d="M11 2c1.3 7.1 2.9 8.7 10 10-7.1 1.3-8.7 2.9-10 10-1.3-7.1-2.9-8.7-10-10C8.1 10.7 9.7 9.1 11 2Z" />
          <path d="M19 1q.6 3.4 4 4-3.4.6-4 4-.6-3.4-4-4 3.4-.6 4-4Z" />
        </svg>
      </span>
      <input type="range" min={0} max={max} step={1} value={index} disabled={!max}
        aria-label={uk ? `Складність для ${name}` : `Reasoning effort for ${name}`}
        aria-valuetext={`${title}, ≈ ${amount} TITI`}
        onChange={e => { if (!drag) choose(levels[e.currentTarget.valueAsNumber].effort); }}
        onPointerDown={start}
        onPointerMove={e => {
          if (drag?.pointer === e.pointerId) setDrag({ pointer: e.pointerId, fraction: fraction(e) });
        }}
        onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} />
    </div>
    <div className={styles.steps}>
      {levels.map(({ effort, amount }, i) => <button type="button" key={effort} aria-pressed={i === index}
        aria-label={`${label(effort)}, ≈ ${amount.toLocaleString("en-US")} TITI`} onClick={() => choose(effort)}>
        <small>{caption(effort)}</small><b>{amount.toLocaleString("en-US")}</b>
      </button>)}
    </div>
    <div className={styles.footer}>
      <small>{uk ? "Приклад для 30 слів" : "30-word example"}</small>
      <small role="status">{choice && choice !== selected &&
        (uk ? "Застосується при закритті" : "Applies on close")}</small>
    </div>
  </div>;
}
