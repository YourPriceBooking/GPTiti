import { DEFAULT_MODEL } from "../../config/models.config";
import type { ChatCatalog } from "./chatCatalog";
import type { ReasoningEffort } from "./reasoning";

export type ChatChoice = { modelId: string; reasoningEffort?: ReasoningEffort };
export type ActiveChoice = Required<ChatChoice>;
export type DraftChoices = {
  manual?: ActiveChoice;
  legacyModelId?: string;
  levels: Partial<Record<string, ReasoningEffort>>;
};

export function supportsChoice(catalog: ChatCatalog, choice: ChatChoice): choice is ActiveChoice {
  return catalog.modelSwitchEnabled && choice.reasoningEffort !== undefined &&
    !!catalog.options[choice.modelId]?.reasoningEfforts.includes(choice.reasoningEffort);
}

// A remembered level belongs only to this model. A deliberate re-selection can
// accept a new default, but a catalog refresh cannot silently replace a draft.
export function chooseChatModel(
  catalog: ChatCatalog, modelId: string, draft?: DraftChoices, confirmed?: ChatChoice,
): ActiveChoice | undefined {
  const option = catalog.options[modelId];
  if (!catalog.modelSwitchEnabled || !option) return;
  const previous = draft?.levels[modelId] ??
    (confirmed?.modelId === modelId ? confirmed.reasoningEffort : undefined);
  return {
    modelId,
    reasoningEffort: previous && option.reasoningEfforts.includes(previous)
      ? previous : option.defaultReasoningEffort,
  };
}

// A project composer creates a new conversation even if a previous chat is
// still active behind it. Only an explicit choice in this editor can override
// the start model. The catalog supplies its current default effort.
export function resolveComposerChoice(
  catalog: ChatCatalog,
  chat: Partial<ChatChoice> | undefined,
  projectId: string | null | undefined,
  draft?: DraftChoices,
): ChatChoice {
  const base = projectId ? undefined : chat;
  const modelId = draft?.legacyModelId ?? base?.modelId ?? DEFAULT_MODEL;
  const reasoningEffort = !draft?.legacyModelId && base?.modelId ? base.reasoningEffort : undefined;
  return resolveChatChoice(catalog, { modelId, reasoningEffort }, draft);
}

export function resolveChatChoice(
  catalog: ChatCatalog, confirmed: ChatChoice, draft?: DraftChoices,
): ChatChoice {
  if (!catalog.modelSwitchEnabled) return { modelId: confirmed.modelId };
  if (draft?.manual) return draft.manual;
  if (confirmed.reasoningEffort) return confirmed;
  return chooseChatModel(catalog, confirmed.modelId, draft) ?? confirmed;
}

export function rememberChoice(
  previous: DraftChoices | undefined, current: ChatChoice, manual: ActiveChoice,
): DraftChoices {
  const levels = { ...previous?.levels };
  if (current.reasoningEffort) levels[current.modelId] = current.reasoningEffort;
  levels[manual.modelId] = manual.reasoningEffort;
  return { manual, levels };
}

// Capture before creating a conversation or preparing any file. A transition
// while checking a stale selection must never turn the click into a legacy send.
export async function checkNewRequest(
  catalog: ChatCatalog, choice: ChatChoice, rollback: boolean,
  ensureFresh: () => Promise<ChatCatalog>,
): Promise<ChatChoice | undefined> {
  if (rollback) return;
  const { modelId, reasoningEffort } = choice;
  if (!catalog.modelSwitchEnabled) return { modelId };
  const fresh = await ensureFresh();
  if (fresh.status !== "ready" || !supportsChoice(fresh, choice)) return;
  return { modelId, reasoningEffort };
}

export function continuationChoice(source: ChatChoice, enabled: boolean): ChatChoice {
  const { modelId, reasoningEffort } = source;
  return enabled && reasoningEffort ? { modelId, reasoningEffort } : { modelId };
}
