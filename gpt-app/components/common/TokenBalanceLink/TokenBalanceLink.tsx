"use client";

import Image from "next/image";
import Link from "next/link";
import { useFittedTokenAmount } from "@/hooks/useFittedTokenAmount";
import ActionTooltip from "@/components/common/ActionTooltip/ActionTooltip";
import { captureTokenHistoryDraft } from "@/lib/tokenHistoryDraft";
import { useAppSelector } from "@/redux/hooks";
import { selectReservedTokens, selectAvailableTokens, selectBalanceReady } from "@/redux/tokens/selectors";
import styles from "./TokenBalanceLink.module.css";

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
  const ready = useAppSelector(selectBalanceReady);
  const sidebar = variant === "sidebar";
  const syncing = sidebar && !ready;
  const digits = Math.abs(Math.trunc(balance)).toString().length;
  const amountSize = digits >= 10 ? "smallest" : digits >= 8 ? "small" : digits >= 6 ? "medium" : "regular";
  const formatted = balance.toLocaleString("en-US");
  const spaced = (number: string) => number.replaceAll(",", "\u00a0");
  const amount = syncing ? "…" : variant === "card" ? formatted : spaced(formatted);
  const amountRef = useFittedTokenAmount(variant === "compact" ? null : amount);
  const held = reserved.toLocaleString("en-US");
  const remaining = available.toLocaleString("en-US");
  const historyLabel = syncing
    ? "Token history. Syncing balance"
    : `Token history. Balance: ${formatted} tokens` + (
      reserved > 0 ? `. Reserved for requests: ${held} TITI. Available: ${remaining} TITI` : ""
    );

  const amountText = (
    <span key={sidebar ? amount : undefined} ref={amountRef} className={styles.amount} data-balance-size={amountSize}>
      {amount}
      {sidebar && !syncing && <span className={styles.unit}> TITI</span>}
    </span>
  );
  const reservations = reserved > 0 && (
    <span className={styles.reservations} aria-live="polite" aria-atomic="true">
      <span>Reserved for requests: <strong>{sidebar ? spaced(held) : held} TITI</strong></span>
      <span>Available: <strong>{sidebar ? spaced(remaining) : remaining} TITI</strong></span>
    </span>
  );

  return (
    <Link
      href="/token-history"
      className={`${styles.link} ${styles[variant]}`}
      aria-label={historyLabel}
      data-token-balance={variant}
      onNavigate={() => {
        captureTokenHistoryDraft();
        onNavigate?.();
      }}
    >
      {sidebar ? (
        <span className={styles.summary}>
          <span className={styles.caption}>Balance</span>
          <span className={styles.value}>{amountText}</span>
        </span>
      ) : (
        <span className={styles.value}>
          {variant === "card" && <span className={styles.label}>Balance tokens</span>}
          {amountText}
          {reservations}
        </span>
      )}
      <Image
        className={styles.history}
        src="/icons/token-history.svg"
        width={18}
        height={18}
        alt=""
      />
      {sidebar && reservations}
      {variant === "card" && (
        <Image className={styles.token} src="/icons/badge.svg" width={30} height={30} alt="" />
      )}
      <ActionTooltip label="Token history" appearance="plain" hoverDelayMs={hoverDelayMs} />
    </Link>
  );
}
