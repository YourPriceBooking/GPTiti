import type { Metadata } from "next";

import { frontendUrl } from "@/config/publicSite.json";

export function buildMetadata(title: string, description: string, path?: string): Metadata {
  const canonical = path ? `${frontendUrl}${path}` : undefined;
  return {
    metadataBase: new URL(frontendUrl),
    title,
    description,
    alternates: canonical ? { canonical } : undefined,
    openGraph: {
      title,
      description,
      siteName: "GPTiti",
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
