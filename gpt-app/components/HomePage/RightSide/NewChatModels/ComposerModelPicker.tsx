"use client";

import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { DEFAULT_MODEL } from "@/config/models.config";
import type { useChatCatalog } from "@/hooks/useChatCatalog";
import { ModelGlyph } from "./ModelGlyph";
import inputStyles from "../InputBar/InputBar.module.css";
import styles from "./ComposerModelPicker.module.css";

const viewportGutter = 8;
const anchorGap = 5;

function focusItem(item: HTMLElement, list: HTMLElement, instant = false) {
  item.focus({ preventScroll: true });
  if (!list.contains(item)) return;
  const row = item.getBoundingClientRect();
  const bounds = list.getBoundingClientRect();
  const offset = row.top < bounds.top ? row.top - bounds.top : Math.max(0, row.bottom - bounds.bottom);
  if (offset) list.scrollBy({ top: offset, behavior: instant ? "instant" : "auto" });
}

type Props = {
  selected: string;
  label: string;
  catalog: ReturnType<typeof useChatCatalog>;
  disabled: boolean;
  onSelect: (id: string) => void;
  onOpenCatalog: () => void;
};

export default function ComposerModelPicker({ selected, label, catalog, disabled, onSelect, onOpenCatalog }: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const keyboardOpened = useRef(false);
  const [open, setOpen] = useState(false);

  useLayoutEffect(() => {
    const panel = menu.current;
    const button = trigger.current;
    const rows = list.current;
    if (!open || !panel || !button || !rows) return;
    if (disabled) {
      panel.hidePopover();
      return;
    }
    const viewport = window.visualViewport;
    const place = () => {
      if (!panel.matches(":popover-open")) return;
      const anchor = button.getBoundingClientRect();
      const leftEdge = (viewport?.offsetLeft ?? 0) + viewportGutter;
      const topEdge = (viewport?.offsetTop ?? 0) + viewportGutter;
      const rightEdge = leftEdge + (viewport?.width ?? document.documentElement.clientWidth) - 2 * viewportGutter;
      const bottomEdge = topEdge + (viewport?.height ?? window.innerHeight) - 2 * viewportGutter;
      if (anchor.bottom < topEdge || anchor.top > bottomEdge) {
        panel.hidePopover();
        return;
      }
      const below = bottomEdge - anchor.bottom - anchorGap;
      const above = anchor.top - anchorGap - topEdge;
      panel.style.maxWidth = `${rightEdge - leftEdge}px`;
      const fullHeight = panel.offsetHeight + rows.scrollHeight - rows.clientHeight;
      const flip = below < fullHeight && above > below;
      panel.style.maxHeight = `${Math.max(0, flip ? above : below)}px`;
      panel.style.left = `${Math.max(leftEdge, Math.min(anchor.left, rightEdge - panel.offsetWidth))}px`;
      panel.style.top = `${flip ? anchor.top - anchorGap - panel.offsetHeight : anchor.bottom + anchorGap}px`;
      panel.dataset.placed = flip ? "above" : "below";
    };
    place();
    // A pointer opens at the top of the ranked list. Keyboard users resume at their choice.
    const checked = keyboardOpened.current ? panel.querySelector<HTMLButtonElement>('[aria-checked="true"]') : null;
    const first = checked ?? panel.querySelector<HTMLButtonElement>("button");
    if (first) focusItem(first, rows, true);

    const resize = new ResizeObserver(place);
    resize.observe(button);
    resize.observe(panel);
    const onScroll = (event: Event) => {
      if (!(event.target instanceof Node && panel.contains(event.target))) place();
    };
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", place);
    viewport?.addEventListener("resize", place);
    viewport?.addEventListener("scroll", place);
    return () => {
      resize.disconnect();
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", place);
      viewport?.removeEventListener("resize", place);
      viewport?.removeEventListener("scroll", place);
      delete panel.dataset.placed;
    };
  }, [open, disabled]);

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const rows = list.current;
    if (!rows || !["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const items = Array.from(event.currentTarget.querySelectorAll("button"));
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    let next = index + (event.key === "ArrowUp" ? -1 : 1);
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = items.length - 1;
    focusItem(items[(next + items.length) % items.length], rows);
  }

  return <>
    <button ref={trigger} type="button" className={inputStyles.currentModel} popoverTarget={id}
      aria-label={`Current model: ${label}. Choose a model`} aria-haspopup="menu" aria-expanded={open}
      aria-controls={id} disabled={disabled}
      onClick={event => {
        keyboardOpened.current = event.detail === 0;
        if (!menu.current?.showPopover) onOpenCatalog();
      }}
      onKeyDown={event => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          event.currentTarget.click();
        }
      }}>
      <span className={inputStyles.modelDot} aria-hidden="true" />
      <span>{label}</span>
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path d="m3 4.5 3 3 3-3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
    <div ref={menu} id={id} popover="auto" role="menu" aria-label="Chat models" className={styles.menu}
      onToggle={event => setOpen(event.newState === "open")} onKeyDown={navigate}
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget) && event.relatedTarget !== trigger.current) {
          event.currentTarget.hidePopover();
        }
      }}>
      <div className={styles.heading} aria-hidden="true">Chat models</div>
      <div ref={list} className={styles.list} role="group" aria-label="Available chat models">
        {catalog.chat.map(card => (
          <button key={card.id} type="button" role="menuitemradio" tabIndex={-1} aria-checked={card.id === selected}
            className={styles.row} onClick={() => {
              menu.current?.hidePopover();
              onSelect(card.id);
            }}>
            <span className={styles.icon} style={{ "--accent": card.accent } as CSSProperties}><ModelGlyph icon={card.icon} /></span>
            <span>
              {card.name}
              {card.showPickerSubtitle && <small className={styles.subtitle}>{card.subtitle}</small>}
            </span>
            {card.id === DEFAULT_MODEL && <small className={styles.badge}>Default</small>}
            {card.id === selected && <svg className={styles.check} viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3 8 3.2 3.2L13 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
          </button>
        ))}
        {catalog.status === "error" ? <div className={styles.notice}>
          <span role="status">Couldn’t refresh the model list.</span>
          <button type="button" role="menuitem" tabIndex={-1} onClick={catalog.retry}>Retry</button>
        </div> : !catalog.chat.length && <p className={styles.notice} role="status">
          {catalog.status === "loading" ? "Loading models…" : "No chat models are available."}
        </p>}
      </div>
      <button className={styles.footer} type="button" role="menuitem" tabIndex={-1} onClick={() => {
        menu.current?.hidePopover();
        trigger.current?.focus({ preventScroll: true });
        onOpenCatalog();
      }}>
        All models <span aria-hidden="true">→</span>
      </button>
    </div>
  </>;
}
