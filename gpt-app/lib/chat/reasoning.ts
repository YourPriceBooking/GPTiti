export const REASONING_EFFORTS = ["none", "low", "medium", "high", "xhigh", "max"] as const;
export type ReasoningEffort = (typeof REASONING_EFFORTS)[number];

export function readReasoningEffort(value: unknown): ReasoningEffort | undefined {
  return REASONING_EFFORTS.find(level => level === value);
}

export function chatLocale(): "en" | "uk" {
  return typeof document !== "undefined" && document.documentElement.lang.toLowerCase().startsWith("uk") ? "uk" : "en";
}

const labels: Record<ReasoningEffort, [string, string]> = {
  none: ["Instant", "Без додаткових міркувань"],
  low: ["Low", "Низька"],
  medium: ["Medium", "Середня"],
  high: ["High", "Висока"],
  xhigh: ["Extra High", "Дуже висока"],
  max: ["Maximum", "Максимальна"],
};

export function effortLabel(effort: ReasoningEffort, locale = "en"): string {
  return labels[effort][locale === "uk" ? 1 : 0];
}
