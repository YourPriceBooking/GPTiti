import assert from "node:assert/strict";
import test from "node:test";
import { sidebarIndicators } from "../lib/chat/sidebarIndicators";

const project = { id: "folder", title: "Folder" };
const chats = [{ id: "a", project }, { id: "b", project }, { id: "standalone" }];

test("an unopened project can show activity using just the chat list", () => {
  const pending = sidebarIndicators(chats, [project], new Set(["a"]), {});
  assert.equal(pending.byProject.get(project.id), "responding");
  assert.equal(pending.byChat.get("a"), "responding");

  const ready = sidebarIndicators(chats, [project], new Set(), { a: "reply-1" });
  assert.equal(ready.byProject.get(project.id), "unread");
  assert.equal(ready.byChat.get("a"), "unread");
  assert.equal(ready.byChat.has("b"), false);
});

test("the folder clears only after the last unread child is read", () => {
  const unread: Record<string, string> = { a: "one", b: "two", standalone: "three" };
  const indicators = () => sidebarIndicators(chats, [project], new Set(), unread);
  assert.equal(indicators().byProject.size, 1);
  delete unread.a;
  assert.equal(indicators().byProject.get(project.id), "unread");
  assert.equal(indicators().byChat.has("a"), false);
  delete unread.b;
  assert.equal(indicators().byProject.size, 0);
  assert.equal(indicators().byChat.get("standalone"), "unread");
});

test("generation takes priority without losing another child's unread status", () => {
  const unread = { b: "answer" };
  const pending = sidebarIndicators(chats, [project], new Set(["a"]), unread);
  assert.equal(pending.byProject.get(project.id), "responding");
  assert.equal(pending.byChat.get("b"), "unread");
  assert.equal(sidebarIndicators(chats, [project], new Set(), unread).byProject.get(project.id), "unread");
});

test("newly linked chats use project details and a move supersedes stale folder data", () => {
  const cached = { id: "old", conversationIds: [{ _id: "a", title: null, pinnedAt: null }] };
  const unread = { a: "one" };
  const linked = sidebarIndicators([{ id: "a" }], [cached], new Set(), unread);
  assert.equal(linked.byProject.get(cached.id), "unread");
  const moved = sidebarIndicators(chats, [cached, project], new Set(), unread);
  assert.equal(moved.byProject.has(cached.id), false);
  assert.equal(moved.byProject.get(project.id), "unread");
});
