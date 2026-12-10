import type { ReactNode } from "react";

import { notFound } from "next/navigation";

import AIModelSlugPage from "@/components/AIModelGuide/AIModelSlugPage";
import Gpt54 from "@/components/AIModelGuide/models/Gpt54";
import Gpt54Mini from "@/components/AIModelGuide/models/Gpt54Mini";
import BestAiModelForChat from "@/components/AIModelGuide/models/BestAiModelForChat";
import Gpt55 from "@/components/AIModelGuide/models/Gpt55";
import CompareGpt55VsGpt54 from "@/components/AIModelGuide/models/CompareGpt55VsGpt54";

import { buildMetadata } from "@/lib/metadata";

type Props = { params: Promise<{ slug: string }> };

type ModelEntry = {
  title: string;
  content: ReactNode;
  meta: { title: string; desc: string };
  model?: string;
};

type MetadataOnlyEntry = {
  meta: ModelEntry["meta"];
  noindex: boolean;
};

const modelData: Record<string, ModelEntry | MetadataOnlyEntry> = {
  "gpt-6-2-astra": {
    noindex: true,
    meta: {
      title: "GPT-6.2 Astra for Complex Analysis and Decisions | GPTiti",
      desc: "Use GPT-6.2 Astra to explore complex questions, compare competing approaches, and weigh the trade-offs before making a decision.",
    },
  },
  "gpt-6-astra": {
    noindex: true,
    meta: {
      title: "GPT-6 Astra for Step-by-Step Problem Solving | GPTiti",
      desc: "Work through a difficult problem with GPT-6 Astra. Break it into manageable steps, test your assumptions, and check whether the solution fits.",
    },
  },
  "gpt-6-2-sol": {
    noindex: true,
    meta: {
      title: "GPT-6.2 Sol for Everyday Work and Planning | GPTiti",
      desc: "Plan your week, draft a work email, or turn a rough idea into a checklist. GPT-6.2 Sol helps you move everyday tasks forward.",
    },
  },
  "gpt-6-1-sol": {
    noindex: true,
    meta: {
      title: "GPT-6.1 Sol for Writing and Rewriting | GPTiti",
      desc: "Turn an outline into a first draft with GPT-6.1 Sol, then refine the wording, adjust the tone for your audience, and polish the final copy.",
    },
  },
  "gpt-6-1-terra": {
    noindex: true,
    meta: {
      title: "GPT-6.1 Terra for Document Editing | GPTiti",
      desc: "Revise an existing document with GPT-6.1 Terra. Reorganize sections, improve transitions, and make longer passages easier to follow.",
    },
  },
  "gpt-6-luna": {
    noindex: true,
    meta: {
      title: "GPT-6 Luna for Quick Replies and Translation | GPTiti",
      desc: "Use GPT-6 Luna for short conversations, concise replies, and everyday translation. Rephrase a sentence or find a natural way to say it in another language.",
    },
  },
  "gpt-5-5": {
    title: "GPT-5.5 AI Model — Premium Intelligence for Advanced Work",
    content: <Gpt55 />,
    model: "gpt-5.5",
    meta: {
      title: "GPT-5.5 — Premium AI Model for Advanced Work | GPTiti",
      desc: "GPT-5.5 is a premium AI model for advanced reasoning, coding, analysis, writing, and professional work. Learn when to use GPT-5.5, its pros, cons, token cost, and best alternatives.",
    },
  },
  "gpt-5-4": {
    title: "GPT-5.4 AI Model — Maximum Performance",
    content: <Gpt54 />,
    model: "gpt-5.4",
    meta: {
      title: "GPT-5.4 — Most Powerful AI Model for Complex Tasks | GPTiti",
      desc: "GPT-5.4 is the most powerful AI model for coding, content, and complex tasks. Perfect for professionals who need top-level performance and accuracy.",
    },
  },
  "gpt-5-4-mini": {
    title: "GPT-5.4-mini AI Model — Best Balance",
    content: <Gpt54Mini />,
    model: "gpt-5.4-mini",
    meta: {
      title: "GPT-5.4-mini — Best AI Model for Chat, Writing & Coding | GPTiti",
      desc: "GPT-5.4-mini is the best AI model for chat, writing, and coding. It offers the perfect balance of cost and quality. Get ~75 messages with 10,000 tokens.",
    },
  },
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
  return Object.keys(modelData).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const data = modelData[slug];
  if (!data) notFound();
  const metadata = buildMetadata(data.meta.title, data.meta.desc, `/ai-models-guide/${slug}`);
  if ("noindex" in data && data.noindex) {
    metadata.robots = { index: false, follow: true };
  }
  return metadata;
}

export default async function SlugPage({ params }: Props) {
  const { slug } = await params;
  const data = modelData[slug];
  if (!data) notFound();

  if (!("content" in data)) return null;

  return (
    <AIModelSlugPage
      title={data.title}
      content={data.content}
      model={data.model}
    />
  );
}
