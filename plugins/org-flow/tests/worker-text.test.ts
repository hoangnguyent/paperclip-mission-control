import assert from "node:assert/strict";
import { test } from "node:test";
import { renderText, translator, type Text } from "../src/shared/i18n/index.js";
import { computeDepartments, departmentName } from "../src/worker/departments.js";
import { computePresence, type PresenceInput } from "../src/worker/presence.js";
import { resolveSettings } from "../src/worker/settings.js";
import { deriveSnapshot, toAgentLite, toIssueLite } from "../src/worker/snapshot.js";
import { localizeSnapshot } from "../src/ui/model.js";

const en = translator("en");
const vi = translator("vi");
const NOW = Date.parse("2026-12-27T12:00:00Z");

const agent = (more: Partial<PresenceInput> = {}): PresenceInput => ({
  kind: "agent", agentStatus: "idle", heldOpen: [], activeRun: null, lastRun: null,
  received: null, closed: null, bounced: null, lastActivityAt: null, ...more,
});
const say = (text: Text) => [renderText(text, en), renderText(text, vi)];

test("worker text: presence labels are keys, said in either language", () => {
  const task = { id: "t", ref: "ANI-2", status: "in_progress", progress: 40 };
  const recent = { at: "2026-12-27T11:59:30Z", taskId: "t", ref: null };
  const cases: Array<[PresenceInput, string, string]> = [
    [agent(), "Asleep", "Đang ngủ"],
    [agent({ lastActivityAt: "2026-12-27T11:59:00Z" }), "Idle", "Đang rảnh"],
    [agent({ agentStatus: "paused" }), "Paused", "Tạm dừng"],
    [agent({ agentStatus: "terminated" }), "No longer active", "Không còn hoạt động"],
    [agent({ agentStatus: "error" }), "Error", "Gặp lỗi"],
    [agent({ heldOpen: [task] }), "In progress: ANI-2 · 40%", "Làm dở: ANI-2 · 40%"],
    [agent({ heldOpen: [task, { ...task, id: "u" }] }), "2 tasks to do", "2 đầu việc cần làm"],
    [agent({ agentStatus: "running", heldOpen: [task] }), "Working on ANI-2 · 40%", "Đang làm ANI-2 · 40%"],
    [agent({ agentStatus: "running" }), "Working", "Đang làm việc"],
    [agent({ received: recent }), "Received a task", "Đã nhận một đầu việc"],
    [agent({ lastRun: { ...recent, ref: "ANI-3", failed: true } }), "Run failed · ANI-3", "Lượt chạy lỗi · ANI-3"],
    [{ ...agent({ heldOpen: [task] }), kind: "user" }, "To handle: ANI-2", "Cần xử lý: ANI-2"],
  ];
  for (const [input, english, vietnamese] of cases) {
    const { label } = computePresence(input, NOW, 15);
    assert.equal(typeof label.key, "string");
    assert.deepEqual(say(label), [english, vietnamese]);
  }
});

test("worker text: derived team names are keys, written names stay as written", () => {
  const lead = (name: string, title: string | null, role: string | null = null) => ({ id: name, name, title, role, reportsTo: "ceo" });
  assert.deepEqual(departmentName(lead("Ana", "Graphic designer")), { key: "department.graphics" });
  assert.deepEqual(departmentName(lead("Ana", null, "researcher")), { key: "department.research" });
  assert.deepEqual(say(departmentName(lead("Giulia Rossi", null)) as Text), ["Giulia's team", "Nhóm Giulia"]);
  assert.equal(departmentName(lead("Ana", "Graphic designer"), [{ lead: "Ana", name: "Studio" }]), "Studio");

  const agents = [{ id: "ceo", name: "Chief", title: "CEO", role: "ceo", reportsTo: null }, lead("Giulia", "Designer"), lead("Marco", "Graphics lead"), lead("Ana", "Writer")];
  const out = computeDepartments(agents, [{ lead: "Ana", name: "Studio" }], vi);
  assert.deepEqual(out.departments.map((d) => d.name), ["Studio", "Thiết kế · Giulia", "Thiết kế · Marco"]);
  assert.equal(out.departments[0]!.nameText, undefined);
  assert.deepEqual(out.departments.slice(1).map((d) => renderText(d.nameText!, en)), ["Graphics · Giulia", "Graphics · Marco"]);
});

test("worker text: the snapshot carries keys; its plain texts follow the Language setting; the page says them in its own", () => {
  const agents = [
    { id: "ceo", name: "Chief", title: "CEO", role: "ceo", status: "idle" },
    { id: "g", name: "Giulia", title: null, role: null, reportsTo: "ceo", status: "idle" },
  ].map(toAgentLite).filter((a) => a !== null);
  const issues = [{ id: "i1", identifier: "ANI-1", title: "Draft", status: "todo", assigneeAgentId: "g", parentId: "p-missing", updatedAt: "2026-12-27T11:00:00Z" },
    { id: "i2", identifier: "ANI-2", title: "Loose", status: "todo", assigneeAgentId: "g", updatedAt: "2026-12-27T11:00:00Z" }].map(toIssueLite).filter((i) => i !== null);
  const make = (language: string) => deriveSnapshot({
    companyId: "c", history: [], feed: [], runs: { active: {}, last: {} }, reported: {}, lastKnown: {}, now: NOW,
    settings: resolveSettings({ language }),
    base: { agents, issues, parents: {}, children: {}, checklists: {}, builtAt: "2026-12-27T11:00:00Z" },
  });
  const snapEn = make("English");
  const snapVi = make("Vietnamese");
  const giulia = (s: typeof snapEn) => s.people.find((p) => p.id === "g")!;
  assert.deepEqual([giulia(snapEn).stateLabel, giulia(snapVi).stateLabel], ["2 tasks to do", "2 đầu việc cần làm"]);
  assert.deepEqual(giulia(snapVi).stateText, { key: "presence.tasksToDo", params: { count: 2 } });
  assert.deepEqual(snapVi.groups.map((g) => g.title), ["Đầu việc riêng"]);
  assert.deepEqual(snapVi.departments?.map((d) => d.name), ["Nhóm Giulia"]);

  const page = localizeSnapshot(snapVi, en);
  assert.equal(giulia(page).stateLabel, "2 tasks to do");
  assert.equal(giulia(page).stateText, undefined);
  assert.deepEqual(page.groups.map((g) => g.title), ["Standalone tasks"]);
  assert.deepEqual(page.departments?.map((d) => d.name), ["Giulia's team"]);
  // A name written in the settings is not translated.
  const written = deriveSnapshot({ ...{ companyId: "c", history: [], feed: [], runs: { active: {}, last: {} }, reported: {}, lastKnown: {}, now: NOW },
    settings: resolveSettings({ language: "English", departmentNames: [{ lead: "Giulia", name: "Studio" }] }),
    base: { agents, issues, parents: {}, children: {}, checklists: {}, builtAt: "x" } });
  assert.deepEqual(localizeSnapshot(written, vi).departments?.map((d) => d.name), ["Studio"]);
});
