import assert from "node:assert/strict";
import test from "node:test";
import { enabledChatIds, modelCards } from "../config/modelDiscovery";
import { DEFAULT_MODEL, DEFAULT_MODEL_GROUP, modelConfig, isSelectableModel } from "../config/models.config";
import { getEstimatedTokens, requestCostLabel } from "../config/modelPricing.config";
import { getModelFlow } from "../config/modelFlows.config";
import { modelGuides } from "../components/AIModelGuide/modelGuides";

test("catalog uses explicitly enabled chat IDs, not presence, labels or preview entries", () => {
  const rows = [
    { modelId: "gpt-5.4-mini", enabled: true },
    { modelId: "gpt-6.3-astra", enabled: false },
    { modelId: "gpt-6.2-sol", enabled: true }, { modelId: "gpt-6.2-sol", enabled: true },
    { modelId: "gpt-6.2-astra", enabled: false }, { modelId: "gpt-6.1-sol" },
    { label: "gpt-6-luna", enabled: true }, { modelId: "gpt-4o", enabled: true },
    { modelId: "dictation", enabled: true }, { modelId: "preview-image", enabled: true }, null,
  ];
  assert.deepEqual(enabledChatIds({ success: true, chatModels: rows.reverse() }), ["gpt-6.2-sol", "gpt-5.4-mini"]);
  assert.deepEqual(enabledChatIds({ success: true, chatModels: [] }), []);
  assert.throws(() => enabledChatIds({ chatModels: [] }));
});

test("chat cards keep their display order while new chats default to Luna", () => {
  const expected = [
    "gpt-6.3-astra", "gpt-6.2-astra", "gpt-6-astra", "gpt-5.5", "gpt-5.4",
    "gpt-6.2-sol", "gpt-6.1-sol", "gpt-6.1-terra", "gpt-5.4-mini", "gpt-6-luna",
  ];
  const chatModels = expected.map(modelId => ({ modelId, enabled: true })).reverse();
  assert.deepEqual(enabledChatIds({ success: true, chatModels }), expected);
  assert.equal(DEFAULT_MODEL, "gpt-6-luna");
  assert.equal(DEFAULT_MODEL_GROUP, "gpt-6");
  assert.ok(modelConfig[DEFAULT_MODEL_GROUP].list.some(item => item.title === DEFAULT_MODEL));
  assert.equal(getModelFlow(DEFAULT_MODEL).modelId, DEFAULT_MODEL);
  assert.equal(getModelFlow("").modelId, DEFAULT_MODEL);
});

test("every chat card links to a guide for the same API model", () => {
  const expected = [
    "gpt-6-3-astra", "gpt-6-2-astra", "gpt-6-astra", "gpt-5-5", "gpt-5-4", "gpt-6-2-sol",
    "gpt-6-1-sol", "gpt-6-1-terra", "gpt-5-4-mini", "gpt-6-luna",
  ];
  const cards = modelCards.filter(card => card.group === "Chat");
  assert.deepEqual(cards.map(card => card.guide), expected);
  for (const card of cards) {
    assert.ok(card.guide);
    assert.equal(modelGuides.get(card.guide)?.modelId, card.id);
  }
});

test("GPT-6.3 Astra uses the API identifier for selection and estimates", () => {
  const id = "gpt-6.3-astra";
  const model = modelConfig["gpt-6"].list.find(item => item.title === id);
  assert.ok(model);
  assert.equal(model.tooltip.title, "GPT-6.3 Astra");
  assert.equal(getEstimatedTokens(id, 500, 1), 5900);
  assert.equal(getEstimatedTokens("gpt-6-3-astra", 500, 1), null);
  assert.equal(getModelFlow(id).modelId, id);
  assert.equal(isSelectableModel("gpt-6-3-astra"), false);
});

test("every model has a distinct accent visible against a light composer and white arrow", () => {
  assert.equal(new Set(modelCards.map(c => c.accent)).size, modelCards.length);
  for (const card of modelCards) {
    const linear = (at: number) => { const s = parseInt(card.accent.slice(at, at + 2), 16) / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
    const l = linear(1) * 0.2126 + linear(3) * 0.7152 + linear(5) * 0.0722;
    assert.ok(1.05 / (l + 0.05) >= 4.5, card.id);
    assert.equal(isSelectableModel(card.id), card.group === "Chat");
  }
});

test("30-word Medium request comparisons cover each chat model, excluding previews and dictation", () => {
  // 40 input + 300 visible reply + 1,024 reasoning tokens at Standard rates; $1 = 100,000 TITI.
  const expected: Record<string, number> = {
    "gpt-6.3-astra": 5328, "gpt-6.2-astra": 5328, "gpt-6-astra": 6660,
    "gpt-5.5": 3992, "gpt-5.4": 1996, "gpt-6.2-sol": 1332, "gpt-6.1-sol": 1332,
    "gpt-6.1-terra": 666, "gpt-5.4-mini": 599, "gpt-6-luna": 67,
  };
  const catalog: Record<string, number> = { ...expected, "gpt-6.1-terra": 700, "gpt-6-astra": 6700 };
  for (const card of modelCards) {
    if (card.group !== "Chat") {
      assert.equal(getEstimatedTokens(card.id, 160, 0), null);
      assert.equal(requestCostLabel(card.id), "Estimate unavailable");
      continue;
    }
    assert.equal(card.demoTokens, undefined);
    assert.equal(getEstimatedTokens(card.id, 160, 0), expected[card.id], card.id);
    assert.equal(requestCostLabel(card.id), "≈ " + catalog[card.id].toLocaleString("en-US") + " TITI");
  }
});

test("a longer draft changes input cost without multiplying the reply cost", () => {
  assert.equal(getEstimatedTokens("gpt-6.3-astra", 68, 0), 5310);
  assert.equal(getEstimatedTokens("gpt-5.4", 30, 0), 1988);
  assert.equal(getEstimatedTokens("gpt-5.4", 31, 0), 1988);
  assert.equal(getEstimatedTokens("gpt-5.4", 320, 0), 2006);
  assert.equal(getEstimatedTokens("gpt-5.4-mini", 4, 1), 644);
  assert.equal(getEstimatedTokens("gpt-6.2-sol", 0, 1), 1450);
  assert.equal(getEstimatedTokens("gpt-6-luna", 0, 0), null);
  assert.equal(getEstimatedTokens("gpt-4o", 4, 0), null);
  assert.equal(getEstimatedTokens("constructor", 4, 0), null);
});
