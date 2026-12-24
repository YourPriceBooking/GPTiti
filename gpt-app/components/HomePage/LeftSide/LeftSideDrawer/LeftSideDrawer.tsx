"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import LeftSide from "../LeftSide";
import { LeftSideProps } from "@/types/types";

import styles from "./LeftSideDrawer.module.css";

const ANIM_MS = 220;

type LeftSideDrawerProps = LeftSideProps & {
  /** Extra classes for the mobile trigger bar theme per consumer. */
  className?: string;
  children?: ReactNode;
};

export default function LeftSideDrawer({
  className,
  children,
  ...leftSideProps
}: LeftSideDrawerProps) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef<number | undefined>(undefined);
  useLayoutEffect(() => () => window.clearTimeout(closeTimer.current), []);

  // The drawer is a portal, so the desktop breakpoint cannot hide it with the trigger.
  useEffect(() => {
    if (!mounted) return;
    const desktop = window.matchMedia("(min-width: 768px)");
    const dismissOnDesktop = () => {
      if (desktop.matches) setMounted(false);
    };
    dismissOnDesktop();
    desktop.addEventListener("change", dismissOnDesktop);
    return () => desktop.removeEventListener("change", dismissOnDesktop);
  }, [mounted]);

  const openPanel = () => {
    setVisible(false);
    setClosing(false);
    setMounted(true);
    requestAnimationFrame(() => setVisible(true));
  };

  const closeThen = (action?: () => void) => {
    if (closeTimer.current !== undefined) return;
    const finish = () => {
      closeTimer.current = undefined;
      setMounted(false);
      setClosing(false);
      action?.();
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish();
      return;
    }
    setClosing(true);
    setVisible(false);
    closeTimer.current = window.setTimeout(finish, ANIM_MS);
  };
  const closePanel = () => closeThen();

  const openChat = (navigate: () => void) => {
    // Without a drawer snapshot the slide must finish before the route unmounts.
    if (!document.startViewTransition) return closeThen(navigate);
    navigate();
    closePanel();
  };

  return (
    <>
      <div className={`${styles.triggerBar} ${className ?? ""}`}>
        <button
          type="button"
          className={styles.openModal}
          onClick={openPanel}
          aria-label="Open menu"
        >
          <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        {children}
      </div>

      {mounted &&
        createPortal(
          <div
            data-chat-backdrop
            className={`${styles.modalOverlay} ${
              visible ? styles.modalOverlayOpen : ""
            } ${closing ? styles.modalOverlayClosing : ""}`}
            onClick={closePanel}
          >
            <div
              data-chat-drawer
              className={`${styles.modalContent} ${
                visible ? styles.modalContentOpen : ""
              } ${closing ? styles.modalContentClosing : ""}`}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                className={styles.closeButton}
                onClick={closePanel}
                aria-label="Close modal"
                type="button"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                  <path d="M5 5l14 14M19 5 5 19" />
                </svg>
              </button>

              <LeftSide
                {...leftSideProps}
                onNavigate={closePanel}
                onNewChat={() => openChat(leftSideProps.onNewChat)}
                onNewProject={() => closeThen(leftSideProps.onNewProject)}
                setActiveChatId={(id) => openChat(() => leftSideProps.setActiveChatId(id))}
                onSelectProject={() => {
                  leftSideProps.onSelectProject?.();
                  closePanel();
                }}
              />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
