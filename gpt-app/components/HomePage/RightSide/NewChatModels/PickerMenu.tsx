"use client";

import { autoUpdate, computePosition, flip, hide, offset, shift, size } from "@floating-ui/dom";
import { useCallback, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { EffortSlider, type EffortSliderProps } from "./EffortSlider";
import { useModelPanels } from "./ComposerControls";
import styles from "./ComposerModelPicker.module.css";

type Props = {
  title: string;
  label: string;
  triggerClass: string;
  trigger: ReactNode;
  disabled: boolean;
  onOpen: () => void;
  children: (close: () => void, showEffort: () => void) => ReactNode;
  footer?: (close: () => void) => ReactNode;
  slider?: Pick<EffortSliderProps, "model" | "levels" | "initial" | "selected" | "hasDraft"> & {
    title: string;
    onApply: EffortSliderProps["onSelect"];
  };
};

function focusItem(item: HTMLElement, list: HTMLElement) {
  item.focus({ preventScroll: true });
  if (!list.contains(item)) return;
  const row = item.getBoundingClientRect();
  const bounds = list.getBoundingClientRect();
  const offset = row.top < bounds.top ? row.top - bounds.top : Math.max(0, row.bottom - bounds.bottom);
  if (offset) list.scrollBy({ top: offset, behavior: "instant" });
}

export default function PickerMenu({ title, label, triggerClass, trigger, disabled, onOpen, children, footer, slider }: Props) {
  const id = useId();
  const panels = useModelPanels();
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const keyboardOpened = useRef(false);
  const [view, setView] = useState<"effort" | "models" | null>(null);
  const pending = useRef<(() => void) | null>(null);
  const open = view !== null;
  const showingEffort = view === "effort" && !!slider;

  // Keep the popover mounted, but scope previews to one model and its available stops.
  const sliderKey = slider && `${slider.model.id}:${slider.levels.map(l => l.effort).join(",")}`;
  useLayoutEffect(() => { pending.current = null; }, [sliderKey]);

  // Keep the draft scope captured by the last completed slider gesture.
  // Handoff to the list and native light dismissal can each finish a preview.
  const finishPreview = useCallback(() => {
    const apply = pending.current;
    pending.current = null;
    if (!disabled && showingEffort) apply?.();
  }, [disabled, showingEffort]);

  const dismiss = useCallback(() => {
    finishPreview();
    setView(null);
    menu.current?.hidePopover?.();
  }, [finishPreview]);

  function close() {
    dismiss();
    button.current?.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    // Handoff commits a finished gesture without moving focus back to the trigger.
    if (open && !disabled) return panels.show(dismiss);
  }, [open, disabled, panels, dismiss]);

  useLayoutEffect(() => {
    const panel = menu.current;
    const anchor = button.current;
    const rows = list.current;
    if (!open || !panel || !anchor) return;
    if (disabled) {
      pending.current = null;
      panel.hidePopover?.();
      return;
    }
    const middleware = [
      offset(5),
      flip({ padding: 8, crossAxis: false, flipAlignment: false }),
      // In short viewports the list and the slider may need to overlap the trigger.
      shift(({ rects }) => {
        const { y, height } = rects.reference;
        const viewport = window.visualViewport?.height ?? window.innerHeight;
        return { padding: 8, crossAxis: Math.max(y, viewport - y - height) < 300 };
      }),
      size({ padding: 8, apply({ availableHeight, availableWidth }) {
        panel.style.maxHeight = Math.max(0, availableHeight) + "px";
        panel.style.maxWidth = Math.max(0, availableWidth) + "px";
      }}),
      hide(),
    ];
    let revision = 0;
    const stop = autoUpdate(anchor, panel, async () => {
      const current = ++revision;
      const { x, y, placement, middlewareData } = await computePosition(anchor, panel, {
        strategy: "fixed", placement: "bottom-start", middleware,
      });
      if (current !== revision) return;
      if (middlewareData.hide?.referenceHidden) {
        dismiss();
        return;
      }
      panel.style.left = x + "px";
      panel.style.top = y + "px";
      if (!panel.dataset.placed) {
        panel.dataset.placed = placement;
        if (showingEffort) {
          const control = panel.querySelector<HTMLElement>("input:enabled") ?? panel.querySelector("button");
          control?.focus({ preventScroll: true });
          return;
        }
        if (!rows) return;
        // A pointer opens the ranked model list at the top. Keyboard users resume at their choice.
        const checked = keyboardOpened.current ? panel.querySelector<HTMLElement>('button:enabled[aria-checked="true"]') : null;
        const first = checked ?? panel.querySelector<HTMLElement>("button:enabled");
        if (first) focusItem(first, rows);
      }
    });
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panel.contains(target) && !anchor.contains(target)) dismiss();
    };
    if (!panel.showPopover) document.addEventListener("pointerdown", outside, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      ++revision;
      stop();
      delete panel.dataset.placed;
      panel.style.maxHeight = "";
      panel.style.maxWidth = "";
    };
  }, [open, disabled, showingEffort, dismiss]);

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    // Shift+Tab can move within the slider. At its first button, return to the trigger.
    const leaving = event.key === "Tab" && event.shiftKey &&
      (!showingEffort || event.target === event.currentTarget.querySelector("button"));
    if (event.key === "Escape" || leaving) {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (showingEffort) return; // Preserve native range keys and tab order.
    const rows = list.current;
    if (!rows || !["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button:enabled"));
    if (!items.length) return;
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    let next = index + (event.key === "ArrowUp" ? -1 : 1);
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = items.length - 1;
    focusItem(items[(next + items.length) % items.length], rows);
  }

  return <>
    <button ref={button} type="button" className={triggerClass} popoverTarget={id}
      aria-label={label} aria-haspopup={slider && view !== "models" ? "dialog" : "menu"}
      aria-expanded={open} aria-controls={id} disabled={disabled}
      onClick={event => {
        keyboardOpened.current = event.detail === 0;
        if (!open) onOpen();
        if (!menu.current?.showPopover) {
          if (open) dismiss();
          else setView(slider ? "effort" : "models");
        }
      }}
      onKeyDown={event => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          event.currentTarget.click();
        }
      }}>
      {trigger}
      <svg className={styles.chevron} width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path d="m3 4.5 3 3 3-3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
    <div ref={menu} id={id} popover="auto" role={showingEffort ? "dialog" : "menu"}
      aria-label={showingEffort ? slider.title : title} className={styles.menu}
      data-open={open && !disabled} onKeyDown={navigate}
      onBeforeToggle={event => {
        if (event.newState === "open") setView(slider ? "effort" : "models");
        else {
          finishPreview();
          setView(null);
        }
      }}
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget) && event.relatedTarget !== button.current) {
          dismiss();
        }
      }}>
      {showingEffort ? <EffortSlider key={sliderKey}
        model={slider.model} levels={slider.levels} selected={slider.selected} initial={slider.initial}
        hasDraft={slider.hasDraft} onClose={close}
        onSelect={level => {
          pending.current = level === slider.selected ? null : () => slider.onApply(level);
        }}
        onChooseModel={() => {
          finishPreview();
          setView("models");
        }} /> : open && <>
        <div className={styles.heading} aria-hidden="true">{title}</div>
        <div ref={list} className={styles.list} role="group" aria-label={title}>
          {children(close, () => setView("effort"))}
        </div>
        {footer?.(close)}
      </>}
    </div>
  </>;
}
