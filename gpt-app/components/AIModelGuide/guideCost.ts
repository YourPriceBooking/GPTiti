import { findModelCard } from "@/config/modelDiscovery";
import { getModelGroupAndItem } from "@/functions/getModelGroupAndItem";

export function guideCostLabel(modelId: string): string {
  const card = findModelCard(modelId);
  if (!card || card.demoTokens !== undefined) return "Demo";

  const estimate = getModelGroupAndItem(modelId)?.model.tokens;
  return estimate === undefined ? "Demo" : `≈ ${estimate.toLocaleString("en-US")} TITI`;
}
