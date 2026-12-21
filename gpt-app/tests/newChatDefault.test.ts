import assert from "node:assert/strict";
import { test } from "node:test";
import { readChatCatalog } from "../config/modelDiscovery";
import { DEFAULT_MODEL } from "../config/models.config";
import { initialCatalog, type ChatCatalog } from "../lib/chat/chatCatalog";
import { makeChatSendEnvelope } from "../lib/chat/chatProtocol";
import {
  checkNewRequest, rememberChoice, resolveComposerChoice, supportsChoice,
} from "../lib/chat/modelSelection";
import { clearDraftChoice, draftChoicesReducer, setDraftChoice } from "../redux/model/draftChoices";
import { modelSwitchCatalog } from "./fixtures/modelSwitch";

const active: ChatCatalog = {
  ...readChatCatalog(modelSwitchCatalog), status: "ready", lastSuccess: 42,
};
const fresh = { modelId: DEFAULT_MODEL, reasoningEffort: "none" } as const;
const previous = { modelId: "gpt-5.4-mini", reasoningEffort: "high" } as const;

test("cold start, new editor and existing chat have independent model choices", async () => {
  assert.deepEqual(resolveComposerChoice(initialCatalog, previous, null), { modelId: previous.modelId });
  assert.deepEqual(resolveComposerChoice(initialCatalog, {}, null), { modelId: DEFAULT_MODEL });
  const choice = resolveComposerChoice(active, {}, null);
  assert.deepEqual(choice, fresh);
  const request = await checkNewRequest(active, choice, false, async () => active);
  assert.ok(request);
  const { payload } = makeChatSendEnvelope({
    ...request, clientMessageId: "local-message", conversationId: "new-chat", message: "test",
  });
  assert.equal(payload.modelId, fresh.modelId);
  assert.equal(payload.reasoningEffort, fresh.reasoningEffort);
  assert.deepEqual(resolveComposerChoice(active, previous, null), previous);
});

test("new chats take the current catalog level and never substitute another available model", async () => {
  const changed: ChatCatalog = {
    ...active, options: { ...active.options,
      [DEFAULT_MODEL]: { reasoningEfforts: ["low", "high"], defaultReasoningEffort: "low" },
    },
  };
  assert.deepEqual(resolveComposerChoice(changed, undefined, null), { ...fresh, reasoningEffort: "low" });
  const offline = { ...active, options: { [previous.modelId]: active.options[previous.modelId] } };
  const choice = resolveComposerChoice(offline, {}, null);
  assert.equal(choice.modelId, DEFAULT_MODEL);
  assert.equal(supportsChoice(offline, choice), false);
  assert.equal(await checkNewRequest(offline, choice, false, async () => offline), undefined);
});

test("explicit guide or manual choices apply to that editor only", () => {
  const guide = { modelId: "gpt-6.3-astra" };
  assert.deepEqual(resolveComposerChoice(active, guide, null), { ...guide, reasoningEffort: "low" });
  const draft = rememberChoice(undefined, fresh, previous);
  assert.deepEqual(resolveComposerChoice(active, guide, null, draft), previous);
  assert.deepEqual(resolveComposerChoice(active, {}, null), fresh);
});

test("after a project send the next conversation gets neither the old model nor its memorized level", () => {
  const key = "project-scope";
  const high = { ...fresh, reasoningEffort: "high" } as const;
  const choice = rememberChoice(undefined, high, previous);
  const editing = draftChoicesReducer(undefined, setDraftChoice({ key, choice }));
  assert.deepEqual(resolveComposerChoice(active, high, "p", editing[key]), previous);
  const accepted = draftChoicesReducer(editing, clearDraftChoice(key));
  assert.deepEqual(resolveComposerChoice(active, high, "p", accepted[key]), fresh);
  assert.deepEqual(resolveComposerChoice(active, high, null), high);
});

test("manual selection before the catalog loads stays local and gets a valid level when ready", () => {
  const draft = { legacyModelId: previous.modelId, levels: {} };
  assert.deepEqual(resolveComposerChoice(initialCatalog, {}, null, draft), { modelId: previous.modelId });
  assert.deepEqual(resolveComposerChoice(active, {}, null, draft), { ...previous, reasoningEffort: "none" });
  assert.deepEqual(resolveComposerChoice(active, {}, null), fresh);
});
