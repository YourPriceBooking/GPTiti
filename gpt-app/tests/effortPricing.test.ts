import assert from "node:assert/strict";
import test from "node:test";
import { readChatCatalog } from "../config/modelDiscovery";
import {
  catalogEffortPrices, composerEffortPrices, effortCostLabel, effortExampleTiti, getEstimatedTokens, requestCostDetail, requestExampleTiti,
} from "../config/modelPricing.config";
import { REASONING_EFFORTS } from "../lib/chat/reasoning";
import { modelSwitchCatalog } from "./fixtures/modelSwitch";

test("catalog and empty composer sliders show the same 30-word examples for every supported effort", () => {
  const expected: Record<string, number[]> = {
    "gpt-6.3-astra": [2256, 5328, 9424, 17616, 34000],
    "gpt-6.2-astra": [2256, 5328, 9424, 17616, 34000],
    "gpt-6-astra": [2820, 6700, 11780, 22020, 42500],
    "gpt-6.2-sol": [564, 1332, 2356, 4404, 8500],
    "gpt-6.1-sol": [564, 1332, 2356, 4404, 8500],
    "gpt-6.1-terra": [154, 282, 700, 1178, 2202, 4250],
    "gpt-6-luna": [16, 29, 67, 118, 221, 425],
    "gpt-5.5": [920, 1688, 3992, 7064, 13208],
    "gpt-5.4": [460, 844, 1996, 3532, 6604],
    "gpt-5.4-mini": [138, 254, 599, 1060, 1982],
  };
  const { options } = readChatCatalog(modelSwitchCatalog);
  let pairs = 0;
  for (const [id, { reasoningEfforts }] of Object.entries(options)) {
    const prices = catalogEffortPrices(id, reasoningEfforts);
    assert.deepEqual(prices.map(row => row.effort), reasoningEfforts, id);
    assert.deepEqual(prices.map(row => row.amount), expected[id], id);
    assert.deepEqual(composerEffortPrices(id, reasoningEfforts, 0, 0), prices, id);
    pairs += prices.length;
  }
  assert.equal(pairs, 52);
});

test("catalog sliders omit unpriced models and respect reduced effort lists", () => {
  assert.deepEqual(catalogEffortPrices("unknown", REASONING_EFFORTS), []);
  assert.deepEqual(catalogEffortPrices("gpt-6-luna", []), []);
  assert.deepEqual(catalogEffortPrices("gpt-6-luna", ["low", "max"]), [
    { effort: "low", amount: 29 }, { effort: "max", amount: 425 },
  ]);
});

test("each offered effort matches the comparison for the same 68-character draft", () => {
  // Instant, Low, Medium, High, Extra High, Maximum. Only the fixture defines availability.
  const expected: Record<string, (number | null)[]> = {
    "gpt-6.3-astra": [null, 2238, 5310, 9406, 17598, 33982],
    "gpt-6.2-astra": [null, 2238, 5310, 9406, 17598, 33982],
    "gpt-6-astra": [null, 2797, 6637, 11757, 21997, 42477],
    "gpt-6.2-sol": [null, 560, 1328, 2352, 4400, 8496],
    "gpt-6.1-sol": [null, 560, 1328, 2352, 4400, 8496],
    "gpt-6.1-terra": [152, 280, 664, 1176, 2200, 4248],
    "gpt-6-luna": [16, 28, 67, 118, 220, 425],
    "gpt-5.5": [909, 1677, 3981, 7053, 13197, null],
    "gpt-5.4": [455, 839, 1991, 3527, 6599, null],
    "gpt-5.4-mini": [137, 252, 598, 1058, 1980, null],
  };
  const { options } = readChatCatalog(modelSwitchCatalog);
  let pairs = 0;
  for (const [id, model] of Object.entries(options)) {
    for (const effort of model.reasoningEfforts) {
      const amount = expected[id][REASONING_EFFORTS.indexOf(effort)];
      assert.ok(amount);
      assert.equal(effortExampleTiti(id, effort, 68, 0), amount, id + " " + effort);
      assert.equal(getEstimatedTokens(id, 68, 0, effort), amount);
      assert.equal(getEstimatedTokens(id, 0, 0, effort), null);
      pairs++;
    }
  }
  assert.equal(pairs, 52);
});

