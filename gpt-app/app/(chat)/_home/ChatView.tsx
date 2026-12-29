"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { supportsBranching } from "@/lib/chat/branch";
import { composerIdentity } from "@/lib/chat/composerIdentity";
import { chatLocale, effortLabel } from "@/lib/chat/reasoning";

import FileWorkspace from "@/components/Files/FileWorkspace";
import BalanceNoticeModal from "@/components/BalanceNotice/BalanceNoticeModal";
import MessageList from "@/components/HomePage/RightSide/MessageList/MessageList";
import InputComposer from "@/components/HomePage/RightSide/InputComposer/InputComposer";
import MainSectionRightSide from "@/components/HomePage/RightSide/MainSectionRightSide/MainSectionRightSide";

import {
  setFocusMode,
  setHasFirstRequest,
  setIsModalOpen,
  setIsOverlayOpen,
  setIsSectionVisible,
} from "@/redux/ui/slice";

import { useQuickTasksAccess } from "@/hooks/useFeatureAccess";

import type { HomeController } from "./useHomeController";
import ChatBreadcrumbs from "./ChatBreadcrumbs";
import styles from "../page.module.css";

export default function ChatView({
  ctrl,
  showBreadcrumbs = false,
}: {
  ctrl: HomeController;
  showBreadcrumbs?: boolean;
}) {
  const { dispatch, activeChat, inputRef } = ctrl;
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [showDisclaimer, setShowDisclaimer] = useState(false);

  const showQuickTasks = useQuickTasksAccess();
  const focusOnly = !showQuickTasks;

  const showMainSection =
    !ctrl.restoringActiveChat && !ctrl.isOverlayOpen && ctrl.isNewChat;
  const messageCount = activeChat?.messages.length ?? 0;
  const hasMessages = messageCount > 0;
  const focusMode = focusOnly ? true : ctrl.focusMode;
  const isSectionVisible = focusOnly ? true : ctrl.isSectionVisible;

  const dockHidden = focusOnly ? showMainSection : ctrl.dockHidden;
  const dockRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!activeChat?.fork || !hasMessages || ctrl.restoringActiveChat ||
        location.hash !== "#continue" || !location.pathname.endsWith("/chats/" + activeChat.id)) return;
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus({ preventScroll: true });
      window.history.replaceState(window.history.state, "", location.pathname + location.search);
    });
    return () => cancelAnimationFrame(frame);
  }, [activeChat?.id, activeChat?.fork, ctrl.restoringActiveChat, hasMessages, inputRef]);

  useLayoutEffect(() => {
    const dock = dockRef.current;
    const anchor = messagesEndRef.current;
    const container = scrollContainerRef.current;
    if (!dock || !anchor || !container || dockHidden || !hasMessages) return;
    const reserveSpace = () => {
      // Keep the last message clear of the variable-height composer. Readers
      // who have scrolled up should stay exactly where they are.
      const atBottom = container.scrollHeight - container.scrollTop - container.clientHeight <= 32;
      anchor.style.minHeight = `${dock.offsetHeight + 12}px`;
      if (atBottom) container.scrollTo({ top: container.scrollHeight, behavior: "instant" });
    };
    reserveSpace();
    const observer = new ResizeObserver(reserveSpace);
    observer.observe(dock);
    return () => {
      observer.disconnect();
      anchor.style.removeProperty("min-height");
    };
  }, [activeChat?.id, dockHidden, hasMessages]);

  // Position the history after reserving the dock and before the first frame.
  // The end marker precedes the scroll container's bottom padding.
  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || ctrl.isNewChat || ctrl.restoringActiveChat || !messageCount) return;
    container.scrollTo({ top: container.scrollHeight, behavior: "instant" });
  }, [activeChat?.id, messageCount, ctrl.isNewChat, ctrl.restoringActiveChat]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const updateDisclaimer = () => {
      const distanceFromBottom =
        container.scrollHeight - container.scrollTop - container.clientHeight;
      setShowDisclaimer(distanceFromBottom <= 32);
    };

    const frame = requestAnimationFrame(updateDisclaimer);
    const resizeObserver = new ResizeObserver(updateDisclaimer);
    resizeObserver.observe(container);
    Array.from(container.children).forEach((child) =>
      resizeObserver.observe(child),
    );
    container.addEventListener("scroll", updateDisclaimer, { passive: true });
    window.addEventListener("resize", updateDisclaimer);

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      container.removeEventListener("scroll", updateDisclaimer);
      window.removeEventListener("resize", updateDisclaimer);
    };
  }, [
    activeChat?.id,
    messageCount,
    ctrl.isTyping,
  ]);

  const feedback = <>
      {ctrl.fileProgress && <div className={styles.filePreparation} role="status" aria-live="polite">
        <span className={styles.filePreparationSpinner} aria-hidden="true" />
        <div className={styles.filePreparationDetails}>
          <strong>{ctrl.fileProgress.phase === "queued" ? "Waiting for recognition…" : ctrl.fileProgress.phase === "unpacking" ? "Preparing ZIP archive…" : ctrl.fileProgress.phase === "recognizing" ? "Recognizing text…" : "Uploading file…"}</strong>
          <span>File {ctrl.fileProgress.index}/{ctrl.fileProgress.total} · {ctrl.fileProgress.name}</span>
          {ctrl.fileProgress.pages && <>
            <span>{ctrl.fileProgress.pages.completedPages} of {ctrl.fileProgress.pages.totalPages} pages processed</span>
            <progress className={styles.filePreparationBar} value={ctrl.fileProgress.pages.completedPages} max={ctrl.fileProgress.pages.totalPages} aria-label="Pages processed" />
            <small>Completed pages are saved. You can cancel and continue later.</small>
          </>}
        </div>
        <button type="button" onClick={() => void ctrl.stopPreparation()}>Cancel</button>
      </div>}
      {!ctrl.fileProgress && ctrl.recoveredPreparation && <section className={styles.ocrRecovery} aria-label="Saved file preparation">
        <div><strong>Continue preparing your files</strong><span className={styles.ocrRecoveryBadge}>Saved in this tab</span></div>
        <p>{ctrl.recoveredPreparation.files.map(f => f.originalName).join(' · ')}</p>
        <blockquote>{ctrl.recoveredPreparation.text}</blockquote>
        <p><bdi dir="ltr">{ctrl.recoveredPreparation.modelId}</bdi>
          {ctrl.recoveredPreparation.reasoningEffort && <> · {effortLabel(ctrl.recoveredPreparation.reasoningEffort, chatLocale())}</>}.
          {" "}We’ll check the saved files, finish preparation and send this message to its original chat only when everything is ready. No new upload is needed.</p>
        <div className={styles.ocrRecoveryActions}>
          <button type="button" disabled={ctrl.sendDisabled} onClick={() => void ctrl.resumePreparation()}>Continue and send</button>
          <button type="button" onClick={ctrl.discardPreparation}>Dismiss saved draft</button>
        </div>
      </section>}
      {ctrl.fileWarnings.length > 0 && <div className={styles.filePreparation} role="status">
        <span>ⓘ Text recognition may be inaccurate for {ctrl.fileWarnings.join(", ")}. Check names, numbers and important details against the original.</span>
        <button type="button" onClick={ctrl.dismissFileWarnings}>Dismiss</button>
      </div>}
        {ctrl.streamError && (
          <div className={styles.streamNotice} role="alert">
            <span>{ctrl.streamError}</span>
            <button type="button" onClick={ctrl.clearStreamError}>
              Dismiss
            </button>
          </div>
        )}

  </>;

  return (
    <FileWorkspace key={composerIdentity(activeChat)}>
      {ctrl.balanceNotice && (
        <BalanceNoticeModal
          notice={ctrl.balanceNotice}
          onClose={ctrl.dismissBalanceNotice}
          onChooseModel={ctrl.chooseCheaperModel}
        />
      )}
      {showBreadcrumbs && !ctrl.isNewChat && (
        <ChatBreadcrumbs chat={activeChat} onRename={ctrl.handleRenameChat} />
      )}

      <div className={styles.scrollableContent} data-chat-scroll="" ref={scrollContainerRef}>
        {showMainSection && (
          <MainSectionRightSide
            feedback={feedback}
            insertTemplate={ctrl.insertTemplate}
            setFocusMode={(updater) => {
              if (focusOnly) return;
              const next =
                typeof updater === "function"
                  ? (updater as (prev: boolean) => boolean)(ctrl.focusMode)
                  : updater;
              dispatch(setFocusMode(next));
            }}
            focusMode={focusMode}
            isSectionVisible={isSectionVisible}
            hasInput={ctrl.hasInput}
            onChange={ctrl.handleChange}
            onSend={(_message, imageUrls, imageFiles, libraryFiles) =>
              ctrl.handleSendClick(ctrl.hasFirstRequest, imageUrls, imageFiles, libraryFiles)
            }
            inputRef={inputRef}
            onHideSection={() => dispatch(setIsSectionVisible(false))}
            templateTick={ctrl.templateTick}
            setHasFirstRequest={(updater) => {
              const next =
                typeof updater === "function"
                  ? (updater as (prev: boolean) => boolean)(
                      ctrl.hasFirstRequest,
                    )
                  : updater;
              dispatch(setHasFirstRequest(next));
            }}
            hasFirstRequest={ctrl.hasFirstRequest}
            isOverlay={false}
            onSelectModel={ctrl.handleSelectModel}
            selectedModel={ctrl.selectedModel}
            onImagesChange={ctrl.setInputImageCount}
            showEstimate={ctrl.showEstimate}
            estimateSupported={ctrl.estimateSupported}
            estimatedTokens={ctrl.estimatedTokens}
            onChooseModel={() => dispatch(setIsModalOpen(true))}
            sendDisabled={ctrl.sendDisabled}
            isAiResponding={ctrl.isTyping}
            onStop={ctrl.handleStopResponse}
            stopState={ctrl.stopState}
          />
        )}

        {!ctrl.restoringActiveChat && !ctrl.isNewChat &&
          activeChat &&
          activeChat.messages.length > 0 && (
            <MessageList
              key={activeChat.id}
              chatId={activeChat.id}
              branching={supportsBranching(activeChat)}
              fork={activeChat.fork}
              messages={activeChat.messages}
              isTyping={ctrl.isTyping}
              onContinueReading={ctrl.continueReading}
              onRetry={() => void ctrl.handleRetryStream()}
              onCancelPending={ctrl.handleCancelPendingMessage}
            />
          )}

        <div
          ref={messagesEndRef}
          className={`${styles.scrollAnchor} ${
            !hasMessages && dockHidden ? styles.scrollAnchorEmpty : ""
          }`}
        />
      </div>

      {showQuickTasks && ctrl.isOverlayOpen && (
        <>
          <div
            className={styles.overlay}
            onClick={() => dispatch(setIsOverlayOpen(false))}
          />
          <div className={styles.overlayContent}>
            <div
              className={styles.overlayContentInner}
              onClick={(e) => e.stopPropagation()}
            >
              <MainSectionRightSide
            feedback={feedback}
                insertTemplate={(template) => {
                  ctrl.insertTemplate(template);
                  dispatch(setIsOverlayOpen(false));
                }}
                setFocusMode={(updater) => {
                  const next =
                    typeof updater === "function"
                      ? (updater as (prev: boolean) => boolean)(ctrl.focusMode)
                      : updater;
                  dispatch(setFocusMode(next));
                }}
                isSectionVisible={true}
                focusMode={false}
                hasInput={ctrl.hasInput}
                onChange={ctrl.handleChange}
                onSend={async (_message, imageUrls, imageFiles, libraryFiles) => {
                  const accepted = await ctrl.handleSendClick(
                    ctrl.hasFirstRequest,
                    imageUrls,
                    imageFiles,
                    libraryFiles,
                  );
                  if (accepted) dispatch(setIsOverlayOpen(false));
                  return accepted;
                }}
                inputRef={inputRef}
                onHideSection={() => dispatch(setIsOverlayOpen(false))}
                templateTick={ctrl.templateTick}
                setHasFirstRequest={(updater) => {
                  const next =
                    typeof updater === "function"
                      ? (updater as (prev: boolean) => boolean)(
                          ctrl.hasFirstRequest,
                        )
                      : updater;
                  dispatch(setHasFirstRequest(next));
                }}
                hasFirstRequest={ctrl.hasFirstRequest}
                isOverlay={true}
                selectedModel={ctrl.selectedModel}
                onImagesChange={ctrl.setInputImageCount}
                showEstimate={ctrl.showEstimate}
                onChooseModel={() => dispatch(setIsModalOpen(true))}
                sendDisabled={ctrl.sendDisabled}
              />
            </div>
          </div>
        </>
      )}

      <div
        ref={dockRef}
        className={styles.inputDock}
        style={ctrl.restoringActiveChat ? { display: "none" } : undefined}
      >
        <div
          className={
            ctrl.isExistingChat || focusMode || ctrl.inputSent
              ? styles.inputBottom
              : styles.inputWrapper
          }
        >
          {!dockHidden && (
            <div className={styles.inputBottomInner}>
              <InputComposer
                feedback={feedback}
                hasInput={ctrl.hasInput}
                onChange={ctrl.handleChange}
                onSend={async (_message, imageUrls, imageFiles, libraryFiles) => {
                  const accepted = await ctrl.handleSendClick(
                    ctrl.hasFirstRequest,
                    imageUrls,
                    imageFiles,
                    libraryFiles,
                  );
                  if (accepted && !ctrl.hasFirstRequest) {
                    dispatch(setHasFirstRequest(true));
                  }
                  return accepted;
                }}
                inputRef={inputRef}
                onHideSection={() => dispatch(setIsSectionVisible(false))}
                templateTick={ctrl.templateTick}
                setHasFirstRequest={(updater) => {
                  const next =
                    typeof updater === "function"
                      ? (updater as (prev: boolean) => boolean)(
                          ctrl.hasFirstRequest,
                        )
                      : updater;
                  dispatch(setHasFirstRequest(next));
                }}
                hasFirstRequest={ctrl.hasFirstRequest}
                selectedModel={ctrl.selectedModel}
                onImagesChange={ctrl.setInputImageCount}
                isAiResponding={ctrl.isTyping}
                onStop={ctrl.handleStopResponse}
                stopState={ctrl.stopState}
                showDisclaimer={showDisclaimer}
                showEstimate={ctrl.showEstimate}
                estimateSupported={ctrl.estimateSupported}
                estimatedTokens={ctrl.estimatedTokens}
                showModelSelection={ctrl.isNewChat}
                onChooseModel={() => dispatch(setIsModalOpen(true))}
                sendDisabled={ctrl.sendDisabled}
              />
            </div>
          )}
        </div>
      </div>
    </FileWorkspace>
  );
}
