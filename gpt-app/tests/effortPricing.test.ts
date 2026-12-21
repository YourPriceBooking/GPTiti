import assert from "node:assert/strict";
import test from "node:test";
import { readChatCatalog } from "../config/modelDiscovery";
import {
  effortCostLabel, effortExampleTiti, getEstimatedTokens, requestCostDetail, requestExampleTiti,
} from "../config/modelPricing.config";
import { REASONING_EFFORTS } from "../lib/chat/reasoning";
import { modelSwitchCatalog } from "./fixtures/modelSwitch";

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
      assert.equal(effortExampleTiti(id, effort, 0, 0), getEstimatedTokens(id, 160, 0, effort));
      pairs++;
    }
  }
  assert.equal(pairs, 52);
});

test("sidebar and composer share the selected level and localized TITI example", () => {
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

test("only catalog examples round to hundreds and legacy drafts keep Medium", () => {
  assert.equal(requestExampleTiti("gpt-6-astra"), 6700);
  assert.equal(effortExampleTiti("gpt-6-astra", "medium", 0, 0), 6660);
  assert.equal(requestExampleTiti("gpt-6.1-terra"), 700);
  assert.equal(effortExampleTiti("gpt-6.1-terra", "medium", 0, 0), 666);
  assert.equal(getEstimatedTokens("gpt-6-luna", 68, 0), 67);
  assert.match(requestCostDetail("none"), /and 0 reasoning tokens/);
  assert.match(requestCostDetail("max", "uk"), /8,192/);
});
