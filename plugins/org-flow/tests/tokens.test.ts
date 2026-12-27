import assert from "node:assert/strict";
import { test } from "node:test";
import { translator } from "../src/shared/i18n/index.js";

const en = translator("en");
const vi = translator("vi");
import { shortCount, sumTokens } from "../src/ui/tokens.js";

test("tokens: adds up every run, cancelled ones too, and accepts numbers sent as text", () => {
  const t = sumTokens([
    { agentId: "v", status: "cancelled", finishedAt: "x", inputTokens: "165815", cachedInputTokens: "3050220", outputTokens: "269" },
    { agentId: "p", status: "succeeded", finishedAt: "x", inputTokens: 100, cachedInputTokens: 900, outputTokens: 50 },
    { agentId: "p", status: "succeeded", finishedAt: "x", inputTokens: 10, cachedInputTokens: null, outputTokens: 5 },
  ], 1000);
  assert.equal(t.fresh, 166084 + 165);
  assert.equal(t.cached, 3050220 + 900);
  assert.deepEqual(t.byAgent.map((a) => a.id), ["v", "p"]);
  assert.equal(t.partial, false);
});

test("tokens: a finished run without a figure is counted as unknown, a running one is not", () => {
  const t = sumTokens([{ agentId: "p", finishedAt: "x" }, { agentId: "p", finishedAt: null }, null], 3);
  assert.deepEqual([t.unknown, t.fresh, t.partial], [1, 0, true]);
  assert.equal(sumTokens({ error: "no" }, 3).byAgent.length, 0);
});

test("tokens: short figures", () => {
  const n = [0, 999, 1500, 999_499, 999_500, 24_100_000];
  assert.deepEqual(n.map((x) => shortCount(x, vi)), ["0", "999", "2 nghìn", "999 nghìn", "1,0 triệu", "24,1 triệu"]);
  assert.deepEqual(n.map((x) => shortCount(x, en)), ["0", "999", "2k", "999k", "1.0M", "24.1M"]);
});
