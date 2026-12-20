import assert from "node:assert/strict";
import test from "node:test";
import { readChatCatalog } from "../config/modelDiscovery";
import { createChatCatalogStore, initialCatalog } from "../lib/chat/chatCatalog";
import { modelSwitchCatalog as active } from "./fixtures/modelSwitch";

const [astra] = active.chatModels;
const legacy = { success: true, chatModels: active.chatModels };

test("only an explicit successful boolean flag permits switching", () => {
  for (const flag of [false, null, "true", 1, {}, [true], undefined]) {
    const catalog = readChatCatalog({ ...legacy, modelSwitchEnabled: flag });
    assert.equal(catalog.modelSwitchEnabled, false);
    assert.equal(catalog.ids.length, 10);
    assert.equal(Object.keys(catalog.options).length, 0);
  }
  for (const payload of [null, {}, { ...active, success: 1 }, { ...active, chatModels: {} }]) {
    assert.throws(() => readChatCatalog(payload));
  }
});

test("all 52 pairs, including explicit none, come from the API", () => {
  const { options, ids, modelSwitchEnabled } = readChatCatalog(active);
  assert.equal(modelSwitchEnabled, true);
  assert.equal(ids.length, 10);
  assert.equal(Object.values(options).flatMap(choice => choice.reasoningEfforts).length, 52);
  for (const { modelId, reasoningEfforts, defaultReasoningEffort } of active.chatModels) {
    assert.deepEqual(options[modelId], { reasoningEfforts, defaultReasoningEffort });
  }

  const custom = { ...astra, reasoningEfforts: ["weird", "high", "low", "high"], defaultReasoningEffort: "high" };
  const equivalent = { ...custom, reasoningEfforts: ["low", "high"], reasoningEffort: "low" };
  const partial = readChatCatalog({ ...active, chatModels: [custom, equivalent] });
  assert.deepEqual(partial.options[astra.modelId], {
    reasoningEfforts: ["low", "high"], defaultReasoningEffort: "high",
  });
});

test("invalid or conflicting enabled cards stay visible for retry without becoming choices", () => {
  for (const rows of [
    [{ ...astra, reasoningEfforts: [] }],
    [{ ...astra, reasoningEfforts: "low" }],
    [{ ...astra, reasoningEfforts: ["unknown"] }],
    [{ ...astra, defaultReasoningEffort: "none" }],
    [{ ...astra, defaultReasoningEffort: undefined, reasoningEffort: "low" }],
    [astra, { ...astra, enabled: false }],
    [{ ...astra, defaultReasoningEffort: "max" }, astra],
    [astra, { ...astra, reasoningEfforts: ["low"] }],
  ]) {
    const result = readChatCatalog({ ...active, chatModels: [
      ...rows, null, { ...astra, enabled: 1, modelId: "gpt-6-luna" },
      { ...astra, modelId: "preview-image" }, { ...astra, modelId: "constructor" },
    ] });
    assert.deepEqual(result.ids, [astra.modelId]);
    assert.equal(result.options[astra.modelId], undefined);
    assert.equal(result.options["constructor"], undefined);
  }
});

function harness() {
  const requests: { signal: AbortSignal; reply: (data: unknown) => void; fail: () => void }[] = [];
  const env = { owner: "user" as string | null, visible: true, watchers: 0, resume() {}, session() {} };
  const store = createChatCatalogStore({
    owner: () => env.owner,
    visible: () => env.visible,
    load: signal => new Promise((resolve, reject) => {
      requests.push({ signal, reply: resolve, fail: () => reject(new Error("offline")) });
    }),
    watch(resume, session) {
      env.watchers++;
      env.resume = resume;
      env.session = session;
      return () => { env.watchers--; };
    },
  });
  return { env, store, requests };
}

