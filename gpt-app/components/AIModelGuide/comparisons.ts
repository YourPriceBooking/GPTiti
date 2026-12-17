import { modelGuides } from "./modelGuides";
import type { TaskGuide } from "./tasks/types";
import lunaMini from "./comparisons/lunaMini";
import astraVersions from "./comparisons/astraVersions";
import astraSol from "./comparisons/astraSol";
import astra55 from "./comparisons/astra55";
import mini54 from "./comparisons/mini54";
import terraMini from "./comparisons/terraMini";
import solAstra from "./comparisons/solAstra";
import solVersions from "./comparisons/solVersions";
import lunaTerra from "./comparisons/lunaTerra";
import astraUpgrade from "./comparisons/astraUpgrade";

export type Comparison = {
  models: [string, string];
  topic: string;
  headline: string;
  meta: { title: string; desc: string };
  answer: string;
  rows: [criterion: string, first: string, second: string][];
  decisions: { title: string; body: string }[];
  evidence: string;
  costNote: string;
  examples: TaskGuide["examples"];
  faq: { question: string; answer: string }[];
};

const topics = [
  { heading: "Everyday writing and planning", articles: [lunaMini, lunaTerra, solVersions] },
  { heading: "Screenshots, documents and analysis", articles: [terraMini, mini54, solAstra] },
  { heading: "Coding, design and Astra upgrades", articles: [astraSol, astra55, astraVersions, astraUpgrade] },
];

const slugFor = (article: Comparison) => `compare-${article.models.join("-vs-")}`;

export const comparisons = new Map<string, Comparison>(
  topics.flatMap(({ articles }) => articles.map(article => [slugFor(article), article] as const)),
);

export const comparisonGroups = topics.map(({ heading, articles }) => ({
  heading,
  links: articles.map(article => ({ slug: slugFor(article), label: article.headline })),
}));

export const comparisonDate = "2026-12-17";

export function comparisonName(article: Comparison) {
  return article.models.map(slug => modelGuides.get(slug)!.name).join(" vs ");
}

export function comparisonsFor(modelSlug: string) {
  return [...comparisons].filter(([, article]) => article.models.includes(modelSlug));
}

export const modelReference = (id: string) => `https://developers.openai.com/api/docs/models/${id}`;

export function comparisonModels(article: Comparison | TaskGuide) {
  return "picks" in article ? article.picks.map(pick => pick.model) : article.models;
}

export function comparisonSources(article: Comparison | TaskGuide) {
  const guides = comparisonModels(article).map(slug => modelGuides.get(slug)!);
  // Some models, including 6.2 Sol and Astra, share one announcement.
  const releases = new Map(guides.map(guide => [guide.release, guide.releaseTitle]));
  return [
    ...Array.from(releases, ([release, label]) => ({ label, url: `https://openai.com/index/${release}/` })),
    ...guides.map(guide => ({ label: guide.name + " model reference", url: modelReference(guide.modelId) })),
    { label: "Choosing a model and reasoning effort", url: "https://developers.openai.com/api/docs/guides/model-selection" },
    ...("extraSources" in article ? article.extraSources ?? [] : []),
  ];
}
