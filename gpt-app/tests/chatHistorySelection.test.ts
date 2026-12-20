import assert from "node:assert/strict";
import { test } from "node:test";
import {
  confirmedSelection,
  historySelection,
  matchesHistoryTurn,
  mergeServerMessages,
  messagesCorrelate,
} from "../lib/chat/chatState";
import type { Message, PendingChatTurn } from "../types/types";

const original = { modelId: "gpt-6.3-astra", reasoningEffort: "max" } as const;
const accepted = { modelId: "gpt-5.4-mini", reasoningEffort: "none" } as const;
const assistant: Message = {
  role: "assistant", id: "reply", content: "answer", turnId: "turn", clientMessageId: "client",
};

test("history keeps explicitly confirmed none, even if ACK and status arrive before chat:end", () => {
  const ack = confirmedSelection(accepted);
  const status = confirmedSelection({ modelId: accepted.modelId }, ack);
  assert.deepEqual(confirmedSelection({ modelId: accepted.modelId }, status), accepted);
  assert.deepEqual(confirmedSelection(original, status), original);
  assert.deepEqual(confirmedSelection({ modelId: "other" }, ack), { modelId: "other" });
  assert.deepEqual(ack, accepted);
});

test("legacy and malformed metadata do not invent an effort or hide a retired model", () => {
  for (const reasoningEffort of [undefined, null, "", "Medium", "bogus", false, 1]) {
    const old = confirmedSelection({ modelId: "retired", reasoningEffort });
    assert.deepEqual(old, { modelId: "retired" });
    assert.equal(Object.hasOwn(old!, "reasoningEffort"), false);
  }
  assert.equal(confirmedSelection({ modelId: " ", reasoningEffort: "low" }), undefined);
  assert.equal(confirmedSelection({ reasoningEffort: "max" }), undefined);
});

test("conversation pair wins over late history and a legacy list uses the last reliable message", () => {
  const messages: Message[] = [{ ...assistant, ...original }, { ...assistant, ...accepted }, assistant];
  assert.deepEqual(historySelection(original, messages), original);
  assert.deepEqual(historySelection({}, messages), accepted);
  assert.deepEqual(historySelection({ modelId: "legacy" }, messages), accepted);
  assert.deepEqual(historySelection({ modelId: "legacy" }, []), { modelId: "legacy" });
  assert.equal(historySelection({}, []), undefined);
});

test("history merging preserves a confirmed label without inheriting an optimistic one", () => {
  const pending = { ...assistant, id: "client-assistant:client", ...original };
  const server = { ...assistant, ...accepted };
  assert.deepEqual(mergeServerMessages<Message>([pending], [server]), [server]);
  assert.deepEqual(mergeServerMessages<Message>([pending], [assistant]), [assistant]);
  assert.deepEqual(mergeServerMessages<Message>([server], [assistant]), [server]);
  const changed = { ...assistant, modelId: "other" };
  assert.deepEqual(mergeServerMessages<Message>([server], [changed]), [changed]);
});

test("an answer recovered before its user record stays after the original prompt", () => {
  const prompt: Message = { role: "user", content: "hi", clientMessageId: "client" };
  const pending = { ...assistant, id: "client-assistant:client", ...original };
  const server = { ...assistant, ...accepted };
  assert.deepEqual(mergeServerMessages<Message>([prompt, pending], [server]), [prompt, server]);
});

test("recovery only matches the accepted turn and ignores earlier attempts", () => {
  const turn: PendingChatTurn = {
    clientMessageId: "client", turnId: "turn", conversationId: "chat", ...original,
    message: "hello", files: [], localFileFingerprints: [], status: "syncing", attempt: 2,
    lastAppliedSeq: 0, partialContent: "", retryable: false, createdAt: "2026-12-12T10:05:00Z",
  };
  assert.ok(matchesHistoryTurn({ ...assistant, attempt: 2 }, turn));
  assert.ok(matchesHistoryTurn(assistant, { ...turn, turnId: null }));
  assert.ok(!matchesHistoryTurn({ ...assistant, attempt: 1 }, turn));
  assert.ok(!matchesHistoryTurn({ ...assistant, turnId: "other" }, turn));
  assert.ok(!matchesHistoryTurn({ ...assistant, clientMessageId: "other" }, turn));
  assert.ok(!messagesCorrelate(assistant, { ...assistant, turnId: "other" }));
});
