import { ImageResponse } from "next/og";
import { createElement } from "react";
import ComparisonPreview from "@/components/AIModelGuide/ComparisonPreview";
import { comparisons } from "@/components/AIModelGuide/comparisons";
import TaskPreview from "@/components/AIModelGuide/TaskPreview";
import { taskGuides } from "@/components/AIModelGuide/taskGuides";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return [...comparisons.keys(), ...taskGuides.keys()].map(slug => ({ slug }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const size = { width: 1200, height: 630 };
  const task = taskGuides.get(slug);
  if (task) return new ImageResponse(createElement(TaskPreview, task), size);

  const comparison = comparisons.get(slug);
  if (!comparison) return new Response(null, { status: 404 });

  const { models, topic } = comparison;
  return new ImageResponse(createElement(ComparisonPreview, { models, topic }), size);
}
