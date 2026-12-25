"use client";

import { autoUpdate, computePosition, flip, hide, offset, shift, size } from "@floating-ui/dom";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { TOOLTIP_CLOSE_DELAY_MS, TOOLTIP_OPEN_DELAY_MS } from "@/components/common/ActionTooltip/hoverTooltip";
import type { ModelCard } from "@/config/modelDiscovery";
import { chatLocale, effortLabel, type ReasoningEffort } from "@/lib/chat/reasoning";
import { EffortSlider } from "./EffortSlider";
import { useModelPanels } from "./ComposerControls";
import styles from "./NewChatModels.module.css";

type Props = {
  model: ModelCard;
  levels: readonly { effort: ReasoningEffort; amount: number }[];
  selected?: ReasoningEffort;
  busy: boolean;
  onApply: (level: ReasoningEffort) => void;
  children: ReactNode;
};

const mobile = "(max-width: 640px)";

export function CardEffort({ model, levels, selected, onApply, busy, children }: Props) {
  const panels = useModelPanels();
  const [mode, setMode] = useState<"waiting" | "hover" | "pinned" | "sheet" | null>(null);
  const id = useId();
  const anchor = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const timer = useRef<number | undefined>(undefined);
  // Only a completed interaction queues a change. Keep the original draft scope
  // and consume the choice once, even when the same dismissal also causes blur.
  const pending = useRef<(() => void) | null>(null);
  const overPrice = useRef(false);
  const dragging = useRef(false);
  const keyboard = useRef(false);
  const exit = useRef<Animation | undefined>(undefined);
  const current = levels.find(l => l.effort === selected);
  const initial = current ?? levels.find(l => l.effort === "medium") ?? levels[0];
  const locale = chatLocale();
  const label = effortLabel(initial.effort, initial.effort === "none" ? "en" : locale);
  const title = locale === "uk" ? `Вартість і складність для ${model.name}` : `Cost and effort for ${model.name}`;
  const open = mode !== null && mode !== "waiting" && !busy;
  const isSheet = mode === "sheet";

  const cancelTimers = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    exit.current?.cancel();
    exit.current = undefined;
  }, []);
  const close = useCallback(() => {
    cancelTimers();
    dragging.current = false;
    keyboard.current = false;
    const apply = pending.current;
    pending.current = null;
    setMode(null);
    apply?.();
  }, [cancelTimers]);
  function dismiss() {
    button.current?.focus({ preventScroll: true });
    close();
  }
  function leave() {
    cancelTimers();
    if (mode === "waiting") return close();
    if ((mode === "hover" || mode === "pinned") && !dragging.current && !keyboard.current) {
      timer.current = window.setTimeout(() => {
        if (!popup.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return close();
        exit.current = popup.current.animate({ opacity: [1, 0], transform: ["scale(1)", "scale(.97)"] },
          { duration: 150, easing: "ease-in", fill: "forwards" });
        exit.current.onfinish = close;
      }, TOOLTIP_CLOSE_DELAY_MS);
    }
  }
  useEffect(() => {
    if (mode !== "waiting") return;
    const cancel = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    document.addEventListener("keydown", cancel);
    const stillCurrent = panels.beginHover();
    const delay = window.setTimeout(() => setMode(stillCurrent() ? "hover" : null), TOOLTIP_OPEN_DELAY_MS);
    return () => {
      document.removeEventListener("keydown", cancel);
      window.clearTimeout(delay);
    };
  }, [mode, close, panels]);
  useEffect(() => cancelTimers, [cancelTimers]);
  useLayoutEffect(() => {
    if (open) return panels.show(close);
  }, [open, panels, close]);
  useLayoutEffect(() => {
    if (!open) return;
    const media = window.matchMedia(mobile);
    const outside = (event: PointerEvent) => {
      if (anchor.current?.contains(event.target as Node)) return;
      // Do not dismiss the parent picker before a different model can receive its click.
      if ((event.target as Element).closest(`.${styles.pick}`)) pending.current = null;
      close();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      if (anchor.current?.contains(document.activeElement)) button.current?.focus({ preventScroll: true });
      close();
    };
    media.addEventListener("change", close);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape, true);
    return () => {
      media.removeEventListener("change", close);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open, close]);

  useLayoutEffect(() => {
    if (!open || !anchor.current) return;
    const dialog = sheet.current;
    if (dialog) {
      dialog.showModal();
      return () => dialog.close();
    }
    const panel = popup.current;
    if (!panel) return;
    // Manual light dismissal keeps a click on the price from closing the
    // existing hover preview before the button can pin it in the top layer.
    panel.showPopover?.();
    const reference = anchor.current;
    let revision = 0;
    const stop = autoUpdate(reference, panel, async () => {
      const stamp = ++revision;
      const { x, y, placement, middlewareData } = await computePosition(reference, panel, {
        strategy: "fixed", placement: "bottom",
        middleware: [
          offset(5), flip({ padding: 8, crossAxis: false }), shift({ padding: 8 }),
          size({ padding: 8, apply({ availableHeight }) {
            panel.style.maxHeight = Math.max(0, availableHeight) + "px";
          }}), hide(),
        ],
      });
      if (stamp !== revision) return;
      if (middlewareData.hide?.referenceHidden) return close();
      panel.style.left = x + "px";
      panel.style.top = y + "px";
      const first = !panel.dataset.placed;
      panel.dataset.placed = placement;
      if (first && keyboard.current) panel.querySelector("input")?.focus({ preventScroll: true });
    });
    return () => { ++revision; stop(); panel.hidePopover?.(); };
  }, [open, isSheet, close]);

  useLayoutEffect(() => {
    if (open && (isSheet || (mode === "pinned" && popup.current?.dataset.placed))) {
      (sheet.current ?? popup.current)?.querySelector("input")?.focus({ preventScroll: true });
    }
  }, [open, mode, isSheet]);

  const slider = open && <EffortSlider model={model} levels={levels} selected={current?.effort}
    initial={initial.effort} onClose={dismiss}
    onSelect={level => {
      pending.current = level === selected ? null : () => onApply(level);
    }}
    onDraggingChange={value => {
      dragging.current = value;
      cancelTimers();
      if (!value && !popup.current?.matches(":hover") && !button.current?.matches(":hover")) leave();
    }} />;

  return <div className={styles.effortCard} ref={anchor}
    onPointerMove={open ? event => {
      // A flipped panel sits above the title. Allow slow travel up from the price.
      if (timer.current !== undefined && event.movementY < 0 && popup.current?.dataset.placed === "top") leave();
    } : undefined}
    onClickCapture={e => {
      if (!(e.target as Element).closest(`.${styles.pick}`)) return;
      // The same card's model-only handler would otherwise restore the old level.
      if (pending.current) e.stopPropagation();
      close();
    }}
    onBlur={e => {
      if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) close();
    }}>
    {children}
    <button ref={button} type="button" className={styles.price} disabled={busy}
      aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined}
      aria-label={`${title}, ${label}, ≈ ${initial.amount.toLocaleString("en-US")} TITI`}
      // Collapsing the composer list can uncover a price under a stationary mouse.
      // Arm once per visit so Escape stays effective until the pointer leaves.
      onPointerMove={event => {
        if (overPrice.current || event.pointerType !== "mouse" || event.buttons || busy || window.matchMedia(mobile).matches) return;
        overPrice.current = true;
        cancelTimers();
        if (!open) setMode("waiting");
      }}
      onPointerLeave={() => {
        overPrice.current = false;
        leave();
      }}
      onClick={() => {
        cancelTimers();
        if (mode === "pinned") close();
        else {
          keyboard.current = true;
          setMode(window.matchMedia(mobile).matches ? "sheet" : "pinned");
        }
      }}>
      <bdi dir="ltr">≈ {initial.amount.toLocaleString("en-US")} TITI · {label}</bdi>
      <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="m4 6 4 4 4-4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      </svg>
    </button>
    {open && (isSheet ?
      <dialog ref={sheet} id={id} aria-label={title} className={styles.sheet}
        onCancel={e => { e.preventDefault(); e.stopPropagation(); close(); }}
        onClick={e => { if (e.target === e.currentTarget) close(); }}>
        {slider}
      </dialog> :
      <div ref={popup} id={id} role="dialog" aria-label={title} className={styles.popup} popover="manual"
        onPointerEnter={cancelTimers}
        onPointerLeave={leave}
        onPointerDownCapture={event => {
          if (event.pointerType === "mouse") keyboard.current = false;
        }}
        onKeyDown={() => { keyboard.current = true; cancelTimers(); }}>
        {slider}
      </div>)}
  </div>;
}
