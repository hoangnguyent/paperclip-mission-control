import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { splitTemplate, template, translator } from "../src/shared/i18n/index.js";
import { formatDuration, fullDateTime, relativeTime, statusLabel } from "../src/ui/format.js";
import { deriveDepartments } from "../src/ui/layout.js";
import { bucketUnknownHolders, displayLabel } from "../src/ui/model.js";
import { describeRecord, effectsOfRecord } from "../src/ui/presence.js";
import { createSimulation, simulationSnapshot, stepSimulation } from "../src/ui/simulator.js";
import type { FeedRecord, PersonView } from "../src/shared/types.js";

const en = translator("en");
const vi = translator("vi");

/**
 * Every file that writes text people read (UI, worker, manifest), without comments. Paperclip shows the
 * manifest and settings texts as they are (one string each), so those are in English.
 */
function uiSources(): Array<[string, string]> {
  return [...sourcesIn("src")].filter(([p]) => !/[\\/]i18n[\\/]/.test(p));
}

function sourcesIn(dir: string): Array<[string, string]> {
  return readdirSync(dir).flatMap((name): Array<[string, string]> => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourcesIn(path);
    if (!/\.tsx?$/.test(name)) return [];
    const code = readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
    return [[path, code]];
  });
}

test("ui text: no Vietnamese is left in the code (UI, worker, manifest, settings), only in the dictionary", () => {
  const vietnamese = /[ăâđêôơưĂÂĐÊÔƠƯ\u1EA0-\u1EF9]/;
  const hits = uiSources().flatMap(([path, code]) => code.split("\n").filter((l) => vietnamese.test(l)).map((l) => `${path}: ${l.trim()}`));
  assert.deepEqual(hits, []);
});

test("ui text: no words written straight into the markup", () => {
  // Text between tags, e.g. <p>Loading…</p>. Allowed: the product names and symbols.
  const allowed = new Set(["Org Flow", "Flow"]);
  const hits = uiSources().filter(([p]) => p.endsWith(".tsx")).flatMap(([path, code]) =>
    [...code.matchAll(/(?<!=)>([^<>{}();=&|?:\n]*[A-Za-z]{2,}[^<>{}();=&|?:\n]*)<\/?[A-Za-z]/g)].map((m) => m[1]!.trim()).filter((t) => t && !allowed.has(t)).map((t) => `${path}: ${t}`));
  assert.deepEqual(hits, []);
});

test("ui text: no words written straight into labels, titles or placeholders", () => {
  const hits = uiSources().filter(([p]) => p.endsWith(".tsx")).flatMap(([path, code]) =>
    [...code.matchAll(/\b(aria-label|title|placeholder|alt|label|ariaLabel)="([^"]*[A-Za-z]{2,}[^"]*)"/g)].map((m) => `${path}: ${m[0]}`));
  assert.deepEqual(hits, []);
});

test("ui text: durations, relative times, dates and statuses follow the language", () => {
  const ms = (2 * 60 + 5) * 60_000;
  assert.deepEqual([formatDuration(ms, en), formatDuration(ms, vi), formatDuration(10_000, en)], ["2 h 5 min", "2 giờ 5 phút", "less than 1 min"]);
  const now = Date.parse("2026-12-27T12:00:00Z");
  assert.deepEqual([relativeTime("2026-12-27T11:57:00Z", now, en), relativeTime("2026-12-26T10:00:00Z", now, vi)], ["3 min ago", "hôm qua"]);
  assert.deepEqual([statusLabel("in_review", en), statusLabel("in_review", vi), statusLabel("brand_new", vi)], ["In review", "Chờ duyệt", "brand new"]);
  assert.match(fullDateTime("2026-12-27T12:00:00Z", "en-GB"), /December/);
  assert.match(fullDateTime("2026-12-27T12:00:00Z", "vi-VN"), /tháng/);
});

