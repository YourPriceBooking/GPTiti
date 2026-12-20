"use client";

import type { CSSProperties } from "react";
import { DEFAULT_MODEL } from "@/config/models.config";
import { effortExampleTiti } from "@/config/modelPricing.config";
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
  onSelect: (id: string) => void;
  onOpenCatalog: () => void;
};

const barCount = { low: 1, medium: 2, high: 3, xhigh: 4, max: 5 };

function EffortIcon({ level }: { level?: ReasoningEffort }) {
  return <svg className={styles.bars} width="18" height="18" viewBox="0 0 20 20" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {level === "none"
      ? <path d="M11.5 2 4 11h5l-.5 7 7.5-9h-5l.5-7Z" />
      : [2, 6, 10, 14, 18].map((x, i) => <path key={x} d={`M${x} 16V${14 - i * 3}`}
          opacity={level && barCount[level] > i ? 1 : .25} />)}
  </svg>;
}

function Check({ text }: { text?: string }) {
  return <span className={styles.check}>{text}
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="m3 8 3.2 3.2L13 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </span>;
}

export default function ComposerModelPicker({ selected, label, catalog, disabled, onSelect, onOpenCatalog }: Props) {
  const { enabled, effort, selectEffort, busy, textLength, imageCount } = useModelSwitch();
  const active = enabled && catalog.modelSwitchEnabled;
  const locale = chatLocale();
  const uk = locale === "uk";
  const text = pickerText();
  const hasUnavailable = active && catalog.chat.some(card => !catalog.options[card.id]);
  const current = active && catalog.chat.find(card => card.id === selected);
  const picker = <PickerMenu
    title={uk ? "Моделі чату" : "Chat models"}
    label={uk ? `Поточна модель ${label}. Вибрати модель` : `Current model: ${label}. Choose a model`}
    triggerClass={active ? styles.trigger : inputStyles.currentModel}
    trigger={<>
      {current ? <span className={styles.modelGlyph}><ModelGlyph icon={current.icon} /></span>
        : <span className={inputStyles.modelDot} aria-hidden="true" />}
      <bdi dir="ltr">{label}</bdi>
    </>}
    disabled={disabled || (active && busy)} onOpen={catalog.refreshIfStale}
    footer={close => <button className={styles.footer} type="button" role="menuitem" tabIndex={-1}
      onClick={() => { close(); onOpenCatalog(); }}>
      {text.allModels} <span aria-hidden="true">→</span>
    </button>}>
    {close => <>
      {catalog.chat.map(card => {
        const invalid = active && !catalog.options[card.id];
        const checked = !invalid && card.id === selected;
        return <button key={card.id} type="button" role="menuitemradio" tabIndex={-1}
          aria-checked={checked} disabled={invalid} className={styles.row}
          onClick={() => { close(); onSelect(card.id); }}>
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
  const options = catalog.options[selected];
  const level = effort && options?.reasoningEfforts.includes(effort) ? effort : undefined;
  const title = uk ? "Глибина міркування" : "Reasoning effort";
  const levelName = level ? effortLabel(level, locale) : !options ? text.unavailable : uk ? "Вибрати рівень" : "Choose level";
  const shortName = level === "none" ? effortLabel(level, "en") : levelName;
  const accessibleName = shortName === levelName ? levelName : `${shortName} · ${levelName}`;
  const hasDraft = textLength > 0 || imageCount > 0;
  const basis = hasDraft
    ? uk ? "Приклади для вашої чернетки." : "Examples for your draft."
    : uk ? "Приклади для короткого запиту." : "Examples for a short prompt.";
  return <div className={styles.controls} data-model-switch
    style={current ? { "--model-color": current.accent } as CSSProperties : undefined}>
    {picker}
    <span className={styles.divider} aria-hidden="true" />
    <PickerMenu key={selected} title={title} label={`${title}: ${accessibleName}`}
      triggerClass={styles.trigger} disabled={disabled || busy || !options} onOpen={catalog.refreshIfStale}
      trigger={<><EffortIcon level={level} /><span>{shortName}</span></>}
      hint={basis + (uk ? " Вищий рівень може збільшити час відповіді й витрати TITI." : " Higher reasoning effort may increase response time and TITI cost.")}>
      {close => options?.reasoningEfforts.map(item => {
        const cost = effortExampleTiti(selected, item, textLength, imageCount);
        const checked = item === level;
        return <button key={item} className={`${styles.row} ${styles.effortRow}`} type="button" role="menuitemradio" tabIndex={-1}
          aria-checked={checked} onClick={() => { close(); selectEffort(item); }}>
          <EffortIcon level={item} />
          <span>
            {effortLabel(item, locale)}
            {!checked && item === options.defaultReasoningEffort && <small className={styles.badge}>{text.default}</small>}
          </span>
          {cost !== null && <bdi className={styles.cost} dir="ltr">≈ {cost.toLocaleString("en-US")} TITI</bdi>}
          {checked && <Check />}
        </button>;
      })}
    </PickerMenu>
  </div>;
}
