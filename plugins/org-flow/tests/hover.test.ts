import assert from "node:assert/strict";
import { test } from "node:test";
import { translator } from "../src/shared/i18n/index.js";
import type { PersonView, TaskView } from "../src/shared/types.js";
import { hoverText, personWork } from "../src/ui/hover.js";

const en = translator("en");
const vi = translator("vi");

const person = (over: Partial<PersonView> = {}): PersonView => ({
  id: "a", kind: "agent", name: "Ann", title: "Writer", role: null, reportsTo: null, paletteId: null, customAvatarUrl: null,
  agentStatus: "idle", state: "idle", stateLabel: "", stateSince: null, activeTaskId: null, lastActivityAt: null,
  stats: { received24h: 0, passed24h: 0, closed24h: 0 }, ...over,
});

const task = (id: string, over: Partial<TaskView> = {}): TaskView => ({
  id, identifier: id.toUpperCase(), title: `Task ${id}`, status: "todo", priority: null, holderId: "a", parentId: null, groupId: "standalone",
  progress: 0, progressSource: "status", progressNote: null, updatedAt: "2026-12-28T00:00:00Z", bounces: 0, journey: [], closedAt: null, ...over,
});

test("hover: says what the person just finished, works on and has next, not their name", () => {
  const tasks = [
    task("s-1", { holderId: "b", journey: [{ personId: "a", since: "2026-12-28T01:00:00Z" }, { personId: "b", since: "2026-12-28T02:00:00Z" }] }),
    task("s-2", { status: "in_progress" }),
    task("s-3", { status: "todo", priority: "low" }),
    task("s-4", { status: "todo", priority: "high" }),
  ];
  const text = hoverText(person(), tasks, en);
  assert.equal(text, "Just finished: S-1 · Task s-1\nWorking on: S-2 · Task s-2\nNext: S-4 · Task s-4");
  assert.ok(!text.includes("Ann") && !text.includes("Writer"));
  assert.equal(hoverText(person(), tasks, vi), "Vừa xong: S-1 · Task s-1\nĐang làm: S-2 · Task s-2\nTiếp theo: S-4 · Task s-4");
});

test("hover: with no task in hand it still says so, and nothing else is made up", () => {
  assert.equal(hoverText(person(), [], en), "Working on: no task yet");
  assert.equal(hoverText(person(), [task("x", { holderId: "b" })], vi), "Đang làm: chưa có đầu việc");
});

test("hover: the task the person works on is the active one; blocked tasks are never next", () => {
  const tasks = [task("t-1", { status: "in_progress" }), task("t-2", { status: "todo" }), task("t-3", { status: "blocked" })];
  const w = personWork(person({ activeTaskId: "t-2" }), tasks);
  assert.equal(w.current?.id, "t-2");
  assert.equal(w.next?.id, "t-1");
  const onlyBlocked = personWork(person(), [task("t-3", { status: "blocked" })]);
  assert.equal(onlyBlocked.current, null);
  assert.equal(onlyBlocked.next, null);
});

test("hover: a task closed by the person counts as finished, the latest one wins", () => {
  const tasks = [
    task("d-1", { status: "done", closedAt: "2026-12-28T01:00:00Z" }),
    task("d-2", { status: "done", closedAt: "2026-12-28T03:00:00Z" }),
    task("d-3", { status: "cancelled", closedAt: "2026-12-28T04:00:00Z" }),
  ];
  assert.equal(personWork(person(), tasks).done?.id, "d-2");
});

test("hover: long titles are cut short", () => {
  const text = hoverText(person(), [task("l", { status: "in_progress", title: "x".repeat(200) })], en);
  assert.ok(text.length < 90, text);
  assert.ok(text.endsWith("…"));
});
