import assert from "node:assert/strict";
import { test } from "node:test";
import type { FeedRecord, TaskView } from "../src/shared/types.js";
import { ARROW_KEEP_MS, arrowLabel, arrowPath, arrowsFrom } from "../src/ui/arrows.js";

const NOW = Date.parse("2026-12-26T01:00:00.000Z");
const people = [{ id: "plan", kind: "agent" as const }, { id: "qa", kind: "agent" as const }, { id: "video", kind: "agent" as const }, { id: "user:u", kind: "user" as const }];
const agent = (id: string) => ({ kind: "agent" as const, id });
let n = 0;
const rec = (o: Partial<FeedRecord>): FeedRecord => ({ id: `r${++n}`, at: new Date(NOW - 60_000 + n).toISOString(), kind: "handoff", issueId: "i2", identifier: "ANI-2", ...o });
const pass = (a: string, b: string, o: Partial<FeedRecord> = {}) => rec({ from: agent(a), to: agent(b), ...o });

test("ten rounds between two agents stay one line with two heads and a counter", () => {
  const feed = Array.from({ length: 10 }, (_, i) => (i % 2 ? pass("qa", "video") : pass("video", "qa")));
  const out = arrowsFrom(feed, people, [], NOW);
  assert.equal(out.length, 1);
  assert.deepEqual([out[0]!.twoWay, out[0]!.count, out[0]!.fromId, out[0]!.toId, arrowLabel(out[0]!)], [true, 10, "qa", "video", "ANI-2 ×10"]);
});

test("a new task counts as a pass from its author, also when the author is the user", () => {
  const feed = [
    rec({ kind: "created", actor: { kind: "user", id: "u" }, to: agent("plan"), identifier: "ANI-1" }),
    rec({ kind: "created", actor: agent("plan"), to: agent("qa") }),
  ];
  const out = arrowsFrom([...feed].reverse(), people, [], NOW);
  assert.deepEqual(out.map((a) => [a.fromId, a.toId, a.twoWay, a.latest, arrowLabel(a)]), [["user:u", "plan", false, false, "ANI-1"], ["plan", "qa", false, true, "ANI-2"]]);
});

test("repeated records, own tasks, unknown people and other events draw nothing extra", () => {
  const one = pass("plan", "qa");
  const out = arrowsFrom([one, one, pass("qa", "qa"), pass("qa", "gone"), rec({ kind: "created", actor: null, to: agent("qa") }), rec({ kind: "status", from: agent("qa"), to: agent("video") })], people, [], NOW);
  assert.deepEqual(out.map((a) => a.count), [1]);
});

test("an old line goes away unless its task is still open", () => {
  const old = pass("plan", "video", { at: new Date(NOW - ARROW_KEEP_MS - 1000).toISOString() });
  const task = (status: string) => [{ id: "i2", identifier: "ANI-2", status } as TaskView];
  assert.equal(arrowsFrom([old], people, [], NOW).length, 0);
  assert.equal(arrowsFrom([old], people, task("done"), NOW).length, 0);
  assert.equal(arrowsFrom([old], people, task("in_progress"), NOW).length, 1);
});

test("neighbours get a straight line, a person in between is passed over", () => {
  const a = { x: 100, y: 100 }, b = { x: 500, y: 100 };
  assert.match(arrowPath(a, b, []).d, /^M136 88L464 88$/);
  assert.match(arrowPath(a, b, [{ x: 300, y: 100 }]).d, /C/);
  // A line from the row above must not end where a line of the same row ends.
  assert.match(arrowPath({ x: 200, y: -100 }, a, []).d, / 112 52$/);
  assert.match(arrowPath(a, { x: 200, y: -100 }, []).d, /^M112 52C/);
  for (const [p, q] of [[a, { x: 100, y: 300 }], [b, a], [a, { x: 400, y: 300 }]] as const) assert.doesNotMatch(arrowPath(p, q, []).d, /NaN|undefined/);
});
