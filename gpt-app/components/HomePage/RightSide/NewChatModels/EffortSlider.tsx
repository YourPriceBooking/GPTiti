"use client";

import { useState, type CSSProperties, type PointerEvent } from "react";
import { chatLocale, effortLabel, type ReasoningEffort } from "@/lib/chat/reasoning";
import styles from "./EffortSlider.module.css";

type Props = {
  name: string;
  levels: readonly { effort: ReasoningEffort; amount: number }[];
  initial: ReasoningEffort;
  selected?: ReasoningEffort;
  onApply: (effort: ReasoningEffort) => void;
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

export function EffortSlider({ name, levels, initial, selected, onApply, onClose, onDraggingChange }: Props) {
  const [preview, setPreview] = useState(initial);
  const [drag, setDrag] = useState<{ pointer: number; fraction: number } | null>(null);
  const max = levels.length - 1;
  const index = drag ? Math.round(drag.fraction * max) : Math.max(0, levels.findIndex(l => l.effort === preview));
  const level = levels[index];
  if (!level) return null;

  const locale = chatLocale();
  const uk = locale === "uk";
  const label = (effort: ReasoningEffort) => effortLabel(effort, effort === "none" ? "en" : locale);
  const caption = (effort: ReasoningEffort) =>
    uk && effort === "max" ? "Макс." : uk && effort === "xhigh" ? "Дуже вис." : label(effort);
  const title = label(level.effort);
  const amount = level.amount.toLocaleString("en-US");
  const current = selected === level.effort;
  const applyText = current ? (uk ? "Обрано" : "Selected") : uk ? "Обрати рівень" : `Use ${title}`;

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
    if (event.type === "pointerup") setPreview(levels[Math.round(fraction(event) * max)].effort);
    setDrag(null);
    onDraggingChange(false);
  }

  return <div className={styles.slider} dir="ltr" style={{
    "--count": levels.length, "--index": index, "--fraction": drag?.fraction ?? index / Math.max(1, max),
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
      <div className={styles.band} aria-hidden="true" />
      {levels.map((l, i) => <i key={l.effort} aria-hidden="true"
        style={{ left: `${i / Math.max(1, max) * 100}%` }} />)}
      <span className={styles.thumb} aria-hidden="true" />
      <input type="range" min={0} max={max} step={1} value={index} disabled={!max}
        aria-label={uk ? `Складність для ${name}` : `Reasoning effort for ${name}`}
        aria-valuetext={`${title}, ≈ ${amount} TITI`}
        onChange={e => setPreview(levels[e.currentTarget.valueAsNumber].effort)}
        onPointerDown={start}
        onPointerMove={e => {
          if (drag?.pointer === e.pointerId) setDrag({ pointer: e.pointerId, fraction: fraction(e) });
        }}
        onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} />
    </div>
    <div className={styles.steps}>
      {levels.map(({ effort, amount }, i) => <button type="button" key={effort} aria-pressed={i === index}
        aria-label={`${label(effort)}, ≈ ${amount.toLocaleString("en-US")} TITI`} onClick={() => setPreview(effort)}>
        <small>{caption(effort)}</small><b>{amount.toLocaleString("en-US")}</b>
      </button>)}
    </div>
    <div className={styles.footer}>
      <small>{uk ? "Приклад для 30 слів" : "30-word example"}</small>
      <button type="button" className={styles.apply} data-current={current}
        aria-label={`${applyText} · ${name}${uk || current ? " · " + title : ""}`}
        onClick={current ? onClose : () => onApply(level.effort)}>
        {applyText}<Icon path={current ? "m4 13 5 5 11-13" : "M4 12h15m-6-6 6 6-6 6"} />
      </button>
    </div>
  </div>;
}
