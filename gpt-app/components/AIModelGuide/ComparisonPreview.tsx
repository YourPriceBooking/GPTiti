import { findModelCard } from "@/config/modelDiscovery";
import { modelGuides } from "./modelGuides";

// next/og requires flat SVG children, so the picker icons with React fragments
// are represented as single paths here.
const glyphs: Record<string, string> = {
  terra: "M20.6 12a8.6 8.6 0 1 1-17.2 0 8.6 8.6 0 1 1 17.2 0 M4 10.5c4 1.5 6-.2 8.5-2.2s4-2.1 6.4-1.5M4.6 15c4.3 1.3 8.2-.5 10.4-2.8 1.8-1.9 3.9-2.8 5.6-2.1",
  astra: "M12 3l1.8 6.7 6.7 2.3-6.7 2.1L12 21l-2.2-6.9L3 12l6.8-2.3Z M19.5 3l.5 1.5 1.5.5-1.5.5-.5 1.5-.5-1.5L17.5 5l1.5-.5Z",
  sol: "M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M12 2v2.7m0 14.6V22M2 12h2.7m14.6 0H22M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2",
  luna: "M17.8 15.7a7.9 7.9 0 0 1-9.6-10 8.1 8.1 0 1 0 9.6 10Z M16.5 4l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8Z",
  mini: "M4 15l5-8 3 5-3 5m4-2 5-8 3 5-3 5",
  base: "M12 3.5l8.3 4.7v8.4L12 21l-8.3-4.4V8.2Z M4 8.4l8 4.4 8-4.4m-8 4.4v7.7",
};

export function PreviewHeader() {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <div style={{ display: "flex", fontSize: 44, fontWeight: 700, letterSpacing: -1.5 }}>
        GPT<span style={{ color: "#2563cb" }}>iTi</span>
      </div>
      <span style={{ fontSize: 30, color: "#536884" }}>AI Models Guide</span>
    </div>
  );
}

export function ModelLabel({ slug, compact = false }: { slug: string; compact?: boolean }) {
  const guide = modelGuides.get(slug)!;
  const card = findModelCard(guide.modelId)!;
  const size = compact ? 92 : 140;
  const iconSize = compact ? "62" : "94";
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: compact ? 265 : 490 }}>
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "center",
        width: size, height: size, borderRadius: compact ? 25 : 38, backgroundColor: card.accent + "12",
      }}>
        <svg viewBox="0 0 24 24" width={iconSize} height={iconSize} fill="none" stroke={card.accent}
          strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <path d={glyphs[card.icon] ?? glyphs.base} />
        </svg>
      </div>
      <span style={{ marginTop: compact ? 14 : 22, fontSize: compact ? 36 : 64, fontWeight: 700, letterSpacing: compact ? -1 : -2 }}>
        {guide.name}
      </span>
    </div>
  );
}

type Props = { models: readonly [string, string]; topic: string };

export default function ComparisonPreview({ models, topic }: Props) {
  return (
    <div style={{
      display: "flex", flexDirection: "column", width: "100%", height: "100%",
      padding: "52px 70px", color: "#10203d", backgroundColor: "#ffffff",
    }}>
      <PreviewHeader />
      <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "space-between" }}>
        <ModelLabel slug={models[0]} />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", color: "#64748b" }}>
          <div style={{ width: 2, height: 64, backgroundColor: "#e1e8f0" }} />
          <span style={{ fontSize: 36, margin: "16px 0" }}>vs</span>
          <div style={{ width: 2, height: 64, backgroundColor: "#e1e8f0" }} />
        </div>
        <ModelLabel slug={models[1]} />
      </div>
      <div style={{
        display: "flex", justifyContent: "center", fontSize: 40,
        borderTop: "2px solid #e1e8f0", paddingTop: 28, color: "#344c69",
      }}>
        {topic}
      </div>
    </div>
  );
}
