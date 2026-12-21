"use client";
import { useState, type PointerEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppSelector } from "@/redux/hooks";
import { selectIsLoggedIn, selectUser } from "@/redux/auth/selectors";
import { captureTokenHistoryDraft } from "@/lib/tokenHistoryDraft";
import { setLibraryTarget } from "@/lib/files/libraryDraft";
import { LIBRARY_ENABLED } from "@/lib/files/library";
import ActionTooltip, { SIDEBAR_TOOLTIP_DELAY_MS } from "@/components/common/ActionTooltip/ActionTooltip";
import AccountMenu from "./AccountMenu/AccountMenu";
import styles from "./NavigationRail.module.css";

export default function NavigationRail({
  expanded,
  onToggle,
  onNavigate,
}: {
  expanded: boolean;
  onToggle: () => void;
  onNavigate?: () => void;
}) {
  const path = usePathname();
  const [pressed, setPressed] = useState<string | null>(null);
  // Touch browsers can defer :active until the tap is already over.
  const touchFeedback = (name: string) => ({
    "data-pressed": pressed === name || undefined,
    onPointerDown: (event: PointerEvent) => {
      if (event.isPrimary && event.pointerType === "touch") setPressed(name);
    },
    onPointerUp: () => setPressed(null),
    onPointerCancel: () => setPressed(null),
    onPointerLeave: () => setPressed(null),
  });
  const toggleLabel = expanded ? "Hide sidebar" : "Show sidebar";
  const owner = useAppSelector(selectUser)?.id;
  const signedIn = useAppSelector(selectIsLoggedIn);
  const navigate = () => {
    captureTokenHistoryDraft();
    onNavigate?.();
  };
  return (
    <nav className={styles.rail} aria-label="Main navigation">
      <div className={styles.links}>
        <Link
          {...touchFeedback("home")}
          href="/"
          className={styles.item}
          aria-label="Home"
          aria-current={path === "/" ? "page" : undefined}
          onClick={navigate}
        >
          <span aria-hidden="true" data-rail-icon="home" className={styles.icon} />
          <ActionTooltip label="Home" placement="right" hoverDelayMs={SIDEBAR_TOOLTIP_DELAY_MS} />
        </Link>
        {LIBRARY_ENABLED && (
          <Link
            {...touchFeedback("files")}
            href="/files"
            className={styles.item}
            aria-label="Files"
            aria-current={path === "/files" ? "page" : undefined}
            onClick={() => {
              if (path !== "/files") setLibraryTarget(owner, path);
              navigate();
            }}
          >
            <span aria-hidden="true" data-rail-icon="files" className={styles.icon} />
            <ActionTooltip label="Files" placement="right" hoverDelayMs={SIDEBAR_TOOLTIP_DELAY_MS} />
          </Link>
        )}
        <button
          {...touchFeedback("sidebar")}
          type="button"
          className={`${styles.item} ${styles.toggle}`}
          aria-label={toggleLabel}
          aria-expanded={expanded}
          onClick={onToggle}
        >
          <span aria-hidden="true" data-rail-icon="sidebar" className={styles.icon} />
          <ActionTooltip label={toggleLabel} placement="right" hoverDelayMs={SIDEBAR_TOOLTIP_DELAY_MS} />
        </button>
      </div>
      {signedIn && (
        <div className={styles.account}>
          <AccountMenu onNavigate={onNavigate} />
        </div>
      )}
    </nav>
  );
}
