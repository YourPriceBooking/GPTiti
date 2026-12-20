"use client";

import { autoUpdate, computePosition, flip, hide, offset, shift, size } from "@floating-ui/dom";
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import styles from "./ComposerModelPicker.module.css";

type Props = {
  title: string;
  label: string;
  triggerClass: string;
  trigger: ReactNode;
  disabled: boolean;
  onOpen: () => void;
  children: (close: () => void) => ReactNode;
  footer?: (close: () => void) => ReactNode;
  hint?: string;
};

function focusItem(item: HTMLElement, list: HTMLElement) {
  item.focus({ preventScroll: true });
  if (!list.contains(item)) return;
  const row = item.getBoundingClientRect();
  const bounds = list.getBoundingClientRect();
  const offset = row.top < bounds.top ? row.top - bounds.top : Math.max(0, row.bottom - bounds.bottom);
  if (offset) list.scrollBy({ top: offset, behavior: "instant" });
}

export default function PickerMenu({ title, label, triggerClass, trigger, disabled, onOpen, children, footer, hint }: Props) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const keyboardOpened = useRef(false);
  const [open, setOpen] = useState(false);

  function close() {
    menu.current?.hidePopover?.();
    setOpen(false);
    button.current?.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    const panel = menu.current;
    const anchor = button.current;
    const rows = list.current;
    if (!open || !panel || !anchor || !rows) return;
    if (disabled) {
      panel.hidePopover?.();
      return;
    }
    const middleware = [
      offset(5),
      flip({ padding: 8, crossAxis: false, flipAlignment: false }),
      shift({ padding: 8 }),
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
        panel.hidePopover?.();
        setOpen(false);
        return;
      }
      panel.style.left = x + "px";
      panel.style.top = y + "px";
      if (!panel.dataset.placed) {
        panel.dataset.placed = placement;
        // A pointer opens the ranked model list at the top. Keyboard users resume at their choice.
        const checked = keyboardOpened.current || hint ? panel.querySelector<HTMLElement>('button:enabled[aria-checked="true"]') : null;
        const first = checked ?? panel.querySelector<HTMLElement>("button:enabled");
        if (first) focusItem(first, rows);
      }
    });
    return () => {
      ++revision;
      stop();
      delete panel.dataset.placed;
      panel.style.maxHeight = "";
      panel.style.maxWidth = "";
    };
  }, [open, disabled, hint]);

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    // Reverse tabbing lands on the trigger, which otherwise keeps the menu open.
    if (event.key === "Escape" || (event.key === "Tab" && event.shiftKey)) {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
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
      aria-label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={id}
      aria-describedby={hint ? id + "-hint" : undefined} disabled={disabled}
      onClick={event => {
        keyboardOpened.current = event.detail === 0;
        if (!open) onOpen();
        if (!menu.current?.showPopover) setOpen(!open);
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
    <div ref={menu} id={id} popover="auto" role="menu" aria-label={title} className={styles.menu}
      data-open={open && !disabled} onToggle={event => setOpen(event.newState === "open")} onKeyDown={navigate}
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget) && event.relatedTarget !== button.current) {
          event.currentTarget.hidePopover?.();
          setOpen(false);
        }
      }}>
      <div className={styles.heading} aria-hidden="true">{title}</div>
      <div ref={list} className={styles.list} role="group" aria-label={title}>
        {children(close)}
      </div>
      {footer?.(close)}
      {hint && <p id={id + "-hint"} className={styles.hint} dir="auto">
        <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none"
          stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
          <circle cx="8" cy="8" r="6.5" /><path d="M8 7.5v3.4m0-6v.2" />
        </svg>
        {hint}
      </p>}
    </div>
  </>;
}
