import { useId, type CSSProperties } from "react";
import ActionTooltip, { SIDEBAR_TOOLTIP_DELAY_MS } from "@/components/common/ActionTooltip/ActionTooltip";
import EffortIcon from "@/components/common/EffortIcon";
import { findModelCard } from "@/config/modelDiscovery";
import { requestCostDetail } from "@/config/modelPricing.config";
import { useChatCatalog } from "@/hooks/useChatCatalog";
import { useModelSwitch } from "@/hooks/useModelSwitch";
import { chatLocale, effortLabel } from "@/lib/chat/reasoning";
import { sidebarEstimate, sidebarModelIcons } from "@/lib/chat/sidebarModel";
import type { ModelGptitiTitleWithIconProps } from "@/types/types";
import styles from "./ModelGptitiTitleWithIcon.module.css";

function estimateHint(estimate: ReturnType<typeof sidebarEstimate>, locale: "en" | "uk") {
  const uk = locale === "uk";
  if (estimate.kind === "loading") return uk ? "Завантажуємо моделі…" : "Loading models…";
  if (!estimate.effort) return uk ? "Оцінка вартості зараз недоступна." : "Cost estimate currently unavailable.";
  const basis = estimate.kind === "example"
    ? uk ? "Запит із 30 слів англійською." : "Based on a 30-word English prompt."
    : uk ? "Враховано текст і зображення в чернетці." : "Based on the text and images in your draft.";
  const note = uk ? "Фактична вартість може відрізнятися." : "Actual cost may vary.";
  return [basis, requestCostDetail(estimate.effort, locale), note].join(" ");
}

export default function ModelGptitiTitleWithIcon({
  modelRef, selectedModel, isModalOpen, setIsModalOpen,
}: ModelGptitiTitleWithIconProps) {
  const descriptionId = useId();
  const catalog = useChatCatalog();
  const selection = useModelSwitch();
  const card = findModelCard(selectedModel);
  const icon = sidebarModelIcons.indexOf(selectedModel);
  const label = card?.name ?? selectedModel;
  const disabled = selection.busy || selection.rollback || (!selection.enabled && card?.group !== "Chat");
  const locale = chatLocale();
  const uk = locale === "uk";
  const estimate = sidebarEstimate(selectedModel, catalog, selection);
  const { kind, effort, amount } = estimate;
  const hint = estimateHint(estimate, locale);
  const level = effort ? effortLabel(effort, effort === "none" ? "en" : locale)
    : kind === "loading" ? (uk ? "Завантаження…" : "Loading…") : (uk ? "Недоступно" : "Unavailable");
  const caption = kind === "example" ? (uk ? "Приклад" : "Example") : (uk ? "Оцінка" : "Estimate");
  const price = amount !== null ? `≈ ${amount.toLocaleString("en-US")} TITI` : kind === "loading" ? "…" : "—";
  const style = {
    "--model-accent": card?.accent ?? "var(--sidebar-icon)",
    "--frame": `${100 * icon / (sidebarModelIcons.length - 1)}%`,
    "--strip": `${sidebarModelIcons.length * 100}%`,
  } as CSSProperties;

  return (
    <div ref={modelRef} className={styles.selector} data-long-price={amount !== null && amount >= 100_000}>
      <button type="button" className={styles.card} style={style}
        data-sidebar-model={selectedModel} data-estimate-kind={kind}
        aria-label={uk ? `Вибрати модель: ${label}` : `Choose model: ${label}`}
        aria-describedby={descriptionId} aria-haspopup="dialog" aria-expanded={isModalOpen}
        aria-busy={kind === "loading"} disabled={disabled} onClick={() => setIsModalOpen(true)}>
        <span className={styles.tile} aria-hidden="true">
          <span key={selectedModel} className={icon >= 0 ? styles.sculpt : styles.fallback} />
        </span>
        <span className={styles.identity}>
          <bdi className={styles.title} key={selectedModel} data-model-name dir="ltr">{label}</bdi>
          <span className={styles.level} key={level} data-model-effort>
            {effort && <EffortIcon level={effort} />}
            {level}
          </span>
        </span>
        <span className={styles.cost}>
          <span>{caption}</span>
          <bdi className={styles.amount} data-model-amount dir="ltr" key={price}>{price}</bdi>
        </span>
        <span className={styles.chevron} aria-hidden="true">
          <svg width="12" height="8" viewBox="0 0 12 8" fill="none">
            <path d="m1 1.5 5 5 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        {!isModalOpen && !disabled && <ActionTooltip label={hint} appearance="detail" placement="right"
          hoverDelayMs={SIDEBAR_TOOLTIP_DELAY_MS} />}
      </button>
      <span id={descriptionId} hidden>
        {amount !== null && `${level}. ${caption} ${price}. `}{hint}
      </span>
    </div>
  );
}
