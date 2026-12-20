import type { ReasoningEffort } from "../../lib/chat/reasoning";

// Acceptance matrix only. The browser gets both the choices and the default from the server.
const all: ReasoningEffort[] = ["none", "low", "medium", "high", "xhigh", "max"];
const withoutNone = all.slice(1);
const withoutMax = all.slice(0, -1);
const card = (modelId: string, label: string, reasoningEfforts: ReasoningEffort[], defaultReasoningEffort: ReasoningEffort) =>
  ({ modelId, label, enabled: true, reasoningEfforts: [...reasoningEfforts], defaultReasoningEffort });

export const modelSwitchCatalog = {
  success: true,
  modelSwitchEnabled: true,
  chatModels: [
    card("gpt-6.3-astra", "GPT-6.3 Astra", withoutNone, "low"),
    card("gpt-6.2-astra", "GPT-6.2 Astra", withoutNone, "medium"),
    card("gpt-6-astra", "GPT-6 Astra", withoutNone, "medium"),
    card("gpt-6.2-sol", "GPT-6.2 Sol", withoutNone, "medium"),
    card("gpt-6.1-sol", "GPT-6.1 Sol", withoutNone, "medium"),
    card("gpt-6.1-terra", "GPT-6.1 Terra", all, "low"),
    card("gpt-6-luna", "GPT-6 Luna", all, "none"),
    card("gpt-5.5", "GPT-5.5", withoutMax, "medium"),
    card("gpt-5.4", "GPT-5.4", withoutMax, "none"),
    card("gpt-5.4-mini", "GPT-5.4 Mini", withoutMax, "none"),
  ],
};