test("one visible clock, coalesced requests, stale resume and live activation without a reload", async t => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 100 });
  const { env, store, requests } = harness();
  const leaveA = store.subscribe(() => {});
  const leaveB = store.subscribe(() => {});
  assert.equal(env.watchers, 1);
  assert.equal(requests.length, 1);
  const first = store.refreshIfStale();
  assert.equal(store.retry(), first);
  requests[0].reply(legacy);
  assert.equal((await first).modelSwitchEnabled, false);
  leaveA();

  t.mock.timers.tick(59_999);
  env.resume();
  await store.refreshIfStale();
  assert.equal(requests.length, 1);
  t.mock.timers.tick(1);
  assert.equal(requests.length, 2);
  requests[1].reply(active);
  assert.equal((await store.refreshIfStale()).modelSwitchEnabled, true);

  env.visible = false;
  env.resume();
  t.mock.timers.tick(180_000);
  assert.equal(requests.length, 2);
  env.visible = true;
  env.resume();
  env.resume();
  assert.equal(requests.length, 3);
  requests[2].reply(legacy);
  assert.equal((await store.refreshIfStale()).modelSwitchEnabled, false);
  leaveB();
  assert.equal(env.watchers, 0);
  t.mock.timers.tick(60_000);
  assert.equal(requests.length, 3);
});

test("a failed check never advances the successful timestamp or silently discards choices", async t => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 123 });
  const { env, store, requests } = harness();
  const unsubscribe = store.subscribe(() => {});
  requests[0].reply(active);
  const success = await store.refreshIfStale();
  assert.equal(success.lastSuccess, 123);
  t.mock.timers.tick(100);
  const retry = store.retry();
  requests[1].reply({ ...legacy, success: false });
  assert.deepEqual(await retry, { ...success, status: "error" });
  env.resume();
  requests[2].fail();
  assert.deepEqual(await store.refreshIfStale(), { ...success, status: "error" });
  t.mock.timers.tick(59_999);
  assert.equal(requests.length, 3);
  t.mock.timers.tick(1);
  requests[3].reply(active);
  assert.equal((await store.refreshIfStale()).lastSuccess, 60_223);
  unsubscribe();
});

test("late results cannot grant a different account access even if the loader ignores abort", async () => {
  const { env, store, requests } = harness();
  const unsubscribe = store.subscribe(() => {});
  const first = store.refreshIfStale();
  env.owner = "other";
  env.session();
  assert.equal(requests[0].signal.aborted, true);
  assert.equal(store.getSnapshot(), initialCatalog);
  requests[1].reply(legacy);
  const other = await store.refreshIfStale();
  requests[0].reply(active);
  assert.equal(await first, initialCatalog);
  assert.equal(store.getSnapshot(), other);
  env.owner = null;
  env.session();
  assert.equal(store.getSnapshot(), initialCatalog);
  assert.equal(requests.length, 2);
  unsubscribe();
});

test("server rollback blocks immediately, supersedes pending reads and allows confirmed reactivation", async () => {
  const { store, requests } = harness();
  const check = store.refreshIfStale();
  requests[0].reply(active);
  await check;
  const stale = store.retry();
  const rollback = store.handleCatalogError("MODEL_SWITCH_DISABLED");
  assert.equal(requests[1].signal.aborted, true);
  assert.equal(store.getSnapshot().modelSwitchEnabled, false);
  assert.deepEqual(Object.keys(store.getSnapshot().options), []);
  requests[1].reply(active);
  assert.equal(await stale, initialCatalog);
  requests[2].reply(legacy);
  assert.equal((await rollback).modelSwitchEnabled, false);
  await store.handleCatalogError("INVALID_ENVELOPE");
  assert.equal(requests.length, 3);
  const newCatalog = store.handleCatalogError("MODEL_NOT_AVAILABLE");
  assert.equal(store.handleCatalogError("UNSUPPORTED_REASONING_EFFORT"), newCatalog);
  requests[3].reply(active);
  assert.equal((await newCatalog).modelSwitchEnabled, true);
});

test("unmounted reads release the shared request after a session change", async () => {
  const { env, store, requests } = harness();
  const unsubscribe = store.subscribe(() => {});
  const pending = store.refreshIfStale();
  unsubscribe();
  env.owner = null;
  requests[0].reply(active);
  assert.equal(await pending, initialCatalog);
  env.owner = "user";
  const resumed = store.refreshIfStale();
  assert.equal(requests.length, 2);
  requests[1].reply(legacy);
  assert.equal((await resumed).status, "ready");
});
