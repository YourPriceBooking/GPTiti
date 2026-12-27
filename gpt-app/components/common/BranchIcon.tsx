import { useId } from "react";

// One curved arrow grows out of the original thread. Keep the small sidebar
// version on the same silhouette as the action and the origin link.
export default function BranchIcon({ size = 20 }: { size?: number }) {
  const paint = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none">
      <defs>
        <linearGradient id={paint} x2="0.32" y2="1">
          <stop stopColor="#acdeff" />
          <stop offset=".35" stopColor="#6399d5" />
          <stop offset="1" stopColor="#3557a5" />
        </linearGradient>
        <radialGradient id={paint + "dot"} cx=".3" cy=".2" r=".8">
          <stop stopColor="#fff" />
          <stop offset=".35" stopColor="#94d5ff" />
          <stop offset="1" stopColor="#426abe" />
        </radialGradient>
      </defs>
      <g strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 5v14m0-3c0-7 9-4 13-10" stroke="#36548d" strokeWidth="2.8" />
        <path d="M6 4.6v14m0-3c0-7 9-4 13-10" stroke={`url(#${paint})`} strokeWidth="2.4" />
        <g fill={`url(#${paint}dot)`} stroke="#4c70ac" strokeWidth=".7">
          <circle cx="6" cy="5" r="2.65" />
          <circle cx="6" cy="19" r="2.65" />
        </g>
        <g data-arrow="">
          <path d="m14.7 4.4 5.7-.2-.3 5.7" stroke="#36548d" strokeWidth="3" />
          <path d="m14.7 4 5.7-.2-.3 5.7" stroke={`url(#${paint})`} strokeWidth="2.6" />
        </g>
      </g>
    </svg>
  );
}
