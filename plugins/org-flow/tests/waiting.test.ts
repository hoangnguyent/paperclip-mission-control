import assert from "node:assert/strict";
import { test } from "node:test";
import { translator } from "../src/shared/i18n/index.js";

const en = translator("en");
const vi = translator("vi");
import { pageHref, parseWaiting, safePath, waitedFor, withHuman } from "../src/ui/waiting.js";

const issue = { kind: "issue", id: "i1", identifier: "SEL-7", title: "Tab FEN", href: "/SEL/issues/SEL-7" };
const question = {
  id: "q1", sourceKind: "issue_thread_interaction", createdAt: "2026-12-25T00:00:00.000Z",
  subject: { kind: "interaction", id: "x", title: "Questions", href: "/SEL/issues/SEL-7#interaction-x", metadata: { kind: "ask_user_questions", issueId: "i1" } },
  relatedIssue: issue, requester: { kind: "agent", id: "a", name: "Planning" },
  detail: { kind: "questions", questionCount: 2, firstQuestionText: "Chọn cách nào?" }, whyNow: "…",
};

test("a question shows who asks, what, which task and where to answer", () => {
  assert.deepEqual(parseWaiting({ items: [question] }), [{
    id: "q1", who: "Planning", text: "Chọn cách nào?", kind: "interactionKind.ask_user_questions", problem: false,
    taskCode: "SEL-7", taskTitle: "Tab FEN", href: "/SEL/issues/SEL-7#interaction-x", since: "2026-12-25T00:00:00.000Z",
    answer: { issueId: "i1", cardId: "x" },
  }]);
});

test("cards of one obligation count once, unless the lead card is missing", () => {
  const evidence = { ...question, id: "q2", obligationLeadId: "q1" };
  assert.deepEqual(parseWaiting({ items: [question, evidence] }).map((i) => i.id), ["q1"]);
  assert.deepEqual(parseWaiting({ items: [evidence] }).map((i) => i.id), ["q2"]);
});

test("failures are marked as problems and keep a usable text", () => {
  const [run] = parseWaiting({ items: [{ id: "r", sourceKind: "failed_run", subject: { kind: "run", title: null }, detail: { kind: "failed_run", agentName: "QA", failureReasonExcerpt: "timeout" } }] });
  assert.equal(run?.problem, true);
  assert.equal(run?.who, "QA");
  assert.equal(run?.text, "timeout");
  assert.equal(run?.href, null);
  assert.equal(run?.answer, null);
});

test("an unknown kind is still shown", () => {
  const [i] = parseWaiting({ items: [{ id: "n", sourceKind: "brand_new", whyNow: "Look" }] });
  assert.equal(i?.kind, "waitingKind.other");
  assert.deepEqual([en(i!.kind), vi(i!.kind)], ["Needs a look", "Cần xem"]);
  assert.equal(parseWaiting({ items: [{ id: "e", sourceKind: "approval" }] })[0]?.text, "");
  assert.equal(i?.text, "Look");
});

test("an unexpected answer is an error, never an empty list", () => {
  for (const bad of [null, "x", {}, { items: null }, { error: "no" }]) assert.throws(() => parseWaiting(bad));
  assert.deepEqual(parseWaiting({ items: [] }), []);
});

test("links outside Paperclip are dropped", () => {
  for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "/a\nb", "", null, 3]) assert.equal(safePath(bad), null);
  assert.equal(safePath("/SEL/approvals/1"), "/SEL/approvals/1");
});

test("long text is cut", () => {
  const [i] = parseWaiting({ items: [{ ...question, detail: { firstQuestionText: "a".repeat(5000) } }] });
  assert.equal(i?.text.length, 300);
});

test("waiting time", () => {
  const now = Date.parse("2026-12-25T10:00:00Z");
  const at = ["2026-12-25T09:59:40Z", "2026-12-25T09:55:00Z", "2026-12-25T07:55:00Z", "2026-12-22T09:00:00Z", "2026-12-24T09:00:00Z", "nope"];
  assert.deepEqual(at.map((s) => waitedFor(s, now, vi)), ["vừa xong", "5 phút", "2 giờ 5 phút", "3 ngày", "1 ngày", ""]);
  assert.deepEqual(at.map((s) => waitedFor(s, now, en)), ["just now", "5 min", "2 h 5 min", "3 days", "1 day", ""]);
});

test("the Open link carries the company prefix", () => {
  assert.equal(pageHref("/SEL/dashboard", "/org-flow"), "/SEL/org-flow");
  assert.equal(pageHref("/dashboard", "/org-flow"), "/org-flow");
  assert.equal(pageHref(null, "/org-flow"), "/org-flow");
});

test("the user's box is always there and counts the cards", () => {
  const agent = { id: "a", kind: "agent" } as never;
  const two = parseWaiting({ items: [question, { ...question, id: "q9", createdAt: "2026-12-24T00:00:00.000Z" }] });
  const [human, ...rest] = withHuman([agent], "u", two, vi);
  assert.deepEqual([human!.id, human!.kind, human!.state, human!.stateLabel, human!.stateSince, rest.length], ["user:u", "user", "waiting", "2 việc chờ bạn", "2026-12-24T00:00:00.000Z", 1]);
  assert.equal(withHuman([agent], "u", [], vi)[0]!.stateLabel, "Không có gì chờ");
  assert.equal(withHuman([agent], null, null, vi)[0]!.stateLabel, "Đang kiểm tra…");
  assert.deepEqual([withHuman([agent], "u", two, en)[0]!.stateLabel, withHuman([agent], "u", [], en)[0]!.name], ["2 waiting for you", "Human"]);
  // The worker already sent the user: no second box.
  const user = { id: "user:u", kind: "user", name: "Board", state: "waiting", stateLabel: "Cần xử lý: ANI-1" } as never;
  assert.equal(withHuman([user, agent], "u", [], vi).length, 2);
  assert.equal(withHuman([user, agent], "u", [], vi)[0]!.name, "Bạn");
  assert.equal(withHuman([user, agent], "u", [], en)[0]!.name, "Human");
  assert.equal(withHuman([user, agent], "u", two, vi)[0]!.stateLabel, "2 việc chờ bạn");
});
