import { effortExampleTiti, requestExampleTiti } from "../../config/modelPricing.config";
import type { ChatCatalog } from "./chatCatalog";
import { supportsChoice } from "./modelSelection";
import type { ReasoningEffort } from "./reasoning";

// Horizontal frames in model-icons.webp. Server ordering and availability can change.
export const sidebarModelIcons = [
  "gpt-6.3-astra", "gpt-6.2-astra", "gpt-6-astra", "gpt-5.5", "gpt-5.4",
  "gpt-6.2-sol", "gpt-6.1-sol", "gpt-6.1-terra", "gpt-5.4-mini", "gpt-6-luna",
];

type Selection = {
  modelId: string;
  effort?: ReasoningEffort;
  blocked: boolean;
  rollback: boolean;
  textLength: number;
  imageCount: number;
};

type SidebarEstimate =
  | { kind: "loading" | "unavailable"; amount: null; effort?: undefined }
  | { kind: "example" | "estimate"; amount: number; effort: ReasoningEffort };

export function sidebarEstimate(model: string, catalog: ChatCatalog, selection: Selection): SidebarEstimate {
  if (catalog.status === "loading") return { kind: "loading", amount: null };
  const unavailable = { kind: "unavailable", amount: null } as const;
  const { modelId, blocked, rollback, textLength, imageCount } = selection;
  if (catalog.status !== "ready" || blocked || rollback || !catalog.ids.includes(model)) return unavailable;

  const choice = { modelId, reasoningEffort: selection.effort };
  if (catalog.modelSwitchEnabled && (modelId !== model || !supportsChoice(catalog, choice))) return unavailable;

  // Legacy catalogs have no effort control. Match the composer's Medium assumption
  // for drafts, retaining the catalog's rounded examples for an empty composer.
  const effort = catalog.modelSwitchEnabled ? selection.effort : "medium";
  if (!effort) return unavailable;
  const draft = textLength > 0 || imageCount > 0;
  const amount = !draft && !catalog.modelSwitchEnabled
    ? requestExampleTiti(model)
    : effortExampleTiti(model, effort, textLength, imageCount);
  if (amount === null || !Number.isSafeInteger(amount)) return unavailable;
  return { kind: draft ? "estimate" : "example", amount, effort };
}
