import assert from "node:assert/strict";
import test from "node:test";
import { createModelPanels } from "../components/HomePage/RightSide/NewChatModels/modelPanels";

test("composer, price and description hand off without stale cleanup closing the new owner", () => {
  const panels = createModelPanels();
  const closed: string[] = [];
  const releaseComposer = panels.show(() => closed.push("composer"));
  const releasePrice = panels.show(() => closed.push("price"));
  assert.deepEqual(closed, ["composer"]);
  releaseComposer();
  const releaseInfo = panels.show(() => closed.push("info"));
  releasePrice();
  panels.show(() => closed.push("next"));
  releaseInfo();
  assert.deepEqual(closed, ["composer", "price", "info"]);
});

test("a newer opening supersedes a delayed hover even if the new panel has already closed", () => {
  const panels = createModelPanels();
  const stillCurrent = panels.beginHover();
  const release = panels.show(() => assert.fail("already closed"));
  release();
  assert.equal(stillCurrent(), false);
  panels.show(() => {});
});

test("leaving a card and opening a different chat shell do not suppress the next hover", () => {
  const panels = createModelPanels();
  const release = panels.show(() => {});
  const stillCurrent = panels.beginHover();
  release();
  createModelPanels().show(() => {});
  assert.equal(stillCurrent(), true);
});

test("dragging dismisses an open panel and cancels pending hovers", () => {
  const panels = createModelPanels();
  let closes = 0;
  panels.show(() => { closes++; });
  const waiting = panels.beginHover();
  panels.dismiss();
  panels.dismiss();
  assert.equal(closes, 1);
  assert.equal(waiting(), false);
  assert.equal(panels.beginHover()(), true);
});
