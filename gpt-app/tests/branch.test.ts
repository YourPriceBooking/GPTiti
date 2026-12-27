import { test } from "node:test";
import assert from "node:assert/strict";
import { beforeOverlap, canFork, isServerId, readHistoryMessage, supportsBranching } from "../lib/chat/branch.js";
import { historySelection } from "../lib/chat/chatState.js";
import type { ConversationMessage } from "../types/api.types.js";

const reply: ConversationMessage = {
  _id: "abc123".repeat(4), role: "assistant", content: "Selected answer",
  createdAt: "2026-12-23T10:00:00Z", modelId: "gpt-6.3-astra", reasoningEffort: "xhigh",
  billing: { appTokensSpent: 9424 }, meta: { appTokens: 9424 }, tokens: 241,
  clientMessageId: "original", turnId: "source-turn", attempt: 1,
  attachments: [{ fileId: "b".repeat(24), originalName: "table.xlsx", mimetype: "application/xlsx", size: 100, status: "ready" }],
  webSources: [{ id: "web-1", url: "https://example.com", requestedUrl: "https://example.com", status: "ready", truncated: false }],
  computation: { status: "completed", runs: 1, executionMs: 10, reason: null },
};

test("branching requires an explicit capability on this server conversation", () => {
  const id = "a".repeat(24);
  assert.ok(supportsBranching({ id, canFork: true }));
  assert.ok(!supportsBranching({ id }));
  assert.ok(!supportsBranching({ id, canFork: false }));
  assert.ok(!supportsBranching({ id: "draft-1", canFork: true }));
});

test("only completed, persisted replies can be continued, including inherited ones", () => {
  const message = readHistoryMessage(reply);
  assert.ok(canFork(message));
  assert.ok(canFork({ ...message, inherited: true }));
  assert.ok(!canFork({ ...message, role: "user" }));
  assert.ok(!canFork({ ...message, content: "  ", attachments: [], computation: null }));
  assert.ok(canFork({ ...message, content: "", computation: null }));
  assert.ok(!canFork({ ...message, streaming: true }));
  assert.ok(!canFork({ ...message, error: "Stopped" }));
  assert.ok(!canFork({ ...message, errorCode: "USER_CANCELLED" }));
  assert.ok(!canFork({ ...message, id: "client-assistant:1" }));
  assert.ok(!isServerId(undefined));
  assert.ok(!isServerId("../../../bad"));
});

test("inherited history retains files, sources, results and level without replay or billing metadata", () => {
  const m = readHistoryMessage({ ...reply, inherited: true, forkPoint: true });
  assert.ok(m.forkPoint);
  assert.equal(m.tokens, undefined);
  assert.equal(m.turnId, undefined);
  assert.equal(m.clientMessageId, undefined);
  assert.equal(m.attempt, undefined);
  assert.equal(m.attachments?.[0].fileId, reply.attachments?.[0].fileId);
  assert.equal(m.webSources?.[0].requestedUrl, reply.webSources?.[0].requestedUrl);
  assert.deepEqual(m.computation, reply.computation);
  assert.deepEqual(historySelection({}, [m]), { modelId: "gpt-6.3-astra", reasoningEffort: "xhigh" });
});

test("ordinary history keeps its original billing, turn and correlation", () => {
  const m = readHistoryMessage({ ...reply, forkPoint: true });
  assert.equal(m.forkPoint, false);
  assert.equal(m.tokens, 9424);
  assert.equal(m.turnId, "source-turn");
  assert.equal(m.clientMessageId, "original");
  assert.equal(m.attempt, 1);
});

test("a jump to an old answer and following pages meet without duplicating messages", () => {
  const rows = [1, 2, 3, 4, 5].map(n => readHistoryMessage({ ...reply, _id: String(n).padStart(24, "0") }));
  assert.deepEqual(beforeOverlap(rows.slice(0, 3), rows.slice(2)), rows.slice(0, 2));
  assert.deepEqual(beforeOverlap(rows.slice(0, 2), rows.slice(3)), rows.slice(0, 2));
  assert.deepEqual(beforeOverlap(rows, rows), []);
  assert.deepEqual(beforeOverlap([], rows), []);
});
