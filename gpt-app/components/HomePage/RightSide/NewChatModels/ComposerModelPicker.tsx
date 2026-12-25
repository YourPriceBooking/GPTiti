"use client";

import type { CSSProperties } from "react";
import EffortIcon from "@/components/common/EffortIcon";
import { DEFAULT_MODEL } from "@/config/models.config";
import { composerEffortPrices, modelSupportsEstimate } from "@/config/modelPricing.config";
import type { useChatCatalog } from "@/hooks/useChatCatalog";
import { useModelSwitch } from "@/hooks/useModelSwitch";
import { chatLocale, effortLabel, type ReasoningEffort } from "@/lib/chat/reasoning";
import { ModelGlyph } from "./ModelGlyph";
import PickerMenu from "./PickerMenu";
import { modelSubtitle, pickerText } from "./pickerText";
import inputStyles from "../InputBar/InputBar.module.css";
import styles from "./ComposerModelPicker.module.css";

type Props = {
  selected: string;
  label: string;
  catalog: ReturnType<typeof useChatCatalog>;
  disabled: boolean;
  onSelect: (id: string, showEffort: boolean) => void;
  onOpenCatalog: () => void;
};

function Check({ text }: { text?: string }) {
  return <span className={styles.check}>{text}
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="m3 8 3.2 3.2L13 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </span>;
}

export default function ComposerModelPicker({ selected, label, catalog, disabled, onSelect, onOpenCatalog }: Props) {
  const { enabled, effort, selectModelEffort, busy, textLength, imageCount } = useModelSwitch();
  const active = enabled && catalog.modelSwitchEnabled;
  const locale = chatLocale();
  const uk = locale === "uk";
  const text = pickerText();
  const hasUnavailable = active && catalog.chat.some(card => !catalog.options[card.id]);
  const current = active && catalog.chat.find(card => card.id === selected);
  const ready = active && catalog.status === "ready";
  const options = ready ? catalog.options[selected] : undefined;
  const level = effort && options?.reasoningEfforts.includes(effort) ? effort : undefined;
  const levelName = level ? effortLabel(level, level === "none" ? "en" : locale)
    : options ? (uk ? "Вибрати рівень" : "Choose level") : text.unavailable;
  const levels = options ? composerEffortPrices(selected, options.reasoningEfforts, textLength, imageCount) : [];
  const slider = current && options && levels.length ? {
    title: uk ? `Складність і вартість для ${label}` : `Reasoning effort and cost for ${label}`,
    model: current, levels, selected: level, initial: level ?? options.defaultReasoningEffort,
    hasDraft: textLength > 0 || imageCount > 0,
    onApply: (value: ReasoningEffort) => selectModelEffort(selected, value),
  } : undefined;
  const modelLabel = uk ? `Поточна модель ${label}` : `Current model: ${label}`;
  const action = slider
    ? uk ? `Складність: ${levelName}. Змінити рівень або модель` : `Reasoning effort: ${levelName}. Change effort or model`
    : uk ? "Вибрати модель" : "Choose a model";

  const picker = <PickerMenu slider={slider}
    title={uk ? "Моделі чату" : "Chat models"} label={`${modelLabel}. ${action}`}
    triggerClass={active ? styles.trigger : inputStyles.currentModel}
    trigger={<>
      {current ? <span className={styles.modelGlyph}><ModelGlyph icon={current.icon} /></span>
        : <span className={inputStyles.modelDot} aria-hidden="true" />}
      <bdi dir="ltr">{label}</bdi>
      {active && <span className={styles.level}>
        <EffortIcon className={styles.bars} level={level} />{levelName}
      </span>}
    </>}
    disabled={disabled || (active && busy)} onOpen={catalog.refreshIfStale}
    footer={close => <button className={styles.footer} type="button" role="menuitem" tabIndex={-1}
      onClick={() => { close(); onOpenCatalog(); }}>
      {text.allModels} <span aria-hidden="true">→</span>
    </button>}>
    {(close, showEffort) => <>
      {catalog.chat.map(card => {
        const invalid = active && !catalog.options[card.id];
        const checked = !invalid && card.id === selected;
        const canAdjust = ready && !invalid && modelSupportsEstimate(card.id);
        return <button key={card.id} type="button" role="menuitemradio" tabIndex={-1}
          aria-checked={checked} disabled={invalid} className={styles.row}
          onClick={() => {
            if (canAdjust) showEffort();
            else close();
            onSelect(card.id, canAdjust);
          }}>
          <span className={styles.icon} style={{ "--accent": card.accent } as CSSProperties}><ModelGlyph icon={card.icon} /></span>
          <span>
            <bdi dir="ltr">{card.name}</bdi>
            {card.showPickerSubtitle && <small className={styles.subtitle}>{modelSubtitle(card)}</small>}
          </span>
          {invalid ? <small className={styles.badge}>{text.unavailable}</small>
            : card.id === DEFAULT_MODEL && !(active && checked) && <small className={styles.badge}>{text.default}</small>}
          {checked && <Check text={active ? text.selected : undefined} />}
        </button>;
      })}
      {catalog.status === "error" || hasUnavailable ? <div className={styles.notice}>
        {catalog.status === "error" && <span role="status">{text.error}</span>}
        <button type="button" role="menuitem" tabIndex={-1} onClick={catalog.retry}>{active ? text.refresh : text.retry}</button>
      </div> : !catalog.chat.length && <p className={styles.notice} role="status">
        {catalog.status === "loading" ? text.loading : text.empty}
      </p>}
    </>}
  </PickerMenu>;

  if (!active) return picker;
  return <div className={styles.controls} data-model-switch
    style={current ? { "--model-color": current.accent } as CSSProperties : undefined}>
    {picker}
  </div>;
}
