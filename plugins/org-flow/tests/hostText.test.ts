import assert from "node:assert/strict";
import { test } from "node:test";
import { translator } from "../src/shared/i18n/index.js";
import { relabel, wrapLabel } from "../src/ui/hostText.js";

const vi = translator("vi");

function button(pressed: string, title = "Wrap lines") {
  const attrs = new Map<string, string>([["aria-pressed", pressed], ["title", title], ["aria-label", title]]);
  return { attrs, getAttribute: (n: string) => attrs.get(n) ?? null, setAttribute: (n: string, v: string) => { attrs.set(n, v); } };
}

test("host text: the wrap button says what it does, in Vietnamese", () => {
  assert.equal(wrapLabel("false", vi), "Nhiều dòng");
  assert.equal(wrapLabel(null, vi), "Nhiều dòng");
  assert.equal(wrapLabel("true", vi), "Một dòng");
  assert.equal(wrapLabel("true", translator("en")), "Unwrap lines");
});

test("host text: tooltip and accessible name both change, and a second pass changes nothing (no observer loop)", () => {
  const off = button("false"), on = button("true", "Unwrap lines");
  assert.equal(relabel([off, on], vi), 4);
  assert.equal(off.attrs.get("title"), "Nhiều dòng");
  assert.equal(off.attrs.get("aria-label"), "Nhiều dòng");
  assert.equal(on.attrs.get("title"), "Một dòng");
  assert.equal(relabel([off, on], vi), 0);
  // Paperclip puts its English back when the button is pressed: it is said again.
  on.attrs.set("aria-pressed", "false");
  on.attrs.set("title", "Wrap lines");
  assert.equal(relabel([on], vi), 2);
  assert.equal(on.attrs.get("title"), "Nhiều dòng");
});
