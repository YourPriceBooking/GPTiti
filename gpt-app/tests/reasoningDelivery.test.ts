import assert from "node:assert/strict";
import { test } from "node:test";
import { isSamePendingRequest, selectPendingTurnRetryAction } from "../lib/chat/chatDelivery";
import {
  createClientMessageId, makeChatCancelEnvelope, makeChatRetryEnvelope, makeChatSendEnvelope,
  makeChatStatusEnvelope, readChatEndEvent, readChatSendAck, readChatStatusAck, readChatTurnSnapshot,
} from "../lib/chat/chatProtocol";
import { encodePreparationDraft, readPreparationDraft } from "../lib/files/preparationDraft";
import type { PendingChatTurn } from "../types/types";
import { modelSwitchCatalog } from "./fixtures/modelSwitch";

const conversationId = "507f1f77bcf86cd799439011";
const clientMessageId = "92d2f515-bbd7-43de-8f90-7c9a2ca4ce31";
const turnId = "b3353ae3-734e-4e08-8489-1cffce202db2";
const createdAt = "2026-12-20T00:00:00Z";
const request = { conversationId, clientMessageId, modelId: "gpt-5.4-mini", message: "L-17", files: [] };
const identity = { conversationId, clientMessageId, turnId, attempt: 1 };
const snapshot = {
  ...identity, status: "processing", lastSeq: 0, partialContent: "",
  assistantMessage: null, billing: null, error: null, createdAt, updatedAt: createdAt,
};
const assistant = {
  id: "answer", role: "assistant", content: "OK", tokens: 10, turnId,
  modelId: request.modelId, createdAt, updatedAt: createdAt,
};
const billing = { appTokensSpent: 30, totalTokens: 60, balance: 900 };

test("all 52 supported pairs round-trip through V2 send, accepted and duplicate ACKs, status and end", () => {
  const pairs = new Set<string>();
  const ids = new Set<string>();
  for (const card of modelSwitchCatalog.chatModels) {
    for (const reasoningEffort of card.reasoningEfforts) {
      const modelId = card.modelId;
      const clientMessageId = createClientMessageId();
      const payload = { ...request, clientMessageId, modelId, reasoningEffort };
      const input = {
        ...card, ...payload, price: 700, providerConfig: { modelId: "other" }, effortVersion: 1,
        apiFormat: "responses", reasoning: { effort: "low" }, max_output_tokens: 42,
      };
      const send = makeChatSendEnvelope(input);
      assert.deepEqual(send, { protocolVersion: 2, type: "request", event: "chat:send", payload });
      pairs.add(modelId + ":" + reasoningEffort);
      ids.add(send.payload.clientMessageId);

      const turn = { ...snapshot, clientMessageId, modelId, reasoningEffort };
      for (const disposition of ["accepted", "duplicate"]) {
        const ack = readChatSendAck({ protocolVersion: 2, ok: true, turn, disposition });
        assert.ok(ack?.ok);
        assert.equal(ack.turn.modelId, modelId);
        assert.equal(ack.turn.reasoningEffort, reasoningEffort);
      }
      const assistantMessage = { ...assistant, modelId, reasoningEffort };
      const status = readChatStatusAck({
        protocolVersion: 2, ok: true, turn: { ...turn, status: "completed", assistantMessage, billing },
      });
      assert.ok(status?.ok);
      assert.equal(status.turn.modelId, modelId);
      assert.equal(status.turn.reasoningEffort, reasoningEffort);
      const end = readChatEndEvent({
        ...identity, clientMessageId, protocolVersion: 2, event: "chat:end", type: "completed",
        payload: { assistantMessage, billing },
      });
      assert.equal(end?.payload.assistantMessage.modelId, modelId);
      assert.equal(end?.payload.assistantMessage.reasoningEffort, reasoningEffort);
      assert.deepEqual(status.turn.assistantMessage, end?.payload.assistantMessage);
    }
  }
  assert.equal(pairs.size, 52);
  assert.equal(ids.size, 52);
  assert.ok(pairs.has("gpt-5.4-mini:none") && pairs.has("gpt-6.3-astra:max"));
  assert.ok(!pairs.has("gpt-5.5:max") && !pairs.has("gpt-6.3-astra:none"));
});

