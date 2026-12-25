import assert from "node:assert/strict";
import test from "node:test";
import { isModelOrder, mergeModelOrder, orderedCards } from "../components/HomePage/RightSide/NewChatModels/modelOrder";

test("invalid and duplicate model order entries are rejected", () => {
  for (const value of [null, "astra", {}, ["a", 1], [""], ["x", "x"]]) {
    assert.equal(isModelOrder(value), false);
  }
  assert.equal(isModelOrder(["b", "a"]), true);
});

test("a personal order cannot add a disabled model or change the catalog", () => {
  const cards = Object.freeze([{ id: "a" }, { id: "b" }, { id: "c" }]);
  assert.deepEqual(orderedCards(cards, []), cards);
  const sorted = orderedCards(cards, ["b", "old", "a"]);
  assert.deepEqual(sorted, [cards[1], cards[0], cards[2]]);
  assert.equal(sorted[0], cards[1]);
  assert.deepEqual(orderedCards([], ["a"]), []);
});

test("sorting after a catalog change keeps hidden slots and includes new cards once", () => {
  const saved = ["b", "hidden", "a"];
  const next = mergeModelOrder(saved, ["c", "a", "b"]);
  assert.deepEqual(next, ["c", "hidden", "a", "b"]);
  assert.deepEqual(mergeModelOrder([], ["c", "a", "b"]), ["c", "a", "b"]);
  assert.deepEqual(orderedCards(["a", "b", "c", "hidden"].map(id => ({ id })), next).map(card => card.id), next);
});
