"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { discoveryGroups, modelCards, type ModelCard, type DiscoveryGroup } from "@/config/modelDiscovery";
import { getModelGroupAndItem } from "@/functions/getModelGroupAndItem";
import { useChatCatalog } from "@/hooks/useChatCatalog";
import { useComposerControls } from "./ComposerControls";
import { ModelGlyph } from "./ModelGlyph";
import { TOOLTIP_CLOSE_DELAY_MS, TOOLTIP_OPEN_DELAY_MS } from "@/components/common/ActionTooltip/hoverTooltip";
import { watchTooltipPosition } from "../watchTooltipPosition";
import styles from "./NewChatModels.module.css";

const guideLabel = "Read model guide ↗";

function Choice({ card, selected, onPick, busy }: {
  card: ModelCard; selected: string; onPick: (card: ModelCard) => void; busy: boolean;
}) {
  const [phase, setPhase] = useState<"closed" | "open" | "closing">("closed");
  const mounted = phase !== "closed";
  const isChat = card.group === "Chat";
  const phrases = mounted && isChat ? card.detail.split(/(?<=[.!?])\s+/) : [];
  const id = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const detail = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (mounted && trigger.current && detail.current) {
      // Overlap the edge of the button so the pointer can reach the guide link.
      return watchTooltipPosition(trigger.current, detail.current, "bottom-end", -4);
    }
  }, [mounted]);
  const hover = useRef(false);
  const hoverTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(hoverTimer.current), []);
  const close = useCallback(() => {
    window.clearTimeout(hoverTimer.current);
    setPhase(current => isChat && current !== "closed" ? "closing" : "closed");
  }, [isChat]);
  useLayoutEffect(() => {
    if (phase !== "closing" || !detail.current) return;
    // Wait only for fades. A paused letter animation would never settle on close.
    let cancelled = false;
    const fades = detail.current.getAnimations({ subtree: true })
      .filter(animation => animation instanceof CSSTransition)
      .map(animation => animation.finished);
    void Promise.allSettled(fades).then(() => {
      if (!cancelled) setPhase("closed");
    });
    return () => { cancelled = true; };
  }, [phase]);
  const planned = card.group !== "Chat" && card.id !== "dictation";
  const average = card.demoTokens ?? getModelGroupAndItem(card.id)?.model.tokens;
  useEffect(() => {
    if (!mounted) return;
    const outside = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) close(); };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      if (wrap.current?.contains(document.activeElement)) trigger.current?.focus();
      window.clearTimeout(hoverTimer.current);
      setPhase("closed");
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [mounted, close]);
  return <div className={styles.unit} style={{ "--accent": card.accent } as CSSProperties}
    data-selected={selected === card.id}>
    <button className={styles.pick} type="button" disabled={planned || busy}
      aria-pressed={card.group === "Chat" ? selected === card.id : undefined} onClick={() => onPick(card)}>
      <span className={styles.mark}><ModelGlyph icon={card.icon} /></span>
      <span className={styles.copy}><strong>{card.name}</strong><span>{card.subtitle}</span>
        <small>{average === undefined ? "Cost · Demo" : <>
          ≈ {average.toLocaleString("en-US")} tokens{card.demoTokens !== undefined && " · Demo"}
        </>}</small>
      </span>
      {selected === card.id && <span className={styles.tick} aria-hidden="true">✓</span>}
      {planned && <small className={styles.planned}>Planned</small>}
    </button>
    <div className={styles.info} ref={wrap} onPointerEnter={e => {
      if (e.pointerType !== "mouse" || !window.matchMedia("(any-hover: hover)").matches) return;
      window.clearTimeout(hoverTimer.current);
      hover.current = true;
      if (phase === "closing") setPhase("open");
      if (!mounted) hoverTimer.current = window.setTimeout(() => setPhase("open"), TOOLTIP_OPEN_DELAY_MS);
    }} onPointerLeave={e => {
      window.clearTimeout(hoverTimer.current);
      hover.current = false;
      if (phase === "open" && e.pointerType === "mouse" && !wrap.current?.contains(document.activeElement)) {
        hoverTimer.current = window.setTimeout(() => {
          if (!wrap.current?.contains(document.activeElement)) close();
        }, TOOLTIP_CLOSE_DELAY_MS);
      }
    }}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget) && !hover.current) close(); }}>
      <button type="button" className={styles.eye} ref={trigger} aria-expanded={phase === "open"} aria-controls={mounted ? id : undefined}
        aria-label={`About ${card.name}`}
        onFocus={e => { if (e.currentTarget.matches(":focus-visible")) setPhase("open"); }}
        onClick={() => {
          window.clearTimeout(hoverTimer.current);
          if (phase === "open" && !hover.current) close();
          else setPhase("open");
        }}>
        <ModelGlyph icon="eye" />
      </button>
      {mounted && <div ref={detail} className={styles.detail} id={id} role="region" aria-label={`About ${card.name}`}
        data-phrase-reveal={isChat ? phase : undefined}
        style={isChat ? { "--last-phrase": phrases.length - 1 } as CSSProperties : undefined}
        onFocus={() => setPhase("open")}>
        <strong>{card.name}</strong>
        <p>{isChat ? phrases.map((sentence, index) => (
          <span key={sentence} style={{ "--phrase-index": index } as CSSProperties}>{index > 0 && " "}{sentence}</span>
        )) : card.detail}</p>
        {card.demoTokens !== undefined && <small>Demo amount for a typical request.</small>}
        {average === undefined && <small>Typical request estimate pending.</small>}
        {card.guide && <Link href={`/ai-models-guide/${card.guide}`} target="_blank" rel="noopener noreferrer"
          aria-label={guideLabel}>
          {Array.from(guideLabel, (letter, index) => (
            <span key={index} aria-hidden="true" style={{ "--letter-index": index } as CSSProperties}>{letter}</span>
          ))}
        </Link>}
      </div>}
    </div>
  </div>;
}

