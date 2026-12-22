import assert from "node:assert/strict";
import test from "node:test";
import { guidePrices, guidePriceTable } from "../components/AIModelGuide/guidePricing";
import { modelGuides } from "../components/AIModelGuide/modelGuides";
import { readChatCatalog } from "../config/modelDiscovery";
import { composerEffortPrices } from "../config/modelPricing.config";
import { initialCatalog, type ChatCatalog } from "../lib/chat/chatCatalog";
import { modelSwitchCatalog } from "./fixtures/modelSwitch";

const live: ChatCatalog = {
  ...readChatCatalog(modelSwitchCatalog), status: "ready", lastSuccess: 1,
};

test("pre-rendered and live guide prices match each available empty composer stop", () => {
  const ids = [...modelGuides.values()].map(guide => guide.modelId);
  assert.deepEqual(ids, live.ids);
  let count = 0;
  for (const id of ids) {
    const levels = live.options[id].reasoningEfforts;
    const prices = composerEffortPrices(id, levels, 0, 0);
    assert.deepEqual(guidePrices(id, initialCatalog), prices, id);
    assert.deepEqual(guidePrices(id, live), prices, id);
    count += prices.length;
  }
  assert.equal(count, 52);
  assert.deepEqual(guidePrices("unknown", initialCatalog), []);
});

test("mixed comparisons keep the correct gaps and rounded Medium examples", () => {
  const { rows, levels } = guidePriceTable(["gpt-6-astra", "gpt-5.4", "gpt-6.1-terra"], initialCatalog);
  assert.deepEqual(levels, ["none", "low", "medium", "high", "xhigh", "max"]);
  assert.equal(rows[0].amounts.has("none"), false);
  assert.equal(rows[0].amounts.get("medium"), 6700);
  assert.equal(rows[1].amounts.has("max"), false);
  assert.equal(rows[2].amounts.get("medium"), 700);
  assert.equal(guidePriceTable(["gpt-6-astra", "gpt-6.2-sol"], live).levels.includes("none"), false);
});

test("catalog updates override guide examples and a refresh error retains the latest options", () => {
  const id = "gpt-6-luna";
  const reduced: ChatCatalog = {
    ...live, ids: [id], options: { [id]: { reasoningEfforts: ["high"], defaultReasoningEffort: "high" } },
  };
  const high = [{ effort: "high", amount: 118 }];
  assert.deepEqual(guidePrices(id, reduced), high);
  assert.deepEqual(guidePrices(id, { ...reduced, status: "error" }), high);
  assert.deepEqual(guidePrices("gpt-5.4", reduced), []);
  assert.deepEqual(guidePrices(id, { ...live, options: {} }), []);
  assert.deepEqual(guidePrices(id, { ...live, modelSwitchEnabled: false }), [{ effort: "medium", amount: 67 }]);
  assert.deepEqual(guidePrices(id, { ...initialCatalog, status: "error" }), guidePrices(id, initialCatalog));
});