test("ui text: feed sentences and flashes are in the page language", () => {
  const rec: FeedRecord = { id: "1", at: "2026-12-27T12:00:00Z", kind: "handoff", issueId: "i", identifier: "ANI-2", from: { kind: "agent", id: "a" }, to: { kind: "agent", id: "b" } };
  const nameOf = (p: { id: string } | null | undefined) => (p?.id === "a" ? "Ana" : "Bo");
  assert.equal(describeRecord(rec, nameOf, en), "Ana handed the task to Bo");
  assert.equal(describeRecord(rec, nameOf, vi), "Ana chuyển việc cho Bo");
  const people = [{ id: "a", kind: "agent" }, { id: "b", kind: "agent" }] as PersonView[];
  const fx = effectsOfRecord(rec, people, [], 0, en, 0);
  assert.deepEqual(fx.flashes.map((f) => f.label), ["Received ANI-2"]);
  assert.deepEqual(effectsOfRecord(rec, people, [], 0, vi, 0).flashes.map((f) => f.label), ["Đã nhận ANI-2"]);
});

test("ui text: asleep gets its duration, whichever language the label came in", () => {
  const since = "2026-12-27T10:00:00Z";
  const now = Date.parse("2026-12-27T12:00:00Z");
  assert.equal(displayLabel({ state: "sleepy", stateLabel: "Đang ngủ", stateSince: since }, now, en), "Asleep for 2 h");
  assert.equal(displayLabel({ state: "sleepy", stateLabel: "Asleep", stateSince: since }, now, vi), "Ngủ 2 giờ");
  assert.equal(displayLabel({ state: "idle", stateLabel: "Idle", stateSince: since }, now, vi), "Idle");
});

test("ui text: the Others box and derived departments", () => {
  const tasks = [{ id: "t", holderId: "ghost", status: "todo" }] as never;
  assert.deepEqual([bucketUnknownHolders(tasks, [], en).others?.name, bucketUnknownHolders(tasks, [], vi).others?.stateLabel], ["Others", "1 đầu việc"]);
  assert.equal(bucketUnknownHolders(tasks, [], en).others?.stateLabel, "1 task");
  const people = [{ id: "ceo", kind: "agent", reportsTo: null, name: "Chief" }, { id: "l", kind: "agent", reportsTo: "ceo", name: "Giulia Rossi" }] as never;
  assert.deepEqual([deriveDepartments(people, en)[0]?.name, deriveDepartments(people, vi)[0]?.name], ["Giulia's team", "Nhóm Giulia"]);
});

test("ui text: the simulation speaks the page language", () => {
  const base = { companyId: "c", settings: { sleepAfterMinutes: 15, keepClosedHours: 24, enableSimulation: true }, people: [
    { id: "a", kind: "agent", name: "Ana", title: null, role: null, reportsTo: null, paletteId: null, customAvatarUrl: null, agentStatus: null, state: "idle", stateLabel: "", stateSince: null, activeTaskId: null, lastActivityAt: null, stats: { received24h: 0, passed24h: 0, closed24h: 0 } },
  ] } as never;
  for (const [t, human] of [[en, "Human"], [vi, "Bạn"]] as const) {
    const s = createSimulation(base, { seed: 1, nowMs: 0, t });
    for (let i = 0; i < 5; i++) stepSimulation(s);
    const snap = simulationSnapshot(s);
    assert.equal(snap.people.find((p) => p.kind === "user")?.name, human);
    const dict = t === en ? "New website launch" : "Ra mắt trang web mới";
    assert.ok(snap.groups.some((g) => g.title === dict), snap.groups.map((g) => g.title).join());
  }
});

test("ui text: rich templates keep the translation's word order and never read values as slots", () => {
  assert.deepEqual(splitTemplate(template("vi", "parents.closedOf")), [{ text: "Xong " }, { slot: "done" }, { text: "/" }, { slot: "total" }, { text: " · " }, { slot: "pct" }]);
  assert.deepEqual(splitTemplate(template("en", "parents.closedOf")).map((p) => ("slot" in p ? `{${p.slot}}` : p.text)).join(""), "{done}/{total} closed · {pct}");
});
