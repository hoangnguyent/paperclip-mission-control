import assert from "node:assert/strict";
import { test } from "node:test";
import { CORNER, layoutOrg, type LayoutInput } from "../src/ui/layout.js";

const person = (id: string, kind: "agent" | "user", reportsTo: string | null = null): LayoutInput => ({ id, kind, reportsTo, name: id, chipCount: 0 });

test("layout: the two outer corners of a row's line are curves; inner drops and the line from above stay straight", () => {
  const { edges } = layoutOrg([person("you", "user"), person("a", "agent"), person("b", "agent"), person("c", "agent"), person("d", "agent")], 0);
  const d = edges.find((e) => e.key === "e:users")!.d;
  assert.equal((d.match(/Q/g) ?? []).length, 2, d);
  // Every curve turns by exactly CORNER, so the straight parts it joins are shortened by the same amount.
  for (const m of d.matchAll(/M(-?[\d.]+) (-?[\d.]+)Q(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+)/g)) {
    const [sx, sy, cx, cy, ex, ey] = m.slice(1).map(Number);
    assert.equal(Math.abs(sx! - cx!), CORNER);
    assert.equal(sy, cy);
    assert.equal(cx, ex);
    assert.equal(Math.abs(ey! - cy!), CORNER);
  }
});

test("layout: a single child right below its parent has no line across and no curve", () => {
  const { edges } = layoutOrg([person("you", "user"), person("a", "agent")], 0);
  assert.doesNotMatch(edges.find((e) => e.key === "e:users")!.d, /[QH]/);
});
