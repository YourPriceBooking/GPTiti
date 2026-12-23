import { useState } from "react";
import { chatLocale } from "@/lib/chat/reasoning";
import styles from "./TypingPlaceholder.module.css";

export default function TypingPlaceholder({ active }: { active: boolean }) {
  // Only a placeholder that was actually visible can fade out over a new reply.
  const [mounted, setMounted] = useState(active);
  if (active && !mounted) setMounted(true);
  if (!mounted) return null;

  return (
    <div
      className={styles.placeholderBlock}
      data-leaving={!active || undefined}
      aria-hidden={!active}
      role="status"
      onAnimationEnd={event => {
        if (!active && event.target === event.currentTarget) setMounted(false);
      }}
    >
      <span className="sr-only">{chatLocale() === "uk" ? "Готую відповідь…" : "Preparing a response…"}</span>
      <div className={styles.dotsContainer} aria-hidden="true">
        <span className={styles.dot} />
        <span className={styles.dot} />
        <span className={styles.dot} />
      </div>
      <div className={styles.skeleton} aria-hidden="true">
        <div className={styles.skeletonLine} />
        <div className={styles.skeletonLine} />
        <div className={styles.skeletonLine} />
      </div>
    </div>
  );
}
