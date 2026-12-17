import type { ReactNode } from "react";

import { notFound } from "next/navigation";

import AIModelSlugPage from "@/components/AIModelGuide/AIModelSlugPage";
import BestAiModelForChat from "@/components/AIModelGuide/models/BestAiModelForChat";
import CompareGpt55VsGpt54 from "@/components/AIModelGuide/models/CompareGpt55VsGpt54";

import ModelArticle from "@/components/AIModelGuide/ModelArticle";
import ComparisonArticle from "@/components/AIModelGuide/ComparisonArticle";
import { comparisons, comparisonDate, comparisonName } from "@/components/AIModelGuide/comparisons";
import { modelGuides } from "@/components/AIModelGuide/modelGuides";
import { taskGuides } from "@/components/AIModelGuide/taskGuides";
import { blockIndexing, frontendUrl } from "@/config/publicSite.json";
import { buildMetadata } from "@/lib/metadata";

type Props = { params: Promise<{ slug: string }> };

type ModelEntry = {
  title: string;
  content: ReactNode;
  meta: { title: string; desc: string };
  model?: string;
};

const otherGuides: Record<string, ModelEntry> = {
  "compare-gpt-5-5-vs-gpt-5-4": {
    title: "GPT-5.5 vs GPT-5.4 — Which AI Model Should You Choose?",
    content: <CompareGpt55VsGpt54 />,
    model: "gpt-5.5",
    meta: {
      title: "GPT-5.5 vs GPT-5.4 — Which AI Model Should You Choose? | GPTiTi",
      desc: "Compare GPT-5.5 and GPT-5.4 for debugging, spreadsheet formulas and reports. See typical request costs in TITI and how to check each model on your own task.",
    },
  },
  "best-ai-model-for-chat": {
    title: "Best AI Model for Chat — Which One Should You Use?",
    content: <BestAiModelForChat />,
    meta: {
      title: "Best AI Model for Chat — Compare GPT Models | GPTiTi",
      desc: "Choose a GPTiTi chat model for a quick reply, a summary or a multi-step plan. Compare GPT-5.4 Mini, GPT-6 Luna and GPT-6.2 Sol by task and typical request cost.",
    },
  },
};

export const dynamicParams = false;

export function generateStaticParams() {
  return [...modelGuides.keys(), ...comparisons.keys(), ...taskGuides.keys(), ...Object.keys(otherGuides)]
    .map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const model = modelGuides.get(slug);
  const comparison = comparisons.get(slug) ?? taskGuides.get(slug);
  const data = model ?? comparison ?? (Object.hasOwn(otherGuides, slug) ? otherGuides[slug] : undefined);
  if (!data) notFound();
  const metadata = buildMetadata(data.meta.title, data.meta.desc, `/ai-models-guide/${slug}`);
  if (model) metadata.openGraph = { ...metadata.openGraph, type: "article" };
  if (comparison) {
    const image = {
      url: `${frontendUrl}/ai-models-guide/${slug}/preview.png`,
      width: 1200, height: 630,
      alt: "picks" in comparison ? comparison.headline : `${comparisonName(comparison)} — ${comparison.topic}`,
    };
    metadata.openGraph = {
      ...metadata.openGraph, type: "article", images: [image], modifiedTime: comparisonDate,
    };
    metadata.twitter = {
      card: "summary_large_image", title: data.meta.title, description: data.meta.desc, images: [image],
    };
    if (!blockIndexing) metadata.robots = { index: true, follow: true, "max-image-preview": "large" };
  }
  if (!blockIndexing && model?.noindex) {
    metadata.robots = { index: false, follow: true };
  }
  return metadata;
}

export default async function SlugPage({ params }: Props) {
  const { slug } = await params;
  const model = modelGuides.get(slug);
  if (model) return <ModelArticle guide={model} slug={slug} />;
  const comparison = comparisons.get(slug) ?? taskGuides.get(slug);
  if (comparison) return <ComparisonArticle article={comparison} slug={slug} />;
  if (!Object.hasOwn(otherGuides, slug)) notFound();
  const data = otherGuides[slug];

  return (
    <AIModelSlugPage
      title={data.title}
      content={data.content}
      model={data.model}
    />
  );
}
