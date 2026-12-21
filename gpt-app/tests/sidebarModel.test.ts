import assert from "node:assert/strict";
import test from "node:test";
import { modelCards, readChatCatalog } from "../config/modelDiscovery";
import { effortExampleTiti, getEstimatedTokens } from "../config/modelPricing.config";
import { initialCatalog, type ChatCatalog } from "../lib/chat/chatCatalog";
import { sidebarEstimate, sidebarModelIcons } from "../lib/chat/sidebarModel";
import { modelSwitchCatalog } from "./fixtures/modelSwitch";

const catalog: ChatCatalog = {
  ...initialCatalog, ...readChatCatalog(modelSwitchCatalog), status: "ready",
};
const luna = {
  modelId: "gpt-6-luna", effort: "none", blocked: false, rollback: false,
  textLength: 0, imageCount: 0,
} as const;

test("each chat model has its own sidebar frame regardless of the API sort order", () => {
  const ids = modelCards.filter(card => card.group === "Chat").map(card => card.id);
  assert.deepEqual([...sidebarModelIcons].sort(), ids.sort());
});

test("sidebar follows all 52 composer choices across examples, text, images and cleared drafts", () => {
  let pairs = 0;
  for (const [modelId, options] of Object.entries(catalog.options)) {
    for (const effort of options.reasoningEfforts) {
      const choice = { ...luna, modelId, effort };
      for (const [textLength, imageCount] of [[68, 0], [0, 1], [1600, 3], [0, 0]]) {
        const draft = !!(textLength || imageCount);
        assert.deepEqual(sidebarEstimate(modelId, catalog, { ...choice, textLength, imageCount }), {
          kind: draft ? "estimate" : "example", effort,
          amount: draft ? getEstimatedTokens(modelId, textLength, imageCount, effort)
            : effortExampleTiti(modelId, effort, 0, 0),
        });
      }
      pairs++;
    }
  }
  assert.equal(pairs, 52);
});

test("a stale, invalid or pending selection cannot display an old price", () => {
  const id = luna.modelId;
  assert.deepEqual(sidebarEstimate(id, initialCatalog, luna), { kind: "loading", amount: null });
  const unavailable = { kind: "unavailable", amount: null };
  for (const change of [{ blocked: true }, { rollback: true }, { modelId: "gpt-5.4" },
    { effort: undefined }, { textLength: Infinity }]) {
    assert.deepEqual(sidebarEstimate(id, catalog, { ...luna, ...change }), unavailable);
  }
  assert.deepEqual(sidebarEstimate(id, { ...catalog, status: "error" }, luna), unavailable);
  assert.deepEqual(sidebarEstimate(id, { ...catalog, ids: [] }, luna), unavailable);
  assert.deepEqual(sidebarEstimate(id, { ...catalog, options: {} }, luna), unavailable);
  const astra = "gpt-6.3-astra";
  assert.deepEqual(sidebarEstimate(astra, catalog, { ...luna, modelId: astra }), unavailable);
});

test("legacy catalogs keep rounded examples and use Medium for draft estimates", () => {
  const legacy = { ...catalog, modelSwitchEnabled: false, options: {} };
  const id = "gpt-6.1-terra";
  const selection = { ...luna, modelId: id, effort: undefined };
  assert.deepEqual(sidebarEstimate(id, legacy, selection), { kind: "example", effort: "medium", amount: 700 });
  assert.deepEqual(sidebarEstimate(id, legacy, { ...selection, textLength: 68 }),
    { kind: "estimate", effort: "medium", amount: 664 });
  assert.equal(sidebarEstimate(id, legacy, { ...selection, rollback: true }).amount, null);
});
