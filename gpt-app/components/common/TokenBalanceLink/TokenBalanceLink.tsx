"use client";

import Image from "next/image";
import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import ActionTooltip from "@/components/common/ActionTooltip/ActionTooltip";
import { captureTokenHistoryDraft } from "@/lib/tokenHistoryDraft";
import { useAppSelector } from "@/redux/hooks";
import { selectReservedTokens, selectAvailableTokens } from "@/redux/tokens/selectors";
import styles from "./TokenBalanceLink.module.css";

const MIN_AMOUNT_PX = 12;

type Props = {
  balance: number;
  variant?: "sidebar" | "card" | "compact";
  hoverDelayMs?: number;
  onNavigate?: () => void;
};

export default function TokenBalanceLink({
  balance,
  variant = "sidebar",
  hoverDelayMs,
  onNavigate,
}: Props) {
  const reserved = useAppSelector(selectReservedTokens);
  const available = useAppSelector(selectAvailableTokens);
  const digits = Math.abs(Math.trunc(balance)).toString().length;
  const amountSize = digits >= 10 ? "smallest" : digits >= 8 ? "small" : digits >= 6 ? "medium" : "regular";
  const formatted = balance.toLocaleString("en-US");
  const amount = variant === "card" ? formatted : formatted.replaceAll(",", "\u00a0");
  const amountRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const text = amountRef.current;
    const slot = text?.parentElement;
    if (variant !== "sidebar" || !text || !slot) return;

    // Measure the formatted number once per amount/font. CSS handles changes in slot width.
    const measure = () => {
      text.style.fontSize = `${MIN_AMOUNT_PX}px`;
      const width = text.offsetWidth;
      text.style.removeProperty("font-size");
      if (!width) {
        // The desktop sidebar may be mounted but hidden on a phone.
        observer.observe(text);
        return;
      }
      observer.disconnect();
      const minWidth = width + 1; // offsetWidth rounds to whole pixels.
      slot.style.setProperty("--amount-min-width", `${minWidth}px`);
      slot.style.setProperty("--amount-fit", `${(100 * MIN_AMOUNT_PX) / minWidth}cqi`);
    };

    const observer = new ResizeObserver(measure);
    measure();
    document.fonts.addEventListener("loadingdone", measure);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", measure);
    };
  }, [amount, variant]);

  return (
    <Link
      href="/token-history"
      className={`${styles.link} ${styles[variant]}`}
      aria-label={`Token history. Balance: ${formatted} tokens${reserved > 0 ? `. Reserved for requests: ${reserved.toLocaleString("en-US")} TITI. Available: ${available.toLocaleString("en-US")} TITI` : ""}`}
      data-token-balance={variant}
      onNavigate={() => {
        captureTokenHistoryDraft();
        onNavigate?.();
      }}
    >
      <span className={styles.value}>
        {variant === "card" && (
          <span className={styles.label}>Balance tokens</span>
        )}
        <span ref={amountRef} className={styles.amount} data-balance-size={amountSize}>{amount}</span>
        {reserved > 0 && <span className={styles.reservations} aria-live="polite" aria-atomic="true">
          <span>Reserved for requests: <strong>{reserved.toLocaleString("en-US")} TITI</strong></span>
          <span>Available: <strong>{available.toLocaleString("en-US")} TITI</strong></span>
        </span>}
      </span>
      <Image
        className={styles.history}
        src="/icons/token-history.svg"
        width={18}
        height={18}
        alt=""
      />
      {variant !== "compact" && (
        <Image
          className={styles.token}
          src="/icons/badge.svg"
          width={variant === "card" ? 30 : 24}
          height={variant === "card" ? 30 : 24}
          alt=""
        />
      )}
      <ActionTooltip label="Token history" appearance="plain" hoverDelayMs={hoverDelayMs} />
    </Link>
  );
}
