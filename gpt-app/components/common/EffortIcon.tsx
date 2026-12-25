import type { ReasoningEffort } from "@/lib/chat/reasoning";

const barCount = { none: 0, low: 1, medium: 2, high: 3, xhigh: 4, max: 5 };

export default function EffortIcon({ level, className }: { level?: ReasoningEffort; className?: string }) {
  const instant = level === "none";
  return <svg className={className} width="18" height="18" viewBox="0 0 20 20" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {[2, 6, 10, 14, 18].map((x, i) => <path key={x} d={`M${x} ${instant ? 14 : 16}V${(instant ? 13 : 14) - i * 3}`}
      opacity={level && barCount[level] > i ? 1 : .25} />)}
    {instant && <path d="M2 17.5H18" />}
  </svg>;
}
