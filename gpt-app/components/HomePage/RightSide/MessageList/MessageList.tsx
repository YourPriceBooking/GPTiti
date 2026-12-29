import { ComputationProgress } from "@/components/Computation/Computation";
import { WebProgress } from "@/components/Web/WebSources";
import { FileCards } from "@/components/Files/FileWorkspace";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { selectUnreadReplies } from "@/redux/chat/selectors";
import Link from "next/link";
import { useMaintenance } from "@/lib/release/useMaintenance";
import { useContinueChat } from "@/hooks/useContinueChat";
import { useBranchHistory } from "@/hooks/useBranchHistory";
import { canFork, isServerId } from "@/lib/chat/branch";
import BranchIcon from "@/components/common/BranchIcon";
import type { ChatFork } from "@/types/api.types";
import { markReplyRead } from "@/redux/chat/slice";

import styles from "./MessageList.module.css";
import TypingPlaceholder from "../../TypingPlaceholder/TypingPlaceholder";
import AIResponse from "../AIResponse/AIResponse";
import ActionTooltip from "@/components/common/ActionTooltip/ActionTooltip";
import { TOOLTIP_OPEN_DELAY_MS } from "@/components/common/ActionTooltip/hoverTooltip";
import CollapsibleContent from "@/components/common/CollapsibleContent/CollapsibleContent";
import MarkdownContent from "@/components/common/MarkdownContent/MarkdownContent";
import { chatLocale, type ReasoningEffort } from "@/lib/chat/reasoning";
import type { Message } from "@/types/types";

type MessageListProps = {
  chatId: string;
  branching: boolean;
  fork?: ChatFork;
  messages: Message[];
  isTyping?: boolean;
  onRetry: () => void;
  onContinueReading: (id: string, modelId: string, reasoningEffort?: ReasoningEffort) => void;
  onCancelPending: () => void;
};

const HIDE_DELAY_MS = 1000;
const COPIED_RESET_MS = 2000;

function CopyGlyph() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function CheckGlyph() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function UserMessage({ message }: { message: Message }) {
  const hasImages = !message.attachments?.length && !!message.images && message.images.length > 0;
  const [hovered, setHovered] = useState(false);
  const [copied, setCopied] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
    };
  }, []);

  const showButton = () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    setHovered(true);
  };

  const scheduleHide = () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setHovered(false), HIDE_DELAY_MS);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content).then(() => {
      setCopied(true);
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopied(false), COPIED_RESET_MS);
    });
  };

  const visible = hovered || copied;

  return (
    <div className={styles.userMessage}>
      <div
        className={styles.userBubble}
        onMouseEnter={showButton}
        onMouseLeave={scheduleHide}
      >
        {hasImages && (
          <div className={styles.userImages}>
            {/* Keep attachment URLs direct; do not proxy them through image optimization. */}
            {message.images!.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={i}
                src={src}
                alt="user attachment"
                className={styles.userImage}
              />
            ))}
          </div>
        )}
        <FileCards files={message.attachments} />
        {message.content && (
          <CollapsibleContent
            className={styles.userTextCard}
            contentClassName={styles.userText}
            buttonClassName={styles.expandBtn}
            contentKey={message.content}
            expandText="Show full message"
            collapseText="Collapse"
          >
            <MarkdownContent
              className={styles.userMarkdown}
              content={message.content}
              fenceBareCode
              codeCopy={false}
            />
          </CollapsibleContent>
        )}

        {message.deliveryStatus && message.deliveryStatus !== "accepted" && (
          <span
            className={`${styles.deliveryStatus} ${
              message.deliveryStatus === "failed"
                ? styles.deliveryStatusFailed
                : ""
            }`}
            role="status"
          >
            {message.deliveryStatus === "failed"
              ? "Delivery not confirmed"
              : "Sending..."}
          </span>
        )}

        {message.content && (
          <button
            type="button"
            className={`${styles.copyBtn} ${
              visible ? styles.copyBtnVisible : ""
            } ${copied ? styles.copyBtnCopied : ""}`}
            onClick={handleCopy}
            aria-label={copied ? "Copied" : "Copy prompt"}
          >
            <span className={styles.copyIcon}>
              {copied ? <CheckGlyph /> : <CopyGlyph />}
            </span>
            {copied ? (
              <span className={styles.copyLabel}>Copied</span>
            ) : (
              <ActionTooltip label="Copy prompt" hoverDelayMs={TOOLTIP_OPEN_DELAY_MS} />
            )}
          </button>
        )}
      </div>
    </div>
  );
}

