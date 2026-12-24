"use client";

import { useEffect, useState } from "react";

import InputBar from "../InputBar/InputBar";
import ChooseModelColumn from "../ChooseModelColumn/ChooseModelColumn";

import styles from "./InputComposer.module.css";
import { isSelectableModel } from "@/config/models.config";
import { effortCostLabel, requestCostDetail } from "@/config/modelPricing.config";
import { useChatCatalog } from "@/hooks/useChatCatalog";
import { useModelSwitch } from "@/hooks/useModelSwitch";
import { chatLocale } from "@/lib/chat/reasoning";

type InputComposerProps = React.ComponentProps<typeof InputBar> & {
  feedback?: React.ReactNode;
  showEstimate: boolean;
  estimateSupported?: boolean;
  estimatedTokens?: number | null;
  onChooseModel: () => void;
  showDisclaimer?: boolean;
  discovery?: boolean;
  showModelSelection?: boolean;
};

export default function InputComposer({
  feedback,
  discovery = false,
  showEstimate,
  estimateSupported,
  estimatedTokens,
  onChooseModel,
  showDisclaimer = false,
  showModelSelection = true,
  ...inputBarProps
}: InputComposerProps) {
  const isProject = inputBarProps.variant === "project";
  const modelAvailable = isSelectableModel(inputBarProps.selectedModel);

  const catalog = useChatCatalog();
  const modelSwitch = useModelSwitch();
  const locale = chatLocale();
  const effort = modelSwitch.enabled ? modelSwitch.effort : "medium";
  const showCost = showEstimate && estimateSupported && estimatedTokens != null && effort
    && catalog.ids.includes(inputBarProps.selectedModel);

  const [animReady, setAnimReady] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setAnimReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div
      className={`${styles.composer} ${animReady ? "" : styles.noAnimation}`}
    >
      {showDisclaimer && !discovery && (
        <span className={styles.disclaimer}>
          AI systems may make mistakes, so we recommend verifying important
          information.
        </span>
      )}

      {feedback}
      {inputBarProps.stopState === "stopping" && (
        <p className={styles.stopStatus} role="status">Stopping… Waiting for confirmation.</p>
      )}
      <div className={styles.inputWrap}>
        <InputBar
          {...inputBarProps}
          discovery={discovery}
          onSelectModel={modelSwitch.enabled ? modelSwitch.selectModel : inputBarProps.onSelectModel}
          onOpenModelPicker={modelSwitch.enabled || (discovery && showModelSelection) ? onChooseModel : undefined}
        />
      </div>

      <div
        className={discovery ? styles.discoveryMeta : `${styles.metaWrap} ${isProject ? styles.metaWrapPlain : ""}`}
      >
        {modelAvailable && (!discovery || showCost) && (
          <div className={styles.metaRow}>
            <span
              title={effort && requestCostDetail(effort, locale)}
              className={`${styles.estimate} ${
                isProject ? styles.estimateProject : ""
              } ${showCost ? "" : styles.estimateHidden}`}
            >
              {showCost && (modelSwitch.enabled
                ? effortCostLabel(effort, estimatedTokens, locale)
                : `Estimated cost (Medium): ≈ ${estimatedTokens.toLocaleString("en-US")} TITI`)}
            </span>
            {showModelSelection && !discovery && !modelSwitch.enabled && (
              <ChooseModelColumn
                selectedModel={inputBarProps.selectedModel}
                showEstimate={showEstimate}
                onChoose={onChooseModel}
                variant={isProject ? "project" : "default"}
              />
            )}
          </div>
        )}
        {discovery && showDisclaimer && (
          <span className={styles.discoveryDisclaimer} data-draft={inputBarProps.hasInput || showEstimate}>
            {locale === "uk"
              ? "ШІ може помилятися. Перевіряйте важливі дані."
              : "AI can make mistakes. Verify important details."}
          </span>
        )}
      </div>
    </div>
  );
}
