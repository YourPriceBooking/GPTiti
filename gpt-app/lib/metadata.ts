import type { Metadata } from "next";

import { blockIndexing, frontendUrl } from "../config/publicSite.json";

export function buildMetadata(title: string, description: string, path?: string): Metadata {
  const canonical = path ? `${frontendUrl}${path}` : undefined;
  return {
    metadataBase: new URL(frontendUrl),
    title,
    description,
    ...(blockIndexing ? { robots: { index: false, follow: false, noimageindex: true } } : {}),
    alternates: canonical ? { canonical } : undefined,
    openGraph: {
      title,
      description,
      siteName: "GPTiTi",
      type: "website",
      url: canonical ?? frontendUrl,
    },
    twitter: {
      card: "summary",
      title,
      description,
    },
  };
}
