import { ModelLabel, PreviewHeader } from "./ComparisonPreview";
import type { TaskGuide } from "./tasks/types";

export default function TaskPreview({ headline, picks }: Pick<TaskGuide, "headline" | "picks">) {
  const splitAt = headline.includes(" for ") ? headline.indexOf(" for ") + 4 : headline.indexOf(" ");
  const prefix = splitAt > 0 ? headline.slice(0, splitAt) : "";
  const subject = headline.slice(splitAt + 1);
  return (
    <div style={{
      display: "flex", flexDirection: "column", width: "100%", height: "100%",
      padding: "52px 70px", color: "#10203d", backgroundColor: "#ffffff",
    }}>
      <PreviewHeader />
      <div style={{
        display: "flex", flex: 1, flexDirection: "column", alignItems: "center",
        justifyContent: "center", fontWeight: 700,
      }}>
        <span style={{ fontSize: 64, letterSpacing: -2 }}>{prefix}</span>
        <span style={{ color: "#245cc4", fontSize: subject.length > 20 ? 78 : 96, letterSpacing: -3 }}>
          {subject}
        </span>
      </div>
      <div style={{ display: "flex", justifyContent: "space-around", borderTop: "2px solid #e1e8f0", paddingTop: 38 }}>
        {picks.map(({ model }) => <ModelLabel key={model} slug={model} compact />)}
      </div>
    </div>
  );
}
