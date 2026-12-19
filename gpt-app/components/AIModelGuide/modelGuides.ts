import gpt54 from "./guides/gpt-5-4.json";
import gpt54Mini from "./guides/gpt-5-4-mini.json";
import gpt55 from "./guides/gpt-5-5.json";
import gpt61Sol from "./guides/gpt-6-1-sol.json";
import gpt61Terra from "./guides/gpt-6-1-terra.json";
import gpt62Astra from "./guides/gpt-6-2-astra.json";
import gpt62Sol from "./guides/gpt-6-2-sol.json";
import gpt63Astra from "./guides/gpt-6-3-astra.json";
import gpt6Astra from "./guides/gpt-6-astra.json";
import gpt6Luna from "./guides/gpt-6-luna.json";

type GuidePoint = { heading: string; body: string };

export type ModelGuide = {
  modelId: string;
  name: string;
  noindex?: boolean;
  meta: { title: string; desc: string };
  headline: string;
  lead: string;
  documented: string;
  releaseTitle: string;
  uses: GuidePoint[];
  limits: GuidePoint[];
  steps: string[];
  examples: { title: string; prompt: string; check: string }[];
  related: { slug: string; label: string }[];
};

const articles: ModelGuide[] = [
  gpt63Astra, gpt62Astra, gpt6Astra, gpt55, gpt54, gpt62Sol, gpt61Sol, gpt61Terra, gpt54Mini, gpt6Luna,
];

export const modelGuides = new Map(
  articles.map((guide) => [guide.modelId.replaceAll(".", "-"), guide]),
);

export function modelCitations(guides: ModelGuide[]) {
  // Several models can share the same announcement.
  const titles = new Set(guides.flatMap(guide => [guide.releaseTitle, `${guide.name} model reference`]));
  return Array.from(titles, title => `OpenAI. ${title}`);
}
