import type { ReasoningEffort } from "@/lib/chat/reasoning";

const barCount = { low: 1, medium: 2, high: 3, xhigh: 4, max: 5 };

export default function EffortIcon({ level, className }: { level?: ReasoningEffort; className?: string }) {
  return <svg className={className} width="18" height="18" viewBox="0 0 20 20" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {level === "none"
      ? <path d="M11.5 2 4 11h5l-.5 7 7.5-9h-5l.5-7Z" />
      : [2, 6, 10, 14, 18].map((x, i) => <path key={x} d={`M${x} 16V${14 - i * 3}`}
          opacity={level && barCount[level] > i ? 1 : .25} />)}
  </svg>;
}
