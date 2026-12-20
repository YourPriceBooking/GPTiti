import { REASONING_EFFORTS, readReasoningEffort, type ReasoningEffort } from "../lib/chat/reasoning";

// Display metadata only. Sending uses the exact API modelId, never a label or a preview ID.
export type DiscoveryGroup = "Chat" | "Images" | "Realtime" | "Voice to text" | "Custom";
export type ModelCard = {
  id: string; name: string; group: DiscoveryGroup; icon: string; accent: string;
  subtitle: string; detail: string; demoTokens?: number; guide?: string; showPickerSubtitle?: boolean;
};
export const discoveryGroups: DiscoveryGroup[] = ["Chat", "Images", "Realtime", "Voice to text", "Custom"];
export const modelCards: ModelCard[] = [
  { id: "gpt-6.3-astra", name: "GPT-6.3 Astra", group: "Chat", icon: "astra", accent: "#4938D6", subtitle: "Coding & UI design", showPickerSubtitle: true, detail: "Turn a mockup into responsive code or trace a bug across services. For a small edit, GPT-5.4 Mini is usually enough.", guide: "gpt-6-3-astra" },
  { id: "gpt-6.2-astra", name: "GPT-6.2 Astra", group: "Chat", icon: "astra", accent: "#70539A", subtitle: "Deep work", detail: "Weigh conflicting evidence or compare complex designs. For a quick answer, a lighter model is usually enough.", guide: "gpt-6-2-astra" },
  { id: "gpt-6-astra", name: "GPT-6 Astra", group: "Chat", icon: "astra", accent: "#9A3966", subtitle: "Problem solving", detail: "Work through a difficult problem step by step and check the assumptions behind each answer. For longer projects with changing requirements, choose 6.2 Astra.", guide: "gpt-6-astra" },
  { id: "gpt-5.5", name: "GPT-5.5", group: "Chat", icon: "base", accent: "#325E94", subtitle: "Advanced coding", detail: "Trace a stubborn bug across several files or plan a large refactor. For a small, isolated fix, Mini is usually enough.", guide: "gpt-5-5" },
  { id: "gpt-5.4", name: "GPT-5.4", group: "Chat", icon: "base", accent: "#46803B", subtitle: "Complex tasks", detail: "Check spreadsheet formulas and turn the results into a clear report. For debugging across a large codebase, GPT-5.5 is stronger.", guide: "gpt-5-4" },
  { id: "gpt-6.2-sol", name: "GPT-6.2 Sol", group: "Chat", icon: "sol", accent: "#9B5717", subtitle: "Everyday work", detail: "A versatile pick for drafting a report, planning a project, or fixing a bug. Choose Astra when the task calls for deeper analysis.", guide: "gpt-6-2-sol" },
  { id: "gpt-6.1-sol", name: "GPT-6.1 Sol", group: "Chat", icon: "sol", accent: "#AB5140", subtitle: "Writing help", detail: "Make sense of technical documents, draft a brief, or review code. For work that needs several rounds of testing and revision, choose 6.2 Sol.", guide: "gpt-6-1-sol" },
  { id: "gpt-6.1-terra", name: "GPT-6.1 Terra", group: "Chat", icon: "terra", accent: "#815C4C", subtitle: "Document editing", detail: "Quickly explain a chart or screenshot and put its main points into clear prose. Choose Astra for a deeper analysis of the underlying data.", guide: "gpt-6-1-terra" },
  { id: "gpt-5.4-mini", name: "GPT-5.4 Mini", group: "Chat", icon: "mini", accent: "#307266", subtitle: "Quick tasks", detail: "Get a quick summary, polish a paragraph, or fix a small piece of code. Best when the task has a clear, narrow scope.", guide: "gpt-5-4-mini" },
  { id: "gpt-6-luna", name: "GPT-6 Luna", group: "Chat", icon: "luna", accent: "#197B91", subtitle: "Quick replies", detail: "An economical choice for short translations, rephrasing, or extracting names and dates. Works best when you can specify exactly what you want back.", guide: "gpt-6-luna" },
  { id: "preview-image", name: "Image model", group: "Images", icon: "images", accent: "#93465C", subtitle: "Image creation", detail: "A planned mode for creating an image from a description.", demoTokens: 1500 },
  { id: "preview-realtime", name: "Realtime model", group: "Realtime", icon: "realtime", accent: "#476C90", subtitle: "Live conversation", detail: "A planned mode for live two-way voice conversations.", demoTokens: 900 },
  { id: "dictation", name: "Whisper", group: "Voice to text", icon: "voice", accent: "#346D7D", subtitle: "Voice dictation", detail: "Dictate into your draft and review it before sending. Your chat model stays selected." },
  ...["#675482", "#805D30", "#456777"].map((accent, i): ModelCard => ({
    id: `preview-custom-${i + 1}`, name: `Custom model ${i + 1}`, group: "Custom", icon: "custom", accent,
    subtitle: "Specialized assistant", detail: "Reserved for a future task-specific assistant.", demoTokens: [400, 550, 700][i],
  })),
];
export const findModelCard = (id: string) => modelCards.find(card => card.id === id);

export type ModelOptions = {
  reasoningEfforts: readonly ReasoningEffort[];
  defaultReasoningEffort: ReasoningEffort;
};

function readModelOptions(row: Record<string, unknown>): ModelOptions | undefined {
  if (row.enabled !== true || !Array.isArray(row.reasoningEfforts)) return;
  const supported = new Set(row.reasoningEfforts);
  const reasoningEfforts = REASONING_EFFORTS.filter(level => supported.has(level));
  const defaultReasoningEffort = readReasoningEffort(row.defaultReasoningEffort);
  if (!defaultReasoningEffort || !reasoningEfforts.includes(defaultReasoningEffort)) return;
  return { reasoningEfforts, defaultReasoningEffort };
}

export function readChatCatalog(payload: unknown) {
  if (!payload || typeof payload !== "object" || !("success" in payload) || payload.success !== true ||
      !("chatModels" in payload) || !Array.isArray(payload.chatModels)) throw new Error("Invalid chat catalog");

  const modelSwitchEnabled = "modelSwitchEnabled" in payload && payload.modelSwitchEnabled === true;
  const options: Record<string, ModelOptions> = Object.create(null);
  const chat: ModelCard[] = [];
  for (const card of modelCards) {
    if (card.group !== "Chat") continue;
    const rows = payload.chatModels.filter(row => row?.modelId === card.id);
    if (!rows.some(row => row.enabled === true)) continue;

    // Keep a broken enabled card visible for retry, but never allow it to supply a pair.
    chat.push(card);
    if (!modelSwitchEnabled) continue;
    const variants = rows.map(readModelOptions);
    const first = variants[0];
    if (first && variants.every(other =>
      other?.defaultReasoningEffort === first.defaultReasoningEffort &&
      other.reasoningEfforts.join() === first.reasoningEfforts.join()
    )) options[card.id] = first;
  }
  return { ids: chat.map(card => card.id), chat, modelSwitchEnabled, options };
}

export function enabledChatIds(payload: unknown): string[] {
  return readChatCatalog(payload).ids;
}
