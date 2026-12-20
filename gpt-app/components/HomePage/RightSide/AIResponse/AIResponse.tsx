"use client";

import { ComputationResult } from "@/components/Computation/Computation";
import { withoutComputationNotice, type Computation } from "@/lib/computation/status";
import WebSources from "@/components/Web/WebSources";
import { withoutWebFooter, type WebSource } from "@/lib/web/sources";
import { FileCards } from "@/components/Files/FileWorkspace";
import Image from "next/image";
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
  modelId?: string;
  reasoningEffort?: ReasoningEffort;
  updatedAt?: string;
};

export default function AIResponse({
  content,
  modelId,
  reasoningEffort,
  updatedAt,
  attachments,
  fileResult,
  webSources = [],
  computation,
}: AIResponseProps) {
  const updatedLabel = useMemo(() => formatActivity(updatedAt), [updatedAt]);

  const [copied, setCopied] = useState(false);

  const handleCopyResponse = useCallback(() => {
    navigator.clipboard.writeText(content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [content]);

  return (
    <div className={styles.aiBlock}>
      <h2 className={styles.aiTitle}>
        <Image
          src="/icons/rabbit.svg"
          alt="logo-rabbit"
          height={23}
          width={41}
        />
        <span className={styles.aiParagraph}>GPTiTi</span>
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
          <button
            type="button"
            className={`${styles.actionBtn} ${styles.continueBtn}`}
            aria-label="Continue in a new chat"
          >
            <Image
              src="/icons/continue-in-new-chat.svg"
              alt=""
              width={22}
              height={22}
            />
            <ActionTooltip label="Continue in a new chat" hoverDelayMs={TOOLTIP_OPEN_DELAY_MS} />
          </button>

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
      </h2>

      <MarkdownContent className={styles.aiContent} content={withoutComputationNotice(withoutWebFooter(content, webSources), computation)} />
      <ComputationResult result={computation} />
      <WebSources sources={webSources} />
      <FileCards files={attachments} result={fileResult} />
    </div>
  );
}
