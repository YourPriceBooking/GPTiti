import { ImageResponse } from "next/og";
import { createElement } from "react";
import ComparisonPreview from "@/components/AIModelGuide/ComparisonPreview";
import { comparisons } from "@/components/AIModelGuide/comparisons";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return Array.from(comparisons.keys(), slug => ({ slug }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const comparison = comparisons.get(slug);
  if (!comparison) return new Response(null, { status: 404 });

  const { models, topic } = comparison;
  return new ImageResponse(createElement(ComparisonPreview, { models, topic }), {
    width: 1200,
    height: 630,
  });
}
