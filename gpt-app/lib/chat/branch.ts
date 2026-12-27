import type { ConversationMessage } from "../../types/api.types";
import type { Chat, Message } from "../../types/types";
import { readComputation } from "../computation/status";
import { readFiles, readFileResult } from "../files/types";
import { readWebSources } from "../web/sources";
import { confirmedSelection } from "./chatState";
import { historyAppTokens } from "./historyBilling";

export const isServerId = (id: unknown): id is string =>
  typeof id === "string" && /^[a-f0-9]{24}$/i.test(id);

// Each environment advertises support independently on conversation list/create.
// Older APIs ignore history cursors and cannot branch a conversation.
export function supportsBranching(chat: Pick<Chat, "id" | "canFork">) {
  return chat.canFork === true && isServerId(chat.id);
}

export function canFork(message: Message): message is Message & { id: string } {
  return message.role === "assistant" && isServerId(message.id) &&
    !message.streaming && !message.error && !message.errorCode &&
    !!(message.content?.trim() || message.attachments?.length || message.fileResult || message.computation);
}

// Use the same decoder for the most recent page, older pages and source links.
export function readHistoryMessage(message: ConversationMessage): Message {
  const inherited = message.inherited === true;
  return {
    id: message._id,
    role: message.role,
    content: message.content,
    inherited,
    forkPoint: inherited && message.forkPoint === true,
    attachments: readFiles(message.attachments),
    fileResult: readFileResult(message.fileResult),
    computation: readComputation(message.computation),
    computationStatus: null,
    webSources: readWebSources(message.webSources),
    images: undefined,
    tokens: inherited ? undefined : historyAppTokens(message),
    ...confirmedSelection(message),
    updatedAt: message.updatedAt ?? message.createdAt,
    clientMessageId: inherited ? undefined : message.clientMessageId ?? undefined,
    turnId: inherited ? undefined : message.turnId ?? undefined,
    attempt: inherited ? undefined : message.attempt ?? undefined,
    streaming: false,
    deliveryStatus: message.role === "user" && !inherited && message.clientMessageId ? "accepted" : undefined,
  };
}

// Pages are chronological and can overlap when returning to a distant answer.
// Keep the live copy of each message and never insert page data into the send path.
export function beforeOverlap(older: Message[], newer: Message[]) {
  const seen = new Set(newer.map(m => m.id));
  const end = older.findIndex(m => seen.has(m.id));
  return end < 0 ? older : older.slice(0, end);
}