export default function MessageList({
  chatId,
  branching,
  fork,
  messages: live,
  isTyping = false,
  onRetry,
  onCancelPending,
  onContinueReading,
}: MessageListProps) {
  const dispatch = useAppDispatch();
  const branch = useContinueChat(chatId);
  const paused = useMaintenance();
  const history = useBranchHistory(chatId, live, branching);
  const { messages } = history;
  const uk = chatLocale() === "uk";
  const parent = useAppSelector(state => fork && state.chat.chatList.find(c => c.id === fork.conversationId));
  const origin = branching && fork && parent && isServerId(parent.id) && isServerId(fork.messageId)
    ? `/chats/${parent.id}#reply-${fork.messageId}` : null;
  const unreadId = useAppSelector(state => selectUnreadReplies(state)[chatId]);
  // Opening a folder or loading a chat in a hidden tab does not count as reading.
  const observeUnread = useCallback((node: HTMLDivElement | null) => {
    if (!node || !unreadId) return;
    let inView = false;
    const markVisible = () => {
      if (inView && node.isConnected && !document.hidden) {
        dispatch(markReplyRead({ chatId, messageId: unreadId }));
      }
    };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      markVisible();
    });
    observer.observe(node);
    document.addEventListener("visibilitychange", markVisible);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", markVisible);
    };
  }, [chatId, unreadId, dispatch]);

  const loadEarlier = history.showControl && (
    <div className={styles.historyNav}>
      {history.error && <span role="alert">{history.error === "source"
        ? (uk ? "Вихідна відповідь недоступна." : "Original reply unavailable.")
        : (uk ? "Не вдалося завантажити повідомлення." : "Couldn’t load messages.")}</span>}
      <button type="button" onClick={history.load} disabled={history.loading}>
        {history.loading ? (uk ? "Завантажую…" : "Loading…")
          : history.error ? (uk ? "Повторити" : "Retry")
          : history.gap ? (uk ? "Показати пропущені повідомлення" : "Show messages in between")
          : (uk ? "Показати попередні повідомлення" : "Show earlier messages")}
      </button>
    </div>
  );

  return (
    <div className={styles.messageList}>
      {history.controlIndex === 0 && loadEarlier}
      {messages.map((message, index) => {
        const key = message.id ?? index;
        const navigation = index > 0 && index === history.controlIndex && loadEarlier;

        if (message.role === "user") {
          const hasImages = !message.attachments?.length && !!message.images && message.images.length > 0;
          if (!message.content && !hasImages && !message.attachments?.length) return navigation ? <Fragment key={key}>{navigation}</Fragment> : null;
          return <Fragment key={key}>{navigation}<UserMessage message={message} /></Fragment>;
        }

        const { modelId, reasoningEffort } = message;
        const continueId = message.webSources?.find(s => s.reading?.continueId)?.reading?.continueId;
        // Older history can expose the original turn ID only in the reading metadata.
        // A page reached via an origin link can omit the turn that already
        // continued a web read. Only expose paid actions in the live window.
        const continuation = !message.inherited && index >= messages.length - live.length &&
          continueId && (message.turnId ?? continueId);
        const alreadyContinued = continuation && messages.some(m =>
          m.role === "user" && (m.clientMessageId === continuation || m.clientMessageId === continueId));
        const isWaiting = message.streaming && message.content.length === 0;
        const showTyping = !!isWaiting && !message.computationStatus && !message.webStatus;
        // The server replaces the temporary assistant ID when a turn completes.
        const replyKey = message.clientMessageId ? `client-assistant:${message.clientMessageId}` : key;
        return (
          <Fragment key={replyKey}>
          {navigation}
          <div className={styles.aiMessage}
            id={message.id ? `reply-${message.id}` : undefined} tabIndex={-1}
            ref={unreadId && message.id === unreadId ? observeUnread : undefined}>
            <TypingPlaceholder active={showTyping} />
            {isWaiting ? (
              message.computationStatus ? <ComputationProgress status={message.computationStatus} /> : message.webStatus && <WebProgress status={message.webStatus} />
            ) : (
              <>
                {message.streaming && message.computationStatus && <ComputationProgress status={message.computationStatus} />}
                {(message.content || message.attachments?.length || message.fileResult || message.computation) && (
                  <AIResponse
                    continuing={!!branch.pending && branch.pending === message.id}
                    continueFailed={!!branch.failed && branch.failed === message.id}
                    continueLocked={paused || !!branch.pending}
                    onContinue={branching && canFork(message)
                      ? () => void branch.start(message.id) : undefined}
                    attachments={message.attachments}
                    fileResult={message.fileResult}
                    computation={message.computation}
                    webSources={message.webSources}
                    content={message.content}
                    modelId={modelId}
                    reasoningEffort={reasoningEffort}
                    updatedAt={message.updatedAt}
                  />
                )}
                {continuation && !alreadyContinued && modelId && !message.error && (
                  <button type="button" className={styles.retryButton} disabled={paused || isTyping || message.streaming}
                    onClick={() => onContinueReading(continuation, modelId, reasoningEffort)}>
                    {chatLocale() === "uk" ? "Продовжити читання" : "Continue reading"}
                  </button>
                )}
                {message.error && (
                  <div className={styles.streamError} role="alert">
                    <span className={styles.streamErrorIcon} aria-hidden="true">
                      !
                    </span>
                    <div className={styles.streamErrorBody}>
                      <p className={styles.streamErrorTitle}>
                        {message.errorCode === "DELIVERY_UNKNOWN"
                          ? (uk ? "Статус доставки невідомий" : "Delivery status unknown")
                          : message.errorCode === "USER_CANCELLED" ? "Response stopped" : "Response interrupted"}
                      </p>
                      <p className={styles.streamErrorMessage}>
                        {message.errorCode === "DELIVERY_UNKNOWN" && !message.turnId
                          ? (uk ? "Перевірте історію чату перед повторним надсиланням." : "Check your chat history before retrying.")
                          : message.error}
                      </p>
                    </div>
                    {message.retryable && (
                      <div className={styles.retryActions}>
                        <button
                          type="button"
                          className={styles.retryButton}
                          onClick={onRetry}
                          disabled={paused || isTyping}
                        >
                          {isTyping ? (uk ? "Повторюємо…" : "Retrying…") : (uk ? "Повторити" : "Retry")}
                        </button>
                        {message.errorCode === "DELIVERY_UNKNOWN" && !message.turnId && (
                          <button
                            type="button"
                            className={styles.cancelPendingButton}
                            onClick={() => {
                              const confirmed = window.confirm(
                                uk ? "Приховати це повідомлення? Якщо сервер уже прийняв запит, відповідь ще може надійти."
                                  : "Dismiss this pending message? If the server already accepted it, its response may still arrive.",
                              );
                              if (confirmed) onCancelPending();
                            }}
                            disabled={isTyping}
                          >
                            {uk ? "Приховати" : "Dismiss"}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
                {!message.error && !message.inherited &&
                  typeof message.tokens === "number" &&
                  Number.isFinite(message.tokens) &&
                  message.tokens >= 0 && (
                    <div className={styles.costInfo}>
                      <span className={styles.costSpan}>
                        Used: {message.tokens.toLocaleString("en-US")} TITI ·
                        Request + response
                      </span>
                    </div>
                  )}
              </>
            )}
          </div>
          {message.forkPoint && fork && (
            <div className={styles.origin}>
              <BranchIcon size={16} />
              <span>{uk ? "Продовжено з" : "Continued from"}</span>
              {origin ? (
                <Link href={origin} prefetch={false} scroll={false}>
                  <bdi>{parent?.title || fork.title || (uk ? "Вихідний чат" : "Original chat")}</bdi>
                  <span aria-hidden="true">↗</span>
                </Link>
              ) : <span>{uk ? "недоступного чату" : "an unavailable chat"}</span>}
            </div>
          )}
          </Fragment>
        );
      })}
    </div>
  );
}
