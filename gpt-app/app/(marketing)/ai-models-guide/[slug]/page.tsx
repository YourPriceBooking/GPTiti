import type { ReactNode } from "react";

import { notFound } from "next/navigation";

import AIModelSlugPage from "@/components/AIModelGuide/AIModelSlugPage";
import BestAiModelForChat from "@/components/AIModelGuide/models/BestAiModelForChat";
import CompareGpt55VsGpt54 from "@/components/AIModelGuide/models/CompareGpt55VsGpt54";

import ModelArticle from "@/components/AIModelGuide/ModelArticle";
import { modelGuides } from "@/components/AIModelGuide/modelGuides";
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
      title: "GPT-5.5 vs GPT-5.4 — Which AI Model Should You Choose? | GPTiti",
      desc: "Compare GPT-5.5 vs GPT-5.4 in GPTiti. Learn the difference in quality, reasoning, coding, speed, cost, token usage, best use cases, pros and cons.",
    },
  },
  "best-ai-model-for-chat": {
    title: "Best AI Model for Chat — Which One Should You Use?",
    content: <BestAiModelForChat />,
    meta: {
      title: "Best AI Model for Chat — Compare GPT Models | GPTiti",
      desc: "Find the best AI model for chat. Compare GPT-5.4-mini, GPT-5.4, and GPT-5.5 based on cost, speed, and quality.",
    },
  },
};

export const dynamicParams = false;

export function generateStaticParams() {
  return [...modelGuides.keys(), ...Object.keys(otherGuides)].map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const model = modelGuides.get(slug);
  const data = model ?? (Object.hasOwn(otherGuides, slug) ? otherGuides[slug] : undefined);
  if (!data) notFound();
  const metadata = buildMetadata(data.meta.title, data.meta.desc, `/ai-models-guide/${slug}`);
  if (model) metadata.openGraph = { ...metadata.openGraph, type: "article" };
  if (model?.noindex) {
    metadata.robots = { index: false, follow: true };
  }
  return metadata;
}

export default async function SlugPage({ params }: Props) {
  const { slug } = await params;
  const model = modelGuides.get(slug);
  if (model) return <ModelArticle guide={model} slug={slug} />;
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
