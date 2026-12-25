"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { discoveryGroups, modelCards, type ModelCard, type DiscoveryGroup } from "@/config/modelDiscovery";
import { catalogEffortPrices, requestCostLabel } from "@/config/modelPricing.config";
import { useChatCatalog } from "@/hooks/useChatCatalog";
import { useModelSwitch } from "@/hooks/useModelSwitch";
import { chatLocale, type ReasoningEffort } from "@/lib/chat/reasoning";
import { useComposerControls, useModelPanels } from "./ComposerControls";
import { CardEffort } from "./CardEffort";
import { ModelOrderGrid, type CardDrag } from "./ModelOrderGrid";
import { ModelGlyph } from "./ModelGlyph";
import { modelSubtitle, pickerText } from "./pickerText";
import { TOOLTIP_CLOSE_DELAY_MS, TOOLTIP_OPEN_DELAY_MS } from "@/components/common/ActionTooltip/hoverTooltip";
import { watchTooltipPosition } from "../watchTooltipPosition";
import styles from "./NewChatModels.module.css";

function Choice({ card, selected, onPick, busy, unavailable, active, efforts, effort, apply, drag }: {
  drag?: CardDrag;
  card: ModelCard; selected: string; onPick: (card: ModelCard) => void; busy: boolean; unavailable: boolean; active: boolean;
  efforts?: readonly ReasoningEffort[]; effort?: ReasoningEffort; apply: (level: ReasoningEffort) => void;
}) {
  const panels = useModelPanels();
  const [phase, setPhase] = useState<"closed" | "open" | "closing">("closed");
  const mounted = phase !== "closed";
  const isChat = card.group === "Chat";
  const checked = selected === card.id && !unavailable;
  const uk = chatLocale() === "uk";
  const guideLabel = uk ? "Про модель ↗" : "Read model guide ↗";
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
  useLayoutEffect(() => {
    if (mounted) return panels.show(() => {
      window.clearTimeout(hoverTimer.current);
      setPhase("closed");
    });
  }, [mounted, panels]);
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
  const levels = efforts && isChat ? catalogEffortPrices(card.id, efforts) : [];
  const pick = <button {...drag?.pick} className={styles.pick} type="button" disabled={planned || busy || unavailable}
      aria-pressed={isChat ? checked : undefined} onClick={() => onPick(card)}>
      <span className={styles.mark}><ModelGlyph icon={card.icon} /></span>
      <span className={styles.copy}><strong><bdi dir="ltr">{card.name}</bdi></strong>
        <span>{modelSubtitle(card)}</span>
        {unavailable ? <small>{uk ? "Недоступна" : "Unavailable"}</small> : isChat && !levels.length && <small>
          <bdi dir="ltr">{requestCostLabel(card.id)}{active && " · Medium"}</bdi>
        </small>}
        {card.id === "dictation" && <small>{uk ? "Без окремої оплати" : "No separate charge"}</small>}
        {card.demoTokens !== undefined && <small>≈ {card.demoTokens.toLocaleString("en-US")} {uk ? "токенів · Демо" : "tokens · Demo"}</small>}
      </span>
      {checked && <span className={styles.tick} aria-hidden="true">✓</span>}
      {planned && <small className={styles.planned}>{uk ? "У планах" : "Planned"}</small>}
    </button>;
  return <div className={styles.unit} ref={drag?.setNodeRef} data-model-dragging={drag?.isDragging}
    style={{ "--accent": card.accent, transform: drag?.transform, "--sort-motion": drag?.transition } as CSSProperties}
    data-selected={checked} data-unavailable={unavailable}>
    {levels.length ? <CardEffort model={card} levels={levels} selected={checked ? effort : undefined}
      key={`${efforts?.join(",")}:${busy}`} busy={busy} onApply={apply}>{pick}</CardEffort> : pick}
    <div className={styles.info} ref={wrap} onPointerMove={e => {
      if (hover.current || e.pointerType !== "mouse" || e.buttons || !window.matchMedia("(any-hover: hover)").matches) return;
      window.clearTimeout(hoverTimer.current);
      hover.current = true;
      if (phase === "closing") setPhase("open");
      if (!mounted) {
        const stillCurrent = panels.beginHover();
        hoverTimer.current = window.setTimeout(() => {
          if (stillCurrent()) setPhase("open");
        }, TOOLTIP_OPEN_DELAY_MS);
      }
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
        aria-label={`${uk ? "Про" : "About"} ${card.name}`}
        onFocus={e => { if (e.currentTarget.matches(":focus-visible")) setPhase("open"); }}
        onClick={() => {
          window.clearTimeout(hoverTimer.current);
          if (phase === "open" && !hover.current) close();
          else setPhase("open");
        }}>
        <ModelGlyph icon="eye" />
      </button>
      {mounted && <div ref={detail} className={styles.detail} id={id} role="region" aria-label={`${uk ? "Про" : "About"} ${card.name}`}
        data-phrase-reveal={isChat ? phase : undefined}
        style={isChat ? { "--last-phrase": phrases.length - 1 } as CSSProperties : undefined}
        onFocus={() => setPhase("open")}>
        <strong><bdi dir="ltr">{card.name}</bdi></strong>
        <p>{isChat ? phrases.map((sentence, index) => (
          <span key={sentence} style={{ "--phrase-index": index } as CSSProperties}>{index > 0 && " "}{sentence}</span>
        )) : card.detail}</p>
        {card.demoTokens !== undefined && <small>Demo amount for a typical request.</small>}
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
  const modelSwitch = useModelSwitch();
  const active = catalog.modelSwitchEnabled;
  const busy = !!controls?.busy || modelSwitch.rollback || (active && modelSwitch.busy);
  const unavailable = (card: ModelCard) => active && card.group === "Chat" && !catalog.options[card.id];
  const pick = (card: ModelCard) => {
    if (busy || unavailable(card)) return;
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
  const choice = (card: ModelCard, drag?: CardDrag) => (
    <Choice key={card.id} card={card} drag={drag} selected={selected} onPick={pick} unavailable={unavailable(card)} active={active}
      efforts={active && catalog.status === "ready" ? catalog.options[card.id]?.reasoningEfforts : undefined}
      effort={modelSwitch.effort}
      apply={level => { if (!busy && modelSwitch.selectModelEffort(card.id, level)) onPick?.(); }}
      busy={busy || (card.id === "dictation" && (!controls || controls.mic.disabled))} />);
  return { catalog, chat: catalog.chat, choice, unavailable };
}

function ModelGroups({ catalog, chat, choice, unavailable, inline = false, query = "", category = "All" }:
  ReturnType<typeof useModelChoices> & { inline?: boolean; query?: string; category?: DiscoveryGroup | "All" }) {
  const term = query.trim().toLowerCase();
  const uk = chatLocale() === "uk";
  const text = pickerText();
  const regions = discoveryGroups.flatMap(group => {
    if (category !== "All" && category !== group) return [];
    const cards = (group === "Chat" ? chat : modelCards.filter(c => c.group === group))
      .filter(card => !term || (card.name + " " + modelSubtitle(card)).toLowerCase().includes(term));
    if (!cards.length && (term || group !== "Chat")) return [];
    return [<section key={group} aria-label={text.group(group)} className={styles.group}>
      {(!inline || group !== "Chat") && <h3>{text.group(group)}</h3>}
      {!inline && group === "Chat" && cards.length > 0 && <p className={styles.basis}>{catalog.modelSwitchEnabled ? text.levelNote : text.costNote}</p>}
      {group === "Chat" && (catalog.status === "error" || cards.some(unavailable)) && <p role="status">
        {catalog.status === "error" && text.error}
        <button type="button" onClick={catalog.retry}>
          {catalog.modelSwitchEnabled ? text.refresh : text.retry}
        </button>
      </p>}
      {group === "Chat" && !chat.length && catalog.status !== "error" && <p role="status">{catalog.status === "loading" ? text.loading : text.empty}</p>}
      {inline && group === "Chat" && cards.length > 1
        ? <ModelOrderGrid cards={cards} render={choice} />
        : <div className={styles.grid}>{cards.map(card => choice(card))}</div>}
    </section>];
  });
  return regions.length ? regions : <p role="status">{uk ? "Моделей не знайдено." : "No matching models."}</p>;
}

export default function NewChatModels(props: Selection) {
  const list = useModelChoices(props);
  const loading = list.catalog.status === "loading" && !list.chat.length;
  const library = useRef<HTMLDivElement>(null);
  const waitingSince = useRef<number | null>(null);
  useLayoutEffect(() => {
    const node = library.current;
    if (!node) return;
    if (loading) {
      waitingSince.current ??= performance.now();
    } else if (waitingSince.current !== null) {
      // Count network time toward the stagger. Late results fade together
      // instead of waiting for the page intro to run a second time.
      const elapsed = performance.now() - waitingSince.current;
      waitingSince.current = null;
      if (elapsed >= 170) node.dataset.late = "";
      else node.style.setProperty("--catalog-wait", `${elapsed}ms`);
    }
  }, [loading]);

  return (
    <div className={styles.library} ref={library}>
      {loading ? <p className={styles.loading} role="status">{pickerText().loading}</p>
        : <ModelGroups {...list} inline />}
    </div>
  );
}

export function AllModelsDialog({ selected, onSelect, onClose }: Selection & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<DiscoveryGroup | "All">("All");
  const list = useModelChoices({ selected, onSelect }, onClose);
  const uk = chatLocale() === "uk";
  const text = pickerText();
  const { refreshIfStale } = list.catalog;
  useLayoutEffect(() => {
    void refreshIfStale();
    const el = dialog.current;
    el?.showModal();
    return () => { el?.close(); };
  }, [refreshIfStale]);
  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby={title} onCancel={e => { e.preventDefault(); onClose(); }} onClick={e => {
      if (e.target === e.currentTarget) {
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose();
      }
    }}>
      <div className={styles.heading}><h2 id={title}>{uk ? "Вибрати модель" : "Choose a model"}</h2><button type="button" aria-label={uk ? "Закрити вибір моделі" : "Close model picker"} onClick={onClose}>✕</button></div>
      <input type="search" className={styles.search} aria-label={uk ? "Пошук моделей" : "Search models"} placeholder={uk ? "Пошук моделей" : "Search models"} value={query} onChange={e => setQuery(e.target.value)} />
      <div className={styles.filters} aria-label={uk ? "Фільтр моделей" : "Filter models"}>{(["All", ...discoveryGroups] as const).map(g =>
        <button key={g} type="button" aria-pressed={g === category} onClick={() => setCategory(g)}>{text.group(g)}</button>)}</div>
      <ModelGroups {...list} query={query} category={category} />
    </dialog>
  );
}
