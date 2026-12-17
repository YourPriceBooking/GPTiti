"use client";

import { requestCostLabel } from "@/config/modelPricing.config";
import { useChatCatalog } from "@/hooks/useChatCatalog";

export default function GuideCost({ modelId }: { modelId: string }) {
  const { ids, status } = useChatCatalog();
  if (status === "loading") return "Loading…";
  if (status === "error") return "Estimate unavailable";
  if (!ids.includes(modelId)) return "Model unavailable";
  return requestCostLabel(modelId);
}
