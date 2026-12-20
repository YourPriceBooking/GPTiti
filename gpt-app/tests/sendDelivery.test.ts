import assert from "node:assert/strict";
import { test } from "node:test";
import type { PendingChatTurn } from "../types/types";
import type { ChatProtocolError, ChatSendEnvelope, ChatTurnSnapshot } from "../lib/chat/chatProtocol";
import {
  catalogRejection, preserveRejectedDraft, rejectionMessage, sendTurnWithRecovery,
} from "../lib/chat/sendDelivery";

const clientMessageId = "24adc624-37f1-4ea9-85d1-41072d543d71";
const turnId = "c483b2ee-411d-46d5-8404-dff89f1dc2eb";
const conversationId = "507f1f77bcf86cd799439011";
const modelId = "gpt-5.4-mini";
const createdAt = "2026-12-20T12:00:00Z";
const turn: PendingChatTurn = {
  clientMessageId, conversationId, modelId, createdAt, turnId: null,
  message: "Continue reading", files: [], localFileFingerprints: [],
  attempt: 1, status: "awaiting_ack", lastAppliedSeq: 0, partialContent: "", retryable: false,
};
const snapshot: ChatTurnSnapshot = {
  turnId, clientMessageId, conversationId, modelId, createdAt, updatedAt: createdAt,
  reasoningEffort: "none", attempt: 1, lastSeq: 0, status: "queued",
  partialContent: "", assistantMessage: null, billing: null, error: null,
};
const duplicate = { ok: true, protocolVersion: 2, disposition: "duplicate", turn: snapshot };

type Reply = (error: Error | null, ack?: unknown) => void;
function harness(emit: (reply: Reply, delivery: number) => void, initial = turn) {
  const sends: ChatSendEnvelope[] = [];
  const late: ChatTurnSnapshot[] = [];
  let current: PendingChatTurn | undefined = initial;
  let accept!: (error?: ChatProtocolError) => void;
  const accepted = new Promise<ChatProtocolError | undefined>(resolve => { accept = resolve; });
  return {
    sends, late, accept,
    change(value?: PendingChatTurn) { current = value; },
    deliver: (wait = async () => {}) => sendTurnWithRecovery({
      turn: initial, current: () => current, accepted, applyLateSnapshot: ack => late.push(ack),
      connect: async () => {}, wait,
      socket: {
        timeout: () => ({
          emit(event, payload, reply) {
            assert.equal(event, "chat:send");
            sends.push(payload as ChatSendEnvelope);
            emit(reply, sends.length);
          },
        }),
      },
    }),
  };
}

test("a lost ACK reuses the exact V2 request after a catalog transition, even for legacy Continue reading", async () => {
  for (const effort of [undefined, "none", "high"] as const) {
    const initial = { ...turn, ...(effort && { reasoningEffort: effort }) };
    const h = harness((reply, delivery) => {
      if (delivery === 1) reply(new Error("lost ACK"));
      else reply(null, duplicate);
    }, initial);
    const result = await h.deliver();
    assert.equal(h.sends.length, 2);
    assert.equal(h.sends[0], h.sends[1]);
    assert.deepEqual(h.sends[0].payload, {
      clientMessageId, conversationId, modelId, message: "Continue reading",
      ...(effort && { reasoningEffort: effort }),
    });
    assert.equal(Object.hasOwn(h.sends[0].payload, "reasoningEffort"), effort !== undefined);
    assert.equal(result.kind, "snapshot");
    assert.equal(result.turn.reasoningEffort, "none"); // The accepted turn owns its label.
  }
});

test("no automatic resend on catalog or protocol rejection, even if retryable is true", async () => {
  for (const code of [
    "MODEL_SWITCH_DISABLED", "UNSUPPORTED_REASONING_EFFORT", "MODEL_NOT_AVAILABLE",
    "IDEMPOTENCY_CONFLICT", "INVALID_ENVELOPE",
  ]) {
    const error = { code, message: "server error", retryable: true };
    const h = harness(reply => reply(null, { ok: false, protocolVersion: 2, error }),
      { ...turn, reasoningEffort: "high" });
    const result = await h.deliver();
    assert.deepEqual(result, { kind: "rejected", error });
    assert.equal(h.sends.length, 1);
    assert.equal(preserveRejectedDraft(code), true);
    assert.equal(catalogRejection(code), !["INVALID_ENVELOPE", "IDEMPOTENCY_CONFLICT"].includes(code));
    assert.notEqual(rejectionMessage(error, "en"), rejectionMessage(error, "uk"));
  }
});

test("an invalid ACK or another chat, request, or attempt cannot confirm a draft", async () => {
  for (const ack of [
    { ...duplicate, protocolVersion: 1 },
    { ...duplicate, turn: { ...snapshot, conversationId: "other-chat" } },
    { ...duplicate, turn: { ...snapshot, clientMessageId: turnId } },
    { ...duplicate, turn: { ...snapshot, attempt: 2 } },
  ]) {
    const h = harness(reply => reply(null, ack));
    assert.equal((await h.deliver()).kind, "unknown");
    assert.equal(h.sends.length, 1);
  }
});

test("stream confirmation during backoff stops redelivery, including a catalog error before ACK", async () => {
  const error = { code: "MODEL_SWITCH_DISABLED", message: "disabled", retryable: false };
  const h = harness(reply => reply(new Error("timeout")));
  const result = await h.deliver(async () => {
    h.change({ ...turn, turnId, status: "failed" });
    h.accept(error);
  });
  assert.deepEqual(result, { kind: "event", error });
  assert.equal(h.sends.length, 1);
});

test("a matching late ACK still confirms the server pair after a stream starts", async () => {
  let ack!: Reply;
  const h = harness(reply => {
    ack = reply;
    h.change({ ...turn, turnId, status: "processing" });
    h.accept();
  });
  assert.equal((await h.deliver()).kind, "event");
  ack(null, duplicate);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.late.length, 1);
  assert.equal(h.late[0].reasoningEffort, "none");
});

test("a session change or server-side confirmation during reconnect prevents another send", async () => {
  for (const update of [undefined, { ...turn, turnId }]) {
    const h = harness(reply => reply(new Error("disconnected")));
    const result = await h.deliver(async () => h.change(update));
    assert.equal(result.kind, "stale");
    assert.equal(h.sends.length, 1);
  }
});