test("composer uses the selected level and localized TITI example", () => {
  const luna = "gpt-6-luna";
  const empty = effortExampleTiti(luna, "high", 0, 0);
  assert.equal(empty, 118);
  assert.equal(effortCostLabel("high", empty), "High example · ≈ 118 TITI");
  assert.equal(effortCostLabel("high", empty, "uk"), "Приклад · Висока · ≈ 118 TITI");
  const draft = effortExampleTiti(luna, "high", 1600, 0);
  assert.equal(draft, 122);
  assert.equal(draft, getEstimatedTokens(luna, 1600, 0, "high"));
  assert.equal(effortExampleTiti(luna, "high", 1600, 1), getEstimatedTokens(luna, 1600, 1, "high"));
  assert.equal(effortCostLabel("none", 16, "uk"), "Приклад · Instant · ≈ 16 TITI");
  assert.equal(effortCostLabel("xhigh", 17598), "Extra High example · ≈ 17,598 TITI");
  assert.equal(requestExampleTiti(luna), 67);
});

test("images replace the empty prompt example and the output is charged once", () => {
  assert.equal(effortExampleTiti("gpt-6-luna", "none", 0, 0), 16);
  assert.equal(effortExampleTiti("gpt-6-luna", "none", 0, 1), 22);
  assert.equal(getEstimatedTokens("gpt-6.3-astra", 68, 1, "high"), 9910);
  assert.equal(effortExampleTiti("gpt-6.3-astra", "high", 68, 2), 10414);
  assert.equal(effortExampleTiti("unknown", "medium", 0, 0), null);
  assert.equal(effortExampleTiti("constructor", "low", 6, 0), null);
  assert.equal(effortExampleTiti("gpt-6-luna", "low", NaN, 0), null);
});

test("Medium examples round for Astra and Terra while real 160-character drafts keep precise prices", () => {
  assert.equal(requestExampleTiti("gpt-6-astra"), 6700);
  assert.equal(effortExampleTiti("gpt-6-astra", "medium", 0, 0), 6700);
  assert.equal(effortExampleTiti("gpt-6-astra", "medium", 160, 0), 6660);
  assert.equal(requestExampleTiti("gpt-6.1-terra"), 700);
  assert.equal(effortExampleTiti("gpt-6.1-terra", "medium", 0, 0), 700);
  assert.equal(effortExampleTiti("gpt-6.1-terra", "medium", 160, 0), 666);
  assert.equal(getEstimatedTokens("gpt-6-luna", 68, 0), 67);
  assert.match(requestCostDetail("none"), /and 0 reasoning tokens/);
  assert.match(requestCostDetail("max", "uk"), /8,192/);
});

test("composer slider follows server stops and reprices all levels for text and images", () => {
  const { options } = readChatCatalog(modelSwitchCatalog);
  for (const [model, { reasoningEfforts }] of Object.entries(options)) {
    for (const [chars, images] of [[68, 0], [0, 1], [1600, 2]]) {
      const stops = composerEffortPrices(model, reasoningEfforts, chars, images);
      assert.deepEqual(stops, reasoningEfforts.map(effort => ({
        effort, amount: getEstimatedTokens(model, chars, images, effort),
      })));
    }
  }
  assert.deepEqual(composerEffortPrices("gpt-6-luna", ["none", "high"], 0, 0), [
    { effort: "none", amount: 16 }, { effort: "high", amount: 118 },
  ]);
  assert.deepEqual(composerEffortPrices("gpt-6-luna", [], 0, 0), []);
  assert.deepEqual(composerEffortPrices("unknown", ["high"], 200, 1), []);
});
