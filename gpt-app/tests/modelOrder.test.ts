import assert from "node:assert/strict";
import test from "node:test";
import { isModelOrder, mergeModelOrder, modelCardSlot, moveModelCard, orderedCards } from "../components/HomePage/RightSide/NewChatModels/modelOrder";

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

const models = "abcdefghij".split("");

test("moving down or up one row only exchanges the vertical neighbors", () => {
  assert.equal(moveModelCard(models, 1, 4, 3).join(""), "aecdbfghij");
  assert.equal(moveModelCard(models, 3, 1, 2).join(""), "adcbefghij");
});

test("a long vertical drag shifts one column, including the short last row", () => {
  const down = moveModelCard(models, 0, 9, 3);
  assert.equal(down.join(""), "dbcgefjhia");
  assert.deepEqual(moveModelCard(down, 9, 0, 3), models);
  assert.equal(moveModelCard(models, 8, 2, 3).join(""), "abidecghfj");
  assert.equal(moveModelCard(models, 1, 9, 2).join(""), "adcfehgjib");
});

test("horizontal and single-column moves retain insertion order, diagonals swap endpoints", () => {
  assert.equal(moveModelCard(models, 3, 5, 3).join(""), "abcefdghij");
  assert.equal(moveModelCard(models, 9, 0, 1).join(""), "jabcdefghi");
  assert.equal(moveModelCard(models, 1, 6, 3).join(""), "agcdefbhij");
  assert.equal(models.join(""), "abcdefghij");
});

test("preview and saved positions agree in every grid layout, even with hidden models", () => {
  const saved = ["a", "hidden", ...models.slice(1)];
  for (const columns of [1, 2, 3]) {
    for (const from of models.keys()) {
      for (const to of models.keys()) {
        const moved = moveModelCard(models, from, to, columns);
        assert.equal(moved[to], models[from]);
        assert.deepEqual(moveModelCard(moved, to, from, columns), models);
        const persisted = mergeModelOrder(saved, moved);
        assert.equal(persisted[1], "hidden");
        const visible = persisted.filter(id => id !== "hidden");
        models.forEach((id, index) => {
          assert.equal(visible[modelCardSlot(index, from, to, columns)], id);
        });
      }
    }
  }
});
