import { modelGuides } from "./modelGuides";
import lunaMini from "./comparisons/lunaMini";
import astraVersions from "./comparisons/astraVersions";
import astraSol from "./comparisons/astraSol";
import astra55 from "./comparisons/astra55";
import mini54 from "./comparisons/mini54";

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
  examples: { title: string; prompt: string; expected: string; code?: string; check: string }[];
  faq: { question: string; answer: string }[];
};

const articles = [lunaMini, astraVersions, astraSol, astra55, mini54];

export const comparisons = new Map<string, Comparison>(
  articles.map(article => [`compare-${article.models.join("-vs-")}`, article]),
);

export const comparisonDate = "2026-12-17";

export function comparisonName(article: Comparison) {
  return article.models.map(slug => modelGuides.get(slug)!.name).join(" vs ");
}

export function comparisonsFor(modelSlug: string) {
  return [...comparisons].filter(([, article]) => article.models.includes(modelSlug));
}
