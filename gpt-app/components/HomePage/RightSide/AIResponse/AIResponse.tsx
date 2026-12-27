"use client";

import { ComputationResult } from "@/components/Computation/Computation";
import { withoutComputationNotice, type Computation } from "@/lib/computation/status";
import WebSources from "@/components/Web/WebSources";
import { withoutWebFooter, type WebSource } from "@/lib/web/sources";
import { FileCards } from "@/components/Files/FileWorkspace";
import Image from "next/image";
import BranchIcon from "@/components/common/BranchIcon";
import { useCallback, useMemo, useState } from "react";
import { formatActivity } from "@/lib/formatActivity";
import { chatLocale, effortLabel, type ReasoningEffort } from "@/lib/chat/reasoning";
import ActionTooltip from "@/components/common/ActionTooltip/ActionTooltip";
import { TOOLTIP_OPEN_DELAY_MS } from "@/components/common/ActionTooltip/hoverTooltip";
import MarkdownContent from "@/components/common/MarkdownContent/MarkdownContent";
import styles from "./AIResponse.module.css";

type AIResponseProps = {
  attachments?: import("@/lib/files/types").ManagedFile[];
  fileResult?: import("@/lib/files/types").FileResult | null;
  webSources?: WebSource[];
  computation?: Computation | null;
  content: string;
  onContinue?: () => void;
  continuing?: boolean;
  continueLocked?: boolean;
  continueFailed?: boolean;
  modelId?: string;
  reasoningEffort?: ReasoningEffort;
  updatedAt?: string;
};

export default function AIResponse({
  content,
  onContinue,
  continuing,
  continueLocked,
  continueFailed,
  modelId,
  reasoningEffort,
  updatedAt,
  attachments,
  fileResult,
  webSources = [],
  computation,
}: AIResponseProps) {
  const updatedLabel = useMemo(() => formatActivity(updatedAt), [updatedAt]);

  const uk = chatLocale() === "uk";
  const continueLabel = uk ? "Продовжити в новому чаті" : "Continue in a new chat";
  const [copied, setCopied] = useState(false);

  const handleCopyResponse = useCallback(() => {
    navigator.clipboard.writeText(content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [content]);

  return (
    <div className={styles.aiBlock}>
      <header className={styles.aiTitle}>
        <h2 className="sr-only">{chatLocale() === "uk" ? "Відповідь GPTiTi" : "GPTiTi response"}</h2>
        {(modelId || updatedLabel) && (
          <span className={styles.aiMetadata}>
            {modelId && (
              <bdi dir="ltr" className={styles.aiModel}>
                {modelId}
                {reasoningEffort && ` · ${effortLabel(reasoningEffort, chatLocale())}`}
              </bdi>
            )}
            {updatedLabel && <span className={styles.aiUpdated}>{updatedLabel}</span>}
          </span>
        )}

        <span className={styles.actions}>
          {onContinue && (
            <button
              type="button"
              className={`${styles.actionBtn} ${styles.continueBtn}`}
              aria-label={continueLabel}
              aria-busy={!!continuing}
              disabled={continueLocked}
              onClick={onContinue}
            >
              <BranchIcon />
              {continuing && <span role="status" className="sr-only">{uk ? "Створюю чат…" : "Creating chat…"}</span>}
              {!continueLocked && <ActionTooltip label={continueLabel} hoverDelayMs={TOOLTIP_OPEN_DELAY_MS} />}
            </button>
          )}

          <button
            type="button"
            className={`${styles.actionBtn} ${copied ? styles.copyBtnCopied : ""}`}
            onClick={handleCopyResponse}
            aria-label={copied ? "Copied" : "Copy response"}
          >
            <Image
              src={copied ? "/icons/copied.svg" : "/icons/copy.svg"}
              alt=""
              width={16}
              height={16}
            />
            {copied ? (
              <span className={styles.copyBtnLabel}>Copied</span>
            ) : (
              <ActionTooltip label="Copy response" hoverDelayMs={TOOLTIP_OPEN_DELAY_MS} />
            )}
          </button>
        </span>
        {continueFailed && onContinue && (
          <span role="alert" className={styles.forkError}>
            {uk ? "Не вдалося відкрити новий чат." : "Couldn’t open the new chat."}
            <button type="button" onClick={onContinue} disabled={continueLocked}>{uk ? "Повторити" : "Retry"}</button>
          </span>
        )}
      </header>

      <MarkdownContent className={styles.aiContent} content={withoutComputationNotice(withoutWebFooter(content, webSources), computation)} />
      <ComputationResult result={computation} />
      <WebSources sources={webSources} />
      <FileCards files={attachments} result={fileResult} />
    </div>
  );
}