test("legacy sends, history and turn-only control events never acquire a default effort", () => {
  const { payload } = makeChatSendEnvelope({ ...request, reasoningEffort: undefined });
  assert.deepEqual(payload, request);
  assert.equal(Object.hasOwn(payload, "reasoningEffort"), false);
  for (const make of [makeChatRetryEnvelope, makeChatStatusEnvelope, makeChatCancelEnvelope]) {
    assert.deepEqual(make(turnId).payload, { turnId });
  }
  for (const extras of [{}, { reasoningEffort: "unknown" }, { reasoningEffort: null }]) {
    const result = readChatTurnSnapshot({
      ...snapshot, ...extras, assistantMessage: { ...assistant, ...extras }, billing, status: "completed",
    });
    assert.ok(result?.assistantMessage);
    assert.equal(Object.hasOwn(result, "reasoningEffort"), false);
    assert.equal(Object.hasOwn(result.assistantMessage, "reasoningEffort"), false);
    assert.equal(result.assistantMessage.modelId, request.modelId);
  }
  const wrongTurn = { ...assistant, turnId: clientMessageId };
  assert.equal(readChatTurnSnapshot({ ...snapshot, assistantMessage: wrongTurn }), null);
});

test("unknown delivery matches only the original selection, including absence vs explicit none", () => {
  const turn: PendingChatTurn = {
    ...request, turnId: null, status: "delivery_unknown", localFileFingerprints: [],
    lastAppliedSeq: 0, partialContent: "", attempt: 1, retryable: false, createdAt,
  };
  const active = { ...turn, reasoningEffort: "none" as const };
  assert.ok(isSamePendingRequest(turn, turn));
  assert.ok(isSamePendingRequest(active, active));
  assert.ok(!isSamePendingRequest(turn, active));
  assert.ok(!isSamePendingRequest(active, turn));
  assert.ok(!isSamePendingRequest(active, { ...active, reasoningEffort: "high" }));
  assert.ok(!isSamePendingRequest(active, { ...active, modelId: "gpt-6-luna" }));
  for (const original of [turn, active]) {
    const restored: PendingChatTurn = JSON.parse(JSON.stringify(original));
    assert.equal(selectPendingTurnRetryAction(restored), "resend");
    assert.deepEqual(makeChatSendEnvelope(restored), makeChatSendEnvelope(original));
    assert.equal(selectPendingTurnRetryAction({ ...restored, turnId }), "status");
  }
});

test("file preparation restores the immutable pair or legacy omission and refuses corrupted effort", () => {
  const draft = {
    clientMessageId, conversationId, owner: "user", modelId: request.modelId,
    text: request.message, createdAt: Date.now(),
    files: [{ fileId: "a".repeat(24), mimetype: "application/pdf", size: 50, originalName: "a.pdf", url: "", expiresAt: null }],
  };
  for (const choice of [{}, { reasoningEffort: "none" }, { modelId: "gpt-6.3-astra", reasoningEffort: "max" }] as const) {
    const saved = { ...draft, ...choice };
    const input = { ...saved, providerConfig: { effort: "medium" } };
    const restored = readPreparationDraft(encodePreparationDraft(input), draft.owner);
    assert.deepEqual(restored, saved);
  }
  for (const reasoningEffort of ["", "unknown", null, 1, false]) {
    assert.equal(readPreparationDraft(JSON.stringify({ ...draft, reasoningEffort }), draft.owner), null);
    const damaged = JSON.parse(JSON.stringify({ ...request, reasoningEffort }));
    assert.throws(() => makeChatSendEnvelope(damaged), TypeError);
  }
});

test("V2 switch errors stay explicit rejections with their own messages", () => {
  for (const code of ["UNSUPPORTED_REASONING_EFFORT", "MODEL_SWITCH_DISABLED", "MODEL_NOT_AVAILABLE", "IDEMPOTENCY_CONFLICT", "INVALID_ENVELOPE"]) {
    const ack = {
      protocolVersion: 2, ok: false,
      error: { code, message: "Review the selection.", retryable: false },
    };
    assert.deepEqual(readChatSendAck(ack), ack);
    assert.deepEqual(readChatStatusAck(ack), ack);
  }
});
