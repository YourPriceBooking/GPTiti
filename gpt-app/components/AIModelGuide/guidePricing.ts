import { findModelCard } from "../../config/modelDiscovery";
import { catalogEffortPrices } from "../../config/modelPricing.config";
import type { ChatCatalog } from "../../lib/chat/chatCatalog";
import { REASONING_EFFORTS, type ReasoningEffort } from "../../lib/chat/reasoning";

// Public catalog for the pre-rendered guides. Live options take precedence once loaded.
// The chat picker always uses its own server-provided options.
const fromLow = REASONING_EFFORTS.filter(level => level !== "none");
const throughExtraHigh = REASONING_EFFORTS.filter(level => level !== "max");
const guideLevels = new Map<string, readonly ReasoningEffort[]>([
  ["gpt-6.3-astra", fromLow],
  ["gpt-6.2-astra", fromLow],
  ["gpt-6-astra", fromLow],
  ["gpt-6.2-sol", fromLow],
  ["gpt-6.1-sol", fromLow],
  ["gpt-6.1-terra", REASONING_EFFORTS],
  ["gpt-6-luna", REASONING_EFFORTS],
  ["gpt-5.5", throughExtraHigh],
  ["gpt-5.4", throughExtraHigh],
  ["gpt-5.4-mini", throughExtraHigh],
]);

export const GUIDE_COST_NOTE =
  "Each estimate uses the same 30-word English prompt and a 300-token reply. " +
  "Higher effort levels allow for more reasoning tokens. Chat history, files and reply length can change the final cost.";

export function guidePrices(id: string, catalog: ChatCatalog) {
  if (catalog.status === "ready" || catalog.lastSuccess > 0) {
    if (!catalog.ids.includes(id)) return [];
    const levels = catalog.modelSwitchEnabled ? catalog.options[id]?.reasoningEfforts : ["medium"] as const;
    return catalogEffortPrices(id, levels ?? []);
  }
  return catalogEffortPrices(id, guideLevels.get(id) ?? []);
}

export function guidePriceTable(ids: readonly string[], catalog: ChatCatalog) {
  const rows = ids.map(id => {
    const card = findModelCard(id)!;
    const amounts = new Map(guidePrices(id, catalog).map(({ effort, amount }) => [effort, amount]));
    return { id, name: card.name, accent: card.accent, amounts };
  });
  const levels = REASONING_EFFORTS.filter(level => rows.some(row => row.amounts.has(level)));
  return { rows, levels };
}