type Selection = { selected: string; onSelect: (id: string) => void };

function useModelChoices({ selected, onSelect }: Selection, onPick?: () => void) {
  const catalog = useChatCatalog();
  const controls = useComposerControls();
  const pick = (card: ModelCard) => {
    if (controls?.busy) return;
    if (card.id === "dictation") {
      const mic = controls?.mic;
      if (!mic || mic.disabled || mic.getAttribute("aria-label") !== "Dictate") return;
      onPick?.();
      mic.click();
    } else if (catalog.ids.includes(card.id)) {
      // Selection may need the currently open picker's draft-preservation state.
      onSelect(card.id);
      onPick?.();
    }
  };
  const choices = (cards: ModelCard[]) => cards.map(card =>
    <Choice key={card.id} card={card} selected={selected} onPick={pick}
      busy={!!controls?.busy || (card.id === "dictation" && (!controls || controls.mic.disabled))} />);
  return { catalog, chat: catalog.chat, choices };
}

function ModelGroups({ catalog, chat, choices, query = "", category = "All" }:
  ReturnType<typeof useModelChoices> & { query?: string; category?: DiscoveryGroup | "All" }) {
  const term = query.trim().toLowerCase();
  const regions = discoveryGroups.flatMap(group => {
    if (category !== "All" && category !== group) return [];
    const cards = (group === "Chat" ? chat : modelCards.filter(c => c.group === group))
      .filter(card => !term || (card.name + " " + card.subtitle).toLowerCase().includes(term));
    if (!cards.length && (term || group !== "Chat")) return [];
    return [<section key={group} aria-label={group} className={styles.group}>
      <h3>{group}</h3>
      {group === "Chat" && catalog.status === "error" && <p role="status">Couldn’t refresh the model list. <button type="button" onClick={catalog.retry}>Retry</button></p>}
      {group === "Chat" && !chat.length && catalog.status !== "error" && <p role="status">{catalog.status === "loading" ? "Loading models…" : "No chat models are available."}</p>}
      <div className={styles.grid}>{choices(cards)}</div>
    </section>];
  });
  return regions.length ? regions : <p role="status">No matching models.</p>;
}

export default function NewChatModels({ selected, onSelect, openPicker, children }:
  Selection & { openPicker: () => void; children: ReactNode }) {
  const list = useModelChoices({ selected, onSelect });
  return <>
    {children}
    <div className={styles.library}>
      <div className={styles.heading}><div><h2>Explore models</h2><p>Average request cost in TITI. Demo marks sample amounts.</p></div><button type="button" onClick={openPicker}>All models</button></div>
      <ModelGroups {...list} />
    </div>
  </>;
}

export function AllModelsDialog({ selected, onSelect, onClose }: Selection & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<DiscoveryGroup | "All">("All");
  const list = useModelChoices({ selected, onSelect }, onClose);
  useLayoutEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => { el?.close(); };
  }, []);
  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby={title} onCancel={e => { e.preventDefault(); onClose(); }} onClick={e => {
      if (e.target === e.currentTarget) {
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose();
      }
    }}>
      <div className={styles.heading}><h2 id={title}>Choose a model</h2><button type="button" aria-label="Close model picker" onClick={onClose}>✕</button></div>
      <input type="search" className={styles.search} aria-label="Search models" placeholder="Search models" value={query} onChange={e => setQuery(e.target.value)} />
      <div className={styles.filters} aria-label="Filter models">{(["All", ...discoveryGroups] as const).map(g =>
        <button key={g} type="button" aria-pressed={g === category} onClick={() => setCategory(g)}>{g}</button>)}</div>
      <ModelGroups {...list} query={query} category={category} />
    </dialog>
  );
}
