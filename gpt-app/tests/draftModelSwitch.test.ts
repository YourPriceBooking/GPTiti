import assert from "node:assert/strict";
import test from "node:test";
import { readChatCatalog } from "../config/modelDiscovery";
import type { ChatCatalog } from "../lib/chat/chatCatalog";
import { isUnsentPromotedDraft } from "../lib/chat/composerIdentity";
import {
  checkNewRequest, chooseChatModel, continuationChoice, rememberChoice, resolveChatChoice, supportsChoice,
} from "../lib/chat/modelSelection";
import { draftChoicesReducer, releaseDraftChoice, setDraftChoice } from "../redux/model/draftChoices";
import { modelSwitchCatalog } from "./fixtures/modelSwitch";

const active: ChatCatalog = {
  ...readChatCatalog(modelSwitchCatalog), status: "ready", lastSuccess: 42,
};
const legacy: ChatCatalog = { ...active, modelSwitchEnabled: false, options: {} };
const astra = { modelId: "gpt-6.3-astra", reasoningEffort: "max" } as const;
const mini = { modelId: "gpt-5.4-mini", reasoningEffort: "none" } as const;

test("a card can apply a new model and a non-default effort unsupported by the old model together", async () => {
  assert.equal(supportsChoice(active, { ...mini, reasoningEffort: astra.reasoningEffort }), false);
  assert.equal(supportsChoice(active, astra), true);
  const key = "chat:slider";
  const state = draftChoicesReducer(undefined, setDraftChoice({
    key, choice: rememberChoice(undefined, mini, astra),
  }));
  const selection = resolveChatChoice(active, mini, state[key]);
  assert.deepEqual(await checkNewRequest(active, selection, false, async () => active), astra);
  assert.deepEqual(chooseChatModel(active, mini.modelId, state[key], selection), mini);
});

test("changing models uses a server default and remembers a separate level per model", () => {
  const manual = rememberChoice(undefined, astra, mini);
  assert.deepEqual(chooseChatModel(active, mini.modelId, undefined, astra), mini);
  assert.deepEqual(chooseChatModel(active, astra.modelId, manual, mini), astra);
  const different = { ...mini, reasoningEffort: "high" } as const;
  const updated = rememberChoice(manual, mini, different);
  assert.deepEqual(chooseChatModel(active, mini.modelId, updated, astra), different);
  assert.equal(chooseChatModel(active, astra.modelId)?.reasoningEffort, "low");
  assert.equal(chooseChatModel(active, "retired"), undefined);
  assert.equal(chooseChatModel(legacy, mini.modelId), undefined);
});

test("a manual draft survives late history, rollback, and an unsupported effort without substitution", async () => {
  const draft = rememberChoice(undefined, mini, astra);
  assert.deepEqual(resolveChatChoice(active, mini, draft), astra);
  assert.deepEqual(resolveChatChoice(legacy, mini, draft), { modelId: mini.modelId });
  const changed: ChatCatalog = {
    ...active, options: { [astra.modelId]: { reasoningEfforts: ["high"], defaultReasoningEffort: "high" } },
  };
  assert.deepEqual(resolveChatChoice(changed, mini, draft), astra);
  assert.equal(supportsChoice(changed, astra), false);
  assert.equal(chooseChatModel(changed, astra.modelId, draft)?.reasoningEffort, "high");
  for (const current of [legacy, changed, { ...active, status: "error" } as const]) {
    assert.equal(await checkNewRequest(active, astra, false, async () => current), undefined);
  }
  assert.equal(await checkNewRequest(legacy, astra, true, async () => active), undefined);
  assert.deepEqual(await checkNewRequest(active, astra, false, async () => active), astra);
});

test("legacy sends and old continuations omit the key. Active continuations use the source turn", async () => {
  const request = await checkNewRequest(legacy, mini, false, async () => assert.fail("unexpected GET"));
  assert.deepEqual(request, { modelId: mini.modelId });
  assert.deepEqual(continuationChoice(mini, false), request);
  assert.deepEqual(continuationChoice({ modelId: mini.modelId }, true), request);
  assert.deepEqual(continuationChoice(mini, true), mini);
  assert.deepEqual(continuationChoice(astra, true), astra);
  assert.deepEqual(await checkNewRequest(active, mini, false, async () => active), mini);
});

test("unconfirmed changes stay in their own chat and account, ACK releases the draft, logout clears memory", () => {
  const key = "a:chat:1";
  const choice = rememberChoice(undefined, mini, astra);
  const state = draftChoicesReducer(undefined, setDraftChoice({ key, choice }));
  assert.equal(state["a:chat:2"], undefined);
  assert.equal(state["b:chat:1"], undefined);
  assert.deepEqual(resolveChatChoice(active, mini, state[key]), astra);
  const accepted = draftChoicesReducer(state, releaseDraftChoice(key));
  assert.deepEqual(resolveChatChoice(active, mini, accepted[key]), mini);
  assert.deepEqual(chooseChatModel(active, astra.modelId, accepted[key]), astra);
  assert.deepEqual(draftChoicesReducer(state, { type: "auth/logout/fulfilled" }), {});
});

test("the welcome editor survives the temporary first pair until actual admission", () => {
  const user = { role: "user", content: "test", clientMessageId: "a", deliveryStatus: "sending" } as const;
  const reply = { role: "assistant", content: "", clientMessageId: "a" } as const;
  assert.equal(isUnsentPromotedDraft({ composerKey: "draft", messages: [user, reply] }), true);
  assert.equal(isUnsentPromotedDraft({ composerKey: "draft", messages: [{ ...user, turnId: "1" }, reply] }), false);
});
