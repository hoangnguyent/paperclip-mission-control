import assert from "node:assert/strict";
import { test } from "node:test";
import { isStored, PANDAS, setPicture, withPandas } from "../src/ui/picture.js";

const reply = (body: unknown, status = 200, seen: any[] = []) => (async (u: string, init: any) => { seen.push([u, init.method, JSON.parse(init.body)]); return new Response(JSON.stringify(body), { status }); }) as unknown as typeof fetch;

test("picture: every panda is a webp image under Paperclip's 512 KiB limit", () => {
  assert.equal(PANDAS.length, 7);
  for (const p of PANDAS) {
    assert.match(p.url, /^data:image\/webp;base64,/);
    const b = Buffer.from(p.url.split(",")[1]!, "base64");
    assert.equal(b.toString("ascii", 8, 12), "WEBP");
    assert.ok(b.length < 512 * 1024);
  }
});

test("picture: sends only the image bytes, returns the stored address, null resets", async () => {
  const seen: any[] = [];
  assert.equal(await setPicture("c", "a", "data:image/webp;base64,QUJD", reply({ appearance: { customAvatarAssetId: "x1" } }, 200, seen)), "/api/assets/x1/content");
  assert.equal(await setPicture("c", "a", null, reply({ appearance: {} }, 200, seen)), null);
  assert.deepEqual(seen, [["/api/companies/c/agents/a/avatar", "PUT", { imageBase64: "QUJD" }], ["/api/companies/c/agents/a/avatar", "PUT", { imageBase64: null }]]);
});

test("picture: a refusal, or a reply without a stored picture, is an error", async () => {
  await assert.rejects(setPicture("c", "a", "data:,QQ==", reply({ error: "Not allowed" }, 403)), /Not allowed/);
  await assert.rejects(setPicture("c", "a", "data:,QQ==", reply({})), /did not store/);
});

test("picture: agents without a picture get different pandas, whatever the order; stored pictures and people stay", () => {
  const p = (id: string, kind = "agent", customAvatarUrl: string | null = null, role: string | null = null) => ({ id, kind, customAvatarUrl, role });
  const out = withPandas([p("c"), p("a"), p("b", "agent", "/api/assets/x/content"), p("u", "user")]);
  assert.deepEqual(out.map((x) => x.customAvatarUrl), [PANDAS[2]!.url, PANDAS[0]!.url, "/api/assets/x/content", null]);
  assert.equal(withPandas([p("a"), p("c"), p("b")])[1]!.customAvatarUrl, PANDAS[2]!.url);
  assert.equal(withPandas([p("a"), p("g", "agent", null, "general")])[1]!.customAvatarUrl, PANDAS.find((c) => c.name === "Silver")!.url);
  assert.deepEqual(out.map((x) => isStored(x.customAvatarUrl)), [false, false, true, false]);
});
