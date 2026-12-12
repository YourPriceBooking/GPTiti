import AIModelGuide from "@/components/AIModelGuide/AIModelGuide";
import { modelGuides } from "@/components/AIModelGuide/modelGuides";
import { buildMetadata } from "@/lib/metadata";

export const metadata = buildMetadata(
  `Compare ${modelGuides.size} AI Chat Models by Task and Cost | GPTiti`,
  "Compare GPT-6.3 Astra and other GPTiti models for coding, design, research and writing. Explore trade-offs, example prompts and request costs in TITI.",
  "/ai-models-guide",
);

export default function AiModelsGuidePage() {
  return <AIModelGuide />;
}
