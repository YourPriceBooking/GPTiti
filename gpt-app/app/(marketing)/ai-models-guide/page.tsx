import AIModelGuide from "@/components/AIModelGuide/AIModelGuide";
import { buildMetadata } from "@/lib/metadata";

export const metadata = buildMetadata(
  "AI Models Guide: Compare 9 Chat Models by Task and Cost | GPTiti",
  "Compare nine GPTiti chat models for coding, writing, analysis and quick replies. Explore their strengths, limitations, example prompts and request costs in TITI.",
  "/ai-models-guide",
);

export default function AiModelsGuidePage() {
  return <AIModelGuide />;
}
