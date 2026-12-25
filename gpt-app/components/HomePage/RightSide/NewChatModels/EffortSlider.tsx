"use client";

import { useState, type CSSProperties, type PointerEvent } from "react";
import type { ModelCard } from "@/config/modelDiscovery";
import { chatLocale, effortLabel, type ReasoningEffort } from "@/lib/chat/reasoning";
import { ModelGlyph } from "./ModelGlyph";
import styles from "./EffortSlider.module.css";

export type EffortSliderProps = {
  model: ModelCard;
  levels: readonly { effort: ReasoningEffort; amount: number }[];
  initial: ReasoningEffort;
  selected?: ReasoningEffort;
  onSelect: (effort: ReasoningEffort) => void;
  onClose: () => void;
  onDraggingChange?: (dragging: boolean) => void;
  onChooseModel?: () => void;
  hasDraft?: boolean;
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

export function EffortSlider({
  model, levels, initial, selected, onSelect, onClose, onDraggingChange, onChooseModel, hasDraft,
}: EffortSliderProps) {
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
  const { name, icon, accent } = model;
  const identity = <>
    <span className={styles.emblem} style={{ color: accent }} aria-hidden="true">
      <ModelGlyph icon={icon} />
    </span>
    <bdi dir="ltr">{name}</bdi>
  </>;

  function choose(effort: ReasoningEffort) {
    setChoice(effort);
    onSelect(effort);
  }

  function start(event: PointerEvent<HTMLInputElement>) {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ pointer: event.pointerId, fraction: fraction(event) });
    onDraggingChange?.(true);
  }

  function finish(event: PointerEvent<HTMLInputElement>) {
    if (drag?.pointer !== event.pointerId) return;
    // A cancelled touch reverts to the previous preview without changing the chat.
    if (event.type === "pointerup") choose(levels[Math.round(fraction(event) * max)].effort);
    setDrag(null);
    onDraggingChange?.(false);
  }

  return <div className={styles.slider} dir="ltr" style={{
    "--count": levels.length, "--index": index, "--fraction": position,
  } as CSSProperties}>
    <div className={styles.heading}>
      {onChooseModel ? <button type="button" className={styles.model} onClick={onChooseModel}
        aria-haspopup="menu" aria-label={uk ? `${name}. Вибрати модель` : `${name}. Choose a model`}>
        {identity}
        <Icon size={15} path="m6 9 6 6 6-6" />
      </button> : <strong className={styles.model}>{identity}</strong>}
      <button type="button" className={styles.close} aria-label={uk ? "Закрити" : "Close"} onClick={onClose}>
        <Icon path="m6 6 12 12M18 6 6 18" />
      </button>
    </div>
    <div className={styles.estimate} key={level.effort}>{title} · ≈ {amount} TITI</div>
    <div className={styles.rail} data-dragging={!!drag}>
      <div className={styles.band} aria-hidden="true" />
      {levels.map((l, i) => <i key={l.effort} aria-hidden="true" data-lit={i <= position * max}
        style={{ left: `${i / Math.max(1, max) * 100}%` }} />)}
      <span className={styles.thumb} aria-hidden="true">
        <span key={level.effort} />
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
      <small>{hasDraft ? (uk ? "Оцінка для чернетки" : "Draft estimate")
        : (uk ? "Приклад для 30 слів" : "30-word example")}</small>
      <small role="status">{choice && choice !== selected &&
        (uk ? "Застосується при закритті" : "Applies on close")}</small>
    </div>
  </div>;
}
