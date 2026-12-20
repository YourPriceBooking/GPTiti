import type { Message, PendingChatTurn } from "../../types/types";
import { readReasoningEffort, type ReasoningEffort } from "./reasoning";

type Selection = { modelId: string; reasoningEffort?: ReasoningEffort };
type ServerSelection = { modelId?: unknown; reasoningEffort?: unknown };

// Never infer an old message's effort from the draft, a default or a different
// model. A prior server acknowledgement for this same turn is a safe fallback.
export function confirmedSelection(
  source: ServerSelection | null | undefined,
  prior?: Selection,
): Selection | undefined {
  const modelId = typeof source?.modelId === "string" ? source.modelId.trim() : "";
  if (!modelId) return prior;
  const effort = readReasoningEffort(source?.reasoningEffort) ??
    (prior?.modelId === modelId ? prior.reasoningEffort : undefined);
  return effort ? { modelId, reasoningEffort: effort } : { modelId };
}

// Only use server history here. Optimistic placeholders are also present in
// the merged list, but cannot confirm a selection.
export function historySelection(chat: ServerSelection, history: readonly Message[]) {
  const current = confirmedSelection(chat);
  if (current?.reasoningEffort) return current;
  for (let i = history.length - 1; i >= 0; i--) {
    const selection = confirmedSelection(history[i]);
    if (selection) return selection;
  }
  return current;
}

export function matchesHistoryTurn(message: Message, turn: PendingChatTurn) {
  if (message.attempt != null && message.attempt < turn.attempt) return false;
  if (message.clientMessageId && message.clientMessageId !== turn.clientMessageId) return false;
  if (message.turnId && turn.turnId) return message.turnId === turn.turnId;
  return message.clientMessageId === turn.clientMessageId;
}

export type CorrelatedMessage = {
  id?: string;
  role: "user" | "assistant";
  content: string;
  clientMessageId?: string;
  turnId?: string;
  modelId?: string;
  reasoningEffort?: ReasoningEffort;
};

export const messagesCorrelate = (
  left: CorrelatedMessage,
  right: CorrelatedMessage,
): boolean => {
  if (left.role !== right.role) return false;
  if (left.turnId && right.turnId && left.turnId !== right.turnId) return false;
  if (left.id && right.id && left.id === right.id) return true;
  if (
    left.role === "user" &&
    left.clientMessageId &&
    right.clientMessageId === left.clientMessageId
  ) {
    return true;
  }
  if (left.role === "assistant" && left.turnId && right.turnId === left.turnId) {
    return true;
  }
  return Boolean(
    left.role === "assistant" &&
      left.clientMessageId &&
      right.clientMessageId === left.clientMessageId,
  );
};

export const upsertCorrelatedMessage = <T extends CorrelatedMessage>(
  messages: readonly T[],
  incoming: T,
): T[] => {
  const index = messages.findIndex((message) =>
    messagesCorrelate(message, incoming),
  );
  if (index < 0) return [...messages, incoming];
  return messages.map((message, messageIndex) =>
    messageIndex === index ? ({ ...message, ...incoming } as T) : message,
  );
};

export const removeCorrelatedTurnMessages = <T extends CorrelatedMessage>(
  messages: readonly T[],
  clientMessageId: string,
): T[] =>
  messages.filter((message) => message.clientMessageId !== clientMessageId);

export const mergeServerMessages = <T extends CorrelatedMessage>(
  localMessages: readonly T[],
  serverMessages: readonly T[],
): T[] => {
  const matchedLocalIndexes = new Set<number>();
  const mergedServer = serverMessages.map((serverMessage) => {
    const localIndex = localMessages.findIndex(
      (localMessage, index) =>
        !matchedLocalIndexes.has(index) &&
        messagesCorrelate(localMessage, serverMessage),
    );
    if (localIndex < 0) return serverMessage;
    matchedLocalIndexes.add(localIndex);
    const local = localMessages[localIndex];
    const merged = { ...local, ...serverMessage } as T;
    if (serverMessage.role === "assistant") {
      // A placeholder describes a request, not necessarily the accepted turn.
      const prior = local.id?.startsWith("client-assistant:")
        ? undefined
        : confirmedSelection(local);
      const actual = confirmedSelection(serverMessage, prior);
      delete merged.modelId;
      delete merged.reasoningEffort;
      Object.assign(merged, actual);
    }
    return merged;
  });
  const localOnly: T[] = [];
  localMessages.forEach((message, index) => {
    if (matchedLocalIndexes.has(index)) return;
    // A recovered answer can arrive before its user record. Keep the prompt
    // before that answer instead of appending it as another pending request.
    if (message.role === "user" && message.clientMessageId) {
      const reply = mergedServer.findIndex(item =>
        item.role === "assistant" && item.clientMessageId === message.clientMessageId &&
        (!item.turnId || !message.turnId || item.turnId === message.turnId),
      );
      if (reply >= 0) {
        mergedServer.splice(reply, 0, message);
        return;
      }
    }
    localOnly.push(message);
  });
  return [...mergedServer, ...localOnly];
};
