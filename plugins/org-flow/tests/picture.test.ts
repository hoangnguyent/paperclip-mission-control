import assert from "node:assert/strict";
import { test } from "node:test";
import { translator } from "../src/shared/i18n/index.js";

const en = translator("en");
const vi = translator("vi");
import { isStored, PANDAS, pandasToSave, savePandas, setPicture, withPandas } from "../src/ui/picture.js";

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
  assert.equal(await setPicture("c", "a", "data:image/webp;base64,QUJD", en, reply({ appearance: { customAvatarAssetId: "x1" } }, 200, seen)), "/api/assets/x1/content");
  assert.equal(await setPicture("c", "a", null, en, reply({ appearance: {} }, 200, seen)), null);
  assert.deepEqual(seen, [["/api/companies/c/agents/a/avatar", "PUT", { imageBase64: "QUJD" }], ["/api/companies/c/agents/a/avatar", "PUT", { imageBase64: null }]]);
});

test("picture: a refusal, or a reply without a stored picture, is an error", async () => {
  await assert.rejects(setPicture("c", "a", "data:,QQ==", en, reply({ error: "Not allowed" }, 403)), /Not allowed/);
  await assert.rejects(setPicture("c", "a", "data:,QQ==", vi, reply({})), /chưa lưu được/);
  await assert.rejects(setPicture("c", "a", "data:,QQ==", en, reply({})), /did not store/);
});

test("picture: agents without a picture get different pandas, whatever the order; stored pictures and people stay", () => {
  const p = (id: string, kind = "agent", customAvatarUrl: string | null = null, role: string | null = null) => ({ id, kind, customAvatarUrl, role });
  const out = withPandas([p("c"), p("a"), p("b", "agent", "/api/assets/x/content"), p("u", "user")]);
  assert.deepEqual(out.map((x) => x.customAvatarUrl), [PANDAS[2]!.url, PANDAS[0]!.url, "/api/assets/x/content", null]);
  assert.equal(withPandas([p("a"), p("c"), p("b")])[1]!.customAvatarUrl, PANDAS[2]!.url);
  assert.equal(withPandas([p("a"), p("g", "agent", null, "general")])[1]!.customAvatarUrl, PANDAS.find((c) => c.name === "silver")!.url);
  assert.deepEqual(out.map((x) => isStored(x.customAvatarUrl)), [false, false, true, false]);
});

test("picture: every agent without a stored picture gets the panda it is shown with saved, users and stored pictures are left alone", () => {
  const p = (id: string, kind = "agent", customAvatarUrl: string | null = null, role: string | null = null) => ({ id, kind, customAvatarUrl, role });
  const people = [p("c"), p("a"), p("b", "agent", "/api/assets/x/content"), p("u", "user"), p("g", "agent", null, "general")];
  const shown = withPandas(people);
  assert.deepEqual(pandasToSave(people), [
    { id: "c", url: shown[0]!.customAvatarUrl },
    { id: "a", url: shown[1]!.customAvatarUrl },
    { id: "g", url: PANDAS.find((c) => c.name === "silver")!.url },
  ]);
  assert.deepEqual(pandasToSave([p("b", "agent", "/api/assets/x/content")]), []);
});

test("picture: pandas are saved once per page load; a refusal is not retried and does not stop the others", async () => {
  const p = (id: string, customAvatarUrl: string | null = null) => ({ id, kind: "agent", customAvatarUrl, role: null });
  const seen: string[] = [];
  const doFetch = (async (u: string) => {
    seen.push(u);
    return u.includes("/agents/a/") ? new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 })
      : new Response(JSON.stringify({ appearance: { customAvatarAssetId: "x" } }), { status: 200 });
  }) as unknown as typeof fetch;
  const tried = new Set<string>();
  const people = [p("a"), p("b"), p("c", "/api/assets/old/content")];
  assert.deepEqual(await savePandas("co", people, tried, en, doFetch), ["b"]);
  assert.deepEqual(seen, ["/api/companies/co/agents/a/avatar", "/api/companies/co/agents/b/avatar"]);
  // Same page load: nothing is asked again, not even the refused one.
  assert.deepEqual(await savePandas("co", people, tried, en, doFetch), []);
  assert.equal(seen.length, 2);
  // Another company is its own.
  assert.deepEqual(await savePandas("other", [p("b")], tried, en, doFetch), ["b"]);
});
